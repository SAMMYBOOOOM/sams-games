// Plays whole games of Rent Is Due with computers only, to see whether it is fair, how long it takes, and that it always ends.
//   node scripts/balance-rent.mjs [modes, or all] [games] [fair|skill|size]     size: with every number of players
//   Modes run side by side: node scripts/balance-rent.mjs all 300
import { spawn } from "node:child_process";
import { decide } from "../site/party/rent/computer.js";
import { waiting } from "../site/party/rent/core.js";
import { MODES, act, lasts, newGame, sizes, view } from "../site/party/rent/games.js";
const GUESTS = ["banana", "ice", "toast", "egg", "cactus", "sock", "boba", "bao", "roll", "balloon", "duck", "pudding"];

export function play({ mode, n = 4, seed, skills = null, cares = null, check = false, ...o }) {
  let s = seed ^ 0x5bd1e995; const chance = () => { s = (s + 0x6d2b79f5) | 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const S = newGame({ mode, seed, players: Array.from({ length: n }, (_, i) => ({ guest: GUESTS[(i + seed) % 12] })), ...o }); let steps = 0, ms = 0, heard = 0; const kinds = {}, first = S.turn ?? 0;
  while (S.phase === "play") { if (steps++ > 20000) throw new Error(`${mode} ${seed} never ends: ${S.ask?.kind} round ${S.round}`); const p = waiting(S)[0]; if (p === undefined) throw new Error(`${mode} ${seed}: nobody is asked`); const v = view(S, p), m = decide(v, p, skills?.[p] ?? 0.8, chance, cares?.[p]); if (!act(S, p, m)) throw new Error(`${mode} ${seed}: wrong answer to ${S.ask.kind}: ${JSON.stringify(m)}`); check && check(S); for (const e of S.log) if (e.i > heard) { kinds[e.k] = (kinds[e.k] ?? 0) + 1; ms += lasts(e); } heard = S.n; }
  return { S, steps, ms, kinds, first, places: S.result.places };
}
if (process.argv[1]?.endsWith("balance-rent.mjs")) {
  const [which = "all", count = 200, what = "fair"] = process.argv.slice(2), N = +count;
  if (which === "all" || which.includes(",")) { const l = which === "all" ? MODES : which.split(","); let i = 0; const next = () => { const m = l[i++]; if (m) spawn(process.execPath, [process.argv[1], m, count, what], { stdio: "inherit" }).on("exit", next); }; for (let k = 0; k < 4; k++) next(); }
  else { const mode = which, pc = (x) => `${Math.round(x * 100)}%`, t0 = Date.now(), lines = [];
    if (what === "skill") { let a = 0, two = 0; for (let g = 0; g < N; g++) { const n = 4, k = g % n, r = play({ mode, n, seed: g + 1, skills: Array.from({ length: n }, (_, i) => (i === k ? 1 : 0.5)) }); if (r.places[k] === 1) a++; const q = play({ mode, n: 2, seed: g + 7, skills: g % 2 ? [1, 0.2] : [0.2, 1] }); if (q.places[g % 2 ? 0 : 1] === 1) two++; } lines.push(`champion among 3 normal wins ${pc(a / N)}, champion against easy ${pc(two / N)}`); }
    else for (const n of what === "size" ? sizes(mode) : [4]) { const seat = Array(n).fill(0), start = [0, 0], who = {}; let steps = 0, rounds = 0, most = 0, ms = 0, out = 0; const kinds = {}; for (let g = 0; g < N; g++) { const r = play({ mode, n, seed: g * 7 + 3 }), w = r.places.indexOf(1); seat[w]++; if (w === r.first) start[0]++; who[r.S.players[w].guest] = (who[r.S.players[w].guest] ?? 0) + 1; steps += r.steps; rounds += r.S.round; most = Math.max(most, r.S.round); ms += r.ms; out += r.S.players.filter((q) => q.out).length; for (const [k, v] of Object.entries(r.kinds)) kinds[k] = (kinds[k] ?? 0) + v; }
      lines.push(`${n} players: by seat ${seat.map((x) => pc(x / N)).join(" ")}; who starts ${pc(start[0] / N)}; rounds ${(rounds / N).toFixed(1)} (most ${most}); acted out ${(ms / N / 60000).toFixed(1)} min; questions ${Math.round(steps / N)}; out ${(out / N).toFixed(1)}`); if (what === "fair") lines.push("   " + Object.entries(kinds).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${(v / N).toFixed(1)}`).join(", ")); }
    console.log(`${mode}, ${N} games, ${((Date.now() - t0) / 1000).toFixed(1)} s\n  ${lines.join("\n  ")}`); }
}
