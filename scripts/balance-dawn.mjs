// Lets crews of computers play Hold Till Dawn, and shows how far they get. Use it after changing a weapon,
// an enemy or a wave.
//   node scripts/balance-dawn.mjs [MODE] [LEVEL] [CREW] [GAMES] [FIRST]
//   MODE   night, endless or road      LEVEL  calm, normal, hard or nightmare      CREW  1 to 4
//   FIRST  the number of the first game. Every number is its own night, so several runs can go side by side.
// On 1 January 2027 a crew of 4 won 6 of 6 nights on Calm and on Normal, 3 of 6 on Hard and none on Nightmare.
// People play differently, so this only shows whether a change made the nights easier or harder.
import { drive } from "../site/arcade/dawn/computer.js";
import { newGame, step } from "../site/arcade/dawn/rules.js";

const [mode = "night", level = "normal", size = "4", games = "6", first = "0"] = process.argv.slice(2), STEP = 0.05;
let won = 0;
for (let i = 0; i < Number(games); i++) {
  const W = newGame({ mode, level, size: Number(size) }, Array.from({ length: Number(size) }, () => ({ bot: true })), { seed: 1000 + Number(first) + i });
  const waves = [];
  let most = 0, downs = 0, slowest = 0;
  while (!W.over && W.t < 4000) {
    const began = performance.now();
    for (let p = 0; p < W.crew.length; p++) drive(W, p, STEP);
    step(W, STEP);
    slowest = Math.max(slowest, performance.now() - began);
    most = Math.max(most, W.foes.length);
    for (const f of W.fx) { if (f[0] === "wave") waves.push(W.total); if (f[0] === "say" && f[1] === "down") downs++; }
    W.fx.length = 0;
  }
  if (W.over === "won") won++;
  console.log(`${W.map.place.padEnd(8)} ${(W.over ?? "stopped").padEnd(7)} hour ${String(W.hour).padStart(2)}, ${Math.round(W.t / 60)} min, ${W.slain} enemies beaten, ${most} at once, ${downs} times down, slowest step ${slowest.toFixed(0)} ms. Waves: ${waves.join(" ")}`);
}
console.log(`\n${won} of ${games} won`);
