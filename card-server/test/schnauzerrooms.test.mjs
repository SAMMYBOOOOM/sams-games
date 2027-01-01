// Sit. Stay. Hide. online: whole games over the room server, computers in the empty seats and for people who leave,
// the settings, and that nobody is sent what they may not know.
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { plan } from "../../site/schnauzer/computer.js";
import { map } from "../../site/schnauzer/hide.js";
import { rng } from "../../site/schnauzer/pen.js";
import * as rules from "../../site/schnauzer/rules.js";
import { paint } from "../../site/schnauzer/scenes.js";
import { SchnauzerRooms } from "../schnauzer.mjs";

const person = () => { const c = { all: [], send(x) { const m = structuredClone(x); if (m.t === "room") c.room_ = m; if (m.t === "seat") c.seat_ = m; c.all.push(m); }, replaced() {} }; return c; };
function table(people, settings = {}, more = {}) { // the clock only moves when a test says so
  const time = { now: 1e6 }, rooms = new SchnauzerRooms({ now: () => time.now, step: 1e9, rnd: rng(settings.seed ?? 4), ...more }), all = Array.from({ length: people }, person);
  all.forEach((p, i) => rooms.handle(p, i ? { t: "join", name: "P" + i, code: all[0].seat_.code } : { t: "create", name: "P0", ...settings }));
  const wait = (ms) => { for (let t = 0; t < ms; t += 250) { time.now += 250; rooms.beat(250); } };
  return { rooms, all, time, wait, say: (p, m) => rooms.handle(all[p], m), game: (p) => all[p].room_.game, room: [...rooms.rooms.values()][0] };
}
const tap = (d) => ({ t: "do", a: "tap", x: d.x, y: d.y, s: 5 });

test("rooms: a race to the end, with computers, and again", () => {
  const t = table(2, { mode: "race", size: 4, level: "easy" });
  t.say(0, { t: "start" });
  assert.ok(t.game(0).n === 4 && t.game(0).phase === "count" && t.game(0).people.filter((p) => p.bot).length === 2);
  t.wait(4000); assert.equal(t.game(1).phase, "play");
  for (let i = 0; i < 5; i++) t.say(1, tap(t.game(1).pic.dogs[t.game(1).found.indexOf(null)]));
  assert.ok(t.game(0).many[t.game(1).you] === 5 && t.game(0).you !== t.game(1).you);
  t.wait(rules.RACE + 1000); assert.equal(t.game(0).phase, "done"); assert.equal(t.rooms.playing.size, 0);
  const was = t.game(0).pic.seed; t.say(0, { t: "start" }); assert.ok(t.game(0).phase === "count" && t.game(0).pic.seed !== was, "another picture");
});
test("rooms: hide and seek, with every message checked for secrets", () => {
  const t = table(2, { mode: "seek", size: 3, rounds: 3, level: "normal" });
  t.say(0, { t: "start" });
  for (let round = 0; round < 3; round++) {
    const { place, seed } = t.game(0).pic, s = map(paint({ place, seed }));
    assert.equal(t.game(0).round, round);
    t.say(0, { t: "do", a: "hide", plan: { dogs: [] }, done: true }); assert.equal(t.all[0].all.findLast((m) => m.t === "no").why, "count");
    for (const p of [0, 1]) { t.say(p, { t: "do", a: "hide", plan: plan(s, "normal", rng(round * 10 + p + 1)), done: true }); assert.ok(t.game(p).ready[t.game(p).you]); }
    t.wait(1000); assert.equal(t.game(0).phase, "seek", "computers don't keep anyone waiting");
    for (const p of [0, 1]) for (let k = 0; k < 3; k++) for (const d of t.game(p).dogs?.filter((q) => !q.got) ?? []) { t.say(p, tap(d)); t.time.now += 300; }
    t.wait(500); assert.equal(t.game(0).phase, round < 2 ? "show" : "done");
    if (round < 2) { t.say(0, { t: "do", a: "go" }); assert.equal(t.game(1).round, round); t.say(1, { t: "do", a: "go" }); }
  }
  for (const p of t.all) for (const m of p.all) { const g = m.game; if (!g) continue; if (["hide"].includes(g.phase)) assert.ok(!g.dogs && !g.all && !g.own && !g.decoys); if (g.phase === "seek") assert.ok(g.dogs.every((d) => d.got || d.own === undefined) && g.dogs.every((d) => !d.to && !d.r)); }
});
test("rooms: together, leaving, and a computer that carries on", () => {
  const t = table(3, { mode: "together", level: "easy" });
  t.say(0, { t: "start" }); assert.equal(t.game(0).n, 3);
  t.say(1, { t: "do", a: "hint", x: 0, y: 0 }); assert.ok(t.game(2).ring !== null && t.game(2).hints === 2, "hints are shared");
  t.say(2, { t: "leave" }); assert.ok(t.game(0).people.some((p) => p.bot));
  for (const d of t.game(0).pic.dogs) t.say(0, tap(d)); assert.ok(t.game(1).phase === "done" && t.game(1).won);
  t.say(0, { t: "lobby" }); assert.ok(!t.game(0) && t.all[0].room_.seats.length === 2);
});
test("rooms: settings are checked, only the host sets them, and a saved game goes on", () => {
  const folder = mkdtempSync(join(tmpdir(), "schnauzer-rooms-")), file = join(folder, "rooms.json");
  try {
    const t = table(2, { mode: "chess", size: 99, rounds: 2, level: 7, style: "x", powers: 3 }, { file }), r = t.all[0].room_;
    assert.deepEqual([r.mode, r.size, r.rounds, r.level, r.style, r.powers], ["race", 2, 3, "normal", "any", true]);
    assert.throws(() => t.say(1, { t: "setup", mode: "seek" })); t.say(0, { t: "setup", mode: "seek", rounds: 1, size: 2 }); assert.equal(t.all[1].room_.mode, "seek");
    for (const bad of [{ t: "do", a: "tap" }, { t: "nothing" }, { t: "lobby" }]) assert.throws(() => t.say(0, bad));
    t.say(0, { t: "start" }); assert.throws(() => t.say(0, { t: "start" })); t.rooms.save();
    const again = new SchnauzerRooms({ file, now: () => t.time.now, step: 1e9 }), back = person(); again.handle(back, { t: "rejoin", code: t.room.code, token: t.all[1].seat_.token });
    assert.ok(back.room_.game.phase === "hide" && again.playing.size === 1);
    t.rooms.file = again.file = null; // nothing more to save once the folder is gone
  } finally { rmSync(folder, { recursive: true, force: true }); }
});
