// Endless Tic-Tac-Toe: the rules, and a computer player. Used by the page and by the room server.
//
// Each player keeps three marks. Placing a fourth removes that player's oldest. The square it leaves
// cannot be used in the same move: if it could, good players could always block and no game need end.
export const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
const lineIn = (marks) => LINES.find((l) => l.every((c) => marks.includes(c))) ?? null;

// marks[player] lists that player's squares, oldest first.
export const newRound = (starter) => ({ marks: [[], []], turn: starter, winner: null, line: null });
// The mark that will go when this player moves.
export const leaving = (s) => (s.winner === null && s.marks[s.turn].length === 3 ? s.marks[s.turn][0] : null);
export const canPlace = (s, cell) => s.winner === null && Number.isInteger(cell) && cell >= 0 && cell < 9 && !s.marks.flat().includes(cell);
export function place(s, cell) {
  if (!canPlace(s, cell)) return false;
  const mine = s.marks[s.turn];
  if (mine.length === 3) mine.shift();
  mine.push(cell);
  s.line = lineIn(mine);
  if (s.line) s.winner = s.turn;
  else s.turn = 1 - s.turn;
  return true;
}

export const play = (s, { cell }) => place(s, cell); // the same shape as in the other games

// --- The computer player ------------------------------------------------------------------------------
// There are only about 73,000 positions, so work out every one. A position is a six-digit number:
// the squares of the player to move, oldest first, then the other player's, with 9 for "none".
let solved = null;
const key = (mine, theirs) => [0, 1, 2].reduce((n, i) => n * 10 + (mine[i] ?? 9), 0) * 1000 + [0, 1, 2].reduce((n, i) => n * 10 + (theirs[i] ?? 9), 0);
export function solve() {
  if (solved) return solved;
  const value = new Int8Array(1e6), depth = new Uint8Array(1e6), seen = new Uint8Array(1e6);
  const start = key([], []), found = [start], next = new Map();
  seen[start] = 1;
  for (let i = 0; i < found.length; i++) {
    const k = found[i], digits = String(k).padStart(6, "0").split("").map(Number);
    const mine = digits.slice(0, 3).filter((c) => c < 9), theirs = digits.slice(3).filter((c) => c < 9), after = [];
    for (let c = 0; c < 9; c++) {
      if (digits.includes(c)) continue;
      const moved = [...(mine.length === 3 ? mine.slice(1) : mine), c], n = key(theirs, moved);
      after.push(n);
      if (seen[n]) continue;
      seen[n] = 1;
      if (lineIn(moved)) value[n] = -1; // whoever moves next has already lost
      else found.push(n);
    }
    next.set(k, after);
  }
  // Each pass finds the positions decided one move further from the end.
  for (let d = 1, open = found, more = true; more; d++) {
    more = false;
    const news = [];
    open = open.filter((k) => {
      const after = next.get(k), v = after.some((n) => value[n] < 0) ? 1 : after.every((n) => value[n] > 0) ? -1 : 0;
      if (v) news.push([k, v]);
      return !v;
    });
    for (const [k, v] of news) { value[k] = v; depth[k] = d; more = true; }
  }
  return (solved = { value, depth });
}

// How far each level looks ahead, and how often it notices what it sees.
export const LEVELS = { easy: { ahead: 2, notices: 0.45 }, medium: { ahead: 3, notices: 1 }, perfect: { ahead: 99, notices: 1 } };
export function choose(s, level, random = Math.random) {
  const { value, depth } = solve(), { ahead, notices } = LEVELS[level], me = s.turn;
  const moves = [];
  for (let cell = 0; cell < 9; cell++) {
    if (!canPlace(s, cell)) continue;
    const t = structuredClone(s);
    place(t, cell);
    const k = key(t.marks[1 - me], t.marks[me]), far = depth[k] + 1; // moves until the game is over
    let score = far <= ahead && random() < notices ? -value[k] * (100 - far) : 0;
    // Nothing decided: the perfect player prefers whatever leaves the fewest safe replies.
    if (level === "perfect" && !value[k]) {
      for (let c = 0; c < 9; c++) if (canPlace(t, c)) {
        const u = structuredClone(t);
        place(u, c);
        if (value[key(u.marks[me], u.marks[1 - me])] > 0) score += 1;
      }
    }
    moves.push([score, cell]);
  }
  const best = Math.max(...moves.map(([score]) => score)), good = moves.filter(([score]) => score === best);
  return good[Math.floor(random() * good.length)][1];
}
