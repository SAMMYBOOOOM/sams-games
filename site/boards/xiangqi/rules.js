// Xiangqi, or Chinese chess: the rules. Used by the page, the computer player and the room server.
//
// The board is 10 rows of 9 points, numbered from the top left. Side 0 is red: it starts at the
// bottom and moves first. Side 1 is black. A player can be either, so the state says who is red.
//   - With no allowed move you lose, whether or not you are in check.
//   - The same position three times is a draw, unless one side gave check with every move in between.
//     Then that side loses. The rule against chasing a piece for ever is not applied: that is a draw.
//   - 60 moves each with nothing captured is a draw.
export const moveTime = 60000; // online, with the clock on
export const ROWS = 10, SPOTS = 90, SIDE = 16; // a piece is its type, plus SIDE for black
export const K = 1, A = 2, E = 3, H = 4, R = 5, C = 6, P = 7; // general, advisor, elephant, horse, chariot, cannon, soldier
export const QUIET = 120, REPEATS = 3;
export const sideOf = (p) => p >> 4, typeOf = (p) => p & 15;

// Where each piece can go from each point, worked out once.
const spots = Array.from({ length: SPOTS }, (_, i) => i);
const at = (r, c) => (r >= 0 && r < 10 && c >= 0 && c < 9 ? r * 9 + c : -1);
const STRAIGHT = [[-1, 0], [0, 1], [1, 0], [0, -1]], SLANT = [[-1, -1], [-1, 1], [1, 1], [1, -1]];
const each = (f) => spots.map((i) => f(Math.floor(i / 9), i % 9, i));
const inPalace = (i) => i >= 0 && i % 9 >= 3 && i % 9 <= 5 && (i < 27 || i >= 63);
const RAYS = each((r, c) => STRAIGHT.map(([y, x]) => { const ray = []; for (let n = 1, t; (t = at(r + y * n, c + x * n)) >= 0; n++) ray.push(t); return ray; }));
const GENERAL = each((r, c) => STRAIGHT.map(([y, x]) => at(r + y, c + x)).filter(inPalace));
const ADVISOR = each((r, c) => SLANT.map(([y, x]) => at(r + y, c + x)).filter(inPalace));
// Pairs: the point that must be empty, then the point reached.
const ELEPHANT = each((r, c) => SLANT.flatMap(([y, x]) => { const t = at(r + 2 * y, c + 2 * x); return t >= 0 && r < 5 === t < 45 ? [at(r + y, c + x), t] : []; }));
const LEAPS = STRAIGHT.flatMap(([y, x]) => [-1, 1].map((s) => [y, x, y * 2 + (y ? 0 : s), x * 2 + (x ? 0 : s)]));
const HORSE = each((r, c) => LEAPS.flatMap(([y, x, dy, dx]) => { const t = at(r + dy, c + dx); return t >= 0 ? [at(r + y, c + x), t] : []; }));
const HORSE_TO = each((r, c, i) => spots.flatMap((from) => { const h = HORSE[from], n = h.findIndex((t, j) => j % 2 && t === i); return n < 0 ? [] : [h[n - 1], from]; }));
const SOLDIER = [0, 1].map((side) => each((r, c) => [at(side ? r + 1 : r - 1, c), ...((side ? r > 4 : r < 5) ? [at(r, c - 1), at(r, c + 1)] : [])].filter((t) => t >= 0)));
const SOLDIER_TO = [0, 1].map((side) => each((r, c, i) => spots.filter((from) => SOLDIER[side][from].includes(i))));

export const pack = ({ from, to }) => from | to << 7;
export const unpack = (m) => ({ from: m & 127, to: m >> 7 & 127 });

// Every move of a side's pieces, before asking whether its general would be left in check.
export function reach(b, side, out, capturesOnly = false, only = -1) {
  const add = (from, to) => { const p = b[to]; if (p ? p >> 4 !== side : !capturesOnly) out.push(from | to << 7); };
  for (let i = only < 0 ? 0 : only, end = only < 0 ? SPOTS : only + 1; i < end; i++) {
    const p = b[i];
    if (!p || p >> 4 !== side) continue;
    const type = p & 15;
    if (type === R || type === C) {
      for (const ray of RAYS[i]) {
        let n = 0;
        for (; n < ray.length && !b[ray[n]]; n++) if (!capturesOnly) out.push(i | ray[n] << 7);
        if (type === C) for (n++; n < ray.length && !b[ray[n]]; n++); // over one piece, to the next
        if (n < ray.length) add(i, ray[n]);
      }
    } else if (type === H || type === E) {
      const list = type === H ? HORSE[i] : ELEPHANT[i];
      for (let n = 0; n < list.length; n += 2) if (!b[list[n]]) add(i, list[n + 1]);
    } else for (const to of type === P ? SOLDIER[side][i] : type === K ? GENERAL[i] : ADVISOR[i]) add(i, to);
  }
  return out;
}
// Whether the general of "side", at k, could be taken now. Two generals facing each other count.
export function inCheck(b, side, k = b.indexOf(K + side * SIDE)) {
  const them = (1 - side) * SIDE;
  for (let d = 0; d < 4; d++) {
    const ray = RAYS[k][d];
    let n = 0;
    while (n < ray.length && !b[ray[n]]) n++;
    if (n === ray.length) continue;
    const p = b[ray[n]];
    if (p === R + them || (p === K + them && d % 2 === 0)) return true;
    for (n++; n < ray.length && !b[ray[n]]; n++);
    if (n < ray.length && b[ray[n]] === C + them) return true;
  }
  const horses = HORSE_TO[k];
  for (let n = 0; n < horses.length; n += 2) if (b[horses[n + 1]] === H + them && !b[horses[n]]) return true;
  for (const from of SOLDIER_TO[1 - side][k]) if (b[from] === P + them) return true;
  return false;
}
// The moves a side may really make, packed as numbers. "only" limits it to the piece on one point.
export function legal(b, side, only = -1) {
  return reach(b, side, [], false, only).filter((m) => {
    const { from, to } = unpack(m), taken = b[to];
    b[to] = b[from];
    b[from] = 0;
    const safe = !inCheck(b, side);
    b[from] = b[to];
    b[to] = taken;
    return safe;
  });
}

// --- Positions that come back. Shogi uses these too ------------------------------------------------------
// s.seen holds [a number for the position, whether the move that made it gave check].
export function fingerprint(text) {
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    a = Math.imul(a ^ c, 2654435761);
    b = Math.imul(b ^ c, 1597334677);
  }
  a = Math.imul(a ^ a >>> 16, 2246822507) ^ Math.imul(b ^ b >>> 13, 3266489909);
  b = Math.imul(b ^ b >>> 16, 2246822507) ^ Math.imul(a ^ a >>> 13, 3266489909);
  return 4294967296 * (2097151 & b) + (a >>> 0);
}
// Whether the latest position has now come up this many times: null if not, else "repeat" for a draw,
// or "mover" or "other" for the side that has to lose because it gave check every time.
export function repeated(seen, times) {
  const now = seen.at(-1)[0];
  if (seen.filter(([k]) => k === now).length < times) return null;
  const since = seen.slice(seen.findIndex(([k]) => k === now) + 1).reverse();
  const always = (n) => since.every(([, check], i) => i % 2 !== n || check);
  return always(0) === always(1) ? "repeat" : always(0) ? "mover" : "other";
}

// --- A game -----------------------------------------------------------------------------------------------
const BACK = [R, H, E, A, K, A, E, H, R];
function setUp() {
  const b = Array(SPOTS).fill(0);
  BACK.forEach((t, c) => { b[c] = t + SIDE; b[81 + c] = t; });
  for (const c of [1, 7]) { b[18 + c] = C + SIDE; b[63 + c] = C; }
  for (let c = 0; c < 9; c += 2) { b[27 + c] = P + SIDE; b[54 + c] = P; }
  return b;
}
const identify = (s) => fingerprint(s.board.join() + sideToMove(s));
export const sideToMove = (s) => (s.turn === s.first ? 0 : 1);
export const playerOf = (s, side) => (side ? 1 - s.first : s.first);
export function newRound(starter) {
  const s = { board: setUp(), first: starter, turn: starter, winner: null, ended: null, check: false, last: null, count: 0, quiet: 0 };
  return { ...s, seen: [[identify(s), false]] };
}
export const movesFrom = (s, from) => (s.winner === null ? legal(s.board, sideToMove(s), from).map(unpack) : []);
export function canPlay(s, { from, to }) {
  return s.winner === null && Number.isInteger(from) && from >= 0 && from < SPOTS && Number.isInteger(to) && legal(s.board, sideToMove(s), from).includes(pack({ from, to })) && to < SPOTS && to >= 0;
}
export function end(s, winner, why) {
  s.winner = winner;
  s.ended = why;
  return true;
}
export function play(s, m) {
  if (s.winner !== null) return false;
  const me = s.turn, side = sideToMove(s);
  if (m.resign === true) return end(s, 1 - me, "resign");
  if (!canPlay(s, m)) return false;
  const taken = s.board[m.to];
  s.board[m.to] = s.board[m.from];
  s.board[m.from] = 0;
  s.last = { from: m.from, to: m.to, taken };
  s.count++;
  s.quiet = taken ? 0 : s.quiet + 1;
  s.turn = 1 - me;
  s.check = inCheck(s.board, 1 - side);
  if (taken) s.seen = []; // no earlier position can come back
  s.seen.push([identify(s), s.check]);
  if (!legal(s.board, 1 - side).length) return end(s, me, s.check ? "mate" : "stuck");
  const again = repeated(s.seen, REPEATS);
  if (again) return again === "repeat" ? end(s, -1, "repeat") : end(s, again === "mover" ? 1 - me : me, "chase");
  if (s.quiet >= QUIET) return end(s, -1, "quiet");
  return true;
}
