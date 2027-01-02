// The Landlord Is a Duck: our own way to play. Nobody waits for a turn. Everyone secretly picks a step card and perhaps a
// trick, and then it all happens at once: guests bump into each other, and the landlord, a giant duck, stomps after
// whoever is richest, flattens huts, swallows guests and lays golden eggs. Nobody can go out. No page code.
import { ask, first, mix, random, say, upTo, whole } from "./core.js";
import { DUCK } from "./board.js";

export const N = DUCK.length, SIDE = N / 4, CASH = 500, PAYDAY = 120, TOP = 3, HUNGER = 0.2, HAND = [1, 2, 3, 4, 5, 6];
// need: what has to be chosen with it. In the order they work
export const TRICKS = { bread: { need: "space" }, rocket: { need: "space" }, glue: { need: "who" }, boots: {}, umbrella: {}, magnet: {}, paint: {}, swap: { need: "who" } };
export const EVENTS = ["rain", "double", "holiday", "zoomies", "tiny", "chairs", "quake", "sale", "backwards", "special", "special"];
// What a place does when it goes wrong on one side of the board. push: guests slide on. suck: their money goes into the duck's egg. rise: huts grow
export const SPECIAL = { house: "suck", seaside: "push", snow: "push", sweets: "rise", moon: "suck" };
export const price = (S, i) => Math.round(DUCK[i].price * (S.event === "sale" ? 0.5 : 1)), hutCost = (i) => DUCK[i].price / 2;
export const pair = (S, i) => DUCK.flatMap((s, j) => (s.group ? s.group === DUCK[i].group : s.kind === "ride" && s.kind === DUCK[i].kind && j === i) ? [j] : []);
export const rent = (S, i) => { const o = S.owner[i]; if (o === undefined || S.event === "holiday") return 0; const s = DUCK[i], r = s.kind === "ride" ? 30 * 2 ** (DUCK.filter((q, j) => q.kind === "ride" && S.owner[j] === o).length - 1) : Math.round(s.price * [0.3, 0.7, 1.2, 1.9][S.built[i] ?? 0] * (pair(S, i).every((j) => S.owner[j] === o) ? 1.5 : 1)); return r * (S.event === "double" ? 2 : 1); };
export const worth = (S, p) => S.players[p].cash + DUCK.reduce((a, s, i) => a + (S.owner[i] === p ? (s.kind === "ride" ? 150 : s.price) + (S.built[i] ?? 0) * hutCost(i) : 0), 0);
export const richest = (S, not = []) => S.players.map((_, p) => p).filter((p) => !not.includes(p)).sort((a, b) => worth(S, b) - worth(S, a) || a - b)[0];
export const buildable = (S, p, i) => whole(i, 0, N - 1) && DUCK[i].kind === "street" && S.owner[i] === p && (S.built[i] ?? 0) < TOP && S.players[p].cash >= hutCost(i); // one hut a round, on any street of your own
export const reach = (S) => 4 + Math.floor(S.round / 3); // how far the duck walks
export const mod = (v) => ((v % N) + N) % N;
export const toward = (from, to) => { const d = mod(to - from); return d <= N / 2 ? 1 : -1; };
export const sideOf = (i) => Math.floor(i / SIDE);

export function newGame({ players, seed = Math.floor(Math.random() * 2 ** 31), ...o }) {
  const S = { mode: "duck", seed: seed | 0, n: 0, log: [], asks: 0, ask: null, todo: [], phase: "play", round: 0, opts: { rounds: [6, 10, 14].includes(o.rounds) ? o.rounds : 10 }, level: o.level ?? "normal", speed: o.speed ?? "normal", timer: o.timer ?? false, place: o.place ?? "house", light: o.light ?? "day", owner: {}, built: {}, event: null, side: null, players: players.map((w) => ({ guest: w.guest, cash: CASH, at: 0, hand: [...HAND], tricks: [], swallowed: 0 })), duck: { at: N / 2, size: 1, belly: 0, egg: null, rider: null } };
  for (const w of S.players) w.tricks = mix(S, Object.keys(TRICKS)).slice(0, 2); S.bag = mix(S, [...new Set(EVENTS)]); say(S, "begin", { p: 0 }); S.todo = [{ do: "dawn" }]; run(S); return S;
}
export function run(S) { let n = 0; while (S.phase === "play" && !S.ask && S.todo.length) { if (n++ > 400) throw new Error("The duck goes round in circles"); const t = S.todo.shift(); DO[t.do](S, t); } }
const gain = (S, p) => { const w = S.players[p]; if (w.tricks.length >= 3) { w.cash += 40; return say(S, "salary", { p, n: 40, why: "full" }); } const t = Object.keys(TRICKS)[upTo(S, 8)]; w.tricks.push(t); say(S, "trick", { p, t }); };
const pay = (S, p, to, n, why, at) => { const w = S.players[p], k = Math.min(w.cash, n); w.cash -= k; if (to === "duck") S.duck.belly += k; else if (to !== null) S.players[to].cash += k; say(S, "pay", { p, to, n: k, why, at, short: k < n }); };
const up = (S, p, i) => { S.players[p].cash -= hutCost(i); S.built[i] = (S.built[i] ?? 0) + 1; say(S, "build", { p, at: i, n: S.built[i] }); };
const DO = {
  dawn(S) { // what is coming is told before anyone chooses
    if (S.round >= S.opts.rounds) { const places = S.players.map(() => 0); S.players.map((_, p) => p).sort((a, b) => worth(S, b) - worth(S, a)).forEach((p, i) => { places[p] = i + 1; }); S.phase = "over"; S.result = { places, worth: S.players.map((_, p) => worth(S, p)), why: "time" }; return say(S, "over", { ...S.result }); }
    S.round++; const last = S.round === S.opts.rounds; if (!S.bag.length) S.bag = mix(S, [...new Set(EVENTS)]); S.event = S.round === 1 ? "sale" : last ? "zoomies" : S.bag.shift(); S.side = S.event === "special" ? upTo(S, 4) : null; S.duck.size = 1 + 0.12 * (S.round - 1) + (last ? 0.5 : 0);
    const order = S.players.map((_, p) => p).sort((a, b) => worth(S, a) - worth(S, b)); S.duck.rider = S.round > 1 && S.players.length > 2 && !last ? order[0] : null; say(S, "dawn", { n: S.round, last, event: S.event, side: S.side, rider: S.duck.rider, size: S.duck.size }); if (S.round > 1) gain(S, order[0]); S.target = richest(S, S.duck.rider === null ? [] : [S.duck.rider]); ask(S, "plan", S.players.map((_, p) => p), { plans: {} });
  },
  go(S, { plans }) {
    S.plans = plans; const all = S.players.map((_, p) => p), tie = all.map(() => random(S)), safe = []; for (const p of all) { const m = plans[p], w = S.players[p]; if (m.trick) { w.tricks.splice(w.tricks.indexOf(m.trick.k), 1); if (m.trick.k === "umbrella") safe.push(p); } } S.safe = safe;
    const order = all.sort((a, b) => plans[a].step - plans[b].step || tie[a] - tie[b]); for (const p of order) { const w = S.players[p]; w.hand = w.hand.filter((n) => n !== plans[p].step); if (!w.hand.length) w.hand = [...HAND]; }
    say(S, "plans", { list: order.map((p) => ({ p, step: plans[p].step, trick: plans[p].trick })) }); for (const p of order) if (plans[p].build !== undefined) up(S, p, plans[p].build); const stuck = order.filter((q) => order.some((p) => plans[p].trick?.k === "glue" && plans[p].trick.who === q) && !safe.includes(q)); for (const q of stuck) say(S, "glued", { p: q });
    first(S, ...order.map((p) => ({ do: "step", p, glued: stuck.includes(p) })), { do: "duck" }, { do: "event" }, { do: "dawn" });
  },
  step(S, { p, glued }) {
    const w = S.players[p], m = S.plans[p], k = m.trick?.k; if (k === "rocket") { w.at = m.trick.space; say(S, "fly", { p, to: w.at }); return first(S, { do: "land", p }); }
    let n = m.step * (k === "boots" ? 2 : 1); if (glued) n = 1; const dir = S.event === "backwards" ? -1 : 1, way = Array.from({ length: n }, (_, i) => mod(w.at + dir * (i + 1))); w.at = way.at(-1); say(S, "walk", { p, way }); if (dir > 0 && way.includes(0)) { w.cash += PAYDAY; say(S, "salary", { p, n: PAYDAY }); }
    if (k === "magnet") for (const [q, o] of S.players.entries()) if (q !== p && way.slice(0, -1).includes(o.at) && !S.safe.includes(q)) pay(S, q, p, 60, "magnet"); first(S, { do: "land", p });
  },
  land(S, { p }) {
    const w = S.players[p], m = S.plans[p]; if (m.trick?.k === "swap" && !m.did) { m.did = true; const q = m.trick.who, o = S.players[q]; if (!S.safe.includes(q) && o.at !== w.at) { [w.at, o.at] = [o.at, w.at]; say(S, "swap", { p, q }); } }
    for (const [q, o] of S.players.entries()) if (q !== p && o.at === w.at && w.at !== SIDE) { pay(S, q, p, 30, "bump"); o.at = mod(o.at + 1); say(S, "bump", { p, q, to: o.at }); }
    const i = w.at, s = DUCK[i], o = S.owner[i]; if (S.duck.egg && S.duck.egg.at === i) { w.cash += S.duck.egg.n; say(S, "egg", { p, n: S.duck.egg.n, at: i }); S.duck.egg = null; }
    if (s.kind === "bell") return gain(S, p); if (s.kind === "nap") { w.cash += 40; return say(S, "salary", { p, n: 40, why: "nap" }); } if (s.kind === "caught") { pay(S, p, "duck", 60, "caught", i); return; } if (!["street", "ride"].includes(s.kind)) return;
    const cost = s.kind === "ride" ? 150 * (S.event === "sale" ? 0.5 : 1) : price(S, i); if (o === undefined) { if (m.buy && w.cash >= cost) { w.cash -= cost; S.owner[i] = p; say(S, "buy", { p, at: i, n: cost }); } return; }
    if (o === p) { const c = hutCost(i); if (s.kind === "street" && m.buy && w.cash >= c && (S.built[i] ?? 0) < TOP) up(S, p, i); return; }
    if (m.trick?.k === "paint" && !S.built[i] && !S.safe.includes(o)) { S.owner[i] = p; say(S, "paint", { p, q: o, at: i }); return; } const n = rent(S, i); if (n) pay(S, p, o, n, "rent", i); else say(S, "free", { p, i, why: "holiday" });
  },
  duck(S) { // bread comes first, then whoever rides, then the richest
    const D = S.duck, breads = S.players.flatMap((_, p) => (S.plans[p].trick?.k === "bread" ? [S.plans[p].trick.space] : [])), ride = D.rider !== null ? S.plans[D.rider]?.ride : undefined, goal = breads.length ? breads[upTo(S, breads.length)] : S.players[ride ?? richest(S, D.rider === null ? [] : [D.rider])].at, why = breads.length ? "bread" : ride !== undefined ? "ride" : "rich";
    const legs = S.event === "zoomies" ? 2 : 1; for (let l = 0; l < legs; l++) { const to = l ? S.players[richest(S, S.safe)]?.at ?? goal : goal; this.stomp(S, to, l ? "rich" : why); } if (S.round === S.opts.rounds) return; // after the last round nobody is left to find an egg
    if (D.belly > 0) { const at = D.at; D.egg = D.egg && D.egg.at !== at ? { at, n: D.egg.n + D.belly } : { at, n: (D.egg?.n ?? 0) + D.belly }; say(S, "lay", { at, n: D.egg.n }); D.belly = 0; }
  },
  stomp(S, goal, why) {
    const D = S.duck, dir = toward(D.at, goal), way = [], flat = [], tiny = S.event === "tiny"; for (let k = 0; k < reach(S) && D.at !== goal; k++) { D.at = mod(D.at + dir); way.push(D.at); if (!tiny && S.built[D.at] > 0) { S.built[D.at]--; flat.push({ at: D.at, n: S.built[D.at] }); } } say(S, "stomp", { way, flat, why, goal }); if (tiny) return;
    const meal = S.players.flatMap((w, p) => (w.at === D.at && p !== D.rider ? [p] : [])); for (const p of meal) { if (S.safe.includes(p)) { say(S, "shield", { p }); continue; } const w = S.players[p], n = Math.max(Math.min(w.cash, 40), Math.round(w.cash * HUNGER)); w.cash -= n; D.belly += n; w.swallowed++; say(S, "swallow", { p, n }); do w.at = upTo(S, N); while (w.at === D.at); say(S, "spit", { p, to: w.at }); }
  },
  event(S) {
    const e = S.event, all = S.players.map((_, p) => p); if (e === "rain") { say(S, "rain", {}); for (const p of all) { const n = S.players[p].at % SIDE ? 50 : 120; S.players[p].cash += n; say(S, "salary", { p, n, why: "rain" }); } }
    if (e === "chairs") { const spots = S.players.map((w) => w.at); S.players.forEach((w, p) => { w.at = spots[(p + 1) % spots.length]; }); say(S, "chairs", { at: S.players.map((w) => w.at) }); }
    if (e === "quake") { const best = Math.max(0, ...Object.values(S.built)), flat = Object.keys(S.built).map(Number).filter((i) => best && S.built[i] === best); for (const i of flat) S.built[i]--; say(S, "quake", { flat: flat.map((at) => ({ at, n: S.built[at] })) }); }
    if (e === "special") { const kind = SPECIAL[S.place] ?? "suck", on = all.filter((p) => sideOf(S.players[p].at) === S.side && !S.safe.includes(p)); say(S, "special", { kind, side: S.side, on });
      if (kind === "suck") { for (const p of on) pay(S, p, "duck", 80, "suck"); if (S.duck.belly) { S.duck.egg = { at: S.duck.egg?.at ?? S.duck.at, n: (S.duck.egg?.n ?? 0) + S.duck.belly }; S.duck.belly = 0; say(S, "lay", { at: S.duck.egg.at, n: S.duck.egg.n }); } }
      if (kind === "push") for (const p of on) { const w = S.players[p], way = [1, 2, 3].map((k) => mod(w.at + k)); w.at = way[2]; say(S, "walk", { p, way, slide: true }); pay(S, p, "duck", 20, "wet"); }
      if (kind === "rise") { const up = DUCK.flatMap((s, i) => (sideOf(i) === S.side && s.kind === "street" && S.owner[i] !== undefined && (S.built[i] ?? 0) < TOP ? [i] : [])); for (const i of up) { S.built[i] = (S.built[i] ?? 0) + 1; say(S, "build", { p: S.owner[i], at: i, n: S.built[i], why: "rise" }); } } }
    S.duck.belly && (S.duck.egg = { at: S.duck.egg?.at ?? S.duck.at, n: (S.duck.egg?.n ?? 0) + S.duck.belly }, S.duck.belly = 0, say(S, "lay", { at: S.duck.egg.at, n: S.duck.egg.n }));
  },
};
export const allowed = (S, p, m) => { // is this a plan that can be carried out?
  const w = S.players[p]; if (!w.hand.includes(m.step)) return false; if (m.trick) { const t = m.trick, T = TRICKS[t.k]; if (!T || !w.tricks.includes(t.k)) return false; if (T.need === "space" && !whole(t.space, 0, N - 1)) return false; if (T.need === "who" && (!whole(t.who, 0, S.players.length - 1) || t.who === p)) return false; } if (m.build !== undefined && m.build !== null && !buildable(S, p, m.build)) return false; return m.ride === undefined || m.ride === null || (S.duck.rider === p && whole(m.ride, 0, S.players.length - 1) && m.ride !== p);
};
export function act(S, p, m) {
  const a = S.ask; if (S.phase !== "play" || a?.kind !== "plan" || !a.who.includes(p) || a.done.includes(p) || !m || !allowed(S, p, m)) return false;
  a.plans[p] = { step: m.step, buy: m.buy !== false, ...(m.trick ? { trick: { k: m.trick.k, ...(TRICKS[m.trick.k].need === "space" ? { space: m.trick.space } : TRICKS[m.trick.k].need === "who" ? { who: m.trick.who } : {}) } } : {}), ...(Number.isInteger(m.build) ? { build: m.build } : {}), ...(Number.isInteger(m.ride) ? { ride: m.ride } : {}) }; a.done.push(p); if (a.done.length === a.who.length) { const { plans } = a; S.ask = null; first(S, { do: "go", plans }); run(S); } return true;
}
export function view(S, p, since = -1) { const { seed, todo, bag, plans, safe, ...rest } = S, v = structuredClone(rest); v.me = p; v.log = v.log.filter((e) => e.i > since); if (v.ask?.plans) v.ask.plans = v.ask.plans[p] ? { [p]: v.ask.plans[p] } : {}; v.players.forEach((w, q) => { if (q !== p) w.tricks = w.tricks.length; }); return v; }
