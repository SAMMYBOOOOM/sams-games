// The chess computer player: what a position is worth, for the search in ../search.js.
import { rootMoves, search, stamps } from "../search.js";
import * as rules from "./rules.js";

const { B, K, N, P, Q, R, REPEATS, SIDE, inCheck, jumped, legal, put, reach, sideToMove, stillCastle, takeBack } = rules;
// Easy sees only the next move or two and is careless. Hard thinks for as long as "ms" allows.
export const LEVELS = { easy: { depth: 2, ms: 1500, noise: 110, calm: false }, medium: { depth: 3, ms: 1500, noise: 25 }, hard: { depth: 40, ms: 2000 } };

const WORTH = [0, 100, 320, 335, 500, 950, 0];
const HEAVY = [0, 0, 1, 1, 2, 4, 0]; // how much is left: 24 at the start, and 0 in a pawn ending
// "up" counts rows from the piece's own edge, and "mid" is how near the middle it is, from 0 to 6.
function place(type, up, c) {
  const edge = Math.min(c, 7 - c), mid = edge + Math.min(up, 7 - up);
  if (type === P) return [0, edge === 3 ? -18 : 6, edge === 3 ? 4 : edge === 2 ? -4 : 2, edge === 3 ? 24 : edge * 3, edge === 3 ? 30 : 6 + edge * 3, 22 + edge * 4, 55, 0][up];
  if (type === N) return mid * 10 - 38 + (up === 0 ? -8 : 0);
  if (type === B) return mid * 5 - 14 + (up === 0 ? -8 : 0) + (up === 1 && edge === 1 ? 12 : 0);
  if (type === R) return up === 6 ? 16 : up === 0 && edge > 1 ? 7 : 0;
  if (type === Q) return mid * 2 - 6 + (up > 1 && up < 5 ? -3 : 0);
  return 0;
}
// The king hides at first, and comes to the middle near the end.
const HIDE = (up, c) => (up === 0 ? [22, 32, 12, -8, 0, -10, 34, 24][c] : -18 * up - 6 * Math.min(c, 7 - c)), ROAM = (up, c) => (Math.min(c, 7 - c) + Math.min(up, 7 - up)) * 9 - 27;
const VALUE = new Int32Array(32 * 64), HIDDEN = [new Int32Array(64), new Int32Array(64)], ROAMING = [new Int32Array(64), new Int32Array(64)];
const far = (a, b) => Math.max(Math.abs((a >> 3) - (b >> 3)), Math.abs((a & 7) - (b & 7)));
for (let i = 0; i < 64; i++) {
  const r = i >> 3, c = i & 7;
  for (let type = P; type <= Q; type++) {
    VALUE[type << 6 | i] = WORTH[type] + place(type, 7 - r, c);
    VALUE[type + SIDE << 6 | i] = -(WORTH[type] + place(type, r, c));
  }
  [7 - r, r].forEach((up, side) => { HIDDEN[side][i] = HIDE(up, c); ROAMING[side][i] = ROAM(up, c); });
}
const ONE = stamps(32 * 64, 9), TWO = stamps(32 * 64, 10), MORE1 = stamps(16 + 65, 11), MORE2 = stamps(16 + 65, 12), [TURN1, TURN2] = stamps(2, 13);
// A pawn with no enemy pawn ahead of it, in its column or the ones beside it.
const AHEAD = [0, 1].map((side) => Array.from({ length: 64 }, (_, i) => Array.from({ length: 64 }, (_, t) => t).filter((t) => Math.abs((t & 7) - (i & 7)) < 2 && (side ? t >> 3 > i >> 3 : t >> 3 < i >> 3))));

export class Position {
  constructor(s) {
    this.b = Int8Array.from(s.board);
    this.kings = [this.b.indexOf(K), this.b.indexOf(K + SIDE)];
    this.total = this.h1 = this.h2 = this.heavy = this.side = 0;
    this.castle = s.castle;
    this.passing = s.passing;
    this.b.forEach((p, i) => { if (p) this.change(p, i, 1); });
    this.extra();
    if (sideToMove(s)) this.pass();
    this.done = [];
  }
  change(p, i, way) { const n = p << 6 | i; this.total += way * VALUE[n]; this.heavy += way * HEAVY[p & 15]; this.h1 ^= ONE[n]; this.h2 ^= TWO[n]; }
  extra() { this.h1 ^= MORE1[this.castle] ^ MORE1[17 + this.passing]; this.h2 ^= MORE2[this.castle] ^ MORE2[17 + this.passing]; }
  pass() { this.side = 1 - this.side; this.h1 ^= TURN1; this.h2 ^= TURN2; }
  unpass() { this.pass(); }
  mayPass() { return this.heavy > 4; }
  moves(list, capturesOnly) { reach(this.b, this.side, this.castle, this.passing, list, capturesOnly); }
  check() { return inCheck(this.b, this.side, this.kings[this.side]); }
  stuck() { return this.check() ? -1 : 0; }
  score() {
    const { b, kings: [k0, k1] } = this, late = Math.max(0, 24 - this.heavy) / 24;
    let sum = this.total + (HIDDEN[0][k0] - HIDDEN[1][k1]) * (1 - late) + (ROAMING[0][k0] - ROAMING[1][k1]) * late;
    if (late > 0.3) {
      for (let i = 8; i < 56; i++) {
        const p = b[i];
        if ((p & 15) !== P) continue;
        const side = p >> 4, them = P + (1 - side) * SIDE;
        let free = true;
        for (const t of AHEAD[side][i]) if (b[t] === them) { free = false; break; }
        if (free) { const up = side ? i >> 3 : 7 - (i >> 3); sum += (side ? -1 : 1) * up * up * 4 * late; }
      }
      // Well ahead near the end: bring the king over, to help with checkmate.
      if (this.heavy < 8 && Math.abs(this.total) > 350) sum += (this.total > 0 ? 1 : -1) * (7 - far(k0, k1)) * 8;
    }
    return Math.round(this.side ? -sum : sum) + 8;
  }
  gain(m) {
    const p = this.b[m >> 6 & 63], up = m >> 12;
    return (p || up ? 2000 : 0) + (p ? WORTH[p & 15] * 4 - WORTH[this.b[m & 63] & 15] / 4 : 0) + (up === Q ? 3000 : up ? -1500 : 0);
  }
  make(m) {
    const { b, side, castle, passing } = this, from = m & 63, to = m >> 6 & 63, p = b[from], taken = put(b, m), king = (p & 15) === K;
    if (king) this.kings[side] = to;
    if (this.check()) {
      takeBack(b, m, taken, passing);
      if (king) this.kings[side] = from;
      return false;
    }
    this.done.push(m, taken, castle, passing);
    this.count(m, p, taken, passing, 1);
    this.extra();
    this.castle = stillCastle(castle, m);
    this.passing = jumped(b, m);
    this.extra();
    this.pass();
    return true;
  }
  undo() {
    const { b, done } = this;
    this.extra();
    this.passing = done.pop();
    this.castle = done.pop();
    this.extra();
    const taken = done.pop(), m = done.pop();
    this.pass();
    takeBack(b, m, taken, this.passing);
    const p = b[m & 63];
    if ((p & 15) === K) this.kings[this.side] = m & 63;
    this.count(m, p, taken, this.passing, -1);
  }
  // Updates the total and the identifying numbers for the piece p making a move, or unmaking it.
  count(m, p, taken, passing, way) {
    const from = m & 63, to = m >> 6 & 63;
    this.change(p, from, -way);
    this.change(m >> 12 ? (m >> 12) + (p & SIDE) : p, to, way);
    if (taken) this.change(taken, (p & 15) === P && to === passing && (from ^ to) & 7 ? (from & 56) | (to & 7) : to, -way);
    if ((p & 15) === K && Math.abs(from - to) === 2) {
      const rook = R + (p & SIDE);
      this.change(rook, to > from ? to + 1 : to - 2, -way);
      this.change(rook, to > from ? to - 1 : to + 1, way);
    }
  }
}
// settings.only weighs just that one move.
export function think(s, settings, random) {
  return search(new Position(s), rootMoves(s, rules, settings.only ? [settings.only] : legal([...s.board], sideToMove(s), s.castle, s.passing), REPEATS), settings, random);
}
// Its first few moves vary, so that games against it differ. ms can shorten its time to think.
export const choose = (s, level, random, ms = Infinity) => rules.unpack(think(s, { ...LEVELS[level], ms: Math.min(ms, LEVELS[level].ms), ...(level === "hard" && s.count < 6 ? { noise: 15, depth: 5 } : {}) }, random).m);
