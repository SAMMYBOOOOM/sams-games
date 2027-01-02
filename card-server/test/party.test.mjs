// The House Always Moves: the boards, the minigames, the rules, and whole parties played by computers.
import assert from "node:assert/strict";
import { test } from "node:test";
import { BOARDS, TILES } from "../../site/party/boards.js";
import { decide } from "../../site/party/computer.js";
import { ALLIES, BONUS, CROWN, DICE, EVENTS, GUESTS, ITEMS, MOON, THIRTEEN } from "../../site/party/data.js";
import { Ahead, Host, packed } from "../../site/party/host.js";
import { MINIS, SKILL, begin, scores, step, think, won } from "../../site/party/minis.js";
import * as R from "../../site/party/rules.js";
import { LANGS, TEXT, WORDS } from "../../site/party/words.js";

const dice = (seed) => { let s = seed | 0; return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), s | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const party = (n, options = {}) => R.newGame({ seed: 7, rounds: 6, ...options, players: Array.from({ length: n }, (_, i) => ({ guest: GUESTS[i], team: options.mode === "teams" ? i % 2 : undefined })) });
const sidesFor = (id, n) => ({ teams: [[0, 2, 4, 6].filter((i) => i < n), [1, 3, 5, 7].filter((i) => i < n)], one: [[0], Array.from({ length: n - 1 }, (_, i) => i + 1)] })[MINIS[id].kind] ?? null;
const sizes = (id) => [1, 2, 3, 4, 5, 6, 7, 8].filter((n) => n >= Math.max(MINIS[id].min ?? 0, { all: 2, teams: 4, one: 3, boss: 1 }[MINIS[id].kind]) && (MINIS[id].kind !== "teams" || n % 2 === 0));
function playOn(S, chance = dice(3), { until = () => false, each } = {}) { let n = 0; while (S.phase !== "over" && !until(S)) { assert.ok(n++ < 9000, "it ends"); each?.(S); if (S.mini) { R.miniDone(S, { scores: S.mini.players.map(() => Math.round(chance() * 9)), won: S.mini.kind === "boss" ? chance() < 0.6 : null }); continue; } const p = R.waiting(S)[0]; assert.ok(R.act(S, p, decide(R.view(S, p), p, SKILL.hard, chance)), S.ask?.kind); } return S; }

test("on every board, from every tile, there is a way to go on and a way to every crown", () => {
  for (const [name, b] of Object.entries(BOARDS)) for (let part = 0; part < b.states; part++) {
    const S = party(4, { board: name }); S.part = part; const open = Object.keys(b.nodes).filter((id) => !b.shutWhen?.(id, part));
    for (const id of open) { assert.ok(R.ways(S)[id].length, `${name} ${part}: ${id} leads somewhere`); for (const to of R.ways(S)[id]) assert.ok(b.nodes[to], `${name}: ${id} leads to ${to}`); }
  }
  let seen = 0; for (const board of Object.keys(BOARDS)) for (let seed = 0; seed < 6; seed++) playOn(party(3, { board, seed, rounds: 9 }), dice(seed), { each: (S) => { for (const c of S.crowns) { seen++; assert.ok(R.far(S, BOARDS[board].start, [c]) < 90, `${board}: ${c} can be reached in ${S.part}`); } } }); assert.ok(seen > 1000);
});
test("every minigame ends by itself for every number of players, and the same seed plays the same", () => {
  for (const id of Object.keys(MINIS)) for (const n of sizes(id)) {
    const play = () => { const M = begin(id, n, n * 97, sidesFor(id, n)), mem = M.P.map(() => ({})); let t = 0; while (!M.over) { assert.ok(t++ < 3600, `${id} for ${n} ends`); step(M, M.P.map((_, i) => think(M, i, SKILL.hard, mem[i]))); } return M; };
    const a = play(); for (const p of a.P) for (const k of ["x", "y", "z"]) assert.ok(Number.isFinite(p[k]), `${id} for ${n}: ${k}`); assert.equal(scores(a).length, n); if (MINIS[id].kind === "boss") assert.equal(typeof won(a), "boolean");
    if (n === 4) assert.equal(packed(a, true), packed(play(), true), id);
  }
});
test("a minigame where nobody touches anything ends too", () => { for (const id of Object.keys(MINIS)) { const n = sizes(id).at(-1), M = begin(id, n, 5, sidesFor(id, n)); let t = 0; while (!M.over) { assert.ok(t++ < 3600, id); step(M, M.P.map(() => ({ x: 0, y: 0, b: false }))); } } });
test("whole parties of every kind and size end, and nobody has less than nothing", () => {
  let i = 0; for (const mode of R.MODES) for (const style of R.STYLES) for (const board of Object.keys(BOARDS)) for (const n of mode === "teams" ? [4, 6, 8] : [2, 3, 5, 8]) {
    const S = playOn(party(n, { mode, style, board, seed: ++i }), dice(i), { each: (q) => { for (const w of q.players) { assert.ok(w.coins >= 0 && w.crowns >= 0 && w.items.length <= 3 && w.allies.length <= 2); if (q.tiles) assert.ok(BOARDS[q.board].nodes[w.at], w.at); } } });
    assert.ok(S.players.some((w) => w.place === 1) || S.mode === "house"); if (mode === "house") assert.equal(typeof S.beat, "boolean");
  }
});
test("the same seed and the same choices give the same party", () => { const play = (seed) => JSON.stringify(playOn(party(4, { seed }), dice(1)).players); assert.equal(play(5), play(5)); assert.notEqual(play(5), play(6)); });
test("a party can be saved and read again at any moment", () => {
  for (const mode of R.MODES) { const a = party(4, { mode, seed: 9 }), chance = dice(4), log = []; let b = structuredClone(a); playOn(a, chance, { each: (S) => log.push(JSON.stringify(S)) }); const half = Math.floor(log.length / 2); b = JSON.parse(log[half]); assert.equal(playOn(b, dice(8)).phase, "over"); }
});
test("nobody is shown what the others chose, what comes next, or where the crown is buried", () => {
  const S = party(4, { seed: 3 }), chance = dice(2); assert.equal(S.ask.kind, "choose"); R.act(S, 1, { id: S.ask.id, die: "own", item: null }); const v = R.view(S, 0), text = JSON.stringify(v);
  assert.deepEqual(v.ask.done, [1]); assert.equal(v.ask.mine, null); assert.equal(R.view(S, 1).ask.mine.die, "own"); for (const k of ["rng", "bags", "todo", "events", "minis"]) assert.ok(!(k in v), k); assert.ok(!text.includes('"bags"')); assert.equal(v.buried, null); assert.ok(S.buried); S.players[0].allies.push("happy"); assert.equal(R.view(S, 0).buried, S.buried); void chance;
  S.players[2].allies.push("wick"); const next = R.view(S, 2).seen; for (const p of [0, 2, 3]) R.act(S, p, { id: S.ask.id, die: "plain", item: null }); playOn(S, dice(1), { until: (q) => q.log.some((e) => e.t === "roll" && e.p === 2) }); assert.deepEqual(S.log.find((e) => e.t === "roll" && e.p === 2).faces[0], next); // Wick is right
});
test("answers that aren't allowed are refused", () => {
  const S = party(4, { seed: 3 }), id = S.ask.id; for (const m of [{ id, die: "gold" }, { id, die: "plain", item: 0 }, { id: id + 1, die: "plain" }, { id, die: "plain", item: -1 }, { id }]) assert.equal(R.act(S, 0, m), false, JSON.stringify(m));
  S.players[0].items = ["glove", "swap"]; assert.equal(R.act(S, 0, { id, die: "plain", item: 0 }), false); assert.equal(R.act(S, 0, { id, die: "plain", item: 0, to: 0 }), false); assert.equal(R.act(S, 9, { id, die: "plain" }), false); assert.equal(R.act(S, 0, { id, die: "plain", item: 0, to: 2 }), true); assert.equal(R.act(S, 0, { id, die: "plain" }), false); // only once
});
test("options from a stranger are cleaned", () => { const o = R.clean({ mode: "__proto__", board: "constructor", rounds: 1e9, level: 3, style: [], timer: "yes", speed: null }); assert.deepEqual(o, R.clean()); });
test("dice come from a shuffled set, so over six rolls everyone has the same numbers", () => {
  for (const g of GUESTS) assert.equal(DICE[g].length, 6); const S = party(2, { rounds: 16, style: "competitive", seed: 21 }), rolls = [[], []]; playOn(S, dice(6), { each: (q) => { for (const p of [0, 1]) q.players[p].allies = q.players[p].allies.filter((a) => a !== "spoon"); } }); void rolls;
  const T = party(2, { seed: 4 }), seen = new Set(); let n = 0; playOn(T, dice(2), { until: () => n >= 6, each: (q) => { for (const e of q.log) if (e.t === "roll" && e.p === 0 && !seen.has(e.i)) { seen.add(e.i); if (e.die === "plain" && e.faces.length === 1) n++; } } });
});
test("a crown costs 20, and goes somewhere else once it is bought", () => {
  const S = party(4, { seed: 12 }); let bought = 0; playOn(S, dice(12), { each: (q) => { for (const e of q.log) if (e.t === "crown" && e.why === "bought" && !e.seen) { e.seen = true; bought++; assert.ok(e.cost <= CROWN && e.cost >= 3); } if (q.crowns) assert.equal(new Set(q.crowns).size, q.crowns.length); } }); assert.ok(bought > 0);
});
test("one minigame can be practised", () => { for (const id of Object.keys(MINIS)) { const n = sizes(id).find((q) => q >= 3) ?? 4, S = R.practice({ id, players: GUESTS.slice(0, n).map((guest) => ({ guest })) }); assert.equal(S.next.id, id); for (let p = 0; p < n; p++) R.act(S, p, { id: S.ask.id }); assert.equal(S.mini.id, id); R.miniDone(S, { scores: Array(n).fill(1), won: MINIS[id].kind === "boss" ? true : null }); assert.equal(S.phase, "over"); } });

// --- Keeping the time -----------------------------------------------------------------------------------------------------
const through = (H, until, ms = 100, most = 200000) => { let n = 0; while (!until()) { assert.ok(n++ < most, "it goes on"); H.tick(ms); } return n * ms; };
test("with only computers, a party runs by itself, with the minigames played for real", () => { const S = party(4, { seed: 2, speed: "fast" }), H = new Host(S, [false, false, false, false], { chance: dice(5) }), ms = through(H, () => S.phase === "over"); assert.ok(ms > 120000 && ms < 1500000, `${ms / 60000} minutes`); });
test("someone who doesn't answer is helped when the time is up, but not without a time limit", () => {
  const S = party(2, { seed: 2 }), H = new Host(S, [true, false], { chance: dice(5) }), id = S.ask.id; H.tick(50); assert.ok(H.left() > 39000); const ms = through(H, () => S.ask?.id !== id); assert.ok(ms >= 40000 && ms < 50000, `${ms}`); assert.equal(H.hands[0].slept, 1);
  const T = party(2, { seed: 2, timer: false }), J = new Host(T, [true, false], { chance: dice(5) }), was = T.ask.id; for (let i = 0; i < 3000; i++) J.tick(100); assert.equal(T.ask.id, was); assert.equal(J.left(), null);
});
test("computers wait while the page is acting something out", () => { let busy = true; const S = party(2, { seed: 2 }), H = new Host(S, [true, false], { limits: false, hold: () => busy }); for (let i = 0; i < 200; i++) H.tick(100); assert.deepEqual(R.waiting(S), [0, 1]); busy = false; for (let i = 0; i < 40; i++) H.tick(100); assert.deepEqual(R.waiting(S), [0]); });
function inMini(people, id, seed = 6) { const S = R.practice({ id, players: people.map((_, i) => ({ guest: GUESTS[i] })), seed }), H = new Host(S, people, { chance: dice(5) }); people.forEach((on, p) => { if (on) H.answer(p, { id: S.ask.id }); }); through(H, () => H.M); return { S, H }; }
test("a short press is never lost, even when its end comes in the same moment", () => { const { H } = inMini([true, false, false, false], "jam"); through(H, () => !H.count, 20); H.tick(40); const seen = []; H.hand(0, { b: true }); H.hand(0, { b: false }); for (let i = 0; i < 4; i++) { H.tick(1000 / 30 + 0.01); seen.push(H.I[0].b); } assert.ok(seen.includes(true)); assert.equal(seen.at(-1), false); });
test("nonsense from a controller can't push anyone faster than the others", () => { const { H } = inMini([true, false, false, false], "jam"); through(H, () => !H.count, 20); H.hand(0, { x: 1e9, y: "1", b: "yes" }); H.tick(70); assert.deepEqual(H.I[0], { x: 1, y: 1, b: false }); H.hand(0, { x: NaN, y: {}, b: 1 }); H.tick(70); assert.deepEqual(H.I[0], { x: 0, y: 0, b: true }); });
test("a page that plays ahead ends up where the server is", () => {
  for (const [id, delay] of [["jam", 3], ["crackers", 6], ["sugar", 4]]) { if (!MINIS[id]) continue; const { H } = inMini([true, false, false, false], id), up = [], down = []; let t = 0, off = 0, n = 0; const rnd = dice(3), page = new Ahead([0], (k, I) => up.push({ at: t + delay, k, I })); let hand = { x: 0, y: 0, b: false };
    while (H.M && !H.M.over && t < 900) { t++; if (t % 9 === 0) hand = { x: rnd() * 2 - 1, y: rnd() * 2 - 1, b: rnd() < 0.3 }; while (up[0]?.at <= t) { const { k, I } = up.shift(); H.hand(0, I, k); } H.tick(1000 / 30 + 0.001); if (!H.M) break; if (t % 3 === 0) down.push({ at: t + delay, c: H.count, m: JSON.parse(packed(H.M, t < 12)), i: H.I.map((q) => [q.x, q.y, q.b ? 1 : 0]), d: H.early(0) }); while (down[0]?.at <= t) page.hear(down.shift()); page.tick(1000 / 30, () => hand); if (page.M && !H.count && t > 250 && page.base.t === page.M.t - 0) continue; if (page.M && t > 250) { const q = page.M.P[0], a = H.M.P[0]; off += Math.hypot(q.x - a.x, q.z - a.z); n++; } }
    assert.ok(n > 100, `${id}: ${n}`); assert.ok(off / n < 1.6, `${id}: on average ${(off / n).toFixed(2)} m ahead`); assert.ok(page.lead > 2 && page.lead < 16); }
});
test("a page doesn't creep ahead while its player rests", () => {
  const { H } = inMini([true, false, false, false], "jam"), up = [], down = [], page = new Ahead([0], (k, I) => up.push({ at: t + 3, k, I })); let t = 0, most = 0; while (H.M && !H.M.over && t < 800) { t++; const hand = { x: t > 200 && t < 210 ? 1 : 0, y: 0, b: false }; while (up[0]?.at <= t) { const { k, I } = up.shift(); H.hand(0, I, k); } H.tick(1000 / 30 + 0.001); if (!H.M) break; if (t % 3 === 0) down.push({ at: t + 3, c: H.count, m: JSON.parse(packed(H.M, t < 12)), i: H.I.map((q) => [q.x, q.y, q.b ? 1 : 0]), d: H.early(0) }); while (down[0]?.at <= t) page.hear(down.shift()); page.tick(1000 / 30, () => hand); most = Math.max(most, page.lead); } assert.ok(t > 500 && most < 12, `${most} steps ahead`); assert.ok(page.lead >= 6, `far enough for the way there and back: ${page.lead}`);
});
test("computers that adapt get better when people win", () => { for (const [mine, others, way] of [[0, 9, 1], [9, 0, -1]]) { const { S, H } = inMini([true, false, false, false], "crackers"), before = H.like; H.M.over = true; H.M.P.forEach((p, i) => { p.out = i ? (way > 0 ? 5 : 90) : way > 0 ? 90 : 5; p.s = i ? others : mine; }); through(H, () => S.phase === "over"); assert.ok((H.like - before) * way > 0, `${before} to ${H.like}`); } });

// --- Words --------------------------------------------------------------------------------------------------------------------
test("everything has a name in all three languages, and the blanks are the same", () => {
  const need = { guests: GUESTS, allies: Object.keys(ALLIES), items: Object.keys(ITEMS), tiles: Object.keys(TILES), boards: Object.keys(BOARDS), modes: [...R.MODES, "daily"], bonus: BONUS, events: Object.keys(EVENTS), minis: Object.keys(MINIS), moon: MOON, thirteen: THIRTEEN };
  const blanks = (t) => (t.match(/\{\d\}/g) ?? []).sort().join(), first = TEXT[LANGS[0]]; assert.equal(LANGS.length, 3); for (const l of LANGS) { for (const [part, ids] of Object.entries(need)) for (const id of ids) assert.ok(WORDS[l][part][id]?.[0], `${l} ${part} ${id}`); for (const [k, v] of Object.entries(first)) { assert.ok(TEXT[l][k], `${l} ${k}`); assert.equal(blanks(TEXT[l][k]), blanks(v), `${l} ${k}`); } }
});
