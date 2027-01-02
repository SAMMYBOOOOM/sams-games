// How fair the race and hide and seek are, from computers playing each other. Nothing is drawn.
//   node scripts/balance-schnauzer.mjs race 300     how long a race takes, and how often each card wins for someone who always gets that one
//   node scripts/balance-schnauzer.mjs people 200   how often people of different speeds beat each computer
//   node scripts/balance-schnauzer.mjs seek 100     points for finding and for staying hidden, and what each trick does
import { PACE, SKILL, SKILLS, measure, quick, think } from "../site/schnauzer/computer.js";
import { LEVELS, hide, map, picture } from "../site/schnauzer/hide.js";
import { rng } from "../site/schnauzer/pen.js";
import * as rules from "../site/schnauzer/rules.js";
import { PLACE_KINDS, paint } from "../site/schnauzer/scenes.js";

const [mode = "race", times = "200"] = process.argv.slice(2), many = Number(times), pct = (x) => `${Math.round(x * 100)}%`, STEP = 250;
export function party(place, seed) { const { scene, pic } = picture(place, seed, "normal", { n: 20 }), rnd = rng(seed + 5); return { ...pic, spare: hide(scene, rnd, { ...LEVELS.normal, n: 6, near: pic.dogs }), decoys: hide(scene, rnd, { ...LEVELS.normal, n: 4, near: pic.dogs, peeks: 0 }).map((d) => ({ ...d, k: "malou" })) }; }
function race(pic, n, levels, seed, { powers = true, only = null } = {}) {
  const g = rules.newRace({ pic, n, powers, seed }), rnd = rng(seed * 31 + 7);
  let lead = -1;
  for (let now = 0; g.phase !== "done"; now += STEP) {
    rules.tick(g, now);
    for (let k = 0; k < n; k++) { const p = (k + now / STEP) % n; if (only) for (let i = 0; i < g.cards[p].length; i++) if (p === 0) g.cards[p][i] = only; const m = think(g, p, levels[p], now, STEP / 1000, rnd); if (m) rules.act(g, p, m, now); }
    if (lead < 0 && g.found.filter((f) => f !== null).length >= 10) lead = g.score.indexOf(Math.max(...g.score));
  }
  return { ...g, lead };
}
if (mode === "race") {
  const pics = PLACE_KINDS.flatMap((p, i) => [party(p, 100 + i), party(p, 200 + i)]);
  for (const level of SKILLS) for (const n of [2, 4]) { const t = [], left = []; for (let i = 0; i < many / 4; i++) { const g = race(pics[i % pics.length], n, Array(n).fill(level), i); t.push((g.ended - g.starts) / 1000); left.push(g.found.filter((f) => f === null).length); } t.sort((a, b) => a - b); console.log(`${level}, ${n} players: ${Math.round(t[t.length >> 1])} s (${Math.round(t[0])} to ${Math.round(t.at(-1))}), ${(left.reduce((a, b) => a + b, 0) / left.length).toFixed(1)} never found`); }
  for (const powers of [false, true]) for (const n of [2, 4]) { let held = 0; for (let i = 0; i < many; i++) { const g = race(pics[i % pics.length], n, Array(n).fill("normal"), i, { powers }); held += g.winners.includes(g.lead) ? 1 : 0; } console.log(`${n} players ${powers ? "with" : "without"} cards: whoever leads after ten wins ${pct(held / many)}`); }
  for (const only of rules.CARD_KINDS) { let won = 0; for (let i = 0; i < many; i++) { const g = race(pics[i % pics.length], 2, ["normal", "normal"], i, { only }); won += g.winners.includes(0) ? 1 / g.winners.length : 0; } console.log(`always ${only}, against someone with the usual cards: wins ${pct(won / many)}`); }
} else if (mode === "people") { // how many seconds somebody of this skill needs for all 20 alone says more than the number
  const pics = PLACE_KINDS.flatMap((p, i) => [party(p, 100 + i), party(p, 200 + i)]);
  for (const s of [0.06, 0.1, 0.16, 0.24, 0.36]) {
    const alone = [], guessed = [];
    for (let i = 0; i < 40; i++) { const g = rules.newRace({ pic: pics[i % pics.length], n: 1, powers: false, seed: i }), rnd = rng(i + 9), looks = []; g.until = 1e9; for (let now = 0; g.phase !== "done"; now += STEP) { rules.tick(g, now); if (g.phase === "play") looks.push([g.pic.dogs.reduce((q, d, k) => q + (g.found[k] === null ? quick(d.h ?? 0.4) : 0), 0), STEP / 1000]); const m = think(g, 0, s, now, STEP / 1000, rnd); if (m) rules.act(g, 0, m, now); } alone.push((g.ended - g.starts) / 1000); guessed.push(measure(20, looks)); }
    const mid = (l) => l.sort((a, b) => a - b)[l.length >> 1], wins = [...SKILLS, s].map((level) => { let won = 0; for (let i = 0; i < many; i++) { const g = race(pics[i % pics.length], 2, [s, level], i); won += g.winners.includes(0) ? 1 / g.winners.length : 0; } return `${typeof level === "number" ? "like them" : level} ${pct(won / many)}`; });
    console.log(`finds all 20 alone in ${Math.round(mid(alone))} s (skill ${s}, measured as ${mid(guessed)}). Wins against ${wins.join(", ")}`);
  }
} else {
  for (const n of [2, 3, 6]) for (const level of SKILLS) {
    let found = 0, all = 0, time = 0, ends = 0; const by = { size: [[0, 0], [0, 0], [0, 0]], r: [0, 0], u: [0, 0] };
    for (let i = 0; i < many / 4; i++) {
      const place = PLACE_KINDS[i % PLACE_KINDS.length], scene = map(paint({ place, seed: 300 + i })), g = rules.newSeek({ n, places: [[place, 300 + i]], seed: i }), rnd = rng(i + 3);
      for (let now = 0; g.phase !== "done"; now += STEP) { rules.tick(g, now, () => scene); for (let p = 0; p < n; p++) { const m = think(g, p, level, now, STEP / 1000, rnd, () => scene); if (m) rules.act(g, p, m, now, () => scene); } if (g.phase === "seek") ends = now; }
      time += (g.ended - g.started) / 1000;
      g.dogs.forEach((d, k) => { for (let p = 0; p < n; p++) if (p !== d.own) { const f = g.got[k][p] !== null ? 1 : 0; all++; found += f; const add = (l) => { l[0] += f; l[1]++; }; add(by.size[rules.SIZES.indexOf(d.z)]); if (d.to) add(by.r); if (d.u !== undefined) add(by.u); } });
    }
    console.log(`${n} players, ${level}: ${pct(found / all)} found. Large ${pct(by.size[0][0] / by.size[0][1])}, medium ${pct(by.size[1][0] / by.size[1][1])}, small ${pct(by.size[2][0] / by.size[2][1])}, running ${pct(by.r[0] / by.r[1])}, behind something ${pct(by.u[0] / by.u[1])} (${by.u[1]})`);
  }
}
