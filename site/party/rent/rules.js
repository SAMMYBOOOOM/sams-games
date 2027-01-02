// The rules of the four ways to play on the board that come from Monopoly: Classic, Big Town (after Mega), Sticky Fingers
// (after Cheaters) and Tower Race (after Empire). No page code. See docs/rent.md for where they differ from the official rules.
import { after, again, alive, ask, die, first, mix, random, say, upTo, whole } from "./core.js";
import { LISTS } from "./board.js";

export const START = { classic: 1500, big: 2500, sticky: 1500, tower: 800 }, SALARY = 200, BAIL = { classic: 50, big: 50, sticky: 50, tower: 100 };
export const CHEATS = ["bank", "dice", "dodge", "hut", "swipe", "salary", "pocket", "deed"]; // five of them are possible in each game
export const FINE = 100, WRONG = 100; // what a cheat pays whoever caught them, and what a wrong call costs
export const GOAL = { 2: 18, 3: 15, 4: 13, 5: 11, 6: 10 }; // how many floors win Tower Race
export const POWERS = { banana: "rent", ice: "bills", toast: "jail", egg: "huts", cactus: "spikes", sock: "loans", boba: "payday", bao: "bail", roll: "again", balloon: "rides", duck: "works", pudding: "cards" };
// What is on the cards. cash: from the bank, or to it. each: from every other player. to: go there. step: move so far
export const BELL = [{ to: "start" }, { to: "chair" }, { to: "shoe" }, { to: "crystal" }, { to: "vacuum" }, { next: "ride" }, { next: "ride" }, { next: "works" }, { cash: 50 }, { cash: 150 }, { step: -3 }, { jail: 1 }, { free: 1 }, { repair: [25, 100] }, { cash: -15 }, { each: -50 }];
export const POST = [{ to: "start" }, { cash: 200 }, { cash: -50 }, { cash: 50 }, { free: 1 }, { jail: 1 }, { each: 10 }, { cash: 100 }, { cash: 20 }, { cash: 100 }, { cash: -100 }, { cash: -50 }, { cash: 25 }, { repair: [40, 115] }, { cash: 10 }, { cash: 100 }];
export const SNEAK = [{ cash: 200 }, { cash: 300 }, { each: 50 }, { knock: 1 }, { knock: 1 }, { steal: 1 }, { steal: 1 }, { swap: 1 }, { swap: 1 }, { guard: 1 }, { guard: 1 }, { free: 1 }, { gift: 1 }, { gift: 1 }];
const DECKS = { bell: BELL, post: POST, sneak: SNEAK };

// --- Looking things up ------------------------------------------------------------------------------------------------------------
export const spaces = (S) => LISTS[S.mode], jailAt = (S) => spaces(S).length / 4, BUY = ["street", "ride", "works", "brand"];
export const has = (S, p, what) => S.opts.powers && POWERS[S.players[p].guest] === what;
export const owned = (S, p, f = () => true) => spaces(S).flatMap((s, i) => (S.owner[i] === p && f(s) ? [i] : []));
export const groupOf = (S, i) => spaces(S).flatMap((s, j) => (s.group && s.group === spaces(S)[i].group ? [j] : []));
export const fullSet = (S, p, i) => groupOf(S, i).every((j) => S.owner[j] === p);
const most = (S, p, i) => S.mode === "big" && groupOf(S, i).filter((j) => S.owner[j] === p).length >= groupOf(S, i).length - 1;
export const hutCost = (S, i, p = S.owner[i]) => { const c = 50 * (1 + Math.floor((i * 4) / spaces(S).length)), k = spaces(S)[i].kind === "ride" ? 100 : c; return p !== undefined && has(S, p, "huts") ? Math.round(k * 0.8) : k; };
const tens = (v) => Math.round(v / 10) * 10;
export const rents = (price) => { const b = Math.max(2, Math.round(price / 10 - 4)); return [b, b * 5, tens(price * 1.1), price * 3, tens(price * 3.75), tens(price * 4.6), price * 6]; }; // empty, 1 to 4 huts, a hotel, a skyscraper
export const top = (S, p, i) => (S.mode === "sticky" ? 5 : S.mode === "big" ? (spaces(S)[i].kind === "ride" ? 1 : fullSet(S, p, i) ? 6 : 5) : 5);
export function rent(S, i, { roll = 7, double = false } = {}) {
  const o = S.owner[i], s = spaces(S)[i], w = S.players[o]; if (o === undefined || S.mort[i] || w.cuffed) return 0; const n = S.built[i] ?? 0; let r;
  if (s.kind === "street") { const t = rents(s.price); r = n ? t[n] : t[0] * (fullSet(S, o, i) ? (S.mode === "big" ? 3 : 2) : most(S, o, i) ? 2 : 1); }
  else if (s.kind === "ride") r = 25 * 2 ** (owned(S, o, (q) => q.kind === "ride").length - 1) * (n ? 2 : 1) * (double ? 2 : 1);
  else r = roll * (double ? 10 : [0, 4, 10, 20][owned(S, o, (q) => q.kind === "works").length]);
  return Math.round((has(S, o, "spikes") ? r * 1.1 : r) * dear(S));
}
// Until one is left: from round 25 rents double every five rounds, or two careful players would never finish
export const dear = (S) => (S.opts.rounds || S.mode === "tower" ? 1 : 2 ** Math.max(0, Math.floor((S.round - 20) / 5)));
const count = (S, f) => Object.values(S.built).reduce((a, n) => a + f(n), 0), inBank = (S) => { const k = S.mode === "big" ? 1.5 : 1; return { huts: 32 * k - count(S, (n) => (n < 5 ? n : 0)), hotels: 12 * k - count(S, (n) => (n === 5 ? 1 : 0)) }; };
export function canBuild(S, p, i) {
  const s = spaces(S)[i], n = S.built[i] ?? 0; if (!s || S.owner[i] !== p || S.mort[i] || S.players[p].cash < hutCost(S, i) || n >= top(S, p, i)) return false; if (S.mode === "big" && s.kind === "ride") return true;
  if (s.kind !== "street" || !(fullSet(S, p, i) || most(S, p, i))) return false; const mine = groupOf(S, i).filter((j) => S.owner[j] === p), left = inBank(S); return mine.every((j) => !S.mort[j] && (S.built[j] ?? 0) >= n) && (n < 4 ? left.huts > 0 : n === 4 ? left.hotels > 0 : true);
}
export const canSell = (S, p, i) => { const n = S.built[i] ?? 0; return S.owner[i] === p && n > 0 && (spaces(S)[i].kind === "ride" || groupOf(S, i).every((j) => S.owner[j] !== p || (S.built[j] ?? 0) <= n)); };
const bare = (S, i) => !(S.built[i] > 0) && (!spaces(S)[i].group || groupOf(S, i).every((j) => !(S.built[j] > 0)));
export const canPawn = (S, p, i) => S.owner[i] === p && !S.mort[i] && bare(S, i) && spaces(S)[i].kind !== "brand", canTrade = (S, p, i) => S.owner[i] === p && bare(S, i) && spaces(S)[i].kind !== "brand";
export const liftCost = (S, p, i) => Math.ceil((spaces(S)[i].price / 2) * (has(S, p, "loans") ? 1 : 1.1)), canLift = (S, p, i) => S.owner[i] === p && !!S.mort[i] && S.players[p].cash >= liftCost(S, p, i);
export const worth = (S, p) => S.players[p].out ? 0 : S.mode === "tower" ? floors(S, p) * 1000 + S.players[p].cash : S.players[p].cash + owned(S, p).reduce((a, i) => a + (S.mort[i] ? spaces(S)[i].price / 2 : spaces(S)[i].price) + (S.built[i] ?? 0) * hutCost(S, i), 0);
const raise = (S, p) => S.players[p].cash + owned(S, p).reduce((a, i) => a + (S.mort[i] ? 0 : spaces(S)[i].price / 2) + ((S.built[i] ?? 0) * hutCost(S, i)) / 2, 0);
export const floors = (S, p) => S.towers[p].reduce((a, b) => a + b.tall, 0), towerRent = (S, p) => Math.max(1, floors(S, p)) * 50;
export const goal = (S) => GOAL[S.players.length] ?? 10;
// Where a bus ticket can take you: the rest of this side, and its corner
export const stops = (S, p) => { const n = jailAt(S), at = S.players[p].at, out = []; for (let i = at + 1; i <= (Math.floor(at / n) + 1) * n; i++) out.push(i % (n * 4)); return out; };
export const ways = (S, p, n) => Array.from({ length: Math.abs(n) }, (_, i) => (S.players[p].at + (i + 1) * Math.sign(n) + spaces(S).length) % spaces(S).length);
export function clean(o = {}, old = {}) { const pick = (k, list, or) => (list.includes(o[k]) ? o[k] : list.includes(old[k]) ? old[k] : or), yes = (k, or) => (typeof o[k] === "boolean" ? o[k] : typeof old[k] === "boolean" ? old[k] : or); return { rounds: pick("rounds", [0, 10, 20, 30], 20), jackpot: yes("jackpot", false), auction: yes("auction", true), double: yes("double", false), quick: yes("quick", false), powers: yes("powers", false) }; }

// --- A new game -----------------------------------------------------------------------------------------------------------------------
export function newGame({ mode = "classic", players, seed = Math.floor(Math.random() * 2 ** 31), ...o }) {
  const S = { mode, seed: seed | 0, n: 0, log: [], asks: 0, ask: null, todo: [], phase: "play", round: 1, opts: clean(o), level: o.level ?? "normal", speed: o.speed ?? "normal", timer: o.timer ?? false, place: o.place ?? "house", light: o.light ?? "day", turn: 0, dubs: 0, pot: 0, offers: 0, owner: {}, built: {}, mort: {}, players: players.map((w) => ({ guest: w.guest, cash: START[mode], at: 0, jail: 0, free: 0, out: false })) };
  S.decks = Object.fromEntries((mode === "tower" ? ["sneak"] : ["bell", "post"]).map((k) => [k, mix(S, DECKS[k].map((_, i) => i))])); S.turn = upTo(S, players.length); S.starter = S.turn;
  if (mode === "big") for (const w of S.players) w.tickets = 0; if (mode === "sticky") { S.cheats = mix(S, CHEATS).slice(0, 5); S.cheat = null; }
  if (mode === "tower") { S.towers = players.map(() => []); for (const w of S.players) w.guards = 0; }
  if (S.opts.quick && mode !== "tower") { const free = mix(S, spaces(S).flatMap((s, i) => (s.kind === "street" ? [i] : []))); S.players.forEach((w, p) => { for (let k = 0; k < (mode === "big" ? 3 : 2); k++) { const i = free.pop(); S.owner[i] = p; w.cash -= spaces(S)[i].price; } }); }
  say(S, "begin", { p: S.turn }); S.todo = [{ do: "turn", p: S.turn }]; run(S); return S;
}
export function run(S) { let n = 0; while (S.phase === "play" && !S.ask && S.todo.length) { if (n++ > 500) throw new Error("The rules go round in circles"); const t = S.todo.shift(); DO[t.do](S, t); } }
const give = (S, p, n) => { S.players[p].cash += n; };
function over(S, why) { S.phase = "over"; S.ask = null; S.todo = []; const list = S.players.map((_, p) => p).sort((a, b) => worth(S, b) - worth(S, a) || (S.players[b].out ?? 0) - (S.players[a].out ?? 0)); const places = S.players.map(() => 0); list.forEach((p, i) => { places[p] = i + 1; }); S.result = { places, worth: S.players.map((_, p) => worth(S, p)), why }; say(S, "over", { ...S.result }); }
function toJail(S, p, why) { const w = S.players[p]; w.at = jailAt(S); w.jail = 1; S.dubs = 0; say(S, "jail", { p, why }); }

// --- What still has to be done --------------------------------------------------------------------------------------------------------
const DO = {
  turn(S, { p, more = false }) { const w = S.players[p]; if (w.out || (more && w.jail)) return first(S, { do: "pass", p }); S.turn = p; S.offers = 0; S.cheat = null; S.sly = false; S.passed = false; w.cuffed = w.jail ? w.cuffed : false; say(S, "turn", { p, again: S.dubs > 0 }); ask(S, w.jail ? "jail" : "roll", [p]); },
  pass(S, { p }) { // on to the next player, or the end
    S.dubs = 0; const q = after(S, p); if (alive(S).length < 2) return over(S, "last"); const passedStart = (() => { for (let i = (p + 1) % S.players.length; ; i = (i + 1) % S.players.length) { if (i === S.starter) return true; if (i === q) return false; } })();
    if (passedStart) { if (S.opts.rounds && S.mode !== "tower" && S.round >= S.opts.rounds) return over(S, "time"); S.round++; say(S, "round", { n: S.round, last: S.opts.rounds === S.round }); if (dear(S) > 1 && S.round % 5 === 0) say(S, "dear", { n: dear(S) }); } first(S, { do: "turn", p: q });
  },
  end(S, { p }) { const w = S.players[p]; if (w.out) return first(S, { do: "pass", p }); if (S.dubs && !w.jail) return first(S, { do: "suspect", p, next: "turn", more: true }); if (S.mode === "tower" ? w.cash >= 400 : owned(S, p).length || S.mode === "sticky") return ask(S, "end", [p]); first(S, { do: "suspect", p, next: "pass" }); },
  // Sticky Fingers: was there something odd? Sometimes there is a noise although nobody did anything
  suspect(S, { p, next, more }) { const go = { do: next, p, more }; if (S.mode !== "sticky") return first(S, go); const real = !!S.cheat; if (random(S) < (real ? 0.85 : 0.22)) { const others = alive(S).filter((q) => q !== p); const clue = upTo(S, 6); say(S, "clue", { p, v: clue }); S.todo.unshift({ do: "judge", p }, go); return ask(S, "suspect", others, { p, clue, calls: {} }); } if (real) say(S, "got", { p, only: p }); first(S, go); },
  judge(S, { p, calls = S.calls ?? {} }) {
    const who = Object.keys(calls).map(Number).filter((q) => calls[q]), c = S.cheat; S.calls = null; if (!who.length) { if (c && random(S) < 0.25) return caught(S, p, [], true); if (c) say(S, "got", { p, only: p }); return say(S, "calm", { p }); }
    if (c) return caught(S, p, who, false); say(S, "wrong", { p, who }); for (const q of who.reverse()) first(S, { do: "pay", p: q, to: p, n: WRONG, why: "wrong" });
  },
  move(S, { p, n, to, back = false, double = false, roll = 7 }) {
    const w = S.players[p], N = spaces(S).length, steps = to !== undefined ? (to - w.at + N) % N || N : n, way = ways(S, p, steps); w.at = way.at(-1); say(S, "walk", { p, way }); if (!back && way.includes(0)) { S.passed = true; const at = way.at(-1) === 0, v = S.mode === "tower" ? towerRent(S, p) : SALARY * (at && S.opts.double ? 2 : 1) + (has(S, p, "payday") ? 20 : 0); give(S, p, v); say(S, "salary", { p, n: v }); }
    first(S, { do: "land", p, double, roll });
  },
  land(S, { p, double, roll }) {
    const w = S.players[p], i = w.at, s = spaces(S)[i], o = S.owner[i];
    if (BUY.includes(s.kind)) {
      if (o === undefined) return w.cash >= s.price ? ask(S, "buy", [p], { i }) : first(S, { do: "auction", i }); if (o === p) return say(S, "home", { p, i });
      if (S.mode === "tower") return first(S, { do: "pay", p, to: o, n: towerRent(S, o), why: "rent", i }); let n = rent(S, i, { roll, double }); if (S.mort[i] || !n) return say(S, "free", { p, i, why: S.mort[i] ? "mort" : "cuffed" });
      if (s.kind === "ride" && has(S, p, "rides") || s.kind === "works" && has(S, p, "works")) n = Math.round(n / 2); if (has(S, p, "rent")) n = Math.round(n * 0.9);
      if (S.mode === "sticky" && S.cheats.includes("dodge") && !S.cheat) return ask(S, "rent", [p], { i, n, to: o }); return first(S, { do: "pay", p, to: o, n, why: "rent", i });
    }
    if (DECKS[s.kind]) { const v = S.decks[s.kind].shift(); S.decks[s.kind].push(v); say(S, "card", { p, deck: s.kind, v }); return first(S, { do: "card", p, deck: s.kind, v }); }
    if (s.kind === "bill") return first(S, { do: "pay", p, to: null, n: has(S, p, "bills") ? s.price / 2 : s.price, why: "bill", i }); if (s.kind === "caught") return toJail(S, p, "caught");
    if (s.kind === "nap") { if (S.opts.jackpot && S.pot) { give(S, p, S.pot); say(S, "jackpot", { p, n: S.pot }); S.pot = 0; } else say(S, "rest", { p }); return; }
    if (s.kind === "bus") { w.tickets++; return say(S, "ticket", { p }); } if (s.kind === "gift") return ask(S, "gift", [p]);
    if (s.kind === "hammer") { const free = spaces(S).flatMap((q, j) => (BUY.includes(q.kind) && S.owner[j] === undefined ? [j] : [])); if (free.length) return first(S, { do: "auction", i: free.find((j) => j > i) ?? free[0], force: true }); return say(S, "rest", { p }); }
    if (s.kind === "drop") return first(S, { do: "lose", p, why: "drop" }); if (s.kind === "rival") { const list = rivals(S, p); return list.length ? ask(S, "target", [p], { what: "knock", list }) : undefined; }
  },
  card(S, { p, deck, v }) {
    const c = DECKS[deck][v], N = spaces(S), w = S.players[p], find = (f) => { for (let k = 1; k <= N.length; k++) if (f(N[(w.at + k) % N.length])) return (w.at + k) % N.length; };
    if (c.cash > 0) return give(S, p, c.cash); if (c.cash < 0) { const n = has(S, p, "cards") ? Math.ceil(-c.cash / 2) : -c.cash; return first(S, { do: "pay", p, to: null, n, why: "card" }); } if (c.to) return first(S, { do: "move", p, to: N.findIndex((s) => s.id === c.to) });
    if (c.next) return first(S, { do: "move", p, to: find((s) => s.kind === c.next), double: true, roll: die(S) + die(S) }); if (c.step) return first(S, { do: "move", p, n: c.step, back: true }); if (c.jail) return toJail(S, p, "card"); if (c.free) { w.free++; return; }
    if (c.each) { for (const q of alive(S)) if (q !== p) first(S, c.each > 0 ? { do: "pay", p: q, to: p, n: c.each, why: "card" } : { do: "pay", p, to: q, n: -c.each, why: "card" }); return; }
    if (c.repair) { const n = owned(S, p).reduce((a, i) => a + (S.built[i] >= 5 ? c.repair[1] : (S.built[i] ?? 0) * c.repair[0]), 0); return n ? first(S, { do: "pay", p, to: null, n, why: "card" }) : undefined; }
    if (c.guard) { w.guards++; return; } if (c.gift) { const free = N.flatMap((s, i) => (s.kind === "brand" && S.owner[i] === undefined ? [i] : [])); if (free.length) put(S, p, free[upTo(S, free.length)], 0); return; } const list = rivals(S, p); if (list.length && (!c.swap || S.towers[p].length)) return ask(S, "target", [p], { what: c.knock ? "knock" : c.steal ? "steal" : "swap", list });
  },
  pay(S, { p, to, n, why, i }) {
    const w = S.players[p]; if (w.out || (to !== null && S.players[to].out)) return; if (w.cash >= n) { w.cash -= n; if (to !== null) give(S, to, n); else if (S.opts.jackpot) S.pot += n; return say(S, "pay", { p, to, n, why, at: i }); }
    if (S.mode === "tower") { say(S, "short", { p, to }); return first(S, { do: "lose", p, to }); } // the billboard on top goes instead
    if (raise(S, p) < n) return broke(S, p, to, n); ask(S, "debt", [p], { n, to, why, i });
  },
  auction(S, { i, force = false }) { if (!S.opts.auction && !force) return say(S, "left", { i }); const who = alive(S).filter((p) => S.players[p].cash >= 10); if (!who.length) return say(S, "left", { i }); say(S, "auction", { at: i }); ask(S, "bid", who, { i, bids: {} }); },
  lose(S, { p, to = null, why }) { const b = S.towers[p].at(-1); if (!b) return; if (to === null && S.players[p].guards) { S.players[p].guards--; return say(S, "guard", { p }); } S.towers[p].pop(); if (b.i !== null) { delete S.owner[b.i]; } say(S, "fall", { p, to, b, why }); if (to !== null) put(S, to, b.i, null, b); },
  hunt(S, { p }) { // the third die: on to the next free street, or else the next where rent is due
    const w = S.players[p], N = spaces(S); if (w.out || w.jail) return; const find = (f) => { for (let k = 1; k < N.length; k++) { const j = (w.at + k) % N.length; if (f(j)) return j; } }, to = find((j) => BUY.includes(N[j].kind) && S.owner[j] === undefined) ?? find((j) => S.owner[j] !== undefined && S.owner[j] !== p && !S.mort[j]); if (to !== undefined) { say(S, "hunt", { p }); first(S, { do: "move", p, to }); } },
  swap(S, { p }) { const list = rivals(S, p); if (list.length && S.towers[p].length) ask(S, "target", [p], { what: "swap", list, may: true }); },
};
// --- Tower Race ------------------------------------------------------------------------------------------------------------------------
const rivals = (S, p) => alive(S).filter((q) => q !== p && S.towers[q].length);
function put(S, p, i, price, was = null) { // a billboard goes on top. All of one colour earn a spare floor
  const b = was ?? { i, tall: spaces(S)[i].tall }; if (price) S.players[p].cash -= price; if (b.i !== null) S.owner[b.i] = p; S.towers[p].push({ ...b }); say(S, "stack", { p, b, n: price ?? 0 });
  if (b.i !== null && fullSet(S, p, b.i) && !S.players[p][`set_${spaces(S)[b.i].group}`]) { S.players[p][`set_${spaces(S)[b.i].group}`] = true; S.towers[p].push({ i: null, tall: 1 }); say(S, "stack", { p, b: { i: null, tall: 1 }, n: 0, set: true }); }
  if (floors(S, p) >= goal(S)) over(S, "tower");
}
// --- Sticky Fingers ----------------------------------------------------------------------------------------------------------------------
export function cheatList(S, p, kind) { // what could be done secretly now
  if (S.mode !== "sticky" || S.cheat || S.turn !== p || S.players[p].jail) return []; const can = (k) => S.cheats.includes(k), out = [], mine = owned(S, p, (s) => s.kind === "street").filter((i) => fullSet(S, p, i) && (S.built[i] ?? 0) < 5 && !S.mort[i]);
  if (can("bank")) out.push("bank"); if (can("dice") && kind === "roll") out.push("dice"); if (can("hut") && mine.length) out.push("hut"); if (can("swipe") && mine.length && Object.keys(S.built).some((i) => S.built[i] > 0 && S.owner[i] !== p)) out.push("swipe"); if (can("salary") && S.passed) out.push("salary"); if (can("pocket") && alive(S).some((q) => q !== p && S.players[q].cash >= 100)) out.push("pocket"); if (can("deed") && spaces(S).some((s, i) => s.kind === "street" && S.owner[i] === undefined)) out.push("deed"); return out;
}
function cheat(S, p, kind) { // done at once. What has to be put back is kept in case somebody noticed
  const c = { p, kind }, mine = owned(S, p, (s) => s.kind === "street").filter((i) => fullSet(S, p, i) && !S.mort[i]).sort((a, b) => (S.built[a] ?? 0) - (S.built[b] ?? 0) || b - a);
  if (kind === "bank") give(S, p, (c.n = 150)); if (kind === "salary") give(S, p, (c.n = 100)); if (kind === "pocket") { const l = alive(S).filter((q) => q !== p).sort((a, b) => S.players[b].cash - S.players[a].cash); c.from = l[0]; c.n = 100; give(S, c.from, -100); give(S, p, 100); }
  if (kind === "hut") { c.i = mine[0]; S.built[c.i] = (S.built[c.i] ?? 0) + 1; } if (kind === "swipe") { const l = Object.keys(S.built).map(Number).filter((i) => S.built[i] > 0 && S.owner[i] !== p).sort((a, b) => S.built[b] - S.built[a]); c.j = l[0]; c.i = mine[0]; S.built[c.j]--; S.built[c.i] = (S.built[c.i] ?? 0) + 1; }
  if (kind === "deed") { c.i = spaces(S).findIndex((s, i) => s.kind === "street" && S.owner[i] === undefined); S.owner[c.i] = p; } S.cheat = c; say(S, "cheat", { only: p, p, what: kind, n: c.n, at: c.i });
}
function caught(S, p, who, happy) {
  const c = S.cheat, w = S.players[p]; S.cheat = null; say(S, "caught", { p, who, happy, what: c.kind, at: c.i }); const todo = []; if (c.n && !c.from && c.from !== 0) todo.push({ do: "pay", p, to: null, n: c.n, why: "cheat" }); if (c.kind === "pocket") todo.push({ do: "pay", p, to: c.from, n: c.n, why: "cheat" }); if (c.kind === "dodge") todo.push({ do: "pay", p, to: c.to, n: c.rent * 2, why: "cheat" });
  if (c.kind === "hut" || c.kind === "swipe") { if (S.built[c.i] > 0) S.built[c.i]--; if (c.j !== undefined && S.owner[c.j] !== undefined && (S.built[c.j] ?? 0) < 5) S.built[c.j] = (S.built[c.j] ?? 0) + 1; say(S, "undo", { at: c.i, j: c.j }); } if (c.kind === "deed" && S.owner[c.i] === p && bare(S, c.i)) { delete S.owner[c.i]; delete S.mort[c.i]; say(S, "undo", { at: c.i }); }
  if (who.length) for (const q of who) todo.push({ do: "pay", p, to: q, n: Math.ceil(FINE / who.length), why: "fine" }); else todo.push({ do: "pay", p, to: null, n: FINE, why: "fine" }); first(S, ...todo, { do: "cuffs", p });
}
DO.cuffs = (S, { p }) => { if (!S.players[p].out) { toJail(S, p, "cheat"); S.players[p].cuffed = true; } };
function broke(S, p, to, n) { // everything goes to whoever is owed, or back to the bank
  const w = S.players[p], list = owned(S, p); for (const i of list) { w.cash += ((S.built[i] ?? 0) * hutCost(S, i)) / 2; delete S.built[i]; } w.cash = Math.floor(w.cash); if (to !== null) give(S, to, w.cash + w.free * 0); if (to !== null) S.players[to].free += w.free; w.cash = 0; w.free = 0; w.jail = 0; w.out = S.n + 1;
  say(S, "broke", { p, to, n, list }); for (const i of list) { if (to !== null) S.owner[i] = to; else { delete S.owner[i]; delete S.mort[i]; } } if (alive(S).length < 2) return over(S, "last"); if (to === null && S.opts.auction) for (const i of list) first(S, { do: "auction", i });
}
// --- Answers ------------------------------------------------------------------------------------------------------------------------------------
const settle = (S) => { const a = S.ask; if (a.kind === "debt" && S.players[a.who[0]].cash >= a.n) { S.ask = null; first(S, { do: "pay", p: a.who[0], to: a.to, n: a.n, why: a.why, i: a.i }); run(S); } else again(S); return true; };
function manage(S, p, m) { // buying huts, loans and trades: in your own turn, as often as you like
  const debt = S.ask.kind === "debt", w = S.players[p], has4 = (k) => Number.isInteger(m[k]);
  if (has4("build")) { if (debt || !canBuild(S, p, m.build)) return false; w.cash -= hutCost(S, m.build); S.built[m.build] = (S.built[m.build] ?? 0) + 1; say(S, "build", { p, at: m.build, n: S.built[m.build] }); return settle(S); }
  if (has4("sell")) { if (!canSell(S, p, m.sell)) return false; w.cash += Math.floor(hutCost(S, m.sell) / 2); S.built[m.sell]--; say(S, "sell", { p, at: m.sell, n: S.built[m.sell] }); return settle(S); }
  if (has4("pawn")) { if (!canPawn(S, p, m.pawn)) return false; w.cash += spaces(S)[m.pawn].price / 2; S.mort[m.pawn] = true; say(S, "pawn", { p, at: m.pawn }); return settle(S); }
  if (has4("lift")) { if (debt || !canLift(S, p, m.lift)) return false; w.cash -= liftCost(S, p, m.lift); delete S.mort[m.lift]; say(S, "lift", { p, at: m.lift }); return settle(S); }
  if (m.offer) { const o = fair(S, p, m.offer); if (!o || S.offers >= 3) return false; S.offers++; S.held = S.ask; say(S, "offer", o); S.ask = null; ask(S, "deal", [o.to], { offer: o }); return true; }
  if (typeof m.cheat === "string" && !debt) { if (!cheatList(S, p, S.ask.kind).includes(m.cheat) || m.cheat === "dice") return false; cheat(S, p, m.cheat); return settle(S); } return null;
}
export function fair(S, p, o) { // an offer that could really be carried out, or null
  const side = (x, q) => { if (!x || typeof x !== "object") return null; const list = [...new Set(Array.isArray(x.list) ? x.list : [])], cash = x.cash ?? 0, free = x.free ?? 0; return whole(cash, 0, S.players[q].cash) && whole(free, 0, S.players[q].free) && list.length <= 28 && list.every((i) => Number.isInteger(i) && canTrade(S, q, i)) ? { cash, free, list } : null; };
  if (S.mode === "tower" || !whole(o.to, 0, S.players.length - 1) || o.to === p || S.players[o.to].out) return null; const give = side(o.give, p), want = side(o.want, o.to); if (!give || !want || !(give.cash + give.free + give.list.length) || !(want.cash + want.free + want.list.length)) return null; return { p, to: o.to, give, want };
}
const WHEN = {
  roll(S, p, m) {
    const small = manage(S, p, m); if (small !== null) return small; const w = S.players[p];
    if (S.mode === "big" && Number.isInteger(m.ticket)) { if (!w.tickets || !stops(S, p).includes(m.ticket)) return false; w.tickets--; S.ask = null; say(S, "bus", { p }); first(S, { do: "move", p, to: m.ticket }, { do: "end", p }); return true; }
    if (!m.go) return false; if (m.nudge !== undefined && (!whole(m.nudge, -2, 2) || !cheatList(S, p, "roll").includes("dice"))) return false; S.ask = null; let a = die(S), b = die(S);
    if (S.mode === "tower") { if (b === 6) { say(S, "roll", { p, d: [a, b], swap: true }); if (rivals(S, p).length && S.towers[p].length) first(S, { do: "swap", p }, { do: "end", p }); else first(S, { do: "move", p, n: a }, { do: "end", p }); return true; } say(S, "roll", { p, d: [a, b] }); first(S, { do: "move", p, n: a + b }, { do: "end", p }); return true; }
    if (has(S, p, "again") && a + b < 5) { a = die(S); b = die(S); } let n = a + b, c = null; if (S.mode === "big") { c = [1, 2, 3, "x", "x", "bus"][upTo(S, 6)]; if (typeof c === "number") n += c; else if (c === "bus") w.tickets++; }
    const double = a === b; S.dubs = double ? S.dubs + 1 : 0; if (m.nudge) { n = Math.max(2, n + m.nudge); S.cheat = { p, kind: "dice" }; say(S, "cheat", { only: p, p, what: "dice", n: m.nudge }); } say(S, "roll", { p, d: [a, b], c, double });
    if (S.dubs === 3) { toJail(S, p, "dubs"); first(S, { do: "end", p }); return true; } first(S, { do: "move", p, n, roll: a + b }, ...(c === "x" ? [{ do: "hunt", p }] : []), { do: "end", p }); return true;
  },
  jail(S, p, m) {
    const small = manage(S, p, m); if (small !== null) return small; const w = S.players[p], bail = has(S, p, "bail") ? 0 : BAIL[S.mode], out = (why) => { w.jail = 0; w.cuffed = false; say(S, "out", { p, why }); };
    if (m.card) { if (!w.free) return false; w.free--; S.ask = null; out("card"); first(S, { do: "turn", p }); return true; } if (m.pay) { if (w.cash < bail) return false; w.cash -= bail; S.ask = null; out("pay"); ask(S, "roll", [p]); return true; }
    if (!m.go) return false; S.ask = null; const a = die(S), b = die(S), easy = has(S, p, "jail") && a + b >= 8; say(S, "roll", { p, d: [a, b], double: a === b }); if (a === b || easy) { out("dubs"); S.dubs = 0; first(S, { do: "move", p, n: a + b, roll: a + b }, { do: "end", p }); return true; }
    if (++w.jail > 3) { w.jail = 0; w.cuffed = false; say(S, "out", { p, why: "time" }); first(S, { do: "pay", p, to: null, n: bail, why: "bail" }, { do: "moveIf", p, n: a + b }, { do: "end", p }); return true; } say(S, "stay", { p }); first(S, { do: "end", p }); return true;
  },
  end(S, p, m) { const small = manage(S, p, m); if (small !== null) return small; if (S.mode === "tower" && m.floor) { if (S.players[p].cash < 400) return false; S.players[p].cash -= 400; S.ask = null; S.towers[p].push({ i: null, tall: 1 }); say(S, "stack", { p, b: { i: null, tall: 1 }, n: 400 }); if (floors(S, p) >= goal(S)) over(S, "tower"); else first(S, { do: "pass", p }); return true; } if (!m.go) return false; S.ask = null; first(S, { do: "suspect", p, next: "pass" }); return true; },
  buy(S, p, m) { const { i } = S.ask, s = spaces(S)[i]; if (typeof m.yes !== "boolean" || (m.yes && S.players[p].cash < s.price)) return false; S.ask = null; if (!m.yes) first(S, { do: "auction", i }); else if (s.kind === "brand") put(S, p, i, s.price); else { S.players[p].cash -= s.price; S.owner[i] = p; say(S, "buy", { p, at: i, n: s.price }); } return true; },
  rent(S, p, m) { const { i, n, to } = S.ask; if (typeof m.pay !== "boolean") return false; S.ask = null; if (m.pay) first(S, { do: "pay", p, to, n, why: "rent", i }); else { S.cheat = { p, kind: "dodge", rent: n, to }; say(S, "cheat", { only: p, p, what: "dodge", n }); say(S, "pay", { p, to, n, why: "rent", at: i, fake: true }); } return true; },
  gift(S, p, m) { if (!["cash", "ticket"].includes(m.take)) return false; S.ask = null; if (m.take === "cash") give(S, p, 100); else S.players[p].tickets++; say(S, "gift", { p, take: m.take }); return true; },
  // Everyone writes down their highest bid. Whoever has the highest pays just over the next one, as in a spoken auction
  bid(S, p, m) { const a = S.ask; if (!whole(m.bid, 0, S.players[p].cash)) return false; a.bids[p] = m.bid; a.done.push(p); if (a.done.length < a.who.length) return true; const l = mix(S, a.who).sort((x, y) => a.bids[y] - a.bids[x]), best = a.bids[l[0]]; S.ask = null; if (best < 10) { say(S, "left", { i: a.i }); return true; } const n = Math.min(best, Math.max(10, (a.bids[l[1]] ?? 0) + (l.length > 1 && a.bids[l[1]] ? 10 : 0)));
    say(S, "sold", { p: l[0], at: a.i, n, bids: l.map((q) => [q, a.bids[q]]) }); if (spaces(S)[a.i].kind === "brand") put(S, l[0], a.i, n); else { S.players[l[0]].cash -= n; S.owner[a.i] = l[0]; } return true; },
  debt(S, p, m) { const small = manage(S, p, m); if (small !== null) return small; if (!m.quit) return false; const { to, n } = S.ask; S.ask = null; broke(S, p, to, n); return true; },
  deal(S, q, m) { if (typeof m.yes !== "boolean") return false; const o = S.ask.offer, back = S.held; S.held = null; S.ask = null; const ok = m.yes && fair(S, o.p, o); say(S, "answer", { ...o, yes: !!ok }); if (!ok) (S.no ??= {})[`${o.p}>${o.to}`] = S.round; if (ok) { give(S, o.p, o.want.cash - o.give.cash); give(S, o.to, o.give.cash - o.want.cash); S.players[o.p].free += o.want.free - o.give.free; S.players[o.to].free += o.give.free - o.want.free; for (const i of o.give.list) S.owner[i] = o.to; for (const i of o.want.list) S.owner[i] = o.p; } S.ask = back; return settle(S); },
  suspect(S, p, m) { const a = S.ask; if (typeof m.call !== "boolean") return false; a.calls[p] = m.call; a.done.push(p); if (a.done.length === a.who.length) { S.calls = a.calls; S.ask = null; } return true; },
  target(S, p, m) {
    const a = S.ask; if (a.may && m.no) { S.ask = null; return true; } if (!a.list.includes(m.who)) return false; S.ask = null; const q = m.who, w = S.players[q]; if (w.guards) { w.guards--; say(S, "guard", { p: q }); return true; }
    if (a.what === "swap") { const x = S.towers[p].pop(), y = S.towers[q].pop(); S.towers[p].push(y); S.towers[q].push(x); if (x.i !== null) S.owner[x.i] = q; if (y.i !== null) S.owner[y.i] = p; say(S, "swap", { p, q, mine: x, theirs: y }); for (const z of [p, q]) if (S.phase === "play" && floors(S, z) >= goal(S)) over(S, "tower"); return true; }
    first(S, { do: "lose", p: q, to: a.what === "steal" ? p : null, why: a.what }); return true;
  },
};
DO.moveIf = (S, { p, n }) => { if (!S.players[p].out) first(S, { do: "move", p, n, roll: n }); };
// An answer. True if it was allowed
export function act(S, p, m) { const a = S.ask; if (S.phase !== "play" || !a || !a.who.includes(p) || a.done.includes(p) || !m || !WHEN[a.kind]) return false; const ok = WHEN[a.kind](S, p, m); if (ok && !S.ask) run(S); return ok; }
// What one player may see. In Sticky Fingers nobody sees how much the others have, as that would give cheats away
export function view(S, p, since = -1) {
  const { seed, decks, todo, held, cheat: c, calls, ...rest } = S, v = structuredClone(rest); v.me = p; v.log = v.log.filter((e) => e.i > since && (e.only === undefined || e.only === p)); if (v.ask?.bids) v.ask.bids = {}; if (v.ask?.calls) v.ask.calls = {}; for (const e of v.log) if (e.fake && e.p !== p) delete e.fake; if (S.mode === "sticky") { v.cheat = c && c.p === p ? { kind: c.kind } : null; if (S.phase === "play") v.players.forEach((w, q) => { if (q !== p && !w.out) w.cash = null; }); } return v;
}
