// Safecrackers: poker hands, the rules of a heist, the special cards, and online teams.
import assert from "node:assert/strict";
import { test } from "node:test";
import { PokerRooms } from "../poker.mjs";
import { choose } from "../../site/poker/safecrackers/computer.js";
import * as r from "../../site/poker/safecrackers/rules.js";

const RANKS = ["3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K", "A", "2"];
const c = (text) => text.split(" ").map((t) => (t === "XJ" ? r.JACK : RANKS.indexOf(t.slice(0, -1)) * 4 + "dchs".indexOf(t.at(-1))));
const hand = (text) => r.score(c(text));

test("poker hands, from weak to strong", () => {
  const order = ["2d 4c 6h 8s 10d 7c 3h", "2d 4c 6h 8s Jd 7c 3h", "Ad Kc 6h 8s 10d 7c 3h", "2d 2c 6h 8s 10d 7c 3h", "2d 2c 6h 8s Jd 7c 3h", "Ad Ac 6h 8s 10d 7c 3h", "3d 3c 2h 2s 10d 7c 4h", "Ad Ac 2h 2s 10d 7c 4h", "Ad Ac 2h 2s Jd 7c 4h", "2d 2c 2h 9s 10d 7c 4h",
    "Ad 2c 3h 4s 5d Kc Kh", "2c 3h 4s 5d 6d Kc Kh", "10d Jc Qh Ks Ad Ac 2h", "2d 4d 6d 8d 9d 7c 3h", "Ad 3d 4d 5d 9d 7c 3h", "2d 2c 2h Ad Ac 7c 3h", "3d 3c 3h 2d 2c 7c 9h", "2d 2c 2h 2s Ac 7c 3h", "3d 3c 3h 3s 4c 7c 2h", "Ad 2d 3d 4d 5d Ac Ah", "9s 10s Js Qs Ks Ac Ah", "10s Js Qs Ks As Ac Ah"].map(hand);
  order.slice(1).forEach((v, i) => assert.ok(v > order[i], `hand ${i + 1}`));
  assert.deepEqual([3, 9, 11, 14, 16, 18, 20, 21].map((i) => r.kindOf(order[i])), [1, 3, 4, 5, 6, 7, 8, 9]);
  assert.equal(r.kindOf(hand("Jd Qc Kh As 2d 7c 9h")), 0); // no going round the corner
  assert.equal(hand("3d 3c 3h 5d 5c 5h 2s"), hand("3s 3c 5s 5d 5c 7h 8s")); // two threes of a kind: the lower is a pair
  // A true tie, and the example in the printed rules
  assert.equal(hand("2d 2c Ah 10s 7d 4c 3h"), hand("2d 2c Ah 10s 7d 5c 3h"));
  assert.ok(hand("2d 2c Ah Js 7d 4c 3h") > hand("2d 2c Ah 10s 7d 5c 3h"));
  assert.ok(hand("Jd Jc Jh Js XJ Qc 3h") > hand("Jd Jc Jh Js 10c 9c 3h"));
  assert.equal(r.kindOf(hand("Jd Jc Jh Js XJ 2c 3h")), 7);
  assert.equal(r.kindOf(hand("2s 4s 6s 8s XJ 3c 9d")), 0); // the extra jack has no suit
});
test("the hand score agrees with trying every five cards", () => {
  for (let i = 0; i < 1500; i++) {
    const all = []; // seven different cards
    while (all.length < 7) { const card = Math.floor(Math.random() * 53); if (!all.includes(card)) all.push(card); }
    const best = r.bestFive(all);
    assert.equal(r.score(best), r.score(all), all.join());
  }
});
const fixed = (over) => Object.assign(r.newGame(3), over);
const goal = (s, stars) => { stars.forEach((star, p) => assert.ok(r.act(s, p, { act: "take", star, round: s.round }))); stars.forEach((_, p) => assert.ok(r.act(s, p, { act: "ready", round: s.round }))); };
const set = (s, hands, board) => { s.hands = hands.map(c); const all = c(board); s.deck = [...all.slice(0, 5), ...s.deck.filter((x) => !all.includes(x) && !s.hands.flat().includes(x))]; return s; };
const HANDS = ["4c 6h", "Kc 9h", "As Ah"], BOARD = "2d 9s 10d 7c 3h"; // 1, 2 and 3 stars

test("a heist: chips from the middle and from each other, one each, and the order decides", () => {
  const s = set(fixed(), HANDS, BOARD), take = (p, star, round = 0) => r.act(s, p, { act: "take", star, round });
  assert.ok(take(0, 3) && take(1, 3) && !take(1, 3) && !take(1, 4) && !take(1, 0) && !take(1, "3") && !take(1, 2, 1));
  assert.deepEqual(s.chips[0], [0, 3, 0]);
  assert.ok(!r.act(s, 1, { act: "ready", round: 0 })); // not everyone has one
  assert.ok(take(1, 2) && take(2, 3) && take(0, 1) && r.act(s, 0, { act: "ready", round: 0 }) && r.act(s, 1, { act: "ready", round: 0 }));
  assert.ok(take(2, 1) && take(2, 3) && take(0, 1)); // a change means everyone says ready again
  assert.deepEqual([s.ready, s.round], [[false, false, false], 0]);
  for (const p of [0, 1, 2]) r.act(s, p, { act: "ready", round: 0 });
  assert.deepEqual([s.round, s.board], [1, c("2d 9s 10d")]);
  goal(s, [1, 2, 3]); goal(s, [3, 2, 1]);
  assert.equal(r.view(s, 0).hands, null);
  goal(s, [1, 2, 3]);
  assert.deepEqual([s.phase, s.result.ok, s.result.kinds, s.vaults], ["done", true, [0, 1, 1], 1]);
  assert.ok(r.act(s, 2, { act: "next" }) && s.heist === 2 && !s.active.length);
  for (let i = 0; i < 3; i++) { set(s, HANDS, BOARD); for (const x of [[1, 2, 3], [1, 2, 3], [1, 2, 3], [1, 3, 2]]) goal(s, x); assert.deepEqual(s.result.wrong, [2].map(() => 1).map(() => s.result.order[2])); if (i < 2) r.act(s, 0, { act: "next" }); }
  assert.deepEqual([s.over, s.alarms], ["lost", 3]);
  r.act(s, 0, { act: "next" });
  assert.deepEqual([s.heist, s.vaults, s.alarms], [1, 0, 0]);
});
test("equal hands can be in either order", () => {
  for (const last of [[1, 2, 3], [2, 1, 3]]) { const s = set(fixed(), ["4c 5h", "4d 5s", "As Ah"], "Kd 9s 10d 7c Jh"); for (let i = 0; i < 3; i++) goal(s, [1, 2, 3]); goal(s, last); assert.ok(s.result.ok); }
});
// A game about to start a heist with these special cards
const withCards = (active, helper = null, hands = HANDS, board = BOARD) => {
  const s = r.newGame(3, "advanced");
  Object.assign(s, { phase: "done", result: { ok: !helper }, over: null, obstacles: [...active], helpers: [helper], always: null });
  r.next(s);
  s.active = active; // more than one, as in the harder modes
  return s;
};
test("obstacles", () => {
  let s = withCards([r.SKIP_FIRST]);
  assert.deepEqual([s.round, s.board.length], [1, 3]);
  s = withCards([r.LOCK_LOW, r.LOCK_HIGH]);
  assert.ok(r.act(s, 0, { act: "take", star: 1, round: 0 }) && !r.act(s, 1, { act: "take", star: 1, round: 0 }) && !r.act(s, 0, { act: "take", star: 2, round: 0 }) && !r.act(s, 0, { act: "drop", round: 0 }) && r.act(s, 1, { act: "take", star: 3, round: 0 }) && !r.act(s, 2, { act: "take", star: 3, round: 0 }));
  for (const [card, board, who] of [[r.FACES_REDRAW, "2d Js 10d 7c 3h", 0], [r.FACES_REDRAW, BOARD, null], [r.PLAIN_REDRAW, BOARD, 2], [r.PLAIN_REDRAW, "2d Js 10d 7c 3h", null]]) {
    s = set(withCards([card]), HANDS, board); goal(s, [1, 2, 3]);
    assert.equal(s.redrawn, who);
    HANDS.forEach((h, p) => (p === who ? assert.notDeepEqual : assert.deepEqual)(s.hands[p], c(h)));
  }
  s = withCards([r.SKIP_THIRD]); goal(s, [1, 2, 3]); goal(s, [1, 2, 3]);
  assert.deepEqual([s.round, s.board.length], [3, 5]);
  s = withCards([r.FORGET]); goal(s, [1, 2, 3]);
  assert.deepEqual(r.view(s, 0).chips.slice(0, 2), [null, [0, 0, 0]]);
  assert.ok(withCards([r.THREE_CARDS]).hands.every((h) => h.length === 3));
});
test("obstacles: guessing the strongest hand", () => {
  for (const [card, right, wrong] of [[r.GUESS_CARD, 12, 11], [r.GUESS_HAND, 1, 2]]) for (const good of [true, false]) {
    const s = set(withCards([card]), HANDS, BOARD); for (let i = 0; i < 4; i++) goal(s, [1, 2, 3]);
    assert.equal(s.phase, "guess");
    assert.deepEqual(r.view(s, 0).hands, [c(HANDS[0]), c(HANDS[1]), null]);
    assert.ok(!r.act(s, 2, { act: "guess", value: right }) && !r.act(s, 0, { act: "guess", value: 13 }) && r.act(s, 0, { act: "guess", value: good ? right : wrong }) && r.act(s, 1, { act: "guess", value: 5 }));
    assert.equal(s.phase, "guess"); // they have to agree
    r.act(s, 1, { act: "guess", value: good ? right : wrong });
    assert.deepEqual([s.phase, s.result.ok], ["done", good]);
  }
});
test("helpers", () => {
  const use = (helper, plan, hands = HANDS) => { const s = set(withCards([], helper), hands, BOARD); assert.ok(r.act(s, 0, { act: "plan", ...plan })); assert.ok(!r.act(s, 0, { act: "agree" }) && r.act(s, 1, { act: "agree" }) && !s.used && r.act(s, 2, { act: "agree" }) && s.used); return s; };
  let s = use(r.SHOW_ONE, { who: 1, to: 2 });
  assert.ok(!r.act(s, 0, { act: "take", star: 1, round: 0 }) && !r.act(s, 1, { act: "card", card: c("As")[0] }) && r.act(s, 1, { act: "card", card: c("Kc")[0] }));
  assert.deepEqual([0, 1, 2].map((p) => r.view(s, p).seen.card), [undefined, c("Kc")[0], c("Kc")[0]]);
  assert.deepEqual(use(r.TELL_HAND, { who: 2 }).told, [{ by: 2, round: 0, kind: "hand", n: 1 }]);
  assert.equal(use(r.TELL_COUNT, { who: 2, value: 12 }).told[0].n, 2);
  s = use(r.DRAW_ONE, { who: 0 });
  assert.equal(s.hands[0].length, 3);
  assert.ok(r.act(s, 0, { act: "card", card: c("4c")[0] }) && s.hands[0].length === 2 && !s.pending);
  s = use(r.TAKE_JACK, { who: 0 });
  assert.ok(!r.act(s, 0, { act: "card", card: r.JACK }) && r.act(s, 0, { act: "card", card: c("4c")[0] }) && s.hands[0].includes(r.JACK));
  s = use(r.WIN_TIES, { who: 1 }); for (let i = 0; i < 4; i++) goal(s, [1, 3, 2]); // a pair of nines now beats aces
  assert.ok(s.result.ok);
  s = withCards([], r.PASS_LEFT);
  const old = s.hands.map((h) => [...h]);
  for (const p of [0, 1, 2]) assert.ok(r.act(s, p, { act: "card", card: s.hands[p][0] }));
  s.hands.forEach((h, p) => assert.deepEqual(h, [old[p][1], old[(p + 2) % 3][0]]));
  s = withCards([], r.MIX);
  assert.deepEqual([...s.hands.flat()].sort(), [...s.before.flat()].sort());
  assert.equal(r.view(s, 1).before.length, 2);
  assert.deepEqual([withCards([], r.TELL_FACES).told.length, withCards([], r.TELL_SUM).told.length, r.sumOf(c("10c 7d")), r.sumOf(c("Qc 3d")), r.sumOf(c("Ac 10d"))], [3, 3, 17, 13, 21]);
  s = withCards([], r.WIN_TIES); r.act(s, 0, { act: "plan", who: 0 });
  assert.ok(r.act(s, 2, { act: "refuse" }) && !s.plan && !s.used);
});
test("modes: which special cards are out", () => {
  const end = (s, ok) => { Object.assign(s, { phase: "done", result: { ok } }); r.next(s); };
  const a = r.newGame(4, "advanced"); assert.ok(!a.active.length && !a.helper);
  end(a, true); assert.ok(a.active.length === 1 && !a.helper); end(a, false); assert.ok(!a.active.length && a.helper); assert.equal(a.obstacles.length, 10); end(a, true); assert.equal(a.helpers.length, 10);
  const p = r.newGame(4, "pro"), always = p.active[0]; end(p, false); assert.ok(p.active.length === 1 && p.active[0] === always && p.helper); end(p, true); assert.ok(p.active.length === 2 && p.active[0] === always);
  const m = r.newGame(4, "master"); assert.equal(m.limit, 2);
  for (let i = 0; i < 20; i++) { const high = Math.max(...m.active); end(m, i % 2 === 0); assert.ok(m.active.length === 2 && m.active.includes(high) && !m.active.includes(1) && !m.helper && new Set([...m.active, ...m.obstacles]).size === 9); }
});
test("nobody is sent the deck or another hand", () => {
  for (const mode of r.MODES) for (let i = 0; i < 8; i++) { const s = r.newGame(5, mode), v = r.view(s, 2); for (const k of ["deck", "obstacles", "helpers"]) assert.equal(v[k], undefined); assert.equal(v.hands, null); }
});

const wait = (ms) => new Promise((done) => setTimeout(done, ms));
const person = () => ({ got: [], send(m) { this.got.push(m); }, replaced() {}, get now() { return this.got.findLast((m) => m.t === "room"); } });
test("online: a team plays whole games, and computers fill in for those who leave or are away", async () => {
  const rooms = new PokerRooms({ times: { live: 0, away: 40 } }), all = [person(), person(), person()], [a, b, d] = all;
  rooms.handle(a, { t: "create", kind: "safecrackers", name: "A" });
  const { room } = a;
  for (const [i, p] of [b, d].entries()) rooms.handle(p, { t: "join", kind: "safecrackers", name: "P" + i, code: room.code });
  assert.throws(() => rooms.handle(b, { t: "setup", mode: "pro" }), /host_only/);
  rooms.handle(a, { t: "setup", mode: "pro" }); rooms.handle(a, { t: "setup", team: 5 }); rooms.handle(a, { t: "setup", team: 9 });
  assert.deepEqual([b.now.mode, b.now.team], ["pro", 5]);
  rooms.handle(a, { t: "start" });
  assert.equal(a.now.game.n, 5);
  assert.throws(() => rooms.handle(a, { t: "place", act: "constructor" }), /bad_target/);
  const play = async (people, until) => { for (let i = 0; i < 800 && !until(); i++) { for (const p of people) { const m = choose(p.now.game); if (m) { try { rooms.handle(p, { t: "place", ...m }); } catch {} } } await wait(0); } assert.ok(until()); };
  await play(all, () => room.match.state.phase === "done");
  assert.equal(a.now.game.hands.length, 5);
  rooms.handle(b, { t: "place", act: "next" });
  rooms.handle(d, { t: "leave" });
  rooms.disconnect(b);
  await play([a], () => room.match.state.phase === "done"); // b is away and d has left
  rooms.handle(a, { t: "lobby" });
  assert.deepEqual([room.match, room.seats.length], [null, 2]);
});
test("online: a clock that runs a moment early doesn't leave a team waiting", async () => {
  for (let i = 0; i < 25; i++) {
    let skew = 0;
    const rooms = new PokerRooms({ now: () => Date.now() - skew, times: { live: 1, away: 12 } }), a = person(), b = person();
    rooms.handle(a, { t: "create", kind: "safecrackers", name: "A" });
    rooms.handle(b, { t: "join", kind: "safecrackers", name: "B", code: a.room.code });
    rooms.handle(a, { t: "start" });
    const { state, places } = a.room.match, place = places.indexOf(1);
    rooms.disconnect(b);
    skew = 2;
    for (let n = 0; n < 200 && !state.chips[0][place]; n++) await wait(5);
    assert.ok(state.chips[0][place] > 0, "the computer took a chip for the one who is away");
    rooms.disconnect(a);
  }
});
