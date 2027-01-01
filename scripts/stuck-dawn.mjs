// Looks for enemies that get stuck in Hold Till Dawn: those that want to move but haven't for 2.5 seconds.
//   node scripts/stuck-dawn.mjs [FIRST] [GAMES] [PLACE]
//   FIRST  the number of the first game. Every number is its own map, so several runs can go side by side.
//   PLACE  only this kind of place, such as roofs. Without it they take turns
// On 1 January 2027 the first form of this gave 1,894 stuck seconds in 18 games before the movement was mended, and 21
// after. Crowds in a doorway count too, so a few are normal. Each line is one enemy: where it is, and the squares around
// it. # is a wall, o something low, % a drop, ~ water, = rails, + a gate, and a capital letter something that was built.
import { drive } from "../site/arcade/dawn/computer.js";
import { FOES, PLACES } from "../site/arcade/dawn/data.js";
import { codeAt, far, newGame, step } from "../site/arcade/dawn/rules.js";

const [first = "0", games = "4", only] = process.argv.slice(2), STEP = 0.05, LONG = 2.5;
if (only && !PLACES.includes(only)) { console.log(`The places are: ${PLACES.join(", ")}`); process.exit(1); }
let walked = 0, stuck = 0;
for (let i = Number(first); i < Number(first) + Number(games); i++) {
  const W = newGame({ mode: "endless", level: "calm", size: 4, place: only ?? PLACES[i % PLACES.length] }, Array.from({ length: 4 }, () => ({ bot: true })), { seed: 500 + i }), seen = new Map();
  W.hour = 2 + (i % 5);
  for (let n = 0; !W.over && W.t < 260; n++) {
    for (let p = 0; p < 4; p++) { drive(W, p, STEP); W.crew[p].hp = Math.max(W.crew[p].hp, 60); }
    step(W, STEP);
    W.fx.length = 0;
    if (n % 10) continue;
    for (const z of W.foes) {
      if (z.gone) continue;
      walked += 0.5;
      const target = W.crew[z.tg], e = seen.get(z.id);
      // Standing still is right for these
      const meant = z.still || FOES[z.k].fixed || z.under || z.stun > 0 || z.frozen > 0 || z.pin > 0 || z.fallen > 0 || z.holds >= 0 || z.chill > 0.5 || z.hitAt > W.t - 2 || W.event?.k === "statues" || (target && far(z, target) < 1.6 + z.r);
      if (meant || !e || Math.hypot(z.x - e.x, z.y - e.y) > 0.3) { seen.set(z.id, { x: z.x, y: z.y, t: W.t }); continue; }
      if (W.t - e.t < LONG) continue;
      stuck += 0.5;
      if (e.told) continue;
      e.told = true;
      const x = Math.floor(z.x), y = Math.floor(z.y), crowd = W.foes.filter((o) => o !== z && !o.gone && Math.hypot(o.x - z.x, o.y - z.y) < o.r + z.r + 0.12).length;
      const square = (a, b) => { const build = W.d.occ[b * W.d.w + a]; return build ? build.k[0].toUpperCase() : ".#o%~=+"[codeAt(W, a + 0.5, b + 0.5)] ?? "?"; };
      console.log(`${W.map.place.padEnd(9)} game ${i}, ${W.t.toFixed(0)} s: ${z.tr ? z.tr + " " : ""}${z.k} at ${z.x.toFixed(2)}, ${z.y.toFixed(2)}, ${crowd} touching it, around it ${[-1, 0, 1].map((b) => [-1, 0, 1].map((a) => square(x + a, y + b)).join("")).join("/")}`);
    }
  }
}
console.log(`\n${stuck} stuck seconds of ${Math.round(walked)}`);
