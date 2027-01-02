// What every way to play shares: luck from a seed, what happened (the log), and who is asked what. A game is plain data,
// so it can be saved and sent. What still has to be done is a list in the game too (todo), so nothing is lost in between.
export function random(S) { S.seed = (S.seed + 0x6d2b79f5) | 0; let t = S.seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
export const upTo = (S, n) => Math.floor(random(S) * n), die = (S) => 1 + upTo(S, 6);
export function mix(S, list) { const l = [...list]; for (let i = l.length - 1; i > 0; i--) { const j = upTo(S, i + 1); [l[i], l[j]] = [l[j], l[i]]; } return l; }
export const say = (S, k, more = {}) => { S.log.push({ i: ++S.n, k, ...more }); if (S.log.length > 160) S.log.splice(0, 60); };
export const ask = (S, kind, who, more = {}) => { S.ask = { id: (S.asks = (S.asks ?? 0) + 1), kind, who, done: [], ...more }; };
export const again = (S) => { S.ask.id = ++S.asks; }; // the same question, after something small was done
export const first = (S, ...tasks) => S.todo.unshift(...tasks); // to be done before the rest
export const waiting = (S) => (S.ask && S.phase === "play" ? S.ask.who.filter((p) => !S.ask.done.includes(p)) : []);
export const alive = (S) => S.players.map((_, p) => p).filter((p) => !S.players[p].out);
export const after = (S, p) => { let q = p; do q = (q + 1) % S.players.length; while (S.players[q].out); return q; };
export const whole = (v, a, b) => Number.isInteger(v) && v >= a && v <= b;
export const seedOf = (text) => { let h = 2166136261; for (const c of text) h = Math.imul(h ^ c.codePointAt(0), 16777619); return h | 0; };
