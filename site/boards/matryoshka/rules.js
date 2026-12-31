// Matryoshka: the rules, and a computer player. Used by the page and by the room server.
//
// Each player has six dolls, two of each size. A turn is one new doll from the tray, or one of your
// dolls already on the board, moved to any other square that is empty or holds only smaller dolls.
// Three of your dolls in a row, seen from above, wins.
//   - Moving a doll can uncover the other player's line. If it is still there when the doll lands,
//     they win, even if the move also made a line.
//   - The same position three times is a draw. The original rules don't cover this, but without it
//     two players could move the same dolls for ever.
import { LINES } from "../endless/rules.js";

// dolls[square * 3 + size] is the owner of the doll of that size there, or -1. A square can never hold
// two of one size, so this is the whole stack.
export const newRound = (starter) => ({ dolls: Array(27).fill(-1), left: [[2, 2, 2], [2, 2, 2]], turn: starter, winner: null, line: null, last: null, count: 0, seen: [] });
export const topSize = (dolls, c) => (dolls[c * 3 + 2] >= 0 ? 2 : dolls[c * 3 + 1] >= 0 ? 1 : dolls[c * 3] >= 0 ? 0 : -1);
export const topOwner = (dolls, c) => { const size = topSize(dolls, c); return size < 0 ? -1 : dolls[c * 3 + size]; };
const lineOf = (dolls, p) => LINES.find((l) => topOwner(dolls, l[0]) === p && topOwner(dolls, l[1]) === p && topOwner(dolls, l[2]) === p) ?? null;
const square = (c) => Number.isInteger(c) && c >= 0 && c < 9;

// The size of the doll this would pick up, or -1 if the player can't. A move is { size, to } for a
// new doll or { from, to } for one on the board.
export function lifted(s, { from = null, size }) {
  if (s.winner !== null) return -1;
  if (from === null) return [0, 1, 2].includes(size) && s.left[s.turn][size] > 0 ? size : -1;
  return square(from) && topOwner(s.dolls, from) === s.turn ? topSize(s.dolls, from) : -1;
}
export function canPlay(s, m) {
  const size = lifted(s, m);
  return size >= 0 && square(m.to) && m.to !== m.from && topSize(s.dolls, m.to) < size;
}
export function play(s, m) {
  if (!canPlay(s, m)) return false;
  const me = s.turn, size = lifted(s, m), from = m.from ?? null;
  if (from === null) { s.left[me][size]--; s.seen = []; } // no earlier position can come back
  else s.dolls[from * 3 + size] = -1;
  s.dolls[m.to * 3 + size] = me;
  s.last = { from, to: m.to, size, player: me };
  s.count++;
  for (const p of [1 - me, me]) if (s.winner === null && (s.line = lineOf(s.dolls, p))) s.winner = p;
  if (s.winner !== null) return true;
  s.turn = 1 - me;
  const now = s.dolls.map((d) => d + 1).join("") + s.turn;
  s.seen.push(now);
  if (s.seen.filter((k) => k === now).length === 3) s.winner = -1;
  return true;
}

// --- The computer player ------------------------------------------------------------------------------
// It tries moves ahead, one move deeper each time, until it has looked "ahead" that far or "ms" has
// passed. Whoever starts can always win with perfect play, so even medium is hard to stop when it does.
export const LEVELS = { easy: { ahead: 1, notices: 0.5, ms: 800 }, medium: { ahead: 2, notices: 0.85, ms: 800 }, hard: { ahead: 10, notices: 1, ms: 800 } };
const WON = 10000;
export function moves(dolls, left, me) {
  const found = [];
  for (let size = 2; size >= 0; size--) {
    for (let from = left[me][size] > 0 ? -1 : 0; from < 9; from++) {
      if (from >= 0 && (dolls[from * 3 + size] !== me || topSize(dolls, from) !== size)) continue;
      for (const to of [4, 0, 2, 6, 8, 1, 3, 5, 7]) if (to !== from && topSize(dolls, to) < size) found.push({ from, size, to });
    }
  }
  return found;
}
export function choose(s, level, random = Math.random) {
  const { ahead, notices, ms } = LEVELS[level], until = Date.now() + ms, dolls = [...s.dolls], left = s.left.map((l) => [...l]);
  const options = moves(dolls, left, s.turn).map((m) => [random(), m]).sort((a, b) => a[0] - b[0]).map(([, m]) => m);
  const answer = ({ from, size, to }) => (from < 0 ? { size, to } : { from, to });
  if (random() >= notices) return answer(options[0]);

  let used = 0;
  const owner = Array(9), OUT = {};
  const change = (m, me, back) => {
    if (m.from < 0) left[me][m.size] += back ? 1 : -1;
    else dolls[m.from * 3 + m.size] = back ? me : -1;
    dolls[m.to * 3 + m.size] = back ? -1 : me;
  };
  // How good the position is for "me", who has just moved: a win, a loss, or a guess from the lines.
  const judge = (me, deep) => {
    for (let c = 0; c < 9; c++) owner[c] = topOwner(dolls, c);
    let mine = false, sum = 0;
    for (const [a, b, c] of LINES) {
      let m = 0, t = 0;
      for (const o of [owner[a], owner[b], owner[c]]) if (o === me) m++; else if (o >= 0) t++;
      if (t === 3) return -(WON - deep);
      if (m === 3) mine = true;
      sum += m * m - t * t;
    }
    return mine ? WON - deep : sum + (owner[4] === me ? 2 : owner[4] >= 0 ? -2 : 0);
  };
  // The value for "me" of the position after "m", with "more" moves still to look ahead.
  const value = (m, me, more, deep, alpha, beta) => {
    if (++used % 1024 === 0 && Date.now() > until) throw OUT;
    change(m, me, false);
    try {
      const now = judge(me, deep);
      if (more === 0 || Math.abs(now) > WON / 2) return now;
      let best = -Infinity; // for the other player
      for (const reply of moves(dolls, left, 1 - me)) {
        best = Math.max(best, value(reply, 1 - me, more - 1, deep + 1, Math.max(-beta, best), -alpha));
        if (best >= -alpha) break;
      }
      return -best;
    } finally { change(m, me, true); }
  };
  let best = options[0];
  try {
    for (let more = 0; more < ahead; more++) {
      const scores = new Map();
      let top = -Infinity, pick = null;
      for (const m of options) {
        const v = value(m, s.turn, more, 1, top, Infinity);
        scores.set(m, v);
        if (v > top) { top = v; pick = m; }
      }
      best = pick;
      if (Math.abs(top) > WON / 2) break; // decided
      options.sort((a, b) => (b === pick) - (a === pick) || scores.get(b) - scores.get(a));
    }
  } catch (e) { if (e !== OUT) throw e; }
  return answer(best);
}
