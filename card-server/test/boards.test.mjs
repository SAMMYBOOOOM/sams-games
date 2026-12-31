import assert from "node:assert/strict";
import http from "node:http";
import { after, test } from "node:test";
import { WebSocket } from "ws";
import { canPlace, choose, leaving, newRound, place, solve } from "../../site/boards/endless/rules.js";
import { TEXT } from "../../site/boards/endless/text.js";
import { BoardRooms } from "../boards.mjs";
import { Rooms } from "../rooms.mjs";
import { attach } from "../server.mjs";

const after_ = [];
after(() => after_.forEach((f) => f()));
const playAll = (s, cells) => { for (const c of cells) assert.ok(place(s, c), `square ${c}`); return s; };

test("a fourth mark removes the oldest, and its square cannot be used in that move", () => {
  const s = playAll(newRound(0), [0, 1, 4, 8, 5, 3]); // three each, nobody has a line
  assert.equal(leaving(s), 0);
  assert.ok(!canPlace(s, 0));
  assert.ok(!place(s, 0) && !place(s, 9) && !place(s, -1) && !place(s, 1.5) && !place(s, "2"));
  playAll(s, [6]);
  assert.deepEqual(s.marks[0], [4, 5, 6]);
  assert.ok(!s.marks.flat().includes(0));
  assert.equal(leaving(s), 1);
  assert.ok(canPlace(s, 0));
});
test("three in a row wins and ends the round, but not with a mark that has gone", () => {
  const s = playAll(newRound(1), [0, 3, 1, 4, 2]);
  assert.equal(s.winner, 1);
  assert.deepEqual(s.line, [0, 1, 2]);
  assert.ok(!place(s, 8));
  const t = playAll(newRound(0), [0, 3, 1, 4, 5, 8, 2]); // 0 goes as 2 is placed
  assert.equal(t.winner, null);
});
test("every position is worked out: the first player wins by starting on a side, and only there", () => {
  const { value, depth } = solve();
  assert.equal(value[999999], 1);
  assert.equal(depth[999999], 13);
  for (let c = 0; c < 9; c++) assert.equal(value[999000 + c * 100 + 99], c % 2 ? -1 : 0);
});
test("the perfect computer wins every round it starts, and never loses to the other levels", () => {
  for (let i = 0; i < 60; i++) for (const rival of ["easy", "medium"]) for (const starter of [0, 1]) {
    const s = newRound(starter);
    let moves = 0;
    while (s.winner === null && moves++ < 200) place(s, choose(s, s.turn ? rival : "perfect"));
    if (starter === 0) assert.ok(s.winner === 0 && moves <= 13);
    if (rival === "easy") assert.notEqual(s.winner, 1);
  }
});
test("medium usually beats easy", () => {
  let wins = 0;
  for (let i = 0; i < 100; i++) {
    const s = newRound(i % 2);
    while (s.winner === null) place(s, choose(s, s.turn ? "medium" : "easy"));
    wins += s.winner;
  }
  assert.ok(wins > 65, `${wins} of 100`);
});
test("every language has the same wording", () => {
  const shape = (v) => (typeof v === "string" ? (v.match(/\{\d\}/g) ?? []).sort().join() : Array.isArray(v) ? v.map(shape) : Object.fromEntries(Object.keys(v).sort().map((k) => [k, shape(v[k])])));
  for (const l of ["zh", "ja"]) assert.deepEqual(shape(TEXT[l]), shape(TEXT.en), l);
});

// --- Online ---------------------------------------------------------------------------------------------
async function start(options) {
  const server = http.createServer(), boards = new BoardRooms(options);
  const front = attach(server, { "/cards/ws": new Rooms(), "/boards/ws": boards });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  after_.push(() => { front.close(); server.close(); });
  return { boards, url: `ws://127.0.0.1:${server.address().port}/boards/ws` };
}
async function person(url) {
  const ws = new WebSocket(url), waiting = [], p = { ws, room: null };
  p.until = (check) => new Promise((resolve, reject) => { const timer = setTimeout(() => reject(new Error("timed out: " + JSON.stringify(p.last))), 3000); waiting.push((m) => check(m) && (clearTimeout(timer), resolve(m), true)); });
  p.ask = (m, check) => { const a = p.until(check); ws.send(JSON.stringify(m)); return a; };
  ws.on("message", (data) => {
    const m = (p.last = JSON.parse(data));
    if (m.t === "seat") p.token = m.token;
    if (m.t === "room") p.room = m;
    for (const w of [...waiting]) if (w(m)) waiting.splice(waiting.indexOf(w), 1);
  });
  await new Promise((resolve, reject) => { ws.on("open", resolve); ws.on("error", reject); });
  return p;
}
const isRoom = (m) => m.t === "room", isError = (code) => (m) => m.t === "error" && m.code === code;
async function pair(url, timer = false) {
  const a = await person(url), b = await person(url);
  const { code } = await a.ask({ t: "create", name: "Ann", timer }, isRoom);
  const ready = a.until((m) => isRoom(m) && m.game);
  await b.ask({ t: "join", code, name: "小明" }, (m) => isRoom(m) && m.game);
  await ready;
  return { code, all: [a, b] };
}
async function moves(all, cells) {
  for (const cell of cells) {
    const both = Promise.all(all.map((p) => p.until(isRoom)));
    all[all[0].room.game.turn].ws.send(JSON.stringify({ t: "place", cell }));
    await both;
  }
}
test("two friends play online, take turns to start, and can come back", async () => {
  const { url } = await start(), { code, all } = await pair(url), first = all[0].room.game.turn;
  const third = await person(url);
  await third.ask({ t: "join", code, name: "X" }, isError("room_full"));
  await all[1 - first].ask({ t: "place", cell: 0 }, isError("not_your_turn"));
  await moves(all, [0]);
  await all[1 - first].ask({ t: "place", cell: 0 }, isError("bad_target"));
  await all[1 - first].ask({ t: "start" }, isError("bad_message"));
  await moves(all, [3, 1]);
  const gone = all[0].until((m) => isRoom(m) && !m.seats[1].online);
  all[1].ws.close();
  await gone;
  const back = await person(url);
  await back.ask({ t: "rejoin", code, token: all[1].token }, isRoom);
  all[1] = back;
  assert.deepEqual(back.room.game.marks[first], [0, 1]);
  await moves(all, [4, 2]);
  assert.equal(all[0].room.game.winner, first);
  assert.equal(all[1].room.game.score[first], 1);
  const both = Promise.all(all.map((p) => p.until((m) => isRoom(m) && m.game.round === 2)));
  for (const p of all) p.ws.send(JSON.stringify({ t: "next" }));
  await both;
  assert.equal(all[0].room.game.turn, 1 - first);
});
test("when one leaves, the other keeps the room and someone new can join", async () => {
  const { url, boards } = await start(), { code, all: [a, b] } = await pair(url, true);
  const alone = b.until((m) => isRoom(m) && !m.game);
  a.ws.send(JSON.stringify({ t: "leave" }));
  await alone;
  const c = await person(url);
  await c.ask({ t: "join", code, name: "Cy" }, (m) => isRoom(m) && m.game);
  assert.equal(c.room.timer, true);
  await c.ask({ t: "leave" }, (m) => m.t === "bye");
  await b.ask({ t: "leave" }, (m) => m.t === "bye");
  assert.equal(boards.rooms.size, 0);
});
test("the clock starts after the first move, and running out loses the round", async () => {
  const { url } = await start({ moveTime: 100 }), { all } = await pair(url, true), first = all[0].room.game.turn;
  assert.equal(all[0].room.game.deadline, null);
  const over = all[0].until((m) => isRoom(m) && m.game.winner !== null);
  await moves(all, [4]);
  assert.ok(all[0].room.game.deadline > all[0].room.now);
  const ends = all[0].room.game.deadline, again = await all[1].ask({ t: "sync" }, isRoom);
  assert.equal(again.game.deadline, ends); // asking again never restarts the clock
  await over;
  assert.equal(all[0].room.game.winner, first);
  assert.ok(all[0].room.game.late);
});
