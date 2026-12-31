import assert from "node:assert/strict";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import http from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { WebSocket } from "ws";
import { Rooms } from "../rooms.mjs";
import { attach } from "../server.mjs";

const cleanup = [];
after(() => cleanup.forEach((f) => f()));

async function start({ rooms = new Rooms(), ...options } = {}) {
  const server = http.createServer();
  const front = attach(server, rooms, { limits: { joinsPerMinute: 1000, perAddress: 100, perSecond: 1000, burst: 1000 }, ...options });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const stop = () => { front.close(); server.close(); };
  cleanup.push(stop);
  return { rooms, stop, url: `ws://127.0.0.1:${server.address().port}/cards/ws` };
}
// A pretend player. until() waits for a message that satisfies the check.
async function player(url, options) {
  const ws = new WebSocket(url, options), seen = [], waiting = [];
  const p = {
    ws, seen, room: null, token: null,
    send: (m) => ws.send(typeof m === "string" ? m : JSON.stringify(m)),
    until: (check) => new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("timed out; last: " + JSON.stringify(seen.at(-1)))), 3000);
      waiting.push({ check, done: (m) => { clearTimeout(timer); resolve(m); } });
    }),
    ask: (m, check) => { const answer = p.until(check); p.send(m); return answer; },
  };
  ws.on("message", (data) => {
    const m = JSON.parse(data);
    seen.push(m);
    if (m.t === "seat") p.token = m.token;
    if (m.t === "room") p.room = m;
    for (const w of [...waiting]) if (w.check(m)) { waiting.splice(waiting.indexOf(w), 1); w.done(m); }
  });
  await new Promise((resolve, reject) => { ws.on("open", resolve); ws.on("error", reject); });
  return p;
}
const isRoom = (m) => m.t === "room", isError = (code) => (m) => m.t === "error" && m.code === code;
async function roomOf(url, names) {
  const host = await player(url);
  const { code } = await host.ask({ t: "create", name: names[0], theme: "tea" }, isRoom);
  const all = [host];
  for (const name of names.slice(1)) {
    const p = await player(url);
    await p.ask({ t: "join", code: code.toLowerCase(), name }, isRoom);
    all.push(p);
  }
  await host.ask({ t: "order", order: "set" }, (m) => isRoom(m) && m.order === "set"); // so that seats keep these numbers
  return { code, all };
}

const begin = (all) => { const ready = Promise.all(all.map((p) => p.until((m) => isRoom(m) && m.game))); all[0].send({ t: "start" }); return ready; };

test("create, join, and the checks around them", async () => {
  const { url } = await start();
  const { code, all: [host, guest] } = await roomOf(url, ["Ann", "小明"]);
  assert.match(code, /^[A-HJ-NP-Z]{5}$/);
  assert.equal(guest.room.theme, "tea");
  assert.deepEqual(guest.room.seats.map((s) => s.name), ["Ann", "小明"]);
  const other = await player(url);
  await other.ask({ t: "join", code: "ZZZZZ", name: "X" }, isError("no_room"));
  await other.ask({ t: "join", code, name: "ann" }, isError("name_taken"));
  await other.ask({ t: "join", code, name: "  \u200b " }, isError("bad_name"));
  await other.ask({ t: "join", code, name: "x".repeat(17) }, isError("bad_name"));
  await other.ask({ t: "play", card: 1 }, isError("not_in_room"));
  await other.ask("not json", isError("bad_message"));
  await other.ask("[]", isError("bad_message"));
  await guest.ask({ t: "start" }, isError("host_only"));
  await guest.ask({ t: "theme", theme: "space" }, isError("host_only"));
  const changed = guest.until((m) => isRoom(m) && m.theme === "space");
  host.send({ t: "theme", theme: "space" });
  await changed;
  await host.ask({ t: "start" }, (m) => isRoom(m) && m.game);
  await other.ask({ t: "join", code, name: "Late" }, isError("already_started"));
});
test("the host sets the playing order, or it is shuffled", async () => {
  const { url } = await start();
  const { all: [host, guest] } = await roomOf(url, ["a", "b", "c", "d", "e", "f"]);
  const names = () => host.room.seats.map((s) => s.name).join("");
  await guest.ask({ t: "order", order: "random" }, isError("host_only"));
  await host.ask({ t: "order", order: "sideways" }, isError("bad_message"));
  // Someone who left is ignored, and someone who was missed out goes to the end.
  await host.ask({ t: "order", order: "set", names: ["f", "gone", "a", "e", "b", "d"] }, isRoom);
  assert.equal(names(), "faebdc");
  assert.equal(host.room.you, 1);
  assert.equal(host.room.host, 1);
  await host.ask({ t: "start" }, (m) => isRoom(m) && m.game);
  assert.equal(names(), "faebdc");
  await host.ask({ t: "order", order: "random" }, isError("wrong_phase"));

  const seen = new Set();
  for (let i = 0; i < 6; i++) {
    const { all: [h] } = await roomOf(url, ["a", "b", "c", "d", "e", "f"]);
    await h.ask({ t: "order", order: "random" }, (m) => isRoom(m) && m.order === "random");
    await h.ask({ t: "start" }, (m) => isRoom(m) && m.game);
    assert.equal(h.room.seats[h.room.you].name, "a");
    assert.equal(h.room.host, h.room.you);
    seen.add(h.room.seats.map((s) => s.name).join(""));
  }
  assert.ok(seen.size > 1);
});
test("a seventh player is refused", async () => {
  const { url } = await start();
  const { code } = await roomOf(url, ["a", "b", "c", "d", "e", "f"]);
  const p = await player(url);
  await p.ask({ t: "join", code, name: "g" }, isError("room_full"));
});
test("refreshing keeps the seat and hand, and a wrong token gets nothing", async () => {
  const { url } = await start();
  const { code, all: [host, guest] } = await roomOf(url, ["Ann", "Bo"]);
  await begin([host, guest]);
  const hand = guest.room.game.hand;
  const noticed = host.until((m) => isRoom(m) && !m.seats[1].online);
  guest.ws.close();
  await noticed;
  const back = await player(url);
  await back.ask({ t: "rejoin", code, token: "nope" }, isError("no_seat"));
  await back.ask({ t: "rejoin", code, token: guest.token }, isRoom);
  assert.equal(back.room.you, 1);
  assert.deepEqual(back.room.game.hand, hand);
  const second = await player(url), bumped = back.until((m) => m.t === "bye");
  await second.ask({ t: "rejoin", code, token: guest.token }, isRoom);
  assert.equal((await bumped).why, "elsewhere");
  assert.ok(second.room.seats[1].online);
});
test("nobody is sent another player's token, or hidden cards by name", async () => {
  const { url } = await start();
  const { all } = await roomOf(url, ["a", "b", "c"]);
  await begin(all);
  for (const p of all) {
    const text = JSON.stringify(p.seen);
    for (const q of all) if (q !== p) assert.ok(!text.includes(q.token));
    for (const seat of p.room.game.players) assert.ok(!("hand" in seat));
    assert.ok(!text.includes("aside"));
  }
});
test("host duties pass on, and players can leave or be removed", async () => {
  let time = 1e6;
  const { url, rooms } = await start({ rooms: new Rooms({ now: () => time }) });
  const { all: [a, b, c] } = await roomOf(url, ["a", "b", "c"]);
  await a.ask({ t: "start" }, (m) => isRoom(m) && m.game);
  await a.ask({ t: "remove", seat: 2 }, (m) => isRoom(m) && m.seats[2].gone);
  assert.equal(c.seen.at(-1).why ?? (await c.until((m) => m.t === "bye")).why, "removed");
  const alone = b.until((m) => isRoom(m) && !m.seats[0].online);
  a.ws.close();
  await alone;
  time += 61000;
  const promoted = b.until((m) => isRoom(m) && m.host === 1);
  rooms.tidy();
  await promoted;
  b.ws.close();
  await new Promise((r) => setTimeout(r, 50));
  time += 59 * 60000;
  rooms.tidy();
  assert.equal(rooms.rooms.size, 1);
  time += 2 * 60000;
  rooms.tidy();
  assert.equal(rooms.rooms.size, 0);
});
test("a server restart does not end the game", async () => {
  const dir = mkdtempSync(join(tmpdir(), "cards-")), file = join(dir, "rooms.json");
  cleanup.push(() => rmSync(dir, { recursive: true, force: true }));
  const first = await start({ rooms: new Rooms({ file }) });
  const { code, all: [host] } = await roomOf(first.url, ["a", "b"]);
  await host.ask({ t: "start" }, (m) => isRoom(m) && m.game);
  first.rooms.save();
  first.stop();
  assert.ok(existsSync(file));
  const again = await start({ rooms: new Rooms({ file }) });
  const p = await player(again.url);
  await p.ask({ t: "rejoin", code, token: host.token }, isRoom);
  assert.deepEqual(p.room.game.hand, host.room.game.hand);
  again.rooms.save();
});
test("other websites and floods are refused", async () => {
  const { url } = await start({ origin: "https://old.example,https://good.example", limits: { burst: 5, perSecond: 0.1, joinsPerMinute: 2 } });
  for (const origin of ["https://evil.example", "https://good.example,", "example"]) await assert.rejects(player(url, { origin }));
  (await player(url, { origin: "https://old.example" })).ws.close();
  const p = await player(url, { origin: "https://good.example" });
  for (let i = 0; i < 2; i++) await p.ask({ t: "join", code: "AAAAA", name: "x" }, isError("no_room"));
  await p.ask({ t: "join", code: "AAAAA", name: "x" }, isError("slow_down"));
  const closed = new Promise((r) => p.ws.on("close", r));
  for (let i = 0; i < 5; i++) p.send({ t: "x" });
  assert.equal(await closed, 1008);
});
test("six players play whole matches over the network", async () => {
  const { url } = await start();
  const { all } = await roomOf(url, ["a", "b", "c", "d", "e", "f"]);
  await begin(all);
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  for (let step = 0; ; step++) {
    assert.ok(step < 1000);
    const g = all[0].room.game;
    if (g.phase === "matchEnd") break;
    const actor = g.phase === "roundEnd" ? all[0] : all[g.turn], me = actor.room.game;
    let move = { t: "next" };
    if (g.phase === "keep") { const [card, ...under] = me.hand; move = { t: "keep", card, under }; }
    if (g.phase === "play") {
      const card = +pick(Object.keys(me.options).filter((c) => !me.options[c].blocked));
      move = { t: "play", card, target: pick(me.options[card].targets), guess: pick([0, 2, 3, 4, 5, 6, 7, 8, 9]) };
    }
    const everyone = Promise.all(all.map((p) => p.until(isRoom)));
    actor.send(move);
    await everyone;
  }
  assert.ok(all[3].room.game.result.champions.length >= 1);
  await all[0].ask({ t: "lobby" }, (m) => isRoom(m) && !m.game);
});
test("the host chooses the card game, and each keeps to its own moves", async () => {
  const { url } = await start();
  const { all: [host, guest] } = await roomOf(url, ["a", "b"]);
  assert.equal(guest.room.kind, "classic");
  await guest.ask({ t: "kind", kind: "deep" }, isError("host_only"));
  for (const kind of ["other", "constructor", null]) await host.ask({ t: "kind", kind }, isError("bad_message"));
  const changed = guest.until((m) => isRoom(m) && m.kind === "deep");
  host.send({ t: "kind", kind: "deep" });
  await changed;
  await begin([host, guest]);
  assert.equal(guest.room.game.open.length, 5);
  await host.ask({ t: "keep", card: 1, under: [] }, isError("wrong_phase"));
  await host.ask({ t: "kind", kind: "classic" }, isError("wrong_phase"));
  await guest.ask({ t: "leave" }, (m) => m.t === "bye");
});

test("only rooms their host makes public are listed, and only while they can be joined", async () => {
  const { url } = await start(), visitor = await player(url), host = await player(url);
  const isList = (n) => (m) => m.t === "rooms" && m.rooms.length === n;
  await visitor.ask({ t: "browse" }, isList(0));
  const { code } = await host.ask({ t: "create", name: "Ann", theme: "fox" }, isRoom);
  assert.equal(host.room.open, false);
  let next = visitor.until(isList(1));
  await host.ask({ t: "open", open: true }, (m) => isRoom(m) && m.open);
  const { rooms: [listed] } = await next;
  assert.deepEqual(listed, { code, host: "Ann", players: 1, max: 6, kind: "classic" });
  assert.ok(visitor.seen.filter((m) => m.t === "rooms").slice(0, -1).every((m) => !m.rooms.length)); // never listed while it was private

  const guest = await player(url);
  next = visitor.until((m) => isList(1)(m) && m.rooms[0].players === 2);
  await guest.ask({ t: "join", code: listed.code, name: "Bo" }, isRoom);
  await next;
  assert.ok(guest.room.open);
  await guest.ask({ t: "open", open: false }, isError("host_only"));

  next = visitor.until(isList(0)); // the host's phone is asleep
  host.ws.close();
  await next;
  const back = await player(url);
  next = visitor.until(isList(1));
  await back.ask({ t: "rejoin", code, token: host.token }, isRoom);
  await next;
  next = visitor.until(isList(0)); // started
  back.send({ t: "start" });
  await next;
  await visitor.ask({ t: "sync" }, isList(0));

  // Going into a room stops the list from being sent.
  await visitor.ask({ t: "create", name: "Vi", theme: "fox" }, isRoom);
  const had = visitor.seen.filter((m) => m.t === "rooms").length;
  await visitor.ask({ t: "open", open: true }, (m) => isRoom(m) && m.open);
  await new Promise((r) => setTimeout(r, 400));
  assert.equal(visitor.seen.filter((m) => m.t === "rooms").length, had);
});

test("a visitor who arrives between two quick changes is sent the outcome", async () => {
  const { url } = await start(), host = await player(url), visitor = await player(url);
  await visitor.ask({ t: "browse" }, (m) => m.t === "rooms");
  await host.ask({ t: "create", name: "Ann", theme: "fox" }, isRoom);
  await new Promise((r) => setTimeout(r, 400));
  const late = await player(url);
  await host.ask({ t: "open", open: true }, (m) => isRoom(m) && m.open);
  await late.ask({ t: "browse" }, (m) => m.t === "rooms" && m.rooms.length === 1);
  const outcome = late.until((m) => m.t === "rooms" && !m.rooms.length);
  host.send({ t: "open", open: false });
  await outcome;
});
