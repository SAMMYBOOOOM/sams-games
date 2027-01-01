// The computer players. Each look finds one of those still hidden by chance: big, clear ones early, small, faint
// ones late, as with people. think() is asked a few times a second and says what to do now, or null.
import { hide } from "./hide.js";
import { CARDS, COST, DOGS, MAX, SIZES, TREATS, act, has, left, target, tick } from "./rules.js";

export const SKILL = { easy: 0.03, normal: 0.05, hard: 0.085 }, PACE = { easy: 0.32, normal: 0.5, hard: 0.8 }; // chances a second to see one of middling difficulty, and the most finds a second, however many there are
const WORSE = { mist: 0.4, dark: 0.4, mirror: 0.6, mud: 0.55, malou: 0.75 };
const quick = (h) => Math.max(0.1, (1.2 - h) ** 3 * 2);

export function think(g, p, level, now, dt, rnd, scene) {
  const mind = ((g.minds ??= {})[p] ??= { wait: 0 }), any = (l) => l[Math.floor(rnd() * l.length)], skill = SKILL[level] * (mind.form ??= 0.85 + rnd() * 0.3);
  const look = (dogs, open, rate) => { // which one is seen in this moment, if any
    const odds = dogs.map((d, i) => (open(i) ? skill * rate * quick(d.h ?? 0.4) : 0)), sum = odds.reduce((a, b) => a + b, 0), pace = PACE[level] * rate;
    if (rnd() > 1 - Math.exp((-sum / (1 + sum / pace)) * dt)) return -1;
    let r = rnd() * sum;
    return odds.findIndex((o) => (r -= o) < 0);
  };
  if (g.mode === "race") {
    if (g.phase !== "play" || now < g.stop[p]) return null;
    if (g.cards[p].length) {
      if (!mind.card) mind.card = now + 900 + rnd() * 5000;
      else if (now >= mind.card) { mind.card = 0; const i = g.cards[p].findIndex((c) => CARDS[c].kind !== "trick" || target(g, p, now) >= 0); if (i >= 0) return { a: "card", i }; }
    }
    let rate = 1;
    for (const k of Object.keys(WORSE)) if (has(g, p, k, now)) rate *= WORSE[k];
    if (has(g, p, "nose", now)) rate *= 1.7;
    if (has(g, p, "whistle", now)) rate *= 1.9;
    if (g.fx.some((f) => f.k === "squirrel" && f.by === p && now < f.until)) rate *= 1.9;
    if (now < mind.wait) return null;
    if (has(g, p, "malou", now) && rnd() < 0.05 * dt && g.pic.decoys.length) { const c = any(g.pic.decoys); return { a: "tap", x: c.x, y: c.y }; }
    const i = look(g.pic.dogs, (k) => g.found[k] === null, rate);
    if (i < 0) return null;
    mind.wait = now + 700;
    return { a: "tap", x: g.pic.dogs[i].x, y: g.pic.dogs[i].y };
  }
  if (g.mode === "seek") {
    if (g.phase === "show") { if (g.went.includes(p)) return null; return { a: "go" }; }
    if (g.phase === "hide") {
      if (g.clean[p]) return null;
      if (mind.round !== g.round) { mind.round = g.round; mind.ready = now + 9000 + rnd() * 16000; }
      return now < mind.ready ? null : { a: "hide", plan: plan(scene(), level, rnd), done: true };
    }
    if (g.phase !== "seek" || now < g.stop[p] || now < mind.wait) return null;
    const at = g.dogs.map((d, i) => (g.ran[i][p] && d.to) || d), decoys = g.hid.flatMap((h, own) => (own === p ? [] : h.decoys)), fog = g.hid.flatMap((h, own) => (own === p ? [] : h.mist));
    if (decoys.length && rnd() < 0.012 * decoys.length * dt) { const c = any(decoys); return { a: "tap", x: c.x, y: c.y }; }
    const seen = at.map((d) => ({ ...d, h: Math.min(1, (d.h ?? 0.4) + (fog.some(([x, y]) => Math.hypot(x - d.x, y - d.y) < 170) ? 0.3 : 0)) })), i = look(seen, (k) => g.dogs[k].own !== p && g.got[k][p] === null, 0.6);
    if (i < 0) return null;
    mind.wait = now + 800;
    return { a: "tap", x: at[i].x, y: at[i].y };
  }
  // Together: it helps, but leaves plenty for the people
  if (g.phase !== "play" || now < mind.wait) return null;
  const i = look(g.pic.dogs, (k) => g.found[k] === null, 0.35);
  if (i < 0) return null;
  mind.wait = now + 2500;
  return { a: "tap", x: g.pic.dogs[i].x, y: g.pic.dogs[i].y };
}

// In hide and seek, once only computers are still busy, nobody has to wait for them: the rest happens at once.
export function hurry(g, bots, level, now, rnd, scene) {
  const people = [...Array(g.n).keys()].filter((p) => !bots.includes(p));
  if (g.mode !== "seek" || g.pass || !bots.length) return false;
  if (g.phase === "hide" && people.every((p) => g.clean[p])) { for (const p of bots) if (!g.clean[p]) Object.assign(((g.minds ??= {})[p] ??= { wait: 0 }), { round: g.round, ready: 0 }); return false; }
  if (g.phase !== "seek" || people.some((p) => left(g, p))) return false;
  let t = now;
  while (g.phase === "seek") { t += 250; for (const p of bots) { const m = g.phase === "seek" && think(g, p, level, t, 0.25, rnd, scene); if (m) act(g, p, m, t, scene); } tick(g, t, scene); }
  const ahead = t - now;
  g.started -= ahead; if (g.until) g.until -= ahead; if (g.ended) g.ended -= ahead;
  g.stop = g.stop.map((s) => Math.min(s, now)); g.misses = g.misses.map(() => []);
  for (const e of g.log) e.at = Math.min(e.at, now);
  for (const m of Object.values(g.minds)) m.wait = 0;
  return true;
}

// Five hiding places and some tricks for its treats
export function plan(scene, level, rnd) {
  const out = { dogs: [], mist: [], decoys: [] }, spend = { easy: 5, normal: 8, hard: TREATS }[level];
  let left = spend;
  const wish = Array.from({ length: DOGS }, () => { const s = Math.min(left >= 2 ? 2 : left, Math.floor(rnd() * (level === "easy" ? 2 : 3))); left -= COST.size[s]; const e = level !== "easy" && left >= COST.faint && rnd() < 0.3 ? 1 : 0; left -= e * COST.faint; return { s, e }; });
  const places = [];
  for (const { s, e } of wish) { const [d] = hide(scene, rnd, { n: 1, size: [SIZES[s], SIZES[s]], by: e ? 0.088 : 0.13, near: places, solid: 0, peeks: 0 }); if (d) { places.push(d); out.dogs.push({ k: d.k, v: d.v, x: d.x, y: d.y, s, t: d.t ?? 0, f: d.f ?? 0, ...(e && { e: 1 }) }); } }
  while (out.dogs.length < DOGS) { const [d] = hide(scene, rnd, { n: 1, size: [SIZES[0], SIZES[0]], near: places, solid: 0, peeks: 0 }); if (!d) break; places.push(d); out.dogs.push({ k: d.k, v: d.v, x: d.x, y: d.y, s: 0, t: d.t ?? 0, f: d.f ?? 0 }); }
  if (left >= COST.runs && rnd() < 0.4 && out.dogs.length) { out.dogs[0].r = 1; left -= COST.runs; }
  while (left >= COST.mist && out.mist.length < MAX.mist && rnd() < 0.6) { const d = out.dogs[out.mist.length + 1]; out.mist.push(rnd() < 0.5 ? [d.x, d.y] : [Math.round(300 + rnd() * 2000), Math.round(300 + rnd() * 1000)]); left -= COST.mist; }
  while (left >= COST.malou && out.decoys.length < MAX.malou) { const [d] = hide(scene, rnd, { n: 1, size: [100, 100], near: places, solid: 0, peeks: 0 }); left -= COST.malou; if (!d) continue; places.push(d); out.decoys.push({ v: d.v % 3, x: d.x, y: d.y, t: 0, f: d.f ?? 0 }); }
  return out;
}
