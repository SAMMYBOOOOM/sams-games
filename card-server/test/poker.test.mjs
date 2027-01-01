// Big 2 and Dou Dizhu: the rules. Cards are written as in "3d 10c As 2h sj bj".
import assert from "node:assert/strict";
import { test } from "node:test";
import * as big2 from "../../site/poker/big2/rules.js";
import * as ddz from "../../site/poker/doudizhu/rules.js";

const RANKS = ["3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K", "A", "2"];
export const c = (text) => text.split(" ").map((t) => (t === "sj" ? 52 : t === "bj" ? 53 : RANKS.indexOf(t.slice(0, -1)) * 4 + "dchs".indexOf(t.at(-1))));
// Ranks only, with suits filled in: "3 3 3 4"
const r = (text) => { const used = {}; return text.split(" ").map((t) => (t === "sj" ? 52 : t === "bj" ? 53 : RANKS.indexOf(t) * 4 + (used[t] = (used[t] ?? -1) + 1))); };

test("Big 2: what five cards make", () => {
  for (const [cards, type] of [["3d 4c 5h 6s 7d", "straight"], ["10d Jc Qh Ks Ad", "straight"], ["Ad 2c 3h 4s 5d", "straight"], ["2c 3h 4s 5d 6d", "straight"], ["3h 5h 9h Jh 2h", "flush"],
    ["9d 9c 9h 4s 4d", "full"], ["4d 4c 9h 9s 9d", "full"], ["6d 6c 6h 6s Kd", "four"], ["3d 6c 6h 6s 6d", "four"], ["10s Js Qs Ks As", "straightflush"], ["As 2s 3s 4s 5s", "straightflush"],
    ["Jd Qc Kh As 2d", undefined], ["Qd Kc Ah 2s 3d", undefined], ["Kd Ac 2h 3s 4d", undefined], ["3d 3c 4h 4s 5d", undefined], ["3d 4c 5h 6s 8d", undefined]]) assert.equal(big2.kindOf(c(cards))?.type, type, cards);
  for (const bad of ["3d 4d", "3d 3c 4d", "3d 3c 3h 3s", "3d 3c 4h 4s", "3d 4d 5d 6d 7d 8d"]) assert.equal(big2.kindOf(c(bad)), null, bad);
});
test("Big 2: what beats what, with the examples from pagat.com", () => {
  const order = (...list) => list.slice(1).forEach((b, i) => { const [x, y] = [list[i], b].map((t) => big2.kindOf(c(t))); assert.ok(big2.beats(y, x) && !big2.beats(x, y), `${b} should beat ${list[i]}`); });
  order("3d", "3c", "3h", "3s", "4d", "Ks", "Ad", "2d", "2s");
  order("Jc Js", "Qd Qh", "Qc Qs", "2d 2c");
  order("3d 3c 3h", "Kd Kc Kh", "2d 2c 2h");
  order("As 2c 3h 4s 5d", "2c 3h 4s 5d 6d", "3d 4c 5h 6s 7d", "3d 4c 5h 6s 7s", "9d 10c Jh Qs Kd", "10d Jc Qh Kd As", // straights
    "2d Jd 9d 6d 4d", "3c 5c 6c 7c 9c", "Ah Kh Qh 10h 7h", "2h 9h 5h 4h 3h", "9s 7s 6s 5s 3s", // flushes: the suit counts first
    "8d 8c 8h Ks Kd", "9d 9c 9h 4s 4d", "3d 3c 3h 3s 4d", "2d 2c 2h 2s 3d", "As 2s 3s 4s 5s", "10d Jd Qd Kd Ad", "10s Js Qs Ks As");
  assert.ok(!big2.beats(big2.kindOf(c("2d 2c")), big2.kindOf(c("3d"))) && !big2.beats(big2.kindOf(c("10s Js Qs Ks As")), big2.kindOf(c("3d 3c 3h"))));
});
test("Big 2: the three of diamonds starts, passing isn't for good, and the scoring", () => {
  const s = big2.newRound();
  assert.deepEqual([...s.hands.flat()].sort((a, b) => a - b), Array.from({ length: 52 }, (_, i) => i));
  assert.ok(s.hands[s.turn].includes(0));
  Object.assign(s, { hands: [c("3d 5d 9d"), c("4d 2s 2h"), c("6d 7d 8d"), c("3c 3h 4c 4h 5c 5h 6c 6h 7c 7h 8c")], turn: 0 });
  const go = (at, text) => big2.play(s, at, text === "pass" ? { pass: true } : { cards: c(text) });
  assert.equal(big2.wrong(s, c("5d")), "first");
  assert.ok(!go(0, "pass") && !go(1, "4d") && !go(0, "5d") && !go(0, "Ks") && go(0, "3d"));
  assert.ok(!big2.play(s, 1, { cards: [4, 4] }) && !big2.play(s, 1, { cards: "4" }) && !big2.play(s, 1, {}));
  assert.ok(go(1, "pass") && go(2, "6d") && go(3, "pass") && !go(0, "5d") && go(0, "9d") && go(1, "2h")); // player 1 passed before
  assert.ok(go(2, "pass") && go(3, "pass") && go(0, "pass"));
  assert.deepEqual([s.turn, s.table], [1, null]);
  assert.ok(go(1, "4d") && go(2, "pass") && go(3, "pass") && go(0, "pass") && go(1, "2s"));
  assert.deepEqual([s.winner, s.points], [1, [-1, 1 + 2 + 22, -2, -22]]);
  assert.deepEqual([1, 9, 10, 12, 13].map(big2.fine), [1, 9, 20, 24, 39]);
});
test("Dou Dizhu: what cards make", () => {
  for (const [cards, type] of [["3", "single"], ["bj", "single"], ["2 2", "pair"], ["sj bj", "rocket"], ["5 5 5", "three"], ["5 5 5 5", "bomb"], ["6 6 6 8", "threeone"], ["6 6 6 bj", "threeone"], ["Q Q Q 6 6", "threetwo"],
    ["8 9 10 J Q", "run"], ["3 4 5 6 7 8 9 10 J Q K A", "run"], ["10 10 J J Q Q K K", "pairs"], ["4 4 4 5 5 5", "plane"], ["7 7 7 8 8 8 3 6", "planeones"], ["4 4 4 5 5 5 9 9", "planeones"], ["4 4 4 5 5 5 2 bj", "planeones"],
    ["8 8 8 9 9 9 4 4 J J", "planetwos"], ["6 6 6 6 8 9", "fourtwo"], ["J J J J 9 9 Q Q", "fourpairs"]]) assert.equal(ddz.kindsOf(r(cards))[0]?.type, type, cards);
  for (const bad of ["3 4", "sj sj".replace("sj sj", "2 bj"), "3 4 5 6", "J Q K A 2", "3 3 4 4", "K K A A 2 2", "A A A 2 2 2", "3 3 3 4 4 4 6 7 7", "3 3 3 4 4 4 sj bj", "6 6 6 6 sj bj", "6 6 6 6 7 7", "3 3 3 sj bj", "3 3 3 4 4 4 5"]) assert.deepEqual(ddz.kindsOf(r(bad)), [], bad);
});
test("Dou Dizhu: what beats what", () => {
  const beats = (a, b) => !!ddz.against(ddz.kindsOf(r(a)), ddz.kindsOf(r(b))[0]);
  for (const [a, b] of [["4", "3"], ["sj", "2"], ["bj", "sj"], ["9 9 9 3", "8 8 8 A"], ["Q Q Q 6 6", "10 10 10 K K"], ["3 3 3 3", "2"], ["3 3 3 3", "K K K K 3 4"], ["4 4 4 4", "3 3 3 3"], ["sj bj", "2 2 2 2"], ["4 5 6 7 8", "3 4 5 6 7"], ["5 5 5 6 6 6 3 4", "4 4 4 5 5 5 9 9"]]) assert.ok(beats(a, b) && !beats(b, a), `${a} should beat ${b}`);
  for (const [a, b] of [["4 5 6 7 8 9", "3 4 5 6 7"], ["5 5", "3"], ["K K K K 3 4", "3"], ["4 4 4", "3 3 3 5"], ["3d", "3"].map(() => "5")]) assert.ok(!beats(a, b), `${a} should not beat ${b}`);
});
test("Dou Dizhu: bidding, as on pagat.com", () => {
  const s = ddz.newRound(), a = s.turn, b = (a + 1) % 3, d = (a + 2) % 3, before = s.hands.map((h) => h.length);
  assert.deepEqual(before, [17, 17, 17]);
  assert.equal(ddz.view(s, 0).bottom, null);
  assert.ok(!ddz.play(s, b, { bid: 1 }) && !ddz.play(s, a, { bid: 4 }) && !ddz.play(s, a, { pass: true }) && ddz.play(s, a, { bid: 1 }));
  assert.ok(!ddz.play(s, b, { bid: 1 }) && ddz.play(s, b, { bid: 0 }) && ddz.play(s, d, { bid: 2 }) && ddz.play(s, a, { bid: 0 }));
  assert.equal(s.phase, "bid"); // only one pass since the last bid
  assert.ok(ddz.play(s, b, { bid: 0 }));
  assert.deepEqual([s.phase, s.landlord, s.turn, s.hands[d].length, ddz.view(s, a).bottom.length], ["play", d, d, 20, 3]);
  const t = ddz.newRound(), old = t.hands;
  for (let i = 0; i < 3; i++) ddz.play(t, t.turn, { bid: 0 });
  assert.deepEqual([t.phase, t.again, t.bids], ["bid", 1, [null, null, null]]);
  assert.notDeepEqual(t.hands, old);
});
test("Dou Dizhu: bombs and a spring double the score, and the partners win together", () => {
  const start = (hands, bid = 3) => Object.assign(ddz.newRound(), { hands, phase: "play", landlord: 0, turn: 0, bid });
  const s = start([r("3 4 4 4 4"), r("5 6"), r("7 8")]);
  ddz.play(s, 0, { cards: r("4 4 4 4") }); ddz.play(s, 1, { pass: true }); ddz.play(s, 2, { pass: true }); ddz.play(s, 0, { cards: r("3") });
  assert.deepEqual(s.points, [24, -12, -12]); // 3, doubled by the bomb and by the spring
  const t = start([r("3 4"), r("5 6"), r("7")], 1);
  ddz.play(t, 0, { cards: r("3") }); ddz.play(t, 1, { pass: true }); ddz.play(t, 2, { cards: r("7") });
  assert.deepEqual([t.winner, t.spring, t.points], [2, true, [-4, 2, 2]]);
});
// Compares the list of plays with trying every set of cards.
test("Big 2: a straight flush doesn't hide the plain straight or flush", () => {
  const found = (hand) => new Set(big2.plays(c(hand)).map((p) => big2.kindOf(p).type));
  assert.ok(found("3d 4d 5d 6d 7d 5s").has("straight") && found("3d 4d 5d 6d 7d 9d").has("flush") && found("3d 4d 5d 6d 8d 7d Kd").has("flush"));
  for (let i = 0; i < 4000; i++) { // suits close together, so straight flushes are common
    const hand = [...new Set(Array.from({ length: 11 }, () => Math.floor(Math.random() * 9) * 4 + (Math.random() < 0.8 ? 0 : 1)))].sort((a, b) => a - b), all = new Set();
    if (hand.length > 9) continue;
    for (let m = 1; m < 1 << hand.length; m++) { const k = big2.kindOf(hand.filter((_, n) => m >> n & 1)); if (k) all.add(JSON.stringify(k)); }
    const got = new Set(big2.plays(hand).map((p) => JSON.stringify(big2.kindOf(p))));
    for (const k of all) assert.ok(got.has(k), `${hand}: ${k}`);
  }
});
test("the list of plays never misses a kind of play", () => {
  for (let i = 0; i < 60; i++) {
    const hand = ddz.newRound().hands[0].filter((_, n) => (n + i) % 3 !== 0).slice(0, 11), found = new Set(ddz.plays(hand).flatMap((p) => ddz.kindsOf(p)).map((k) => JSON.stringify(k))), all = new Set();
    for (let m = 1; m < 1 << hand.length; m++) for (const k of ddz.kindsOf(hand.filter((_, n) => m >> n & 1))) all.add(JSON.stringify(k));
    assert.deepEqual([...found].sort(), [...all].sort());
    const h2 = big2.newRound().hands[0], f2 = new Set(big2.plays(h2).map((p) => JSON.stringify(big2.kindOf(p)))), a2 = new Set();
    for (let m = 1; m < 1 << 13; m++) { const k = big2.kindOf(h2.filter((_, n) => m >> n & 1)); if (k) a2.add(JSON.stringify(k)); }
    assert.deepEqual([...f2].sort(), [...a2].sort());
  }
});

// --- Online ------------------------------------------------------------------------------------------------
import { PokerRooms } from "../poker.mjs";
import { choose as bigChoose } from "../../site/poker/big2/computer.js";
import { choose as ddzChoose } from "../../site/poker/doudizhu/computer.js";
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
const person = () => ({ got: [], send(m) { this.got.push(m); }, replaced() {}, get room_() { return this.got.findLast((m) => m.t === "room"); } });
function table(kind, people, options = {}, settings = {}) {
  const rooms = new PokerRooms({ times: { computer: 0, away: 30, turn: 60, grace: 5 }, ...options }), all = Array.from({ length: people }, person);
  all.forEach((p, i) => rooms.handle(p, { t: i ? "join" : "create", kind, name: "P" + i, code: all[0].room?.code, ...settings }));
  return { rooms, all, room: all[0].room };
}
const CHOOSE = { big2: bigChoose, doudizhu: ddzChoose };
// Each person plays as the computer would, from what they were sent.
function act({ rooms, all, room }) {
  for (const p of all) { const g = p.room_.game; if (g && g.winner === null && g.turn === g.you) return rooms.handle(p, { t: "place", ...CHOOSE[room.kind](g, "medium") }); }
}
test("online: whole games, with computers in the empty seats, and nobody is sent another hand", async () => {
  for (const [kind, people, size] of [["big2", 2, 4], ["big2", 4, 4], ["doudizhu", 2, 3], ["doudizhu", 3, 3]]) {
    const t = table(kind, people), { rooms, all, room } = t;
    assert.throws(() => rooms.handle(all[1], { t: "start" }), /host_only/);
    rooms.handle(all[0], { t: "start" });
    for (let round = 1; round < 4; round++) {
      for (let i = 0; i < 900 && room.match.state.winner === null; i++) {
        act(t);
        for (const p of all) {
          const g = p.room_.game;
          if (g.winner !== null) continue;
          assert.equal(g.hands, undefined);
          assert.deepEqual(g.hand, [...room.match.state.hands[g.you]].sort((a, b) => a - b));
          if (g.phase === "bid") assert.equal(g.bottom, null);
        }
        await wait(0);
      }
      const g = all[0].room_.game;
      assert.equal(g.people.length, size);
      assert.equal(g.people.filter((x) => x.bot).length, size - people);
      assert.equal(g.round, round);
      assert.equal(g.points.reduce((a, b) => a + b), 0);
      assert.equal(g.hands[g.winner].length, 0);
      rooms.handle(all[1], { t: "next" });
    }
  }
});
test("online: the computer plays for someone who leaves, is away, or runs out of time", async () => {
  const t = table("big2", 2), { rooms, all: [a, b], room } = t;
  rooms.handle(a, { t: "start" });
  rooms.handle(b, { t: "leave" });
  for (let i = 0; i < 900 && room.match.state.winner === null; i++) { act({ ...t, all: [a] }); await wait(0); }
  assert.notEqual(room.match.state.winner, null);
  rooms.handle(a, { t: "lobby" });
  assert.deepEqual([room.seats.length, room.match], [1, null]);
  // Away: after a while someone else plays, and they can come back to the same hand
  const u = table("doudizhu", 3), [x, y, z] = u.all;
  u.rooms.handle(x, { t: "start" });
  const turn = () => u.room.match.state.turn, seat = u.room.match.places[turn()], gone = u.all[seat], was = turn(), token = u.room.seats[seat].token;
  u.rooms.disconnect(gone);
  assert.equal(turn(), was);
  await wait(80);
  assert.notEqual([x, y, z].find((p) => p !== gone).room_.game.turn, was);
  const back = person();
  u.rooms.handle(back, { t: "rejoin", code: u.room.code, token });
  assert.equal(back.room_.game.you, was);
  // Nobody there at all: it waits
  for (const p of [x, y, z, back]) if (p.room) u.rooms.disconnect(p);
  const still = JSON.stringify(u.room.match);
  await wait(80);
  assert.equal(JSON.stringify(u.room.match), still);
  const timed = table("big2", 4, {}, { timer: true });
  timed.rooms.handle(timed.all[0], { t: "start" });
  const first = timed.room.match.state.turn;
  assert.ok(timed.all[0].room_.game.deadline > timed.all[0].room_.now);
  await wait(110);
  assert.notDeepEqual([timed.room.match.state.turn, timed.room.match.state.gone.length], [first, 0]);
  timed.room.match.state.winner = 0; // stops the clock
});
test("online: bad messages are refused, and a code opens the right game", () => {
  const { rooms, all: [a, b], room } = table("big2", 2), late = person();
  rooms.handle(late, { t: "join", kind: "doudizhu", name: "Late", code: room.code });
  assert.deepEqual(late.got.at(-1), { t: "goto", kind: "big2", code: room.code });
  assert.throws(() => rooms.handle(person(), { t: "create", kind: "constructor", name: "X" }), /bad_message/);
  rooms.handle(a, { t: "start" });
  assert.throws(() => rooms.handle(late, { t: "join", kind: "big2", name: "Late", code: room.code }), /already_started/);
  for (const m of [{}, { cards: [99] }, { cards: [0, 0] }, { cards: "0" }, { cards: { length: 1 } }, { bid: 3 }]) for (const p of [a, b]) assert.throws(() => rooms.handle(p, { t: "place", ...m }), /bad_target|not_your_turn/);
  assert.throws(() => rooms.handle(a, { t: "lobby" }), /wrong_phase/);
  const alone = table("doudizhu", 1);
  assert.throws(() => alone.rooms.handle(alone.all[0], { t: "start" }), /player_count/);
});
