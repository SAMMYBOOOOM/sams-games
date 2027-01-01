// The banqi computer player. It looks ahead at the pieces it can see, and for turning one over it
// averages what could be there. It is never told what lies face down.
import { A, C, E, H, HIDDEN, K, P, R, SET, SPOTS, beats, reach, sideToMove, unpack } from "./rules.js";
import { fingerprint } from "../xiangqi/rules.js";

export const LEVELS = { easy: { depth: 1, ms: 300, noise: 14 }, medium: { depth: 3, ms: 700, noise: 3 }, hard: { depth: 30, ms: 1200, noise: 0 } };
const WORTH = { [K]: 60, [A]: 36, [E]: 20, [R]: 12, [H]: 9, [C]: 20, [P]: 7 }, WIN = 10000, OUT = {};
const FAR = Array.from({ length: SPOTS * SPOTS }, (_, n) => { const a = n >> 5, b = n & 31; return Math.abs((a >> 3) - (b >> 3)) + Math.abs((a & 7) - (b & 7)); });

// How good the pieces in view look for a side: what each has left, and being near something to take.
function judge(b, side) {
  const mine = [], theirs = [];
  for (let i = 0; i < SPOTS; i++) { const p = b[i]; if (p && p !== HIDDEN) (p >> 4 === side ? mine : theirs).push(i); }
  let sum = 0;
  for (const i of mine) sum += WORTH[b[i] & 15];
  for (const i of theirs) sum -= WORTH[b[i] & 15];
  for (const i of mine) for (const t of theirs) {
    const near = 8 - FAR[i << 5 | t];
    if (beats(b[i] & 15, b[t] & 15)) sum += near * 0.1 * (beats(b[t] & 15, b[i] & 15) ? 0.3 : 1);
    else if (beats(b[t] & 15, b[i] & 15)) sum -= near * 0.1;
  }
  return sum;
}
export function choose(s, level, random = Math.random) {
  const { depth: deepest, ms, noise } = LEVELS[level], side = sideToMove(s), until = Date.now() + ms, b = [...s.board];
  const hidden = b.flatMap((p, i) => (p === HIDDEN ? [i] : []));
  if (side === null) return { flip: hidden[Math.floor(random() * hidden.length)] };
  // What could still be face down.
  const unseen = [...SET];
  for (const p of [...b, ...s.taken]) { const i = unseen.indexOf(p); if (i >= 0) unseen.splice(i, 1); }
  const kinds = [...new Set(unseen)].map((p) => [p, unseen.filter((q) => q === p).length / unseen.length]);
  const coming = [0, 1].map((n) => unseen.filter((p) => p >> 4 === n).length);

  let used = 0;
  // The value for the side to move. While something is face down, turning it over is always possible,
  // so nobody has to make a bad move.
  const look = (who, more, alpha, beta, deep) => {
    if ((++used & 255) === 0 && Date.now() > until) throw OUT;
    const waits = hidden.length > 0, now = waits || more <= 0 ? judge(b, who) : 0;
    const list = reach(b, who);
    if (!list.length && !waits) return -(WIN - deep);
    if (!list.length && !b.some((p) => p && p !== HIDDEN && p >> 4 === who) && !coming[who]) return -(WIN - deep);
    if (more <= 0 && (more <= -4 || !list.some((m) => b[m >> 5]))) return now;
    let top = -Infinity;
    if (waits || more <= 0) { top = now; if (top >= beta) return top; if (top > alpha) alpha = top; }
    list.sort((x, y) => (WORTH[b[y >> 5] & 15] ?? 0) - (WORTH[b[x >> 5] & 15] ?? 0));
    for (const m of list) {
      const from = m & 31, to = m >> 5, taken = b[to];
      if (more <= 0 && !taken) break; // only captures, to settle what is left hanging
      b[to] = b[from];
      b[from] = 0;
      let v;
      try { v = -look(1 - who, more - 1, -beta, -alpha, deep + 1); } finally { b[from] = b[to]; b[to] = taken; }
      if (v > top) top = v;
      if (v > alpha) alpha = v;
      if (v >= beta) break;
    }
    return top;
  };
  const moves = reach(b, side), options = [...moves.map((m) => ({ m: unpack(m), at: m })), ...hidden.map((i) => ({ m: { flip: i } }))].map((o) => ({ ...o, by: random() * 0.5 }));
  const valueOf = (o, more) => {
    if (o.m.flip !== undefined) {
      const i = o.m.flip;
      let sum = 0;
      for (const [p, chance] of kinds) { b[i] = p; try { sum -= chance * look(1 - side, Math.min(more - 1, 2), -Infinity, Infinity, 1); } finally { b[i] = HIDDEN; } }
      return sum;
    }
    const from = o.m.from, to = o.m.to, taken = b[to];
    b[to] = b[from];
    b[from] = 0;
    try {
      const again = s.seen.includes(fingerprint(b.join() + (1 - s.turn))), v = -look(1 - side, more - 1, -Infinity, Infinity, 1);
      return again && v < WIN / 2 ? Math.min(v, v * 0.5) - 1 : v; // going round in circles gets nowhere
    } finally { b[from] = b[to]; b[to] = taken; }
  };
  let best = options[Math.floor(random() * options.length)];
  try {
    for (let depth = 1; depth <= deepest; depth++) {
      const scored = options.map((o) => ({ o, v: valueOf(o, depth) + o.by + random() * noise }));
      best = scored.reduce((x, y) => (y.v > x.v ? y : x)).o;
      if (Math.max(...scored.map((x) => x.v)) > WIN / 2) break;
    }
  } catch (e) { if (e !== OUT) throw e; }
  return best.m;
}
