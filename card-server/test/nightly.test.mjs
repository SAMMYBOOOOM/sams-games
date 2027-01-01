// The night's work, the saved games and the web addresses that show them.
import assert from "node:assert/strict";
import http from "node:http";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { Archive, api } from "../archive.mjs";
import { BoardRooms } from "../boards.mjs";
import { dayIn, nightly } from "../nightly.mjs";
import { GAMES } from "../puzzles.mjs";
import { review } from "../review.mjs";

const folders = [], folder = () => { const f = mkdtempSync(join(tmpdir(), "sams-games-")); folders.push(f); return f; };
after(() => folders.forEach((f) => rmSync(f, { recursive: true, force: true })));
const play = (kind, s, list) => { for (const m of list) assert.ok(GAMES[kind].rules.play(s, m), JSON.stringify(m)); return s; };

// 1 e4 e5 2 Bc4 Nc6 3 Qh5 Nf6?? 4 Qxf7 mate
const SCHOLAR = [[52, 36], [12, 28], [61, 34], [1, 18], [59, 31], [6, 21], [31, 13]].map(([from, to]) => ({ from, to }));
test("a review finds the move that allowed checkmate, and a better one", () => {
  const { rules } = GAMES.chess, found = review({ kind: "chess", starter: 1, moves: SCHOLAR.map(rules.pack) }, { quick: 60, careful: 200 });
  const worst = found.mistakes.reduce((a, b) => (b.drop > a.drop ? b : a));
  assert.equal(worst.ply, 5);
  assert.notEqual(worst.better, worst.played);
  assert.equal(worst.reply, rules.pack(SCHOLAR[6]));
  assert.equal(found.chances.length, 8);
  assert.equal(found.chances[7], 100);
  const s = play("chess", rules.newRound(1), SCHOLAR.slice(0, 5));
  assert.ok(rules.canPlay(s, rules.unpack(worst.better)));
});
test("the night's work: puzzles once a day, reviews for waiting games, and old files cleared", () => {
  const where = folder(), archive = new Archive(where), { rules } = GAMES.chess, now = Date.now(), today = dayIn("America/Chicago");
  const game = { id: "ABCDE-1", kind: "chess", names: ["A", "B"], starter: 0, moves: SCHOLAR.map(rules.pack), winner: 0, ended: "mate", when: now - 1000 };
  archive.add(game);
  archive.add({ ...game, id: "ABCDE-2", when: now - 40 * 86400000 });
  archive.add({ ...game, id: "ABCDE-3", moves: [1, 2, 3] }); // broken: must not stop the others
  archive.write("puzzles", "2020-01-01", { day: "2020-01-01", puzzles: [] });
  const run = () => nightly({ folder: where, hours: 0.01, puzzleHours: 0.01, log() {}, wanted: { 1: 1 }, enough: 1, effort: { quick: 30, careful: 60 } }), error = console.error;
  console.error = () => {};
  try { run(); } finally { console.error = error; }
  assert.ok(archive.read("games", "ABCDE-1").review.mistakes.length);
  assert.ok(archive.read("games", "ABCDE-3").failed);
  assert.deepEqual([archive.ids("games"), archive.ids("puzzles")], [["ABCDE-1", "ABCDE-3"], [today]]);
  const first = JSON.stringify(archive.read("puzzles", today));
  run();
  assert.equal(JSON.stringify(archive.read("puzzles", today)), first);
});
test("2 am in the evening of another zone is still the right date", () => {
  assert.equal(dayIn("America/Chicago", Date.UTC(2027, 0, 2, 8)), "2027-01-02");
  assert.equal(dayIn("America/Chicago", Date.UTC(2027, 0, 2, 5)), "2027-01-01");
});

// --- Rooms ------------------------------------------------------------------------------------------------
function pair(rooms, kind) {
  const person = (name) => { const c = { name, got: [], room: null, seat: null, send: (m) => c.got.push(m), replaced() {} }; return c; };
  const a = person("Ann"), b = person("Ben");
  rooms.handle(a, { t: "create", kind, name: "Ann" });
  rooms.handle(b, { t: "join", kind, name: "Ben", code: a.room.code });
  return { a, b, room: a.room, last: (c) => c.got.filter((m) => m.t === "room").at(-1), turn: () => [a, b][a.room.match.turn] };
}
function shuffle(rooms, p, kind, count) { // plays any allowed moves
  const { rules } = GAMES[kind];
  for (let i = 0; i < count && p.room.match.winner === null; i++) rooms.handle(p.turn(), { t: "place", ...rules.movesFrom(p.room.match, -1)[0] });
}
test("finished games are saved under their code, with names and moves but no seat keys", () => {
  const archive = new Archive(folder()), rooms = new BoardRooms({ archive }), p = pair(rooms, "xiangqi");
  shuffle(rooms, p, "xiangqi", 12);
  const code = p.last(p.a).game.review;
  assert.equal(code, p.room.code + "-1");
  assert.equal(p.last(p.a).game.moves, undefined);
  assert.equal(archive.read("games", code), null); // not while it is being played
  rooms.handle(p.turn(), { t: "place", resign: true });
  const saved = archive.read("games", code);
  assert.deepEqual([saved.names, saved.moves.length, saved.ended], [["Ann", "Ben"], 12, "resign"]);
  assert.ok(!JSON.stringify(saved).includes(p.a.seat.token));
  const s = GAMES.xiangqi.rules.newRound(saved.starter);
  play("xiangqi", s, saved.moves.map(GAMES.xiangqi.rules.unpack));
  assert.deepEqual(s.board, p.room.match.board);
  // The next game gets a new code, and one left unfinished is saved too.
  rooms.handle(p.a, { t: "next" });
  shuffle(rooms, p, "xiangqi", 11);
  rooms.handle(p.b, { t: "leave" });
  assert.equal(archive.read("games", p.room.code + "-2").ended, "left");
  assert.ok(rooms.taken(p.room.code) && !rooms.taken("ZZZZZ"));
});
test("a very short game isn't saved, and nor are games that aren't reviewed", () => {
  const archive = new Archive(folder()), rooms = new BoardRooms({ archive }), p = pair(rooms, "chess");
  shuffle(rooms, p, "chess", 4);
  rooms.handle(p.turn(), { t: "place", resign: true });
  const q = pair(rooms, "banqi");
  rooms.handle(q.turn(), { t: "place", flip: 0 });
  assert.equal(q.last(q.a).game.review, undefined);
  assert.deepEqual(archive.ids("games"), []);
});
test("banqi: nobody is ever sent what lies face down", () => {
  const rooms = new BoardRooms(), p = pair(rooms, "banqi");
  for (let i = 0; i < 5; i++) rooms.handle(p.turn(), { t: "place", flip: i });
  for (const c of [p.a, p.b]) for (const m of c.got) assert.ok(!JSON.stringify(m).includes("secret"));
  assert.equal(p.last(p.a).game.board.filter((x) => x === 15).length, 27);
});
test("the web addresses give puzzles and games, and nothing else", async () => {
  const where = folder(), archive = new Archive(where), answer = api(archive, { perMinute: 12 });
  archive.write("puzzles", "2027-01-01", { day: "2027-01-01", puzzles: [1] });
  archive.write("puzzles", "2027-01-02", { day: "2027-01-02", puzzles: [2] });
  archive.add({ id: "ABCDE-1", moves: [] });
  writeFileSync(join(where, "rooms.json"), `["private"]`);
  const server = http.createServer((req, res) => answer(req, res) || res.writeHead(404).end("other"));
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const get = (path) => new Promise((resolve) => http.get({ port: server.address().port, path }, (res) => { let body = ""; res.on("data", (d) => { body += d; }); res.on("end", () => resolve([res.statusCode, body])); }));
  try {
    const [, newest] = await get("/boards/api/puzzles");
    assert.deepEqual(JSON.parse(newest), { days: ["2027-01-02", "2027-01-01"], day: "2027-01-02", puzzles: [2] });
    assert.equal(JSON.parse((await get("/boards/api/puzzles/2027-01-01"))[1]).day, "2027-01-01");
    assert.equal((await get("/boards/api/games/ABCDE-1"))[0], 200);
    for (const path of ["/boards/api/games/ABCDE-2", "/boards/api/games/", "/boards/api/games/..%2Frooms", "/boards/api/games/../../rooms", "/boards/api/puzzles/..%2f..%2frooms", "/boards/api/rooms"]) {
      const [status, body] = await get(path);
      assert.ok(status === 404 && !body.includes("private"), path);
    }
    for (let i = 0; i < 4; i++) await get("/boards/api/puzzles");
    assert.equal((await get("/boards/api/puzzles"))[0], 429);
  } finally { server.close(); }
});
