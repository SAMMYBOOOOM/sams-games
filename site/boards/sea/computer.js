// The computer player for Sea Battle and its variations. It looks only at view(), what a person in its seat would see.
//
// For every place each ship could still be, it adds to the squares that ship would cover. Places through a
// known hit count far more. "sharp" is how often it follows that, "even" whether it skips every other square
// while searching, as no ship fits between, and "wise" whether it uses the full count or only looks near hits.
import { POWERS, SHIPS, SIZE, SPOTS, around, cellsOf, crossOf, mendable, ready, shotsFor, shuffleFleet, unfired, view } from "./rules.js";

const LEVELS = { easy: { sharp: 0.55 }, medium: { sharp: 0.95, even: true }, hard: { sharp: 1, wise: true } };
const USUAL = 0.17; // how much of the sea is ships
const PLACES = SHIPS.map((_, i) => [false, true].flatMap((down) => Array.from({ length: SPOTS }, (_, at) => cellsOf(i, { at, down })).filter(Boolean))); // everywhere each ship can be
const beside = (c) => crossOf(c).filter((x) => x !== c);

// How likely each square is: 0 for a known miss, more near hits.
export function chart(s, p) {
  const q = 1 - p, weight = Array(SPOTS).fill(1), heat = Array(SPOTS).fill(0);
  for (const { cell, n } of s.scans[p]) { const area = around(cell); for (const c of area) weight[c] *= n ? n / area.length / USUAL : 0; }
  for (const x of s.shots[p]) { const t = s.turns[p][x.n]; weight[x.cell] = x.hit === null ? t.hits / t.shots / USUAL : x.hit ? (s.options.silent ? 6 : 14) : 0; }
  const gone = s.sunk[q] ?? [];
  s.fleets[q]?.forEach((ship, i) => { if (ship) cellsOf(i, ship).forEach((c) => { weight[c] = 0; }); }); // sunk, so nothing else is there
  SHIPS.forEach((_, i) => {
    if (gone.includes(i)) return;
    for (const cells of PLACES[i]) {
      let v = 1;
      for (const c of cells) v *= weight[c];
      if (v) for (const c of cells) heat[c] += v;
    }
  });
  return heat;
}
const most = (list, rate) => list.reduce((best, c) => { const v = rate(c) + Math.random() * 1e-6; return v > best[1] ? [c, v] : best; }, [list[0], -Infinity])[0];

function targets(s, p, level, count) {
  const { sharp, even } = LEVELS[level], wise = LEVELS[level].wise || (even && s.options.hidden && Math.random() < 0.6); // with only counts, medium has to use them
  const free = new Set(unfired(s, p)), heat = wise ? chart(s, p) : Array(SPOTS).fill(1), out = [];
  const open = new Set(s.shots[p].filter((x) => x.hit).map((x) => x.cell)); // hits on ships that may still be afloat
  s.fleets[1 - p]?.forEach((ship, i) => { if (ship) cellsOf(i, ship).forEach((c) => open.delete(c)); });
  while (out.length < count) {
    const all = [...free];
    let c = all[Math.floor(Math.random() * all.length)];
    if (Math.random() < sharp) {
      const near = all.filter((x) => beside(x).some((y) => open.has(y))), mesh = all.filter((x) => (Math.floor(x / SIZE) + x) % 2 === 0);
      if (wise) c = most(all, (x) => heat[x]);
      else if (near.length) c = near[Math.floor(Math.random() * near.length)];
      else if (even && mesh.length) c = mesh[Math.floor(Math.random() * mesh.length)];
    }
    out.push(c);
    free.delete(c);
    if (!open.size) for (const x of around(c)) heat[x] *= 0.6; // spread a salvo out while searching
  }
  return out;
}
export function choose(full, level, p = 1) {
  const s = view(full, p);
  if (s.phase === "place") return { ships: shuffleFleet() };
  if (s.variant === "powers" && level !== "easy") {
    const can = (k) => ready(s, p, k), hurt = mendable(s, p), heat = chart(s, p), chase = unfired(s, p).some((c) => beside(c).some((x) => s.shots[p].some((y) => y.hit && y.cell === x)) && heat[c] > 0);
    if (hurt.length && can("repair")) return { power: "repair", cells: [hurt[Math.floor(Math.random() * hurt.length)]] };
    if (hurt.length && can("shield")) return { power: "shield", cells: [most(hurt.flatMap(around), (c) => around(c).filter((x) => hurt.includes(x)).length + Math.random())] };
    if (!chase && can("cross") && s.fired > 3) { const free = new Set(unfired(s, p)); return { power: "cross", cells: [most(Array.from({ length: SPOTS }, (_, c) => c), (c) => crossOf(c).reduce((n, x) => n + (free.has(x) ? heat[x] : 0), 0))] }; }
    if (can("double") && (chase || level === "hard")) return { power: "double", cells: targets(s, p, level, shotsFor(s, p, "double")) };
    if (!chase && can("sonar") && s.fired > 12 && level === "hard") return { power: "sonar", cells: [most(Array.from({ length: SPOTS }, (_, c) => c), (c) => around(c).reduce((n, x) => n + heat[x], 0))] };
  } else if (s.variant === "powers" && Math.random() < 0.15) {
    const k = Object.keys(POWERS).filter((x) => ready(s, p, x)), pick = k[Math.floor(Math.random() * k.length)], spot = Math.floor(Math.random() * SPOTS);
    if (pick === "repair") return { power: pick, cells: [mendable(s, p)[0]] };
    if (pick === "double") return { power: pick, cells: targets(s, p, level, shotsFor(s, p, pick)) };
    if (pick && (pick !== "cross" || crossOf(spot).some((c) => unfired(s, p).includes(c)))) return { power: pick, cells: [spot] };
  }
  return { cells: targets(s, p, level, shotsFor(s, p)) };
}
