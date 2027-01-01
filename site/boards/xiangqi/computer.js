// The xiangqi computer player: what a position is worth, for the search in ../search.js.
import { rootMoves, search, stamps } from "../search.js";
import * as rules from "./rules.js";

const { A, C, E, H, K, P, R, REPEATS, SIDE, SPOTS, inCheck, legal, reach, sideToMove } = rules;
// Easy sees only the next move or two and is careless. Hard thinks for as long as "ms" allows.
export const LEVELS = { easy: { depth: 2, ms: 1500, noise: 130, calm: false }, medium: { depth: 3, ms: 1500, noise: 25 }, hard: { depth: 40, ms: 2000 } };

// The worth of each piece on each point, seen from the bottom. "up" counts rows from its own edge.
const WORTH = { [K]: 0, [A]: 200, [E]: 200, [H]: 420, [R]: 950, [C]: 470, [P]: 90 };
const HORSE_UP = [-25, -5, 10, 12, 20, 32, 38, 38, 22, 5], SOLDIER_UP = [0, 0, 0, 0, 12, 75, 90, 105, 95, 25];
function place(type, up, c) {
  const off = Math.abs(c - 4);
  if (type === K) return up === 0 && !off ? 12 : -14 * up;
  if (type === A) return off === 0 ? 6 : 0;
  if (type === E) return off === 0 ? 10 : off === 4 ? -6 : 2;
  if (type === H) return HORSE_UP[up] - off * 6 + (up === 1 && !off ? -25 : 0);
  if (type === R) return (up === 0 && off === 4 ? -18 : up >= 5 ? 10 : 0) + (off === 1 ? 8 : 0);
  if (type === C) return (off === 0 ? 24 : 0) + (up >= 7 ? 8 : 0) - (up === 0 ? 4 : 0);
  return SOLDIER_UP[up] + (up >= 5 ? 24 - off * 9 : off === 0 ? 8 : 0);
}
const VALUE = new Int32Array(32 * 128); // for red: black's pieces are below 0
for (const type of [K, A, E, H, R, C, P]) for (let i = 0; i < SPOTS; i++) {
  const r = Math.floor(i / 9), c = i % 9;
  VALUE[type << 7 | i] = WORTH[type] + place(type, 9 - r, c);
  VALUE[type + SIDE << 7 | i] = -(WORTH[type] + place(type, r, c));
}
const ONE = stamps(32 * 128, 1), TWO = stamps(32 * 128, 2), [TURN1, TURN2] = stamps(2, 3);

export class Position {
  constructor(s) {
    this.b = Int8Array.from(s.board);
    this.side = 0;
    this.kings = [this.b.indexOf(K), this.b.indexOf(K + SIDE)];
    this.total = this.h1 = this.h2 = 0;
    this.b.forEach((p, i) => { if (p) this.change(p, i, 1); });
    if (sideToMove(s)) this.pass();
    this.done = [];
  }
  change(p, i, way) { const n = p << 7 | i; this.total += way * VALUE[n]; this.h1 ^= ONE[n]; this.h2 ^= TWO[n]; }
  pass() { this.side = 1 - this.side; this.h1 ^= TURN1; this.h2 ^= TURN2; }
  unpass() { this.pass(); }
  moves(list, capturesOnly) { reach(this.b, this.side, list, capturesOnly); }
  check() { return inCheck(this.b, this.side, this.kings[this.side]); }
  score() { return (this.side ? -this.total : this.total) + 6; }
  stuck() { return -1; }
  gain(m) { const p = this.b[m >> 7]; return p ? 2000 + WORTH[p & 15] * 4 - WORTH[this.b[m & 127] & 15] / 4 : 0; }
  make(m) {
    const from = m & 127, to = m >> 7, { b } = this, p = b[from], taken = b[to];
    b[to] = p;
    b[from] = 0;
    if ((p & 15) === K) this.kings[this.side] = to;
    if (this.check()) {
      b[from] = p;
      b[to] = taken;
      if ((p & 15) === K) this.kings[this.side] = from;
      return false;
    }
    if (taken) this.change(taken, to, -1);
    this.change(p, from, -1);
    this.change(p, to, 1);
    this.done.push(m, taken);
    this.pass();
    return true;
  }
  undo() {
    const taken = this.done.pop(), m = this.done.pop(), from = m & 127, to = m >> 7, p = this.b[to];
    this.pass();
    this.change(p, to, -1);
    this.change(p, from, 1);
    if (taken) this.change(taken, to, 1);
    this.b[from] = p;
    this.b[to] = taken;
    if ((p & 15) === K) this.kings[this.side] = from;
  }
}
// settings.only weighs just that one move.
export function think(s, settings, random) {
  return search(new Position(s), rootMoves(s, rules, settings.only ? [settings.only] : legal([...s.board], sideToMove(s)), REPEATS), settings, random);
}
// Its first few moves vary, so that games against it differ. ms can shorten its time to think.
export const choose = (s, level, random, ms = Infinity) => rules.unpack(think(s, { ...LEVELS[level], ms: Math.min(ms, LEVELS[level].ms), ...(level === "hard" && s.count < 6 ? { noise: 12, depth: 5 } : {}) }, random).m);
