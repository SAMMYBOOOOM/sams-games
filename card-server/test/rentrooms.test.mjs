// Online rooms for Rent Is Due, with pretend connections and a pretend clock.
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { decide } from "../../site/party/rent/computer.js";
import { MODES } from "../../site/party/rent/games.js";
import { RentRooms } from "../rent.mjs";

function world(options = {}) {
  const clock = { t: 1e6 }, rooms = new RentRooms({ now: () => clock.t, ...options });
  const conn = () => { const c = { room: null, seat: null, got: [], send: (m) => c.got.push(JSON.parse(JSON.stringify(m))), replaced() { c.room = c.seat = null; }, last: () => c.got.findLast((m) => m.t === "room"), say: (m) => { assert.ok(JSON.stringify(m).length < 2000, "small enough for the server"); try { rooms.handle(c, m); return null; } catch (e) { return e.message; } } }; return c; };
  const pass = (ms, each) => { for (let n = 0; n < ms; n += 100) { clock.t += 100; for (const r of [...rooms.rooms.values()]) if (rooms.hosts.has(r.code) && rooms.there(r) && r.match.S.phase !== "over") rooms.go(r, 100, clock.t); each?.(); } };
  const create = (options = {}, more = {}) => { const c = conn(); assert.equal(c.say({ t: "create", kind: "rent", name: "Ann", guest: "duck", options: { mode: "duck", size: 4, speed: "fast", ...options }, ...more }), null); return c; }, join = (code, name) => { const c = conn(); c.error = c.say({ t: "join", code, name, guest: "duck" }); return c; };
  return { rooms, clock, conn, pass, create, join };
}
const close = (w) => { for (const r of w.rooms.rooms.values()) w.rooms.stop(r); clearTimeout(w.rooms.listing); };
const answers = (c) => { const g = c.last()?.game, me = c.last()?.me; if (g?.ask && g.ask.who.includes(me) && !g.ask.done.includes(me)) assert.equal(c.say({ t: "act", ...decide(g, me, 0.6, Math.random) }), null); };

test("two people and computers play every kind to the end, and only see what they may", () => {
  for (const mode of MODES) { const w = world(), a = w.create({ mode, rounds: mode === "duck" ? 6 : 10 }), b = w.join(a.last().code, "Bo"); assert.equal(b.error, null); assert.equal(b.say({ t: "start" }), "host_only"); assert.equal(a.say({ t: "start" }), null); assert.deepEqual([a.last().me, b.last().me], [0, 1]); let n = 0; while (a.last().game.phase !== "over") { assert.ok(n++ < 500, mode); w.pass(5000, () => { answers(a); answers(b); }); }
    for (const m of b.got) if (m.t === "room" && m.game) { const text = JSON.stringify(m.game); assert.ok(!/"(seed|decks|todo|bag)":/.test(text), mode); if (mode === "deal") assert.ok(m.game.phase === "over" || m.game.players[0].hand.every((c) => c === -1)); } assert.equal(a.say({ t: "lobby" }), null); assert.equal(b.last().game, null); close(w); }
});
test("coming in the middle, leaving, being away, and a full game", () => {
  const w = world(), a = w.create({ mode: "classic" }); a.say({ t: "start" }); w.pass(2000); const code = a.last().code, b = w.join(code, "Bo"), at = b.last().me; assert.ok(at > 0); assert.equal(a.last().names[at], "Bo"); w.join(code, "Cy"); w.join(code, "Di"); assert.equal(w.join(code, "Ed").error, "room_full"); b.say({ t: "leave" }); assert.equal(a.last().names[at], null); assert.equal(w.join(code, "Flo").error, null);
  w.rooms.disconnect(a); w.pass(9000); const { host } = w.rooms.hosts.get(code); assert.equal(host.away[0], true); const token = a.got.find((m) => m.t === "seat").token, c = w.conn(); assert.equal(c.say({ t: "rejoin", code, token }), null); assert.equal(c.last().helped, true); c.say({ t: "here" }); assert.equal(host.away[0], false); close(w);
});
test("a big screen shows the game and doesn't play, and never sees a hand", () => { const w = world(), tv = w.create({ mode: "deal" }, { screen: true }), code = tv.last().code; assert.equal(tv.say({ t: "start" }), "player_count"); const p = w.join(code, "Bo"); assert.equal(p.last().screen, true); assert.equal(tv.say({ t: "start" }), null); assert.equal(tv.last().me, -1); assert.ok(tv.last().game.players.every((q) => q.hand.every((c) => c === -1))); w.pass(3000); close(w); });
test("nonsense is refused, and the options fit the way to play", () => {
  const w = world(), a = w.create(), code = a.last().code; for (const o of [null, 5, { mode: "chess" }]) assert.equal(a.say({ t: "setup", options: o }), "bad_message"); for (let i = 0; i < 7; i++) assert.equal(w.join(code, `P${i}`).error, null); assert.equal(w.join(code, "P9").error, "room_full"); assert.equal(a.last().options.size, 8); assert.equal(a.say({ t: "setup", options: { mode: "deal" } }), "player_count"); assert.equal(a.say({ t: "act", step: 99 }), null); assert.equal(a.say({ t: "nothing" }), "bad_message"); a.say({ t: "start" }); const was = a.got.length; a.say({ t: "act", step: "x", trick: { k: "__proto__" } }); assert.ok(a.got.length > was, "a wrong answer is told how things are"); close(w);
});
test("a restart of the server doesn't end a game", () => { const file = join(mkdtempSync(join(tmpdir(), "rent-")), "rent.json"), w = world({ file }), a = w.create({ mode: "sticky" }); a.say({ t: "start" }); w.pass(20000, () => answers(a)); w.rooms.save(); const { S } = [...w.rooms.rooms.values()][0].match, before = JSON.stringify(S), token = a.got.find((m) => m.t === "seat").token, code = a.last().code; close(w); clearTimeout(w.rooms.saving); const x = world({ file }), b = x.conn(); assert.equal(b.say({ t: "rejoin", code, token }), null); assert.equal(JSON.stringify([...x.rooms.rooms.values()][0].match.S), before); x.pass(20000, () => answers(b)); assert.ok(b.last().game.n > JSON.parse(before).n); close(x); clearTimeout(x.rooms.saving); });
