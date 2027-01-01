// The 2 A.M. Ghost online: whole games over the room server, computers in the empty seats and for people who go
// away, tonight's case, and that nobody is sent what they may not know. Also the night's pictures, and the names.
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { setTimeout as sleep } from "node:timers/promises";
import { choose } from "../../site/ghost/computer.js";
import { CASES, GROUPS, IDEAS } from "../../site/ghost/names.js";
import * as rules from "../../site/ghost/rules.js";
import { TEXT, TITLE } from "../../site/ghost/words.js";
import { Dreams } from "../dreams.mjs";
import { GhostRooms } from "../ghost.mjs";
import { fakePack } from "./ghost-pack.mjs";

const pack = fakePack(5, 320, 24), dreams = { latest: () => pack, get: (night) => (night === pack.night ? pack : null) };
const QUICK = { ghost: 0, computer: 0, talk: 0, away: 20, grace: 5, step: 4000, hurry: 4000, results: 4000 };
const person = () => { const c = { all: [], send(x) { const m = structuredClone(x); if (m.t === "room") c.room_ = m; if (m.t === "seat") c.seat_ = m; c.all.push(m); }, replaced() {} }; return c; };
function table(people, { options = {}, size = people, ghost = "any", times = {}, ...rest } = {}) {
  const rooms = new GhostRooms({ times: { ...QUICK, ...times }, dreams, ...rest }), all = Array.from({ length: people }, person);
  all.forEach((p, i) => rooms.handle(p, i ? { t: "join", name: "P" + i, code: all[0].seat_.code } : { t: "create", name: "P0", options, size, ghost }));
  return { rooms, all, room: [...rooms.rooms.values()][0] };
}
// Everyone plays as the computer would, from what they were sent.
async function play(t, { each = () => {}, people = t.all, limit = 20000 } = {}) {
  for (const end = Date.now() + limit; Date.now() < end;) {
    const g = people[0].room_.game;
    if (g.phase === "done") return g;
    let moved = false;
    for (const p of people) {
      const v = p.room_.game, m = v.phase === "result" ? (v.went.includes(v.you) ? null : { act: "go" }) : choose(v, pack);
      if (m) { t.rooms.handle(p, { t: "do", ...m }); moved = true; each(p, m); }
    }
    if (!moved) await sleep(1);
  }
  assert.fail(`not finished: ${JSON.stringify({ ...people[0].room_.game, album: 0, talk: 0 }).slice(0, 900)}`);
}

test("online: whole games with people and computers together, in every mode", async () => {
  await Promise.all([[2, 2, "classic"], [3, 5, "classic"], [4, 7, "restless"], [7, 7, "restless"], [5, 6, "accomplice"], [1, 4, "accomplice"]].map(async ([people, size, mode]) => {
    const t = table(people, { size, options: { mode, level: "normal" } });
    t.rooms.handle(t.all[0], { t: "start" });
    const g = await play(t);
    assert.equal(g.people.length, size);
    assert.equal(g.people.filter((x) => x.bot).length, size - people);
    assert.equal(typeof g.over.won, "boolean");
    assert.ok(g.album.length === size - 1);
  }));
});
test("online: until the end, nobody but the ghost is sent the answers, the ghost's pictures or a hidden accomplice", async () => {
  const t = table(5, { size: 5, options: { mode: "accomplice" } });
  t.rooms.handle(t.all[0], { t: "start" });
  let looked = 0;
  await play(t, { each() {
    for (const p of t.all) {
      const g = p.room_.game;
      if (g.phase === "done") continue;
      looked++;
      if (g.you !== 0) { assert.ok(!g.hand && !g.secret, "the ghost's side"); assert.ok(!g.meant); }
      if (g.you !== 0 && g.accomplice !== g.you - 1) { assert.ok(g.accomplice === null || g.accomplice === undefined || g.phase === "final" || g.phase === "vote", "the accomplice"); assert.ok(!g.forge && (g.phase === "final" || g.phase === "vote" || !JSON.stringify([g.dreams, g.album]).includes("forged")), "forged dreams"); }
    }
  } });
  assert.ok(looked > 50);
});
test("the host chooses who the ghost is: a player, a computer or anyone", () => {
  for (const [ghost, check] of [["P1", (t) => t.all[1].room_.game.you === 0], ["bot", (t) => t.all[0].room_.game.people[0].bot], ["any", (t) => t.all.some((p) => p.room_.game.you === 0)], ["nobody here", (t) => t.all.some((p) => p.room_.game.you === 0)]]) {
    const t = table(3, { size: 4, ghost });
    assert.throws(() => t.rooms.handle(t.all[1], { t: "start" }), /host_only/);
    t.rooms.handle(t.all[0], { t: "start" });
    assert.ok(check(t), ghost);
  }
});
test("seven people and a computer ghost is one too many", () => {
  const t = table(7, { size: 7, ghost: "bot" });
  assert.throws(() => t.rooms.handle(t.all[0], { t: "start" }), /player_count/);
});
test("tonight's case is the same for everybody, and only for one person", () => {
  const games = [1, 2, 3].map(() => { const t = table(1, { size: 2, ghost: "bot" }); t.rooms.handle(t.all[0], { t: "start", daily: true }); const s = t.room.match.state; return JSON.stringify([s.board, s.secret, s.hand]); });
  assert.equal(new Set(games).size, 1);
  const t = table(2);
  assert.throws(() => t.rooms.handle(t.all[0], { t: "start", daily: true }), /player_count/);
});
test("the next game in the same room has other pictures", async () => {
  const t = table(3, { size: 3 });
  const seen = [];
  for (let i = 0; i < 2; i++) { t.rooms.handle(t.all[0], { t: "start" }); const g = await play(t); seen.push(g.album.flat().filter(Boolean).flatMap((x) => x.dreams.map((d) => d.pic))); }
  assert.deepEqual(seen[1].filter((x) => seen[0].includes(x)), []);
});
test("a computer plays for someone who leaves or is away, and they can come back", async () => {
  const t = table(3, { size: 3, ghost: "P0" });
  t.rooms.handle(t.all[0], { t: "start" });
  const away = t.all.find((p) => p.room_.game.you === 1), gone = t.all.find((p) => p.room_.game.you === 2), ghost = t.all[0];
  t.rooms.disconnect(away);
  t.rooms.handle(gone, { t: "leave" });
  const g = await play(t, { people: [ghost], limit: 9000 });
  assert.ok(g.people[2].gone && g.people[1].online === false);
  const back = person();
  t.rooms.handle(back, { t: "rejoin", code: t.room.code, token: away.seat_.token });
  assert.equal(back.room_.game.you, 1);
});
test("with a time limit, a computer moves for whoever is too slow", async () => {
  const t = table(2, { size: 2, ghost: "P0", options: { timer: true }, times: { step: 30, results: 30 } });
  t.rooms.handle(t.all[0], { t: "start" });
  assert.ok(t.all[0].room_.game.limit === 30);
  for (const end = Date.now() + 9000; t.all[0].room_.game.phase !== "done" && Date.now() < end;) await sleep(5);
  assert.equal(t.all[0].room_.game.phase, "done");
});
test("a room survives a restart, and its game ends if the pictures are gone", () => {
  const folder = mkdtempSync(join(tmpdir(), "ghost-")), file = join(folder, "rooms.json");
  const t = table(2, { file });
  t.rooms.handle(t.all[0], { t: "start" });
  t.rooms.save();
  const again = new GhostRooms({ file, dreams }), back = person();
  again.handle(back, { t: "rejoin", code: t.room.code, token: t.all[0].seat_.token });
  assert.ok(back.room_.game);
  assert.equal(new GhostRooms({ file, dreams: { latest: () => pack, get: () => null } }).rooms.get(t.room.code).match, null);
  again.save();
  t.rooms.rooms.clear();
  rmSync(folder, { recursive: true });
});
test("the newest finished night is used, and the starter set before the first", () => {
  const folder = mkdtempSync(join(tmpdir(), "nights-")), starter = join(folder, "starter"), night = (d, x) => { mkdirSync(join(folder, d)); if (x) writeFileSync(join(folder, d, "night.json"), JSON.stringify({ pictures: [], cases: [[], [], []] })); };
  let now = 0;
  const all = new Dreams({ folder, starter, now: () => now });
  night("starter", true);
  assert.equal(all.latest().night, "starter");
  night("2027-01-01", true); night("2027-01-02", false);
  assert.equal(all.latest().night, "starter"); // it only looks now and then
  now += 61000;
  assert.equal(all.latest().night, "2027-01-01");
  assert.equal(all.get("2027-01-02"), null);
  assert.equal(all.get("../starter"), null);
  rmSync(folder, { recursive: true });
});
const languages = ["en", "zh", "ja"], shape = (v) => (typeof v === "string" ? (v.match(/\{\d\}/g) ?? []).sort().join() : Array.isArray(v) ? v.map(shape) : Object.fromEntries(Object.keys(v).sort().map((k) => [k, shape(v[k])])));
test("every language has the same wording, and everything has a name", () => {
  for (const l of languages) {
    assert.ok(TITLE[l]);
    assert.deepEqual(shape(TEXT[l]), shape(TEXT.en), l);
    for (const [part, ids] of [["lines", rules.LINES], ["join_", rules.JOIN], ["events", rules.EVENTS]]) assert.deepEqual(Object.keys(TEXT[l][part]).sort(), [...ids].sort(), `${l} ${part}`);
    for (const m of rules.MODES) assert.ok(TEXT[l][m] && TEXT[l]["a_" + m], `${l} ${m}`);
  }
  for (const list of [IDEAS, ...CASES]) for (const i of [0, 1, 2]) { const names = Object.values(list).map((x) => x[i]); assert.ok(names.every(Boolean)); if (list !== IDEAS) assert.equal(new Set(names).size, names.length, `two with the same name: ${names.filter((x, j) => names.indexOf(x) !== j)}`); }
  assert.deepEqual(GROUPS.flat().sort(), Object.keys(IDEAS).sort());
});
test("the painter and the starter set only use ideas and cards that have names", () => {
  const read = (f) => JSON.parse(readFileSync(join(import.meta.dirname, "../..", f), "utf8")), library = read("painter/library.json"), ideas = new Set(Object.keys(IDEAS)), known = (tags) => tags.filter((t) => t[0] !== "_" && !ideas.has(t));
  for (const kind of ["parts", "scenes"]) for (const [name, tags] of Object.entries(library[kind])) assert.deepEqual(known(tags.split(" ")), [], name);
  ["suspects", "places", "objects"].forEach((kind, s) => { assert.deepEqual(Object.keys(library.cases[kind]).sort(), Object.keys(CASES[s]).sort(), kind); for (const [name, c] of Object.entries(library.cases[kind])) assert.deepEqual(known(c.tags.split(" ")), [], name); });
  const starter = read("site/ghost/starter/night.json");
  for (const p of starter.pictures) assert.deepEqual(known(Object.keys(p.tags)), []);
  starter.cases.forEach((list, s) => list.forEach((c) => { assert.ok(CASES[s][c.key], c.key); assert.deepEqual(known(Object.keys(c.tags)), []); }));
});
