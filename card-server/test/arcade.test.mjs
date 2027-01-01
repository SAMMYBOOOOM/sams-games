// The arcade's rooms: a page that keeps its own position, leaving, coming back, and being stood in for.
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import http from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { WebSocket } from "ws";
import { choose } from "../../site/arcade/rowdy/computer.js";
import * as R from "../../site/arcade/rowdy/rules.js";
import { ArcadeRooms, shift } from "../arcade.mjs";
import { attach } from "../server.mjs";

const cleanup = [], sleep = (ms) => new Promise((r) => setTimeout(r, ms));
after(() => cleanup.forEach((f) => f()));
async function start(options = {}) {
  const rooms = new ArcadeRooms(options), server = http.createServer(), front = attach(server, { "/arcade/ws": rooms }, { limits: { joinsPerMinute: 1000, perAddress: 100 } });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  cleanup.push(() => { front.close(); server.close(); });
  return { rooms, url: `ws://127.0.0.1:${server.address().port}/arcade/ws` };
}
// A pretend page. It plays as the real one does: its own move first, then the message.
async function page(url) {
  const ws = new WebSocket(url), p = { ws, room: null, M: null, seen: [], n: 0, errors: [] };
  p.send = (m) => ws.send(JSON.stringify(m));
  p.until = async (check, ms = 4000) => { const end = Date.now() + ms; while (!check(p)) { if (Date.now() > end) throw new Error(`timed out: ${check}`); await sleep(10); } return p; };
  ws.on("message", (data) => {
    const m = JSON.parse(data);
    p.seen.push(m.t);
    if (m.t === "error") p.errors.push(m.code);
    if (m.t === "seat") Object.assign(p, { token: m.token, code: m.code });
    if (m.t === "room") { p.room = m; p.M = m.game; if (p.M) { p.skew = m.now - Date.now(); p.n = Math.max(p.n, p.M.ack); } }
    if (m.t === "live" && p.M && m.epoch === p.M.epoch) {
      if (m.all) Object.assign(p.M, m.all);
      m.players?.forEach((s, i) => { if (s) p.M.players[i] = s; });
      for (const op of m.log) R.hear(p.M.me, op);
    }
  });
  await new Promise((resolve, reject) => { ws.on("open", resolve); ws.on("error", reject); });
  p.play = (change = {}) => {
    const now = Date.now() + p.skew, me = p.M.me, s = choose(me, "medium", 0);
    R.pass(me, now);
    const m = { a: "put", x: s.x, y: s.y, r: s.r, ...R.notes(me, now), ...change };
    R.apply(me, m, R.context({ ...p.M, players: p.M.players.map((x, i) => (i === p.M.you ? me : x)) }, p.M.you, now));
    p.send({ t: "do", epoch: p.M.epoch, list: [{ ...m, n: ++p.n, sum: R.sum(me) }] });
  };
  return p;
}
const quick = { ...R.styled("battle"), events: false };
async function pair(rooms, url, options = quick, size = 2) {
  const a = await page(url);
  a.send({ t: "create", kind: "rowdy", name: "Ann", options, size });
  await a.until((p) => p.room);
  const b = await page(url);
  b.send({ t: "join", kind: "rowdy", code: a.code, name: "Bo" });
  await b.until((p) => p.room);
  return { a, b, room: rooms.rooms.get(a.code) };
}
async function playing(rooms, url, options, size) {
  const all = await pair(rooms, url, options, size);
  all.a.send({ t: "start" });
  await all.a.until((p) => p.M);
  await all.b.until((p) => p.M);
  shift(all.room.match.M, -3600); // no need to wait for the countdown
  rooms.update(all.room);
  await all.a.until((p) => p.M.phase === "play" && p.M.starts <= Date.now() + p.skew);
  await sleep(120);
  return all;
}

test("the host chooses, others can't, and rooms are listed", async () => {
  const { rooms, url } = await start(), { a, b } = await pair(rooms, url);
  a.send({ t: "setup", options: { goal: "points", minutes: 5, nonsense: 1 }, size: 4 });
  await b.until((p) => p.room.options.goal === "points");
  assert.deepEqual([b.room.size, b.room.options.minutes, "nonsense" in b.room.options], [4, 5, false]);
  b.send({ t: "setup", options: { goal: "last" } });
  await b.until((p) => p.errors.includes("host_only"));
  b.send({ t: "powers", powers: ["fog", "quake", "swap", "bomb"] });
  await a.until((p) => p.room.kits[1].length);
  assert.deepEqual(a.room.kits[1], ["fog", "quake", "bomb"]);
  const c = await page(url);
  c.send({ t: "browse" });
  a.send({ t: "open", open: true });
  await sleep(350);
  assert.equal(rooms.list()[0].max, 6);
  c.send({ t: "create", kind: "tetris", name: "Cy" });
  await c.until((p) => p.errors.includes("bad_message"));
});
test("pages play ahead of the server and stay in step, with computers in the other places", async () => {
  const { rooms, url } = await start(), { a, b, room } = await playing(rooms, url, quick, 4);
  assert.equal(room.match.M.players.length, 4);
  assert.deepEqual(a.M.people.map((x) => !!x.bot), [false, false, true, true]);
  for (let i = 0; i < 12; i++) { a.play(); b.play(); await sleep(60); }
  await sleep(250);
  const M = room.match.M;
  assert.equal(M.players[0].pieces, 13);
  assert.deepEqual(a.M.me.g, M.players[0].g);
  assert.equal(a.M.players[1].g, R.pack(M.players[1].g), "they see each other's boards");
  assert.equal(rooms.refused ?? 0, 0);
  await sleep(1500);
  assert.ok(M.players[2].pieces > 1, "the computers play too");
});
test("a page that is wrong, or cheats, is put right", async () => {
  const { rooms, url } = await start(), { a, room } = await playing(rooms, url);
  const P = room.match.M.players[0], epoch = a.M.epoch;
  a.M.me.g[19] = Array(9).fill(8).map((v, i) => (i ? v : 0)); // a row it doesn't have
  a.play();
  await a.until((p) => p.M.epoch > epoch);
  assert.deepEqual(a.M.me.g, P.g);
  a.play();
  await sleep(200);
  assert.deepEqual(a.M.me.g, P.g, "and play goes on");
  const pieces = P.pieces;
  a.send({ t: "do", epoch: a.M.epoch, list: [{ a: "put", x: 0, y: 3, r: 0, n: a.n + 1 }, { a: "use", i: 0, n: a.n + 2 }, null, 5] });
  a.send({ t: "do", epoch: a.M.epoch, list: "x" });
  await sleep(200);
  assert.equal(P.pieces, pieces);
});
test("moves sent twice count once, and someone back after a break goes on from where they were", async () => {
  const { rooms, url } = await start({ times: { away: 300 } }), { a, b, room } = await playing(rooms, url), P = room.match.M.players[0];
  a.play();
  await sleep(100);
  const m = { a: "put", ...choose(a.M.me, "medium", 0), rows: undefined, value: undefined, seen: 0, ripe: 0, n: a.n, sum: 0 };
  a.send({ t: "do", epoch: a.M.epoch, list: [m] }); // the number has been used
  await sleep(100);
  assert.equal(P.pieces, 2);
  a.ws.close();
  await b.until((p) => p.room.game.people[0].online === false);
  await sleep(2500);
  assert.ok(P.pieces > 2, "a computer played for them");
  const again = await page(url);
  again.send({ t: "rejoin", code: a.code, token: a.token });
  await again.until((p) => p.M);
  assert.equal(R.pack(again.M.me.g), R.pack(P.g));
  const before = P.pieces;
  again.play();
  await sleep(200);
  assert.equal(P.pieces, before + 1);
});
test("rounds, the result, and back to the room", async () => {
  const { rooms, url } = await start(), { a, b, room } = await playing(rooms, url, { ...quick, wins: 1 });
  const M = room.match.M;
  a.send({ t: "lobby" });
  await a.until((p) => p.errors.includes("wrong_phase"));
  M.players[1].alive = false;
  M.players[1].outAt = Date.now();
  await a.until((p) => p.M.phase === "done");
  assert.deepEqual([a.M.over, a.M.wins], [0, [1, 0]]);
  b.send({ t: "lobby" });
  await b.until((p) => p.errors.includes("host_only"));
  a.send({ t: "lobby" });
  await b.until((p) => p.room.game === null);
  assert.equal(rooms.running.size, 0);
});
test("a player who leaves is played for, and an empty match stands still and is saved", async () => {
  const file = join(mkdtempSync(join(tmpdir(), "arcade-")), "a.json"), { rooms, url } = await start({ file }), { a, b, room } = await playing(rooms, url, quick, 3);
  b.send({ t: "leave" });
  await a.until((p) => p.room.game.people[1].gone);
  await sleep(1800);
  assert.ok(room.match.M.players[1].pieces > 1);
  a.ws.close();
  await sleep(150);
  const pieces = room.match.M.players.map((P) => P.pieces);
  await sleep(1500);
  assert.deepEqual(room.match.M.players.map((P) => P.pieces), pieces);
  rooms.save();
  const later = new ArcadeRooms({ file });
  assert.equal(later.rooms.get(a.code).match.M.players.length, 3);
  assert.equal(later.running.size, 1);
  for (const t of later.running.values()) clearInterval(t);
});
