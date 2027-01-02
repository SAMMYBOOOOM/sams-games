// The computer players. Each look finds one of those still hidden by chance: big, clear ones early, small, faint
// ones late, as with people. think() is asked a few times a second and says what to do now, or null.
import { MOST, behind, hide } from "./hide.js";
import { CARDS, COST, DOGS, MAX, SIZES, TREATS, act, cost, has, left, target, tick } from "./rules.js";

// SKILL: chances a second to see one of middling difficulty. PACE: the most finds a second, however many there are.
// "me" is as quick as the person it plays against (Local.pace in session.js).
export const SKILL = { easy: 0.045, normal: 0.09, hard: 0.19, champion: 0.36 }, PACE = { easy: 0.42, normal: 0.75, hard: 1.25, champion: 2 };
export const SKILLS = Object.keys(SKILL), SLY = { easy: 0, normal: 0, hard: 1, champion: 1 }; // sly ones play their cards at once, and the best one first
const WORSE = { pack: 0.5, dark: 0.4, mirror: 0.6, mud: 0.55, malou: 0.75 };
export const quick = (h) => Math.max(0.1, (1.2 - h) ** 3 * 2); // how soon one of this difficulty is seen, compared with others
const BEST = ["treat", "whistle", "nose", "dark", "pack", "mud", "malou", "mirror", "coat", "squirrel"]; // in the order sly ones play them
// level may also be a number: a skill of its own

// How much easier or harder it is for p just now, because of the cards
export function ease(g, p, now) {
  let rate = 1;
  for (const k of Object.keys(WORSE)) if (has(g, p, k, now)) rate *= WORSE[k];
  if (has(g, p, "nose", now)) rate *= 1.7;
  if (has(g, p, "whistle", now)) rate *= 1.9;
  if (g.fx.some((f) => f.k === "squirrel" && f.by === p && now < f.until)) rate *= 1.9;
  return rate;
}
const most = (skill) => Math.min(2.4, 0.3 + skill * 5), REST = 0.7; // as PACE, for a skill of its own, and the seconds after each find
// In hide and seek the difference between the levels is smaller, as there is more time.
const slower = (skill) => 0.166 * skill ** 0.717;
// The skill of someone who found n. looks: [how much there was to see, for how many seconds], ...
export function measure(n, looks) {
  let low = 0.01, high = 1.2;
  for (let i = 0; i < 24; i++) { const s = Math.sqrt(low * high); let sum = 0; for (const [q, t] of looks) sum += q > 0 ? t / (1 / (s * q) + 1 / most(s) + REST) : 0; if (sum < n) low = s; else high = s; }
  return Math.round(low * 1000) / 1000;
}

export function think(g, p, level, now, dt, rnd, scene) {
  const mind = ((g.minds ??= {})[p] ??= { wait: 0 }), any = (l) => l[Math.floor(rnd() * l.length)], own = typeof level === "number", skill = (own ? level : SKILL[level]) * (mind.form ??= 0.88 + rnd() * 0.24), top = own ? most(level) : PACE[level], sly = own ? level > 0.12 : SLY[level];
  const look = (dogs, open, rate, by = skill, top2 = top) => { // which one is seen in this moment, if any
    const odds = dogs.map((d, i) => (open(i) ? by * rate * quick(d.h ?? 0.4) : 0)), sum = odds.reduce((a, b) => a + b, 0), pace = top2 * rate;
    if (rnd() > 1 - Math.exp((-sum / (1 + sum / pace)) * dt)) return -1;
    let r = rnd() * sum;
    return odds.findIndex((o) => (r -= o) < 0);
  };
  if (g.mode === "race") {
    if (g.phase !== "play" || now < g.stop[p]) return null;
    if (g.cards[p].length) {
      if (!mind.card) mind.card = now + (sly ? 500 + rnd() * 1300 : 900 + rnd() * 5000);
      else if (now >= mind.card) {
        mind.card = 0;
        const can = g.cards[p].map((c, i) => [c, i]).filter(([c]) => (CARDS[c].kind === "trick" ? target(g, p, now) >= 0 : !(sly && c === "coat" && has(g, p, "coat", now)))), [, i = -1] = (sly ? can.sort(([a], [b]) => BEST.indexOf(a) - BEST.indexOf(b))[0] : can[0]) ?? [];
        if (i >= 0) return { a: "card", i };
      }
    }
    const rate = ease(g, p, now);
    if (now < mind.wait) return null;
    if (has(g, p, "malou", now) && rnd() < 0.05 * dt && g.pic.decoys.length) { const c = any(g.pic.decoys); return { a: "tap", x: c.x, y: c.y }; }
    const i = look(g.pic.dogs, (k) => g.found[k] === null, rate);
    if (i < 0) return null;
    mind.wait = now + REST * 1000;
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
    const at = g.dogs.map((d, i) => (g.ran[i][p] && d.to) || d), decoys = g.hid.flatMap((h, own) => (own === p ? [] : h.decoys));
    if (decoys.length && rnd() < 0.012 * decoys.length * dt) { const c = any(decoys); return { a: "tap", x: c.x, y: c.y }; }
    const i = look(at, (k) => g.dogs[k].own !== p && g.got[k][p] === null, 1, slower(skill), 0.06 + 8.2 * slower(skill));
    if (i < 0) return null;
    mind.wait = now + 800;
    return { a: "tap", x: at[i].x, y: at[i].y };
  }
  // Together: it helps, but leaves plenty for the people
  if (g.phase !== "play" || now < mind.wait) return null;
  const i = look(g.pic.dogs, (k) => g.found[k] === null, 0.2);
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
  const good = { easy: 0, normal: 1, hard: 2, champion: 3 }[typeof level === "number" ? (level > 0.14 ? "hard" : "normal") : level], out = { dogs: [], decoys: [] }, places = [];
  let left = [5, 8, TREATS, TREATS][good];
  const pay = (n, chance) => left >= n && rnd() < chance && ((left -= n), true);
  const wish = Array.from({ length: DOGS }, () => ({ b: pay(COST.behind, [0.2, 0.5, 0.75, 0.9][good]) })).map((w) => { const s = pay(2, [0, 0.2, 0.4, 0.5][good]) ? 2 : pay(1, [0.4, 0.5, 0.6, 0.6][good]) ? 1 : 0; return { ...w, s, e: pay(COST.faint, good ? 0.3 : 0) ? 1 : 0 }; });
  const put = ({ s, e, b }) => {
    const [d] = hide(scene, rnd, { n: 1, size: [SIZES[s], SIZES[s]], by: e ? 0.088 : 0.13, near: places, solid: 0, peeks: 0, tucks: b ? 1 : 0 });
    if (!d) return false;
    const deep = d.u === undefined ? 0 : behind(scene, d).filter((o) => o.covered <= MOST).findIndex((o) => o.u === d.u) + 1; // found as the page would say it: behind how many things
    if (d.u !== undefined && (deep < 1 || deep > MAX.deep)) return false;
    places.push(d); out.dogs.push({ k: d.k, v: d.v, x: d.x, y: d.y, s, t: d.t ?? 0, f: d.f ?? 0, ...(e && { e: 1 }), ...(deep && { b: deep }) });
    return true;
  };
  for (const w of wish) if (!put(w)) put({ ...w, b: false });
  for (let k = 0; k < 20 && out.dogs.length < DOGS; k++) put({ s: 0 });
  left = Math.min(left, TREATS - cost(out));
  if (out.dogs.length && pay(COST.runs, 0.45)) out.dogs[0].r = 1;
  while (left >= COST.malou && out.decoys.length < MAX.malou) { const [d] = hide(scene, rnd, { n: 1, size: [100, 100], near: places, solid: 0, peeks: 0 }); left -= COST.malou; if (!d) continue; places.push(d); out.decoys.push({ v: d.v % 3, x: d.x, y: d.y, t: 0, f: d.f ?? 0 }); }
  return out;
}
