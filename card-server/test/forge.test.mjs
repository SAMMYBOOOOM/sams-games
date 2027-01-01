// The nightly maps for Hold Till Dawn. Everything is tried with very short nights.
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { choose, forge, grade, trial, unlike } from "../forge.mjs";
import { Streets } from "../dawn.mjs";
import { FOES, PLACES } from "../../site/arcade/dawn/data.js";
import { calendar, goodMap, seedOf, survey, weekOf } from "../../site/arcade/dawn/maps.js";
import { newGame, weekRules } from "../../site/arcade/dawn/rules.js";

test("a night of map making: a few for every place, and both challenges, which the page and server can use", async () => {
  const folder = mkdtempSync(join(tmpdir(), "forge-")), log = [];
  let when = Date.parse("2027-01-06T09:00:00Z"); // a Wednesday
  const night = (more) => forge({ folder, minutes: 0, each: 1, seed: 5, hours: [1], now: () => when, log: (x) => log.push(x), ...more });
  try {
    const pack = await night();
    assert.equal(pack.day, "2027-01-06");
    assert.deepEqual(pack.maps.map((m) => m.place).sort(), [...PLACES].sort());
    for (const m of pack.maps) { assert.ok(survey(m), m.place); assert.ok(m.stars >= 1 && m.stars <= 3); }
    assert.deepEqual([pack.daily.id, pack.weekly.id, pack.weekly.rules.length], ["2027-01-06", "2027-01-04", 3]);
    assert.ok(!existsSync(join(folder, "tonight.json.new")));
    const tonight = new Streets(folder).get();
    assert.deepEqual(tonight, JSON.parse(readFileSync(join(folder, "tonight.json"), "utf8")));
    for (const mode of ["daily", "weekly"]) { const W = newGame({ mode }, [{ name: "Ann", role: "medic" }], { tonight }); assert.deepEqual([W.map.seed, W.seed], [tonight[mode].map.seed, tonight[mode].seed]); }
    assert.equal(newGame({ mode: "night", place: 2 }, [{ name: "Ann", role: "medic" }], { tonight }).map.seed, tonight.maps[2].seed);
    // The next night: new maps and a new daily, and the same weekly until Monday
    when += 24 * 60 * 60 * 1000;
    const next = await night({ seed: 999 });
    assert.notEqual(next.daily.seed, pack.daily.seed);
    assert.notDeepEqual(next.maps.map((m) => m.seed), pack.maps.map((m) => m.seed));
    assert.deepEqual(next.weekly, pack.weekly);
    when += 5 * 24 * 60 * 60 * 1000;
    assert.equal((await night({ seed: 12 })).weekly.id, "2027-01-11");
    assert.match(log[0], /8 maps kept|8 kept/);
  } finally { rmSync(folder, { recursive: true, force: true }); }
});
test("it waits while people play", async () => {
  const folder = mkdtempSync(join(tmpdir(), "forge-"));
  let asked = 0;
  try { await forge({ folder, minutes: 0, each: 1, seed: 3, hours: [1], log: () => {}, busy: async () => { asked++; return 0; } }); assert.ok(asked > 0); } finally { rmSync(folder, { recursive: true, force: true }); }
});
test("a trial is a real fight, and good ones are graded higher", async () => {
  const t = await trial(goodMap("mall", 4), 3, 77);
  assert.ok(t.time > 20 && t.busy > 0 && t.ground > 2, JSON.stringify(t));
  const late = await trial(goodMap("mall", 4), 7, 77), from = (x) => Math.max(...x.met.map((k) => FOES[k].from));
  assert.ok(from(late) > 3 && from(late) <= 7, `the seventh wave has enemies of its own: ${late.met}`);
  const fight = { held: true, time: 90, low: 0.4, downs: 1, dark: false, busy: 0.9, ground: 30 };
  assert.ok(grade(fight) > grade({ ...fight, low: 1 }) && grade(fight) > grade({ ...fight, held: false }) && grade(fight) > grade({ ...fight, busy: 0.1 }));
});
test("the maps kept are good ones that don't look alike", () => {
  const list = Array.from({ length: 12 }, (_, i) => ({ map: goodMap("harbour", 100 + i * 7), score: 2 }));
  assert.equal(unlike(list[0], list[0]), 0);
  const twin = { ...list[0], score: 1.99 }, out = choose([list[0], twin, ...list.slice(1)], 3);
  assert.ok(!out.includes(twin) || !out.includes(list[0]));
  assert.equal(new Set(out).size, 3);
});
test("without a nightly file there are still challenges, the same for everyone on that day", () => {
  const when = new Date(2027, 2, 3, 12), a = calendar(null, weekRules, when), b = calendar({ maps: [] }, weekRules, when);
  assert.deepEqual(a, b);
  assert.deepEqual([a.daily.id, a.weekly.id, a.daily.seed], ["2027-03-03", "2027-03-01", seedOf("2027-03-03")]);
  assert.equal(weekOf("2027-01-03"), "2026-12-28"); // a Sunday belongs to the week before
  assert.ok(new Streets(null).get().daily.map.rows.length);
});
