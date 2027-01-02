// The minigames, and the one way to run them all. kind: all (everyone for themselves), teams, one (one against the rest), boss
//   setup(M) puts everything in place, step(M, I) goes on by a thirtieth of a second, and bot(M, p, skill, mem) is a computer's stick and button
//   score(M, p, i): more is better. won(M): for one against the rest and bosses. hand: what the button does, or none
import { HZ, NONE, live, rnd } from "./motion.js";
import { ALL } from "./minis-all.js";
import { SIDES } from "./minis-sides.js";

export const MINIS = { ...ALL, ...SIDES };
// sides: [[players], [players]] by their place in the list, or null
export function begin(id, n, seed, sides = null) {
  const G = MINIS[id], M = { id, t: 0, rng: seed | 0, over: false, P: Array.from({ length: n }, (_, i) => ({ x: 0, z: 0, y: 0, vx: 0, vz: 0, vy: 0, f: 0, out: 0, s: 0, h: 1, b: false, press: false, stun: 0, cool: 0, safe: 0, side: sides ? (sides[0].includes(i) ? 0 : 1) : i })), T: [], E: [], F: null };
  G.setup(M); return M;
}
export const LEAD = 3 * HZ; // three seconds to look around before it starts
export function step(M, I) {
  if (M.over) return; const G = MINIS[M.id];
  M.P.forEach((p, i) => { const b = !!I[i]?.b; p.press = b && !p.b; p.b = b; }); M.t++; G.step(M, M.P.map((_, i) => I[i] ?? NONE)); if (M.t >= G.secs * HZ || G.done?.(M)) { M.over = true; M.end = M.t; }
}
export const scores = (M) => { const G = MINIS[M.id]; return M.P.map((p, i) => (G.score ? G.score(M, p, i) : p.out ? p.out : 1e6)); };
export const won = (M) => MINIS[M.id].won?.(M) ?? null;
// A computer's stick and button. mem is its own notebook. It looks up now and then: a good one more often
export function think(M, i, skill, mem) {
  const p = M.P[i]; if (p.out) return NONE; mem.rnd ??= ((s) => () => rnd(s))({ rng: (M.rng ^ (i * 7919 + 13)) | 0 });
  if (mem.next === undefined || M.t >= mem.next || MINIS[M.id].sharp) { mem.next = M.t + Math.round(1 + (1 - skill) * 8); mem.last = MINIS[M.id].bot(M, p, skill, mem, i); } const a = mem.last, slow = MINIS[M.id].count ? 1 : 0.7 + 0.3 * skill; if (a.b) mem.last = { ...a, b: false }; return { x: a.x * slow, y: a.y * slow, b: !!a.b };
}
export const SKILL = { easy: 0.15, normal: 0.45, hard: 0.72, champion: 1 };
export { HZ, NONE, live };
