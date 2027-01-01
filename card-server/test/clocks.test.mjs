// Chess clocks, taking moves back and draw offers, in the board game rooms.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { choose } from "../../site/boards/chess/computer.js";
import * as chess from "../../site/boards/chess/rules.js";
import { PRESETS, readTime } from "../../site/boards/clock.js";
import { BoardRooms } from "../boards.mjs";

const spot = (name) => (8 - name[1]) * 8 + name.charCodeAt(0) - 97, move = (m) => ({ t: "place", from: spot(m), to: spot(m.slice(2)) });
function pair(time, kind = "chess") {
  let clock = 1e6;
  const rooms = new BoardRooms({ now: () => clock }), person = () => ({ got: [], send(m) { this.got.push(m); }, replaced() {} }), a = person(), b = person();
  rooms.handle(a, { t: "create", name: "Ann", kind, ...(time ? { time } : {}) });
  rooms.handle(b, { t: "join", name: "Ben", kind, code: a.room.code });
  const room = a.room, g = () => room.match, of = (seat) => (seat ? b : a);
  return { rooms, room, g, of, mover: () => of(g().turn), other: () => of(1 - g().turn), wait: (ms) => { clock += ms; },
    play(...list) { for (const m of list) rooms.handle(this.mover(), move(m)); }, end() { rooms.stopClock(room); } };
}
const refuses = (f) => assert.throws(f, (e) => e.code === "wrong_phase" || e.message === "wrong_phase");

test("only sensible times are accepted", () => {
  for (const [base, inc] of Object.values(PRESETS).flat()) assert.deepEqual(readTime({ base, inc }), { base, inc });
  for (const bad of [null, 5, {}, { base: 1, inc: 0 }, { base: 300 }, { base: 300, inc: -1 }, { base: 300.5, inc: 0 }, { base: "300", inc: 0 }, { base: 1e9, inc: 0 }, { base: 300, inc: 999 }]) assert.equal(readTime(bad), null);
  assert.throws(() => pair({ base: 1, inc: 0 }));
  assert.equal(pair({ base: 300, inc: 0 }, "banqi").room.time, null); // banqi only has a time for each move
});
test("a chess clock runs only in a player's own turn, after the first move, and adds the extra seconds", () => {
  const p = pair({ base: 300, inc: 3 }), white = p.g().turn, black = 1 - white;
  assert.deepEqual(p.g().clocks, [300000, 300000]);
  p.wait(60000);
  p.play("e2e4"); // the first move is free
  assert.deepEqual(p.g().clocks, [300000, 300000]);
  p.wait(10000);
  p.play("e7e5");
  assert.equal(p.g().clocks[black], 293000);
  p.wait(4000);
  p.play("g1f3");
  assert.equal(p.g().clocks[white], 299000);
  assert.equal(p.g().clocks[black], 293000);
  assert.equal(p.of(0).got.at(-1).game.deadline - p.of(0).got.at(-1).now, 293000);
  p.end();
});
test("running out of a chess clock loses, unless the other side has only a king", async () => {
  for (const alone of [false, true]) {
    const rooms = new BoardRooms(), c = () => ({ send() {}, replaced() {} }), a = c(), b = c();
    rooms.handle(a, { t: "create", name: "Ann", kind: "chess", time: { base: 30, inc: 0 } });
    rooms.handle(b, { t: "join", name: "Ben", kind: "chess", code: a.room.code });
    const g = a.room.match, white = g.turn;
    g.clocks = [50, 50];
    if (alone) g.board = g.board.map((x, i) => (x >> 4 || x === chess.K || i === spot("e2") ? x : 0));
    rooms.handle(white ? b : a, move("e2e4"));
    if (alone) g.board[spot("e4")] = 0;
    await new Promise((r) => setTimeout(r, 1000));
    assert.equal(g.late, true);
    assert.equal(g.winner, alone ? -1 : white);
    assert.equal(g.clocks[1 - white], 0);
  }
});
test("a move is taken back only when the other player agrees, and the time used stays used", () => {
  const p = pair({ base: 300, inc: 0 });
  refuses(() => p.rooms.handle(p.mover(), { t: "ask", what: "undo" })); // nothing to take back
  p.play("e2e4", "e7e5");
  const white = p.g().turn, black = 1 - white;
  p.wait(5000);
  p.rooms.handle(p.of(white), { t: "ask", what: "undo" });
  refuses(() => p.rooms.handle(p.of(white), { t: "answer", what: "undo", yes: true })); // not by yourself
  refuses(() => p.rooms.handle(p.of(black), { t: "answer", what: "draw", yes: true })); // not what was asked
  p.rooms.handle(p.of(black), { t: "answer", what: "undo", yes: true }); // both moves go, since white is to move
  assert.equal(p.g().count, 0);
  assert.equal(p.g().turn, white);
  assert.deepEqual(p.g().board, chess.newRound(0).board);
  assert.equal(p.g().clocks[white], 295000);
  assert.equal(p.g().deadline, null); // as at the start, until the first move
  p.play("d2d4");
  p.rooms.handle(p.of(white), { t: "ask", what: "undo" });
  p.rooms.handle(p.of(black), { t: "answer", what: "undo", yes: false });
  refuses(() => p.rooms.handle(p.of(white), { t: "ask", what: "undo" })); // not again until someone moves
  assert.equal(p.g().count, 1);
  p.play("d7d5", "c2c4");
  p.rooms.handle(p.of(white), { t: "ask", what: "undo" });
  p.play("e7e6"); // playing on is an answer too
  assert.equal(p.g().ask, null);
  p.end();
});
test("a draw needs both players, and nobody scores", () => {
  const p = pair();
  p.play("e2e4");
  p.rooms.handle(p.mover(), { t: "ask", what: "draw" });
  assert.equal(p.g().winner, null);
  p.rooms.handle(p.other(), { t: "answer", what: "draw", yes: true });
  assert.deepEqual([p.g().winner, p.g().ended, p.g().score], [-1, "agreed", [0, 0]]);
  p.rooms.handle(p.of(0), { t: "next" });
  assert.deepEqual([p.g().winner, p.g().ended, p.g().ask], [null, null, null]);
});
test("the computer keeps to the time it is given", () => {
  const s = chess.newRound(0), from = Date.now();
  assert.ok(chess.canPlay(s, choose(s, "hard", Math.random, 80)));
  assert.ok(Date.now() - from < 1000);
});
test("the server gets a copy of every shared file it needs", () => {
  const root = join(import.meta.dirname, "../.."), deploy = readFileSync(join(root, "scripts/deploy.sh"), "utf8");
  for (const f of ["boards/search.js", "boards/clock.js"]) assert.ok(deploy.includes(f) && existsSync(join(root, "site", f)));
});
