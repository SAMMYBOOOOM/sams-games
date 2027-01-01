// Last Card, the fan version of UNO: the rules with every option, the computer player, and online.
import assert from "node:assert/strict";
import { test } from "node:test";
import { choose } from "../../site/poker/lastcard/computer.js";
import * as r from "../../site/poker/lastcard/rules.js";
import words from "../../site/poker/lastcard/words.js";
import { GAMES, PokerRooms } from "../poker.mjs";

// Cards are written as colour and face: r7, y+2, gs (skip), br (reverse), ga (discard all), re (skip everyone), or w, w4, w6, w10, wm (mix), wx (swap). A copy number may follow: r7#1.
const FACE = { s: r.SKIP, r: r.REVERSE, "+2": r.TWO, e: r.SKIP_ALL, a: r.ALL }, WILDS = { w: r.WILD, w4: r.FOUR, wm: r.SHUFFLE, wx: r.SWAP, w6: r.SIX, w10: r.TEN };
const c = (text) => { const [name, copy = 0] = text.split("#"); return (WILDS[name] ?? "rygb".indexOf(name[0]) * 20 + (FACE[name.slice(1)] ?? +name.slice(1))) + 100 * copy; };
const cs = (text) => text.split(" ").filter(Boolean).map(c);
function game(hands, top, options = {}, more = {}) {
  const s = r.newGame(hands.length, options), h = hands.map(cs), used = new Set([...h.flat(), c(top)]);
  return Object.assign(s, { hands: h, top: c(top), pile: [c(top)], colour: r.colourOf(c(top)), turn: 0, dir: 1, deck: r.pack(s.options.deck).filter((x) => !used.has(x)) }, more);
}
const go = (s, p, card, more = {}) => r.act(s, p, { act: "play", card: c(card), call: true, ...more }), does = (s, p, act) => r.act(s, p, { act });
const sizes = (s) => s.hands.map((h) => h.length);
const BIG = "b1 b2 b3 b4 b5";

test("the decks", () => {
  assert.equal(r.pack("classic").length, 108);
  for (const [deck, n] of [["classic", 108], ["extra", 120], ["merciless", 132]]) for (const copies of [1, 2]) { const all = r.pack(deck, copies); assert.equal(all.length, n * copies); assert.equal(new Set(all).size, all.length); }
  const kinds = (k) => r.pack("classic").filter((x) => r.kindOf(x) === c(k)).length;
  assert.deepEqual(["r0", "r1", "ys", "g+2", "w", "w4", "wm"].map(kinds), [1, 2, 2, 2, 4, 4, 0]);
  for (let i = 0; i < 200; i++) { const s = r.newGame(2 + (i % 9), { hand: 10 }); assert.ok(!r.isWild(s.top) && r.faceOf(s.top) < 10); assert.ok(sizes(s).every((n) => n === 10)); }
});
test("matching: colour, number or symbol, and a wild at any time", () => {
  const s = game(["r5 b7 gs w y3", BIG], "r7");
  assert.deepEqual(r.legal(s, s.hands[0]), cs("r5 b7 w"));
  assert.ok(!go(s, 1, "b1") && !go(s, 0, "y3") && !go(s, 0, "r1") && !go(s, 0, "w") && !go(s, 0, "w", { colour: 4 }) && !go(s, 0, "w", { colour: "1" }));
  assert.ok(go(s, 0, "w", { colour: 2 }));
  assert.deepEqual([s.colour, s.turn], [2, 1]);
  assert.deepEqual(r.legal(s, cs("g1 r1 w")), cs("g1 w"));
});
test("skip, reverse and draw two", () => {
  const s = game(["rs r1 r2 r3", BIG, BIG.replaceAll("b", "g"), "r6 r+2 rr r9"], "r7");
  assert.ok(go(s, 0, "rs"));
  assert.deepEqual([s.turn, s.did[1]], [2, { t: "skipped" }]);
  s.turn = 3;
  assert.ok(go(s, 3, "rr"));
  assert.deepEqual([s.dir, s.turn], [-1, 2]);
  s.turn = 3;
  assert.ok(go(s, 3, "r+2"));
  assert.deepEqual([sizes(s)[2], s.turn, s.pending], [7, 1, null]); // going backwards now
  const two = game(["rr r1 r2", BIG], "r7");
  go(two, 0, "rr");
  assert.equal(two.turn, 0); // between two people a reverse is a skip
});
test("drawing: a card that fits may be played at once or kept, others end the turn", () => {
  const s = game(["b1 b2", "b3 b4"], "r7");
  s.deck.push(c("y3"), c("r3"));
  assert.ok(does(s, 0, "draw"));
  assert.deepEqual([s.drawn, s.turn], [c("r3"), 0]);
  assert.equal(r.view(s, 1).drawn, null);
  assert.ok(!does(s, 0, "draw") && !go(s, 0, "b1") && does(s, 0, "keep"));
  assert.equal(s.turn, 1);
  assert.ok(!does(s, 1, "keep") && does(s, 1, "draw"));
  assert.deepEqual([s.turn, sizes(s)], [0, [3, 3]]);
  const u = game(["b1 b2", BIG], "r7", { until: true });
  u.deck.push(c("r3"), c("y3"), c("g3"));
  does(u, 0, "draw");
  assert.deepEqual([u.drawn, sizes(u)[0], u.did[0].n], [c("r3"), 5, 3]);
  const must = game(["r1 b2", BIG], "r7", { must: true });
  assert.ok(!does(must, 0, "draw"));
  const only = game(["r1 w4", BIG], "r7", { must: true });
  only.hands[0] = cs("w4 r1").filter((x) => x !== c("r1"));
  assert.ok(!does(only, 0, "draw"), "an honest draw four must be played");
  must.hands[0] = cs("b2 b3");
  must.deck.push(c("r3"));
  assert.ok(does(must, 0, "draw") && !does(must, 0, "keep") && go(must, 0, "r3"));
});
test("wild draw four: taking it, and both ends of a challenge", () => {
  const start = (hand, o) => { const s = game([hand, "b1 b2 b3", BIG], "r7", o); assert.ok(go(s, 0, "w4", { colour: 3 })); return s; };
  let s = start("w4 b5 g5");
  assert.deepEqual([s.turn, s.pending.n, r.view(s, 1).pending.bluff], [1, 4, undefined]);
  assert.ok(!go(s, 1, "b1") && does(s, 1, "draw"));
  assert.deepEqual([sizes(s), s.turn], [[2, 7, 5], 2]);
  s = start("w4 b5 g5");
  assert.ok(!does(s, 2, "challenge") && does(s, 1, "challenge")); // it was honest
  assert.deepEqual([sizes(s), s.turn, s.news.t], [[2, 9, 5], 2, "honest"]);
  s = start("w4 r5 g5");
  assert.ok(does(s, 1, "challenge"));
  assert.deepEqual([sizes(s), s.turn, s.news.t, s.pending], [[6, 3, 5], 1, "bluff", null]);
  assert.ok(go(s, 1, "b1"));
  s = start("w4 r5 g5", { challenge: false });
  assert.deepEqual([sizes(s), s.turn], [[2, 7, 5], 2]);
});
test("stacking: same only, or anything", () => {
  const deal = (stack) => game(["r+2 r1 r2", "b+2 w4 b1", "g1 g2 g3"], "r7", { stack });
  let s = deal("same");
  go(s, 0, "r+2");
  assert.deepEqual(r.legal(s, s.hands[1]), cs("b+2"));
  assert.ok(go(s, 1, "b+2") && !does(s, 2, "challenge") && does(s, 2, "draw"));
  assert.deepEqual([sizes(s), s.turn], [[2, 2, 7], 0]);
  s = deal("any");
  go(s, 0, "r+2");
  assert.ok(go(s, 1, "w4", { colour: 0 }));
  assert.ok(!r.mayChallenge(s), "only a draw four on its own can be challenged");
  does(s, 2, "draw");
  assert.equal(sizes(s)[2], 9);
});
test("jump in: exactly the same card, out of turn", () => {
  const hands = ["r1 r2 r3", BIG, "r7#1 b7 w g1"];
  assert.ok(!go(game(hands, "r7"), 2, "r7#1"));
  const s = game(hands, "r7", { jump: true });
  assert.ok(!go(s, 2, "b7") && !go(s, 2, "w", { colour: 1 }) && go(s, 2, "r7#1"));
  assert.deepEqual([s.turn, s.news.t], [0, "jumped"]);
});
test("sevens swap and zeros move every hand along", () => {
  const s = game(["r7 r1 r0", BIG, "g1 g2"], "r9", { seven: true });
  assert.ok(!go(s, 0, "r7") && !go(s, 0, "r7", { to: 0 }) && !go(s, 0, "r7", { to: 9 }) && go(s, 0, "r7", { to: 1 }));
  assert.deepEqual(sizes(s), [5, 2, 2]);
  assert.ok(go(s, 1, "r0"));
  assert.deepEqual([s.hands[2], s.hands[0], s.hands[1]], [cs("r1"), cs("g1 g2"), cs(BIG)]);
  assert.equal(s.risk, null);
  const win = game(["r7", BIG, BIG.replaceAll("b", "y")], "r9", { seven: true });
  assert.ok(go(win, 0, "r7") && win.winner === 0);
});
test("the extra cards", () => {
  let s = game(["ra r1 r2 g1", BIG, "g1#1 g2"], "r9", { deck: "extra" });
  go(s, 0, "ra", { call: false });
  assert.deepEqual([s.hands[0], s.risk], [cs("g1"), 0]);
  s = game(["re r1 r2 g1", BIG, "g1#1 g2"], "r9", { deck: "extra" });
  go(s, 0, "re");
  assert.deepEqual([s.turn, s.did[1].t, s.did[2].t], [0, "skipped", "skipped"]);
  s = game(["wm r1 r2 g1", BIG, "g1#1 g2"], "r9", { deck: "extra" });
  go(s, 0, "wm", { colour: 1 });
  assert.deepEqual([sizes(s).sort(), s.colour], [[3, 3, 4], 1]);
  s = game(["wx r1 r2 g1", BIG, "g1#1 g2"], "r9", { deck: "extra" });
  assert.ok(!go(s, 0, "wx", { colour: 1 }) && go(s, 0, "wx", { colour: 1, to: 2 }));
  assert.deepEqual(sizes(s), [2, 5, 3]);
  s = game(["w10 r1 r2 g1", BIG, "g1#1 g2"], "r9", { deck: "merciless" });
  go(s, 0, "w10", { colour: 1 });
  assert.deepEqual([sizes(s)[1], s.turn], [15, 2]);
});
test("one card left: say so, or be caught until the next player moves", () => {
  const start = (o) => { const s = game(["r1 r2", "r3 r4 r5", BIG], "r7", o); go(s, 0, "r1", { call: false }); return s; };
  let s = start();
  assert.ok(s.risk === 0 && !does(s, 0, "catch") && does(s, 2, "catch") && !does(s, 1, "catch"));
  assert.equal(sizes(s)[0], 3);
  s = start();
  assert.ok(!does(s, 1, "call") && does(s, 0, "call") && !does(s, 2, "catch"));
  s = start();
  go(s, 1, "r3");
  assert.ok(!does(s, 2, "catch"));
  assert.equal(start({ call: 0 }).risk, null);
  s = start({ call: 4 });
  does(s, 1, "catch");
  assert.equal(sizes(s)[0], 5);
});
test("finishing: last cards still bite, and may have to be a number", () => {
  const s = game(["r+2", "r5 rs", "w g9"], "r7", { goal: "500" });
  s.deck.push(c("g1"), c("g2"));
  go(s, 0, "r+2");
  assert.deepEqual([s.phase, s.winner, s.points, s.score], ["done", 0, [5 + 20 + 3 + 50 + 9, 0, 0], [87, 0, 0]]);
  assert.ok(!go(s, 1, "r5") && does(s, 1, "next"));
  assert.deepEqual([s.phase, s.round, s.score], ["play", 2, [87, 0, 0]]);
  const plain = game(["rs", BIG], "r7", { plain: true });
  assert.ok(!go(plain, 0, "rs") && does(plain, 0, "draw"));
  const all = game(["ra r1", BIG], "r7", { plain: true, deck: "extra" });
  assert.ok(!go(all, 0, "ra") && go(all, 0, "r1"));
});
test("scoring: single rounds, lowest score, the end of a game, and partners", () => {
  const end = (o, score = [0, 0, 0, 0]) => { const s = game(["r1", "b9", "g2 g3", "w"], "r7", o, { score }); go(s, 0, "r1"); return s; };
  assert.deepEqual(end({}).points, [1, 0, 0, 0]);
  assert.deepEqual(end({ goal: "low" }).points, [0, 9, 5, 50]);
  assert.deepEqual(end({ goal: "low" }, [30, 10, 199, 9]).over, [1]);
  assert.deepEqual(end({ goal: "200" }, [150, 0, 0, 0]).over, [0]);
  const t = end({ goal: "200", teams: true }, [190, 0, 190, 0]);
  assert.deepEqual([t.points, t.over], [[59, 0, 59, 0], [0, 2]]);
  does(t, 3, "next");
  assert.deepEqual([t.over, t.score, t.round], [null, [0, 0, 0, 0], 1]);
});
test("the mercy rule: 25 cards and you are out", () => {
  const many = r.pack("merciless").filter((x) => r.colourOf(x) === 3).slice(0, 20).map((x) => x), start = (n) => { const s = game(Array(n).fill("r1"), "r7", { deck: "merciless", mercy: true }); s.hands[0] = [c("w10"), c("r1"), c("r2")]; s.hands[1] = many; return s; };
  const s = start(3);
  go(s, 0, "w10", { colour: 1 });
  assert.deepEqual([s.out, s.turn, s.hands[1], s.news.t, s.phase], [[false, true, false], 2, [], "out", "play"]);
  assert.ok(!does(s, 1, "draw") && s.owed[1] > 0);
  const two = start(2);
  go(two, 0, "w10", { colour: 1 });
  assert.deepEqual([two.phase, two.winner], ["done", 0]);
});
test("no card is ever lost, whatever the rules, and every game ends", () => {
  const pick = (list) => list[Math.floor(Math.random() * list.length)];
  for (let i = 0; i < 700; i++) {
    const o = Object.fromEntries(Object.entries(r.OPTIONS).map(([k, l]) => [k, pick(l)])), n = 2 + (i % 9), s = r.newGame(n, o), whole = [...s.hands.flat(), ...s.deck, ...s.pile].sort((a, b) => a - b).join();
    let steps = 0;
    while (s.phase === "play") {
      assert.ok(++steps < 2000 * n, JSON.stringify(o));
      const p = Math.random() < 0.3 ? Math.floor(Math.random() * n) : s.turn, m = choose(r.view(s, p));
      if (p === s.turn) assert.ok(m, "the player to move always has something to do");
      if (m) assert.ok(r.act(s, p, m), JSON.stringify([m, o, r.view(s, p)]));
      if (steps % 7 === 0 || s.phase === "done") assert.equal([...s.hands.flat(), ...s.deck, ...s.pile].sort((a, b) => a - b).join(), whole);
      assert.ok((s.phase === "done" || !s.out[s.turn]) && s.top === s.pile.at(-1));
    }
  }
});
test("a round that goes on too long goes to the lowest hand", () => {
  const s = game(["r1 r2 r3", "b1 b2", "g9 g8"], "r7", { goal: "200" });
  s.moves = s.began + r.LONG * 3 - 1;
  go(s, 0, "r3");
  assert.deepEqual([s.phase, s.winner, s.news.t, s.points], ["done", 0, "long", [3 + 17, 0, 0]]);
});
test("the computer: medium beats easy, and hard beats medium", () => {
  const share = (strong, weak, rounds) => { let won = 0;
    for (let i = 0; i < rounds; i++) {
      const s = r.newGame(2, {});
      while (s.phase === "play") { const p = s.risk !== null && Math.random() < 0.5 ? 1 - s.turn : s.turn, m = choose({ ...r.view(s, p), options: { ...s.options, level: p === 0 ? strong : weak } }); if (m) r.act(s, p, m); }
      won += s.winner === 0;
    }
    return won / rounds; };
  const a = share("medium", "easy", 3000), b = share("hard", "medium", 6000);
  assert.ok(a > 0.53, `medium won ${a}`);
  assert.ok(b > 0.51, `hard won ${b}`);
});
test("options: only real choices are taken, and the sets are told apart", () => {
  assert.deepEqual(r.clean({ hand: 99, stack: "constructor", jump: 1, seven: true, nonsense: 5 }), { ...r.clean({}), seven: true });
  assert.deepEqual(r.clean("x"), r.clean());
  for (const name of Object.keys(r.PRESETS)) assert.equal(r.presetOf(r.preset(name, { ...r.clean({}), goal: "500" })), name);
  assert.equal(r.presetOf(r.clean({ plain: true })), null);
});
test("every language has the same wording, and every option is explained", () => {
  const shape = (v) => (typeof v === "string" ? (v.match(/\{\d\}/g) ?? []).sort().join() : Array.isArray(v) ? v.map(shape) : Object.fromEntries(Object.keys(v).sort().map((k) => [k, shape(v[k])])));
  for (const l of ["zh", "ja"]) assert.deepEqual(shape(words[l]), shape(words.en), l);
  for (const [k, list] of Object.entries(r.OPTIONS)) { assert.equal(words.en["o_" + k].length, 2, k); if (typeof list[0] !== "boolean") for (const v of list) assert.ok(words.en[`v_${k}_${v}`], `${k} ${v}`); }
  for (const name of Object.keys(r.PRESETS)) assert.ok(words.en["set_" + name] && words.en["about_" + name]);
});

// --- Online ------------------------------------------------------------------------------------------------
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
const person = () => ({ got: [], send(m) { this.got.push(m); }, replaced() {}, get now() { return this.got.findLast((m) => m.t === "room"); } });
function table(people, times = {}, settings = {}) {
  const rooms = new PokerRooms({ times: { live: 0, away: 30, turn: 50, grace: 5, ...times } }), all = Array.from({ length: people }, person);
  all.forEach((p, i) => rooms.handle(p, { t: i ? "join" : "create", kind: "lastcard", name: "P" + i, code: all[0].room?.code, ...settings }));
  return { rooms, all, room: all[0].room };
}
test("online: the host sets the rules, and a game is played without showing anyone another hand", async () => {
  const { rooms, all: [a, b, d], room } = table(3);
  assert.throws(() => rooms.handle(b, { t: "setup", mode: { jump: true } }), /host_only/);
  rooms.handle(a, { t: "setup", mode: { jump: true, seven: true, hand: 1000, goal: "200" }, team: 5 });
  assert.deepEqual([b.now.mode.jump, b.now.mode.hand, b.now.team], [true, 7, 5]);
  rooms.handle(a, { t: "setup", mode: { stack: "any" } });
  assert.deepEqual([b.now.mode.jump, b.now.mode.stack], [true, "any"]);
  rooms.handle(a, { t: "start" });
  assert.equal(b.now.game.people.filter((x) => x.bot).length, 2);
  for (let i = 0; i < 9000 && room.match.state.phase === "play"; i++) {
    for (const p of [a, b, d]) {
      const g = p.now.game;
      if (g.phase !== "play") continue;
      assert.deepEqual([g.hands, g.deck, g.pile], [undefined, undefined, undefined]);
      assert.deepEqual(g.hand, r.sorted(room.match.state.hands[g.you]));
      const m = choose(g);
      if (m) try { rooms.handle(p, { ...m, t: "place" }); } catch (e) { assert.equal(e.message, "bad_target"); } // someone else was quicker
    }
    await wait(0);
  }
  assert.equal(a.now.game.phase, "done");
  for (const m of [{ act: "play", card: 1 }, { act: "nonsense" }, {}]) assert.throws(() => rooms.handle(b, { t: "place", ...m }), /bad_target/);
  rooms.handle(b, { t: "place", act: "next" });
  assert.equal(a.now.game.round, a.now.game.score.some(Boolean) ? 2 : 1);
  for (const p of [a, b, d]) rooms.handle(p, { t: "leave" });
});
test("online: the time limit plays for whoever's turn it is, and only if it was asked for", async () => {
  for (const timer of [true, false]) {
    const { rooms, all, room } = table(2, {}, { timer });
    rooms.handle(all[0], { t: "setup", team: 2 });
    rooms.handle(all[0], { t: "start" });
    assert.equal(!!all[1].now.game.deadline, timer);
    const was = r.moment(room.match.state);
    await wait(25);
    assert.equal(r.moment(room.match.state), was);
    await wait(250);
    assert.equal(r.moment(room.match.state) !== was, timer);
    for (const p of all) rooms.handle(p, { t: "leave" });
  }
});
test("online: what the room adds never replaces something the game itself sends", () => {
  for (const [kind, { rules }] of Object.entries(GAMES)) {
    const rooms = new PokerRooms(), all = [person(), person()];
    all.forEach((p, i) => rooms.handle(p, { t: i ? "join" : "create", kind, name: "P" + i, code: all[0].room?.code }));
    rooms.handle(all[0], { t: "start" });
    const g = all[0].now.game, own = JSON.parse(JSON.stringify(rules.view(all[0].room.match.state, g.you))), sent = JSON.parse(JSON.stringify(g));
    for (const [k, v] of Object.entries(own)) assert.deepEqual(sent[k], v, `${kind}: ${k}`);
    for (const p of all) rooms.handle(p, { t: "leave" });
  }
});
test("effects: what each action sets off, in order, and how long the computers wait for it", () => {
  const list = (s) => s.fx.list.map(({ t, ...x }) => [t, x]);
  const s = game(["rs r+2 rr w w4 r1 r2", BIG, BIG.replaceAll("b", "g"), "y1 y2 y3"], "r7", { challenge: false }), id = s.fx.id;
  go(s, 0, "rs");
  assert.deepEqual([s.fx.id, list(s)], [id + 1, [["skip", { to: [1] }]]]);
  assert.ok(!go(s, 1, "b1")); // refused, so nothing changes
  assert.equal(s.fx.id, id + 1);
  s.turn = 0; go(s, 0, "r+2");
  assert.deepEqual(list(s), [["plus", { n: 2, to: 1 }], ["take", { to: 1, n: 2 }]]);
  assert.ok(r.pace(s) * 650 > r.fxTime(s) && r.pace(s, 0) === 1.7 && r.pace(s, 0.5) < r.pace(s));
  s.turn = 0; go(s, 0, "rr");
  assert.deepEqual(list(s), [["reverse", { dir: -1 }]]);
  s.turn = 0; go(s, 0, "w", { colour: 2 });
  assert.deepEqual(list(s), [["colour", { colour: 2 }]]);
  s.turn = 0; go(s, 0, "w4", { colour: 0 });
  assert.deepEqual(list(s), [["plus", { n: 4, to: 3, colour: 0 }], ["take", { to: 3, n: 4 }]]);
  s.turn = 0; go(s, 0, "r1");
  assert.deepEqual(list(s), [["call", { p: 0 }]]);
  const t = game(["r1 r2", BIG, BIG], "r7");
  go(t, 0, "r1", { call: false });
  assert.deepEqual(list(t), []);
  does(t, 1, "catch");
  assert.deepEqual(list(t), [["caught", { p: 0 }], ["take", { to: 0, n: 2 }]]);
  const u = game(["w4 r1 r2", BIG], "r7");
  go(u, 0, "w4", { colour: 1 });
  does(u, 1, "challenge"); // they had red cards
  assert.deepEqual(list(u), [["bluff", { p: 0 }], ["take", { to: 0, n: 4 }]]);
  delete u.fx; // a game saved before there were effects
  assert.ok(r.pace(u) > 0 && does(u, 1, "draw") && u.fx.id === 1);
});
