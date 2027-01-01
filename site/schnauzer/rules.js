// The rules, for the page, the computer players and the server. Times are in milliseconds and always passed in.
//   classic, together   find everyone in one picture. Alone, or with friends in the same picture
//   race                whoever taps one first gets it. Finding three brings a card with a trick or some help
//   seek                everybody hides five in the same picture, then looks for everybody else's
// act(g, p, m, now) does what player p asks and says whether anything changed. tick(g, now) is for when time runs
// out. view(g, p) is all that player p may know.
import { KINDS, VARIETY } from "./dogs.js";
import { check, hide, hit, map, touches } from "./hide.js";
import { rng } from "./pen.js";
import { H, W } from "./scenes.js";

export const MODES = ["race", "seek", "together"], MOST = 6, HEARTS = 5, HINTS = 3, EVERY = 5; // a hint more for every 5 found
const SLACK = 46, LOG = 14;
const say = (g, now, k, more = {}) => { g.log.push({ id: ++g.news, at: now, k, ...more }); if (g.log.length > LOG) g.log.shift(); };
const spot = (m) => Number.isFinite(m.x) && Number.isFinite(m.y) && [m.x, m.y, Math.min(SLACK, Math.max(0, +m.s || 0))];
// Tapping everywhere at once doesn't help: three wrong taps within 2.5 seconds and the paws need a rest.
function wrong(g, p, now, rest = 1500) { const l = (g.misses[p] = [...g.misses[p].filter((t) => now - t < 2500), now]); if (l.length >= 3) { g.misses[p] = []; g.stop[p] = now + rest; say(g, now, "tired", { p }); } }
const base = (mode, n, now) => ({ mode, n, began: now, news: 0, log: [], misses: Array.from({ length: n }, () => []), stop: Array(n).fill(0) });

// --- Classic and together ------------------------------------------------------------------------------------------------------
export function newCalm({ mode = "classic", pic, n = 1, hearts = false, free = false, now = 0 }) {
  return { ...base(mode, n, now), phase: "play", pic, found: pic.dogs.map(() => null), score: Array(n).fill(0), hearts: hearts ? HEARTS : null, free, hints: HINTS, used: 0, slips: 0, ring: null, spent: 0, last: now };
}
function calm(g, p, m, now) {
  if (g.phase !== "play") return false;
  if (m.a === "hint") {
    if (g.ring !== null || (!g.free && g.hints < 1)) return false;
    const open = g.pic.dogs.flatMap((d, i) => (g.found[i] === null ? [i] : []));
    // The one nearest to where the player is looking, so that the picture needn't jump about
    g.ring = open.sort((a, b) => { const far = (i) => Math.hypot(g.pic.dogs[i].x - (Number.isFinite(m.x) ? m.x : W / 2), g.pic.dogs[i].y - (Number.isFinite(m.y) ? m.y : H / 2)); return far(a) - far(b); })[0];
    if (!g.free) g.hints--;
    g.used++;
    say(g, now, "hint", { p, i: g.ring });
    return true;
  }
  if (m.a !== "tap" || !spot(m) || now < g.stop[p]) return false;
  const [x, y, slack] = spot(m), i = hit(g.pic.dogs, x, y, slack, (k) => g.found[k] === null);
  if (i >= 0) {
    g.found[i] = p; g.score[p]++; g.misses[p] = [];
    if (g.ring === i) g.ring = null;
    const count = g.found.filter((f) => f !== null).length, more = !g.free && count % EVERY === 0 && count < g.found.length;
    if (more) g.hints++;
    say(g, now, "found", { p, i, ...(more && { gift: 1 }) });
    if (count === g.found.length) { g.phase = "done"; g.won = true; g.ended = now; }
    return true;
  }
  if (g.pic.dogs.some((d, k) => g.found[k] !== null && touches(d, x, y, slack))) return false; // where one was: no harm done
  g.slips++;
  say(g, now, "miss", { p, x: Math.round(x), y: Math.round(y) });
  if (g.hearts !== null) { g.hearts--; if (g.hearts < 1) { g.phase = "done"; g.won = false; g.ended = now; } } else wrong(g, p, now, 1200);
  return true;
}

// --- The race ----------------------------------------------------------------------------------------------------------------------
export const COUNT = 3500, RACE = 150000, NEED = 3, HOLD = 2, LATE = 4, CALM = 4500; // LATE: the last four count double
// tricks go to the one in front, helps to oneself. ms: how long. w: how often it comes up
export const CARDS = {
  mist: { kind: "trick", ms: 9000, w: 1 }, dark: { kind: "trick", ms: 8000, w: 1 }, mirror: { kind: "trick", ms: 10000, w: 1 }, mud: { kind: "trick", ms: 11000, w: 1 }, malou: { kind: "trick", ms: 12000, w: 1 },
  nose: { kind: "help", ms: 6000, w: 1.1 }, whistle: { kind: "help", ms: 5000, w: 1.1 }, treat: { kind: "help", ms: 20000, w: 1 }, coat: { kind: "help", ms: 40000, w: 0.9 }, squirrel: { kind: "all", ms: 4000, w: 0.7 },
};
export const CARD_KINDS = Object.keys(CARDS);
export function newRace({ pic, n, powers = true, now = 0, seed = 1 }) {
  return { ...base("race", n, now), phase: "count", starts: now + COUNT, until: now + COUNT + RACE, pic: { ...pic, dogs: pic.dogs.map((d) => ({ ...d })), spare: [...(pic.spare ?? [])], decoys: pic.decoys ?? [] }, powers, seed, draws: 0, found: pic.dogs.map(() => null), score: Array(n).fill(0), many: Array(n).fill(0), charge: Array(n).fill(0), cards: Array.from({ length: n }, () => []), fx: [] };
}
const chance = (g) => rng((g.seed + ++g.draws * 7919) >>> 0)();
export const has = (g, p, k, now) => g.fx.find((f) => f.to === p && f.k === k && now < f.until);
function draw(g, p) {
  const place = g.score.filter((s) => s > g.score[p]).length / Math.max(1, g.n - 1), list = CARD_KINDS.map((k) => [k, CARDS[k].w * (CARDS[k].kind === "trick" ? 0.7 + place * 0.9 : 1) * (g.cards[p].includes(k) ? 0.2 : 1)]);
  let r = chance(g) * list.reduce((s, [, w]) => s + w, 0);
  return (list.find(([, w]) => (r -= w) <= 0) ?? list[0])[0];
}
function charge(g, p, by, now) { if (!g.powers) return; g.charge[p] += by; while (g.charge[p] >= NEED && g.cards[p].length < HOLD) { g.charge[p] -= NEED; const c = draw(g, p); g.cards[p].push(c); say(g, now, "card", { p, c }); } g.charge[p] = Math.min(g.charge[p], NEED); }
// Who a trick would go to: whoever is furthest ahead and isn't already in the middle of one
export function target(g, p, now) { const free = [...Array(g.n).keys()].filter((q) => q !== p && !g.fx.some((f) => f.to === q && CARDS[f.k].kind === "trick" && now < f.until + CALM)); return free.sort((a, b) => g.score[b] - g.score[a] || ((a + g.draws) % g.n) - ((b + g.draws) % g.n))[0] ?? -1; }
function race(g, p, m, now) {
  if (g.phase !== "play") return false;
  if (m.a === "card") {
    const c = g.cards[p][m.i];
    if (!Number.isInteger(m.i) || !c) return false;
    const { kind, ms } = CARDS[c], open = g.found.flatMap((f, i) => (f === null ? [i] : []));
    let to = p, d = null;
    if (kind === "trick") { to = target(g, p, now); if (to < 0) { say(g, now, "wait", { p }); return true; } }
    if (c === "squirrel" && !g.pic.spare.length) return false;
    g.cards[p].splice(m.i, 1);
    charge(g, p, 0, now);
    if (kind === "trick" && has(g, to, "coat", now)) { // it bounces back
      g.fx = g.fx.filter((f) => !(f.to === to && f.k === "coat"));
      say(g, now, "blocked", { p, to, c });
      if (!has(g, p, c, now)) g.fx.push({ k: c, to: p, by: to, from: now, until: now + ms, d });
      return true;
    }
    if (c === "treat") d = 2; // a point more for each of the next two
    if (c === "nose") { const i = open[Math.floor(chance(g) * open.length)], q = g.pic.dogs[i]; d = [Math.round(q.x + (chance(g) - 0.5) * 210), Math.round(q.y + (chance(g) - 0.5) * 210)]; }
    if (c === "whistle") { d = []; const l = [...open]; while (d.length < 4 && l.length) d.push(...l.splice(Math.floor(chance(g) * l.length), 1)); }
    if (c === "squirrel") { d = []; const l = [...open]; while (d.length < 3 && l.length && g.pic.spare.length) { const i = l.splice(Math.floor(chance(g) * l.length), 1)[0], old = g.pic.dogs[i]; g.pic.dogs[i] = g.pic.spare.shift(); g.pic.spare.push(old); d.push(i); } }
    g.fx.push({ k: c, to, by: p, from: now, until: now + ms, d });
    say(g, now, "used", { p, to, c, ...(c === "squirrel" && { d }) });
    return true;
  }
  if (m.a !== "tap" || !spot(m) || now < g.stop[p]) return false;
  const [x, y, slack] = spot(m), i = hit(g.pic.dogs, x, y, slack, (k) => g.found[k] === null);
  if (i < 0) {
    if (has(g, p, "malou", now) && hit(g.pic.decoys, x, y, slack) >= 0) { g.stop[p] = now + 2000; say(g, now, "fooled", { p, x: Math.round(x), y: Math.round(y) }); return true; }
    if (g.pic.dogs.some((d, k) => g.found[k] !== null && touches(d, x, y, slack))) return false;
    say(g, now, "miss", { p, x: Math.round(x), y: Math.round(y) }); wrong(g, p, now);
    return true;
  }
  const left = g.found.filter((f) => f === null).length, treat = has(g, p, "treat", now), worth = (left <= LATE ? 2 : 1) + (treat ? 1 : 0);
  if (treat && --treat.d < 1) treat.until = now;
  g.found[i] = p; g.score[p] += worth; g.many[p]++; g.misses[p] = [];
  say(g, now, "found", { p, i, worth });
  charge(g, p, Math.max(...g.score) - g.score[p] >= 2 ? 2 : 1, now);
  if (left === 1) finish(g, now);
  return true;
}
function finish(g, now) { g.phase = "done"; g.ended = now; const best = Math.max(...g.score); g.winners = g.score.flatMap((s, p) => (s === best ? [p] : [])); say(g, now, "over"); }

// --- Hide and seek ------------------------------------------------------------------------------------------------------------------
export const DOGS = 5, TREATS = 10, SIZES = [128, 100, 78], COST = { size: [0, 1, 2], faint: 1, runs: 2, mist: 2, malou: 1 }, MAX = { runs: 2, mist: 2, malou: 3 }, FOG = 175; // FOG: how far a patch of mist reaches
export const TIMES = { hide: 120000, show: 16000, find: (k) => Math.min(120000, 35000 + 6000 * k) };
export const ROUNDS = [1, 3, 5];
export const cost = (plan) => (plan.dogs ?? []).reduce((n, d) => n + (COST.size[d?.s] ?? 0) + (d?.e ? COST.faint : 0) + (d?.r ? COST.runs : 0), 0) + (plan.mist ?? []).length * COST.mist + (plan.decoys ?? []).length * COST.malou;
const number = (v, low, high) => Number.isFinite(v) && v >= low && v <= high;
// What a player chose, checked. Returns { dogs, mist, decoys }, or { why, at } for the first thing that is wrong.
export function settle(scene, plan, { whole = true } = {}) {
  const { dogs = [], mist = [], decoys = [] } = plan ?? {}, out = { dogs: [], mist: [], decoys: [] };
  if (![dogs, mist, decoys].every(Array.isArray) || dogs.length > DOGS || mist.length > MAX.mist || decoys.length > MAX.malou || dogs.filter((d) => d?.r).length > MAX.runs || (whole && dogs.length < DOGS)) return { why: "count" };
  if (cost(plan) > TREATS) return { why: "treats" };
  for (const [at, d] of dogs.entries()) {
    if (!d || !KINDS.includes(d.k) || ![0, 1, 2].includes(d.s) || !number(d.x, 0, W) || !number(d.y, 0, H) || !number(d.t ?? 0, -180, 180)) return { why: "count" };
    const r = check(scene, { k: d.k, v: Number.isInteger(d.v) && d.v >= 0 && d.v < VARIETY ? d.v : 0, x: d.x, y: d.y, z: SIZES[d.s], t: Math.round(d.t ?? 0), f: d.f ? 1 : 0 }, { faint: !!d.e, near: out.dogs });
    if (!r.dog) return { why: r.why, at };
    out.dogs.push({ ...r.dog, ...(d.r && { r: 1 }) });
  }
  for (const d of decoys) { if (!d || !number(d.x, 0, W) || !number(d.y, 0, H)) return { why: "count" }; const r = check(scene, { k: "malou", v: number(d.v ?? 0, 0, 2) ? Math.floor(d.v ?? 0) : 0, x: d.x, y: d.y, z: 100, t: Math.round(number(d.t ?? 0, -180, 180) ? d.t ?? 0 : 0), f: d.f ? 1 : 0 }, { near: [...out.dogs, ...out.decoys] }); if (!r.dog) return { why: r.why, malou: 1 }; out.decoys.push(r.dog); }
  for (const q of mist) { if (!Array.isArray(q) || !number(q[0], 0, W) || !number(q[1], 0, H)) return { why: "count" }; out.mist.push([Math.round(q[0]), Math.round(q[1])]); }
  return out;
}
// places: [place, seed] for each round. pass: one device goes round, so only one player acts at a time.
export function newSeek({ n, places, now = 0, seed = 1, pass = false }) {
  const g = { ...base("seek", n, now), places, rounds: places.length, round: 0, pass, seed, score: Array(n).fill(0), took: Array(n).fill(0) };
  hiding(g, now);
  return g;
}
function hiding(g, now) { Object.assign(g, { phase: g.pass ? "cover" : "hide", turn: 0, then: "hide", started: now, until: g.pass ? null : now + TIMES.hide, hid: Array(g.n).fill(null), dogs: [], got: [], ran: [], clean: Array(g.n).fill(false) }); [g.place, g.seedNow] = g.places[g.round]; }
function seeking(g, scene, now) {
  // Anyone who ran out of time has the rest hidden for them, in the plainest way.
  for (let p = 0; p < g.n; p++) if ((g.hid[p]?.dogs.length ?? 0) < DOGS) { const mine = g.hid[p] ?? { dogs: [], mist: [], decoys: [] }; mine.dogs.push(...hide(scene, rng(g.seed + p * 31 + g.round * 977), { n: DOGS - mine.dogs.length, size: [SIZES[0], SIZES[0]], near: mine.dogs, solid: 0 })); g.hid[p] = mine; }
  g.dogs = g.hid.flatMap(({ dogs }, own) => dogs.map((d) => ({ ...d, own })));
  const near = g.dogs.slice();
  for (const d of g.dogs) if (d.r) { const [to] = hide(scene, rng(g.seed + g.round * 977 + Math.round(d.x * 7 + d.y)), { n: 1, size: [d.z, d.z], near, solid: 0, peeks: 0 }); if (to) { d.to = to; near.push(to); } }
  g.got = g.dogs.map(() => Array(g.n).fill(null)); g.ran = g.dogs.map(() => Array(g.n).fill(false)); g.clean = Array(g.n).fill(false);
  const ms = TIMES.find(g.dogs.length - DOGS);
  Object.assign(g, { phase: g.pass ? "cover" : "seek", then: "seek", turn: 0, started: now, limit: ms, until: g.pass ? null : now + ms });
  say(g, now, "seek");
}
export const left = (g, p) => g.dogs.reduce((k, d, i) => k + (d.own !== p && g.got[i][p] === null ? 1 : 0), 0);
// From here on what each one is worth is known: two points to whoever found it, or else two to whoever hid it.
function showing(g, now) {
  const now1 = Array(g.n).fill(0);
  g.dogs.forEach((d, i) => { for (let p = 0; p < g.n; p++) if (p !== d.own) now1[g.got[i][p] !== null ? p : d.own] += 2; });
  g.gain = now1; g.score = g.score.map((s, p) => s + now1[p]);
  Object.assign(g, { phase: g.round + 1 < g.rounds ? "show" : "done", started: now, until: g.round + 1 < g.rounds && !g.pass ? now + TIMES.show : null, went: [] });
  if (g.phase === "done") { const best = Math.max(...g.score), first = g.score.flatMap((s, p) => (s === best ? [p] : [])), fast = Math.min(...first.map((p) => g.took[p])); g.winners = first.filter((p) => g.took[p] === fast); g.ended = now; say(g, now, "over"); } else say(g, now, "show");
}
function seek(g, p, m, now, scene) {
  const mine = g.pass ? g.turn === p : true;
  if (g.phase === "cover") { if (m.a !== "go" || !mine) return false; g.phase = g.then; g.started = now; g.until = now + (g.then === "hide" ? TIMES.hide : g.limit); return true; }
  if (g.phase === "show") { if (m.a !== "go" || g.went.includes(p)) return false; g.went.push(p); if (g.pass) next(g, now); return true; }
  if (g.phase === "hide" && mine) {
    if (m.a !== "hide" || (g.hid[p] && g.clean[p])) return false;
    const r = settle(scene(), m.plan, { whole: m.done === true });
    if (r.why) { g.why = { p, ...r }; return false; }
    g.hid[p] = r;
    if (m.done === true) { g.clean[p] = true; say(g, now, "ready", { p }); if (g.pass) turn(g, now, scene); else if (g.clean.every(Boolean)) seeking(g, scene(), now); }
    return true;
  }
  if (g.phase !== "seek" || !mine || m.a !== "tap" || !spot(m) || now < g.stop[p] || !left(g, p)) return false;
  const [x, y, slack] = spot(m), at = (i) => (g.ran[i][p] && g.dogs[i].to) || g.dogs[i], shown = g.dogs.map((_, i) => at(i)), i = hit(shown, x, y, slack, (k) => g.dogs[k].own !== p && g.got[k][p] === null);
  if (i < 0) {
    const decoy = g.hid.some(({ decoys }, own) => own !== p && hit(decoys, x, y, slack) >= 0);
    if (decoy) { g.stop[p] = now + 2500; say(g, now, "fooled", { p, x: Math.round(x), y: Math.round(y) }); return true; }
    if (shown.some((d, k) => (g.dogs[k].own === p || g.got[k][p] !== null) && touches(d, x, y, slack))) return false;
    say(g, now, "miss", { p, x: Math.round(x), y: Math.round(y) }); wrong(g, p, now);
    return true;
  }
  g.misses[p] = [];
  if (g.dogs[i].to && !g.ran[i][p]) { g.ran[i][p] = true; say(g, now, "ran", { p, i }); return true; }
  g.got[i][p] = now - g.started;
  say(g, now, "found", { p, i });
  if (!left(g, p)) { g.took[p] += now - g.started; say(g, now, "all", { p }); if (g.pass) turn(g, now, scene); else if ([...Array(g.n).keys()].every((q) => !left(g, q))) showing(g, now); }
  return true;
}
function turn(g, now, scene) { // with one device: whose turn is next, or what follows
  if (++g.turn < g.n) { g.phase = "cover"; g.until = null; return; }
  if (g.then === "hide") seeking(g, scene(), now); else showing(g, now);
}
function next(g, now) { g.round++; hiding(g, now); say(g, now, "round"); }

// --- For everything above ---------------------------------------------------------------------------------------------------------------
export const act = (g, p, m, now, scene) => (!m || typeof m !== "object" ? false : g.mode === "race" ? race(g, p, m, now) : g.mode === "seek" ? seek(g, p, m, now, scene) : calm(g, p, m, now));
// Returns whether anything changed.
export function tick(g, now, scene) {
  if (g.mode === "race") {
    if (g.phase === "count" && now >= g.starts) { g.phase = "play"; g.fed = now; return true; }
    if (g.phase !== "play") return false;
    if (now >= g.until) { finish(g, now); return true; }
    const before = g.fx.length; g.fx = g.fx.filter((f) => now < f.until + CALM + 500);
    if (now - g.fed >= 20000) { g.fed = now; for (let p = 0; p < g.n; p++) charge(g, p, 1, now); return g.powers; } // something for whoever can't find any
    return g.fx.length !== before;
  }
  if (g.mode !== "seek" || g.until === null || now < g.until) return false;
  if (g.phase === "hide") { if (g.pass) turn(g, now, scene); else seeking(g, scene(), now); return true; }
  if (g.phase === "seek") { for (let p = 0; p < g.n; p++) if (left(g, p) && (!g.pass || g.turn === p)) g.took[p] += now - g.started; if (g.pass) turn(g, now, scene); else showing(g, now); return true; }
  if (g.phase === "show") { next(g, now); return true; }
  return false;
}
// In the show, everyone who is there may want to go on sooner. who: the players to wait for
export function goOn(g, who, now) { if (g.mode !== "seek" || g.phase !== "show" || !who.every((p) => g.went.includes(p))) return false; next(g, now); return true; }

const plain = ({ k, v, x, y, z, t, f, i, b }) => ({ k, v, x, y, z, ...(t && { t }), ...(f && { f }), i, ...(b && { b }) });
export function view(g, p) {
  const all = { mode: g.mode, n: g.n, you: p, phase: g.phase, news: g.news, log: g.log.filter((e) => e.p === p || !["miss", "fooled", "ran", "tired", "wait"].includes(e.k)).map((e) => (e.k === "card" && e.p !== p ? { ...e, c: undefined } : g.mode === "seek" && e.k === "found" && e.p !== p ? { ...e, i: undefined } : e)), stop: g.stop[p], score: g.score, began: g.began, ended: g.ended ?? null, winners: g.winners ?? null };
  if (g.mode === "race") {
    const { place, seed, style, dogs, decoys } = g.pic, fooled = g.fx.some((f) => f.to === p && f.k === "malou");
    return { ...all, pic: { place, seed, style, dogs: dogs.map(plain) }, decoys: fooled ? decoys.map(plain) : [], starts: g.starts, until: g.until, found: g.found, many: g.many, powers: g.powers, charge: g.charge[p], cards: g.cards[p], held: g.cards.map((c) => c.length), fx: g.fx.map((f) => (f.to === p || f.by === p ? { ...f, ...(f.to !== p && { d: null }) } : { k: f.k, to: f.to, by: f.by, from: f.from, until: f.until })) };
  }
  if (g.mode === "seek") {
    const out = { ...all, pic: { place: g.place, seed: g.seedNow }, round: g.round, rounds: g.rounds, started: g.started, until: g.until, pass: g.pass, turn: g.turn, then: g.then };
    if (g.phase === "hide" || (g.phase === "cover" && g.then === "hide")) return { ...out, ready: g.clean, mine: g.phase === "hide" ? g.hid[p] : null };
    const open = g.phase === "show" || g.phase === "done";
    if (open) return { ...out, gain: g.gain, took: g.took, went: g.went, all: g.dogs.map((d, i) => ({ ...plain(d), own: d.own, by: g.got[i].flatMap((t, q) => (t !== null ? [q] : [])) })), decoys: g.hid.flatMap((h, own) => h.decoys.map((c) => ({ ...plain(c), own }))) };
    return { ...out, left: Array.from({ length: g.n }, (_, q) => left(g, q)), total: g.dogs.length - DOGS, ...(g.phase === "seek" && { dogs: g.dogs.flatMap((d, i) => (d.own === p ? [] : [{ id: i, ...plain((g.ran[i][p] && d.to) || d), ...(g.got[i][p] !== null && { got: 1, own: d.own }) }])), own: g.dogs.flatMap((d) => (d.own === p ? [plain(d)] : [])), mist: g.hid.flatMap((h, own) => (own === p ? [] : h.mist)), decoys: g.hid.flatMap((h, own) => (own === p ? [] : h.decoys.map(plain))) }) };
  }
  return { ...all, pic: { place: g.pic.place, seed: g.pic.seed, style: g.pic.style, level: g.pic.level, dogs: g.pic.dogs.map(plain) }, found: g.found, won: g.won ?? null, hearts: g.hearts, free: g.free, hints: g.hints, used: g.used, slips: g.slips, ring: g.ring };
}
export { map };
