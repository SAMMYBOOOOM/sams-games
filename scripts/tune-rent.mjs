// Looks for better weights for the computers of Rent Is Due: small changes that win more games than the old weights are kept.
//   node scripts/tune-rent.mjs MODE [seconds] [games for each try]
import { CARE } from "../site/party/rent/computer.js";
import { play } from "./balance-rent.mjs";
const [mode, secs = 50, N = 120] = process.argv.slice(2), part = mode === "duck" ? "duck" : mode === "deal" || mode === "mercy" ? "cards" : "board"; let best = structuredClone(CARE), seed = Date.now() % 1e6, tries = 0, kept = 0; const t0 = Date.now();
// two with the new weights and two with the old ones in each game. How often the new ones win, where 0.5 is the same
const duel = (a, b, n) => { let w = 0; for (let g = 0; g < n; g++) { const r = play({ mode, n: 4, seed: seed++, skills: [1, 1, 1, 1], cares: g % 2 ? [a, b, a, b] : [b, a, b, a] }), i = r.places.indexOf(1); if ((i % 2 === 0) === (g % 2 === 1)) w++; } return w / n; };
while (Date.now() - t0 < secs * 700) { tries++; const c = structuredClone(best), k = Object.keys(c[part]); for (let i = 0; i < 3; i++) c[part][k[Math.floor(Math.random() * k.length)]] *= Math.exp((Math.random() - 0.5) * 1.2); if (duel(c, best, +N) > 0.55 && duel(c, best, +N * 2) > 0.53) { best = c; kept++; } }
let n = 0, w = 0; while (Date.now() - t0 < secs * 1000) { w += duel(best, CARE, 40) * 40; n += 40; } for (const k in best[part]) best[part][k] = +best[part][k].toPrecision(3);
console.log(mode, `${tries} tries, ${kept} kept; against the old weights ${Math.round((w / n) * 100)}% of ${n}`, JSON.stringify(best[part]));
