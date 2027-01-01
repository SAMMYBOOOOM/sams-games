// Chess: the rules. Used by the page, the computer player and the room server.
//
// The board is 8 rows of 8 squares, numbered from the top left, so a8 is 0 and h1 is 63. Side 0 is
// white: it starts at the bottom and moves first. Side 1 is black.
//   - The same position three times, or 50 moves each with no capture or pawn move, is a draw at once.
//     In tournaments a player has to claim those.
//   - It is also a draw when neither side has enough pieces left to give checkmate.
import { end, fingerprint, playerOf, sideToMove } from "../xiangqi/rules.js";
export { playerOf, sideToMove };

export const moveTime = 60000; // online, with the clock on
export const ROWS = 8, COLUMNS = 8, SPOTS = 64, SIDE = 16; // a piece is its type, plus SIDE for black
export const P = 1, N = 2, B = 3, R = 4, Q = 5, K = 6;
export const QUIET = 100, REPEATS = 3;
export const sideOf = (p) => p >> 4, typeOf = (p) => p & 15;

const spots = Array.from({ length: SPOTS }, (_, i) => i);
const at = (r, c) => (r >= 0 && r < 8 && c >= 0 && c < 8 ? r * 8 + c : -1);
const AROUND = [[-1, 0], [0, 1], [1, 0], [0, -1], [-1, 1], [1, 1], [1, -1], [-1, -1]]; // straight, then diagonal
const JUMPS = [[-2, -1], [-2, 1], [-1, 2], [1, 2], [2, 1], [2, -1], [1, -2], [-1, -2]];
const each = (f) => spots.map((i) => f(i >> 3, i & 7));
const RAYS = each((r, c) => AROUND.map(([y, x]) => { const ray = []; for (let n = 1, t; (t = at(r + y * n, c + x * n)) >= 0; n++) ray.push(t); return ray; }));
const KNIGHT = each((r, c) => JUMPS.map(([y, x]) => at(r + y, c + x)).filter((t) => t >= 0));
const KING = each((r, c) => AROUND.map(([y, x]) => at(r + y, c + x)).filter((t) => t >= 0));
const STRIKE = [-1, 1].map((y) => each((r, c) => [at(r + y, c - 1), at(r + y, c + 1)].filter((t) => t >= 0))); // where a pawn of each side captures

// A move as a number: from, to, and the type a pawn becomes.
export const pack = ({ from, to, promote }) => from | to << 6 | (promote || 0) << 12;
export const unpack = (m) => (m >> 12 ? { from: m & 63, to: m >> 6 & 63, promote: m >> 12 } : { from: m & 63, to: m >> 6 & 63 });

// Castling still possible: 1 and 2 for white, short and long, and 4 and 8 for black. Any move from or
// to these squares ends it.
const ENDS = Array(64).fill(15);
for (const [i, gone] of [[60, 3], [63, 1], [56, 2], [4, 12], [7, 4], [0, 8]]) ENDS[i] = 15 & ~gone;
export const stillCastle = (castle, m) => castle & ENDS[m & 63] & ENDS[m >> 6 & 63];

export function attacked(b, i, by) {
  const them = by * SIDE;
  for (const from of KNIGHT[i]) if (b[from] === N + them) return true;
  for (const from of KING[i]) if (b[from] === K + them) return true;
  for (const from of STRIKE[1 - by][i]) if (b[from] === P + them) return true;
  for (let d = 0; d < 8; d++) {
    const ray = RAYS[i][d];
    for (let n = 0; n < ray.length; n++) {
      const p = b[ray[n]];
      if (!p) continue;
      if (p === Q + them || p === (d < 4 ? R : B) + them) return true;
      break;
    }
  }
  return false;
}
export const inCheck = (b, side, k = b.indexOf(K + side * SIDE)) => attacked(b, k, 1 - side);

// Every move of a side's pieces, before asking whether its king would be left in check. "passing" is
// the square a pawn has just jumped over, or -1.
export function reach(b, side, castle, passing, out, capturesOnly = false, only = -1) {
  const add = (from, to) => { const p = b[to]; if (p ? p >> 4 !== side : !capturesOnly) out.push(from | to << 6); };
  const pawn = (from, to) => { if (to < 8 || to > 55) for (const t of [Q, N, R, B]) out.push(from | to << 6 | t << 12); else out.push(from | to << 6); };
  for (let i = only < 0 ? 0 : only, last = only < 0 ? 63 : only; i <= last; i++) {
    const p = b[i];
    if (!p || p >> 4 !== side) continue;
    const type = p & 15;
    if (type === P) {
      const step = side ? 8 : -8, next = i + step;
      if (!b[next] && (!capturesOnly || next < 8 || next > 55)) {
        pawn(i, next);
        if (!capturesOnly && i >> 3 === (side ? 1 : 6) && !b[next + step]) out.push(i | next + step << 6);
      }
      for (const to of STRIKE[side][i]) if (b[to] ? b[to] >> 4 !== side : to === passing) pawn(i, to);
    } else if (type === N) for (const to of KNIGHT[i]) add(i, to);
    else if (type === K) {
      for (const to of KING[i]) add(i, to);
      const rights = side ? castle >> 2 : castle & 3;
      if (capturesOnly || !rights || attacked(b, i, 1 - side)) continue;
      if (rights & 1 && !b[i + 1] && !b[i + 2] && !attacked(b, i + 1, 1 - side)) out.push(i | i + 2 << 6);
      if (rights & 2 && !b[i - 1] && !b[i - 2] && !b[i - 3] && !attacked(b, i - 1, 1 - side)) out.push(i | i - 2 << 6);
    } else for (let d = type === B ? 4 : 0; d < (type === R ? 4 : 8); d++) {
      const ray = RAYS[i][d];
      for (let n = 0; n < ray.length; n++) { add(i, ray[n]); if (b[ray[n]]) break; }
    }
  }
  return out;
}
// Makes a move on the board, with the rook in castling and the pawn taken in passing. Returns the
// piece taken, and takeBack() undoes it.
export function put(b, m) {
  const from = m & 63, to = m >> 6 & 63, p = b[from];
  let taken = b[to];
  b[to] = m >> 12 ? (m >> 12) + (p & SIDE) : p;
  b[from] = 0;
  if ((p & 15) === P && !taken && (from ^ to) & 7) { // in passing
    const there = (from & 56) | (to & 7);
    taken = b[there];
    b[there] = 0;
  } else if ((p & 15) === K && Math.abs(from - to) === 2) {
    const [corner, beside] = to > from ? [to + 1, to - 1] : [to - 2, to + 1];
    b[beside] = b[corner];
    b[corner] = 0;
  }
  return taken;
}
export function takeBack(b, m, taken, passing) {
  const from = m & 63, to = m >> 6 & 63, p = m >> 12 ? P + (b[to] & SIDE) : b[to];
  b[from] = p;
  b[to] = taken;
  if ((p & 15) === P && to === passing && (from ^ to) & 7) {
    b[to] = 0;
    b[(from & 56) | (to & 7)] = taken;
  } else if ((p & 15) === K && Math.abs(from - to) === 2) {
    const [corner, beside] = to > from ? [to + 1, to - 1] : [to - 2, to + 1];
    b[corner] = b[beside];
    b[beside] = 0;
  }
}
// The square a pawn has just jumped over, if a pawn of the other side could take it there.
export function jumped(b, m) {
  const from = m & 63, to = m >> 6 & 63, p = b[to];
  if ((p & 15) !== P || Math.abs(from - to) !== 16) return -1;
  const over = (from + to) / 2, side = p >> 4;
  return STRIKE[side][over].some((i) => b[i] === P + (1 - side) * SIDE) ? over : -1;
}
export function legal(b, side, castle, passing, only = -1) {
  return reach(b, side, castle, passing, [], false, only).filter((m) => {
    const taken = put(b, m), safe = !inCheck(b, side);
    takeBack(b, m, taken, passing);
    return safe;
  });
}

// --- A game -----------------------------------------------------------------------------------------------
const BACK = [R, N, B, Q, K, B, N, R];
const setUp = () => spots.map((i) => { const r = i >> 3, c = i & 7; return r === 0 ? BACK[c] + SIDE : r === 1 ? P + SIDE : r === 6 ? P : r === 7 ? BACK[c] : 0; });
const identify = (s) => fingerprint([s.board.join(), sideToMove(s), s.castle, s.passing].join("/"));
export function newRound(starter) {
  const s = { board: setUp(), castle: 15, passing: -1, first: starter, turn: starter, winner: null, ended: null, check: false, last: null, count: 0, quiet: 0 };
  return { ...s, seen: [[identify(s), false]] };
}
export const movesFrom = (s, from) => (s.winner === null ? legal(s.board, sideToMove(s), s.castle, s.passing, from).map(unpack) : []);
const whole = (n) => Number.isInteger(n) && n >= 0 && n < 64;
export function canPlay(s, { from, to, promote }) {
  return s.winner === null && whole(from) && whole(to) && (promote === undefined || [N, B, R, Q].includes(promote)) && legal(s.board, sideToMove(s), s.castle, s.passing, from).includes(pack({ from, to, promote }));
}
// Not enough left for either side to give checkmate: bare kings, one knight or bishop, or only
// bishops that all stand on squares of one colour.
function tooFew(b) {
  const left = b.flatMap((p, i) => (p && (p & 15) !== K ? [[p & 15, ((i >> 3) + i) & 1]] : []));
  return left.length < 2 ? left.every(([t]) => t === N || t === B) : left.every(([t, colour]) => t === B && colour === left[0][1]);
}
// On time, a player with only a king left can't win: it is a draw.
export const canWin = (s, player) => { const side = player === s.first ? 0 : 1; return s.board.some((p) => p && p >> 4 === side && (p & 15) !== K); };
export function play(s, m) {
  if (s.winner !== null) return false;
  const me = s.turn, side = sideToMove(s);
  if (m.resign === true) return end(s, 1 - me, "resign");
  if (!canPlay(s, m)) return false;
  const move = pack(m), pawn = (s.board[m.from] & 15) === P, taken = put(s.board, move);
  s.castle = stillCastle(s.castle, move);
  s.passing = jumped(s.board, move);
  s.last = { from: m.from, to: m.to, taken };
  s.count++;
  s.quiet = taken || pawn ? 0 : s.quiet + 1;
  s.turn = 1 - me;
  s.check = inCheck(s.board, 1 - side);
  if (!s.quiet) s.seen = []; // no earlier position can come back
  s.seen.push([identify(s), s.check]);
  if (!legal(s.board, 1 - side, s.castle, s.passing).length) return s.check ? end(s, me, "mate") : end(s, -1, "stalemate");
  if (tooFew(s.board)) return end(s, -1, "few");
  if (s.seen.filter(([k]) => k === s.seen.at(-1)[0]).length >= REPEATS) return end(s, -1, "repeat");
  if (s.quiet >= QUIET) return end(s, -1, "quiet");
  return true;
}
