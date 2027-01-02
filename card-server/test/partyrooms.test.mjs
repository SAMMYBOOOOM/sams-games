// Online rooms for The House Always Moves, with pretend connections and a pretend clock.
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { decide } from "../../site/party/computer.js";
import { GUESTS } from "../../site/party/data.js";
import { PartyRooms } from "../party.mjs";

function world(options = {}) {
  const clock = { t: 1e6 }, rooms = new PartyRooms({ now: () => clock.t, ...options });
  const conn = () => { const c = { room: null, seat: null, got: [], raws: [], send: (m) => c.got.push(JSON.parse(JSON.stringify(m))), raw: (t) => c.raws.push(JSON.parse(t)), replaced() { c.room = c.seat = null; c.got.push({ t: "bye", why: "elsewhere" }); }, last: () => c.got.findLast((m) => m.t === "room"), say: (m) => { try { rooms.handle(c, m); return null; } catch (e) { return e.message; } } }; return c; };
  const pass = (ms, each) => { for (let n = 0; n < ms; n += 50) { clock.t += 50; for (const r of [...rooms.rooms.values()]) if (rooms.hosts.has(r.code) && rooms.there(r) && r.match.S.phase !== "over") rooms.go(r, 50, clock.t); each?.(); } };
  const create = (more = {}) => { const c = conn(); assert.equal(c.say({ t: "create", kind: "party", name: "Ann", guest: "duck", options: { mode: "classic", size: 4, rounds: 6 }, ...more }), null); return c; };
  const join = (code, name, guest = "duck") => { const c = conn(); c.error = c.say({ t: "join", code, name, guest }); return c; };
  return { rooms, clock, conn, pass, create, join };
}
const close = (w) => { for (const r of w.rooms.rooms.values()) w.rooms.stop(r); clearTimeout(w.rooms.listing); };
// Answers like a person whenever asked
const answers = (c) => { const g = c.last()?.game, me = c.last()?.me; if (g?.ask && g.ask.who.includes(me) && !g.ask.done.includes(me)) c.say({ t: "act", ...decide(g, me, 0.6, Math.random) }); };

test("two people and two computers play a party to the end, and go back to the room", () => {
  const w = world(), a = w.create({ options: { mode: "classic", size: 4, rounds: 6, speed: "fast" } }), code = a.last().code, b = w.join(code, "Bo"); assert.equal(b.error, null); assert.deepEqual(b.last().seats.map((s) => s.guest), ["duck", GUESTS.find((g) => g !== "duck")]); // the same guest can't be taken twice
  assert.equal(b.say({ t: "start" }), "host_only"); assert.equal(a.say({ t: "start" }), null); const m = a.last(); assert.equal(m.game.players.length, 4); assert.deepEqual(m.people, [true, true, false, false]); assert.deepEqual([m.me, b.last().me], [0, 1]); assert.equal(new Set(m.game.players.map((p) => p.guest)).size, 4);
  let n = 0; while (a.last().game.phase !== "over") { assert.ok(n++ < 400); w.pass(5000, () => { answers(a); answers(b); }); } assert.ok(a.raws.length > 200, "the minigames were sent"); assert.equal(b.say({ t: "lobby" }), "host_only"); assert.equal(a.say({ t: "lobby" }), null); assert.equal(b.last().game, null); close(w);
});
test("a page is only told what happened since it was last told", () => { const w = world(), a = w.create(); a.say({ t: "start" }); assert.deepEqual(a.last().game.log, []); let at = 0; w.pass(60000, () => answers(a)); for (const m of a.got) if (m.t === "room" && m.game) for (const e of m.game.log) { assert.ok(e.i > at); at = e.i; } assert.ok(at > 20); close(w); });
test("who comes in the middle takes over from a computer, and a computer takes over from who leaves", () => {
  const w = world(), a = w.create(); a.say({ t: "start" }); w.pass(3000); const code = a.last().code, b = w.join(code, "Bo"); assert.equal(b.error, null); const at = b.last().me; assert.ok(at > 0); assert.equal(a.last().names[at], "Bo"); assert.equal(b.last().seats[1].guest, a.last().game.players[at].guest);
  w.join(code, "Cy"); w.join(code, "Di"); assert.equal(w.join(code, "Ed").error, "room_full"); b.say({ t: "leave" }); assert.equal(a.last().names[at], null); assert.equal(a.last().people[at], false); assert.equal(w.join(code, "Flo").error, null); assert.equal(a.last().names[at], "Flo"); close(w);
});
test("a computer plays for someone who is away, and stops as soon as they are back", () => {
  const w = world(), a = w.create(), b = w.join(a.last().code, "Bo"), token = b.got.find((m) => m.t === "seat").token; a.say({ t: "start" }); w.pass(1000); w.rooms.disconnect(b); w.pass(9000, () => answers(a)); const room = [...w.rooms.rooms.values()][0], { host } = w.rooms.hosts.get(room.code); assert.equal(host.away[1], true);
  const c = w.conn(); assert.equal(c.say({ t: "rejoin", code: room.code, token }), null); assert.equal(c.last().helped, true); c.say({ t: "here" }); assert.equal(host.away[1], false); assert.equal(c.last().helped, false); w.pass(200000, () => answers(a)); assert.equal(host.away[1], true, "after two answers missed"); c.say({ t: "hand", k: null, x: 0, y: 0, b: false }); assert.equal(host.away[1], true, "a page that only says nothing is pressed doesn't count"); c.say({ t: "hand", k: null, x: 0, y: 0, b: true }); assert.equal(host.away[1], false); close(w);
});
test("a big screen shows everything and doesn't play", () => {
  const w = world(), tv = w.create({ screen: true }), code = tv.last().code; assert.equal(tv.last().iam, true); assert.equal(tv.say({ t: "start" }), "player_count"); const phones = ["Ann", "Bo"].map((n) => w.join(code, n)); for (const p of phones) { assert.equal(p.last().screen, true); p.say({ t: "plain", on: true }); } assert.equal(tv.say({ t: "start" }), null);
  assert.equal(tv.last().me, -1); assert.deepEqual(phones.map((p) => p.last().me), [0, 1]); let n = 0; while (!tv.raws.length) { assert.ok(n++ < 200); w.pass(2000, () => phones.forEach(answers)); } assert.equal(phones[0].raws.length, 0); const { host } = w.rooms.hosts.get(code); w.pass(4000); phones[0].say({ t: "hand", k: null, x: 1, y: 0, b: false }); w.pass(100); if (host.M) assert.deepEqual(host.hands[0].now, { x: 1, y: 0, b: false }); tv.say({ t: "hand", x: 1, y: 0, b: true }); close(w);
});
test("teams are filled up evenly, and people get the team they asked for", () => {
  const w = world(), a = w.create({ options: { mode: "teams", size: 6, rounds: 6 } }), b = w.join(a.last().code, "Bo"); assert.equal(b.say({ t: "team", seat: 0, team: 1 }), "host_only"); assert.equal(b.say({ t: "team", seat: 1, team: 7 }), "bad_message"); assert.equal(b.say({ t: "team", seat: 1, team: 0 }), null); a.say({ t: "start" }); const t = a.last().game.players.map((p) => p.team); assert.deepEqual([t[0], t[1]], [0, 0]); assert.equal(t.filter((x) => x === 0).length, 3);
  const q = w.create({ options: { mode: "teams", size: 8, rounds: 6, pairs: true } }); q.say({ t: "start" }); assert.deepEqual([0, 1, 2, 3].map((k) => q.last().game.players.filter((p) => p.team === k).length), [2, 2, 2, 2]); close(w);
});
test("only the host changes the settings, nonsense is refused, and the room grows with the people in it", () => {
  const w = world(), a = w.create({ options: { size: 2, mode: "classic", rounds: 6 } }), code = a.last().code, b = w.join(code, "Bo"); w.join(code, "Cy"); assert.equal(a.last().options.size, 3); assert.equal(b.say({ t: "setup", options: { mode: "house" } }), "host_only"); for (const options of [null, "x", { mode: "nonsense" }]) assert.equal(a.say({ t: "setup", options }), "bad_message");
  assert.equal(a.say({ t: "setup", options: { mode: "teams", rounds: 9, size: 1e9 } }), null); assert.deepEqual([a.last().options.mode, a.last().options.size, a.last().options.rounds], ["teams", 8, 9]); assert.equal(b.say({ t: "guest", guest: "duck" }), "guest_taken"); assert.equal(b.say({ t: "guest", guest: "__proto__" }), "bad_message"); assert.equal(b.say({ t: "guest", guest: "pudding" }), null); assert.equal(b.say({ t: "remove", seat: 0 }), "host_only"); assert.equal(b.say({ t: "dance" }), "bad_message"); assert.equal(w.conn().say({ t: "create", kind: "cards", name: "X" }), "bad_message"); close(w);
});
test("a party goes on after the server was restarted, also in the middle of a minigame", () => {
  const file = join(mkdtempSync(join(tmpdir(), "party-")), "party.json"), w = world({ file }), a = w.create({ options: { mode: "cup", size: 4, rounds: 6 } }), token = a.got.find((m) => m.t === "seat").token, code = a.last().code; a.say({ t: "start" }); let n = 0; while (!a.raws.length) { assert.ok(n++ < 99); w.pass(1000, () => answers(a)); } w.rooms.save(); close(w); clearTimeout(w.rooms.saving);
  const v = world({ file }), c = v.conn(); assert.equal(c.say({ t: "rejoin", code, token }), null); assert.ok(c.last().game.mini); v.pass(90000, () => answers(c)); assert.ok(c.raws.length > 50); assert.ok(c.last().game.round > 1); close(v); clearTimeout(v.rooms.saving);
});
test("there is a limit to the parties at once, and time stands still when nobody is there", () => {
  const w = world({ mostParties: 1 }), a = w.create(), b = w.create(); a.say({ t: "start" }); assert.equal(b.say({ t: "start" }), "server_busy"); w.pass(2000); const S = w.rooms.rooms.get(a.last().code).match.S, was = S.ask?.id; w.rooms.disconnect(a); w.pass(600000); assert.equal(S.ask?.id, was); assert.equal(b.say({ t: "start" }), null); close(w);
});
test("public rooms are listed with how many people there are, and can still be joined in the middle", () => {
  const w = world(), a = w.create({ screen: true }); a.say({ t: "open", open: true }); w.join(a.last().code, "Bo"); assert.deepEqual(w.rooms.list().map(({ mode, players, max, round }) => [mode, players, max, round]), [["classic", 1, 8, 0]]); a.say({ t: "start" }); assert.equal(w.rooms.list()[0].round, 1); close(w);
});
