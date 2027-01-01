import assert from "node:assert/strict";
import http from "node:http";
import { after, test } from "node:test";
import { readFileSync } from "node:fs";
import { WebSocket } from "ws";
import { canPlace, choose, leaving, newRound, place, solve } from "../../site/boards/endless/rules.js";
import * as dolls from "../../site/boards/matryoshka/rules.js";
import * as ultimate from "../../site/boards/ultimate/rules.js";
import { BoardRooms, GAMES } from "../boards.mjs";
import { Rooms } from "../rooms.mjs";
import { attach } from "../server.mjs";

// lobby.js imports by web address, which Node can't follow, so take just its wording.
const LOBBY_TEXT = new Function(readFileSync(new URL("../../site/assets/lobby.js", import.meta.url), "utf8").match(/const TEXT = \{.*?\n\};/s)[0] + "return TEXT;")();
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
test("the perfect computer wins every round it starts, and hardly ever loses to easy", () => {
  let lost = 0; // easy can stumble on a win when it starts: about one game in 2000
  for (let i = 0; i < 60; i++) for (const rival of ["easy", "medium"]) for (const starter of [0, 1]) {
    const s = newRound(starter);
    let moves = 0;
    while (s.winner === null && moves++ < 200) place(s, choose(s, s.turn ? rival : "perfect"));
    if (starter === 0) assert.ok(s.winner === 0 && moves <= 13);
    if (rival === "easy") lost += s.winner === 1;
  }
  assert.ok(lost <= 2, `${lost} lost`);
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
// --- Matryoshka -----------------------------------------------------------------------------------------
const S = 0, M = 1, L = 2;
const playMoves = (r, s, list) => { for (const m of list) assert.ok(r.play(s, m), JSON.stringify(m)); return s; };
test("dolls cover only smaller ones, and each player has two of each size", () => {
  const s = playMoves(dolls, dolls.newRound(0), [{ size: S, to: 4 }, { size: M, to: 4 }]);
  for (const bad of [{ size: S, to: 4 }, { size: M, to: 4 }, { from: 4, to: 0 }, { from: 0, to: 1 }, { size: 3, to: 0 }, { size: "2", to: 0 }, { size: L, to: 9 }, { size: L, to: "1" }, { size: L }, { from: "4", to: 1 }, { from: 1.5, to: 1 }, {}]) assert.ok(!dolls.play(s, bad), JSON.stringify(bad));
  playMoves(dolls, s, [{ size: L, to: 4 }, { size: S, to: 0 }]);
  assert.equal(dolls.topOwner(s.dolls, 4), 0);
  assert.ok(!dolls.play(s, { from: 4, to: 4 }));
  playMoves(dolls, s, [{ from: 4, to: 0 }]); // off the blue one, onto another
  assert.equal(dolls.topOwner(s.dolls, 4), 1);
  assert.equal(dolls.topOwner(s.dolls, 0), 0);
  playMoves(dolls, s, [{ size: S, to: 8 }, { size: L, to: 1 }, { size: L, to: 2 }]);
  assert.deepEqual(s.left, [[1, 2, 0], [0, 1, 1]]);
  assert.ok(!dolls.play(s, { size: L, to: 5 }));
});
test("uncovering the other player's line loses, unless the doll covers it again", () => {
  // Blue has 3 4 5, with orange's large doll on 4.
  const ready = () => playMoves(dolls, dolls.newRound(1), [{ size: S, to: 3 }, { size: S, to: 0 }, { size: S, to: 4 }, { size: L, to: 4 }, { size: M, to: 5 }, { size: S, to: 7 }, { size: M, to: 6 }]);
  const lost = ready();
  assert.equal(lost.winner, null);
  playMoves(dolls, lost, [{ from: 4, to: 1 }]);
  assert.equal(lost.winner, 1);
  assert.deepEqual(lost.line, [3, 4, 5]);
  const saved = playMoves(dolls, ready(), [{ from: 4, to: 3 }]);
  assert.equal(saved.winner, null);
});
test("a line that is uncovered beats one made in the same move", () => {
  const s = dolls.newRound(0);
  for (const [c, size, p] of [[3, S, 1], [4, S, 1], [5, S, 1], [4, L, 0], [0, S, 0], [1, S, 0]]) s.dolls[c * 3 + size] = p;
  playMoves(dolls, s, [{ from: 4, to: 2 }]);
  assert.equal(s.winner, 1);
});
test("the same position three times is a draw", () => {
  const s = playMoves(dolls, dolls.newRound(0), [{ size: L, to: 0 }, { size: L, to: 8 }]);
  const round = [{ from: 0, to: 1 }, { from: 8, to: 7 }, { from: 1, to: 0 }, { from: 7, to: 8 }];
  playMoves(dolls, s, round);
  assert.equal(s.winner, null);
  playMoves(dolls, s, round);
  assert.equal(s.winner, -1);
});

// --- Ultimate -------------------------------------------------------------------------------------------
test("the square chosen sends the other player to that board", () => {
  const s = playMoves(ultimate, ultimate.newRound(0), [{ cell: 2 }]);
  assert.equal(s.next, 2);
  for (const cell of [0, 30, 2, -1, 81, "19", 19.5, undefined]) assert.ok(!ultimate.play(s, { cell }), String(cell));
  assert.ok(ultimate.play(s, { cell: 2 * 9 + 4 }));
  assert.equal(s.next, 4);
});
test("a won board is closed, and being sent there gives a free choice", () => {
  // Cross takes board 0 with squares 0, 1, 2. Ring is sent there by the last one's twin.
  const s = playMoves(ultimate, ultimate.newRound(0), [{ cell: 0 }, { cell: 3 }, { cell: 27 }, { cell: 4 }, { cell: 36 }, { cell: 8 }, { cell: 72 }]);
  s.cells[1] = s.cells[2] = 0; s.cells[0] = -1; s.next = 0; s.turn = 0;
  assert.ok(ultimate.play(s, { cell: 0 }));
  assert.equal(s.boards[0], 0);
  assert.equal(s.next, -1);
  assert.ok(!ultimate.canPlace(s, 5) && ultimate.canPlace(s, 80) && ultimate.canPlace(s, 10));
});
test("three boards win, a full board counts for nobody, and no squares left is a draw", () => {
  const s = ultimate.newRound(0);
  s.boards[0] = s.boards[1] = 0;
  s.cells[18] = s.cells[19] = 0;
  s.next = 2;
  playMoves(ultimate, s, [{ cell: 20 }]);
  assert.equal(s.winner, 0);
  assert.deepEqual(s.line, [0, 1, 2]);
  const t = ultimate.newRound(0);
  t.boards = [0, 1, 0, 0, 1, 1, 1, 0, -1];
  [0, 1, 0, 0, 1, 1, 1, 0].forEach((p, i) => { t.cells[72 + i] = p; });
  playMoves(ultimate, t, [{ cell: 80 }]);
  assert.equal(t.boards[8], ultimate.SHARED);
  assert.equal(t.winner, -1);
});
for (const [name, r, random] of [
  ["Matryoshka", dolls, (s) => { const all = dolls.moves(s.dolls, s.left, s.turn).map(({ from, size, to }) => (from < 0 ? { size, to } : { from, to })); return all[Math.floor(Math.random() * all.length)]; }],
  ["Ultimate", ultimate, (s) => { const all = s.cells.map((_, cell) => cell).filter((c) => ultimate.canPlace(s, c)); return { cell: all[Math.floor(Math.random() * all.length)] }; }],
]) {
  test(`${name}: hundreds of random games always end, and every move offered is allowed`, () => {
    for (let i = 0; i < 300; i++) {
      const s = r.newRound(i % 2);
      let count = 0;
      while (s.winner === null) { assert.ok(count++ < 5000); assert.ok(r.play(s, random(s))); }
      assert.ok([0, 1, -1].includes(s.winner));
    }
  });
  test(`${name}: medium beats easy, and the computer takes a win`, () => {
    let wins = 0;
    for (let i = 0; i < 40; i++) {
      const s = r.newRound(i % 2);
      while (s.winner === null) assert.ok(r.play(s, r.choose(s, s.turn ? "medium" : "easy")));
      wins += s.winner === 1;
    }
    assert.ok(wins >= 28, `${wins} of 40`);
  });
}
test("the hard computers see a win and a threat", () => {
  const s = playMoves(dolls, dolls.newRound(0), [{ size: S, to: 0 }, { size: S, to: 3 }, { size: S, to: 1 }, { size: S, to: 4 }]);
  playMoves(dolls, s, [dolls.choose(s, "hard")]);
  assert.equal(s.winner, 0);
  const t = ultimate.newRound(1);
  t.boards[0] = t.boards[1] = 1;
  t.cells[18] = t.cells[19] = 1;
  t.next = 2;
  assert.equal(ultimate.choose(t, "hard").cell, 20);
});

test("every language has the same wording", async () => {
  const shape = (v) => (typeof v === "string" ? (v.match(/\{\d\}/g) ?? []).sort().join() : Array.isArray(v) ? v.map(shape) : Object.fromEntries(Object.keys(v).sort().map((k) => [k, shape(v[k])])));
  for (const id of [...Object.keys(GAMES), "daily", "review"]) {
    const { TEXT } = await import(`../../site/boards/${id}/text.js`);
    for (const l of ["zh", "ja"]) assert.deepEqual(shape(TEXT[l]), shape(TEXT.en), `${id} ${l}`);
  }
  for (const l of ["zh", "ja"]) assert.deepEqual(shape(LOBBY_TEXT[l]), shape(LOBBY_TEXT.en), l);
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
test("Sea Battle online: both place at once, and nobody is sent the other fleet", async () => {
  const { url } = await start(), a = await person(url), b = await person(url), ROWS = [0, 20, 40, 60, 80].map((at) => ({ at, down: false })), hidden = (p, q) => !p.room.game.fleets[q]?.some(Boolean);
  const { code } = await a.ask({ t: "create", name: "Ann", kind: "salvo", timer: true, options: { hidden: true, silent: "yes", more: 1 } }, isRoom);
  const ready = a.until((m) => isRoom(m) && m.game);
  await b.ask({ t: "join", code, name: "Bob", kind: "salvo" }, (m) => isRoom(m) && m.game);
  await ready;
  assert.deepEqual(a.room.game.options, { silent: false, hidden: true });
  await a.ask({ t: "place", ships: ROWS.slice(1) }, isError("bad_target"));
  const told = b.until(isRoom);
  await a.ask({ t: "place", ships: ROWS }, isRoom);
  await told;
  assert.ok(a.room.game.fleets[0] && hidden(b, 0) && a.room.game.deadline === null && b.room.game.deadline === null);
  await a.ask({ t: "place", ships: ROWS }, isError("not_your_turn"));
  const both = a.until(isRoom);
  await b.ask({ t: "place", ships: ROWS }, isRoom);
  await both;
  assert.ok(hidden(a, 1) && hidden(b, 0) && a.room.game.phase === "fire");
  const all = [a, b], g = a.room.game.turn;
  await all[1 - g].ask({ t: "place", cells: [0, 1, 2, 3, 9] }, isError("not_your_turn"));
  const seen = all[1 - g].until(isRoom);
  await all[g].ask({ t: "place", cells: [0, 1, 2, 3, 9] }, isRoom);
  await seen;
  assert.equal(all[g].room.game.last.hits, 4);
  assert.ok(all[g].room.game.last.shots.every((x) => x.hit === null), "only the count is told");
  assert.ok(a.room.game.deadline && hidden(a, 1) && hidden(b, 0));
});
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

test("each game is played online by its own rules, and a code opens the right game", async () => {
  const { url } = await start();
  const a = await person(url), b = await person(url);
  await a.ask({ t: "create", name: "Ann", kind: "toString" }, isError("bad_message"));
  const { code } = await a.ask({ t: "create", name: "Ann", kind: "matryoshka" }, isRoom);
  const sent = await b.ask({ t: "join", code, name: "Bo" }, (m) => m.t === "goto");
  assert.deepEqual(sent, { t: "goto", kind: "matryoshka", code });
  const both = a.until((m) => isRoom(m) && m.game);
  await b.ask({ t: "join", code, name: "Bo", kind: "matryoshka" }, (m) => isRoom(m) && m.game);
  await both;
  const all = [a, b], first = a.room.game.turn;
  assert.equal(a.room.kind, "matryoshka");
  assert.equal(a.room.game.seen, undefined);
  const go = async (m) => { const got = Promise.all(all.map((p) => p.until(isRoom))); all[all[0].room.game.turn].ws.send(JSON.stringify({ t: "place", ...m })); await got; };
  await all[first].ask({ t: "place", cell: 0 }, isError("bad_target"));
  // The first player uncovers the other's line, so the player who did not move wins.
  for (const m of [{ size: 0, to: 0 }, { size: 0, to: 3 }, { size: 0, to: 7 }, { size: 0, to: 4 }, { size: 2, to: 4 }, { size: 1, to: 5 }]) await go(m);
  assert.equal(all[0].room.game.winner, null);
  await go({ from: 4, to: 8 });
  assert.equal(all[0].room.game.winner, 1 - first);
  assert.equal(all[1].room.game.score[1 - first], 1);
});
test("a drawn round gives nobody a point", async () => {
  const { url } = await start(), a = await person(url), b = await person(url);
  const { code } = await a.ask({ t: "create", name: "Ann", kind: "matryoshka", timer: true }, isRoom);
  const ready = a.until((m) => isRoom(m) && m.game);
  await b.ask({ t: "join", code, name: "Bo", kind: "matryoshka" }, isRoom);
  await ready;
  const all = [a, b], loop = [{ from: 0, to: 1 }, { from: 8, to: 7 }, { from: 1, to: 0 }, { from: 7, to: 8 }];
  for (const m of [{ size: 2, to: 0 }, { size: 2, to: 8 }, ...loop, ...loop]) {
    const got = Promise.all(all.map((p) => p.until(isRoom)));
    all[a.room.game.turn].ws.send(JSON.stringify({ t: "place", ...m }));
    await got;
  }
  assert.equal(a.room.game.winner, -1);
  assert.deepEqual(a.room.game.score, [0, 0]);
  assert.equal(a.room.game.deadline, null);
});
