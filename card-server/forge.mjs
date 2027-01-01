// New maps for Hold Till Dawn, started at night by forge.timer. It draws maps, lets crews of computers play a
// wave or two on each, and keeps the ones that made the best fights and look the least like each other.
//   STREETS_DIR   where tonight.json goes. Caddy gives it to the pages, and dawn.mjs reads it for online games
//   MINUTES       how long it may take. It uses all of it: the more it tries, the better the maps, and the server
//                 isn't counted as idle (docs/server.md)
//   ZONE          whose day it is, for the daily and weekly challenges
//   BUSY_URL      says how many real-time games are on. While there are any, this waits, so that they run smoothly
//   EACH          how many maps to keep for each place
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { drive } from "../site/arcade/dawn/computer.js";
import { PLACES } from "../site/arcade/dawn/data.js";
import { dayOf, goodMap, seedOf, survey, weekOf } from "../site/arcade/dawn/maps.js";
import { newGame, step, weekRules } from "../site/arcade/dawn/rules.js";

//   node forge.mjs starter   makes the maps that come with the page, in about 4 minutes on a PC
const STEP = 0.05, LONGEST = 150, MOST_WAITING = 2 * 60 * 60 * 1000;
export const dayIn = (zone, when = Date.now()) => new Intl.DateTimeFormat("en-CA", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit" }).format(when);

// A crew of computers plays one wave, as if it had come that far. What happened says what kind of fight the map makes.
export async function trial(map, hour, seed, pause = async () => {}) {
  const W = newGame({ mode: "daily", level: "normal", size: 4 }, Array.from({ length: 4 }, () => ({ bot: true })), { tonight: { daily: { seed, map } } });
  W.hour = hour - 1;
  W.next = { theme: "mixed", twist: [], boss: null, fresh: [] }; // the usual enemies of that hour and no strange rules, so that maps can be compared
  W.crew.forEach((P) => { P.scrap = 60 + 25 * hour; });
  let low = 1, downs = 0, dark = false, near = 0, samples = 0, steps = 0;
  const at = new Set();
  W.until = W.t + 14; // a little time to build
  while (!W.over && W.t < LONGEST && !(W.hour >= hour && W.phase === "break")) {
    for (let p = 0; p < W.crew.length; p++) drive(W, p, STEP);
    step(W, STEP);
    for (const f of W.fx) { if (f[0] === "say" && f[1] === "down") downs++; if (f[0] === "say" && f[1] === "dark") dark = true; }
    W.fx = [];
    if (steps++ % 20) continue;
    if (W.phase === "wave") { samples++; low = Math.min(low, W.crew.reduce((n, P) => n + Math.max(0, P.hp) / P.max, 0) / W.crew.length); if (W.foes.some((z) => W.crew.some((P) => Math.hypot(P.x - z.x, P.y - z.y) < 6))) near++; for (const P of W.crew) at.add((P.x >> 2) * 100 + (P.y >> 2)); }
    await pause(); // others first
  }
  return { met: W.met, held: W.over !== "lost", time: W.t, low, downs, dark, busy: samples ? near / samples : 0, ground: at.size };
}
// Good fights are close but can be won, have enemies about most of the time, and move the crew around.
export function grade(t) {
  const close = 1 - Math.min(1, Math.abs(t.low - 0.38) / 0.62);
  return (t.held ? 1 : 0.25) * (close * 2 + t.busy * 1.5 + Math.min(1, t.ground / 24) + (t.time < LONGEST ? 0.5 : 0)) + (t.dark && t.held ? 0.3 : 0);
}
// How unlike two maps are, 0 to 1, from where their walls are
export function unlike(a, b) {
  const cells = (m) => { const out = new Array(48).fill(0); m.rows.forEach((r, y) => { for (let x = 0; x < r.length; x++) if (r[x] === "#" || r[x] === "%") out[Math.floor((y * 6) / m.h) * 8 + Math.floor((x * 8) / m.w)]++; }); const most = Math.max(1, ...out); return out.map((n) => n / most); };
  const p = (a.cells ??= cells(a.map)), q = (b.cells ??= cells(b.map));
  return p.reduce((n, v, i) => n + Math.abs(v - q[i]), 0) / 48;
}
export function choose(list, n) { // the best first, then whichever is good and different
  const left = [...list].sort((a, b) => b.score - a.score), out = left.splice(0, 1);
  while (out.length < n && left.length) { let best = -1, at = 0; left.forEach((c, i) => { const v = c.score + 5 * Math.min(...out.map((o) => unlike(o, c))) - (out.some((o) => o.map.name[0] === c.map.name[0]) ? 0.6 : 0); if (v > best) { best = v; at = i; } }); out.push(...left.splice(at, 1)); }
  return out;
}

export async function forge({ folder, minutes = 60, zone = "America/Chicago", each = 3, busy = async () => 0, log = console.log, seed = Math.floor(Math.random() * 2 ** 31), now = Date.now, hours = [4, 7] }) {
  const file = join(folder, "tonight.json"), day = dayIn(zone, now()), week = weekOf(day), started = now();
  let old = null, waited = 0, askedAt = -Infinity, tried = 0;
  try { old = JSON.parse(readFileSync(file, "utf8")); } catch {}
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const pause = async () => { // now and then, sees whether anyone is playing
    if (now() - askedAt < 3000) return;
    askedAt = now();
    while (waited < MOST_WAITING && (await busy().catch(() => 0)) > 0) { await sleep(10000); waited += 10000; askedAt = now(); }
  };
  const ends = () => started + minutes * 60000 + waited, found = Object.fromEntries(PLACES.map((p) => [p, []]));
  for (let i = 0; now() < ends() || PLACES.some((p) => found[p].length < each); i++) {
    const place = PLACES[i % PLACES.length], map = goodMap(place, (seed + i * 104729) >>> 0);
    if (!survey(map)) continue;
    const first = await trial(map, hours[0], seed + i, pause), c = { map, score: grade(first), hard: 1 - first.low + first.downs * 0.15 };
    tried++;
    // The promising ones are played again, later in the night, when it is harder
    const worst = found[place].map((x) => x.score).sort((a, b) => b - a)[each * 2];
    if (hours[1] && now() < ends() && (worst === undefined || c.score > worst * 0.8)) { const second = await trial(map, hours[1], seed + i + 1, pause); c.score = (c.score + grade(second)) / 2; c.hard += 1 - second.low + second.downs * 0.15 + (second.held ? 0 : 0.6); } else c.hard *= 2;
    found[place].push(c);
  }
  const picked = PLACES.flatMap((p) => choose(found[p], each)), order = picked.map((c) => c.hard).sort((a, b) => a - b);
  const maps = picked.map((c) => ({ ...c.map, stars: 1 + Math.min(2, Math.floor((order.indexOf(c.hard) * 3) / order.length)) }));
  const clean = ({ place, seed: s, w, h, rows, things, gates, core, name, stars }) => ({ place, seed: s, w, h, rows, things, gates, core, name, stars });
  const n = seedOf(day), daily = { id: day, seed: n, map: clean(maps[n % maps.length]) };
  const weekly = old?.weekly?.id === week ? old.weekly : { id: week, seed: seedOf(week) + 7, map: clean(maps[(n * 7 + 3) % maps.length]), rules: weekRules(seedOf(week)) }; // the same all week
  const pack = { day, maps: maps.map(clean), daily, weekly };
  mkdirSync(folder, { recursive: true });
  writeFileSync(file + ".new", JSON.stringify(pack), { mode: 0o644 });
  renameSync(file + ".new", file); // all at once, so nobody reads half of it
  log(`${day}: ${tried} maps tried in ${Math.round((now() - started) / 60000)} minutes, ${maps.length} kept${waited ? `, ${Math.round(waited / 60000)} minutes waiting for players` : ""}`);
  return { ...pack, tried };
}
export { dayOf };

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const url = process.env.BUSY_URL;
  if (process.argv[2] === "starter") { const { maps } = await forge({ folder: tmpdir(), minutes: Number(process.env.MINUTES ?? 4) }); writeFileSync(new URL("../site/arcade/dawn/starter.json", import.meta.url), JSON.stringify({ maps })); } else await forge({ folder: process.env.STREETS_DIR, minutes: Number(process.env.MINUTES ?? 60), zone: process.env.ZONE, each: Number(process.env.EACH ?? 3), busy: url ? async () => Number(await (await fetch(url, { signal: AbortSignal.timeout(2000) })).text()) : undefined });
}
