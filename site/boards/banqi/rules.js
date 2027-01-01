// Banqi, or dark chess: the rules, as usually played in Taiwan. Used by the page, the computer player
// and the room server.
//
// All 32 xiangqi pieces start face down and shuffled on 4 rows of 8 squares. A turn turns one over, or
// moves one of yours one square. The first piece turned over decides who is which colour.
//   - A piece takes one of its own rank or lower: general, advisor, elephant, chariot, horse, cannon,
//     soldier. But a soldier can take a general, and a general can't take a soldier.
//   - A cannon takes anything face up, by jumping over exactly one piece, face up or down.
//   - Taking every piece of the other side wins, and so does leaving it with nothing to do.
//   - 50 moves in all with nothing turned over or taken is a draw, and so is the same position three times.
import { A, C, E, H, K, P, R, SIDE, end, fingerprint } from "../xiangqi/rules.js";
export { A, C, E, H, K, P, R, SIDE };

export const moveTime = 30000; // online, with the clock on
export const ROWS = 4, COLUMNS = 8, SPOTS = 32, HIDDEN = 15, QUIET = 50, REPEATS = 3;
export const sideOf = (p) => p >> 4, typeOf = (p) => p & 15;
export const SET = [0, SIDE].flatMap((side) => [K, A, A, E, E, R, R, H, H, C, C, P, P, P, P, P].map((t) => t + side));
const RANK = { [K]: 7, [A]: 6, [E]: 5, [R]: 4, [H]: 3, [C]: 2, [P]: 1 };
export const beats = (a, b) => (a === C ? false : a === P ? b === P || b === K : a === K ? b !== P : RANK[a] >= RANK[b]); // not by jumping
const RAYS = Array.from({ length: SPOTS }, (_, i) => [[-1, 0], [0, 1], [1, 0], [0, -1]].map(([y, x]) => {
  const ray = [];
  for (let r = (i >> 3) + y, c = (i & 7) + x; r >= 0 && r < 4 && c >= 0 && c < 8; r += y, c += x) ray.push(r * 8 + c);
  return ray;
}));
// Every move of a side's face-up pieces, as from | to << 5.
export function reach(b, side, out = []) {
  for (let i = 0; i < SPOTS; i++) {
    const p = b[i], type = p & 15;
    if (!p || type === HIDDEN || p >> 4 !== side) continue;
    for (const ray of RAYS[i]) {
      if (!ray.length) continue;
      const q = b[ray[0]];
      if (!q || ((q & 15) !== HIDDEN && q >> 4 !== side && beats(type, q & 15))) out.push(i | ray[0] << 5);
      if (type !== C) continue;
      let n = 0;
      while (n < ray.length && !b[ray[n]]) n++;
      for (n++; n < ray.length && !b[ray[n]]; n++);
      if (n < ray.length) { const t = b[ray[n]]; if ((t & 15) !== HIDDEN && t >> 4 !== side) out.push(i | ray[n] << 5); }
    }
  }
  return out;
}
export const pack = ({ flip, from, to }) => (flip === undefined ? from | to << 5 : 1024 | flip);
export const unpack = (m) => (m & 1024 ? { flip: m & 31 } : { from: m & 31, to: m >> 5 });

// secret is what lies under each face-down piece. The server never sends it, and the computer player
// isn't given it. red is the player with the red pieces, or null until the first piece is turned over.
export function newRound(starter) {
  const secret = [...SET], dice = crypto.getRandomValues(new Uint32Array(SPOTS));
  for (let i = SPOTS - 1; i > 0; i--) { const j = dice[i] % (i + 1); [secret[i], secret[j]] = [secret[j], secret[i]]; }
  return { board: Array(SPOTS).fill(HIDDEN), secret, red: null, first: starter, turn: starter, winner: null, ended: null, last: null, count: 0, quiet: 0, taken: [], seen: [] };
}
export const sideToMove = (s) => (s.red === null ? null : s.turn === s.red ? 0 : 1);
export const movesFrom = (s, from) => (s.winner !== null || s.red === null ? [] : reach(s.board, sideToMove(s)).map(unpack).filter((m) => m.from === from));
const whole = (n) => Number.isInteger(n) && n >= 0 && n < SPOTS;
export function canPlay(s, { flip, from, to }) {
  if (s.winner !== null) return false;
  if (flip !== undefined) return from === undefined && whole(flip) && s.board[flip] === HIDDEN;
  return whole(from) && whole(to) && movesFrom(s, from).some((m) => m.to === to);
}
export function play(s, m) {
  if (s.winner !== null) return false;
  const me = s.turn;
  if (m.resign === true) return end(s, 1 - me, "resign");
  if (!canPlay(s, m)) return false;
  if (m.flip !== undefined) {
    const p = (s.board[m.flip] = s.secret[m.flip]);
    s.secret[m.flip] = 0;
    s.red ??= sideOf(p) ? 1 - me : me;
    s.last = { flip: m.flip, from: null, to: m.flip, taken: 0 };
  } else {
    const taken = s.board[m.to];
    s.board[m.to] = s.board[m.from];
    s.board[m.from] = 0;
    if (taken) s.taken.push(taken);
    s.last = { flip: null, from: m.from, to: m.to, taken };
  }
  const calm = m.flip === undefined && !s.last.taken, them = 1 - sideOfPlayer(s, me);
  s.count++;
  s.quiet = calm ? s.quiet + 1 : 0;
  s.turn = 1 - me;
  if (!calm) s.seen = [];
  const now = fingerprint(s.board.join() + s.turn);
  s.seen.push(now);
  if (s.taken.filter((p) => sideOf(p) === them).length === 16) return end(s, me, "all");
  if (!s.board.includes(HIDDEN) && !reach(s.board, them).length) return end(s, me, "stuck");
  if (s.seen.filter((k) => k === now).length >= REPEATS) return end(s, -1, "repeat");
  if (s.quiet >= QUIET) return end(s, -1, "quiet");
  return true;
}
export const sideOfPlayer = (s, p) => (s.red === null ? null : p === s.red ? 0 : 1);
