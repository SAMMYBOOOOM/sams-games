// Ultimate Tic-Tac-Toe: the rules, and a computer player. Used by the page and by the room server.
//
// Nine small boards make one big one. The square you choose in a small board is the small board where
// the other player must play next. If that one is won or full, they can play in any open board.
// Three small boards in a row wins. With no squares left to play, it is a draw.
import { LINES } from "../endless/rules.js";

export const OPEN = -1, SHARED = 2; // a small board is OPEN, won by 0 or 1, or SHARED: full with no winner
const lineIn = (all, at, p) => LINES.find((l) => l.every((c) => all[at + c] === p)) ?? null;

// cells[board * 9 + square] is 0, 1 or -1. next is the board to play in, or -1 for any open one.
export const newRound = (starter) => ({ cells: Array(81).fill(-1), boards: Array(9).fill(OPEN), next: -1, last: null, turn: starter, winner: null, line: null });
export const canPlayIn = (s, board) => s.winner === null && s.boards[board] === OPEN && (s.next === -1 || s.next === board);
export const canPlace = (s, cell) => Number.isInteger(cell) && cell >= 0 && cell < 81 && s.cells[cell] === -1 && canPlayIn(s, Math.floor(cell / 9));
export function play(s, { cell }) {
  if (!canPlace(s, cell)) return false;
  const me = s.turn, board = Math.floor(cell / 9), at = board * 9;
  s.cells[cell] = me;
  s.last = cell;
  if (lineIn(s.cells, at, me)) s.boards[board] = me;
  else if (s.cells.slice(at, at + 9).every((c) => c !== -1)) s.boards[board] = SHARED;
  s.next = s.boards[cell % 9] === OPEN ? cell % 9 : -1;
  s.turn = 1 - me;
  s.line = lineIn(s.boards, 0, me);
  if (s.line) s.winner = me;
  else if (!s.boards.includes(OPEN)) s.winner = -1;
  return true;
}

// --- The computer player ------------------------------------------------------------------------------
// It plays many quick random games from here, and more of them for the moves that turn out well
// (Monte Carlo tree search). "games" sets the level, and "ms" keeps a slow phone from waiting long.
export const LEVELS = { easy: { games: 40, ms: 700 }, medium: { games: 400, ms: 700 }, hard: { games: 40000, ms: 700 } };
const WINS = Uint8Array.from({ length: 512 }, (_, m) => +LINES.some(([a, b, c]) => m >> a & m >> b & m >> c & 1));
const SQUARES = Array.from({ length: 512 }, (_, m) => [0, 1, 2, 3, 4, 5, 6, 7, 8].filter((c) => !(m >> c & 1))); // the free ones

// The same game as sets of bits, which is much faster: marks[player * 9 + board].
class Quick {
  constructor(from) {
    if (from instanceof Quick) {
      this.marks = from.marks.slice();
      this.won = [from.won[0], from.won[1]];
      Object.assign(this, { shut: from.shut, next: from.next, turn: from.turn, winner: from.winner });
      return;
    }
    this.marks = new Uint16Array(18);
    from.cells.forEach((p, i) => { if (p >= 0) this.marks[p * 9 + Math.floor(i / 9)] |= 1 << i % 9; });
    this.won = [0, 0];
    this.shut = 0;
    from.boards.forEach((b, i) => { if (b !== OPEN) this.shut |= 1 << i; if (b === 0 || b === 1) this.won[b] |= 1 << i; });
    Object.assign(this, { next: from.next, turn: from.turn, winner: from.winner });
  }
  free(b) { return SQUARES[this.marks[b] | this.marks[9 + b]]; }
  options() { return (this.next >= 0 ? [this.next] : SQUARES[this.shut]).flatMap((b) => this.free(b).map((c) => b * 9 + c)); }
  move(b, c) {
    const me = this.turn, m = (this.marks[me * 9 + b] |= 1 << c);
    if (WINS[m]) {
      this.shut |= 1 << b;
      this.won[me] |= 1 << b;
      if (WINS[this.won[me]]) this.winner = me;
    } else if ((m | this.marks[(1 - me) * 9 + b]) === 511) this.shut |= 1 << b;
    if (this.winner === null && this.shut === 511) this.winner = -1;
    this.next = this.shut >> c & 1 ? -1 : c;
    this.turn = 1 - me;
  }
  // To the end at random, except that a winning small board is always taken.
  finish(random) {
    while (this.winner === null) {
      const open = SQUARES[this.shut], b = this.next >= 0 ? this.next : open[Math.floor(random() * open.length)];
      const free = this.free(b), mine = this.marks[this.turn * 9 + b];
      let c = free[Math.floor(random() * free.length)];
      for (const f of free) if (WINS[mine | 1 << f]) { c = f; break; }
      this.move(b, c);
    }
    return this.winner;
  }
}
export function choose(s, level, random = Math.random) {
  const { games, ms } = LEVELS[level], start = new Quick(s), until = Date.now() + ms;
  const node = (cell, state) => ({ cell, untried: state.winner === null ? state.options() : [], children: [], visits: 0, score: 0, by: 1 - state.turn });
  const root = node(null, start);
  for (let i = 0; i < games && (i % 32 || Date.now() < until); i++) {
    const state = new Quick(start), path = [root];
    let at = root;
    while (!at.untried.length && at.children.length) {
      const log = Math.log(at.visits);
      let best = null, most = -Infinity;
      for (const c of at.children) { const v = c.score / c.visits + 0.9 * Math.sqrt(log / c.visits); if (v > most) { most = v; best = c; } }
      at = best;
      state.move(Math.floor(at.cell / 9), at.cell % 9);
      path.push(at);
    }
    if (at.untried.length) {
      const [cell] = at.untried.splice(Math.floor(random() * at.untried.length), 1);
      state.move(Math.floor(cell / 9), cell % 9);
      const child = node(cell, state);
      at.children.push(child);
      path.push(child);
    }
    const winner = state.finish(random);
    for (const n of path) { n.visits++; n.score += winner === -1 ? 0.5 : +(winner === n.by); }
  }
  return { cell: root.children.reduce((a, b) => (b.visits > a.visits || (b.visits === a.visits && b.score > a.score) ? b : a)).cell };
}
