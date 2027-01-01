// What the server sends to each page in Hold Till Dawn, and how the page puts it together again.
//   frame(W)     where everything that moves is, as bytes, about 12 times a second
//   Post         what has changed since last time: things built, what lies about, numbers, and W.fx
//   view(W)      everything, for someone who has just come
//   mirror(...)  the page's own copy, shaped like W in rules.js, so that the same code can draw both
import { BUILDS, FOES, FOE_KINDS, GUNS, KINDS, TRAIT_KINDS } from "./data.js";
import { derive, powerMade, powerUsed, working } from "./rules.js";

const { round, max, min, floor, PI } = Math, TAU = PI * 2, FLYING = [...GUNS, "spit", "rock", "slug", "needle"];
const angle = (a) => ((round((a / TAU) * 256) % 256) + 256) % 256, r1 = (n) => round(n * 10) / 10, r2 = (n) => round(n * 100) / 100;
const bits = (...list) => list.reduce((n, on, i) => n | (on ? 1 << i : 0), 0);

// --- Sending -------------------------------------------------------------------------------------------------------------
export function frame(W) {
  const foes = W.foes, shots = W.shots.slice(0, 255), size = 10 + W.crew.length * 13 + 2 + foes.length * 13 + 1 + shots.length * 8 + (W.pet ? 7 : 1), v = new DataView(new ArrayBuffer(size));
  let o = 0;
  const b1 = (n) => { v.setUint8(o, max(0, min(255, n))); o += 1; }, b2 = (n) => { v.setUint16(o, max(0, min(65535, n))); o += 2; };
  v.setUint32(0, round(W.t * 1000)); o = 4;
  b1(W.train ? 1 + round(W.train.y) : 0); b2(W.train ? round((W.train.x + 20) * 100) : 0); b1(W.train?.on ? 1 : 0); b1((W.place ?? 0) & 255);
  b1(W.crew.length);
  for (const P of W.crew) {
    b2(round(P.x * 1000)); b2(round(P.y * 1000)); b1(angle(P.a)); b1(P.hp > 0 ? max(1, round((P.hp / P.max) * 255)) : 0);
    b1(bits(P.down, P.dead, P.firing, P.roll > 0, P.held, P.carry, P.good.ghost > W.t, P.mending > W.t - 0.3));
    b1(GUNS.indexOf(P.gun));
    b1(bits(P.good.rage > W.t, P.good.storm > W.t, P.bubble > 0, P.good.wings > W.t, P.radio, P.good.roar > W.t, P.lost, P.hurtAt > W.t - 0.2));
    b1(round((P.up ?? 0) * 255)); b1((P.jump ?? 0) & 255); b1(round((P.down || 0) * 10)); b1(round((P.spin ?? 0) * 40));
  }
  b2(foes.length);
  for (const z of foes) {
    b2(z.id & 65535); b1(FOE_KINDS.indexOf(z.k)); b2(round(z.x * 1000)); b2(round(z.y * 1000)); b1(angle(z.a)); b1(max(1, round((z.hp / z.max) * 255)));
    b1(bits(z.under, z.still, z.air > 0, z.hitAt > W.t - 0.25, z.sing, z.hid && !z.lit, z.fallen > 0, z.hunted));
    b1(bits(z.burn > 0, z.frozen > 0, z.chill > 0.2, z.wet > 0, z.stun > 0, z.mark > W.t, z.wind > 0 || z.charge > 0, z.fury > W.t));
    b1(TRAIT_KINDS.indexOf(z.tr) + 1); b1(round(z.size * 40));
  }
  b1(shots.length);
  for (const q of shots) { b2(q.id & 65535); b1(FLYING.indexOf(q.k)); b2(round(q.x * 1000)); b2(round(q.y * 1000)); b1(angle(Math.atan2(q.vy, q.vx))); }
  b1(W.pet ? 1 : 0);
  if (W.pet) { b2(round(W.pet.x * 1000)); b2(round(W.pet.y * 1000)); b1(angle(W.pet.a)); b1(W.pet.bite > W.t - 0.25 ? 1 : 0); }
  return new Uint8Array(v.buffer);
}
// Everything that isn't on the move, in parts, so that only the parts that changed are sent.
function parts(W) {
  const s = {
    m: { phase: W.phase, until: r2(W.until), hour: W.hour, hours: W.hours, over: W.over, twist: W.twist, rules: W.rules, next: W.next, theme: W.theme, hurry: !!W.hurry, mode: W.mode, opt: W.opt, met: W.met, stayed: !!W.stayed, place: W.place },
    n: [W.left, W.total ?? 0, r1(W.streak), W.need, W.score, W.slain, W.unlocked, W.jobsDone], g: [round(W.gen.hp), r2(W.gen.fix), powerUsed(W), powerMade(W)], e: W.event && { k: W.event.k, to: r2(W.event.to), x: W.event.x, y: W.event.y },
    j: W.job && { ...W.job, n: r1(W.job.n), to: r1(W.job.to) }, ar: W.arsenal, o: W.out ?? null, used: W.used, pumped: W.pumped, call: W.call ?? null, road: W.road, slow: r1(W.slow ?? 0), swap: r1(W.swapAt ?? 0),
  };
  W.crew.forEach((P, i) => {
    s["c" + i] = { name: P.name, bot: P.bot, away: !!P.away, role: P.role, hat: P.hat ?? null, finals: P.finals ?? [], max: P.max, kit: P.kit, mods: P.mods, perks: P.perks, relics: P.relics, offers: P.offers, shop: P.shop ?? null, slots: P.slots, debt: P.debt, s: P.s, lucky: P.lucky ?? null, pays: !!P.pays };
    s["v" + i] = { scrap: floor(P.scrap), ammo: P.ammo, ready: P.ready, skillAt: r1(P.skillAt), rollAt: r1(P.rollAt), good: Object.fromEntries(Object.entries(P.good).filter(([, t]) => t > W.t).map(([k, t]) => [k, r1(t)])), kills: P.kills, dealt: round(P.dealt), saves: P.saves, bubble: round(P.bubble), picked: P.picked };
  });
  return s;
}
const itemOf = (i) => [i.id, i.k, r2(i.x), r2(i.y), i.n, r1(i.to), i.open ? r1(i.open) : 0, i.guest === "dog" ? 2 : i.guest ? 1 : 0], zoneOf = (z) => [z.id, z.k, r2(z.x), r2(z.y), r2(z.r), r1(z.to), z.foe ? 1 : 0, r1(z.at)];
const buildOf = (W, b) => [b.id, KINDS.indexOf(b.k), b.x, b.y, round((b.hp / b.max) * 100), b.by, bits(!working(W, b), b.life, b.guest, b.boost > W.t, b.burn > 0, b.hot > W.t), b.life ? r1(b.life) : 0];
export const view = (W) => ({ t: r2(W.t), map: W.map, parts: parts(W), items: W.items.map(itemOf), zones: W.zones.map(zoneOf), builds: W.builds.map((b) => buildOf(W, b)) });
export class Post {
  constructor() { this.parts = {}; this.lists = { items: new Map(), zones: new Map(), builds: new Map() }; this.at = 0; }
  // Returns the message, or null if nothing has changed. The parts go five times a second, the rest every time.
  next(W, force = false) {
    const out = {}, fx = W.fx.filter((f) => f[0] !== "place");
    W.fx = [];
    if (fx.length) out.fx = fx;
    for (const [name, list, pack] of [["items", W.items, itemOf], ["zones", W.zones, zoneOf], ["builds", W.builds, (b) => buildOf(W, b)]]) {
      const old = this.lists[name], now = new Map(), fresh = [];
      for (const x of list) { const p = pack(x), text = p.join(); now.set(x.id, text); if (old.get(x.id) !== text) fresh.push(p); }
      const gone = [...old.keys()].filter((id) => !now.has(id));
      this.lists[name] = now;
      if (fresh.length) out[name] = fresh;
      if (gone.length) out[name + "X"] = gone;
    }
    if (force || W.t - this.at > 0.2 || fx.some((f) => f[0] === "wave" || f[0] === "clear" || f[0] === "card" || f[0] === "built")) {
      this.at = W.t;
      const now = parts(W), changed = {};
      for (const [k, x] of Object.entries(now)) { const text = JSON.stringify(x) ?? "null"; if (this.parts[k] !== text) { this.parts[k] = text; changed[k] = x; } }
      if (Object.keys(changed).length) out.parts = changed;
    }
    return Object.keys(out).length ? { t: "live", now: r2(W.t), ...out } : null;
  }
}

// --- The page's copy -----------------------------------------------------------------------------------------------------------
const LATE = 0.13; // others are shown this much in the past, so that they move smoothly
export function mirror(first, you) {
  const W = { crew: [], foes: [], shots: [], items: [], zones: [], builds: [], fx: [], t: first.t, gen: { hp: 600, max: 600, fix: 0 }, online: true }, frames = [], foes = new Map(), shots = new Map();
  let ahead = null, place = null, gunAt = -9;
  const now = () => performance.now() / 1000;
  const setZone = ([id, k, x, y, r, to, foe, at]) => { const old = W.zones.find((z) => z.id === id); if (old) old.to = to; else W.zones.push({ id, k, x, y, r, to, foe: !!foe, at }); };
  const setItem = ([id, k, x, y, n, to, open, guest]) => { const old = W.items.find((i) => i.id === id); if (old) old.open = open; else W.items.push({ id, k, x, y, n, to, open, guest: guest === 2 ? "dog" : !!guest }); };
  const setBuild = ([id, k, x, y, hp, by, f, life]) => {
    let b = W.builds.find((o) => o.id === id);
    if (!b) { b = { id, k: KINDS[k], x, y, a: 0, c: floor(y) * W.map.w + floor(x) }; W.builds.push(b); if (W.d) W.d.occ[b.c] = b; }
    if (b.hp > hp) b.hitAt = W.t;
    Object.assign(b, { hp, max: 100, by, off: f & 1 ? 1e9 : 0, dark: !!(f & 1), life: life || 0, guest: !!(f & 4), boost: f & 8 ? 1e9 : 0, burn: f & 16 ? 1 : 0 });
  };
  function part(k, x) {
    if (k === "m") { const { opt, ...rest } = x; Object.assign(W, rest, { opt }); } else if (k === "n") [W.left, W.total, W.streak, W.need, W.score, W.slain, W.unlocked, W.jobsDone] = x;
    else if (k === "g") { [W.gen.hp, W.gen.fix, W.used2, W.made2] = x; } else if (k === "e") W.event = x; else if (k === "j") W.job = x; else if (k === "ar") W.arsenal = x; else if (k === "swap") W.swapAt = x;
    else if (k === "o") W.out = x; else if (/^c\d$/.test(k)) Object.assign((W.crew[+k[1]] ??= person()), x); else if (/^v\d$/.test(k)) { const P = (W.crew[+k[1]] ??= person()); Object.assign(P, x); } else W[k] = x;
  }
  const person = () => ({ x: 0, y: 0, vx: 0, vy: 0, a: 0, d: 5, hp: 100, max: 100, gun: "pistol", kit: [], ammo: {}, mods: {}, perks: {}, relics: [], offers: [], good: {}, roll: 0, rollAt: 0, skillAt: 0, down: 0, in: { x: 0, y: 0, a: 0, d: 5, fire: false, use: false }, s: { speed: 1, roll: 1, rate: 1 } });
  const M = {
    W, you,
    all(v, me) { // everything again
      M.you = you = me;
      const moved = !W.map || v.parts.m.place !== W.place;
      if (moved) { W.map = v.map; frames.length = 0; foes.clear(); shots.clear(); W.foes = []; W.shots = []; }
      W.items = []; W.zones = []; W.builds = [];
      W.crew.length = Object.keys(v.parts).filter((k) => /^c\d$/.test(k)).length;
      for (const [k, x] of Object.entries(v.parts)) part(k, x);
      if (moved) derive(W); else W.d.occ.fill(null);
      v.items.forEach(setItem); v.zones.forEach(setZone); v.builds.forEach(setBuild);
      if (moved) { W.crew.forEach((P) => { P.fresh = true; }); W.fx.push(["place"]); place = null; }
    },
    live(m) {
      if (m.fx) W.fx.push(...m.fx);
      for (const id of m.itemsX ?? []) W.items = W.items.filter((i) => i.id !== id);
      for (const id of m.zonesX ?? []) W.zones = W.zones.filter((i) => i.id !== id);
      for (const id of m.buildsX ?? []) { const b = W.builds.find((o) => o.id === id); if (b) { if (W.d.occ[b.c] === b) W.d.occ[b.c] = null; W.builds.splice(W.builds.indexOf(b), 1); } }
      (m.items ?? []).forEach(setItem); (m.zones ?? []).forEach(setZone); (m.builds ?? []).forEach(setBuild);
      for (const [k, x] of Object.entries(m.parts ?? {})) part(k, x);
    },
    frame(buffer) {
      const v = new DataView(buffer), f = { t: v.getUint32(0) / 1000, crew: [], foes: [], shots: [] };
      let o = 4;
      const b1 = () => v.getUint8(o++), b2 = () => { o += 2; return v.getUint16(o - 2); };
      const y = b1(), x = b2(), on = b1();
      f.train = y ? { y: y - 1, x: x / 100 - 20, on: !!on } : null;
      f.place = b1();
      for (let n = b1(); n--;) f.crew.push({ x: b2() / 1000, y: b2() / 1000, a: (b1() / 256) * TAU, hp: b1() / 255, f: b1(), gun: GUNS[b1()], g: b1(), up: b1() / 255, jump: b1(), down: b1() / 10, spin: b1() / 40 });
      for (let n = b2(); n--;) f.foes.push({ id: b2(), k: FOE_KINDS[b1()], x: b2() / 1000, y: b2() / 1000, a: (b1() / 256) * TAU, hp: b1() / 255, f: b1(), g: b1(), tr: TRAIT_KINDS[b1() - 1] ?? null, size: b1() / 40 });
      for (let n = b1(); n--;) f.shots.push({ id: b2(), k: FLYING[b1()], x: b2() / 1000, y: b2() / 1000, a: (b1() / 256) * TAU });
      f.pet = b1() ? { x: b2() / 1000, y: b2() / 1000, a: (b1() / 256) * TAU, bites: b1() === 1 } : null;
      const gap = now() - f.t;
      ahead = ahead === null || Math.abs(gap - ahead) > 1 ? gap : gap < ahead ? gap : ahead + (gap - ahead) * 0.03;
      if (f.place !== ((W.place ?? 0) & 255)) return; // from before the move to another place
      frames.push(f);
      if (frames.length > 8) frames.shift();
      // Numbers that needn't be smooth
      f.crew.forEach((c, i) => {
        const P = W.crew[i];
        if (!P) return;
        Object.assign(P, { hp: c.hp * P.max, up: c.up, dead: !!(c.f & 2), down: c.f & 1 ? max(0.1, c.down) : 0, firing: !!(c.f & 4), rolling: !!(c.f & 8), held: !!(c.f & 16), carry: !!(c.f & 32), mending: c.f & 128 ? f.t : -9, flags: c.g, radio: !!(c.g & 16), lost: !!(c.g & 64), hurtNow: !!(c.g & 128), spin: c.spin });
        if (i !== you || W.t - gunAt > 0.5) P.gun = c.gun;
        if (i === you && (P.jump !== c.jump || P.fresh || P.held || P.dead)) { P.jump = c.jump; P.x = c.x; P.y = c.y; if (P.fresh) P.vx = P.vy = 0; P.fresh = false; }
      });
      W.train = f.train;
    },
    chose() { gunAt = W.t; }, // the page changed its own weapon, so the server's is out of date for a moment
    // Puts everyone where they were a moment ago.
    tick() {
      if (ahead === null || !frames.length) return;
      W.t = now() - ahead;
      const at = W.t - LATE;
      let n = frames.length - 1;
      while (n > 0 && frames[n].t > at) n--;
      const a = frames[n], b = frames[n + 1] ?? a, k = b === a ? 0 : max(0, min(1, (at - a.t) / (b.t - a.t))), mix = (p, q) => p + (q - p) * k, turn = (p, q) => { let d = (q - p) % TAU; if (d > PI) d -= TAU; if (d < -PI) d += TAU; return p + d * k; };
      b.crew.forEach((c, i) => { const P = W.crew[i], from = a.crew[i] ?? c; if (!P || i === you) return; const x = mix(from.x, c.x), y = mix(from.y, c.y); P.vx = b === a ? 0 : (c.x - from.x) / (b.t - a.t); P.vy = b === a ? 0 : (c.y - from.y) / (b.t - a.t); P.x = x; P.y = y; P.a = turn(from.a, c.a); });
      if (place !== b) {
        place = b;
        b.was = new Map(a.foes.map((z) => [z.id, z]));
        b.shotsWere = new Map(a.shots.map((z) => [z.id, z]));
        const seen = new Set();
        for (const z of b.foes) { seen.add(z.id); let o = foes.get(z.id); if (!o || o.k !== z.k) foes.set(z.id, (o = { id: z.id, k: z.k, max: 1, born: W.t })); if (o.hp > z.hp + 0.001) o.hurtAt = W.t; Object.assign(o, { hp: z.hp, tr: z.tr, size: z.size, r: FOES[z.k].r * z.size, under: !!(z.f & 1), still: !!(z.f & 2), air: z.f & 4 ? 1 : 0, hitAt: z.f & 8 ? W.t : o.hitAt, sing: !!(z.f & 16), dim: !!(z.f & 32), fallen: z.f & 64 ? 1 : 0, hunted: !!(z.f & 128), burn: z.g & 1, frozen: z.g & 2, chill: z.g & 4 ? 0.5 : 0, wet: z.g & 8, stun: z.g & 16, mark: z.g & 32 ? 1e9 : 0, wind: z.g & 64, fury: z.g & 128 ? 1e9 : 0, to: z }); }
        for (const id of foes.keys()) if (!seen.has(id)) foes.delete(id);
        W.foes = [...foes.values()];
        const flying = new Set();
        for (const q of b.shots) { flying.add(q.id); let o = shots.get(q.id); if (!o) shots.set(q.id, (o = { id: q.id, k: q.k, born: W.t })); o.to = q; o.a = q.a; }
        for (const id of shots.keys()) if (!flying.has(id)) shots.delete(id);
        W.shots = [...shots.values()];
      }
      for (const o of W.foes) { const q = o.to, from = b.was.get(o.id) ?? q, x = mix(from.x, q.x), y = mix(from.y, q.y); o.vx = b === a ? 0 : (q.x - from.x) / (b.t - a.t); o.vy = b === a ? 0 : (q.y - from.y) / (b.t - a.t); o.moved = Math.abs(o.vx) + Math.abs(o.vy) > 0.15; o.x = x; o.y = y; o.a = turn(from.a, q.a); }
      if (b.pet) { const from = a.pet ?? b.pet; W.pet = Object.assign(W.pet ?? {}, { x: mix(from.x, b.pet.x), y: mix(from.y, b.pet.y), a: turn(from.a, b.pet.a), ...(b.pet.bites && { bite: W.t }) }); } else W.pet = null;
      for (const o of W.shots) { const q = o.to, from = b.shotsWere.get(o.id) ?? q; o.x = mix(from.x, q.x); o.y = mix(from.y, q.y); }
      if (W.train) W.train.x += 0; // moves with each frame, which is fast enough to look right
      if (W.zones.some((z) => z.to < W.t - 1)) W.zones = W.zones.filter((z) => z.to >= W.t - 1);
    },
  };
  M.all(first, you);
  return M;
}
export { BUILDS };
