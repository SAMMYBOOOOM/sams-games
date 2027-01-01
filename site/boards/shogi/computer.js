// The shogi computer player: what a position is worth, for the search in ../search.js.
import { rootMoves, search, stamps } from "../search.js";
import * as rules from "./rules.js";

const { B, DROP, G, K, L, N, P, R, REPEATS, S, SIDE, UP, canDeclare, inCheck, legal, plain, put, reach, sideToMove, takeBack } = rules;
// Easy sees only the next move or two and is careless. Hard thinks for as long as "ms" allows.
export const LEVELS = { easy: { depth: 2, ms: 2000, noise: 130, calm: false }, medium: { depth: 3, ms: 2000, noise: 25 }, hard: { depth: 40, ms: 2500 } };

const WORTH = Array(16).fill(0);
Object.entries({ [P]: 90, [L]: 235, [N]: 255, [S]: 370, [G]: 445, [B]: 570, [R]: 645, [P + UP]: 500, [L + UP]: 480, [N + UP]: 490, [S + UP]: 480, [B + UP]: 830, [R + UP]: 950 }).forEach(([t, v]) => { WORTH[t] = v; });
const HELD = WORTH.map((v) => Math.round(v * 1.08)); // in hand, ready to go anywhere
// "up" counts rows from the piece's own edge. The king is safer at the side, and out of the way.
function place(type, up, c) {
  const off = Math.abs(c - 4);
  if (type === K) return up > 6 ? 0 : off * 14 - up * 28;
  if (type === P) return up * 4 + (up === 3 && (c === 7 || c === 2) ? 10 : 0);
  if (type === N) return up > 2 ? -10 : 0;
  if (type === S) return up * 5 - off * 3;
  if (type === G) return up > 2 ? -12 : up === 1 ? 6 : 0;
  return 0;
}
const VALUE = new Int32Array(32 * 128); // for side 0: the other side's pieces are below 0
for (let type = P; type <= R + UP; type++) for (let i = 0; i < 81; i++) {
  const r = Math.floor(i / 9), c = i % 9;
  VALUE[type << 7 | i] = WORTH[type] + place(type, 8 - r, c);
  VALUE[type + SIDE << 7 | i] = -(WORTH[type] + place(type, r, 8 - c));
}
// Pieces near a king: attackers of the other side's, and defenders of their own.
const ATTACK = [0, 62, 38, 18, 7, 0, 0, 0, 0], DEFEND = [0, 34, 18, 6, 0, 0, 0, 0, 0];
const WEIGHT = Array(16).fill(0);
for (const t of [G, S, P + UP, L + UP, N + UP, S + UP]) WEIGHT[t] = 1;
WEIGHT[B + UP] = WEIGHT[R + UP] = 1.3;
WEIGHT[N] = WEIGHT[P] = 0.3;
const FAR = Int8Array.from({ length: 81 * 81 }, (_, n) => { const a = Math.floor(n / 81), b = n % 81; return Math.max(Math.abs(Math.floor(a / 9) - Math.floor(b / 9)), Math.abs(a % 9 - b % 9)); });
const NEAR_THEM = new Int32Array(16 * 9), NEAR_US = new Int32Array(16 * 9);
for (let t = 0; t < 16; t++) for (let d = 0; d < 9; d++) { NEAR_THEM[t * 9 + d] = WEIGHT[t] * ATTACK[d]; NEAR_US[t * 9 + d] = t === B + UP || t === R + UP ? 0 : WEIGHT[t] * DEFEND[d]; }

const ONE = stamps(32 * 128, 4), TWO = stamps(32 * 128, 5), HAND1 = stamps(16 * 20, 6), HAND2 = stamps(16 * 20, 7), [TURN1, TURN2] = stamps(2, 8);

export class Position {
  constructor(s) {
    this.b = Int8Array.from(s.board);
    this.hands = s.hands.map((l) => [...l]);
    this.kings = [this.b.indexOf(K), this.b.indexOf(K + SIDE)];
    this.total = this.h1 = this.h2 = 0;
    this.b.forEach((p, i) => { if (p) this.change(p, i, 1); });
    this.hands.forEach((l, side) => l.forEach((n, type) => { for (let i = 0; i < n; i++) this.hold(side, type, i, 1); }));
    this.side = 0;
    this.keen = true;
    if (sideToMove(s)) this.pass();
    this.done = [];
  }
  change(p, i, way) { const n = p << 7 | i; this.total += way * VALUE[n]; this.h1 ^= ONE[n]; this.h2 ^= TWO[n]; }
  // One more or one fewer in hand, where it is or was number n of its type.
  hold(side, type, n, way) { const i = (side * 8 + type) * 20 + n; this.total += (side ? -way : way) * HELD[type]; this.h1 ^= HAND1[i]; this.h2 ^= HAND2[i]; }
  pass() { this.side = 1 - this.side; this.h1 ^= TURN1; this.h2 ^= TURN2; }
  unpass() { this.pass(); }
  moves(list, capturesOnly) { reach(this.b, this.hands[this.side], this.side, list, { capturesOnly, keen: this.keen }); }
  check() { return inCheck(this.b, this.side, this.kings[this.side]); }
  score() {
    const { b, kings: [k0, k1] } = this;
    let sum = this.total;
    for (let i = 0; i < 81; i++) {
      const p = b[i];
      if (!p) continue;
      const t = (p & 15) * 9;
      if (p < SIDE) sum += NEAR_THEM[t + FAR[k1 * 81 + i]] + NEAR_US[t + FAR[k0 * 81 + i]];
      else sum -= NEAR_THEM[t + FAR[k0 * 81 + i]] + NEAR_US[t + FAR[k1 * 81 + i]];
    }
    return (this.side ? -sum : sum) + 15;
  }
  // No move is a loss, except that dropping a pawn to give checkmate isn't allowed.
  stuck() { return (this.done.at(-2) & 127) === DROP + P ? 1 : -1; }
  gain(m) {
    const from = m & 127, p = this.b[m >> 7 & 127], up = m >> 14;
    if (!p && !up) return 0;
    const t = from > 80 ? 0 : this.b[from] & 15;
    return 2000 + (p ? (WORTH[p & 15] + WORTH[plain(p & 15)]) * 2 - WORTH[t] / 4 : 0) + (up ? WORTH[t + UP] - WORTH[t] : 0);
  }
  make(m) {
    const from = m & 127, to = m >> 7 & 127, { b, side } = this, hand = this.hands[side];
    const p = from > 80 ? 0 : b[from], taken = put(b, hand, side, m), king = (p & 15) === K;
    if (king) this.kings[side] = to;
    if (this.check()) {
      takeBack(b, hand, side, m, taken);
      if (king) this.kings[side] = from;
      return false;
    }
    this.count(m, taken, 1);
    this.done.push(m, taken);
    this.pass();
    return true;
  }
  undo() {
    const taken = this.done.pop(), m = this.done.pop(), { b } = this;
    this.pass();
    this.count(m, taken, -1);
    takeBack(b, this.hands[this.side], this.side, m, taken);
    if ((b[m & 127] & 15) === K && (m & 127) < 81) this.kings[this.side] = m & 127;
  }
  // Updates the total and the identifying numbers. Called with the move on the board, both ways.
  count(m, taken, way) {
    const from = m & 127, to = m >> 7 & 127, now = this.b[to], hand = this.hands[this.side];
    this.change(now, to, way);
    if (from > 80) return this.hold(this.side, from - DROP, hand[from - DROP], -way);
    this.change(m >> 14 ? now - UP : now, from, -way);
    if (!taken) return;
    const type = plain(taken & 15);
    this.change(taken, to, -way);
    this.hold(this.side, type, hand[type] - 1, way);
  }
}
// settings.only weighs just that one move.
export function think(s, settings, random) {
  return search(new Position(s), rootMoves(s, rules, settings.only ? [settings.only] : legal([...s.board], s.hands.map((l) => [...l]), sideToMove(s)), REPEATS), settings, random);
}
// Its first few moves vary, so that games against it differ. ms can shorten its time to think.
export const choose = (s, level, random, ms = Infinity) => (canDeclare(s) ? { declare: true }
  : rules.unpack(think(s, { ...LEVELS[level], ms: Math.min(ms, LEVELS[level].ms), ...(level === "hard" && s.count < 6 ? { noise: 12, depth: 4 } : {}) }, random).m));
