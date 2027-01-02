// The rules of The House Always Moves. No page code: the page, the computers and the server all use this.
// A game is plain data, so it can be saved and sent. It works through S.todo, a list of small steps, and stops when
// somebody has to answer (S.ask) or a minigame is being played (S.mini). What happens is told in S.log for the page to act out.
import { BOARDS, SWAPS, layTiles } from "./boards.js";
import { ALLIES, BONUS, CROWN, DICE, EVENTS, GUESTS, ITEMS, MEAN, MOON, PLAIN, POCKET, PRIZES, ROUNDS, SAFE, START, THIRTEEN } from "./data.js";
import { MINIS } from "./minis.js";

export const MODES = ["classic", "teams", "house", "cup", "squares"], STYLES = ["casual", "competitive"], LEVELS = ["easy", "normal", "hard", "champion", "like"], MOST = 8, KEPT = 160;
const keep = (v, a, b) => Math.min(b, Math.max(a, v)), sum = (l) => l.reduce((a, b) => a + b, 0);

// --- Luck. Kept in the game itself, so that the same seed always gives the same game ------------------------------------
export function rnd(S) { S.rng = (S.rng + 0x6d2b79f5) | 0; let t = S.rng; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
const below = (S, n) => Math.floor(rnd(S) * n), any = (S, l) => l[below(S, l.length)];
const mixed = (S, l) => { const a = [...l]; for (let i = a.length - 1; i > 0; i--) { const j = below(S, i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const weighed = (S, list) => { let x = rnd(S) * sum(list.map((e) => e[1])); for (const [k, w] of list) if ((x -= w) < 0) return k; return list.at(-1)[0]; };
export const seedOf = (text) => { let h = 2166136261; for (const c of text) h = Math.imul(h ^ c.codePointAt(0), 16777619); return h | 0; };
// From a shuffled set that is filled again when it is empty. Over a game everyone gets the same numbers, in another order
function draw(S, who, name, list) { const bags = who.bags; if (!bags[name]?.length) bags[name] = mixed(S, list.map((_, i) => i)); return list[bags[name].pop()]; }

// --- Setting up ------------------------------------------------------------------------------------------------------------
export const ownBoard = (mode) => !["cup", "squares"].includes(mode);
export function clean(o = {}, old = {}) {
  const one = (v, list, or) => (list.includes(v) ? v : or);
  return { mode: one(o.mode, MODES, old.mode ?? "classic"), style: one(o.style, STYLES, old.style ?? "casual"), board: one(o.board, [...Object.keys(BOARDS), "any"], old.board ?? "table"), rounds: one(o.rounds, ROUNDS, old.rounds ?? 9),
    level: one(o.level, LEVELS, old.level ?? "normal"), change: one(o.change, ["quarter", "all"], old.change ?? "quarter"), timer: typeof o.timer === "boolean" ? o.timer : old.timer ?? true, speed: one(o.speed, ["normal", "fast"], old.speed ?? "normal") };
}
// players: [{ guest, team }]. sides: for teams, who is with whom
export function newGame({ players, seed = Math.floor(Math.random() * 2 ** 31), daily = false, ...options }) {
  const o = clean(options), S = { v: 1, ...o, daily, rng: seed | 0, n: 0, log: [], round: 0, phase: "play", todo: [], ask: null, mini: null, bags: {}, event: null };
  if (o.board === "any") S.board = any(S, Object.keys(BOARDS));
  const teams = o.mode === "teams" ? Math.max(1, ...players.map((p) => p.team ?? 0)) + 1 : 0;
  S.players = players.map((p, i) => ({ guest: GUESTS.includes(p.guest) ? p.guest : GUESTS[i % GUESTS.length], team: o.mode === "house" ? 0 : teams ? (p.team ?? i % 2) : i, coins: START, crowns: 0, items: [], allies: [], at: "", bags: {}, lid: 0, slow: 0, points: 0, stats: Object.fromEntries(BONUS.map((b) => [b, 0])), place: 1 }));
  S.minis = {};
  if (!ownBoard(o.mode)) { if (o.mode === "squares") { S.side = players.length > 5 ? 6 : 5; S.grid = Array(S.side ** 2).fill(-1); } S.todo = [{ do: "cup" }]; run(S); return S; }
  const b = BOARDS[S.board]; for (const p of S.players) p.at = b.start;
  const less = [...(o.style === "competitive" ? ["moon", "thirteen"] : []), ...(o.mode === "house" || players.length < 2 ? ["duel"] : [])];
  Object.assign(S, { part: 0, traps: {}, crowns: [], buried: null, warned: null, tiles: layTiles(b, () => rnd(S), less), order: mixed(S, players.map((_, i) => i)), bonus: mixed(S, BONUS.filter((k) => k !== "duels" || !less.includes("duel"))).slice(0, 3) });
  if (o.mode === "house") S.house = { at: b.nodes.g14 ? "g14" : "g12", crowns: 0, bags: {}, goal: goalOf(players.length, o.rounds, o.level) };
  if (o.style === "casual") S.buried = any(S, buriable(S));
  S.events = mixed(S, Object.entries(EVENTS).filter(([, e]) => !e.alone || o.mode === "classic").map(([k]) => k));
  for (let i = 0; i < 1 + Math.floor(players.length / 3); i++) hideCrown(S); S.todo = [{ do: "round" }]; run(S);
  return S;
}
// One minigame alone, to practise. It is a cup with a single round
export function practice({ id, players, level = "normal", seed = 1 }) {
  const S = newGame({ players, mode: "cup", level, seed }), { kind } = MINIS[id], all = players.map((_, i) => i), sides = kind === "teams" ? [all.filter((i) => i % 2 === 0), all.filter((i) => i % 2)] : kind === "one" ? [[0], all.slice(1)] : null;
  Object.assign(S, { rounds: 1, practice: id, log: [], ask: null, todo: [{ do: "cupNext" }], next: { id, kind, players: all, sides, why: "cup", stake: 0 } }); tell(S, "mini", { id, sides, players: all, why: "cup", stake: 0 }); ask(S, "ready", all); return S;
}
// Against the House: how many crowns are needed at the end, less the ones the Host took. Measured with scripts/balance-party.mjs goals
export const goalOf = (n, rounds, level) => Math.max(1, Math.round((rounds / 9) * (n < 2 ? 1.6 : 2.2 + n * 0.9) * ({ easy: 0.8, normal: 1.1, champion: 0.92 }[level] ?? 0.95)));
function tell(S, t, more = {}) { S.log.push({ i: ++S.n, t, ...more }); if (S.log.length > KEPT) S.log.shift(); }

// --- The board ---------------------------------------------------------------------------------------------------------------
export const board = (S) => BOARDS[S.board];
const shut = (S, id, part = S.part) => !!board(S).shutWhen?.(id, part);
// The ways only change when the moving part does, so they are worked out once for each place it can be in. Don't change what these give
const known = new Map();
function plan(S) { const key = `${S.board} ${S.part % board(S).states}`; if (!known.has(key)) { const out = board(S).ways(S.part), back = {}; for (const [a, l] of Object.entries(out)) if (!shut(S, a)) for (const b of l) (back[b] ??= []).push(a); known.set(key, { out, back }); } return known.get(key); }
export const ways = (S) => plan(S).out, into = (S) => plan(S).back;
// Where someone can step next. Partners may go either way, but don't turn back in the middle
export function exits(S, at, { back = false, free = false, prev = null } = {}) {
  const W = ways(S); if (!back && !free) return W[at]; const I = into(S)[at] ?? []; if (back) return I.length ? I : W[at];
  const all = [...new Set([...W[at], ...I])], on = all.filter((x) => x !== prev); return on.length ? on : all;
}
// How many steps from a tile to the nearest of some others
export function far(S, from, goals, how = {}) { const seen = new Set([from]); let now = [from], d = 0; while (now.length && d < 90) { if (now.some((x) => goals.includes(x))) return d; const next = []; for (const x of now) for (const y of exits(S, x, how)) if (!seen.has(y)) { seen.add(y); next.push(y); } now = next; d++; } return 99; }
const swappable = (S) => Object.keys(S.tiles).filter((id) => SWAPS.includes(S.tiles[id]));
const buriable = (S) => swappable(S).filter((id) => !/^g0$/.test(id) && !board(S).nodes[id].on);
const cut = (S, id) => shut(S, id) || far(S, board(S).start, [id], { free: S.mode === "teams" }) > 90; // nobody can get there as the moving part is now
function hideCrown(S, from = null) { // a crown goes to another place, not too near the last
  const left = board(S).crowns.filter((id) => id !== from && !S.crowns.includes(id) && !cut(S, id)), good = left.filter((id) => (!from || far(S, from, [id]) > 7) && S.players.every((p) => far(S, p.at, [id]) > 4)); const to = any(S, good.length ? good : left);
  if (from) S.crowns = S.crowns.filter((id) => id !== from); S.crowns.push(to); tell(S, "crownAt", { at: [...S.crowns], from }); return to;
}
function movePart(S, why) {
  S.part = (S.part + 1) % board(S).states; tell(S, "part", { to: S.part, why });
  for (const id of [...S.crowns]) if (cut(S, id)) hideCrown(S, id);
}
const changing = (S, share) => { const ids = mixed(S, swappable(S)), some = ids.slice(0, Math.max(2, Math.round(ids.length * share))), kinds = some.map((id) => S.tiles[id]), out = {}; some.forEach((id, i) => { let q = (i + 1) % some.length; for (let k = 0; k < some.length && kinds[q] === S.tiles[id]; k++) q = (q + 1) % some.length; out[id] = q; }); // the kinds change places, so there are always as many of each
  const pool = mixed(S, kinds); some.forEach((id, i) => { if (pool[i] === S.tiles[id]) { const j = pool.findIndex((k, q) => k !== S.tiles[id] && pool[i] !== S.tiles[some[q]]); if (j >= 0) [pool[i], pool[j]] = [pool[j], pool[i]]; } out[id] = pool[i]; }); return out; };
function change(S, swaps) { Object.assign(S.tiles, swaps); tell(S, "swap", { tiles: swaps }); }

// --- Coins, crowns, things and friends ---------------------------------------------------------------------------------------
const friends = (S, p, ally) => S.players[p].allies.includes(ally), same = (S, a, b) => S.players[a].team === S.players[b].team;
export const rivals = (S, p) => S.players.map((_, i) => i).filter((i) => i !== p && !same(S, i, p));
export const others = (S, p) => S.players.map((_, i) => i).filter((i) => i !== p);
export function pay(S, p, d, why) { const w = S.players[p], real = Math.max(-w.coins, Math.round(d)); if (!real) return 0; w.coins += real; tell(S, "coins", { p, d: real, why }); return real; }
function take(S, from, by, most, why) { // stealing, which can be stopped or cost something
  if (friends(S, from, "bee")) { tell(S, "safe", { p: from, by: "bee" }); return 0; } if (S.players[from].lid) { tell(S, "safe", { p: from, by: "lid" }); return 0; }
  const got = -pay(S, from, -most, why); if (got && by !== null) { pay(S, by, got, why); if (friends(S, from, "lemon")) pay(S, by, -4, "lemon"); } return got;
}
export const price = (S, p) => Math.max(3, CROWN - (friends(S, p, "key") ? 3 : 0) - (S.event === "sale" ? 5 : 0) - (S.players[p].ticket ? Math.floor(CROWN / 2) : 0));
const purse = (S, p) => (S.mode === "teams" ? S.players.flatMap((w, i) => (w.team === S.players[p].team ? [[i, w.coins]] : [])).sort((a, b) => (a[0] === p ? -1 : b[0] === p ? 1 : b[1] - a[1])) : [[p, S.players[p].coins]]);
export const canPay = (S, p, cost) => sum(purse(S, p).map((q) => q[1])) >= cost;
function crown(S, p, why, cost = 0) { let left = cost; for (const [i, has] of purse(S, p)) { const d = Math.min(has, left); if (d) pay(S, i, -d, "crown"); left -= d; } S.players[p].crowns++; S.players[p].ticket = false; tell(S, "crown", { p, why, cost }); }
export const costs = (S, p, thing) => { const base = thing.ally ? 10 : ITEMS[thing.item].price; return Math.max(1, base - (friends(S, p, "pot") ? 3 : 0)); };
const standing = (S, p) => { const w = S.players[p]; return S.players.filter((q) => q.crowns > w.crowns || (q.crowns === w.crowns && q.coins > w.coins)).length / Math.max(1, S.players.length - 1); }; // 0 first, 1 last
export function someItem(S, p, sold = false) { const late = standing(S, p); return weighed(S, Object.entries(ITEMS).filter(([k, e]) => (!sold || e.price !== null) && (S.players.length > 1 || e.need !== "guest") && !(S.mode === "house" && MEAN.includes(k))).map(([k, e]) => [k, e.w * (e.late ? 0.5 + 2.5 * late * SAFE[S.style].luck : 1)])); }
function give(S, p, item, why) { const w = S.players[p]; if (w.items.length >= POCKET) { pay(S, p, 4, "full"); return; } w.items.push(item); tell(S, "item", { p, item, why }); }
export const freeAllies = (S) => Object.keys(ALLIES).filter((a) => !S.players.some((w) => w.allies.includes(a)));
function befriend(S, p, ally = null) {
  const w = S.players[p], left = freeAllies(S).filter((a) => a !== "happy" || S.buried), a = ally ?? (left.length ? weighed(S, left.map((k) => [k, ALLIES[k].rare ? 0.6 : 1])) : null); if (!a) return pay(S, p, 5, "full"); let gone = null; if (w.allies.length >= 2) gone = w.allies.shift();
  w.allies.push(a); if (a === "marble") w.marble = S.round; w.stats.friends++; tell(S, "ally", { p, ally: a, gone });
}
const lose = (S, p, ally) => { const w = S.players[p]; w.allies = w.allies.filter((a) => a !== ally); tell(S, "bye", { p, ally }); };
const warp = (S, list, why) => { for (const [p, to] of list) S.players[p].at = to; tell(S, "warp", { list: list.map(([p, to]) => ({ p, to })), why }); };

// --- Asking -------------------------------------------------------------------------------------------------------------------
function ask(S, kind, who, more = {}) { S.ask = { kind, who, got: {}, id: ++S.n, ...more }; }
export const waiting = (S) => (S.ask ? S.ask.who.filter((p) => !(p in S.ask.got)) : []);
const okItem = (S, p, m) => { const w = S.players[p], item = w.items[m.item], need = ITEMS[item]?.need; if (!item) return false; if (need === "guest") { if (!Number.isInteger(m.to) || m.to === p || !S.players[m.to] || (["glove", "magnet", "biscuit", "syrup", "soup"].includes(item) && same(S, p, m.to))) return false; if (item === "magnet") return S.players[m.to].items.length > 0; if (item === "biscuit") return S.players[m.to].allies.length > 0; return true; } if (need === "number") return Number.isInteger(m.n) && m.n >= 1 && m.n <= 6; if (need === "small") return Number.isInteger(m.n) && m.n >= 1 && m.n <= 3; if (item === "butter" || item === "trap") return !S.traps[w.at]; return true; };
const CHECK = { // is this an answer that is allowed? It gives what to keep of it, or null
  choose: (S, p, m) => (["plain", "own"].includes(m.die) && (m.item === null || m.item === undefined || (Number.isInteger(m.item) && okItem(S, p, m))) ? { die: m.die, item: m.item ?? null, to: m.to ?? null, n: m.n ?? null } : null),
  fork: (S, p, m) => (S.ask.options.includes(m.to) ? { to: m.to } : null), rival: (S, p, m) => (S.ask.options.includes(m.to) ? { to: m.to } : null), vote: (S, p, m) => (Number.isInteger(m.to) && m.to !== p && S.players[m.to] ? { to: m.to } : null), bet: (S, p, m) => (Number.isInteger(m.to) && S.players[m.to] ? { to: m.to } : null),
  shop: (S, p, m) => { if (m.buy === null) return { buy: null }; const t = S.ask.stock[m.buy]; return Number.isInteger(m.buy) && t && S.players[p].coins >= costs(S, p, t) && (t.ally ? freeAllies(S).includes(t.ally) : S.players[p].items.length < POCKET) ? { buy: m.buy } : null; },
  pick: (S, p, m) => (Number.isInteger(m.n) && S.ask.options[m.n] ? { n: m.n } : null), bid: (S, p, m) => (Number.isInteger(m.n) && m.n >= 0 && m.n <= S.players[p].coins ? { n: m.n } : null), number: (S, p, m) => (Number.isInteger(m.n) && m.n >= 1 && m.n <= 6 ? { n: m.n } : null),
  ready: () => ({}), square: (S, p, m) => (Number.isInteger(m.n) && S.grid[m.n] === -1 ? { n: m.n } : null),
};
export function act(S, p, m) {
  const a = S.ask; if (!a || !a.who.includes(p) || p in a.got || m.id !== a.id) return false; const kept = CHECK[a.kind](S, p, m); if (!kept) return false; a.got[p] = kept;
  if (!waiting(S).length) { S.ask = null; ANSWER[a.kind](S, a); run(S); } return true;
}
function run(S) { let n = 0; while (S.todo.length && !S.ask && !S.mini && S.phase !== "over") { if (++n > 5000) throw new Error("The game went round in circles"); const t = S.todo.shift(); DO[t.do](S, t); } }

// --- A round --------------------------------------------------------------------------------------------------------------------
const everyone = (S) => S.players.map((_, i) => i), safe = (S) => SAFE[S.style];
export const wild = (S) => S.rounds - S.round < 3; // the last three rounds
const DO = {
  round(S) {
    S.round++; S.event = null; S.lucky = null; S.bets = null; for (const w of S.players) { w.lid = Math.max(0, w.lid - 1); w.luckyGold = false; }
    tell(S, "round", { n: S.round, of: S.rounds });
    if (S.warned) { change(S, S.warned); S.warned = null; }
    if (S.round > 1 && S.round % board(S).every === (board(S).every > 1 ? 0 : 0)) movePart(S, "round");
    for (const p of everyone(S)) { const w = S.players[p]; if (friends(S, p, "button")) pay(S, p, 2, "button"); if (friends(S, p, "piggy")) pay(S, p, Math.min(4, Math.floor(w.coins / 8)), "piggy"); }
    if (S.rounds - S.round === 2) { tell(S, "wild"); if (S.players.length > 1 && S.mode !== "house") { const last = [...everyone(S)].sort((a, b) => S.players[a].crowns - S.players[b].crowns || S.players[a].coins - S.players[b].coins)[0]; give(S, last, any(S, ["triple", "ticket", "double"]), "last"); } }
    const show = S.round > 1 && S.round < S.rounds && S.round % safe(S).every === 0; S.todo.unshift(...(show ? [{ do: "event" }] : []), { do: "warn" }, { do: "choose" });
  },
  warn(S) { if (S.round < S.rounds) { S.warned = changing(S, S.change === "all" ? 1 : 0.25); tell(S, "warn", { ids: Object.keys(S.warned) }); } },
  event(S) { const id = S.events.pop() ?? "rain"; S.event = id; tell(S, "event", { id }); EVENT[id]?.(S); },
  choose(S) { ask(S, "choose", everyone(S)); },
  turns(S, { got }) { S.got = got; S.todo.unshift(...S.order.map((p) => ({ do: "turn", p })), ...(S.mode === "house" ? [{ do: "house" }] : []), { do: "contest" }, { do: "close" }); },
  turn(S, { p }) {
    const w = S.players[p], g = S.got[p]; S.turn = p; tell(S, "turn", { p }); const how = { back: S.event === "backwards", dice: 1 };
    const item = g.item === null ? null : w.items[g.item]; if (item && okItem(S, p, g)) { w.items.splice(g.item, 1); w.stats.items++; tell(S, "use", { p, item, to: g.to, n: g.n }); USE[item](S, p, g, how); }
    S.todo.unshift({ do: "roll", p, die: g.die, how });
  },
  roll(S, { p, die, how }) {
    const w = S.players[p], list = die === "own" ? DICE[w.guest] : PLAIN, faces = how.set ? [how.set] : Array.from({ length: how.dice }, () => draw(S, w, die, list)); let steps = 0, coins = 0, luck = 0;
    const slow = w.slow || S.event === "syrup"; for (const f of faces) { if (typeof f === "object") { coins += f.c; continue; } let v = f; if (!how.set && friends(S, p, "clock")) v = Math.max(3, v); if (slow) v = Math.min(3, v); steps += v; if (S.lucky?.[p] === f) luck += 8; }
    let plus = sum(w.allies.map((a) => (a === "marble" ? Math.floor((S.round - (w.marble ?? S.round)) / 2) : ALLIES[a].plus ?? 1))) + (how.plus ?? 0); if (S.event === "hurry") plus += 3; if (S.event === "ice") plus += 2; w.slow = 0;
    tell(S, "roll", { p, die, faces, plus, steps: steps + plus }); if (coins) pay(S, p, coins, "die"); if (luck) pay(S, p, luck, "lucky"); if (friends(S, p, "sushi") && faces.some((f) => f === 1 || f === 2)) pay(S, p, 4, "sushi");
    S.walk = { p, left: steps + plus, prev: null, back: !!how.back, free: S.mode === "teams" }; S.todo.unshift({ do: "walk" });
  },
  walk(S) {
    const k = S.walk, w = S.players[k.p]; let way = []; const flush = () => { if (way.length) tell(S, "walk", { p: k.p, way, left: k.left }); way = []; };
    while (k.left > 0) {
      const out = exits(S, w.at, k); let to = k.to; k.to = null; if (!out.includes(to)) { if (out.length > 1) { flush(); return ask(S, "fork", [k.p], { options: out, left: k.left }); } to = out[0]; }
      k.prev = w.at; w.at = to; k.left--; w.stats.walker++; way.push(to);
      if (S.tiles[to] === "gold" && k.left && friends(S, k.p, "spoon")) { flush(); pay(S, k.p, 2, "spoon"); }
      if (friends(S, k.p, "crab")) for (const q of rivals(S, k.p)) if (S.players[q].at === to && S.players[q].coins) { flush(); take(S, q, k.p, 1, "crab"); }
      if (S.crowns.includes(to) && canPay(S, k.p, price(S, k.p))) { flush(); crown(S, k.p, "bought", price(S, k.p)); hideCrown(S, to); }
      if (S.buried === to && (friends(S, k.p, "happy") || !k.left)) { flush(); S.buried = null; crown(S, k.p, friends(S, k.p, "happy") ? "sniffed" : "found"); }
      if (S.pot?.at === to) { flush(); const { c } = S.pot; S.pot = null; tell(S, "pot", { p: k.p }); pay(S, k.p, c, "pot"); }
      const trap = S.traps[to]; if (trap && !same(S, trap.by, k.p) && (trap.kind === "butter" ? k.left : !k.left)) { flush(); delete S.traps[to]; tell(S, "trap", { p: k.p, by: trap.by, kind: trap.kind, at: to }); if (trap.kind === "butter") k.left = 0; else take(S, k.p, trap.by, 8, "trap"); }
      if (S.tiles[to] === "shop" && shopping(S, k.p)) { flush(); S.todo.unshift({ do: "walk" }); return; }
    }
    flush(); S.walk = null; S.todo.unshift({ do: "land", p: k.p });
  },
  land(S, { p }) { const w = S.players[p], kind = S.tiles[w.at]; tell(S, "land", { p, at: w.at, kind }); LAND[kind](S, p, w); },
  rival(S, { p }) { const r = rivals(S, p); if (!r.length) return; ask(S, "rival", [p], { options: r }); },
  close(S) {
    if (S.extra) { S.crowns = S.crowns.filter((id) => id !== S.extra); S.extra = null; tell(S, "crownAt", { at: [...S.crowns], from: null }); }
    if (S.round >= S.rounds) S.todo.unshift({ do: "end" }); else S.todo.unshift({ do: "round" });
  },
  contest(S) { // the minigame at the end of every round
    const boss = S.event === "boss" || (S.mode === "house" && S.round % 3 === 0); S.todo.unshift({ do: "play", why: boss ? "boss" : "round" });
  },
  play(S, { why, players = null, stake = 0 }) { S.mini = null; const m = pickMini(S, why, players); S.next = { ...m, why, stake }; tell(S, "mini", { id: m.id, sides: m.sides, players: m.players, why, stake }); ask(S, "ready", m.players); },
  house(S) { // the Host walks too, and wants the crowns
    const h = S.house, b = S.level === "easy" ? [2, 3, 3, 4, 4, 5] : S.level === "normal" ? [3, 4, 4, 5, 5, 6] : S.level === "champion" ? [6, 7, 7, 8, 8, 9] : [4, 5, 6, 6, 7, 8], n = draw(S, h, "host", b) + Math.floor(S.players.length / 2); let way = [];
    tell(S, "host", { n }); for (let i = 0; i < n; i++) { const out = ways(S)[h.at]; h.at = out.length > 1 ? [...out].sort((a, c) => far(S, a, S.crowns) - far(S, c, S.crowns))[0] : out[0]; way.push(h.at);
      if (S.crowns.includes(h.at)) { tell(S, "hostWalk", { way }); way = []; h.crowns++; tell(S, "hostCrown", { n: h.crowns }); hideCrown(S, h.at); }
      const met = everyone(S).filter((p) => S.players[p].at === h.at && S.players[p].coins); if (met.length) { tell(S, "hostWalk", { way }); way = []; for (const p of met) take(S, p, null, 4, "host"); } }
    if (way.length) tell(S, "hostWalk", { way });
  },
  end(S) {
    const given = mixed(S, S.bonus).slice(0, safe(S).bonus); if (S.players.length > 1) for (const id of given) { const best = Math.max(...S.players.map((w) => w.stats[id])), to = best ? everyone(S).filter((p) => S.players[p].stats[id] === best) : []; for (const p of to) S.players[p].crowns++; tell(S, "bonus", { id, to, n: best }); }
    finish(S);
  },
  // Minigame night
  cup(S) { S.round++; tell(S, "round", { n: S.round, of: S.mode === "cup" ? S.rounds : null }); S.todo.unshift({ do: "play", why: "cup" }, { do: "cupNext" }); },
  cupNext(S) { if (S.mode === "cup" ? S.round >= S.rounds : !S.grid.includes(-1)) finish(S); else S.todo.unshift({ do: "cup" }); },
  square(S, { p }) { if (S.grid.includes(-1)) ask(S, "square", [p]); },
};
function shopping(S, p, all = null) {
  const stock = []; while (stock.length < 3) { const item = someItem(S, p, true); if (!stock.some((t) => t.item === item)) stock.push({ item }); } const ally = freeAllies(S).filter((a) => a !== "happy"); if (ally.length && rnd(S) < 0.5) stock.push({ ally: any(S, ally) });
  const who = (all ?? [p]).filter((q) => stock.some((t) => S.players[q].coins >= costs(S, q, t) && (t.ally || S.players[q].items.length < POCKET))); if (!who.length) return false; ask(S, "shop", who, { stock }); return true;
}
const half = (S, p, n) => (friends(S, p, "malou") ? Math.ceil(n / 2) : n);
function guarded(S, p) { if (!S.players[p].lid) return false; tell(S, "safe", { p, by: "lid" }); return true; }
const LAND = {
  gold(S, p, w) { w.stats.gold++; pay(S, p, w.luckyGold ? 12 : 3 * (wild(S) ? 2 : 1) * (S.event === "rain" ? 2 : 1), "gold"); },
  toll(S, p, w) { w.stats.unlucky++; if (!guarded(S, p)) pay(S, p, -half(S, p, 3 * (wild(S) ? 2 : 1)), "toll"); },
  gift(S, p) { if (S.style === "competitive") return S.todo.unshift({ do: "gift", p }); give(S, p, someItem(S, p), "gift"); },
  bell(S, p) { befriend(S, p); },
  shop() {}, start(S, p) { pay(S, p, 5, "start"); }, part(S, p, w) { w.stats.events++; movePart(S, "tile"); },
  duel(S, p) { S.todo.unshift({ do: "rival", p }); },
  event(S, p, w) { w.stats.events++; const id = weighed(S, [["gust", 3], ["find", 3], ["trade", S.players.length > 1 ? 2 : 0], ["leap", 2], ["treat", 2], ["kite", 1.5], ["change", 2], ["turn", board(S).every > 1 ? 4 : 0]]); tell(S, "here", { p, id }); HERE[id](S, p); },
  moon(S, p, w) { const id = any(S, MOON.filter((k) => k !== "item" || w.items.length < POCKET)); tell(S, "moon", { p, id }); ({ coins: () => pay(S, p, 8, "moon"), item: () => give(S, p, someItem(S, p), "moon"), ally: () => befriend(S, p), near: () => { const at = before(S, S.crowns[0], 3, p); warp(S, [[p, at]], "near"); }, ticket: () => { w.ticket = true; }, double: () => pay(S, p, keep(w.coins, 3, 10), "moon"), bloom: () => { for (const q of everyone(S)) pay(S, q, q === p ? 8 : 2, "moon"); } })[id](); },
  thirteen(S, p, w) { w.stats.unlucky++; if (guarded(S, p)) return; const id = any(S, THIRTEEN.filter((k) => (k !== "item" || w.items.length) && (k !== "ally" || w.allies.length) && (k !== "gift" || S.players.length > 1))); tell(S, "thirteen", { p, id }); ({ coins: () => pay(S, p, -half(S, p, 8), "thirteen"), item: () => { const item = w.items.splice(below(S, w.items.length), 1)[0]; tell(S, "lost", { p, item }); }, home: () => warp(S, [[p, board(S).start]], "home"), gift: () => { const to = others(S, p).sort((a, b) => S.players[a].crowns - S.players[b].crowns || S.players[a].coins - S.players[b].coins)[0]; pay(S, to, -pay(S, p, -half(S, p, 6), "thirteen"), "gift"); }, ally: () => lose(S, p, w.allies.at(-1)), sticky: () => { w.slow = 1; }, all: () => { for (const q of everyone(S)) pay(S, q, -half(S, q, 3), "thirteen"); } })[id](); },
};
function before(S, goal, steps, p) { const I = into(S); let at = goal; for (let i = 0; i < steps; i++) { const b = (I[at] ?? []).filter((x) => !shut(S, x)); if (!b.length) break; at = any(S, b); } return at; }
const HERE = {
  gust(S, p) { S.walk = { p, left: 3, prev: null, back: S.event === "backwards", free: S.mode === "teams" }; S.todo.unshift({ do: "walk" }); }, find(S, p) { pay(S, p, 5, "find"); }, trade(S, p) { const q = any(S, others(S, p)), [a, b] = [S.players[p].at, S.players[q].at]; warp(S, [[p, b], [q, a]], "trade"); },
  leap(S, p) { warp(S, [[p, any(S, buriable(S).filter((id) => !shut(S, id)))]], "leap"); }, treat(S, p) { for (const q of everyone(S)) pay(S, q, q === p ? 4 : 2, "treat"); }, kite(S) { hideCrown(S, S.crowns[0]); }, change(S) { change(S, changing(S, 0.3)); }, turn(S) { movePart(S, "tile"); },
};
const USE = {
  double(S, p, g, how) { how.dice = 2; }, triple(S, p, g, how) { how.dice = 3; }, pick(S, p, g, how) { how.set = g.n; }, careful(S, p, g, how) { how.set = g.n; }, spring(S, p, g, how) { how.plus = 4; }, back(S, p, g, how) { how.back = !how.back; },
  syrup(S, p, { to }) { if (!guarded(S, to)) S.players[to].slow = 1; }, swap(S, p, { to }) { if (guarded(S, to)) return; const [a, b] = [S.players[p].at, S.players[to].at]; warp(S, [[p, b], [to, a]], "swap"); }, cab(S, p, { to }) { warp(S, [[p, S.players[to].at]], "cab"); }, cloche(S, p) { warp(S, [[p, before(S, S.crowns[0], 2, p)]], "cloche"); },
  glove(S, p, { to }) { take(S, to, p, 7, "glove"); }, magnet(S, p, { to }) { const w = S.players[to]; if (friends(S, to, "bee")) return tell(S, "safe", { p: to, by: "bee" }); if (guarded(S, to) || !w.items.length) return; const item = w.items.splice(below(S, w.items.length), 1)[0]; tell(S, "lost", { p: to, item }); give(S, p, item, "magnet"); },
  butter(S, p) { S.traps[S.players[p].at] = { by: p, kind: "butter" }; }, trap(S, p) { S.traps[S.players[p].at] = { by: p, kind: "trap" }; }, biscuit(S, p, { to }) { const a = S.players[to].allies.at(-1); if (guarded(S, to) || !a) return; lose(S, to, a); befriend(S, p, a); },
  lid(S, p) { S.players[p].lid = 3; }, crank(S) { movePart(S, "item"); }, shake(S) { change(S, changing(S, 1)); S.warned = null; tell(S, "warn", { ids: [] }); }, kite(S) { hideCrown(S, S.crowns[0]); }, cookie(S, p) { pay(S, p, 4 + below(S, 8), "cookie"); }, spoon(S, p) { S.players[p].luckyGold = true; }, letter(S, p) { befriend(S, p); },
  popper(S, p) { for (const q of rivals(S, p)) if (Math.min(far(S, S.players[p].at, [S.players[q].at]), far(S, S.players[q].at, [S.players[p].at])) <= 4) take(S, q, p, 4, "popper"); }, soup(S, p, { to }) { if (guarded(S, to)) return; const a = S.players[p], b = S.players[to], all = a.coins + b.coins, mine = Math.ceil(all / 2), d = mine - a.coins; pay(S, p, d, "soup"); pay(S, to, -d, "soup"); }, ticket(S, p) { S.players[p].ticket = true; }, rope(S, p, { to }) { if (!guarded(S, to)) warp(S, [[to, S.players[p].at]], "rope"); },
};
const EVENT = { // what the house does. Some only change how this round is played, and need nothing here: dark, rain, sale, ice, hurry, syrup, backwards, feast, boss
  auction(S) { const left = freeAllies(S).filter((a) => a !== "happy" || S.buried), prize = S.round > 2 && rnd(S) < 0.45 ? { crown: 1 } : left.length && rnd(S) < 0.6 ? { ally: any(S, left) } : { item: any(S, ["triple", "cloche", "pick"]) }; ask(S, "bid", everyone(S), { prize }); },
  musical(S) { const at = S.players.map((w) => w.at), to = mixed(S, everyone(S)); for (let i = 0; i < to.length; i++) if (to[i] === i) { const j = (i + 1) % to.length; [to[i], to[j]] = [to[j], to[i]]; } warp(S, to.map((q, p) => [p, at[q]]), "musical"); },
  tax(S) { const l = everyone(S).sort((a, b) => S.players[b].coins - S.players[a].coins); pay(S, l.at(-1), -pay(S, l[0], -keep(Math.floor(S.players[l[0]].coins / 3), 2, 10), "tax"), "tax"); }, twins(S) { S.extra = hideCrown(S); }, shuffle(S) { change(S, changing(S, 1)); },
  parcels(S) { for (const p of everyone(S)) give(S, p, someItem(S, p), "parcel"); }, friends(S) { for (const p of everyone(S)) if (!S.players[p].allies.length && freeAllies(S).length) befriend(S, p); }, treasure(S) { S.buried ??= any(S, buriable(S)); S.hint = mixed(S, [S.buried, ...mixed(S, buriable(S).filter((x) => x !== S.buried)).slice(0, 5)]); tell(S, "hint", { ids: S.hint }); },
  mice(S) { let c = 4; for (const p of everyone(S)) c -= pay(S, p, -Math.floor(S.players[p].coins / 5), "mice"); S.pot = { at: any(S, buriable(S).filter((id) => !shut(S, id))), c }; tell(S, "potAt", S.pot); }, hand(S) { const p = below(S, S.players.length); warp(S, [[p, any(S, buriable(S).filter((id) => !shut(S, id)))]], "hand"); },
  toast(S) { if (S.players.length > 2) ask(S, "vote", everyone(S)); else S.event = "rain"; }, bet(S) { ask(S, "bet", everyone(S)); }, pass(S) { const all = S.players.map((w) => w.items); S.players.forEach((w, i) => { w.items = all[(i + 1) % all.length]; }); tell(S, "passed", { items: S.players.map((w) => [...w.items]) }); },
  duel(S) { const l = everyone(S).sort((a, b) => S.players[b].crowns - S.players[a].crowns || S.players[b].coins - S.players[a].coins); S.todo.unshift({ do: "play", why: "duel", players: [l[0], l.at(-1)], stake: 0 }); }, lucky(S) { ask(S, "number", everyone(S)); }, market(S) { shopping(S, below(S, S.players.length), everyone(S)); },
};
DO.gift = (S, { p }) => { const options = []; while (options.length < 3) { const i = someItem(S, p); if (!options.includes(i)) options.push(i); } if (S.players[p].items.length >= POCKET) return pay(S, p, 4, "full"); ask(S, "pick", [p], { options }); };
const ANSWER = {
  choose(S, a) { S.todo.unshift({ do: "turns", got: a.got }); }, fork(S, a) { S.walk.to = a.got[a.who[0]].to; S.todo.unshift({ do: "walk" }); }, rival(S, a) { const p = a.who[0], q = a.got[p].to, low = Math.min(S.players[p].coins, S.players[q].coins); S.todo.unshift({ do: "play", why: "duel", players: [p, q], stake: keep(Math.floor(low / 2), 3, 10) }); },
  shop(S, a) { for (const p of a.who) { const { buy } = a.got[p]; if (buy === null) continue; const t = a.stock[buy], c = costs(S, p, t); if (S.players[p].coins < c || (t.ally && !freeAllies(S).includes(t.ally))) continue; pay(S, p, -c, "shop"); S.players[p].stats.shopper += c; if (t.ally) befriend(S, p, t.ally); else give(S, p, t.item, "shop"); } },
  pick(S, a) { give(S, a.who[0], a.options[a.got[a.who[0]].n], "gift"); }, number(S, a) { S.lucky = a.who.map((p) => a.got[p].n); tell(S, "numbers", { n: S.lucky }); }, bet(S, a) { S.bets = a.who.map((p) => a.got[p].to); tell(S, "bets", { on: S.bets }); },
  bid(S, a) { const bids = a.who.map((p) => a.got[p].n), best = Math.max(...bids), to = best ? [...a.who].filter((p) => bids[p] === best).sort((x, y) => S.players[x].crowns - S.players[y].crowns || S.players[x].coins - S.players[y].coins || x - y)[0] : null; tell(S, "bids", { bids, to, prize: a.prize }); if (to === null) return; pay(S, to, -best, "auction"); if (a.prize.crown) crown(S, to, "auction"); else if (a.prize.ally) befriend(S, to, a.prize.ally); else give(S, to, a.prize.item, "auction"); },
  vote(S, a) { const n = S.players.map(() => 0); for (const p of a.who) n[a.got[p].to]++; const best = Math.max(...n), to = everyone(S).filter((p) => n[p] === best); tell(S, "votes", { on: a.who.map((p) => a.got[p].to), to }); for (const p of to) pay(S, p, 8, "toast"); for (const p of a.who) if (to.includes(a.got[p].to)) pay(S, p, 2, "toast"); },
  ready(S) { S.mini = { ...S.next, seed: Math.floor(rnd(S) * 2 ** 31) }; S.next = null; tell(S, "go", { id: S.mini.id }); }, square(S, a) { const p = a.who[0]; claim(S, p, a.got[p].n); },
};
// A square is taken, and everything in a straight line between it and another of your own is yours too
function claim(S, p, n) { const d = S.side, x0 = n % d, y0 = Math.floor(n / d), won = [n]; S.grid[n] = p; for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [1, -1], [-1, 0], [0, -1], [-1, -1], [-1, 1]]) { const line = []; let x = x0 + dx, y = y0 + dy; while (x >= 0 && y >= 0 && x < d && y < d) { const o = S.grid[y * d + x]; if (o < 0) break; if (o === p) { won.push(...line); break; } line.push(y * d + x); x += dx; y += dy; } } for (const i of won) S.grid[i] = p; tell(S, "square", { p, n, won }); S.players.forEach((w, i) => { w.points = S.grid.filter((o) => o === i).length; }); }

// --- Minigames --------------------------------------------------------------------------------------------------------------------
// Which one, and who plays with whom. Each comes round once before any is played again
function pickMini(S, why, only) {
  const players = only ?? everyone(S), n = players.length; let kind, sides = null; const fits = (k) => Object.entries(MINIS).filter(([, m]) => m.kind === k && n >= (m.min ?? 2) && n <= (m.max ?? 8)).map(([id]) => id);
  if (why === "boss") kind = "boss"; else if (why === "duel" || n === 2) kind = "all"; else if (n === 1) kind = "boss";
  else if (S.mode === "teams") { const size = new Set(S.players.map((w) => w.team)).size; kind = size === 2 && S.round % 3 !== 0 ? "teams" : "all"; if (kind === "teams") sides = [0, 1].map((t) => players.filter((p) => S.players[p].team === t)); }
  else if (S.mode === "house") kind = "all"; else kind = weighed(S, [["all", 6], ["teams", n >= 4 ? 3 : 0], ["one", n >= 3 ? 2.2 : 0]]);
  if (kind === "teams" && !sides) { const l = mixed(S, players); sides = [l.filter((_, i) => i % 2), l.filter((_, i) => !(i % 2))]; } if (kind === "one") { const solo = any(S, players); sides = [[solo], players.filter((p) => p !== solo)]; }
  const list = fits(kind), key = kind + (n === 2 ? "2" : ""); if (!S.minis[key]?.some((id) => list.includes(id))) S.minis[key] = mixed(S, list); const q = S.minis[key], id = q.splice(q.findIndex((x) => list.includes(x)), 1)[0];
  return { id, kind, players, sides };
}
// scores: one for each player in the minigame, more is better. For a boss, won or not. left: who gave up counts as 0
export function miniDone(S, { scores, won = null }) {
  const m = S.mini; if (!m) return false; S.mini = null; const all = m.players, n = all.length, feast = S.event === "feast" && m.why === "round" ? 2 : 1; let list;
  const team = (k) => sum(m.sides[k].map((p) => scores[all.indexOf(p)])) / m.sides[k].length;
  if (m.kind === "boss") list = all.map((p) => ({ p, place: won ? 1 : 2, coins: won ? 8 : 2 }));
  else if (m.sides) { const [a, b] = [won === null ? team(0) : won === 0 ? 1 : 0, won === null ? team(1) : won === 1 ? 1 : 0], solo = m.kind === "one"; list = all.map((p) => { const k = m.sides[0].includes(p) ? 0 : 1, w = k ? b : a, l = k ? a : b; return { p, place: w > l ? 1 : w === l ? 1.5 : 2, coins: w > l ? (solo ? (k ? 6 : 12) : 8) : w === l ? 5 : 2 }; }); }
  else { const prize = PRIZES[keep(n, 2, 8)]; list = all.map((p, i) => { const above = scores.filter((s) => s > scores[i]).length; return { p, place: above + 1, coins: prize[above] ?? 2 }; }); }
  for (const q of list) { q.coins *= feast; if (q.place === 1 && friends(S, q.p, "star")) q.coins += 3; }
  const best = list.filter((q) => q.place === 1).map((q) => q.p), pts = list.map((q) => ({ ...q, score: scores[all.indexOf(q.p)] }));
  if (m.why === "duel") { const loser = all.find((p) => !best.includes(p)); tell(S, "prizes", { id: m.id, why: "duel", list: pts.map((q) => ({ ...q, coins: 0 })), won }); if (best.length === 1) { S.players[best[0]].stats.duels++; if (m.stake) pay(S, best[0], -pay(S, loser, -m.stake, "duel"), "duel"); else pay(S, best[0], 8, "duel"); } run(S); return true; }
  tell(S, "prizes", { id: m.id, why: m.why, list: pts, won });
  if (!ownBoard(S.mode)) { for (const q of list) S.players[q.p].points += S.mode === "cup" ? q.coins : 0; if (S.mode === "squares") { const turn = [...list].sort((a, b) => a.place - b.place || rnd(S) - 0.5), top = turn.filter((q) => q.place < 2 || turn.length < 4 || q.place <= Math.ceil(turn.length / 2)); S.todo.unshift(...top.map((q) => ({ do: "square", p: q.p }))); } run(S); return true; }
  for (const q of list) { S.players[q.p].coins += q.coins; S.players[q.p].stats.mini += q.coins; } if (S.mode === "house" && m.kind === "boss") { if (won && S.house.crowns) { S.house.crowns--; tell(S, "hostCrown", { n: S.house.crowns, back: true }); } }
  if (S.bets) { S.bets.forEach((on, p) => { if (best.includes(on)) pay(S, p, 6, "bet"); }); S.bets = null; }
  S.order = [...list].sort((a, b) => a.place - b.place || rnd(S) - 0.5).map((q) => q.p); run(S); return true;
}
// --- The end ------------------------------------------------------------------------------------------------------------------------
export function teamsOf(S) { const t = {}; S.players.forEach((w, i) => { (t[w.team] ??= []).push(i); }); return Object.values(t); }
function finish(S) {
  S.phase = "over"; const worth = (w) => (ownBoard(S.mode) ? w.crowns * 1000 + w.coins : w.points); let value = S.players.map(worth); if (S.mode === "teams") value = S.players.map((w) => sum(S.players.filter((q) => q.team === w.team).map(worth)));
  S.players.forEach((w, i) => { w.place = value.filter((v) => v > value[i]).length + 1; }); if (S.mode === "teams") S.players.forEach((w, i) => { w.place = new Set(value.filter((v) => v > value[i])).size + 1; });
  if (S.mode === "house") { S.beat = sum(S.players.map((w) => w.crowns)) - S.house.crowns >= S.house.goal; for (const w of S.players) w.place = S.beat ? 1 : 2; } tell(S, "end", { places: S.players.map((w) => w.place), beat: S.beat ?? null });
}

// --- What a player may see, and how long things take ---------------------------------------------------------------------------------
export function view(S, p, since = 0) {
  const { rng, todo, bags, minis, events, got, next, buried, walk, warned, ...open } = S, a = S.ask, w = S.players[p];
  return { ...open, you: p, next: next ? { ...next } : null, warned: warned ? Object.keys(warned) : null, walk: walk ? { p: walk.p, left: walk.left, back: walk.back, prev: walk.prev } : null, log: S.log.filter((e) => e.i > since), ask: a && { ...a, got: undefined, done: Object.keys(a.got).map(Number), mine: a.got[p] ?? null },
    players: S.players.map(({ bags: _, ...q }) => ({ ...q })), buried: w?.allies.includes("happy") ? buried : null, seen: w?.allies.includes("wick") ? peek(S, w) : null, mini: S.mini && { ...S.mini } };
}
const peek = (S, w) => { const b = w.bags.plain; if (!b?.length) w.bags.plain = mixed(S, PLAIN.map((_, i) => i)); return PLAIN[w.bags.plain.at(-1)]; };
// How long the page takes to act something out, in milliseconds, at its usual speed. The server waits this long before computers go on
const LAST = { round: 1500, swap: 1300, warn: 200, event: 2600, turn: 350, use: 1100, roll: 1750, coins: 420, crown: 2300, crownAt: 900, item: 800, ally: 1500, bye: 600, land: 350, part: 2000, warp: 1200, safe: 700, trap: 900, lost: 700, here: 1300, moon: 1500, thirteen: 1500, host: 900, hostCrown: 1500, mini: 400, prizes: 3200, bonus: 2600, end: 800, wild: 2000, hint: 900, potAt: 800, pot: 600, numbers: 800, bets: 800, bids: 2200, votes: 2000, passed: 900, square: 900, go: 0 };
export const lasts = (e) => (e.t === "walk" || e.t === "hostWalk" ? 250 + e.way.length * 470 : LAST[e.t] ?? 300);
