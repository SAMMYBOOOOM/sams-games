// The rules of Hold Till Dawn, for the page, the computer players, the room server and the nightly maps.
// W is a whole game and can be saved as JSON. step(W, dt) moves it on by dt seconds, and act(W, p, m) is
// something player p does. W.fx lists what happened, for pictures and sounds: whoever shows it empties it.
// What can be worked out again (the grid, paths) is in W.d, which isn't saved.
import { BASE, BOSSES, BREAK, BUILDS, CLASH, DEEPEST, DROP_KINDS, DROPS, ENEMIES, EVENTS, FINAL_FROM, FOES, GOALS, HOURS, JOBS, KINDS, LEVELS, MODES, MODS, MOST, MOST_BUILT, PERKS, PLACES, POWER, RELICS, ROLES, ROLE_KINDS, SAYINGS, SLOTS, THEMES, TRAITS, TRAIT_KINDS, TWISTS, WEAPONS, GUNS, HATS, PLAIN, finalOf, modFits } from "./data.js";
import { TILE, goodMap, random } from "./maps.js";

const TAU = Math.PI * 2, { min, max, abs, hypot, atan2, cos, sin, floor, sign, round } = Math, rnd = Math.random;
const near = (a, b, r) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2 < r * r, far = (a, b) => hypot(a.x - b.x, a.y - b.y);
const turn = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
const r2 = (n) => round(n * 100) / 100;
export { turn, far };

// --- Chance that is the same for everyone with the same seed -----------------------------------------------------------
function roll(W) { W.r = (W.r + 0x6d2b79f5) >>> 0; let t = Math.imul(W.r ^ (W.r >>> 15), 1 | W.r); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
const one = (W, list) => list[floor(roll(W) * list.length)];
const mix = (list, R) => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// --- Settings ------------------------------------------------------------------------------------------------------------
export const START = { mode: "night", place: "any", level: "normal", size: 4, deep: 0 };
export function clean(o, old = START) {
  const x = { ...START, ...old };
  if (!o || typeof o !== "object") return x;
  if (MODES.includes(o.mode)) x.mode = o.mode;
  if (o.place === "any" || PLACES.includes(o.place) || (Number.isInteger(o.place) && o.place >= 0 && o.place < 40)) x.place = o.place; // a number: one of tonight's maps
  if (typeof o.level === "string" && Object.hasOwn(LEVELS, o.level)) x.level = o.level;
  if (Number.isInteger(o.size) && o.size >= 1 && o.size <= MOST) x.size = o.size;
  if (Number.isInteger(o.deep) && o.deep >= 0 && o.deep <= DEEPEST) x.deep = o.deep;
  return { mode: x.mode, place: x.place, level: x.level, size: x.size, deep: x.deep };
}
// Three rules for a week, that go together. The same for the same seed.
export function weekRules(seed) {
  const R = random(seed, (seed * 2654435761) >>> 0), list = mix(Object.keys(TWISTS).filter((k) => TWISTS[k].week), R), out = [];
  for (const k of list) if (out.length < 3 && !CLASH.some((c) => c.includes(k) && c.some((o) => out.includes(o)))) out.push(k);
  return out;
}

// --- A new game ------------------------------------------------------------------------------------------------------------
const BOT_NAMES = ["Rook", "Vega", "Ash", "Juno", "Flint", "Mara", "Otto", "Wren"];
// people: { name, role } or { bot: true }. tonight: { maps, daily, weekly } from the nightly maps, if there are any.
export function newGame(options, people, { seed = floor(rnd() * 2 ** 31), tonight = null } = {}) {
  const opt = clean(options), { mode } = opt, fixed = mode === "daily" ? tonight?.daily : mode === "weekly" ? tonight?.weekly : null;
  const s = fixed?.seed ?? seed;
  const W = {
    opt, mode, seed: s, r: (s ^ 0x51ed270b) >>> 0, t: 0, id: 1, phase: "break", until: 0, hour: 0, hours: mode === "night" ? HOURS : mode === "daily" ? 6 : mode === "weekly" ? 8 : Infinity,
    crew: [], foes: [], shots: [], items: [], zones: [], builds: [], later: [], queue: [], corpses: [], fx: [],
    score: 0, slain: 0, left: 0, streak: 0, need: 24, unlocked: 0, arsenal: ["pistol"], order: [], rules: [], twist: [], event: null, job: null, seen: {}, met: [], jobsDone: 0, used: {}, road: null, over: null,
  };
  if (mode === "endless" || mode === "road") W.hours = 9999; // JSON has no infinity
  if (mode === "weekly") W.rules = fixed?.rules ?? weekRules(s);
  W.order = [1, 2, 3].flatMap((t) => { const list = GUNS.filter((g) => WEAPONS[g].tier === t); let i = list.length; while (i > 1) { const j = floor(roll(W) * i--); [list[i], list[j]] = [list[j], list[i]]; } return list; });
  // Some later weapons come early, so no two nights go alike.
  for (let i = 0; i < 5; i++) { const a = floor(roll(W) * W.order.length), b = floor(roll(W) * W.order.length); [W.order[a], W.order[b]] = [W.order[b], W.order[a]]; }
  for (const p of people) W.crew.push(newPerson(W, p));
  if (mode === "road") { Object.defineProperty(W, "tonight", { value: tonight?.maps ?? null, writable: true }); layRoad(W); /* not saved with the game: without it, new maps are drawn */ W.phase = "choose"; W.until = 40; W.map = goodMap("station", s); arrive(W); } else {
    const map = fixed?.map ?? (Number.isInteger(opt.place) ? tonight?.maps?.[opt.place] : null) ?? goodMap(PLACES.includes(opt.place) ? opt.place : one(W, PLACES), floor(roll(W) * 2 ** 31));
    W.map = map;
    arrive(W);
    toBreak(W, 20);
  }
  return W;
}
function newPerson(W, { name = null, role = null, bot = false, hat = null }) {
  const taken = W.crew.map((p) => p.role), which = typeof role === "string" && Object.hasOwn(ROLES, role) ? role : ROLE_KINDS.filter((r) => !taken.includes(r))[floor(rnd() * (ROLE_KINDS.length - taken.length))] ?? "engineer", g = ROLES[which].gun;
  const P = { name: bot ? BOT_NAMES.filter((n) => !W.crew.some((p) => p.name === n))[floor(rnd() * 4)] : name, bot: !!bot, role: which, hat: HATS.includes(hat) ? hat : null, finals: [], x: 0, y: 0, vx: 0, vy: 0, a: 0, d: 5, hp: 100, max: 100, gun: g, kit: [g], ammo: {}, mods: {}, perks: {}, relics: [], scrap: 40, debt: 0, offers: [], picked: 0, kills: 0, dealt: 0, saves: 0, ready: false, cool: 0, spun: 0, roll: 0, rollAt: 0, skillAt: 0, good: {}, bubble: 0, down: 0, dead: false, held: 0, carry: false, hurtAt: -9, in: { x: 0, y: 0, a: 0, d: 5, fire: false, use: false } };
  refresh(W, P);
  P.hp = P.max;
  for (const k of P.kit) P.ammo[k] = mostAmmo(P, k);
  return P;
}
// Someone who comes in the middle: a computer's place if there is one, or a new place with gear as good as the others'.
export function comeIn(W, { name, role, hat = null }) {
  const at = W.crew.findIndex((P) => P.bot);
  if (at >= 0) { const P = W.crew[at]; Object.assign(P, { name, bot: false, ready: false, hat: HATS.includes(hat) ? hat : null }); say(W, "joined", at); return at; }
  if (W.crew.length >= MOST) return -1;
  const P = newPerson(W, { name, role, hat }), n = W.crew.length, mean = (f) => (n ? W.crew.reduce((a, p) => a + f(p), 0) / n : 0);
  P.scrap = max(40, round(mean((p) => p.scrap)));
  W.crew.push(P);
  for (const g of W.arsenal) if (g !== "pistol") give(W, P, g, true);
  for (let i = round(mean((p) => p.picked + p.offers.length)); i > 0; i--) offer(W, n);
  const [x, y] = openSpot(W, W.map.core[0], W.map.core[1] + 2);
  Object.assign(P, { x, y, hp: P.max });
  say(W, "joined", n);
  return n;
}
// Someone leaves. A computer goes on for them, or their place goes.
export function goOut(W, p, stay = true) {
  const P = W.crew[p];
  if (stay) { Object.assign(P, { bot: true, in: { x: 0, y: 0, a: P.a, d: 5, fire: false, use: false } }); say(W, "left", p); return; }
  for (const b of W.builds) if (b.by === p) b.by = -1; else if (b.by > p) b.by--;
  for (const s of W.shots) if (s.by > p) s.by--;
  W.crew.splice(p, 1);
}

// --- The numbers of a person, from their role, upgrades and relics ------------------------------------------------------------
const perk = (P, k) => P.perks[k] ?? 0, relic = (P, k) => P.relics.includes(k), rule = (W, k) => W.twist.includes(k) || W.rules.includes(k);
export { perk, relic, rule };
export function refresh(W, P) {
  const s = { ...BASE }, add = (list) => { for (const [k, v] of Object.entries(list ?? {})) s[k] += v; };
  add(ROLES[P.role].add);
  for (const [k, n] of Object.entries(P.perks)) for (let i = 0; i < n; i++) add(PERKS[k].add);
  if (relic(P, "glass")) { s.dmg += 0.8; s.hp *= 0.5; }
  if (relic(P, "coin")) s.scrap += 1;
  if (relic(P, "boots")) s.speed += 0.08;
  s.hp *= 1 - P.debt;
  s.cost = max(0.4, s.cost); s.take = max(0.45, s.take); s.roll = max(0.35, s.roll); s.skill = max(0.4, s.skill);
  if (rule(W, "frail")) s.hp *= 0.6;
  if (rule(W, "charity")) s.regen += 2;
  if (rule(W, "onehit")) s.hp = 0.25;
  const was = P.max;
  P.max = max(1, round(100 * s.hp));
  if (P.hp > 0) P.hp = min(P.max, P.hp + max(0, P.max - was));
  P.s = s;
  P.slots = SLOTS + s.slots;
  return P;
}
export const mostAmmo = (P, g) => round(WEAPONS[g].ammo * P.s.ammo * (P.mods[g]?.includes("big") ? 1.7 : 1));
export const powerMade = (W) => POWER + W.crew.reduce((n, P) => n + 3 * perk(P, "dynamo") + (ROLES[P.role].power ?? 0), 0);
export const powerUsed = (W) => W.builds.reduce((n, b) => n + (b.life ? 0 : BUILDS[b.k].power ?? 0), 0);
export const costOf = (P, k) => max(1, round(BUILDS[k].cost * P.s.cost));
const has = (W, P, k) => (P.good[k] ?? 0) > W.t;
export { has };
const standing = (P) => !P.dead && !P.down;
export { standing };

// --- The place ---------------------------------------------------------------------------------------------------------------
// Works out the grid and everything else that isn't saved. Also used by a page that plays online.
export function derive(W) {
  const { w, h, rows } = W.map, n = w * h, code = new Uint8Array(n), d = { w, h, code, occ: new Array(n).fill(null), field: new Int16Array(n), low: new Int16Array(n), heads: new Int32Array(n), next: new Int32Array(2048), fieldAt: -9, lamps: [], rails: [], spots: [], graves: [], foes: new Map(), routes: new Map() };
  rows.forEach((row, y) => { for (let x = 0; x < w; x++) code[y * w + x] = TILE[row[x]]; });
  W.map.things.forEach(([k, x, y], i) => { if (k === "lamp") d.lamps.push([x + 0.5, y + 0.5]); if (k === "pump" || k === "cabinet" || k === "vend") d.spots.push({ i, k, x: x + 0.5, y: y + 0.5 }); if (k === "ride") d.spots.push({ i, k, x: x + 1.5, y: y + 1.5 }); if (k === "grave" && [0, 4].includes(code[(y + 1) * w + x])) d.graves.push([x + 0.5, y + 1.5]); });
  rows.forEach((row, y) => { if (row.slice(3, 9) === "======" && rows[y - 1]?.[4] !== "=") d.rails.push(y + 1); });
  for (const b of W.builds) d.occ[b.c ??= floor(b.y) * w + floor(b.x)] = b;
  for (const z of W.foes) d.foes.set(z.id, z);
  Object.defineProperty(W, "d", { value: d, enumerable: false, configurable: true, writable: true });
  return W;
}
function arrive(W) { // everyone is at the generator of a new place
  Object.assign(W, { foes: [], shots: [], items: [], zones: [], builds: [], later: [], queue: [], corpses: [], event: null, job: null, train: null, used: {}, pumped: [] });
  W.gen = { hp: 600, max: 600, fix: 0 };
  derive(W);
  const [cx, cy] = W.map.core;
  W.crew.forEach((P, i) => { Object.assign(P, { x: cx + [-2, 2, -2, 2][i % 4], y: cy + [-2, -2, 2, 2][i % 4], vx: 0, vy: 0, held: 0, roll: 0, carry: false, jump: (P.jump ?? 0) + 1 }); });
  if (W.pet) Object.assign(W.pet, { x: cx + 1.6, y: cy + 1.6 });
  W.place = (W.place ?? 0) + 1;
  fx(W, "place");
}
const cell = (W, x, y) => floor(y) * W.d.w + floor(x);
export const codeAt = (W, x, y) => (x < 0 || y < 0 || x >= W.d.w || y >= W.d.h ? 1 : W.d.code[floor(y) * W.d.w + floor(x)]);
const fx = (W, ...what) => { if (W.fx.length < 400) W.fx.push(what); };
const say = (W, k, ...more) => fx(W, "say", k, ...more);
const openFloor = (W, x, y) => { const c = codeAt(W, x, y); return (c === 0 || c === 4 || c === 5) && !W.d.occ[cell(W, x, y)]; };
function openSpot(W, x, y) { // the nearest free floor
  for (let r = 0; r < 12; r++) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (max(abs(i), abs(j)) === r && openFloor(W, x + i, y + j)) return [floor(x + i) + 0.5, floor(y + j) + 0.5];
  return [x, y];
}
function anySpot(W, low, high, from = { x: W.map.core[0], y: W.map.core[1] }) { // a random place that far from the middle, that can be walked to
  let best = null;
  for (let i = 0; i < 60; i++) { const x = 2 + rnd() * (W.d.w - 4), y = 2 + rnd() * (W.d.h - 4), d = hypot(x - from.x, y - from.y); if (openFloor(W, x, y) && d >= low && (d <= high || !best) && W.d.field[cell(W, x, y)] < 30000) { best = [floor(x) + 0.5, floor(y) + 0.5]; if (d <= high) return best; } }
  return best ?? openSpot(W, from.x + low, from.y);
}
// How far something goes before a wall
export function cast(W, x, y, a, range) {
  const c = cos(a), s = sin(a), d = W.d;
  for (let n = 0, t = 0; n < 120; n++) {
    const px = x + c * t, py = y + s * t, ix = floor(px), iy = floor(py);
    if (ix < 0 || iy < 0 || ix >= d.w || iy >= d.h || d.code[iy * d.w + ix] === 1) return min(range, t);
    if (t >= range) return range;
    const tx = c > 0 ? (ix + 1 - px) / c : c < 0 ? (ix - px) / c : 99, ty = s > 0 ? (iy + 1 - py) / s : s < 0 ? (iy - py) / s : 99;
    t += max(0.001, min(tx, ty) + 0.001);
  }
  return range;
}
export const sees = (W, a, b) => { const d = far(a, b); return d < 0.5 || cast(W, a.x, a.y, atan2(b.y - a.y, b.x - a.x), d) >= d - 0.05; };
const lampsOn = (W) => W.gen.hp > 0 && !rule(W, "dark") && !rule(W, "nopower") && W.event?.k !== "blackout";
export { lampsOn };
// Whether a place is lit: lamps, floodlights, flares, fire, torches, or standing beside someone.
export function lit(W, x, y) {
  const at = { x, y };
  if (lampsOn(W)) { for (const [a, b] of W.d.lamps) if ((a - x) ** 2 + (b - y) ** 2 < 16 && !(W.out?.[`${a},${b}`] > W.t)) return true; if ((W.map.core[0] - x) ** 2 + (W.map.core[1] - y) ** 2 < 25) return true; }
  for (const b of W.builds) if (b.k === "flood" && working(W, b) && near(b, at, 7)) return true;
  for (const z of W.zones) if ((z.k === "flare" || z.k === "fire") && near(z, at, z.k === "flare" ? z.r : z.r + 1.5)) return true;
  for (const P of W.crew) { if (P.dead) continue; const d = far(P, at); if (d < 1.6 || (relic(P, "lantern") && d < 4) || (d < 7.5 && abs(turn(P.a, atan2(y - P.y, x - P.x))) < 0.5 && sees(W, P, at))) return true; }
  return false;
}

// Paths: how far each tile is from the nearest person, for every enemy at once. Things in the way count as a detour.
function paths(W) {
  const d = W.d, { w, h, code, occ } = d, lows = W.foes.some((z) => FOES[z.k].low || z.k === "leaper");
  const sources = [];
  for (const P of W.crew) if (!P.dead && !has(W, P, "ghost")) sources.push([cell(W, P.x, P.y), P.down ? 8 : 0]);
  for (const b of W.builds) if (b.k === "decoy") sources.push([b.c, 0]);
  if (W.gen.hp > 0) sources.push([(W.map.core[1] + 1) * w + W.map.core[0], 24]);
  if (!sources.length) return;
  for (const [field, low] of lows ? [[d.field, false], [d.low, true]] : [[d.field, false]]) {
    field.fill(32000);
    const buckets = d.buckets ??= Array.from({ length: 64 }, () => []);
    let left = 0;
    for (const [c, v] of sources) if (c >= 0 && v < field[c]) { field[c] = v; buckets[v & 63].push(c); left++; }
    for (let v = 0; left > 0 && v < 30000; v++) {
      const list = buckets[v & 63];
      for (let i = 0; i < list.length; i++) {
        const c = list[i];
        left--;
        if (field[c] !== v) continue;
        const x = c % w, y = (c - x) / w;
        for (let k = 0; k < 8; k++) {
          const nx = x + DX[k], ny = y + DY[k];
          if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
          const n = ny * w + nx, t = code[n];
          if (t === 1 || t === 2 || t === 3) continue;
          if (k > 3) { const a = code[y * w + nx], b = code[ny * w + x]; if (a === 1 || a === 2 || a === 3 || b === 1 || b === 2 || b === 3 || occ[y * w + nx] || occ[ny * w + x]) continue; } // no cutting corners
          const b = occ[n], kind = b && BUILDS[b.k], cost = v + (k > 3 ? 3 : 2) + (kind?.solid && !(low && kind.low) ? 4 + min(22, b.hp >> 5) : 0);
          if (cost < field[n]) { field[n] = cost; buckets[cost & 63].push(n); left++; }
        }
      }
      list.length = 0;
    }
    for (const b of buckets) b.length = 0;
  }
  if (!lows) d.low = d.low.length ? d.low : new Int16Array(w * h);
  d.fieldAt = W.t;
}
const DX = [1, -1, 0, 0, 1, 1, -1, -1], DY = [0, 0, 1, -1, 1, -1, 1, -1];

// --- Walking ------------------------------------------------------------------------------------------------------------------------
function stops(W, x, y, who) { // what is in the way of someone. who: "crew", or an enemy
  if (who.k && FOES[who.k].fly) return x < 1 || y < 1 || x >= W.d.w - 1 || y >= W.d.h - 1; // over everything
  const c = codeAt(W, x, y);
  if (who === "crew") { if (c === 1 || c === 2 || c === 3 || c === 6) return true; const b = W.d.occ[cell(W, x, y)], k = b && BUILDS[b.k]; return !!k?.solid && !k.door; }
  if (c === 1 || c === 2) return !who.under;
  if (c === 3) return !(who.under || hypot(who.vx, who.vy) > 2.5); // a hard enough push sends them over the edge
  const b = W.d.occ[cell(W, x, y)], k = b && BUILDS[b.k];
  return !!k?.solid && !who.under && !(who.air > 0) && !(k.low && FOES[who.k].low) ? b : false;
}
const girth = (z) => min(z.r, 0.35); // how wide an enemy is for walls. Always the same, or a push could wedge it where its own steps can't reach
// Moves as far as it can. Returns what stopped it. A corner that is already in something, after a push, only
// stops it from going further in. When one corner is caught, it slips round.
function slide(W, e, dx, dy, r, who) {
  let hit = null;
  const here = cell(W, e.x, e.y);
  const blocked = (x, y, ax, ay) => { // what is in the way at a corner, going from e to (x, y)
    const cx = x + ax, cy = y + ay;
    if (cell(W, cx, cy) === here) return null;
    const what = stops(W, cx, cy, who);
    if (!what) return null;
    if (floor(cx) === floor(e.x + ax) && floor(cy) === floor(e.y + ay) && (x - e.x) * (floor(cx) + 0.5 - e.x) + (y - e.y) * (floor(cy) + 0.5 - e.y) <= 0) return null; // on its way out
    return what;
  };
  const free = (x, y) => !(blocked(x, y, -r, -r) || blocked(x, y, r, -r) || blocked(x, y, -r, r) || blocked(x, y, r, r));
  const most = who === "crew" ? 0.16 : 1; // people are only helped round the very edge
  if (dx) {
    const nx = e.x + dx, a = blocked(nx, e.y, -r, -r) || blocked(nx, e.y, r, -r), b = blocked(nx, e.y, -r, r) || blocked(nx, e.y, r, r);
    if (!a && !b) e.x = nx;
    else {
      hit = a || b;
      const need = a && b ? 9 : a ? floor(e.y - r) + 1 - (e.y - r) + 0.002 : floor(e.y + r) - (e.y + r) - 0.002;
      if (abs(need) < most && (who !== "crew" || abs(dy) < abs(dx) * 0.4)) { const ny = e.y + sign(need) * min(abs(need), abs(dx)); if (free(e.x, ny)) e.y = ny; }
    }
  }
  if (dy) {
    const ny = e.y + dy, a = blocked(e.x, ny, -r, -r) || blocked(e.x, ny, -r, r), b = blocked(e.x, ny, r, -r) || blocked(e.x, ny, r, r);
    if (!a && !b) e.y = ny;
    else {
      hit = a || b;
      const need = a && b ? 9 : a ? floor(e.x - r) + 1 - (e.x - r) + 0.002 : floor(e.x + r) - (e.x + r) - 0.002;
      if (abs(need) < most && (who !== "crew" || abs(dx) < abs(dy) * 0.4)) { const nx = e.x + sign(need) * min(abs(need), abs(dy)); if (free(nx, e.y)) e.x = nx; }
    }
  }
  return hit;
}
// A person walks. The page does this for its own player too, so online play has no delay.
export function walk(W, P, dt) {
  const { x, y } = P.in, len = hypot(x, y), g = WEAPONS[P.gun], c = codeAt(W, P.x, P.y);
  let speed = 4.3 * P.s.speed;
  if (has(W, P, "wings")) speed *= 1.35;
  if (has(W, P, "ghost")) speed *= 1.3;
  if (perk(P, "rush") && has(W, P, "rush")) speed *= 1.25;
  if (c === 4) speed *= 0.72;
  if (has(W, P, "mud")) speed *= 0.62;
  if (has(W, P, "cold")) speed *= 0.72;
  if (P.in.fire && g.slow) speed *= g.slow;
  if (P.carry) speed *= 0.88;
  if (P.down) speed = 0.9;
  if (P.squeeze > 2) speed *= 0.68;
  if (P.held) speed = 0;
  const wx = len > 0.1 ? (x / max(1, len)) * speed : 0, wy = len > 0.1 ? (y / max(1, len)) * speed : 0, grip = min(1, dt * (rule(W, "slick") ? 2.2 : 16));
  P.vx += (wx - P.vx) * grip; P.vy += (wy - P.vy) * grip;
  if (P.roll > 0) { P.roll -= dt; P.vx = cos(P.rollA) * 11; P.vy = sin(P.rollA) * 11; if (P.roll <= 0) { P.vx *= 0.3; P.vy *= 0.3; } }
  const n = max(1, Math.ceil((hypot(P.vx, P.vy) * dt) / 0.3)); // small steps, so nobody passes through a wall
  for (let i = 0; i < n; i++) slide(W, P, (P.vx * dt) / n, (P.vy * dt) / n, 0.27, "crew");
  if (P.px) { slide(W, P, P.px * dt, P.py * dt, 0.27, "crew"); P.px *= max(0, 1 - dt * 7); P.py *= max(0, 1 - dt * 7); if (abs(P.px) + abs(P.py) < 0.2) P.px = P.py = 0; } // pushed
  P.a = P.in.a; P.d = P.in.d;
}
export function startRoll(W, P, a) {
  if (P.rollAt > W.t || P.down || P.dead || P.held || P.roll > 0) return false;
  Object.assign(P, { roll: 0.27, rollA: a, rollAt: W.t + 2.6 * P.s.roll });
  return true;
}

// --- Hurting enemies -------------------------------------------------------------------------------------------------------------------------
// how: bullet, bolt, boom, fire, cold, volt, acid, melee, push or fall. by: who did it, or -1.
export function hurt(W, z, n, by, how, from = null, gun = null) {
  if (z.hp <= 0 || z.gone) return 0;
  const P = W.crew[by], f = FOES[z.k], shot = how === "bullet" || how === "bolt";
  if (z.under) { if (how !== "boom") return 0; z.under = false; z.stun = 2.5; }
  if (z.still) { z.still = false; }
  if (P) {
    const s = P.s;
    if (f.special || f.boss) n *= s.special;
    if (from && s.far) n *= 1 + s.far * min(1, far(P, z) / 10);
    if (s.near && far(P, z) < 3.2) n *= 1 + s.near;
    if (s.lit && lit(W, P.x, P.y)) n *= 1 + s.lit;
    if (s.last && P.hp < P.max * 0.35) n *= 1 + s.last;
    if (rnd() < s.crit) { n *= s.critx; z.crit = true; }
    if (P.held === z.id) n *= 0.4;
  }
  if (shot) {
    if (z.k === "riot" && from && !(z.frozen > 0) && abs(turn(z.a, atan2(from.y - z.y, from.x - z.x))) < 1.05) { n *= 0.1; fx(W, "clang", r2(z.x), r2(z.y)); }
    if (z.tr === "armoured") n *= 0.5;
    for (const b of W.d.benders ?? []) if (b !== z && near(b, z, 2.8) && from && !near(b, from, 2.8)) { n *= 0.2; break; }
  }
  if (z.frozen > 0) { const cold = P?.s.cold ?? 1; n *= how === "boom" || how === "melee" ? 2.2 * cold : 1.3 * cold; }
  if (how === "volt" && (z.wet > 0 || z.tr === "charged")) n *= z.tr === "charged" ? 0.2 : 2;
  if (how === "fire" && z.k === "burning") return 0;
  if (how === "fire" && z.k === "mother") n *= 1.6;
  if (z.acid > 0) n *= 1.35;
  if (z.mark > W.t) n *= 1.5;
  if (z.k === "butcher" && !(z.stun > 0)) n *= 0.25;
  if (z.k === "choir" && !z.sing) n *= 0.04;
  if (z.k === "conductor" && !(z.stun > 0)) n *= 0.15;
  if (z.k === "tailor" && z.sewn) n *= 0.07;
  if (z.k === "flicker" && shot && !(z.frozen > 0) && !(z.stun > 0) && !(z.pin > 0) && (z.blinkAt ?? 0) < W.t && n < z.hp) { // isn't there any more
    for (let i = 0; i < 7; i++) { const a = rnd() * TAU, d = 1.6 + rnd() * 1.4, x = z.x + cos(a) * d, y = z.y + sin(a) * d; if (!openFloor(W, x, y) || !sees(W, z, { x, y })) continue; n *= 0.3; fx(W, "blink", r2(z.x), r2(z.y), r2(x), r2(y)); z.x = x; z.y = y; z.blinkAt = W.t + 0.8; break; }
  }
  if (z.k === "dark" && !z.lit) n *= 0.06;
  if (rule(W, "onehit") && !f.boss) n = z.hp;
  n = min(n, z.hp);
  z.hp -= n;
  if (by >= 0) z.by = by;
  if (P) { P.dealt += n; if (z.holds >= 0) z.pain = (z.pain ?? 0) + n; }
  if (z.holds >= 0 && (z.pain ?? 0) > z.max * 0.3) letGo(W, z);
  if (z.hp <= 0) kill(W, z, by, how, gun);
  return n;
}
let airy = 1; // how far everything flies: more in a weightless moment. step() sets it
function push(z, a, force) { const m = (FOES[z.k].boss ? 0.08 : z.k === "brute" || z.tr === "giant" ? 0.3 : FOES[z.k].fixed ? 0 : 1) * airy; z.vx += cos(a) * force * 7 * m; z.vy += sin(a) * force * 7 * m; }
function burn(z, dps, t, by) { if (z.k === "burning" || z.wet > 0) return; if (z.frozen > 0 || z.chill > 0) { z.chill = 0; z.frozen = 0; z.wet = 3; return; } z.burn = max(z.burn, t); z.burnBy = by; z.dps = max(z.dps ?? 0, dps); }
function chill(W, z, n) {
  if (z.k === "burning") return hurt(W, z, n * 60, -1, "cold");
  z.burn = 0;
  if (z.tr === "frosty" || z.frozen > 0) return;
  z.chill = min(1.2, z.chill + (n * 60) / (z.max + 50) + n * 0.15);
  if (z.chill >= 1 && !FOES[z.k].boss) { z.frozen = 2.6; z.chill = 0; }
}
function letGo(W, z) { const P = W.crew[z.holds]; if (P?.held === z.id) { P.held = 0; P.jump = (P.jump ?? 0) + 1; } z.holds = -1; z.pain = 0; z.cool = 3.5; }

function kill(W, z, by, how, gun) {
  const f = FOES[z.k], P = W.crew[by];
  if (z.k === "twins") { // both must fall within a few seconds
    const other = W.d.foes.get(z.twin);
    if (other && !other.gone && !(other.fallen > 0) && other.hp > 0) { z.hp = 1; z.fallen = 4; fx(W, "fell", r2(z.x), r2(z.y)); return; }
    if (other?.fallen > 0) { other.fallen = 0; other.twin = 0; other.hp = 0; kill(W, other, by, how, gun); }
  }
  if (z.k === "crew" && !z.fallen && W.foes.some((o) => o !== z && o.k === "crew" && o.hp > 0 && !(o.fallen > 0))) { z.hp = 90; z.fallen = 9; say(W, "rises"); return; }
  z.gone = true;
  if (z.holds >= 0) letGo(W, z);
  const size = TRAITS[z.tr]?.size ?? 1;
  fx(W, "die", z.k, r2(z.x), r2(z.y), r2(atan2(z.vy, z.vx)), how, z.id, size);
  if (how !== "fall" && !f.boss && W.corpses.push([z.x, z.y, W.t]) > 30) W.corpses.shift();
  if (z.k === "bit" && !z.count) return;
  // Shared by everyone: the streak, the score and the scrap
  const worth = f.boss ? 40 : f.cost || 1;
  W.slain++;
  if (!z.extra) W.left = max(0, W.left - 1);
  W.streak += f.boss ? 15 : f.special ? 2.5 : 1;
  W.quiet = 0;
  W.score += round(worth * 10 * (z.tr ? 2 : 1) * (1 + W.unlocked * 0.1) * LEVELS[W.opt.level].many);
  if (W.streak >= W.need) overflow(W);
  if (P) {
    P.kills++;
    if (P.down) { P.down = min(25, P.down + 2); P.rage = (P.rage ?? 0) + 1; if (P.rage >= 3 && !W.crew.some(standing)) getUp(W, P, 0.45); }
    if (perk(P, "rush")) P.good.rush = W.t + 2.5;
    if (P.s.drain) heal(W, P, P.s.drain);
    if (perk(P, "chain") && rnd() < 0.09 * perk(P, "chain")) W.later.push({ at: W.t + 0.05, k: "boom", x: z.x, y: z.y, r: 1.9, dmg: 55, by });
    if (relic(P, "hunger") && how === "melee") P.hunger = min(2, (P.hunger ?? 0) + 0.04);
    if (relic(P, "matchbox") && z.burn > 0) W.later.push({ at: W.t + 0.05, k: "boom", x: z.x, y: z.y, r: 1.8, dmg: 50, by });
    if (gun && P.mods[gun]?.includes("burst")) W.later.push({ at: W.t + 0.04, k: "boom", x: z.x, y: z.y, r: 1.5, dmg: 34, by });
  }
  let scrap = f.scrap * (z.tr === "golden" ? 6 : z.tr ? 2 : 1) + (z.stolen ? z.stolen * 1.5 : 0);
  if (how === "fall") { z.x = max(1, min(W.d.w - 1, z.x - sign(z.vx) * 1.5)); z.y = max(1, min(W.d.h - 1, z.y - sign(z.vy) * 1.5)); }
  for (let left = round(scrap); left > 0;) { const n = left > 20 ? 10 : left > 4 ? 4 : 1; left -= n; if (rnd() < (n === 1 && !f.special ? 0.24 : 0.7)) drop(W, "scrap", z.x, z.y, n); }
  const luck = rnd() * (f.special ? 0.4 : 1);
  if (luck < 0.026) drop(W, "ammo", z.x, z.y); else if (luck < 0.035 || f.boss || (z.tr === "golden" && rnd() < 0.5)) drop(W, DROP_KINDS[floor(rnd() * DROP_KINDS.length)], z.x, z.y);
  // What some leave behind
  if (z.k === "bloater") W.later.push({ at: W.t + 0.12, k: "boom", x: z.x, y: z.y, r: 2.4, dmg: 62, by, foe: 22, ink: true });
  if (z.tr === "bursting") W.later.push({ at: W.t + 0.35, k: "boom", x: z.x, y: z.y, r: 2, dmg: 40, by, foe: 16 });
  if (rule(W, "volatile") && !f.boss) W.later.push({ at: W.t + 0.5, k: "boom", x: z.x, y: z.y, r: 1.3, dmg: 14, by, foe: 7 });
  if (z.k === "splitter") for (let i = 0; i < 4; i++) { const b = spawn(W, "bit", z.x + cos(i * 1.6) * 0.3, z.y + sin(i * 1.6) * 0.3, { extra: true }); push(b, i * 1.6, 0.8); }
  if (z.k === "burning") zone(W, "fire", z.x, z.y, 1, 3, { foe: true, dps: 8 });
  if (z.k === "wick") W.later.push({ at: W.t + 0.1, k: "boom", x: z.x, y: z.y, r: 2.1, dmg: 75, by, foe: 20, walls: 170 });
  if (z.k === "tar") tar(W, z.x, z.y, 1.5, 9);
  if (z.k === "tailor") for (const o of W.foes) if (o.k === "spool") o.gone = true;
  if (z.tr === "frosty") for (const Q of W.crew) if (near(Q, z, 2)) Q.good.cold = W.t + 2;
  if (rule(W, "echo") && !z.echo && !f.boss && how !== "fall" && rnd() < 0.3) W.later.push({ at: W.t + 1.6, k: "rise", x: z.x, y: z.y, foe: z.k });
  if (W.job?.k === "hunt" && z.hunted) jobMoves(W, 1);
  if (z.k === "nest" && W.job?.k === "nests") jobMoves(W, 1);
  if (f.boss && !W.foes.some((o) => FOES[o.k].boss && !o.gone && o.hp > 0)) { fx(W, "boss", z.k, r2(z.x), r2(z.y)); for (let i = 0; i < 3; i++) drop(W, DROP_KINDS[floor(rnd() * DROP_KINDS.length)], z.x + cos(i * 2), z.y + sin(i * 2)); W.score += 1000; if (W.arsenal.length <= W.order.length && W.mode !== "road") unlock(W); for (let p = 0; p < W.crew.length; p++) offer(W, p); }
}
function tar(W, x, y, r, time) { const list = W.zones.filter((g) => g.k === "tar"); if (list.length > 15) list[0].to = W.t; zone(W, "tar", x, y, r, time); }
function light(W, g, by) { if (g.to <= W.t) return; g.to = W.t; zone(W, "fire", g.x, g.y, g.r, 4.5, { by, dps: 24, pumped: true }); } // tar burns
export function explode(W, x, y, r, dmg, by, { foe = 0, walls = 0, how = "boom", knock = 1 } = {}) {
  const P = W.crew[by], s = P?.s, here = { x, y };
  if (s && !foe) { r *= s.boomr; dmg *= s.boom; }
  fx(W, "boom", r2(x), r2(y), r2(r));
  for (const z of W.foes) { const d = far(z, here) - z.r; if (d < r && !z.gone) { push(z, atan2(z.y - y, z.x - x), knock * (1 - d / r / 2)); hurt(W, z, dmg * (1 - 0.55 * max(0, d / r)), by, how); } }
  if (foe) for (const Q of W.crew) { const d = far(Q, here); if (d < r) hurtCrew(W, Q, foe * (1 - 0.4 * (d / r)), here, 5); }
  for (const b of [...W.builds]) if (near(b, here, r + 0.3)) { if (b.k === "barrel" || b.k === "mine" || b.k === "oil") spark(W, b, by); else if (foe) hitBuild(W, b, walls || foe * 3.2); }
  for (const s of W.d.spots) if (s.k === "pump" && near(s, here, r + 0.3)) pumpGoes(W, s, by);
  for (const g of [...W.zones]) if (g.k === "gas" && near(g, here, g.r + r)) gasGoes(W, g, by); else if (g.k === "tar" && near(g, here, g.r + r)) light(W, g, by);
}
function spark(W, b, by) { // oil, barrels and mines
  if (b.lit) return;
  b.lit = true;
  if (b.k === "oil") { unbuild(W, b); zone(W, "fire", b.x, b.y, 1.15, 7, { by, dps: 30 }); for (const o of W.builds) if (o.k === "oil" && near(o, b, 1.6)) W.later.push({ at: W.t + 0.15, k: "spark", id: o.id, by }); } else W.later.push({ at: W.t + (b.k === "mine" ? 0.05 : 0.14), k: "blow", id: b.id, by });
}
function pumpGoes(W, s, by) { if (W.pumped.some((x) => x[0] === s.i)) return; W.pumped.push([s.i, W.hour]); W.later.push({ at: W.t + 0.25, k: "boom", x: s.x, y: s.y, r: 3.4, dmg: 190, by, foe: 30 }); W.later.push({ at: W.t + 0.3, k: "fire", x: s.x, y: s.y, by }); }
function gasGoes(W, g, by) { if (g.lit) return; g.lit = true; g.to = W.t; W.later.push({ at: W.t + 0.1, k: "boom", x: g.x, y: g.y, r: g.r, dmg: 320, by, foe: 34 }); }
export function zone(W, k, x, y, r, time, more = {}) { const z = { id: W.id++, k, x, y, r, at: W.t, to: W.t + time, tick: W.t, by: -1, ...more }; if (W.zones.push(z) > 60) W.zones.shift(); return z; }
function drop(W, k, x, y, n = 1) {
  if (W.items.length > 170) { const i = W.items.findIndex((o) => o.k === "scrap"); if (i >= 0) W.items.splice(i, 1); }
  const [a, b] = [x + (rnd() - 0.5) * 0.9, y + (rnd() - 0.5) * 0.9], ok = openFloor(W, a, b) || codeAt(W, a, b) === 0, at = ok ? [a, b] : openSpot(W, x, y), it = { id: W.id++, k, x: r2(at[0]), y: r2(at[1]), n, to: W.t + (k === "scrap" ? 45 : 30) };
  W.items.push(it);
  return it;
}

// --- Weapons --------------------------------------------------------------------------------------------------------------------------------------
// The first enemies along a line
function along(W, x, y, a, range, wide, most, fat = 0.1) {
  const c = cos(a), s = sin(a), list = [];
  for (const z of W.foes) {
    if (z.gone || z.under || z.still) continue;
    const dx = z.x - x, dy = z.y - y, t = dx * c + dy * s;
    if (t < -0.2 || t > range + z.r || abs(dx * s - dy * c) > z.r + fat + wide * t) continue;
    list.push([t, z]);
  }
  list.sort((p, q) => p[0] - q[0]);
  return most < list.length ? list.slice(0, most) : list;
}
function touch(W, P, by, gun, z, n) { // what a changed weapon also does to whoever it hits
  const mods = P.mods[gun];
  if (!mods || z.gone) return;
  for (const m of mods) {
    if (m === "fire") burn(z, 11 * P.s.fire, 3, by);
    else if (m === "ice") chill(W, z, 0.05 + n * 0.004);
    else if (m === "volt" && rnd() < 0.22) arc(W, z.x, z.y, z, 2, 14 * P.s.volt, by);
    else if (m === "drain") heal(W, P, min(1.4, n * 0.02));
  }
}
function arc(W, x, y, first, jumps, dmg, by) { // lightning from one to the next
  const hit = new Set(), line = [r2(x), r2(y)];
  let at = first;
  for (let i = 0; at && i <= jumps; i++) {
    hit.add(at);
    line.push(r2(at.x), r2(at.y));
    const wet = at.wet > 0, here = at;
    hurt(W, at, dmg, by, "volt");
    at.stun = max(at.stun, FOES[at.k].boss ? 0 : 0.12);
    at = null;
    let best = wet ? 5 : 3.4;
    for (const z of W.foes) { if (hit.has(z) || z.gone || z.under) continue; const d = far(z, here); if (d < best) { best = d; at = z; } }
  }
  if (line.length > 3) fx(W, "zap", ...line);
}
function shootAt(W, P, by, g, gun, a, dmg, fxKind) { // one bullet
  let range = min(g.range, cast(W, P.x, P.y, a, g.range)), pierce = (g.pierce ?? 1) + (P.mods[gun]?.includes("pierce") ? 2 : 0);
  // Barrels and pumps can be shot
  for (const b of [...W.builds.filter((o) => o.k === "barrel"), ...W.d.spots.filter((s) => s.k === "pump" && !W.pumped.some((x) => x[0] === s.i))]) { const dx = b.x - P.x, dy = b.y - P.y, t = dx * cos(a) + dy * sin(a); if (t > 1.2 && t < range && abs(dx * sin(a) - dy * cos(a)) < 0.34) { const ahead = along(W, P.x, P.y, a, t, 0, 1); if (ahead.length && pierce < 2) continue; range = t; b.k === "barrel" ? spark(W, b, by) : pumpGoes(W, b, by); } }
  const hits = along(W, P.x, P.y, a, range, 0, pierce);
  let end = range, last = null;
  for (const [t, z] of hits) { hurt(W, z, dmg, by, "bullet", P, gun); touch(W, P, by, gun, z, dmg); push(z, a, g.knock ?? 0.1); if (g.pin && !FOES[z.k].boss) z.pin = max(z.pin, g.pin); if (g.burn && !z.gone) burn(z, 15 * P.s.fire, g.burn, by); if (g.chill && !z.gone) chill(W, z, g.chill); if (g.volt && rnd() < g.volt) arc(W, z.x, z.y, z, 3, 20 * P.s.volt, by); last = z; if (hits.length >= pierce) end = t; }
  if (g.blast) hits.slice(0, 5).forEach(([, z], i) => W.later.push({ at: W.t + 0.03 + i * 0.03, k: "boom", x: z.x, y: z.y, r: g.blast, dmg: 80, by }));
  const ex = P.x + cos(a) * end, ey = P.y + sin(a) * end;
  fx(W, "shot", by, fxKind ?? gun, r2(P.x), r2(P.y), r2(ex), r2(ey));
  const leaps = (P.mods[gun]?.includes("bounce") ? 2 : 0) + (g.ricochet ?? 0);
  if (last && leaps) {
    let at = last; const done = new Set(hits.map(([, z]) => z));
    for (let i = 0; i < leaps; i++) { let best = 5, next = null; for (const z of W.foes) { if (z.gone || z.under || done.has(z)) continue; const d = far(z, at); if (d < best && sees(W, at, z)) { best = d; next = z; } } if (!next) break; done.add(next); fx(W, "shot", -1, gun, r2(at.x), r2(at.y), r2(next.x), r2(next.y)); hurt(W, next, dmg * 0.7, by, "bullet", at, gun); touch(W, P, by, gun, next, dmg * 0.7); at = next; }
  }
}
// What the page needs to show its own shots at once: how fast, and where they end.
export function rateOf(W, P, gun) { return WEAPONS[gun].rate * P.s.rate * (P.mods[gun]?.includes("quick") ? 1.35 : 1) * (rule(W, "frenzy") ? 1.4 : 1) * (has(W, P, "storm") ? 1.6 : 1); }
function fire(W, P, by, dt) {
  P.cool = max(P.cool - dt, -dt);
  const gun = P.down ? "pistol" : P.gun, g = WEAPONS[gun], on = P.in.fire && !P.dead && !(P.roll > 0) && W.phase !== "choose" && W.phase !== "stop" && !W.over;
  P.spun = on && g.spin ? min(g.spin, P.spun + dt) : 0;
  P.firing = on;
  if (!on || P.cool > 0 || (g.spin && P.spun < g.spin)) return;
  if (rule(W, "quiet") && g.kind === "gun" && gun !== "pistol") return;
  if (g.ammo && !((P.ammo[gun] ?? 0) >= 1)) { fx(W, "empty", by); const next = P.kit.find((k) => !WEAPONS[k].ammo || P.ammo[k] >= 1); P.gun = next ?? "pistol"; P.cool = 0.3; return; }
  P.cool += 1 / rateOf(W, P, gun);
  if (P.cool < 0) P.cool = 0;
  if (g.ammo && !has(W, P, "plenty") && !has(W, P, "storm") && !(P.s.free && rnd() < P.s.free) && W.event?.k !== "roulette") P.ammo[gun]--;
  const mods = P.mods[gun] ?? [], s = P.s, twins = mods.includes("split") ? 1 : 0;
  let dmg = g.dmg * s.dmg * (mods.includes("heavy") ? 1.5 : 1) * (has(W, P, "rage") ? 2 : 1) * (rule(W, "armed") ? 1.4 : 1) * (P.radio ? 1.6 : 1) * (P.down ? 0.8 : 1);
  if (gun === "pistol" && relic(P, "goldgun")) dmg *= 4;
  if (relic(P, "dice") && P.lucky === gun) dmg *= 2;
  P.count = (P.count ?? 0) + 1;
  const a = P.a;
  for (const z of W.zones) if (z.k === "gas" && near(z, P, z.r) && !["bat", "homerun", "crossbow", "ballista"].includes(gun)) gasGoes(W, z, by);
  switch (g.kind) {
    case "gun": for (let i = 0, n = (g.pellets ?? 1) + twins * (g.pellets ? 4 : 1); i < n; i++) shootAt(W, P, by, g, gun, a + (rnd() + rnd() - 1) * g.spread + (twins && !g.pellets ? (i - 0.5) * 0.12 : 0), dmg); if (relic(P, "mirror") && P.count % 3 === 0) shootAt(W, P, by, g, gun, a + Math.PI, dmg); if (g.scorch) { const d = min(3.4, cast(W, P.x, P.y, a, 3.4) - 0.3); if (d > 1.2) zone(W, "fire", P.x + cos(a) * d, P.y + sin(a) * d, 1.1, 1.8, { by, dps: 24, pumped: true }); } break;
    case "shell": case "throw": {
      const reach = g.kind === "throw" ? min(g.range, max(1, P.d)) : g.range, n = (g.volley ?? 1) + twins * 2;
      for (let i = 0; i < n; i++) { const b = a + (i - (n - 1) / 2) * 0.2, v = g.kind === "throw" ? reach / g.fuse : g.speed; W.shots.push({ id: W.id++, k: gun, x: P.x + cos(a) * 0.4, y: P.y + sin(a) * 0.4, vx: cos(b) * v, vy: sin(b) * v, by, t: 0, life: g.kind === "throw" ? g.fuse : g.fuse ?? reach / g.speed, dmg: dmg * (twins ? 0.55 : 1), pierce: g.pierce ?? 1, left: g.bounces ?? 0, hit: [], seek: mods.includes("seek") || !!g.seek, lob: g.kind === "throw" }); }
      fx(W, "throw", by, gun);
      break;
    }
    case "spray": {
      const range = cast(W, P.x, P.y, a, g.range), hot = !!g.burn;
      for (const [t, z] of along(W, P.x, P.y, a, range, g.spread, 99, 0.15)) { const n = (dmg / g.rate) * (1 - (0.4 * t) / g.range) * (hot ? s.fire : 1); hurt(W, z, n, by, hot ? "fire" : "cold"); if (hot) burn(z, 16 * s.fire, 3, by); else chill(W, z, 0.09 * s.cold); touch(W, P, by, gun, z, n); }
      if (hot) for (const b of W.builds) if (b.k === "oil" && near(b, { x: P.x + cos(a) * 2.5, y: P.y + sin(a) * 2.5 }, 2)) spark(W, b, by);
      if (hot) for (const q of [...W.zones]) if (q.k === "tar" && near(q, { x: P.x + cos(a) * 2.5, y: P.y + sin(a) * 2.5 }, q.r + 1.6)) light(W, q, by);
      if (!hot) for (const z of W.zones) if (z.k === "fire" && near(z, { x: P.x + cos(a) * 2.5, y: P.y + sin(a) * 2.5 }, z.r + 1.4)) z.to = min(z.to, W.t + 0.2);
      break;
    }
    case "arc": { let best = 99, first = null; for (const z of W.foes) { if (z.gone || z.under || z.still || (z.hid && !z.lit)) continue; const d = far(z, P), off = abs(turn(a, atan2(z.y - P.y, z.x - P.x))); if (d < g.range && off < 0.7 && d + off * 4 < best && sees(W, P, z)) { best = d + off * 4; first = z; } } if (first) { arc(W, P.x, P.y, first, g.jumps + s.jumps + twins * 2, dmg * s.volt, by); touch(W, P, by, gun, first, dmg); } else fx(W, "fizz", by); break; }
    case "melee": {
      const n = dmg * s.melee * (1 + (relic(P, "hunger") ? P.hunger ?? 0 : 0));
      fx(W, "swing", by, gun);
      let struck = 0;
      for (const z of W.foes) { if (z.gone || z.under || far(z, P) > g.range + z.r || abs(turn(a, atan2(z.y - P.y, z.x - P.x))) > g.spread) continue; struck++; push(z, a, g.knock); hurt(W, z, n, by, "melee", P, gun); touch(W, P, by, gun, z, n); if (g.holds) z.stun = max(z.stun, FOES[z.k].boss ? 0 : 0.1); }
      if (struck && g.shock) { const at = { x: P.x + cos(a) * 1.5, y: P.y + sin(a) * 1.5 }; fx(W, "ring", r2(at.x), r2(at.y), g.shock); for (const z of W.foes) if (!z.gone && !z.under && near(z, at, g.shock + z.r)) { push(z, atan2(z.y - P.y, z.x - P.x), 1.6); hurt(W, z, n * 0.4, by, "melee", P, gun); } }
      for (let i = W.shots.length; i--;) { const q = W.shots[i]; if (q.foe && near(q, P, g.range) && g.bat) Object.assign(q, { foe: false, by, vx: cos(a) * 14, vy: sin(a) * 14, dmg: 60, t: 0, hit: [] }); } // bats it back
      break;
    }
    case "wave": fx(W, "sonic", by, r2(P.x), r2(P.y), r2(a)); for (const [t, z] of along(W, P.x, P.y, a, cast(W, P.x, P.y, a, g.range), g.spread, 99, 0.3)) { push(z, atan2(z.y - P.y, z.x - P.x), g.knock * (1 - (0.5 * t) / g.range) * (mods.includes("heavy") ? 1.4 : 1)); z.stun = max(z.stun, 0.4); hurt(W, z, dmg, by, "push"); touch(W, P, by, gun, z, dmg); } break;
    case "hook": {
      const range = cast(W, P.x, P.y, a, g.range), hits = along(W, P.x, P.y, a, range, 0, g.pierce + (mods.includes("pierce") ? 2 : 0), 0.22);
      hits.forEach(([, z], i) => { hurt(W, z, dmg, by, "bolt", P, gun); touch(W, P, by, gun, z, dmg); if (!z.gone && i < 2) { push(z, a + Math.PI, 2.4); z.stun = max(z.stun, 0.6); } });
      fx(W, "hook", by, r2(P.x + cos(a) * (hits.at(-1)?.[0] ?? range)), r2(P.y + sin(a) * (hits.at(-1)?.[0] ?? range)));
    }
  }
}
function shots(W, dt) {
  for (let i = W.shots.length; i--;) {
    const q = W.shots[i], g = WEAPONS[q.k], P = W.crew[q.by];
    q.t += dt;
    if (q.seek && !q.lob) { let best = 7, at = null; for (const z of W.foes) { if (z.gone || z.under || q.hit.includes(z.id)) continue; const d = far(z, q); if (d < best && abs(turn(atan2(q.vy, q.vx), atan2(z.y - q.y, z.x - q.x))) < 1.2) { best = d; at = z; } } if (at) { const v = hypot(q.vx, q.vy), a = atan2(q.vy, q.vx), b = a + max(-dt * 7, min(dt * 7, turn(a, atan2(at.y - q.y, at.x - q.x)))); q.vx = cos(b) * v; q.vy = sin(b) * v; } }
    let over = q.t >= q.life, n = Math.ceil((hypot(q.vx, q.vy) * dt) / 0.35);
    for (let s = 0; s < n && !over; s++) {
      const nx = q.x + (q.vx * dt) / n, ny = q.y + (q.vy * dt) / n;
      if (codeAt(W, nx, ny) === 1) {
        if (q.lob) { q.vx *= -0.3; q.vy *= -0.3; continue; }
        if (q.left-- > 0) { if (codeAt(W, nx, q.y) === 1) q.vx *= -1; if (codeAt(W, q.x, ny) === 1) q.vy *= -1; if (codeAt(W, nx, q.y) !== 1 && codeAt(W, q.x, ny) !== 1) { q.vx *= -1; q.vy *= -1; } q.hit = []; fx(W, "ping", r2(q.x), r2(q.y)); continue; }
        over = true;
        break;
      }
      q.x = nx; q.y = ny;
      if (q.foe) { const b = W.d.occ[cell(W, q.x, q.y)]; if (b && BUILDS[b.k].solid && !BUILDS[b.k].low) { hitBuild(W, b, q.dmg * 2.5); over = true; } for (const C of W.crew) if (!over && !C.dead && near(C, q, 0.42)) { hurtCrew(W, C, q.dmg, q, 1.5); over = true; } continue; }
      if (q.lob) continue;
      for (const z of W.foes) {
        if (z.gone || z.under || z.still || q.hit.includes(z.id) || !near(z, q, z.r + 0.2)) continue;
        q.hit.push(z.id);
        if (g?.boom) { over = true; break; }
        hurt(W, z, q.dmg, q.by, "bolt", P ?? q, q.k);
        if (P) touch(W, P, q.by, q.k, z, q.dmg);
        push(z, atan2(q.vy, q.vx), 0.4);
        if (g?.burn) burn(z, 14 * (P?.s.fire ?? 1), g.burn, q.by);
        if (--q.pierce <= 0) { over = true; break; }
      }
    }
    if (!over) continue;
    W.shots.splice(i, 1);
    if (q.k === "spit") zone(W, "acid", q.x, q.y, 1.1, 4.5, { foe: true, dps: 9 });
    if (!g || q.foe) continue;
    if (g.boom) explode(W, q.x, q.y, g.boom, q.dmg, q.by);
    if (g.last) explode(W, q.x, q.y, g.last, q.dmg * 0.6, q.by);
    for (let n = 0; n < (g.cluster ?? 0); n++) { const a = (n * TAU) / g.cluster + rnd() * 0.5, d = 1.6 + rnd() * 1.5; W.later.push({ at: W.t + 0.22 + n * 0.07, k: "boom", x: q.x + cos(a) * d, y: q.y + sin(a) * d, r: 1.7, dmg: q.dmg * 0.45, by: q.by }); }
    if (g.zone === "hole") zone(W, "hole", q.x, q.y, g.zoneR, g.zoneT, { by: q.by, dmg: q.dmg });
    else if (g.zone) zone(W, g.zone, q.x, q.y, g.zoneR * (q.dmg < g.dmg * 0.7 ? 0.75 : 1), g.zoneT, { by: q.by, dps: q.dmg });
    if (g.zone === "fire" || g.zone === "flare") fx(W, "flames", r2(q.x), r2(q.y));
    if (g.back && rnd() < 0.8) drop(W, "bolt", q.x, q.y);
  }
}

// --- The crew ----------------------------------------------------------------------------------------------------------------------------------------
export function heal(W, P, n) { if (P.hp <= 0 || rule(W, "unwell")) return; const was = P.hp; P.hp = min(P.max, P.hp + n); if (relic(P, "totem")) for (const Q of W.crew) if (Q !== P && standing(Q)) Q.hp = min(Q.max, Q.hp + (P.hp - was) * 0.6); }
function hurtCrew(W, P, n, from, shove = 0) {
  if (P.dead || P.down || P.roll > 0 || W.over || W.phase === "choose" || W.phase === "stop") return;
  n *= P.s.take * (has(W, P, "roar") ? 0.5 : 1);
  if (P.bubble > 0) { const less = min(P.bubble, n); P.bubble -= less; n -= less; if (P.bubble <= 0) fx(W, "pop", P.x, P.y); }
  if (from && shove) { const a = atan2(P.y - from.y, P.x - from.x); fx(W, "push", W.crew.indexOf(P), r2(cos(a) * shove), r2(sin(a) * shove)); if (!P.remote) { P.px = cos(a) * shove; P.py = sin(a) * shove; } }
  if (n <= 0) return;
  P.hp -= n;
  P.hurtAt = W.t;
  fx(W, "ouch", W.crew.indexOf(P), round(n));
  if (P.hp > 0) return;
  if (perk(P, "wind") && P.windAt !== W.hour) { P.windAt = W.hour; P.hp = P.max * 0.35; P.bubble = 40; say(W, "wind", W.crew.indexOf(P)); return; }
  P.hp = 0;
  P.down = 25;
  P.up = 0;
  P.rage = 0;
  P.ready = false;
  if (P.carry) { P.carry = false; drop(W, "battery", P.x, P.y).to = 1e9; }
  for (const z of W.foes) if (z.holds >= 0 && W.crew[z.holds] === P) letGo(W, z);
  say(W, "down", W.crew.indexOf(P));
  for (const Q of W.crew) if (relic(Q, "clock")) { W.slow = W.t + 4; }
}
function getUp(W, P, share, who = -1) { Object.assign(P, { down: 0, dead: false, up: 0, rage: 0, hp: max(1, P.max * share), bubble: max(P.bubble, 25) }); fx(W, "up", W.crew.indexOf(P), who); }
// A weapon for someone. If there is no room it waits in the rack, where everyone can get it.
export function give(W, P, g, quiet = false) {
  if (P.kit.includes(g) || g === "pistol") { P.ammo[g] = mostAmmo(P, g); return true; }
  P.ammo[g] ??= mostAmmo(P, g);
  if (P.kit.length >= P.slots) return false;
  P.kit.push(g);
  if (!quiet && P.bot) P.gun = g; // nobody else's hands are touched: Sam found that annoying
  return true;
}
function unlock(W) {
  const g = W.order.find((k) => !W.arsenal.includes(k));
  if (!g) return false;
  W.arsenal.push(g);
  W.unlocked++;
  W.crew.forEach((P) => give(W, P, g));
  fx(W, "unlock", g);
  return true;
}
function overflow(W) { // the streak is full
  W.streak = 0;
  const more = W.mode !== "road" && unlock(W);
  W.need = W.mode === "road" ? 90 : min(330, 26 + 14 * W.unlocked);
  if (!more) { for (const P of W.crew) { P.good.rage = W.t + 8; if (P.gun !== "pistol") P.ammo[P.gun] = min(mostAmmo(P, P.gun), (P.ammo[P.gun] ?? 0) + mostAmmo(P, P.gun) * 0.3); } say(W, "overdrive"); }
}
function crewStep(W, P, p, dt) {
  if (P.dead) return;
  if (!P.remote) walk(W, P, dt); else if (P.roll > 0) P.roll -= dt;
  P.squeeze = 0;
  P.radio = false;
  if (P.held) { const z = W.d.foes.get(P.held); if (!z || z.gone) P.held = 0; else if (!near(z, P, 1)) { const a = atan2(z.y - P.y, z.x - P.x); slide(W, P, cos(a) * 2.3 * dt, sin(a) * 2.3 * dt, 0.27, "crew"); } }
  if (codeAt(W, P.x, P.y) === 5 && W.train?.on && abs(P.y - W.train.y) < 1.1 && P.x > W.train.x - 15 && P.x < W.train.x + 0.5 && !(P.roll > 0) && W.train.hit !== p) { W.train.hit = p; hurtCrew(W, P, 65, { x: P.x, y: W.train.y }, 9); }
  if (P.down) {
    // A friend close by brings them round. With nobody standing, time runs out quicker.
    const helpers = W.crew.filter((Q) => Q !== P && standing(Q) && !Q.held && near(P, Q, 1.5)), alone = !W.crew.some(standing);
    if (helpers.length) { P.up += (dt / 3.2) * max(...helpers.map((Q) => Q.s.revive)) * (1 + 0.4 * (helpers.length - 1)); if (P.up >= 1) { const H = helpers[0]; H.saves++; getUp(W, P, H.role === "medic" || perk(H, "angel") ? 0.8 : 0.45, W.crew.indexOf(H)); return; } } else { P.up = max(0, P.up - dt * 0.3); P.down -= dt * (alone ? 2.4 : 1); }
    if (P.down <= 0) { P.down = 0; P.dead = true; P.held = 0; say(W, "dead", p); fx(W, "died", p, r2(P.x), r2(P.y)); return; }
    return fire(W, P, p, dt);
  }
  if (W.t - P.hurtAt > 5 && P.hp < P.max && (W.phase === "break" || P.s.regen)) heal(W, P, dt * (W.phase === "break" ? 7 : 0));
  if (P.s.regen) heal(W, P, P.s.regen * dt);
  if (rule(W, "leash") && W.crew.length > 1 && W.phase === "wave") { const close = W.crew.some((Q) => Q !== P && standing(Q) && near(P, Q, 6.5)); if (!close && W.crew.filter(standing).length > 1) { P.hp = max(1, P.hp - 4 * dt); P.lost = true; } else P.lost = false; } else P.lost = false;
  fire(W, P, p, dt);
  // Blades, a drone, a bell, a lantern and boots
  const blades = perk(P, "blades");
  if (blades) { P.spin = ((P.spin ?? 0) + dt * 3.4) % TAU; for (let i = 0; i < blades; i++) { const a = P.spin + (i * TAU) / blades, at = { x: P.x + cos(a) * 1.5, y: P.y + sin(a) * 1.5 }; for (const z of W.foes) if (!z.gone && !z.under && near(z, at, z.r + 0.3) && !(z.cut > W.t)) { z.cut = W.t + 0.35; hurt(W, z, 20 * P.s.melee * P.s.dmg, p, "melee"); } } }
  if (relic(P, "drone") && (P.droneAt ?? 0) < W.t) { const z = nearest(W, P, 7, (o) => sees(W, P, o)); P.droneAt = W.t + 0.28; if (z) { fx(W, "shot", -2 - p, "pistol", r2(P.x), r2(P.y - 0.8), r2(z.x), r2(z.y)); hurt(W, z, 9 * P.s.dmg, p, "bullet", P); } }
  if (relic(P, "bell") && W.phase === "wave" && (P.bellAt ?? 0) < W.t) { if (W.foes.filter((z) => near(z, P, 3)).length > 3) { P.bellAt = W.t + 14; fx(W, "ring", r2(P.x), r2(P.y), 5); for (const z of W.foes) if (near(z, P, 5)) { push(z, atan2(z.y - P.y, z.x - P.x), 3.5); z.stun = max(z.stun, 0.8); } } }
  if (relic(P, "lantern") && (P.lampAt ?? 0) < W.t) { P.lampAt = W.t + 0.5; for (const z of W.foes) if (near(z, P, 3.2)) { hurt(W, z, 7, p, "fire"); } }
  if (relic(P, "boots")) { P.static = (P.static ?? 0) + hypot(P.vx, P.vy) * dt; if (P.static > 14) { const z = nearest(W, P, 4.5); if (z) { P.static = 0; arc(W, P.x, P.y, z, 4, 30 * P.s.volt, p); } } }
  if (P.in.use && W.phase !== "choose") use(W, P, p, dt);
}
export function nearest(W, from, range, ok = () => true) { let best = range, at = null; for (const z of W.foes) { if (z.gone || z.under || z.still || (z.hid && !z.lit)) continue; const d = far(z, from) - z.r; if (d < best && ok(z)) { best = d; at = z; } } return at; }
function use(W, P, p, dt) { // held down: mending things, and the machines on the walls
  const [cx, cy] = W.map.core, core = { x: cx, y: cy };
  if (W.gen.hp < W.gen.max && near(P, core, 2.5) && !rule(W, "nopower")) { if (W.gen.hp <= 0) { W.gen.fix += dt / 3.5; if (W.gen.fix >= 1) { W.gen.fix = 0; W.gen.hp = W.gen.max * 0.5; say(W, "power"); } } else W.gen.hp = min(W.gen.max, W.gen.hp + 70 * dt); P.mending = W.t; return; }
  const hatches = W.builds.filter((b) => b.k === "hatch"), down = hatches.findIndex((b) => near(b, P, 0.75));
  if (down >= 0 && hatches.length > 1) { if ((P.hatchAt ?? 0) > W.t || P.held) return; const b = hatches[(down + 1) % hatches.length]; P.hatchAt = W.t + 1.1; fx(W, "hatch", p, r2(P.x), r2(P.y), b.x, b.y); Object.assign(P, { x: b.x, y: b.y, vx: 0, vy: 0, jump: (P.jump ?? 0) + 1 }); return; }
  let best = 1.9, at = null;
  for (const b of W.builds) if (b.hp < b.max && !BUILDS[b.k].floor) { const d = far(b, P); if (d < best) { best = d; at = b; } }
  if (at && P.scrap > 0) { at.hp = min(at.max, at.hp + 75 * dt * P.s.wall); at.new = true; P.owes = (P.owes ?? 0) + dt * 3; if (P.owes >= 1) { P.scrap -= 1; P.owes -= 1; } P.mending = W.t; return; }
  for (const s of W.d.spots) if (near(s, P, 1.7) && W.used[s.i] !== W.hour && s.k === "vend" && P.scrap >= 15) { P.scrap -= 15; W.used[s.i] = W.hour; drop(W, rnd() < 0.3 ? "ammo" : DROP_KINDS[floor(rnd() * DROP_KINDS.length)], P.x, P.y); fx(W, "vend", r2(s.x), r2(s.y)); return; }
  for (const s of W.d.spots) if (s.k === "ride" && near(s, P, 2.9) && W.used[s.i] !== W.hour && W.phase === "wave" && P.scrap >= 10) { P.scrap -= 10; W.used[s.i] = W.hour; zone(W, "ride", s.x, s.y, 3.7, 10, { by: p }); fx(W, "ride", s.x, s.y); return; }
}
function items(W, dt) {
  const gone = (it) => { const i = W.items.indexOf(it); if (i >= 0) W.items.splice(i, 1); return i >= 0; };
  for (const it of [...W.items]) {
    if (it.to < W.t) { gone(it); continue; }
    if (it.k === "crate") { // takes a moment to open
      const P = W.crew.find((Q) => standing(Q) && near(Q, it, 1.5));
      it.open = P ? (it.open ?? 0) + dt / 2.5 : max(0, (it.open ?? 0) - dt);
      if (it.open >= 1) { gone(it); fx(W, "opened", it.x, it.y); if (it.guest === "dog") { W.pet = { x: it.x, y: it.y, a: 0, cool: 0 }; say(W, "dog"); } else if (it.guest) guest(W, it); else { if (W.mode === "road" || !unlock(W)) W.crew.forEach((_, p) => offer(W, p)); for (let n = 0; n < 2; n++) drop(W, DROP_KINDS[floor(rnd() * DROP_KINDS.length)], it.x, it.y); drop(W, "ammo", it.x, it.y); for (let n = 0; n < 3; n++) drop(W, "scrap", it.x, it.y, 10); } }
      continue;
    }
    for (let p = 0; p < W.crew.length; p++) {
      const P = W.crew[p];
      if (!standing(P) || !near(P, it, it.k === "scrap" ? P.s.reach : 1) || (it.k === "battery" && P.carry)) continue;
      if (gone(it)) pick(W, P, p, it); // another may have swept it up
      break;
    }
  }
}
function pick(W, P, p, it) {
  fx(W, "pick", p, it.k, it.x, it.y, it.id);
  if (it.k === "scrap") { const double = (rule(W, "bounty") ? 2 : 1) * (W.event?.k === "redmoon" ? 2 : 1) * (W.twist.some((k) => !TWISTS[k].good) ? 1.3 : 1); for (const Q of W.crew) Q.scrap = Math.round((Q.scrap + it.n * Q.s.scrap * double) * 10) / 10; } // everyone gets the same
  else if (it.k === "ammo") { const less = rule(W, "scarce") ? 0.5 : 1; for (const Q of W.crew) for (const g of Q.kit) if (WEAPONS[g].ammo) Q.ammo[g] = min(mostAmmo(Q, g), (Q.ammo[g] ?? 0) + Math.ceil(mostAmmo(Q, g) * 0.3 * less)); } else if (it.k === "bolt") P.ammo.crossbow = min(mostAmmo(P, "crossbow"), (P.ammo.crossbow ?? 0) + 1);
  else if (it.k === "battery") P.carry = true;
  else if (it.k === "medkit") { for (const Q of W.crew) if (standing(Q) && (Q === P || near(Q, P, 5))) heal(W, Q, Q.max * 0.45); } else if (it.k === "bubble") P.bubble = max(P.bubble, 70);
  else if (it.k === "stopwatch") { for (const z of W.foes) if (!FOES[z.k].boss) z.frozen = max(z.frozen, 4.5); fx(W, "freeze"); } else if (it.k === "flash") { fx(W, "flash", it.x, it.y); for (const z of [...W.foes]) if (near(z, P, 11)) hurt(W, z, 130, p, "boom"); } else if (it.k === "vacuum") { for (const o of [...W.items]) if (o.k === "scrap") { W.items.splice(W.items.indexOf(o), 1); pick(W, P, p, o); } } else P.good[it.k] = W.t + DROPS[it.k];
}
function guest(W, at) { const [x, y] = openSpot(W, W.map.core[0] + 2.5, W.map.core[1] + (rnd() < 0.5 ? -2 : 2)), b = place(W, "turret", x, y, -1, { life: 90, guest: true }); b.hp = b.max = 9999; say(W, "guest"); W.crew.forEach((_, p) => offer(W, p)); }

// The dog stays with whoever is closest, bites what comes near and fetches scrap. Nothing can hurt it.
function pet(W, D, dt) {
  const P = W.crew.filter(standing).sort((a, b) => far(a, D) - far(b, D))[0];
  if (!P) return;
  D.cool -= dt;
  if (far(D, P) > 11) { [D.x, D.y] = openSpot(W, P.x, P.y); return; }
  let at = W.phase === "wave" ? nearest(W, P, 5.5, (z) => !FOES[z.k].fly && near(z, D, 8)) : null, close = 0.75;
  if (!at) { let best = 7; for (const i of W.items) if (i.k === "scrap" && near(i, P, 8)) { const d = far(i, D); if (d < best) { best = d; at = i; close = 0.45; } } }
  const goal = at ?? { x: P.x - cos(P.a) * 1.3, y: P.y - sin(P.a) * 1.3 }, d = far(D, goal);
  if (at && d < close + (at.r ?? 0)) { if (at.hp !== undefined) { if (D.cool <= 0) { D.cool = 0.55; D.bite = W.t; hurt(W, at, 26 * (1 + 0.14 * W.hour), W.crew.indexOf(P), "melee"); if (!FOES[at.k].boss) at.stun = max(at.stun, 0.25); fx(W, "bite", r2(D.x), r2(D.y)); } } else { W.items.splice(W.items.indexOf(at), 1); pick(W, P, W.crew.indexOf(P), at); } return; }
  if (d < 0.5) return;
  const a = atan2(goal.y - D.y, goal.x - D.x), v = d > 4 ? 6.4 : 4.6, x = D.x, y = D.y;
  D.a = a;
  slide(W, D, cos(a) * v * dt, sin(a) * v * dt, 0.2, "crew");
  D.held = hypot(D.x - x, D.y - y) < v * dt * 0.3 ? (D.held ?? 0) + dt : 0;
  if (D.held > 1.2) { D.held = 0; [D.x, D.y] = openSpot(W, P.x, P.y); } // round the corner it can't see
}
// What a role can do now and then
function skill(W, P, p) {
  if (P.skillAt > W.t || !standing(P) || (W.phase !== "wave" && W.phase !== "break")) return false;
  P.skillAt = W.t + ROLES[P.role].cool * P.s.skill;
  fx(W, "skill", p, P.role, r2(P.x), r2(P.y));
  const strong = 1 + 0.06 * W.hour;
  if (P.role === "engineer") { const [x, y] = openSpot(W, P.x + cos(P.a) * 1.3, P.y + sin(P.a) * 1.3); place(W, "turret", x, y, p, { life: 20 }); }
  if (P.role === "medic") zone(W, "heal", P.x, P.y, 3.2, 9, { by: p });
  if (P.role === "gunner") P.good.storm = W.t + 6.5;
  if (P.role === "scout") P.good.ghost = W.t + 5.5;
  if (P.role === "sapper") for (let i = 0; i < 7; i++) { const a = P.a + (i - 3) * 0.3, d = 2.5 + (i % 3) * 1.6; W.later.push({ at: W.t + 0.35 + i * 0.09, k: "boom", x: P.x + cos(a) * d, y: P.y + sin(a) * d, r: 2, dmg: 75 * strong, by: p }); }
  if (P.role === "spark") { fx(W, "ring", r2(P.x), r2(P.y), 5.5); for (const z of W.foes) if (near(z, P, 5.5) && !z.under) { z.stun = max(z.stun, FOES[z.k].boss ? 0.5 : 2); hurt(W, z, 42 * strong * P.s.volt, p, "volt"); } for (const b of W.builds) if (BUILDS[b.k].power) { b.hp = b.max; b.off = 0; b.boost = W.t + 8; } if (W.gen.hp <= 0) { W.gen.hp = W.gen.max * 0.5; W.gen.fix = 0; } }
  if (P.role === "hunter") for (const z of W.foes) if (near(z, P, 12)) { z.mark = W.t + 8; z.still = false; }
  if (P.role === "bouncer") { P.good.roar = W.t + 6.5; for (const z of W.foes) if (near(z, P, 7)) { z.tg = p; z.tgT = W.t + 6; z.rage = true; } }
  return true;
}

// --- Building ------------------------------------------------------------------------------------------------------------------------------------------------
export function canBuild(W, p, k, x, y) { // null, or why not
  const P = W.crew[p], b = typeof k === "string" && Object.hasOwn(BUILDS, k) && BUILDS[k];
  if (!b || !Number.isInteger(x) || !Number.isInteger(y) || !["break", "wave"].includes(W.phase)) return "no";
  if (!standing(P) || rule(W, "nobuild")) return "no";
  if (hypot(P.x - x - 0.5, P.y - y - 0.5) > 6.5) return "far";
  const c = codeAt(W, x, y), at = { x: x + 0.5, y: y + 0.5 };
  if ((c !== 0 && !(c === 4 && !b.power)) || W.d.occ[y * W.d.w + x]) return "taken";
  if (W.d.code[y * W.d.w + x + 1] === 6 || W.d.code[y * W.d.w + x - 1] === 6 || codeAt(W, x, y + 1) === 6 || codeAt(W, x, y - 1) === 6) return "taken"; // not in a gate
  if (b.solid && (W.crew.some((Q) => !Q.dead && near(Q, at, 0.7) && !b.door) || W.foes.some((z) => !z.gone && !z.under && near(z, at, 0.5 + z.r)))) return "taken";
  if (P.scrap < costOf(P, k)) return "poor";
  if (b.power && (rule(W, "nopower") || powerUsed(W) + b.power > powerMade(W))) return "power";
  if (W.builds.length >= MOST_BUILT) return "full";
  return null;
}
function place(W, k, x, y, by, more = {}) {
  const hp = round(BUILDS[k].hp * (W.crew[by]?.s.wall ?? 1) * (1 + 0.05 * W.hour)), b = { id: W.id++, k, x: floor(x) + 0.5, y: floor(y) + 0.5, c: cell(W, x, y), by, hp, max: hp, a: 0, cool: 0, off: 0, new: true, ...more, ...(more.life && { life: W.t + more.life }) };
  W.builds.push(b);
  W.d.occ[b.c] = b;
  W.d.fieldAt = -9;
  return b;
}
function unbuild(W, b) { const i = W.builds.indexOf(b); if (i < 0) return; W.builds.splice(i, 1); if (W.d.occ[b.c] === b) W.d.occ[b.c] = null; W.d.fieldAt = -9; fx(W, "broke", b.id, b.k, b.x, b.y); }
function hitBuild(W, b, n) { if (b.k === "barrel") return spark(W, b, b.by); if (b.hp <= 0) return; b.hp -= n; b.new = true; b.hitAt = W.t; if (b.hp <= 0) unbuild(W, b); }
export const working = (W, b) => !(b.off > W.t) && (!!b.life || !BUILDS[b.k].power || (W.gen.hp > 0 && W.event?.k !== "blackout" && !rule(W, "nopower")));
function builds(W, dt) {
  const fast = (rule(W, "rust") ? 0.5 : 1) * (W.event?.k === "surge" ? 2 : 1);
  for (let i = W.builds.length; i--;) {
    const b = W.builds[i], k = BUILDS[b.k];
    if (!b) continue;
    if (b.life && b.life < W.t) { unbuild(W, b); continue; }
    if (b.burn > 0) { b.burn -= dt; hitBuild(W, b, 9 * dt); continue; }
    if (!k.rate || (b.cool -= dt * fast * (b.boost > W.t ? 1.8 : 1)) > 0 || !working(W, b)) continue;
    const P = W.crew[b.by], str = (P?.s.tower ?? 1) * (1 + 0.07 * W.hour), range = k.range * (W.event?.k === "fog" ? 0.65 : 1), by = b.by;
    b.cool = 1 / k.rate;
    if (b.k === "turret") { const z = nearest(W, b, range, (o) => sees(W, b, o)); if (z) { b.a = r2(atan2(z.y - b.y, z.x - b.x)); fx(W, "shot", -1, "turret", b.x, b.y, r2(z.x), r2(z.y), b.id); hurt(W, z, k.dmg * str, by, "bullet", b); } else b.cool = 0.25; }
    if (b.k === "flamet") { const z = nearest(W, b, range, (o) => sees(W, b, o)); if (z) { b.a = r2(atan2(z.y - b.y, z.x - b.x)); b.hot = W.t + 0.2; fx(W, "flame", b.id, b.a); for (const [, o] of along(W, b.x, b.y, b.a, range, 0.3, 99, 0.1)) { hurt(W, o, ((k.dmg * str) / k.rate) * (P?.s.fire ?? 1), by, "fire"); burn(o, 10, 2, by); } } else b.cool = 0.25; }
    if (b.k === "coil") { const z = nearest(W, b, range, (o) => sees(W, b, o)); if (z) arc(W, b.x, b.y - 0.5, z, 3 + (P?.s.jumps ?? 0), k.dmg * str * (P?.s.volt ?? 1), by); else b.cool = 0.3; }
    if (b.k === "frost") for (const z of W.foes) if (near(z, b, range) && !z.under) chill(W, z, 0.09 * (P?.s.cold ?? 1));
    if (b.k === "fan") { const a = outward(W, b); for (const z of W.foes) if (!z.under && near(z, b, range + z.r) && abs(turn(a, atan2(z.y - b.y, z.x - b.x))) < 0.75) push(z, a, 0.15); }
    if (b.k === "magnet") { const list = W.items.filter((i) => i.k === "scrap" && near(i, b, range)).slice(0, 5), p = W.crew[b.by] ? b.by : 0; for (const i of list) { W.items.splice(W.items.indexOf(i), 1); pick(W, W.crew[p], p, i); } }
    if (b.k === "mortar") { // where the most of them are
      let most = 2, at = null;
      for (let i = 0; i < 16 && W.foes.length; i++) { const z = W.foes[floor(rnd() * W.foes.length)], d = far(z, b); if (z.gone || z.under || z.still || (z.hid && !z.lit) || d > range || d < k.near || W.crew.some((C) => near(C, z, 2.2) && !C.dead)) continue; let n = FOES[z.k].special ? 2 : FOES[z.k].boss ? 5 : 1; for (const o of W.foes) if (near(o, z, 2)) n++; if (n > most) { most = n; at = z; } }
      if (at) { const t = 0.9, x = at.x + cos(at.a) * at.speed * 0.5, y = at.y + sin(at.a) * at.speed * 0.5; fx(W, "lob", b.x, b.y, r2(x), r2(y)); W.later.push({ at: W.t + t, k: "boom", x, y, r: 2.2, dmg: k.dmg * str, by }); } else b.cool = 0.4;
    }
    if (b.k === "medic") for (const Q of W.crew) if (standing(Q) && near(Q, b, range)) heal(W, Q, 3.2);
  }
}

const outward = (W, b) => atan2(b.y - W.map.core[1], b.x - W.map.core[0]); // where fans and springs send them
// --- Enemies ---------------------------------------------------------------------------------------------------------------------------------------------------
export const scaleOf = (W) => { const n = W.crew.reduce((a, P) => a + (P.bot ? 0.75 : 1), 0), L = LEVELS[W.opt.level], deep = W.mode === "road" ? W.opt.deep : 0; const h = W.hour - 1, on = W.mode === "endless" ? max(0, h - 7) : 0; /* past midnight and no sunrise: steeper every hour */ return { hp: L.hp * (1 + L.late * h) * (1 + 0.16 * on) * (1 + 0.19 * h + 0.028 * h * h) * (0.78 + 0.22 * n) * (1 + 0.07 * deep), dmg: L.dmg * (1 + 0.07 * h) * (1 + 0.1 * on) * (1 + 0.05 * deep), speed: 1 + min(0.3, 0.025 * h), many: L.many * (0.44 + 0.4 * n) * (1 + 0.05 * deep) }; };
export function spawn(W, k, x, y, more = {}) {
  if ([1, 2, 3].includes(codeAt(W, x, y)) && k !== "mole" && !FOES[k].fly) [x, y] = openSpot(W, x, y);
  const f = FOES[k], s = scaleOf(W), t = TRAITS[more.tr] ?? {}, giants = rule(W, "giants") && !f.boss, tiny = rule(W, "tiny") && !f.boss;
  const hp = f.hp * s.hp * (t.hp ?? 1) * (rule(W, "tough") ? 1.4 : 1) * (rule(W, "crowd") ? 0.75 : 1) * (giants ? 2.6 : tiny ? 0.5 : 1) * (f.boss ? 0.75 + 0.25 * W.crew.length : 1);
  const z = { id: W.id++, k, x, y, a: 0, vx: 0, vy: 0, hp, max: hp, speed: f.speed * s.speed * (t.speed ?? 1) * (0.9 + rnd() * 0.2) * (rule(W, "haste") ? 1.25 : 1) * (tiny ? 1.25 : 1) * (giants ? 0.9 : 1), r: f.r * (t.size ?? 1) * (giants ? 1.4 : tiny ? 0.8 : 1), dmg: f.dmg * s.dmg * (giants ? 1.5 : tiny ? 0.6 : 1), cool: 0.5, think: rnd() * 0.3, tg: -1, tgT: 0, burn: 0, chill: 0, frozen: 0, wet: 0, acid: 0, pin: 0, stun: 0, mark: 0, holds: -1, off: rnd() * TAU, tr: null, size: (t.size ?? 1) * (giants ? 1.45 : tiny ? 0.75 : 1), by: -1, ...more };
  if (k === "digger") z.under = true;
  if (k === "mimic") z.still = true;
  if (k === "lurker") z.hid = true;
  if (k === "mole") { z.under = true; z.mode = 4; }
  W.foes.push(z);
  W.d.foes.set(z.id, z);
  if (!W.seen[k] && f.cost && !W.met.includes(k)) { W.met.push(k); W.seen[k] = W.hour; fx(W, "new", k); }
  return z;
}
const target = (W, z) => { // who it is after
  if (z.tgT > W.t && W.crew[z.tg] && !W.crew[z.tg].dead) return W.crew[z.tg];
  let best = Infinity, at = null;
  z.tg = -1;
  W.crew.forEach((P, p) => { if (P.dead || has(W, P, "ghost")) return; const d = far(z, P) * (P.down ? 2 : 1) * (has(W, P, "roar") ? 0.3 : 1); if (d < best) { best = d; at = P; z.tg = p; } });
  z.tgT = W.t + 0.4 + rnd() * 0.3;
  return at;
};
// Walks towards someone: straight when the way is clear, and by the paths otherwise. Breaks what is in the way.
function chase(W, z, T, dt, speed, { straight = false, smash = true } = {}) {
  const d = W.d, d2 = T ? far(z, T) : 99;
  let gx = T?.x, gy = T?.y;
  if (!straight && (!T || d2 > 1.2) && !(z.clear > W.t)) {
    if (T && d2 < 7 && (z.look ?? 0) < W.t) { z.look = W.t + 0.35; if (clearWay(W, z, T)) z.clear = W.t + 0.4; }
    if (!(z.clear > W.t)) {
      const field = FOES[z.k].low || z.k === "leaper" ? d.low : d.field, c = cell(W, z.x, z.y), x = floor(z.x), y = floor(z.y);
      if (z.at !== c || (z.step ?? 0) < d.fieldAt) {
        z.at = c; z.step = W.t;
        let best = field[c] - 0.5, bx = x, by = y;
        for (let k = 0; k < 8; k++) { const nx = x + DX[k], ny = y + DY[k]; if (nx < 0 || ny < 0 || nx >= d.w || ny >= d.h) continue; if (k > 3 && (stops(W, nx + 0.5, y + 0.5, z) || stops(W, x + 0.5, ny + 0.5, z))) continue; const v = field[ny * d.w + nx] + (k > 3 ? 0.4 : 0); if (v < best) { best = v; bx = nx; by = ny; } }
        const aside = min(0.16, 0.47 - girth(z)); // not all in one line, but clear of the walls beside it
        z.gx = bx + 0.5 + cos(z.off) * aside; z.gy = by + 0.5 + sin(z.off) * aside;
      }
      gx = z.gx; gy = z.gy;
    }
  }
  if (gx === undefined) return null;
  const a = atan2(gy - z.y, gx - z.x), wide = girth(z);
  z.a += max(-dt * (z.k === "riot" ? 2 : 9), min(dt * (z.k === "riot" ? 2 : 9), turn(z.a, a)));
  const hit = slide(W, z, cos(a) * speed * dt, sin(a) * speed * dt, wide, z);
  z.moved = true;
  if (smash && hit && hit.k) strike(W, z, hit);
  return hit;
}
function clearWay(W, z, T) { const a = atan2(T.y - z.y, T.x - z.x), d = far(z, T), g = girth(z); for (let t = 0.5; t < d - 0.4; t += 0.5) { const x = z.x + cos(a) * t, y = z.y + sin(a) * t; if (stops(W, x, y, z) || stops(W, x + sin(a) * g, y - cos(a) * g, z) || stops(W, x - sin(a) * g, y + cos(a) * g, z)) return false; } return true; }
// Keeps away from someone, by the free tile that is furthest from them. With nowhere left to go it turns and fights.
function retreat(W, z, T, dt, v) {
  if (z.brave > W.t) { bite(W, z, T); return void chase(W, z, T, dt, v); }
  if ((z.backAt ?? 0) < W.t) {
    z.backAt = W.t + 0.35;
    let best = far(z, T) + 0.25, at = null;
    const x = floor(z.x), y = floor(z.y);
    for (let k = 0; k < 8; k++) { const nx = x + DX[k] + 0.5, ny = y + DY[k] + 0.5; if (stops(W, nx, ny, z) || codeAt(W, nx, ny) === 6 || (k > 3 && (stops(W, nx, y + 0.5, z) || stops(W, x + 0.5, ny, z)))) continue; const d = hypot(nx - T.x, ny - T.y); if (d > best) { best = d; at = [nx, ny]; } }
    z.back2 = at;
    if (!at) { z.brave = W.t + 2.5; return; }
  }
  if (z.back2) chase(W, z, { x: z.back2[0], y: z.back2[1] }, dt, v, { straight: true, smash: false });
}
// Stays where it is, but never stands still: it goes round whoever it watches.
function circle(W, z, T, dt, v) { z.side ??= z.id % 2 ? 1 : -1; const a = atan2(z.y - T.y, z.x - T.x) + z.side * 0.35, d = far(z, T), hit = chase(W, z, { x: T.x + cos(a) * d, y: T.y + sin(a) * d }, dt, v, { straight: true, smash: false }); if (hit) z.side *= -1; z.a = atan2(T.y - z.y, T.x - z.x); }
function strike(W, z, b) { // hits something that was built
  if (z.cool > 0) return;
  z.cool = 0.85;
  z.hitAt = W.t;
  hitBuild(W, b, z.dmg * 1.5 * (FOES[z.k].smash ?? 1));
  if (z.k === "burning" && BUILDS[b.k]?.wood) b.burn = 6;
  const P = W.crew[b.by];
  if (W.crew.some((Q) => relic(Q, "iron"))) chill(W, z, 0.25);
  if (P?.s.thorns) hurt(W, z, P.s.thorns * 0.5, b.by, "melee");
}
function bite(W, z, T) {
  if (z.cool > 0 || !T || T.dead || T.down || far(z, T) > z.r + 0.55) return false;
  z.cool = 0.9;
  z.hitAt = W.t;
  hurtCrew(W, T, z.dmg, z, z.k === "brute" || FOES[z.k].boss ? 8 : 0);
  if (T.s.thorns) hurt(W, z, T.s.thorns, W.crew.indexOf(T), "melee");
  if (z.tr === "charged") { fx(W, "zap", r2(z.x), r2(z.y), r2(T.x), r2(T.y)); hurtCrew(W, T, 6, z); }
  if (z.tr === "frosty") T.good.cold = W.t + 1.5;
  return true;
}
const throwAt = (W, z, T, k, v, dmg, off = 0) => { const a = atan2(T.y - z.y, T.x - z.x) + off; W.shots.push({ id: W.id++, k, x: z.x + cos(a) * z.r, y: z.y + sin(a) * z.r, vx: cos(a) * v, vy: sin(a) * v, by: -1, foe: true, t: 0, life: k === "spit" ? min(1.4, far(z, T) / v) : 1.6, dmg, pierce: 1, left: 0, hit: [] }); };

const MIND = {
  walker(W, z, T, dt, v) { bite(W, z, T); chase(W, z, T, dt, v); },
  spitter(W, z, T, dt, v) {
    if (T && far(z, T) < 6.5 && !T.down && sees(W, z, T)) { z.a = atan2(T.y - z.y, T.x - z.x); if (z.cool <= 0) { z.cool = 2.5; z.hitAt = W.t; throwAt(W, z, T, "spit", 7.5, z.dmg); } if (far(z, T) < 3) retreat(W, z, T, dt, v * 0.8); else if (z.cool > 0.4 && z.cool < 2) circle(W, z, T, dt, v * 0.5); return; }
    MIND.walker(W, z, T, dt, v);
  },
  leaper(W, z, T, dt, v) {
    if (z.air > 0) { z.air -= dt; slide(W, z, z.jx * dt, z.jy * dt, 0.25, z); if (z.air <= 0) { z.cool = 0.1; if (T) bite(W, z, T); } return; }
    if (T && !T.down && (z.jump ?? 0) < W.t && far(z, T) < 6 && far(z, T) > 2 && sees(W, z, T)) { z.jump = W.t + 4; z.air = 0.5; z.jx = (T.x - z.x) / 0.5; z.jy = (T.y - z.y) / 0.5; z.a = atan2(z.jy, z.jx); fx(W, "leap", r2(z.x), r2(z.y)); return; }
    MIND.walker(W, z, T, dt, v);
  },
  digger(W, z, T, dt, v) {
    if (z.under) { if (!T) return; const d = far(z, T); chase(W, z, T, dt, v * 1.25, { straight: true, smash: false }); if (d < 1.1 && openFloor(W, z.x, z.y)) { z.under = false; z.dig = W.t + 7; z.cool = 0.35; fx(W, "dig", r2(z.x), r2(z.y)); } return; }
    if (z.dig < W.t && T && far(z, T) > 3) { z.under = true; fx(W, "dig", r2(z.x), r2(z.y)); }
    MIND.walker(W, z, T, dt, v * 0.8);
  },
  thief(W, z, T, dt, v) {
    if (z.stolen !== undefined) { const g = W.map.gates[z.way ??= W.map.gates.map((g, i) => [far(z, { x: g[0], y: g[1] }), i]).sort((a, b) => a[0] - b[0])[0][1]], end = { x: g[0] + 0.5, y: g[1] + 0.5 }; follow(W, z, routeFor(W, z, end, 1e9), dt, v * 1.05); if (near(z, end, 1.3)) { z.gone = true; W.left = max(0, W.left - (z.extra ? 0 : 1)); say(W, "robbed"); } return; }
    if (T && !T.down && far(z, T) < z.r + 0.6) { let n = 0; for (const P of W.crew) { const take = min(25, floor(P.scrap * 0.25)); P.scrap -= take; n = max(n, take); } z.stolen = n + 5; z.hitAt = W.t; say(W, "stolen", W.crew.indexOf(T)); return; }
    chase(W, z, T, dt, v);
  },
  screamer(W, z, T, dt, v) {
    if ((z.yell ??= W.t + 3) < W.t && T && far(z, T) < 11) { z.yell = W.t + 10; z.hitAt = W.t; z.stun = max(z.stun, 0.6); fx(W, "scream", r2(z.x), r2(z.y)); for (const o of W.foes) if (near(o, z, 9)) o.fury = W.t + 4.5; const g = floor(rnd() * W.map.gates.length); for (let i = 0; i < 5; i++) W.queue.push({ at: W.t + 0.5 + i * 0.2, k: i % 2 ? "runner" : "walker", g, extra: true }); return; }
    if (T && far(z, T) < 5.5 && sees(W, z, T)) return retreat(W, z, T, dt, v);
    if (T && far(z, T) < 8 && sees(W, z, T)) return circle(W, z, T, dt, v * 0.6);
    MIND.walker(W, z, T, dt, v);
  },
  lurker(W, z, T, dt, v) { if (bite(W, z, T)) { z.cool = 1.6; z.shy = W.t + 1.2; } if (z.shy > W.t && T) return retreat(W, z, T, dt, v); chase(W, z, T, dt, v * (z.lit ? 0.75 : 1.1)); },
  mimic(W, z, T, dt, v) { if (z.still) { if (W.crew.some((P) => standing(P) && near(P, z, 1.9))) { z.still = false; z.cool = 0.15; fx(W, "mimic", r2(z.x), r2(z.y)); } return; } MIND.walker(W, z, T, dt, v); },
  healer(W, z, T, dt, v) {
    if ((z.pulse ?? 0) < W.t) { z.pulse = W.t + 0.5; for (const o of W.foes) if (o !== z && !o.gone && near(o, z, 3.6) && o.hp < o.max) { o.hp = min(o.max, o.hp + o.max * (FOES[o.k].boss ? 0.002 : 0.05)); o.mend = W.t + 0.5; } }
    let best = 9, at = null; for (const o of W.foes) if (o !== z && !o.gone && o.hp < o.max * 0.9 && o.k !== "healer") { const d = far(o, z); if (d < best) { best = d; at = o; } }
    bite(W, z, T);
    if (at && best > 1.5) chase(W, z, at, dt, v, { smash: false, straight: clearWay(W, z, at) }); else if (at && T) circle(W, z, at, dt, v * 0.5); else if (!at) chase(W, z, T, dt, v * 0.8);
  },
  breaker(W, z, T, dt, v) {
    let best = 99, at = null;
    for (const b of W.builds) if (BUILDS[b.k].power && !b.life) { const d = far(b, z); if (d < best) { best = d; at = b; } }
    const core = { x: W.map.core[0], y: W.map.core[1], gen: true };
    if (!at && W.gen.hp > 0) { at = core; best = far(z, core) - 0.6; }
    if (at && best < 2.4) { z.a = atan2(at.y - z.y, at.x - z.x); z.hitAt = W.t; if (at.gen) { W.gen.hp = max(0, W.gen.hp - 20 * dt); genDown(W); } else { at.off = W.t + 1; at.new = true; hitBuild(W, at, 7 * dt); } bite(W, z, T); return; }
    if (at) { bite(W, z, T); return void follow(W, z, routeFor(W, z, at, 2.5), dt, v); }
    MIND.walker(W, z, T, dt, v);
  },
  grabber(W, z, T, dt, v) {
    if (z.holds >= 0) { const P = W.crew[z.holds]; if (!P || P.held !== z.id) { z.holds = -1; return; } z.a = atan2(P.y - z.y, P.x - z.x); z.hitAt = W.t; if (z.cool <= 0) { z.cool = 1; hurtCrew(W, P, z.dmg * 0.8, null); } if (!near(z, P, 7)) letGo(W, z); return; }
    if (T && !T.down && !T.held && z.cool <= 0 && !(T.roll > 0) && far(z, T) < 5.5 && sees(W, z, T)) { z.holds = z.tg; z.pain = 0; T.held = z.id; z.cool = 1; say(W, "grabbed", z.tg); fx(W, "grab", z.tg); return; }
    MIND.walker(W, z, T, dt, v);
  },
  raiser(W, z, T, dt, v) {
    if ((z.pulse ??= W.t + 3) < W.t) { const list = W.corpses.filter(([x, y]) => near(z, { x, y }, 7)).slice(-3); if (list.length) { z.pulse = W.t + 6; z.hitAt = W.t; z.stun = max(z.stun, 0.7); for (const c of list) { W.corpses.splice(W.corpses.indexOf(c), 1); W.later.push({ at: W.t + 0.7, k: "rise", x: c[0], y: c[1], foe: "walker" }); } fx(W, "raise", r2(z.x), r2(z.y)); } else z.pulse = W.t + 1; }
    if (T && far(z, T) < 5 && sees(W, z, T)) return retreat(W, z, T, dt, v * 0.8);
    MIND.walker(W, z, T, dt, v);
  },
  wick(W, z, T, dt, v) { // runs for whatever was built, and blows it up
    if (z.fuse > 0) { z.fuse -= dt; z.hitAt = W.t; if (z.fuse <= 0) { z.hp = 0; kill(W, z, -1, "boom"); } return; }
    let best = 14, at = null;
    for (const b of W.builds) if (BUILDS[b.k].solid && !b.life) { const d = far(b, z); if (d < best) { best = d; at = b; } }
    if ((at && best < 1.25) || (T && !T.down && far(z, T) < 1.15)) { z.fuse = 0.6; fx(W, "fuse", r2(z.x), r2(z.y)); return; }
    if (at) return void follow(W, z, routeFor(W, z, at, 1.5), dt, v);
    chase(W, z, T, dt, v);
  },
  tar(W, z, T, dt, v) { if ((z.pulse ?? 0) < W.t) { z.pulse = W.t + 1.1; if (codeAt(W, z.x, z.y) !== 4) tar(W, z.x, z.y, 0.8, 7); } MIND.walker(W, z, T, dt, v); },
  drifter(W, z, T, dt, v) { // floats over the walls to the machines, and drips on them
    let best = 99, at = null;
    for (const b of W.builds) if (BUILDS[b.k].solid && !b.life) { const d = far(b, z) * (BUILDS[b.k].power ? 0.5 : 1); if (d < best) { best = d; at = b; } }
    const goal = at && (!T || best < far(z, T) * 1.2) ? at : T;
    if (!goal) return;
    if (far(z, goal) < 0.9) { if (z.cool <= 0) { z.cool = 3.4; z.hitAt = W.t; zone(W, "acid", z.x, z.y, 1, 2.2, { foe: true, dps: 9 }); } return; }
    chase(W, z, goal, dt, v, { straight: true, smash: false });
  },
  spool() {},
  nest(W, z) { if ((z.pulse ??= W.t + 4) < W.t) { z.pulse = W.t + 5.5; if (W.foes.length < 150) for (let i = 0; i < 2; i++) spawn(W, "bit", z.x + cos(i * 3) * 0.8, z.y + sin(i * 3) * 0.8, { extra: true }); } },
  burning(W, z, T, dt, v) { if ((z.pulse ?? 0) < W.t) { z.pulse = W.t + 0.6; if (T && near(z, T, 1.3) && !T.down) hurtCrew(W, T, 2, null); const b = W.d.occ[cell(W, z.x, z.y)]; if (b?.k === "oil") spark(W, b, -1); if (codeAt(W, z.x, z.y) === 4 || W.event?.k === "rain") hurt(W, z, 8, -1, "cold"); } MIND.walker(W, z, T, dt, v); },
  // --- Bosses. Each has a rule to find out ---
  butcher(W, z, T, dt, v) { // armoured, until it runs into something
    if (z.charge > 0) {
      z.charge -= dt;
      const hit = slide(W, z, cos(z.a) * 11 * dt, sin(z.a) * 11 * dt, 0.45, z);
      for (const P of W.crew) if (near(P, z, 1.2) && !(z.struck ?? []).includes(P.name + P.role)) { (z.struck ??= []).push(P.name + P.role); hurtCrew(W, P, z.dmg * 1.3, z, 14); }
      if (hit?.k && !BUILDS[hit.k].low && hit.k !== "steel") return hitBuild(W, hit, 400);
      if (hit?.k && BUILDS[hit.k].low) return hitBuild(W, hit, 400);
      if (hit) { z.charge = 0; z.stun = 4.2; if (hit.k) hitBuild(W, hit, 260); fx(W, "crash", r2(z.x), r2(z.y)); }
      return;
    }
    if (z.wind > 0) { z.wind -= dt; if (z.wind > 0.3 && T) z.a = atan2(T.y - z.y, T.x - z.x); if (z.wind <= 0) { z.charge = 1.3; z.struck = []; } return; }
    if ((z.next ??= W.t + 4) < W.t && T && far(z, T) < 13 && sees(W, z, T)) { z.next = W.t + 8.5; z.wind = 1; fx(W, "warn", r2(z.x), r2(z.y)); return; }
    MIND.walker(W, z, T, dt, v);
  },
  choir(W, z, T, dt, v) { // only the one that sings can be hurt
    const all = W.foes.filter((o) => o.k === "choir" && !o.gone), turnOf = floor(W.t / 5.5) % all.length;
    z.sing = all[turnOf] === z;
    if (z.sing && (z.pulse ?? 0) < W.t) { z.pulse = W.t + 1.5; z.hitAt = W.t; fx(W, "ring", r2(z.x), r2(z.y), 4.5); for (const P of W.crew) if (near(P, z, 4.5)) hurtCrew(W, P, z.dmg, z, 4); for (const o of W.foes) if (near(o, z, 8)) o.fury = W.t + 2; }
    const a = W.t * 0.25 + all.indexOf(z) * (TAU / all.length), c = T ?? { x: W.map.core[0], y: W.map.core[1] };
    chase(W, z, z.sing && T ? T : { x: c.x + cos(a) * 6, y: c.y + sin(a) * 6 }, dt, z.sing ? v : v * 1.6, { straight: !z.sing });
  },
  mole(W, z, T, dt, v) { // can only be hurt above the ground, and a bang brings it up
    z.mode -= dt;
    if (z.under) { if (T) chase(W, z, T, dt, v, { straight: true, smash: false }); if ((z.mode <= 0 || (T && near(z, T, 0.8) && z.mode < 2.5)) && openFloor(W, z.x, z.y)) { z.under = false; z.mode = 6; fx(W, "crash", r2(z.x), r2(z.y)); for (const P of W.crew) if (near(P, z, 2.3)) hurtCrew(W, P, z.dmg, z, 12); for (const b of [...W.builds]) if (near(b, z, 1.8)) hitBuild(W, b, 200); for (let i = 0; i < 4; i++) spawn(W, "crawler", z.x + cos(i * 1.6), z.y + sin(i * 1.6), { extra: true }); } return; }
    if (z.mode <= 0) { z.under = true; z.mode = 5; fx(W, "dig", r2(z.x), r2(z.y)); return; }
    bite(W, z, T);
    if (T && z.cool <= 0 && far(z, T) > 2) { z.cool = 1.3; z.hitAt = W.t; for (const o of [-0.25, 0, 0.25]) throwAt(W, z, T, "rock", 8, z.dmg * 0.5, o); }
    chase(W, z, T, dt, v * 0.35);
  },
  dark(W, z, T, dt, v) { // can only be hurt in the light, and it puts lights out
    if ((z.pulse ??= W.t + 2) < W.t) { z.pulse = W.t + 7; W.out ??= {}; for (const [a, b] of W.d.lamps) if (hypot(a - z.x, b - z.y) < 8) W.out[`${a},${b}`] = W.t + 9; for (const b of W.builds) if (b.k === "flood" && near(b, z, 5)) { b.off = W.t + 4; b.new = true; } fx(W, "gloom", r2(z.x), r2(z.y)); if (W.foes.length < 90) for (let i = 0; i < 2; i++) { const [x, y] = anySpot(W, 3, 8, z); spawn(W, "lurker", x, y, { extra: true }); } }
    if ((z.next ??= W.t + 6) < W.t && T) { z.next = W.t + 9; const a = T.a + Math.PI, [x, y] = openSpot(W, T.x + cos(a) * 2.5, T.y + sin(a) * 2.5); fx(W, "blink", r2(z.x), r2(z.y), r2(x), r2(y)); z.x = x; z.y = y; z.cool = 0.8; }
    bite(W, z, T);
    chase(W, z, T, dt, v * (z.lit ? 0.6 : 1));
  },
  mother(W, z, T, dt, v) { // never stops having children, and hates fire
    if ((z.pulse ??= W.t + 3) < W.t) { z.pulse = W.t + 5.5; z.hitAt = W.t; if (W.foes.length < 140) for (let i = 0; i < 5; i++) { const b = spawn(W, rnd() < 0.3 ? "crawler" : "bit", z.x + cos(i * 1.26), z.y + sin(i * 1.26), { extra: true }); push(b, i * 1.26, 0.6); } fx(W, "birth", r2(z.x), r2(z.y)); }
    if (T && z.cool <= 0 && far(z, T) < 8 && far(z, T) > 2) { z.cool = 3; for (const o of [-0.35, 0, 0.35]) throwAt(W, z, T, "spit", 8, z.dmg * 0.4, o); }
    MIND.walker(W, z, T, dt, v);
  },
  conductor(W, z, T, dt, v) { // calls trams that go through everything. Only after one has hit it can it be hurt
    if ((z.next ??= W.t + 3) < W.t && T) {
      const angry = z.hp < z.max * 0.5, n = angry ? 3 : 2, flip = rnd() < 0.5;
      z.next = W.t + (angry ? 5.5 : 7); z.hitAt = W.t;
      for (let i = 0; i < n; i++) { const P = i ? W.crew[floor(rnd() * W.crew.length)] : T, off = i ? (rnd() - 0.5) * 9 : 0; lane(W, flip === (i % 2 === 0), P.x + off, P.y + off); }
      fx(W, "bells", r2(z.x), r2(z.y));
    }
    MIND.walker(W, z, T, dt, v);
  },
  tailor(W, z, T, dt, v) { // sewn up by its spools of thread, until they are cut
    const spools = W.foes.filter((o) => o.k === "spool" && !o.gone);
    if (z.sewn === undefined || (!z.sewn && z.sewAt < W.t)) { z.sewn = true; z.hitAt = W.t; for (let i = 0; i < 3; i++) { const [x, y] = anySpot(W, 3.5, 8, z); spawn(W, "spool", x, y, { extra: true }); } fx(W, "raise", r2(z.x), r2(z.y)); } else if (z.sewn && !spools.length) { z.sewn = false; z.sewAt = W.t + 12; z.stun = 1.5; fx(W, "crash", r2(z.x), r2(z.y)); }
    if (z.sewn) z.hp = min(z.max, z.hp + z.max * 0.0025 * spools.length * dt);
    if ((z.next ??= W.t + 4) < W.t && T && far(z, T) < 10 && sees(W, z, T)) { z.next = W.t + 5; z.hitAt = W.t; for (let i = -2; i <= 2; i++) throwAt(W, z, T, "needle", 10.5, z.dmg * 0.45, i * 0.16); }
    MIND.walker(W, z, T, dt, v);
  },
  crew(W, z, T, dt, v) { // guns like yours, and they help each other up
    const fallen = W.foes.find((o) => o.k === "crew" && o.fallen > 0 && !o.gone);
    if (fallen && far(z, fallen) < 12 && z.id % 2 === 0) { if (far(z, fallen) < 1.3) { fallen.back = (fallen.back ?? 0) + dt / 3; if (fallen.back >= 1) { fallen.fallen = 0; fallen.back = 0; fallen.hp = fallen.max * 0.5; } return; } return void chase(W, z, fallen, dt, v, { straight: clearWay(W, z, fallen) }); }
    if (T && sees(W, z, T)) {
      const d = far(z, T), a = atan2(T.y - z.y, T.x - z.x);
      z.a = a;
      if (d < 9) { if (z.cool <= 0) { z.burst = (z.burst ?? 0) + 1; z.cool = z.burst % 6 ? 0.13 : 1.8; z.hitAt = W.t; throwAt(W, z, T, "slug", 13, z.dmg, (rnd() - 0.5) * 0.28); } const side = z.id % 4 < 2 ? 1 : -1, b = d < 4.5 ? a + Math.PI : a + (Math.PI / 2) * side; const hit = slide(W, z, cos(b) * v * 0.7 * dt, sin(b) * v * 0.7 * dt, 0.3, z); z.moved = true; if (hit?.k) strike(W, z, hit); return; }
    }
    chase(W, z, T, dt, v);
  },
};
for (const k of ["runner", "crawler", "dog", "bloater", "brute", "riot", "splitter", "twins", "bender", "bit", "flicker"]) MIND[k] = MIND.walker;
// A tram's way through the whole place: along a row, or down a column. at + 1.6 is when it comes.
const TRAM = 34;
function lane(W, across, x, y) { const long = across ? W.d.w : W.d.h; zone(W, across ? "laneh" : "lanev", across ? W.d.w / 2 : max(2, min(W.d.w - 2, x)), across ? max(2, min(W.d.h - 2, y)) : W.d.h / 2, long / 2, 1.6 + (long + 12) / TRAM, { hit: [] }); }
function tram(W, g) {
  const t = W.t - g.at - 1.6, across = g.k === "laneh", head = t * TRAM;
  if (t < 0) return;
  const under = (e) => abs((across ? e.y : e.x) - (across ? g.y : g.x)) < 1.15 && (across ? e.x : e.y) < head && (across ? e.x : e.y) > head - 11;
  for (const z of [...W.foes]) { if (z.gone || z.under || !under(z)) continue; if (z.k === "conductor") { if (!(z.stun > 0) && (z.railed ?? 0) < W.t) { z.railed = W.t + 5; z.stun = 5; hurt(W, z, z.max * 0.06, -1, "boom"); fx(W, "crash", r2(z.x), r2(z.y)); } } else if (!FOES[z.k].boss && !FOES[z.k].fixed) { if (across) z.vx = 10; else z.vy = 10; hurt(W, z, 9999, -1, "boom"); } }
  W.crew.forEach((P, p) => { if (!P.dead && under(P) && !(P.roll > 0) && !g.hit.includes(p)) { g.hit.push(p); hurtCrew(W, P, 34, across ? { x: P.x - 1, y: P.y } : { x: P.x, y: P.y - 1 }, 8); } });
}

// A route to one place, as an array of distances
export function routeTo(W, x, y) {
  const { w, h, code, occ } = W.d, f = new Int16Array(w * h).fill(32000), start = cell(W, x, y);
  let list = [start];
  f[start] = 0;
  while (list.length) { const next = []; for (const c of list) { const cx = c % w, cy = (c - cx) / w; for (let k = 0; k < 4; k++) { const nx = cx + DX[k], ny = cy + DY[k], n = ny * w + nx; if (nx < 0 || ny < 0 || nx >= w || ny >= h || f[n] !== 32000) continue; const t = code[n]; if (t === 1 || t === 2 || t === 3) continue; f[n] = f[c] + (occ[n] && BUILDS[occ[n].k].solid ? 5 : 1); next.push(n); } } list = next; }
  return f;
}
function routeFor(W, z, at, every) { const old = W.d.routes.get(z.id); if (old && old.to > W.t) return old.f; const f = routeTo(W, at.x, at.y); W.d.routes.set(z.id, { f, to: W.t + every }); return f; }
export function wayAlong(W, e, f, who) { // which way to go next on a route
  const d = W.d, x = floor(e.x), y = floor(e.y);
  let best = f[y * d.w + x], at = null;
  for (let k = 0; k < 8; k++) { const nx = x + DX[k], ny = y + DY[k]; if (nx < 0 || ny < 0 || nx >= d.w || ny >= d.h) continue; if (who === "crew" && stops(W, nx + 0.5, ny + 0.5, who)) continue; if (k > 3 && (stops(W, nx + 0.5, y + 0.5, who) || stops(W, x + 0.5, ny + 0.5, who))) continue; const v = f[ny * d.w + nx] + (k > 3 ? 0.4 : 0); if (v < best) { best = v; at = { x: nx + 0.5, y: ny + 0.5 }; } }
  return at;
}
function follow(W, z, f, dt, v) { const at = f && wayAlong(W, z, f, z); if (!at) return; chase(W, z, at, dt, v, { straight: true }); }
function genDown(W) { if (W.gen.hp <= 0 && !W.gen.told) { W.gen.told = true; W.gen.fix = 0; say(W, "dark"); fx(W, "powerdown"); } if (W.gen.hp > 0) W.gen.told = false; }

function foes(W, dt) {
  const d = W.d, list = W.foes, n = list.length;
  if (W.t - d.fieldAt > 0.4 && n) paths(W);
  d.benders = list.filter((z) => z.k === "bender" && !z.gone && !(z.frozen > 0) && !(z.stun > 0));
  // Which enemies are on each tile, so that each only looks at its neighbours
  d.heads.fill(-1);
  for (let i = 0; i < n; i++) { const z = list[i], c = cell(W, max(0, min(d.w - 1, z.x)), max(0, min(d.h - 1, z.y))); z.c = c; d.next[i] = d.heads[c]; d.heads[c] = i; }
  const slow = W.slow > W.t ? 0.35 : 1, moon = W.event?.k === "redmoon" ? 1.2 : 1, rain = W.event?.k === "rain", statues = W.event?.k === "statues", hurry = W.hurry ? 1.5 : 1, half = (W.tickN = (W.tickN ?? 0) + 1) & 1;
  for (let i = 0; i < n; i++) {
    const z = list[i], f = FOES[z.k];
    if (z.gone) continue;
    z.moved = false;
    if (z.cool > 0) z.cool -= dt;
    // What is happening to it
    const c = d.code[z.c];
    if (c === 4 || rain) { z.wet = 2; if (z.burn > 0 && c === 4) z.burn = 0; } else if (z.wet > 0) z.wet -= dt;
    if (z.acid > 0) z.acid -= dt;
    if (z.burn > 0) { z.burn -= dt; z.sear = (z.sear ?? 0) + dt; if (z.sear > 0.25) { hurt(W, z, z.dps * z.sear * (rain ? 0.5 : 1), z.burnBy, "fire"); z.sear = 0; if (z.gone) continue; const o = d.occ[z.c]; if (o?.k === "oil") spark(W, o, z.burnBy); } if (z.burn <= 0) z.dps = 0; }
    if (z.tr === "mending" && z.hp < z.max) z.hp = min(z.max, z.hp + z.max * 0.045 * dt);
    if (z.chill > 0) z.chill = max(0, z.chill - dt * 0.14);
    if (abs(z.vx) + abs(z.vy) > 0.05) {
      const k = max(0, 1 - dt * 6), steps = Math.ceil((hypot(z.vx, z.vy) * dt) / 0.3);
      for (let s = 0; s < steps; s++) { slide(W, z, (z.vx * dt) / steps, (z.vy * dt) / steps, girth(z), z); if (!z.under && !f.fly && codeAt(W, z.x, z.y) === 3) break; }
      if (!z.under && !f.fly && !(z.air > 0) && codeAt(W, z.x, z.y) === 3) { if (f.boss) { const [x, y] = openSpot(W, z.x, z.y); z.x = x; z.y = y; } else { fx(W, "fall", r2(z.x), r2(z.y), z.k); hurt(W, z, 1e6, z.by, "fall"); if (!z.gone) { z.fallen = 0; z.twin = 0; z.hp = 0; kill(W, z, z.by, "fall"); } continue; } }
      z.vx *= k; z.vy *= k;
    }
    if (z.hid || z.k === "dark") { if ((z.peek ?? 0) < W.t) { z.peek = W.t + 0.2; z.lit = lit(W, z.x, z.y) || z.mark > W.t; } }
    if (z.fallen > 0) { z.fallen -= dt; if (z.fallen <= 0) { if (z.k === "crew") { z.hp = 0; z.fallen = 1; kill(W, z, z.by, "bullet"); } else z.hp = z.max * 0.5; } continue; }
    if (z.frozen > 0) { z.frozen -= dt; if (z.holds >= 0) letGo(W, z); continue; }
    if (z.stun > 0) { z.stun -= dt; if (z.holds >= 0) letGo(W, z); continue; }
    if (z.pin > 0) { z.pin -= dt; bite(W, z, W.crew[z.tg]); continue; }
    const v = z.speed * slow * moon * hurry * (1 - 0.65 * min(1, z.chill)) * (z.fury > W.t ? 1.45 : 1) * (c === 4 ? 0.75 : 1), T = target(W, z);
    // Wire, spikes, oil and mines
    const b = d.occ[z.c];
    let drag = 1;
    if (b && !z.under && !f.fly && !(z.air > 0)) {
      if (b.k === "spring" && (b.sprung ?? 0) < W.t && !f.boss) { b.sprung = W.t + 1.4; push(z, outward(W, b) + (rnd() - 0.5) * 0.5, z.k === "brute" || z.tr === "giant" ? 9 : 4.2); z.stun = max(z.stun, 0.35); fx(W, "spring", b.x, b.y); hitBuild(W, b, 5); continue; }
      if (b.k === "wire" && !f.low) { drag = 0.35; if ((z.snag ?? 0) < W.t) { z.snag = W.t + 0.5; hurt(W, z, 5 * (W.crew[b.by]?.s.wall ?? 1), b.by, "melee"); hitBuild(W, b, 2.5); } }
      if (b.k === "spikes" && (z.snag ?? 0) < W.t) { z.snag = W.t + 0.6; hurt(W, z, 26 * (1 + 0.07 * W.hour), b.by, "melee"); hitBuild(W, b, 4); }
      if (b.k === "oil") drag = 0.55;
      if (b.k === "mine") spark(W, b, b.by);
    }
    if (z.gone) continue;
    if (statues && !f.boss) { if ((z.lookAt ?? 0) < W.t) { z.lookAt = W.t + 0.12 + rnd() * 0.06; z.watched = W.crew.some((P) => standing(P) && near(P, z, 9.5) && abs(turn(P.a, atan2(z.y - P.y, z.x - P.x))) < 0.56 && sees(W, P, z)); } if (z.watched) continue; }
    MIND[z.k](W, z, T, dt, v * drag * (statues ? 1.35 : 1));
    if (z.gone) continue;
    if (T && !T.down && near(z, T, z.r + 0.5) && !z.under) T.squeeze++;
    // The generator
    if (!z.under && z.cool <= 0 && W.gen.hp > 0 && !["thief", "breaker", "mimic", "wick"].includes(z.k) && !f.fixed && hypot(z.x - W.map.core[0], z.y - W.map.core[1]) < 1.6 + z.r && !(T && near(z, T, 2.2))) { z.cool = 1; z.hitAt = W.t; W.gen.hp = max(0, W.gen.hp - z.dmg * 0.6); fx(W, "clang", ...W.map.core); genDown(W); }
    // Keeps its distance from the others, every other time
    if ((i & 1) === half && !z.under && !f.fixed) {
      const x = z.c % d.w, y = (z.c - x) / d.w;
      let px = 0, py = 0, count = 0;
      for (let b = max(0, y - 1); b <= min(d.h - 1, y + 1); b++) for (let a = max(0, x - 1); a <= min(d.w - 1, x + 1); a++) for (let j = d.heads[b * d.w + a]; j >= 0 && count < 9; j = d.next[j]) {
        if (j === i) continue;
        const o = list[j], dx = z.x - o.x, dy = z.y - o.y, r = z.r + o.r, q = dx * dx + dy * dy;
        if (q >= r * r || o.under || o.gone) continue;
        const e = Math.sqrt(q) || 0.01, m = ((r - e) / e) * (o.r >= z.r ? 0.5 : 0.25);
        px += dx * m + (q < 0.001 ? cos(z.off) * 0.1 : 0); py += dy * m + (q < 0.001 ? sin(z.off) * 0.1 : 0);
        count++;
      }
      for (const P of W.crew) if (!P.dead && near(z, P, z.r + 0.3)) { const e = far(z, P) || 0.01; px += ((z.x - P.x) / e) * (z.r + 0.3 - e); py += ((z.y - P.y) / e) * (z.r + 0.3 - e); }
      if (count || px || py) slide(W, z, max(-0.2, min(0.2, px)), max(-0.2, min(0.2, py)), girth(z), z);
    }
    // Anything that gets nowhere is set free: first in the middle of its own tile, and if that is no help it comes in again at a gate.
    if ((z.sinceAt ??= W.t) + 2.5 < W.t) {
      if (z.sx !== undefined && hypot(z.x - z.sx, z.y - z.sy) < 0.35 && !z.still && !z.under && !f.fixed && !f.fly && !(z.holds >= 0) && !(z.hitAt > W.t - 4) && !(T && near(z, T, 2.4))) {
        z.stuck = (z.stuck ?? 0) + 1;
        z.clear = 0; z.at = -1; z.off = rnd() * TAU;
        if (z.stuck > 3) { const g = W.map.gates[floor(rnd() * W.map.gates.length)]; z.x = g[0] + 0.5; z.y = g[1] + 0.5; z.stuck = 0; } else if (stops(W, floor(z.x) + 0.5, floor(z.y) + 0.5, z) === false) { z.x = floor(z.x) + 0.5; z.y = floor(z.y) + 0.5; } else [z.x, z.y] = openSpot(W, z.x, z.y);
      } else z.stuck = 0;
      z.sinceAt = W.t; z.sx = z.x; z.sy = z.y;
    }
  }
  if (list.some((z) => z.gone)) { for (const z of list) if (z.gone) { d.foes.delete(z.id); d.routes.delete(z.id); } W.foes = list.filter((z) => !z.gone); }
}
function zones(W, dt) {
  for (let i = W.zones.length; i--;) {
    const g = W.zones[i];
    if (g.to <= W.t) { W.zones.splice(i, 1); if (g.k === "hole") explode(W, g.x, g.y, 2.6, g.dmg, g.by); continue; }
    if (g.k === "hole") { for (const z of W.foes) { const q = far(z, g); if (q < g.r && !z.under && !FOES[z.k].boss && !FOES[z.k].fixed) { const a = atan2(g.y - z.y, g.x - z.x), v = min(q, 5.5 * (1 - q / g.r / 1.5) * dt); slide(W, z, cos(a) * v, sin(a) * v, girth(z), z); z.stun = max(z.stun, 0.1); } } continue; }
    if (g.k === "radio") for (const P of W.crew) if (standing(P) && near(P, g, g.r)) P.radio = true;
    if (g.k === "laneh" || g.k === "lanev") { tram(W, g); continue; }
    if (g.tick > W.t) continue;
    g.tick = W.t + 0.25;
    if (g.k === "tar") { for (const P of W.crew) if (!P.dead && near(P, g, g.r + 0.15)) P.good.mud = W.t + 0.5; for (const q of W.zones) if (q.k === "fire" && near(q, g, q.r + g.r * 0.6)) { light(W, g, q.by); break; } }
    if (g.k === "ride") for (const z of W.foes) if (near(z, g, g.r + z.r) && !z.under) { const a = atan2(z.y - g.y, z.x - g.x); push(z, a + 0.9, 1.5); z.stun = max(z.stun, FOES[z.k].boss ? 0 : 0.2); hurt(W, z, 15 * (1 + 0.08 * W.hour), g.by, "melee"); }
    if (g.k === "fire") {
      for (const z of W.foes) if (near(z, g, g.r + z.r * 0.5) && !z.under) { if (!g.foe || g.hot) { const s = W.crew[g.by]?.s.fire ?? 1; hurt(W, z, (g.dps ?? 20) * 0.25 * s, g.by, "fire"); burn(z, 9 * s, 1.5, g.by); } }
      if (g.foe) for (const P of W.crew) if (near(P, g, g.r)) hurtCrew(W, P, (g.dps ?? 8) * 0.25, null);
      for (const b of W.builds) if (near(b, g, g.r)) { if (b.k === "oil" || b.k === "barrel") spark(W, b, g.by); else if (BUILDS[b.k].wood && !(b.burn > 0) && g.foe) b.burn = 4; }
      for (const s of W.d.spots) if (s.k === "pump" && near(s, g, g.r) && !g.pumped) pumpGoes(W, s, g.by);
    }
    if (g.k === "acid") { if (g.foe) { for (const P of W.crew) if (near(P, g, g.r)) hurtCrew(W, P, (g.dps ?? 9) * 0.25, null); for (const b of [...W.builds]) if (near(b, g, g.r + 0.2)) hitBuild(W, b, 9); } else for (const z of W.foes) if (near(z, g, g.r + z.r * 0.5) && !z.under) { z.acid = 2.5; hurt(W, z, (g.dps ?? 24) * 0.25, g.by, "acid"); } }
    if (g.k === "flare") for (const z of W.foes) if (near(z, g, 1) && !z.under) burn(z, 12, 2, g.by);
    if (g.k === "heal") for (const P of W.crew) { if (!near(P, g, g.r)) continue; if (P.down) P.up += 0.06; else if (!P.dead) heal(W, P, 3); }
  }
}
function laters(W) {
  for (let i = W.later.length; i--;) {
    const e = W.later[i];
    if (!e || e.at > W.t) continue;
    W.later.splice(i, 1);
    if (e.k === "boom") explode(W, e.x, e.y, e.r, e.dmg, e.by, { foe: e.foe ?? 0, walls: e.walls ?? 0 });
    if (e.k === "fire") zone(W, "fire", e.x, e.y, 1.6, 6, { by: e.by, dps: 26, pumped: true });
    if (e.k === "rise") { const z = spawn(W, e.foe, e.x, e.y, { extra: true, echo: true }); z.hp = z.max *= 0.6; z.stun = 0.4; if (e.foe === "twins") z.twin = 0; fx(W, "rise", r2(e.x), r2(e.y)); }
    const b = e.id && W.builds.find((o) => o.id === e.id);
    if (b && e.k === "spark") spark(W, b, e.by);
    if (b && e.k === "blow") { unbuild(W, b); const s = W.crew[b.by]?.s.tower ?? 1; explode(W, b.x, b.y, b.k === "mine" ? 1.9 : 2.7, (b.k === "mine" ? 110 : 150) * s * (1 + 0.06 * W.hour), b.by >= 0 ? b.by : e.by); if (b.k === "barrel") zone(W, "fire", b.x, b.y, 1.2, 3, { by: b.by, dps: 20, pumped: true }); }
    if (e.k === "meteor") { explode(W, e.x, e.y, 2.1, 150, -1, { foe: 24 }); zone(W, "fire", e.x, e.y, 0.9, 3, { dps: 20, hot: true }); }
  }
}

// --- How a night goes ---------------------------------------------------------------------------------------------------------------------------------------------
function toBreak(W, time = BREAK) {
  W.phase = "break";
  W.until = W.t + time;
  W.hurry = false;
  W.event = null;
  W.job = null;
  W.streak *= 0.5;
  for (const P of W.crew) {
    P.ready = false;
    if (P.dead || P.down) getUp(W, P, 0.6);
    if (P.carry) P.carry = false;
    for (const g of P.kit) if (WEAPONS[g].ammo) P.ammo[g] = min(mostAmmo(P, g), (P.ammo[g] ?? 0) + Math.ceil(mostAmmo(P, g) * (rule(W, "scarce") ? 0.3 : 0.6)));
  }
  W.items = W.items.filter((i) => i.k !== "battery" && i.k !== "crate");
  W.zones = W.zones.filter((z) => !["gas", "radio", "beacon", "laneh", "lanev", "ride"].includes(z.k));
  W.next = planHour(W, W.hour + 1);
  W.crew.forEach((P) => refresh(W, P));
}
// The waves of a challenge are the same for everyone, whatever happened in the hours before.
const again = (W, h) => { if (!W.road) W.r = Math.imul(W.seed ^ (h * 7919), 2654435761) >>> 0; };
// What comes next, which is shown before it does
function planHour(W, h) {
  again(W, h);
  const plan = { theme: "horde", twist: [], boss: null, fresh: [] }, road = W.road?.stop;
  if (road) return { ...plan, theme: road.theme ?? one(W, Object.keys(THEMES)), twist: road.curse ? [road.curse] : [], boss: road.k === "boss" && W.hour - W.road.from + 1 >= W.road.waves ? road.boss : null };
  const themes = Object.keys(THEMES).filter((k) => !(W.themes ??= []).slice(-3).includes(k) && (h > 2 || ["horde", "hunt", "mixed"].includes(k)) && THEMES[k].some((f) => FOES[f].from <= h));
  plan.theme = one(W, themes);
  W.themes.push(plan.theme);
  const every = rule(W, "bosses") ? 1 : 5;
  if (h % every === 0) { W.bosses ??= []; if (W.bosses.length >= BOSSES.length) W.bosses = W.bosses.slice(-1); plan.boss = one(W, BOSSES.filter((b) => !W.bosses.includes(b) && (h > 5 || b !== "crew"))); W.bosses.push(plan.boss); }
  if (h > 1 && roll(W) < (plan.boss ? 0.25 : 0.62)) { const k = one(W, Object.keys(TWISTS).filter((t) => TWISTS[t].hour && !W.rules.includes(t) && !(W.lastTwists ?? []).includes(t) && !CLASH.some((c) => c.includes(t) && c.some((o) => W.rules.includes(o))))); plan.twist = [k]; W.lastTwists = [...(W.lastTwists ?? []), k].slice(-6); }
  return plan;
}
const HOUR_LIMIT = 300; // enemies at once, at most
function startWave(W) {
  W.hour++;
  W.phase = "wave";
  W.began = W.t;
  const plan = W.next ?? planHour(W, W.hour), h = W.hour, s = scaleOf(W);
  again(W, h + 500);
  W.twist = plan.twist;
  W.theme = plan.theme;
  W.crew.forEach((P) => { P.ready = false; refresh(W, P); if (relic(P, "dice")) P.lucky = P.kit[floor(rnd() * P.kit.length)] ?? "pistol"; P.hunger = 0; });
  W.pumped = W.pumped.filter((x) => x[1] >= h - 1);
  const goal = W.road?.stop.goal, quick = W.road ? 0.62 : 1;
  let points = (44 + 30 * h + 1.9 * h * h) * s.many * quick * (rule(W, "crowd") ? 1.5 : 1) * (rule(W, "giants") ? 0.5 : 1) * (rule(W, "tiny") ? 1.35 : 1) * (plan.boss ? 0.6 : 1) * (W.crew.some((P) => relic(P, "coin")) ? 1.25 : 1);
  const time = (48 + 5 * min(h, 12)) * (W.road ? 0.8 : 1), list = [], crowd = ["walker", "walker", "walker", ...(h > 0 ? ["runner"] : []), ...(h > 1 ? ["crawler"] : [])];
  const can = THEMES[plan.theme].filter((k) => FOES[k].from <= h), usual = THEMES.mixed.filter((k) => FOES[k].from <= h), fresh = usual.filter((k) => !W.met.includes(k));
  const elite = (rule(W, "elite") ? 0.3 : 0) + (h > 3 ? min(0.16, 0.022 * (h - 2)) : 0) + (W.road?.stop.k === "elite" ? 0.1 : 0);
  const add = (k) => { const n = FOES[k].pack ?? 1; for (let i = 0; i < n; i++) { list.push({ k, tr: roll(W) < elite ? one(W, TRAIT_KINDS) : null }); points -= FOES[k].cost; } };
  // Somebody new most hours, then what the hour is about, then the crowd
  for (const k of fresh.sort((a, b) => FOES[a].from - FOES[b].from).slice(0, 2)) for (let i = 0; i < max(1, floor((points * 0.1) / FOES[k].cost / (FOES[k].pack ?? 1))); i++) add(k);
  for (let share = points * (plan.theme === "horde" ? 0.15 : 0.36); share > 0 && points > 0 && can.length;) { const k = one(W, can), was = points; add(k); share -= was - points; }
  for (let share = points * 0.14; share > 0 && usual.length;) { const k = one(W, usual), was = points; add(k); share -= was - points; }
  while (points > 0) add(one(W, crowd));
  // They come in groups from a few sides, never all at once. Twice in an hour a bigger group comes.
  const order = []; for (const e of list) order.splice(floor(roll(W) * (order.length + 1)), 0, e);
  const gates = W.map.gates.map((_, i) => i).sort(() => roll(W) - 0.5), sides = gates.slice(0, min(gates.length, 2 + floor(h / 3) + (W.crew.length > 2 ? 1 : 0))), groups = max(6, round(time / 4));
  W.queue = [];
  let n = 0;
  for (let i = 0; i < groups; i++) { const big = i === floor(groups * 0.4) || i === groups - 2, size = Math.ceil((order.length / (groups + 2)) * (big ? 2 : 1)), g = one(W, sides), at = W.t + 2 + (i / groups) * time; if (big) W.queue.push({ at: at - 2.5, k: "warn", g }); for (let j = 0; j < size && n < order.length; j++) W.queue.push({ at: at + j * 0.2 + roll(W) * 0.4, g: roll(W) < 0.75 ? g : one(W, sides), ...order[n++] }); }
  while (n < order.length) W.queue.push({ at: W.t + time + roll(W) * 4, g: one(W, sides), ...order[n++] });
  if (plan.boss) for (let i = 0; i < (FOES[plan.boss].count ?? 1); i++) W.queue.push({ at: W.t + 6 + i * 0.6, g: sides[0], k: plan.boss });
  W.queue.sort((a, b) => a.at - b.at);
  W.total = W.left = W.queue.filter((q) => q.k !== "warn").length;
  W.eventAt = W.road && goal !== "waves" ? W.t + 14 : h > 1 || W.mode === "endless" ? W.t + 12 + roll(W) * 16 : Infinity;
  if (!Number.isFinite(W.eventAt)) W.eventAt = 1e9;
  W.jobAt = !W.road && !plan.boss && h > 2 && roll(W) < 0.55 ? W.t + 8 + roll(W) * 8 : 1e9;
  W.trainAt = W.d.rails.length ? W.t + 9 + roll(W) * 8 : 1e9;
  if (goal && goal !== "waves") { startJob(W, goal === "rush" ? "rush" : goal, true); }
  fx(W, "wave", h, plan.theme);
  if (plan.boss) fx(W, "bossComes", plan.boss);
}
function spawnNext(W) {
  const cap = min(HOUR_LIMIT, (80 + 22 * W.hour) * (0.6 + 0.16 * W.crew.length));
  while (W.queue.length && W.queue[0].at <= W.t) {
    if (W.foes.length >= cap && W.queue[0].k !== "warn" && !FOES[W.queue[0].k].boss) { W.queue[0].at = W.t + 0.4; break; }
    const q = W.queue.shift(), g = W.map.gates[q.g] ?? W.map.gates[0], side = g[0] === 0 || g[0] === W.d.w - 1;
    if (q.k === "warn") { fx(W, "horde", g[0], g[1]); continue; }
    let x = g[0] + 0.5 + (side ? 0 : (rnd() - 0.5) * 2), y = g[1] + 0.5 + (side ? (rnd() - 0.5) * 2 : 0);
    if (q.k === "mimic") [x, y] = anySpot(W, 6, 14);
    const graves = W.d.graves.length && !FOES[q.k].boss && !FOES[q.k].fly && rnd() < 0.3 ? W.d.graves.filter(([a, b]) => openFloor(W, a, b) && !W.crew.some((P) => !P.dead && hypot(P.x - a, P.y - b) < 4.5)) : [], grave = graves[floor(rnd() * graves.length)];
    if (grave) { [x, y] = grave; fx(W, "rise", r2(x), r2(y)); }
    const z = spawn(W, q.k, x, y, { tr: q.tr ?? null, extra: !!q.extra, stun: grave ? 0.8 : 0 });
    if (q.k === "twins") { const other = W.foes.find((o) => o.k === "twins" && o !== z && !o.twin && !o.gone); if (other) { other.twin = z.id; z.twin = other.id; z.x = other.x + 0.5; } }
  }
}
function waveStep(W, dt) {
  spawnNext(W);
  W.quiet = (W.quiet ?? 0) + dt;
  if (W.quiet > 3.5) W.streak = max(0, W.streak - dt * (1 + W.need * 0.035));
  if (W.eventAt <= W.t && !W.event) startEvent(W);
  if (W.event) eventStep(W);
  if (W.jobAt <= W.t && !W.job) startJob(W, one(W, JOBS));
  if (W.job) jobStep(W, dt);
  if (W.trainAt <= W.t) { if (!W.train) { W.train = { y: one(W, W.d.rails), x: -16, at: W.t + 2.6, on: false }; fx(W, "train", W.train.y); } else if (W.train.at <= W.t) { W.train.on = true; W.train.x += 30 * dt; for (const z of [...W.foes]) if (abs(z.y - W.train.y) < 1.15 && z.x < W.train.x + 0.5 && z.x > W.train.x - 15 && !z.under) { if (FOES[z.k].boss) { if (!(z.railed > W.t)) { z.railed = W.t + 3; hurt(W, z, 400, -1, "boom"); } } else { z.vx = 12; hurt(W, z, 9999, -1, "boom"); } } for (const b of [...W.builds]) if (abs(b.y - W.train.y) < 1 && b.x < W.train.x && b.x > W.train.x - 15) unbuild(W, b); if (W.train.x > W.d.w + 18) { W.train = null; W.trainAt = W.t + 16 + roll(W) * 14; } } }
  const goal = W.road?.stop.goal, busy = goal && goal !== "waves" && W.phase === "wave";
  if (busy) { // a job has to be done, and they keep coming until it is
    if (W.job?.done) { for (const z of W.foes) if (!z.gone) { fx(W, "die", z.k, r2(z.x), r2(z.y), 0, "boom", z.id, z.size); z.gone = true; } W.queue = []; return endWave(W); }
    if (W.queue.length < 6) { const sides = W.map.gates.length; for (let i = 0; i < 8 + W.hour; i++) W.queue.push({ at: W.t + 1 + i * (2.8 / scaleOf(W).many), k: rnd() < 0.72 ? ["walker", "walker", "runner", "crawler"][floor(rnd() * 4)] : THEMES[W.theme].filter((k) => FOES[k].from <= W.hour)[floor(rnd() * 3)] ?? "walker", g: floor(rnd() * sides), extra: true }); W.queue.sort((a, b) => a.at - b.at); }
    return;
  }
  const real = W.foes.filter((z) => !z.gone && !z.still && !FOES[z.k].fixed);
  if (!W.queue.length && real.length <= 6) { W.lastFew ??= W.t; if (W.t - W.lastFew > 14) W.hurry = true; if (W.t - W.lastFew > 75) for (const z of real) if (!FOES[z.k].boss) hurt(W, z, 20 * dt + z.max * 0.1 * dt, -1, "acid"); } else { W.lastFew = null; W.hurry = false; }
  if (!W.queue.length && !real.length) endWave(W);
}
function endWave(W) {
  W.foes = []; // what never woke up
  W.d.foes.clear();
  W.d.routes.clear();
  W.queue = [];
  W.event = null;
  W.train = null;
  W.trainAt = 1e9;
  for (const P of W.crew) P.held = 0;
  W.score += 250 + 50 * W.hour;
  fx(W, "clear", W.hour);
  W.twist = [];
  if (W.road) { const R = W.road; if (W.hour - R.from >= R.waves || (R.stop.goal !== "waves" && R.stop.k !== "boss")) return stopDone(W); W.crew.forEach((_, p) => { if (!W.crew[p].bot || true) P0(W, p); }); return toBreak(W, 14); }
  for (let p = 0; p < W.crew.length; p++) offer(W, p);
  if (W.hour >= W.hours) { W.phase = "won"; W.over = "won"; W.until = W.t + 1e9; for (const P of W.crew) if (P.dead || P.down) getUp(W, P, 0.5); fx(W, "won"); return; }
  toBreak(W);
}
const P0 = (W, p) => { const P = W.crew[p]; if (P.dead || P.down) getUp(W, P, 0.5); };
function crewLost(W) {
  if (W.road && W.road.spare > 0) { W.road.spare--; say(W, "spare", W.road.spare); W.crew.forEach((P) => getUp(W, P, 0.7)); for (const z of [...W.foes]) if (!FOES[z.k].boss && !FOES[z.k].fixed) { z.gone = true; W.left = max(0, W.left - (z.extra ? 0 : 1)); fx(W, "die", z.k, r2(z.x), r2(z.y), 0, "boom", z.id, z.size); } fx(W, "flash", ...W.map.core); return; }
  W.phase = "lost";
  W.over = "lost";
  W.until = W.t + 1e9;
  fx(W, "lost");
}

// --- Surprises ------------------------------------------------------------------------------------------------------------------------------------------------------
function startEvent(W) {
  const list = Object.keys(EVENTS).filter((k) => !(W.events ??= []).slice(-6).includes(k) && !(k === "roulette" && W.rules.includes("shuffle")) && !(["surge", "blackout"].includes(k) && rule(W, "nopower")) && !(k === "blackout" && rule(W, "dark")) && !(k === "stray" && W.pet) && !(k === "statues" && W.next?.boss)), k = one(W, list);
  beginEvent(W, k);
  W.events.push(k);
}
export function beginEvent(W, k) {
  const e = (W.event = { k, at: W.t, to: W.t + EVENTS[k] }), C = W.crew.find(standing) ?? { x: W.map.core[0], y: W.map.core[1] };
  W.eventAt = e.to + 12 + roll(W) * 20;
  if (k === "airdrop" || k === "survivor" || k === "stray") { const [x, y] = anySpot(W, 7, 14); Object.assign(e, { x, y }); W.items.push({ id: W.id++, k: "crate", x, y, n: 1, to: e.to, guest: k === "stray" ? "dog" : k === "survivor" }); }
  if (k === "gasleak") { const [x, y] = anySpot(W, 3, 8, C); Object.assign(e, { x, y }); zone(W, "gas", x, y, 4.2, EVENTS.gasleak); }
  if (k === "radio") { const [x, y] = anySpot(W, 3, 7); Object.assign(e, { x, y }); zone(W, "radio", x, y, 3, EVENTS.radio); }
  if (k === "stampede") { const g = floor(roll(W) * W.map.gates.length), n = round((14 + 2 * W.hour) * scaleOf(W).many); for (let i = 0; i < n; i++) W.queue.push({ at: W.t + 2 + i * 0.16, k: i % 3 ? "dog" : "runner", g, extra: true }); W.queue.sort((a, b) => a.at - b.at); fx(W, "horde", ...W.map.gates[g]); }
  fx(W, "event", k);
}
function eventStep(W) {
  const e = W.event;
  if (e.k === "meteors" && (e.next ?? 0) < W.t && W.t < e.to - 1.5) { e.next = W.t + 0.5; const P = W.crew[floor(rnd() * W.crew.length)], [x, y] = [P.x + (rnd() - 0.5) * 15, P.y + (rnd() - 0.5) * 11]; if (codeAt(W, x, y) !== 1) { W.later.push({ at: W.t + 1.3, k: "meteor", x, y }); fx(W, "falling", r2(x), r2(y)); } }
  if (e.k === "roulette" && (e.next ?? 0) < W.t) { e.next = W.t + 6; for (const P of W.crew) { const g = GUNS[1 + floor(rnd() * (GUNS.length - 1))]; P.was ??= P.gun; P.gun = g; P.ammo[g] ??= 5; } fx(W, "spin"); }
  if (e.to <= W.t || (["airdrop", "survivor", "stray"].includes(e.k) && !W.items.some((i) => i.k === "crate"))) { if (e.k === "roulette") for (const P of W.crew) if (P.was) { P.gun = P.was; P.was = null; } W.event = null; W.eventAt = max(W.eventAt, W.t + 10); }
}
// --- Extra jobs, and what a stage of Road to Dawn asks for ------------------------------------------------------------------------------------------------------------------
export function startJob(W, k, main = false) {
  const n = W.crew.length, j = (W.job = { k, main, n: 0, of: 1, to: main ? 1e9 : W.t + 55, done: false });
  if (k === "hold") { const [x, y] = anySpot(W, 5, 11); Object.assign(j, { x, y, of: main ? 40 : 14 }); zone(W, "beacon", x, y, 2.7, main ? 1e6 : 55); }
  if (k === "fetch") { j.of = main ? 5 : 3; for (let i = 0; i < j.of; i++) { const [x, y] = anySpot(W, 9, 20); W.items.push({ id: W.id++, k: "battery", x, y, n: 1, to: 1e9 }); } }
  if (k === "hunt") { j.of = main ? 3 : 1; for (let i = 0; i < j.of; i++) { const g = W.map.gates[floor(rnd() * W.map.gates.length)], list = ENEMIES.filter((e) => ["brute", "riot", "bender", "screamer", "healer", "grabber", "raiser", "splitter"].includes(e) && FOES[e].from <= W.hour + 2); const z = spawn(W, list[floor(rnd() * list.length)] ?? "brute", g[0] + 0.5, g[1] + 0.5, { tr: "giant", hunted: true, extra: true }); z.hp = z.max *= 1.5; } }
  if (k === "nests") { j.of = main ? 4 : 2; for (let i = 0; i < j.of; i++) { const [x, y] = anySpot(W, 8, 18); spawn(W, "nest", x, y, { extra: true }); } }
  if (k === "rush") { j.of = 70; }
  fx(W, "job", k);
  return n;
}
function jobMoves(W, n) { const j = W.job; if (!j || j.done) return; j.n = min(j.of, j.n + n); if (j.n < j.of - 1e-6) return; j.done = true; fx(W, "jobDone", j.k); W.jobsDone++; W.score += 400; if (j.main) return; W.crew.forEach((P, p) => { P.scrap += 30; offer(W, p); }); W.job = null; W.zones = W.zones.filter((z) => z.k !== "beacon"); }
function jobStep(W, dt) {
  const j = W.job;
  if (j.k === "hold") { const n = W.crew.filter((P) => standing(P) && near(P, j, 2.7)).length; j.on = n > 0; if (n) jobMoves(W, dt * (0.8 + 0.2 * n)); }
  if (j.k === "rush") jobMoves(W, dt);
  if (j.k === "fetch") for (const P of W.crew) if (P.carry && near(P, { x: W.map.core[0], y: W.map.core[1] }, 2.3)) { P.carry = false; fx(W, "plug", ...W.map.core); W.gen.hp = min(W.gen.max, max(W.gen.hp, 1) + 120); jobMoves(W, 1); }
  if (W.job && !j.done && j.to < W.t) { W.job = null; fx(W, "jobOver", j.k); W.zones = W.zones.filter((z) => z.k !== "beacon"); W.items = W.items.filter((i) => i.k !== "battery"); for (const P of W.crew) P.carry = false; for (const z of W.foes) z.hunted = false; }
}

// --- Choosing upgrades --------------------------------------------------------------------------------------------------------------------------------------------------------
// A card is [what it is, which one, and for which weapon].
export function cards(W, p, R, { relics = false, guns = W.mode === "road" } = {}) {
  const P = W.crew[p], out = [], has = (c) => out.some((o) => o[0] === c[0] && o[1] === c[1] && (c[0] !== "mod" || o[2] === c[2]));
  const perks = Object.keys(PERKS).filter((k) => perk(P, k) < PERKS[k].most && !(k === "dynamo" && rule(W, "nopower")) && !(["mason", "tinker", "haggle", "dynamo"].includes(k) && rule(W, "nobuild")));
  // A weapon with the right change and one more can take its final form. Changes that lead there turn up more often.
  const finals = P.kit.map((g) => [g, finalOf(g)]).filter(([g, f]) => f && !P.kit.includes(f)), near1 = finals.filter(([g, f]) => !P.mods[g]?.includes(WEAPONS[f].needs));
  if (!relics && W.hour >= FINAL_FROM) for (const [g, f] of finals) if (P.mods[g]?.length >= 2 && P.mods[g].includes(WEAPONS[f].needs) && out.length < 2) out.push(["final", f, g]);
  for (let i = 0; out.length < 3 && i < 60; i++) {
    let c;
    const x = R();
    if (relics) { const left = RELICS.filter((k) => !relic(P, k)); c = left.length ? ["relic", left[floor(R() * left.length)]] : ["perk", perks[floor(R() * perks.length)]]; } else if (guns && x < 0.3) { const left = PLAIN.filter((g) => g !== "pistol" && !P.kit.includes(g) && !P.kit.includes(finalOf(g)) && WEAPONS[g].tier <= 1 + (W.road?.act ?? 2)); c = left.length ? ["gun", left[floor(R() * left.length)]] : null; } else if (x < 0.58 && x >= 0.25) { const started = P.kit.filter((g) => P.mods[g]?.length), lead = near1.length && R() < 0.34 ? near1[floor(R() * near1.length)] : null, g = lead ? lead[0] : started.length && R() < 0.3 ? started[floor(R() * started.length)] : ["pistol", ...P.kit][floor(R() * (P.kit.length + 1))], list = lead ? [WEAPONS[lead[1]].needs] : Object.keys(MODS).filter((m) => modFits(m, g) && !P.mods[g]?.includes(m)); c = list.length && (P.mods[g]?.length ?? 0) < 4 ? ["mod", list[floor(R() * list.length)], g] : null; } else { const k = perks[floor(R() * perks.length)]; c = k && R() < [1, 1, 0.55, 0.3][PERKS[k].rare] ? ["perk", k] : null; }
    if (c?.[1] && !has(c)) out.push(c);
  }
  return out;
}
function offer(W, p, more) { const P = W.crew[p]; P.dealtCards = (P.dealtCards ?? 0) + 1; const R = random(W.seed + p * 7331 + P.dealtCards * 104729); P.offers.push(cards(W, p, R, more)); if (P.offers.length > 12) P.offers.shift(); }
export function takeCard(W, p, c) {
  const P = W.crew[p], [what, k, g] = c;
  if (what === "perk") P.perks[k] = perk(P, k) + 1;
  if (what === "mod") (P.mods[g] ??= []).push(k);
  if (what === "relic") P.relics.push(k);
  if (what === "final") { const at = P.kit.indexOf(g); if (at < 0) return; P.kit[at] = k; P.mods[k] = [...(P.mods[g] ?? [])]; if (P.gun === g) P.gun = k; (P.finals ??= []).push(k); P.ammo[k] = mostAmmo(P, k); }
  if (what === "gun" && !give(W, P, k)) { const old = P.kit.indexOf(P.gun); P.kit[old < 0 ? P.kit.length - 1 : old] = k; if (old >= 0) P.gun = k; } // no room: it takes the place of the one in hand, or of the last
  if (what === "heal") P.hp = P.max;
  refresh(W, P);
  P.picked++;
  fx(W, "card", p, what, k);
  if (what === "final") fx(W, "final", p, k);
}

// --- Road to Dawn: stops on a map, each with its own place, job and price --------------------------------------------------------------------------------------------------------
function layRoad(W) {
  const acts = [];
  const node = (k, a, r) => { const e = { k, place: one(W, PLACES), goal: "waves", theme: one(W, Object.keys(THEMES).filter((t) => t !== "mixed")) }; if (k === "fight" || k === "elite") { e.goal = r === 0 && a === 0 ? "waves" : one(W, GOALS); if (k === "elite") e.curse = one(W, Object.keys(TWISTS).filter((t) => TWISTS[t].road)); } if (k === "boss") { const left = BOSSES.filter((b) => !acts.flat(2).some((n) => n.boss === b) && (a || b !== "crew")); e.boss = one(W, left); } return e; };
  for (let a = 0; a < 3; a++) {
    const rows = [], kinds = [["fight", "fight", "fight"], ["fight", "elite", "unknown", "fight"], ["market", "shrine", "rest"], ["fight", "elite", "unknown"], ["boss"]];
    kinds.forEach((list, r) => { const n = r === 4 ? 1 : 2 + floor(roll(W) * 2), pool = [...list].sort(() => roll(W) - 0.5).slice(0, n); rows.push(pool.map((k) => node(k, a, r))); });
    rows.forEach((row, r) => { const next = rows[r + 1]; if (!next) return; row.forEach((e, i) => { const at = row.length > 1 ? (i / (row.length - 1)) * (next.length - 1) : 0; e.to = [...new Set([floor(at), Math.ceil(at), ...(row.length === 1 ? next.keys() : [])])]; }); next.forEach((_, j) => { if (!row.some((e) => e.to.includes(j))) row[min(row.length - 1, j)].to.push(j); }); });
    acts.push(rows);
  }
  W.road = { act: 0, row: -1, at: 0, rows: acts, spare: 2, votes: {}, stop: { k: "start", goal: "waves" }, from: 0, waves: 0, path: [] };
}
export const roadChoices = (W) => { const R = W.road; if (R.row < 0) return R.rows[R.act][0].map((_, i) => i); return R.rows[R.act][R.row].at(R.at).to ?? []; };
function choosing(W) {
  const people = W.crew.map((P, p) => p).filter((p) => !W.crew[p].bot), R = W.road, all = roadChoices(W);
  if (!(people.length && people.every((p) => all.includes(R.votes[p]))) && W.t < W.until) return;
  const count = all.map((i) => people.filter((p) => R.votes[p] === i).length), most = max(...count), best = all.filter((_, n) => count[n] === most);
  const i = one(W, best);
  R.votes = {};
  R.row++;
  R.at = i;
  R.path.push([R.act, R.row, i]);
  enterStop(W, R.rows[R.act][R.row][i]);
}
function enterStop(W, e) {
  const R = W.road;
  R.stop = e;
  R.steps = (R.steps ?? 0) + 1;
  if (e.k === "unknown") { const x = roll(W); R.stop = e = { ...e, was: "unknown", k: x < 0.35 ? "fight" : x < 0.55 ? "market" : x < 0.75 ? "gift" : "shrine", theme: "hunt" }; }
  if (["market", "shrine", "rest", "gift"].includes(e.k)) {
    W.phase = "stop";
    W.until = W.t + 60;
    W.crew.forEach((P, p) => {
      P.ready = false;
      const r = random(W.seed + R.steps * 977 + p * 131);
      if (e.k === "market") { const [a, b] = cards(W, p, r, { guns: false }), g = PLAIN.filter((k) => k !== "pistol" && !P.kit.includes(k)), relics = RELICS.filter((k) => !relic(P, k)); P.shop = [[["gun", g[floor(r() * g.length)]], 55], [["gun", g[floor(r() * g.length)]], 55], [a, 40], [b, 40], [["relic", relics[floor(r() * relics.length)]], 110], [["heal"], 25]].filter(([c]) => c && (c[1] || c[0] === "heal")); }
      if (e.k === "shrine") { const list = mix(RELICS.filter((k) => !relic(P, k)), r).slice(0, 2).map((k) => ["relic", k]); P.offers.push([...list, ["skip"]]); P.pays = true; }
      if (e.k === "rest") { const c = cards(W, p, r, { guns: false }); P.offers.push([["heal"], ...c.slice(0, 2)]); }
      if (e.k === "gift") offer(W, p, { relics: r() < 0.5 });
    });
    return;
  }
  const maps = W.tonight?.filter((m) => m.place === e.place);
  W.map = maps?.length ? maps[R.steps % maps.length] : goodMap(e.place, floor(roll(W) * 2 ** 31));
  arrive(W);
  R.from = W.hour = floor((R.act * 5 + R.row) * 0.72);
  R.waves = e.k === "boss" ? 1 : e.goal === "waves" ? 2 + (R.act > 0 ? 1 : 0) : 1;
  W.hours = 9999;
  toBreak(W, 20);
}
function stopDone(W) {
  const R = W.road, e = R.stop;
  W.score += 300;
  W.crew.forEach((P, p) => { if (P.dead || P.down) getUp(W, P, 0.5); else heal(W, P, P.max * 0.35); P.carry = false; P.shop = null; P.scrap += e.k === "elite" ? 35 : e.k === "boss" ? 60 : 20; offer(W, p, { relics: e.k === "elite" || e.k === "boss" }); if (e.k === "boss") offer(W, p); });
  if (e.k === "boss") { R.act++; R.row = -1; R.spare = min(3, R.spare + 1); if (R.act >= 3) { W.phase = "won"; W.over = "won"; W.until = W.t + 1e9; fx(W, "won"); return; } }
  W.job = null;
  W.event = null;
  W.phase = "choose";
  W.until = W.t + 45;
  W.twist = [];
  W.foes = []; W.shots = []; W.zones = [];
}
function leaveStop(W) { W.crew.forEach((P) => { P.shop = null; P.pays = false; P.ready = false; if (W.road.stop.k === "shrine") P.offers = P.offers.filter((o) => !o.some((c) => c[0] === "skip")); }); W.phase = "choose"; W.until = W.t + 45; }

// --- One step -----------------------------------------------------------------------------------------------------------------------------------------------------------------------
export function step(W, dt) {
  W.t += dt;
  airy = W.event?.k === "airy" ? 2.3 : 1;
  if (W.over) { for (const P of W.crew) if (!P.remote && standing(P)) { P.in.fire = false; walk(W, P, dt); } return; }
  const people = W.crew.filter((P) => !P.bot), allReady = people.length > 0 && people.every((P) => P.ready);
  if (W.phase === "choose") return choosing(W);
  if (W.phase === "stop") { if (allReady || W.t >= W.until) leaveStop(W); return; }
  if (W.phase === "break" && allReady && W.until - W.t > 2.5) { // no more waiting, and a little something for it
    const n = earlyBonus(W);
    W.until = W.t + 2.5;
    if (n > 0) { for (const P of W.crew) P.scrap += n; fx(W, "early", n); }
  }
  if (W.phase === "break" && W.t >= W.until) startWave(W);
  for (let p = 0; p < W.crew.length; p++) crewStep(W, W.crew[p], p, dt);
  if (rule(W, "shuffle") && W.phase === "wave" && (W.swapAt ?? 0) < W.t) { W.swapAt = W.t + 20; for (const P of W.crew) { const g = GUNS[1 + floor(rnd() * (GUNS.length - 1))]; P.kit = [g]; P.ammo[g] = mostAmmo(P, g); P.gun = g; } fx(W, "spin"); }
  foes(W, dt);
  shots(W, dt);
  zones(W, dt);
  builds(W, dt);
  items(W, dt);
  laters(W);
  if (W.pet) pet(W, W.pet, dt);
  for (const s of W.d.spots) if (s.k === "cabinet" && W.used[s.i] !== W.hour) { const P = W.crew.find((Q) => standing(Q) && near(Q, s, 1.5) && Q.hp < Q.max * 0.8); if (P && !rule(W, "unwell")) { W.used[s.i] = W.hour; heal(W, P, P.max * 0.5); fx(W, "pick", W.crew.indexOf(P), "medkit", s.x, s.y, 0); } }
  if (W.phase === "wave") waveStep(W, dt);
  if (!W.over && W.crew.length && W.crew.every((P) => P.dead)) crewLost(W);
}
// After dawn a crew can go on for as long as it likes.
export function goOn(W) { if (W.over !== "won" || W.mode === "road") return false; W.over = null; W.hours = 9999; W.stayed = true; toBreak(W); return true; }

// --- What a person can do --------------------------------------------------------------------------------------------------------------------------------------------------------------
const num = (v, or = 0) => (typeof v === "number" && Number.isFinite(v) ? v : or);
export const earlyBonus = (W) => (W.phase === "break" ? max(0, min(12, floor((W.until - W.t - 2.5) / 2))) : 0); // scrap for starting before the time is up
export function act(W, p, m, { host = true } = {}) {
  const P = W.crew[p];
  if (!P || !m) return false;
  switch (m.a) {
    case "gun": if ((P.kit.includes(m.k) || m.k === "pistol") && !P.down && !(W.event?.k === "roulette")) { P.gun = m.k; P.cool = max(P.cool, 0.12); return true; } return false;
    case "carry": { // which weapons to take from the rack
      if (!Array.isArray(m.kit) || rule(W, "shuffle") || W.mode === "road") return false;
      const kit = [...new Set(m.kit)].filter((k) => W.arsenal.includes(k) || P.kit.includes(k) || P.finals?.includes(k)).filter((k) => k !== "pistol").slice(0, P.slots);
      if (!kit.length) return false;
      P.kit = kit;
      for (const k of kit) P.ammo[k] ??= round(mostAmmo(P, k) * 0.6);
      if (P.gun !== "pistol" && !kit.includes(P.gun)) P.gun = kit[0];
      return true;
    }
    case "roll": { const did = startRoll(W, P, num(m.d)); if (did && perk(P, "parcel")) W.later.push({ at: W.t + 0.45, k: "boom", x: P.x, y: P.y, r: 1.9, dmg: 70, by: p }); if (did) fx(W, "roll", p); return did; }
    case "skill": return skill(W, P, p);
    case "build": { const why = canBuild(W, p, m.k, m.x, m.y); if (why) return false; P.scrap -= costOf(P, m.k); const b = place(W, m.k, m.x, m.y, p); fx(W, "built", p, b.k, b.x, b.y); return true; }
    case "scrap": { const b = W.builds.find((o) => floor(o.x) === m.x && floor(o.y) === m.y); if (!b || b.life || (b.by !== p && !host && W.crew[b.by]) || hypot(P.x - b.x, P.y - b.y) > 7) return false; P.scrap += round(BUILDS[b.k].cost * 0.6 * (b.hp / b.max)); unbuild(W, b); return true; }
    case "pick": { const list = P.offers[0], c = Number.isInteger(m.i) && list?.[m.i]; if (!c) return false; P.offers.shift(); if (c[0] === "skip") { P.pays = false; heal(W, P, P.max); return true; } takeCard(W, p, c); if (P.pays && c[0] === "relic" && list.some((x) => x[0] === "skip")) { P.pays = false; P.debt = min(0.6, P.debt + 0.15); refresh(W, P); P.hp = min(P.hp, P.max); } return true; }
    case "again": { const list = P.offers[0]; if (!list || P.scrap < 15 || list.some((c) => ["skip", "heal"].includes(c[0]))) return false; P.scrap -= 15; P.dealtCards = (P.dealtCards ?? 0) + 1; P.offers[0] = cards(W, p, random(W.seed + p * 7331 + P.dealtCards * 104729), { relics: list[0]?.[0] === "relic" }); return true; }
    case "buy": { const it = Number.isInteger(m.i) && P.shop?.[m.i]; if (!it || it[2] || W.phase !== "stop" || P.scrap < it[1]) return false; P.scrap -= it[1]; it[2] = true; takeCard(W, p, it[0]); return true; }
    case "ready": if (W.phase !== "break" && W.phase !== "stop") return false; P.ready = m.on !== false; return true;
    case "vote": if (W.phase !== "choose" || !roadChoices(W).includes(m.i)) return false; W.road.votes[p] = m.i; return true;
    case "say": { if (!SAYINGS.includes(m.k) || (P.saidAt ?? -9) > W.t - 0.8) return false; P.saidAt = W.t; fx(W, "talk", p, m.k, r2(num(m.x, P.x)), r2(num(m.y, P.y))); if (["here", "help", "hold", "run"].includes(m.k)) W.call = { k: m.k, p, x: num(m.x, P.x), y: num(m.y, P.y), to: W.t + (m.k === "hold" ? 60 : 12) }; return true; }
  }
  return false;
}
// The place of someone playing from another page. They move there themselves, and this checks that they could have.
export function moved(W, p, m, dt) {
  const P = W.crew[p], x = num(m.x, NaN), y = num(m.y, NaN);
  P.in.fire = m.f === 1;
  P.in.use = m.u === 1;
  if (Number.isFinite(m.a)) P.a = P.in.a = m.a;
  P.d = P.in.d = max(0, min(30, num(m.d, 5)));
  if (P.dead || P.held || (m.j ?? 0) !== (P.jump ?? 0) || !Number.isFinite(x) || !Number.isFinite(y)) return true; // it hasn't heard of its last jump yet
  const d = hypot(x - P.x, y - P.y), top = 4.3 * P.s.speed * 1.9 * 1.2;
  P.room = min(3.2, (P.room ?? 1) + top * dt + (P.roll > 0 ? 11 * dt : 0));
  const c = codeAt(W, x, y), inWall = c === 1 || c === 2 || c === 3 || c === 6;
  if (d > P.room + 0.05 || inWall) { P.jump = (P.jump ?? 0) + 1; return false; }
  P.room -= d;
  P.vx = dt > 0 ? (x - P.x) / dt : 0; P.vy = dt > 0 ? (y - P.y) / dt : 0;
  P.x = x; P.y = y;
  return true;
}
export { KINDS };
