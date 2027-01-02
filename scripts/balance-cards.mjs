// Who wins in the card room when computers of different levels play each other.
//   node scripts/balance-cards.mjs [matches]
import * as classic from "../card-server/game.mjs";
import * as deep from "../card-server/deep.mjs";
import { choose } from "../card-server/cardbot.mjs";

const matches = Number(process.argv[2] ?? 400);
for (const [name, rules] of Object.entries({ classic, deep })) for (const levels of [["normal", "easy"], ["hard", "normal"], ["hard", "easy"], ["hard", "hard", "normal", "normal"], ["hard", "easy", "easy", "easy"]]) {
  const won = {};
  let moves = 0, ms = 0, slowest = 0, rounds = 0;
  for (let n = 0; n < matches; n++) {
    const seats = levels.map((_, i) => levels[(i + n) % levels.length]), g = rules.newMatch(seats.length);
    while (g.phase !== "matchEnd") {
      if (g.phase === "roundEnd") { rules.startRound(g); rounds++; continue; }
      const p = g.turn, at = performance.now(), m = choose(rules.viewFor(g, p), p, seats[p]), took = performance.now() - at;
      moves++; ms += took; slowest = Math.max(slowest, took);
      rules[m.t](g, p, m);
    }
    for (const p of g.result.champions) won[seats[p]] = (won[seats[p]] ?? 0) + 1 / g.result.champions.length;
  }
  console.log(name.padEnd(8), levels.join(" ").padEnd(28), Object.entries(won).map(([k, v]) => `${k} ${((v / matches) * 100).toFixed(0)}%`).join(", "), `| ${(ms / moves).toFixed(3)} ms a move, ${(rounds / matches + 1).toFixed(1)} rounds`);
}
