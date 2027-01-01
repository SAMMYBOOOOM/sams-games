// Lets computers play Rowdy Blocks against each other with random powers, and shows how often each power
// was on the winning side. Near 50% is fair. Use it after changing a power.
//   node scripts/balance-rowdy.mjs [LEVEL] [SECONDS] [SEED]
// It can't judge Fog and other tricks on people's eyes: computers only get slower and clumsier from those.
import { drive } from "../site/arcade/rowdy/computer.js";
import { POWERS, anyLoadout, newMatch, styled, tick } from "../site/arcade/rowdy/rules.js";

const [level = "medium", seconds = "40", json] = process.argv.slice(2);
const won = {}, had = {}, lengths = [], until = Date.now() + seconds * 1000, options = { ...styled("battle"), wins: 1 };
while (Date.now() < until) {
  let now = 1e6;
  const kits = [anyLoadout(), anyLoadout()], M = newMatch(options, kits.map((powers) => ({ bot: level, powers })), now), limit = now + 900000;
  while (M.phase !== "done" && now < limit) {
    now += 50;
    tick(M, now);
    for (const p of [0, 1]) drive(M, p, now);
  }
  lengths.push((now - M.starts) / 1000);
  kits.forEach((kit, p) => kit.forEach((k) => { had[k] = (had[k] ?? 0) + 1; if (M.over === p) won[k] = (won[k] ?? 0) + 1; }));
}
if (json === "json") console.log(JSON.stringify({ won, had, lengths }));
else {
  lengths.sort((a, b) => a - b);
  console.log(`${lengths.length} rounds. Half end within ${Math.round(lengths[lengths.length >> 1])} seconds, the longest took ${Math.round(lengths.at(-1))}.`);
  for (const k of Object.keys(POWERS).sort((a, b) => won[b] / had[b] - won[a] / had[a])) console.log(k.padEnd(8), `cost ${POWERS[k].cost}`, `${((100 * won[k]) / had[k]).toFixed(1)}%`.padStart(7), `of ${had[k]}`);
}
