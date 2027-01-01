// The pictures for Sit. Stay. Hide. At night pictures.timer starts this file: it tries thousands of pictures, and
// keeps the ones that are full, colourful, fair and unlike each other. A picture is only a place, a number and where
// the Schnauzers are, so a whole night is small. The page draws it from that (site/schnauzer/scenes.js).
//   PICTURES_DIR   where they go: 2027-01-02.json for the page, party.json for online games, and latest.json
//   MINUTES        how long it may take. It uses all of it: the more it tries, the better they are, and the server
//                  isn't counted as idle (docs/server.md)
//   ZONE           whose day it is
//   node pictures.mjs starter   makes the set that comes with the page. Needed after raising VERSION in scenes.js
import { mkdirSync, readFileSync, readdirSync, renameSync, unlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { BOOK, LEVELS, hide, map, party } from "../site/schnauzer/hide.js";
import { lab, rng, seedOf } from "../site/schnauzer/pen.js";
import { H, PLACE_KINDS, VERSION, W, paint } from "../site/schnauzer/scenes.js";

const DAY = /^\d{4}-\d{2}-\d{2}\.json$/, KEEP = 7, STARTER = new URL("../site/schnauzer/starter.json", import.meta.url);
export const dayIn = (zone, when = Date.now()) => new Intl.DateTimeFormat("en-CA", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit" }).format(when);

// What a picture looks like in short: the colour at 104 places, and how much of it is only background
function look(scene) {
  const colours = [], mean = [0, 0, 0];
  let bare = 0;
  for (let y = 0; y < 8; y++) for (let x = 0; x < 13; x++) { const s = scene.shapes[Math.max(0, scene.top(100 + x * 200, 100 + y * 200))], c = lab(s.fill); colours.push(...c); c.forEach((v, i) => { mean[i] += v / 104; }); if (s.box[2] - s.box[0] > 1500) bare++; }
  let spread = 0;
  for (let i = 0; i < colours.length; i += 3) spread += Math.hypot(colours[i] - mean[0], colours[i + 1] - mean[1], colours[i + 2] - mean[2]) / 104;
  return { colours, spread, bare: bare / 104 };
}
const near = (v, best, width) => Math.max(0, 1 - Math.abs(v - best) / width);
// Higher is better, and below 0 isn't worth keeping.
export function grade(scene, dogs, n) {
  if (dogs.length < n) return -1;
  const l = look(scene), columns = Array(5).fill(0), h = dogs.map((d) => d.h), mean = h.reduce((a, b) => a + b, 0) / n;
  for (const d of dogs) columns[Math.min(4, Math.floor((d.x * 5) / W))]++;
  if (Math.min(...columns) < 1) return -1;
  const poses = new Set(dogs.map((d) => d.k)).size / Math.min(11, n), colours = new Set(dogs.map((d) => d.i)).size / n, low = dogs.filter((d) => d.y > H * 0.45).length / n;
  return near(l.bare, 0.42, 0.45) * 1.6 + (scene.style === "book" ? 0.6 : Math.min(1, l.spread / 0.15)) + poses + (scene.style === "book" ? 0.5 : colours) + near(mean, 0.45, 0.3) + near(low, 0.62, 0.5) + (Math.min(...columns) / (n / 5)) * 0.8;
}
const unlike = (a, b) => { let s = 0; for (let i = 0; i < a.length; i += 3) s += Math.hypot(a[i] - b[i], a[i + 1] - b[i + 1], a[i + 2] - b[i + 2]); return s / 104; };
// The best first, then whichever is good and different. No place more often than it has to be.
export function choose(list, n) {
  const left = [...list].sort((a, b) => b.score - a.score), out = [], most = Math.ceil(n / PLACE_KINDS.length);
  while (out.length < n && left.length) {
    let best = -Infinity, at = 0;
    left.forEach((c, i) => { const same = out.filter((o) => o.pic.place === c.pic.place).length, v = c.score + Math.min(0.5, ...out.map((o) => unlike(o.look, c.look))) * 4 - (same >= most ? 50 : same * 0.8) - (out.at(-1)?.pic.place === c.pic.place ? 0.5 : 0); if (v > best) { best = v; at = i; } });
    out.push(...left.splice(at, 1));
  }
  return out;
}
// Everyone who is hidden in it, for each level
function levels(scene, seed) { const r = (k) => rng((seed ^ 0x2b7e) + k), one = (l, k) => hide(scene, r(k), { ...LEVELS[l], ...(scene.style === "book" && { n: BOOK[l] }) }); return { easy: one("easy", 1), normal: one("normal", 0), hard: one("hard", 2) }; }

const recipe = (c) => ({ place: c.pic.place, seed: c.pic.seed, ...(c.pic.style === "book" && { style: "book" }) });
export async function make({ minutes = 40, least = 2, seed = Math.floor(Math.random() * 2 ** 31), now = Date.now, colour = 16, book = 8, parties = 24, log = console.log, rest = () => new Promise((r) => setImmediate(r)) } = {}) {
  const started = now(), ends = started + minutes * 60000, found = { colour: [], book: [] };
  let tried = 0;
  for (let i = 0; now() < ends || i < PLACE_KINDS.length * 3 * least; i++) {
    const style = i % 3 === 2 ? "book" : "colour", place = PLACE_KINDS[Math.floor(i / 3) % PLACE_KINDS.length], n = (seed + i * 7919) % 2147483647, scene = map(paint({ place, seed: n, style })), dogs = levels(scene, n), score = grade(scene, dogs.normal, style === "book" ? BOOK.normal : LEVELS.normal.n);
    tried++;
    if (score > 0 && dogs.easy.length === (style === "book" ? BOOK : { easy: LEVELS.easy.n }).easy && dogs.hard.length >= 18) {
      const list = found[style];
      list.push({ score, look: look(scene).colours, dogs, pic: { place, seed: n, style } });
      const same = list.filter((c) => c.pic.place === place);
      if (same.length > 24) list.splice(list.indexOf(same.sort((a, b) => a.score - b.score)[0]), 1); // the worst makes room
    }
    if (i % 8 === 0) await rest();
  }
  const pages = [...choose(found.colour, colour + 1), ...choose(found.book, book)], rnd = rng(seed), daily = pages.splice(Math.floor(rnd() * (colour + 1)), 1)[0];
  // Every third one is from the colouring book, and the easiest of the rest come first.
  const ease = (c) => c.dogs.normal.reduce((s, d) => s + d.h, 0) / c.dogs.normal.length, inks = pages.filter((c) => c.pic.style === "book").sort((a, b) => ease(a) - ease(b)), plain = pages.filter((c) => c.pic.style !== "book").sort((a, b) => ease(a) - ease(b)), order = [];
  while (plain.length || inks.length) order.push(...plain.splice(0, 2), ...inks.splice(0, 1));
  const used = new Set([daily, ...order]), free = (l) => l.filter((c) => !used.has(c)), side = [...choose(free(found.colour), Math.round((parties * 2) / 3)), ...choose(free(found.book), Math.round(parties / 3))];
  const games = side.map((c) => ({ ...recipe(c), ...party(map(paint(c.pic)), c.pic.seed) })).filter((g) => g.dogs.length >= 26 && g.spare.length >= 3 && g.decoys.length >= 2);
  log(`${tried} pictures tried in ${Math.round((now() - started) / 60000)} minutes, ${order.length + 1} kept, and ${games.length} for playing together`);
  return { v: VERSION, daily: { ...recipe(daily), dogs: daily.dogs.normal }, pictures: order.map((c) => ({ ...recipe(c), stars: 1 + Math.min(2, Math.max(0, Math.floor((ease(c) - 0.36) / 0.05))), dogs: c.dogs })), party: games, tried };
}
const put = (file, data) => { writeFileSync(file + ".new", JSON.stringify(data), { mode: 0o644 }); renameSync(file + ".new", file); }; // all at once, so nobody reads half of it
export async function night({ folder, zone = "America/Chicago", now = Date.now, ...options }) {
  mkdirSync(folder, { recursive: true });
  const day = dayIn(zone, now()), { party: games, tried, ...page } = await make({ now, ...options });
  put(join(folder, "party.json"), { v: VERSION, day, party: games });
  put(join(folder, `${day}.json`), { day, ...page });
  const days = readdirSync(folder).filter((f) => DAY.test(f)).sort().reverse();
  for (const old of days.splice(KEEP)) unlinkSync(join(folder, old));
  // Nights whose pictures would now be drawn differently aren't shown.
  const good = days.filter((f) => { try { return JSON.parse(readFileSync(join(folder, f), "utf8")).v === VERSION; } catch { return false; } });
  put(join(folder, "latest.json"), { v: VERSION, days: good.map((f) => f.slice(0, -5)) });
  return { day, tried };
}
// A number that changes if any picture does, to notice when VERSION was forgotten
export const checksum = () => seedOf(PLACE_KINDS.map((place, i) => [1, 2].map((k) => { const s = paint({ place, seed: i * 10 + k, style: k === 2 ? "book" : "colour" }); return s.shapes.length + ":" + s.shapes.reduce((n, q) => Math.round(n + q.box[0] + 2 * q.box[1] + 3 * q.box[2] + 5 * q.box[3]) % 1000003, 0) + s.shapes.map((q) => q.fill ?? "").join(""); }).join()).join());

// For the room server: the pictures of the newest night for playing together
export class Pictures {
  constructor({ folder = null, now = Date.now } = {}) { Object.assign(this, { folder, now, looked: -Infinity, list: null }); }
  get() {
    if (this.list && this.now() - this.looked < 60000) return this.list;
    this.looked = this.now();
    try { const p = JSON.parse(readFileSync(join(this.folder, "party.json"), "utf8")); if (p.v === VERSION && p.party.length) return (this.list = p.party); } catch {}
    return (this.list ??= JSON.parse(readFileSync(STARTER, "utf8")).party);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const minutes = Number(process.env.MINUTES ?? (process.argv[2] === "starter" ? 1 : 40));
  if (process.argv[2] === "starter") { const { tried, daily, ...set } = await make({ minutes, seed: Number(process.env.SEED ?? 20270101) }); writeFileSync(STARTER, JSON.stringify({ sum: checksum(), ...set })); } else console.log((await night({ folder: process.env.PICTURES_DIR, minutes, zone: process.env.ZONE })).day);
}
