// The computer players, for every way to play. They see only what a player in their seat may see (view), and answer one
// question at a time. skill: 0 to 1. No page code.
import { LISTS } from "./board.js";
import { COLOURS, SETS, bestColour, card, check, fullSets, isFull, isStreet, loose, payable, rentOf, wealth, wish } from "./deal.js";
import { N, SIDE, SPECIAL, TOP, TRICKS, buildable, hutCost as duckHut, mod, pair, price as duckPrice, reach, rent as duckRent, richest, sideOf, toward, worth as duckWorth } from "./duck.js";
import { BAIL, canBuild, canLift, canPawn, canSell, canTrade, cheatList, floors, fullSet, goal, groupOf, hutCost, liftCost, owned, rent, rents, spaces, stops } from "./rules.js";

const keep = (v, a, b) => Math.min(b, Math.max(a, v));
export const SKILL = { easy: 0.2, normal: 0.5, hard: 0.8, champion: 1 };
// How much they care about what. Found by letting them play against each other (scripts/tune-rent.mjs)
export const CARE = {
  board: { keep: 1, mean: 3, most: 0.28, full: 0.5, shop: 400, part: 0.05, share: 0.05, rival: 0.9, ride: 200, works: 130, bid: 0.72, left: 0.75, offer: 1.08, yes: 15, grudge: 0.12, stay: 18, tall: 70, grow: 90, floor: 150 },
  cards: { full: 20, lay: 7, more: 1.5, cash: 2.5, rent: 1.3, twice: 1.9, breaker: 22, sly: 1, forced: 1, collect: 1.4, party: 1.3, go: 9, hut: 6, heist: 1, crash: 6, supersly: 4, tax: 1.8, luck: 7, debt: 4, unfair: 1.2, nope: 1, stop: 2 },
  duck: { buy: 45, pair: 60, block: 25, hut: 0.55, rent: 0.15, eaten: 1.1, trick: 38, bell: 55, glue: 34, bread: 30, spare: 100 },
};
const TOWER = { board: { ...CARE.board, keep: 0.5, ride: 250, left: 0.57, offer: 1.14, grudge: 0.07, tall: 62, floor: 500 } };
let C = CARE;
export function decide(v, p, skill = 0.5, chance = Math.random, care = v.mode === "tower" ? TOWER : CARE) { C = care; return v.mode === "duck" ? plan(v, p, skill, chance) : v.mode === "deal" || v.mode === "mercy" ? cards(v, p, skill, chance) : BOARD[v.ask.kind](v, p, skill, chance); }

// --- On the board ---------------------------------------------------------------------------------------------------------------------------
const cash = (v, q) => v.players[q].cash ?? 600, living = (v) => v.players.map((_, q) => q).filter((q) => !v.players[q].out);
// What a whole colour earns in the rounds that are left: how often the others land there, with about three huts on each
const setWorth = (v, i) => { const left = v.opts.rounds ? Math.max(0, v.opts.rounds - v.round - 2) : 14; return left * (living(v).length - 1) * 0.029 * groupOf(v, i).reduce((a, j) => a + rents(spaces(v)[j].price)[3], 0) * C.board.full; };
// What a street is worth to someone: more if it finishes a colour, or stops somebody else from finishing one
function value(v, p, i, skill) {
  const s = spaces(v)[i]; if (s.kind === "ride") return C.board.ride + owned(v, p, (q) => q.kind === "ride").length * 60; if (s.kind === "works") return C.board.works + owned(v, p, (q) => q.kind === "works").length * 50; if (s.kind === "brand") return s.tall * (C.board.tall + C.board.grow * (floors(v, p) / goal(v))) + 10;
  const g = groupOf(v, i).filter((j) => j !== i), mine = g.filter((j) => v.owner[j] === p).length, free = g.filter((j) => v.owner[j] === undefined).length, rival = living(v).some((q) => q !== p && g.every((j) => v.owner[j] === q)); const all = setWorth(v, i) * (0.25 + 0.75 * skill);
  return s.price * (mine || free ? 1 : 0.85) + (mine === g.length ? all : (all * C.board.part * (mine + 1) * (free + mine === g.length ? 1 : 0.35))) + (rival ? (all / (living(v).length - 1)) * C.board.rival * skill : 0);
}
const danger = (v, p) => { let most = 0, sum = 0; spaces(v).forEach((s, i) => { const o = v.owner[i]; if (o !== undefined && o !== p && !v.mort[i]) { const r = rent(v, i); most = Math.max(most, r); sum += r; } }); return { most, mean: sum / spaces(v).length }; };
const reserve = (v, p, skill) => { const d = danger(v, p); return keep(60 + d.mean * C.board.mean + d.most * C.board.most, 60, 700) * C.board.keep; };
function improve(v, p, skill, chance) { // the next hut, or a loan paid back
  if (chance() < (1 - skill) ** 2 * 0.9) return null; const spare = cash(v, p) - reserve(v, p, skill) - 260 * (1 - skill) ** 2 - C.board.shop * skill * (spaces(v).filter((s, i) => s.price && s.kind !== "bill" && v.owner[i] === undefined).length / 28); let best = null; spaces(v).forEach((s, i) => { if (v.owner[i] !== p) return; if (canBuild(v, p, i) && hutCost(v, i) <= spare) { const n = v.built[i] ?? 0, t = s.kind === "street" ? rents(s.price) : [50, 100], up = (t[n + 1] - t[n]) / hutCost(v, i) + chance() * (1 - skill); if (!best || up > best.up) best = { up, m: { build: i } }; } });
  if (best) return best.m; const loan = spaces(v).map((_, i) => i).filter((i) => canLift(v, p, i) && liftCost(v, p, i) <= spare - 150 * (1 - skill)).sort((a, b) => fullSet(v, p, b) - fullSet(v, p, a) || spaces(v)[b].price - spaces(v)[a].price)[0]; return loan !== undefined ? { lift: loan } : null;
}
const gainOf = (v, p, get, lose, skill) => { // how much better off someone is after streets change hands
  const w = { ...v, owner: { ...v.owner } }, sum = (q) => owned(q, p).reduce((a, i) => a + spaces(q)[i].price * (q.mort[i] ? 0.5 : 1) + (spaces(q)[i].kind === "ride" ? 20 * owned(q, p, (x) => x.kind === "ride").length : 0) + (spaces(q)[i].group && fullSet(q, p, i) ? (setWorth(q, i) / groupOf(q, i).length) * (0.25 + 0.75 * skill) : 0), 0), before = sum(v); for (const i of get) w.owner[i] = p; for (const i of lose) w.owner[i] = -1; return sum(w) - before;
};
const duel = (v) => (living(v).length === 2 ? 1 : C.board.share); // with only two, what helps the other one hurts
function propose(v, p, skill, chance) { // a street that finishes a colour, for money, and for a street that helps the other too
  const list = spaces(v), wants = list.flatMap((s, i) => { const o = v.owner[i]; if (v.no?.[`${p}>${o}`] > v.round - 4) return []; return s.group && o !== undefined && o !== p && canTrade(v, o, i) && groupOf(v, i).every((j) => j === i || v.owner[j] === p) ? [i] : []; }); if (!wants.length) return null; const i = wants[Math.floor(chance() * wants.length)], to = v.owner[i], mine = list.flatMap((s, j) => (canTrade(v, p, j) && s.group !== list[i].group ? [j] : []));
  let best = null; for (const j of [null, ...mine]) { const give = j === null ? [] : [j], forThem = gainOf(v, to, give, [i], 0.6), ask = Math.max(0, Math.ceil((-forThem * (C.board.offer + chance() * 0.15)) / 10) * 10), good = gainOf(v, p, [i], give, skill) - ask - (duel(v) * skill * Math.max(0, forThem + ask)) / (living(v).length - 1); if (ask <= cash(v, p) - reserve(v, p, skill) * 0.6 && good > 40 && (!best || good > best.good)) best = { good, give, ask }; }
  return best && (best.ask || best.give.length) ? { offer: { to, give: { cash: best.ask, list: best.give, free: 0 }, want: { cash: 0, list: [i], free: 0 } } } : null;
}
const SHY = { easy: 0.1, normal: 0.2, hard: 0.24, champion: 0.24 };
function own(v, p, skill, chance) { // what can be done in one's own turn besides rolling
  if (v.mode === "tower") return null; const c = v.mode === "sticky" ? cheatList(v, p, v.ask.kind).filter((k) => k !== "dice") : []; if (c.length && chance() < (SHY[v.level] ?? 0.2) * 0.55) return { cheat: c.includes("hut") ? "hut" : c.includes("swipe") ? "swipe" : c[Math.floor(chance() * c.length)] };
  const up = improve(v, p, skill, chance); if (up) return up; if (v.offers === 0 && chance() < 0.15 + skill * 0.25) return propose(v, p, skill, chance); return null;
}
const BOARD = {
  roll(v, p, skill, chance) {
    const w = v.players[p], small = own(v, p, skill, chance); if (small) return small; if (v.mode === "big" && w.tickets && chance() < 0.5) { const risk = danger(v, p).mean, best = stops(v, p).map((i) => { const o = v.owner[i], s = spaces(v)[i]; return { i, g: o === undefined && s.price && s.kind !== "bill" && w.cash > s.price ? value(v, p, i, skill) * 0.4 : o !== undefined && o !== p ? -rent(v, i) : s.kind === "caught" || s.kind === "bill" ? -150 : 0 }; }).sort((a, b) => b.g - a.g)[0]; if (best && best.g > 40 - risk) return { ticket: best.i }; }
    if (v.mode === "sticky" && cheatList(v, p, "roll").includes("dice") && chance() < (SHY[v.level] ?? 0.2) * 0.3) return { go: true, nudge: [-2, -1, 1, 2][Math.floor(chance() * 4)] }; return { go: true };
  },
  jail(v, p, skill, chance) { const w = v.players[p], bail = BAIL[v.mode], free = spaces(v).filter((s, i) => s.price && s.kind !== "bill" && v.owner[i] === undefined).length, leave = v.mode === "tower" || free > 6 || danger(v, p).mean < C.board.stay || chance() > skill; const small = own(v, p, skill, chance); if (small) return small; if (leave && w.free) return { card: true }; if (leave && w.cash >= bail + 80) return { pay: true }; return { go: true }; },
  end(v, p, skill, chance) { if (v.mode === "tower") return v.players[p].cash >= 400 + (floors(v, p) + 1 >= goal(v) ? 0 : C.board.floor + 250 * chance() * (1 - skill)) ? { floor: true } : { go: true }; return own(v, p, skill, chance) ?? { go: true }; },
  buy(v, p, skill, chance) { const { i } = v.ask, s = spaces(v)[i], left = v.players[p].cash - s.price, w = value(v, p, i, skill); const richer = Math.max(0, ...living(v).filter((q) => q !== p).map((q) => cash(v, q)));
    if (v.mode !== "tower" && v.opts.auction && skill > 0.7 && left >= 0 && richer < s.price * 0.8 && v.players[p].cash > richer + 40) return { yes: false }; // nobody can outbid them: the auction is cheaper
    if (chance() < (1 - skill) ** 2 * 0.6) return { yes: chance() < 0.5 }; return { yes: left >= (v.mode === "tower" ? 0 : Math.min(reserve(v, p, skill), 260 - 180 * skill) * (w > s.price * 1.5 ? 0.1 : C.board.left)) }; },
  bid(v, p, skill, chance) { const { i } = v.ask, w = value(v, p, i, skill) * (C.board.bid + 0.3 * chance() + (1 - skill) * (chance() - 0.5) * 0.3) * (0.45 + 0.55 * Math.min(1, skill * 2)), most = v.players[p].cash - (v.mode === "tower" ? 50 : Math.min(200, reserve(v, p, skill)) * 0.6 * (1.1 - skill)); return { bid: Math.max(0, Math.floor(Math.min(w, most) / 5) * 5) }; },
  rent(v, p, skill, chance) { return { pay: !(chance() < (v.ask.n > 150 ? 0.4 : v.ask.n > 40 ? 0.18 : 0.06)) }; },
  gift() { return { take: "ticket" }; },
  debt(v, p) { const l = spaces(v).map((_, i) => i), alone = l.filter((i) => canPawn(v, p, i)).sort((a, b) => fullSet(v, p, a) - fullSet(v, p, b) || spaces(v)[a].price - spaces(v)[b].price), huts = l.filter((i) => canSell(v, p, i)).sort((a, b) => hutCost(v, a) - hutCost(v, b)), first = alone.find((i) => !spaces(v)[i].group || !fullSet(v, p, i)); return first !== undefined ? { pawn: first } : huts.length ? { sell: huts[0] } : alone.length ? { pawn: alone[0] } : { quit: true }; },
  deal(v, p, skill, chance) { const o = v.ask.offer, mine = gainOf(v, p, o.give.list, o.want.list, skill) + o.give.cash - o.want.cash + (o.give.free - o.want.free) * 45, theirs = gainOf(v, o.p, o.want.list, o.give.list, skill) + o.want.cash - o.give.cash; return { yes: mine > C.board.yes - (1 - skill) ** 2 * 200 * chance() + (Math.max(0, theirs) * skill * duel(v)) / (living(v).length - 1) }; },
  suspect(v, p, skill, chance) { // a walk that doesn't fit the dice gives somebody away, to whoever counts
    const q = v.ask.p, from = v.log.findLastIndex((e) => e.k === "turn" && e.p === q), l = v.log.slice(from), r = l.find((e) => e.k === "roll"), w = l.find((e) => e.k === "walk"), odd = r && w && !r.swap && w.way.length !== r.d[0] + r.d[1], built = l.some((e) => e.k === "pay" && e.why === "rent" && e.to === p && e.fake); if ((odd && chance() < 0.25 + skill * 0.6) || built) return { call: true }; return { call: chance() < 0.16 + skill * 0.16 };
  },
  target(v, p) { const { list, what } = v.ask, l = [...list].sort((a, b) => (v.towers[b].at(-1).tall - v.towers[a].at(-1).tall) * 2 + floors(v, b) - floors(v, a)); if (what === "swap" && v.ask.may && v.towers[l[0]].at(-1).tall <= v.towers[p].at(-1).tall) return { no: true }; return { who: l[0] }; },
};

// --- The Landlord Is a Duck ----------------------------------------------------------------------------------------------------------------------
const duckBonus = (v, i) => { const t = [0.3, 0.7, 1.2, 1.9], n = v.built[i] ?? 0; return LISTS.duck[i].price * (t[n + 1] - t[n]) * (pair(v, i).every((j) => v.owner[j] === v.owner[i]) ? 1.5 : 1); };
function plan(v, p, skill, chance) {
  const w = v.players[p], others = v.players.map((_, q) => q).filter((q) => q !== p), rich = richest(v, v.duck.rider === null ? [] : [v.duck.rider]), tiny = v.event === "tiny", legs = v.event === "zoomies" ? 2 : 1; let best = null;
  const ends = (target) => { let at = v.duck.at; const way = []; for (let k = 0; k < reach(v) * legs && at !== target; k++) { at = mod(at + toward(at, target)); way.push(at); } return { at, way }; };
  const landing = (to, paint) => { // what it is worth to end up there
    const s = LISTS.duck[to], o = v.owner[to]; let g = 0; if (v.duck.egg?.at === to) g += v.duck.egg.n; if (to !== SIDE) g += 30 * others.filter((q) => v.players[q].at === to).length * 0.5; if (s.kind === "bell") g += C.duck.bell; if (s.kind === "nap") g += 40; if (s.kind === "caught") g -= 60;
    if (["street", "ride"].includes(s.kind)) { const c = s.kind === "ride" ? 150 * (v.event === "sale" ? 0.5 : 1) : duckPrice(v, to), left = (v.opts.rounds - v.round) / v.opts.rounds, mate = pair(v, to).filter((j) => j !== to); if (o === undefined) { if (w.cash >= c) g += (s.price ?? 150) - c + C.duck.buy * left + (mate.length && mate.every((j) => v.owner[j] === p) ? C.duck.pair : 0) + (mate.some((j) => v.owner[j] !== undefined && v.owner[j] !== p) ? C.duck.block * skill : 0); } else if (o === p) { if (s.kind === "street" && (v.built[to] ?? 0) < TOP && w.cash >= duckHut(to)) g += s.price * C.duck.hut * left; } else if (paint && !v.built[to]) g += s.price * 1.4; else g -= duckRent(v, to) * (1 + C.duck.rent * skill); }
    if (v.event === "special" && sideOf(to) === v.side) g += { suck: -80, push: -35, rise: 0 }[SPECIAL[v.place]]; if (v.event === "rain" && to % SIDE === 0) g += 70; return g;
  };
  const options = [null]; for (const k of w.tricks) { const T = TRICKS[k]; if (k === "rocket") { for (let i = 0; i < N; i++) options.push({ k, space: i }); } else if (k === "bread") { for (const q of others) options.push({ k, space: v.players[q].at }); } else if (T.need === "who") options.push(...others.map((who) => ({ k, who }))); else options.push({ k }); }
  for (const step of [...w.hand].sort((a, b) => a - b)) for (const trick of options) {
    const dir = v.event === "backwards" ? -1 : 1, n = step * (trick?.k === "boots" ? 2 : 1), to = trick?.k === "rocket" ? trick.space : mod(w.at + dir * n); let g = landing(to, trick?.k === "paint"); if (trick?.k !== "rocket" && dir > 0 && w.at + n >= N) g += 120;
    const target = trick?.k === "bread" ? trick.space : rich === p ? to : v.players[rich].at, d = ends(target), eaten = !tiny && v.duck.rider !== p && (d.at === to ? 0.75 : d.way.includes(to) && legs === 2 ? 0.25 : Math.abs(mod(d.at - to + 14) - 14) <= 1 ? 0.12 : 0), bite = Math.max(40, w.cash * 0.2); if (trick?.k !== "umbrella") g -= eaten * bite * skill * C.duck.eaten;
    if (trick) { g -= C.duck.trick; if (trick.k === "umbrella") g += eaten * bite * 1.1; if (trick.k === "magnet") g += others.filter((q) => { const m = mod(v.players[q].at - w.at); return m > 0 && m < n; }).length * 50; if (trick.k === "glue") g += trick.who === rich ? C.duck.glue : 12; if (trick.k === "bread") g += trick.space === v.players[rich]?.at && rich !== p ? C.duck.bread : rich === p ? 45 * skill : 8; if (trick.k === "swap") g += 0.7 * (landing(mod(v.players[trick.who].at + 3)) - landing(to)) + (rich === p ? 18 : 0); if (trick.k === "boots") g += 0; if (v.round === v.opts.rounds) g += 30; }
    g += (chance() - 0.5) * (6 + (1 - skill) ** 2 * 330); g -= step === 6 && w.hand.length > 3 ? 4 : 0; if (!best || g > best.g) best = { g, step, trick };
  }
  const m = { step: best.step, buy: true }, mine = LISTS.duck.flatMap((s, i) => (buildable(v, p, i) && w.cash - duckHut(i) >= C.duck.spare && v.opts.rounds - v.round > 1 + (1 - skill) * 0 ? [i] : []));
  if (mine.length && chance() > (1 - skill) ** 2) m.build = mine.sort((a, b) => duckBonus(v, b) / duckHut(b) - duckBonus(v, a) / duckHut(a))[0]; if (best.trick) m.trick = best.trick; if (v.duck.rider === p) m.ride = others.sort((a, b) => duckWorth(v, b) - duckWorth(v, a))[0]; return m;
}

// --- Cards ---------------------------------------------------------------------------------------------------------------------------------------
const clear = (v, p, id) => { const s = v.players[p].sets.find((t) => t.cards.includes(id)); return s ? (isFull(v, s) ? 9 : s.cards.length * 1.2) + card(v, id).v * 0.4 : card(v, id).v * 0.8; }; // how much giving a card away hurts
export function payWith(v, p, n) { // enough, and no more than needed
  const l = payable(v, p).sort((a, b) => clear(v, p, a) - clear(v, p, b)), out = []; let sum = 0; for (const id of l) { if (sum >= n) break; out.push(id); sum += card(v, id).v; } for (const id of [...out].sort((a, b) => clear(v, p, b) - clear(v, p, a))) if (sum - card(v, id).v >= n) { out.splice(out.indexOf(id), 1); sum -= card(v, id).v; } return out;
}
const handWorth = (v, p, id) => { const k = card(v, id); return { nope: 9, breaker: 9, again: 4, supersly: 7, yoink: 7, sly: 6, forced: 5, crash: 7, luck: 5, rent: 4 + (v.players[p].sets.some((t) => k.c?.includes(t.c)) ? 2 : 0), rent1: 5, cash: 1 + k.v * 0.5, street: 7, wild: 8, any: 9 }[k.k] ?? 4; };
function cards(v, p, skill, chance) {
  const w = v.players[p], a = v.ask, rivals = v.players.map((_, q) => q).filter((q) => q !== p), lead = (q) => fullSets(v, q) * 10 + wealth(v, q) * 0.4 + v.players[q].sets.length;
  if (a.kind === "pay") return { cards: payWith(v, p, a.n) }; if (a.kind === "drop") return { cards: [...w.hand].sort((x, y) => handWorth(v, p, x) - handWorth(v, p, y)).slice(0, a.n) }; if (a.kind === "repay") return { card: [...w.hand].sort((x, y) => handWorth(v, p, x) - handWorth(v, p, y))[0] };
  if (a.kind === "nope") { const me = p === a.q, n = a.more?.n ?? 0, bad = { breaker: 1, supersly: 0.9, repo: 0.95, crash: 0.55, sly: 0.65, forced: 0.5, unfair: wealth(v, p) > 6 ? 0.6 : 0, yoink: 0.8, pay: n >= 5 ? 0.75 : n >= 3 ? 0.3 : 0.05, tax: 0.5, luck: 0.5, heist: 0.1, forcedebt: 0.25 }[a.what] ?? 0.3, close = fullSets(v, a.p) >= 2 ? 0.3 : 0; return { no: chance() < (me ? keep(bad * C.cards.nope + close, 0, 1) : bad * 0.7) * (0.45 + 0.55 * skill) + (1 - skill) * 0.1 }; }
  const list = [], add = (g, m) => list.push({ g: g + (chance() - 0.5) * (0.3 + (1 - skill) ** 2 * 34), m }), mine = fullSets(v, p), twice = w.hand.find((id) => card(v, id).k === "twice"), rich = (f) => rivals.filter(f).sort((x, y) => lead(y) - lead(x))[0];
  for (const id of w.hand) { const k = card(v, id), use = (g, m = {}) => { if (check(v, p, id, m)) add(g, { use: id, ...m }); };
    if (isStreet(v, id)) { const cs = k.k === "street" ? [k.c] : k.c.filter((c) => w.sets.some((t) => t.c === c && t.cards.length < SETS[c].size)); for (const c of cs.length ? cs : [bestColour(v, p, id)]) { const t = w.sets.find((q) => q.c === c && q.cards.length < SETS[c].size), full = t && t.cards.length + 1 === SETS[c].size; add(full ? C.cards.full + (mine === 2 ? 50 : 0) : C.cards.lay + (t?.cards.length ?? 0) * C.cards.more - (k.k === "any" && !t ? 6 : 0), { lay: id, c }); } continue; }
    if (k.k === "cash") { add(C.cards.cash + Math.min(3, k.v * 0.4) + (w.bank.length < 2 ? 3 : 0), { bank: id }); continue; } add(w.hand.length > 6 ? 1 : -1 - handWorth(v, p, id) * 0.3, { bank: id });
    switch (k.k) {
      case "rent": case "rent1": { const t = [...w.sets].filter((t) => k.c.includes(t.c)).sort((x, y) => rentOf(v, y) - rentOf(v, x))[0]; if (!t) break; const n = rentOf(v, t) * k.x, got = (k.k === "rent" ? rivals : [rich((q) => wealth(v, q) > 0) ?? rivals[0]]).reduce((s, q) => s + Math.min(n, wealth(v, q)), 0), who = k.k === "rent1" ? { who: rich((q) => wealth(v, q) > 0) ?? rivals[0] } : {}; use(got * C.cards.rent, { c: t.c, ...who }); if (twice !== undefined && v.left >= 2 && n >= 3) use(got * C.cards.twice, { c: t.c, ...who, twice }); break; }
      case "breaker": for (const q of rivals) for (const t of v.players[q].sets) if (isFull(v, t)) use(C.cards.breaker + (mine === 2 ? 60 : 0) + (fullSets(v, q) === 2 ? 15 : 0) + SETS[t.c].rent.at(-1), { who: q, card: t.cards[0] }); break;
      case "sly": case "forced": for (const q of rivals) for (const x of loose(v, q)) { const g = wish(v, p, x), m = k.k === "sly" ? undefined : loose(v, p).sort((s, t) => wish(v, p, s) - wish(v, p, t)).find((y) => y !== undefined && !w.sets.find((t) => t.cards.includes(y) && t.c === bestColour(v, p, x))); if (k.k === "sly") use(g * C.cards.sly + (g >= 9 ? 8 + (mine === 2 ? 50 : 0) : 0), { who: q, card: x }); else if (m !== undefined) use(g * C.cards.forced - 3 + (g >= 9 ? 7 + (mine === 2 ? 50 : 0) : 0), { who: q, card: x, mine: m }); } break;
      case "collect": case "yoink": { const q = rich((q) => wealth(v, q) >= 3) ?? rich(() => true); use(Math.min(k.k === "yoink" ? 10 : 5, wealth(v, q)) * C.cards.collect, { who: q }); break; } case "party": use(rivals.reduce((s, q) => s + Math.min(2, wealth(v, q)), 0) * C.cards.party); break; case "go": use(C.cards.go); break; case "gogo": use(Math.max(0, 8 - w.hand.length) * 2.2); break; case "again": use(v.left === 1 ? 9 : 0.5); break;
      case "hut": case "hotel": case "shack": for (const t of w.sets) use(k.k === "shack" ? 3.5 + t.cards.length : C.cards.hut, { home: t.cards[0] }); break; case "heist": use(rivals.reduce((s, q) => s + Math.min(3, Math.max(0, ...v.players[q].bank.map((x) => card(v, x).v))), 0) * C.cards.heist); break; case "crash": use(rivals.filter((q) => v.players[q].sets.length).length * C.cards.crash + (rivals.some((q) => fullSets(v, q) >= 2) ? 10 : 0)); break;
      case "supersly": for (const c of COLOURS) { const n = rivals.reduce((s, q) => s + v.players[q].sets.flatMap((t) => t.cards).filter((x) => (card(v, x).k === "street" ? card(v, x).c === c : card(v, x).c.includes(c))).length, 0), have = w.sets.find((t) => t.c === c)?.cards.length ?? 0; if (n) use(n * C.cards.supersly + (n + have >= SETS[c].size ? 9 + (mine === 2 ? 50 : 0) : 0), { c }); } break;
      case "repo": { const q = rich((q) => v.players[q].sets.length > 1); if (q !== undefined) use(4 + fullSets(v, q) * 9, { who: q }); break; } case "tax": { const q = rich((q) => v.players[q].bank.length > 1); if (q !== undefined) use(v.players[q].bank.length * C.cards.tax, { who: q }); break; } case "luck": use(C.cards.luck, { who: rich((q) => v.players[q].hand.length) ?? rivals[0], kind: ["street", "action", "cash"][Math.floor(chance() * 2.2)] }); break; case "forcedebt": use(C.cards.debt, { who: rich(() => true) }); break;
      case "unfair": { const sum = (q) => v.players[q].bank.reduce((s, x) => s + card(v, x).v, 0), q = [...rivals].sort((x, y) => sum(y) - sum(x))[0]; use((sum(q) - sum(p)) * C.cards.unfair, { who: q }); break; }
    } }
  if (mine < 3) for (const t of w.sets) for (const id of t.cards) { const k = card(v, id); if (!["wild", "any"].includes(k.k) || isFull(v, t)) continue; for (const c of k.c) { const o = w.sets.find((q) => q !== t && q.c === c && q.cards.length === SETS[c].size - 1); if (o && c !== t.c) add(40, { shift: id, c }); } }
  list.sort((x, y) => y.g - x.g); return list.length && (list[0].g > C.cards.stop || w.hand.length > 7 && list[0].g > -3) ? list[0].m : { end: true };
}
