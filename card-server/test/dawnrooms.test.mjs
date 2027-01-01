// The rooms of Hold Till Dawn: playing online, coming in the middle, leaving, coming back, and restarting.
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import http from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { WebSocket } from "ws";
import { mirror } from "../../site/arcade/dawn/pack.js";
import * as R from "../../site/arcade/dawn/rules.js";
import { DawnRooms, Streets } from "../dawn.mjs";
import { attach } from "../server.mjs";

const cleanup = [], sleep = (ms) => new Promise((r) => setTimeout(r, ms));
after(() => cleanup.forEach((f) => f()));
async function start(options = {}) {
  const rooms = new DawnRooms(options), server = http.createServer(), front = attach(server, { "/dawn/ws": rooms }, { limits: { joinsPerMinute: 1000, perAddress: 100 } });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  cleanup.push(() => { front.close(); server.close(); });
  return { rooms, url: `ws://127.0.0.1:${server.address().port}/dawn/ws` };
}
async function page(url) { // a pretend page, with a copy of the game as the real one has
  const ws = new WebSocket(url), p = { ws, room: null, M: null, errors: [], frames: 0, list: null, fx: [] };
  ws.binaryType = "arraybuffer";
  p.send = (m) => ws.send(JSON.stringify(m));
  p.until = async (check, ms = 5000) => { const end = Date.now() + ms; while (!check(p)) { if (Date.now() > end) throw new Error(`timed out: ${check}`); await sleep(10); p.M?.tick(); } return p; };
  ws.on("message", (data, binary) => {
    if (binary) { p.frames++; p.M?.frame(data); return; }
    const m = JSON.parse(data);
    if (m.t === "error") p.errors.push(m.code);
    if (m.t === "seat") Object.assign(p, { token: m.token, code: m.code });
    if (m.t === "rooms") p.list = m.rooms;
    if (m.t === "bye") p.bye = m.why;
    if (m.t === "room") { p.room = m; if (!m.game) p.M = null; else if (p.M) p.M.all(m.game, m.me); else p.M = mirror(m.game, m.me); }
    if (m.t === "live") { p.M.live(m); p.fx.push(...(m.fx ?? [])); }
  });
  await new Promise((resolve, reject) => { ws.on("open", resolve); ws.on("error", reject); });
  p.me = (more = {}) => { const P = p.M.W.crew[p.M.you]; p.send({ t: "me", x: P.x, y: P.y, a: 0, d: 5, f: 0, u: 0, j: P.jump, ...more }); };
  return p;
}
async function playing(rooms, url, options = {}) {
  const a = await page(url);
  a.send({ t: "create", kind: "dawn", name: "Ann", options: { mode: "night", size: 2, place: "station", ...options } });
  await a.until((p) => p.room);
  a.send({ t: "role", role: "gunner" });
  a.send({ t: "start" });
  await a.until((p) => p.M && p.frames > 2);
  const room = rooms.rooms.get(a.code);
  return { a, room, W: room.match.W };
}

test("a game runs on the server, and the page's copy is the same", async () => {
  const { rooms, url } = await start(), { a, W } = await playing(rooms, url);
  assert.equal(W.crew.length, 2);
  assert.ok(W.crew[1].bot && W.crew[0].name === "Ann");
  const P = W.crew[0], x = P.x;
  for (let i = 1; i <= 8; i++) { a.me({ x: x - i * 0.15 }); await sleep(50); }
  await a.until(() => Math.abs(P.x - (x - 1.2)) < 0.01);
  P.scrap = 500;
  a.send({ t: "act", a: "build", k: "turret", x: Math.floor(P.x) - 2, y: Math.floor(P.y) });
  await a.until((p) => p.M.W.builds.some((b) => b.k === "turret" && b.by === 0) && p.M.W.crew[0].scrap < 500);
  assert.equal(a.M.W.d.occ.filter(Boolean).length, a.M.W.builds.length);
  W.until = W.t;
  await a.until((p) => p.M.W.phase === "wave" && p.M.W.foes.length > 3, 12000);
  // The page shows them a moment late, so that they move smoothly. So compare with where they were at that moment
  const past = [];
  for (let i = 0; i < 70; i++) { if (past.at(-1)?.t !== W.t) past.push({ t: W.t, foes: new Map(W.foes.map((z) => [z.id, { k: z.k, x: z.x, y: z.y }])) }); await sleep(10); a.M.tick(); }
  const then = past.reduce((p, q) => (Math.abs(q.t - a.M.W.t) < Math.abs(p.t - a.M.W.t) ? q : p)), near = a.M.W.foes.filter((z) => { const real = then.foes.get(z.id); return real && R.far(real, z) < 0.6 && real.k === z.k; });
  assert.ok(W.t - a.M.W.t < 0.6 && Math.abs(then.t - a.M.W.t) < 0.1, `the page is ${W.t - a.M.W.t} seconds behind`);
  assert.ok(near.length >= a.M.W.foes.length * 0.7, `${near.length} of ${a.M.W.foes.length}`);
  a.me({ f: 1 });
  await a.until((p) => p.fx.some((f) => f[0] === "shot" && f[1] === 0));
  assert.deepEqual(a.M.W.arsenal, W.arsenal);
  assert.equal(JSON.stringify(a.room).includes(a.token), false, "nobody is sent a secret");
});
test("a public game can be joined in the middle, until the host locks it", async () => {
  const { rooms, url } = await start(), { a, room, W } = await playing(rooms, url, { size: 3 });
  const watcher = await page(url);
  watcher.send({ t: "browse" });
  await watcher.until((p) => p.list);
  assert.equal(watcher.list.length, 0, "rooms start private");
  a.send({ t: "open", open: true });
  await watcher.until((p) => p.list.length === 1);
  assert.deepEqual([watcher.list[0].players, watcher.list[0].max, watcher.list[0].mode], [1, 4, "night"]);
  const names = ["Bo", "Cy", "Di"], more = [];
  for (const name of names) { const b = await page(url); b.send({ t: "join", kind: "dawn", code: a.code, name, role: "medic" }); await b.until((p) => p.M); more.push(b); }
  assert.deepEqual(W.crew.map((P) => [P.name, P.bot]), [["Ann", false], ["Bo", false], ["Cy", false], ["Di", false]]);
  assert.equal(W.crew[3].role, "medic");
  await a.until((p) => p.M.W.crew.length === 4 && p.M.W.crew[3].name === "Di");
  const full = await page(url);
  full.send({ t: "join", kind: "dawn", code: a.code, name: "Ed" });
  await full.until((p) => p.errors.includes("room_full"));
  // Leaving: a computer while the crew is small enough, and nobody when it was bigger than asked for
  more[2].send({ t: "leave" });
  await more[2].until((p) => p.bye === "left");
  await a.until((p) => p.M.W.crew.length === 3);
  more[0].send({ t: "leave" });
  await a.until((p) => p.M.W.crew[1].bot === true);
  assert.equal(room.seats.length, 2);
  assert.deepEqual(room.seats.map((s) => s.place), [0, 2]);
  a.send({ t: "lock", locked: true });
  await watcher.until((p) => p.list.length === 0);
  full.errors.length = 0;
  full.send({ t: "join", kind: "dawn", code: a.code, name: "Ed" });
  await full.until((p) => p.errors.includes("locked"));
  more[1].send({ t: "lock", locked: false });
  await more[1].until((p) => p.errors.includes("host_only"));
});
test("a computer plays for someone whose connection is lost, and gives the place back", async () => {
  const { rooms, url } = await start({ times: { away: 150 } }), { a, W } = await playing(rooms, url), b = await page(url);
  b.send({ t: "join", kind: "dawn", code: a.code, name: "Bo" });
  await b.until((p) => p.M);
  const { code, token } = b;
  b.ws.terminate();
  await a.until((p) => p.M.W.crew[1].away === true);
  assert.equal(W.crew[1].remote, false);
  const back = await page(url);
  back.send({ t: "rejoin", code, token });
  await back.until((p) => p.M && p.frames > 1);
  back.me();
  await a.until((p) => p.M.W.crew[1].away === false);
  assert.ok(W.crew[1].remote && back.M.you === 1);
});
test("a page that lies about where it is gets put back", async () => {
  const { rooms, url } = await start(), { a, W } = await playing(rooms, url), P = W.crew[0], x = P.x, jump = P.jump;
  a.me({ x: x + 15 });
  await a.until(() => P.jump > jump);
  assert.equal(P.x, x);
  await a.until((p) => p.M.W.crew[0].jump === (P.jump & 255) && Math.abs(p.M.W.crew[0].x - x) < 0.01);
  for (const bad of [{ t: "act" }, { t: "act", a: "pick", i: "constructor" }, { t: "act", a: "pick", i: {} }, { t: "act", a: "vote", i: 1 }, { t: "act", a: "build", k: "constructor", x: 1, y: 1 }, { t: "act", a: "carry", kit: [{}, null] }, { t: "act", a: "say", k: "rude words" }, { t: "act", a: "buy", i: -1 }]) a.send(bad);
  await sleep(200);
  assert.ok(rooms.rooms.get(a.code).match, "the game goes on");
});
test("a game goes on after the server restarts, and one with nobody there ends", async () => {
  const file = join(mkdtempSync(join(tmpdir(), "dawn-")), "dawn.json"), first = await start({ file }), { a, W } = await playing(first.rooms, first.url);
  W.hour = 4;
  first.rooms.save();
  a.ws.terminate();
  const second = await start({ file, times: { empty: 400 } }), b = await page(second.url);
  b.send({ t: "rejoin", code: a.code, token: a.token });
  await b.until((p) => p.M && p.frames > 1);
  assert.equal(b.M.W.hour, 4);
  b.ws.terminate();
  const room = second.rooms.rooms.get(a.code);
  const end = Date.now() + 4000;
  while (room.match && Date.now() < end) await sleep(20);
  assert.equal(room.match, null);
});
test("after the end, the crew goes on or back to the room", async () => {
  const { rooms, url } = await start(), { a, W } = await playing(rooms, url);
  a.send({ t: "lobby" });
  await a.until((p) => p.errors.includes("wrong_phase"));
  W.hour = 10; W.phase = "wave"; W.queue = []; W.foes = []; W.trainAt = W.eventAt = W.jobAt = 1e9; W.next = null;
  await a.until((p) => p.M.W.over === "won");
  a.send({ t: "on" });
  await a.until((p) => p.M.W.phase === "break" && !p.M.W.over);
  W.over = W.phase = "lost";
  await a.until((p) => p.M.W.over === "lost");
  a.send({ t: "lobby" });
  await a.until((p) => p.room.game === null);
});
test("the road is voted on by people, and everyone moves to the new place together", async () => {
  const { rooms, url } = await start(), { a, W } = await playing(rooms, url, { mode: "road" });
  await a.until((p) => p.M.W.phase === "choose");
  const place = W.place;
  a.send({ t: "act", a: "vote", i: 0 });
  await a.until((p) => p.M.W.phase === "break" && p.M.W.place === place + 1);
  assert.deepEqual(a.M.W.map.rows, W.map.rows);
  await a.until((p) => p.frames > 5 && R.far(p.M.W.crew[1], W.crew[1]) < 2.5);
});
test("tonight's maps are read, and a broken file is ignored", () => {
  const dir = mkdtempSync(join(tmpdir(), "streets-"));
  let now = 0;
  const S = new Streets(dir, () => now);
  assert.ok(!S.get().day && S.get().daily.map && S.get().weekly.rules.length === 3); // until the first night, the starter maps
  writeFileSync(join(dir, "tonight.json"), JSON.stringify({ day: "2027-01-02", maps: [] }));
  assert.ok(!S.get().day); // it has just looked
  now = 61000;
  assert.equal(S.get().day, "2027-01-02");
  writeFileSync(join(dir, "tonight.json"), "{");
  now = 130000;
  assert.equal(S.get().day, "2027-01-02");
});
