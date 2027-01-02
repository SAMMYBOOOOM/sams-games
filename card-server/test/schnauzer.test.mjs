// Sit. Stay. Hide.: the pictures and who hides in them, the rules, the computer players, and the pictures of the night.
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { SKILLS, hurry, measure, plan, think } from "../../site/schnauzer/computer.js";
import { ALBUM, FREE, KEPT, KINDS, VARIETY, build, onPicture, points, remembered } from "../../site/schnauzer/dogs.js";
import { BOOK, LEVELS, MOST, behind, check, deal, hide, hit, map, party, picture, touches } from "../../site/schnauzer/hide.js";
import { apart, rng } from "../../site/schnauzer/pen.js";
import * as rules from "../../site/schnauzer/rules.js";
import { H, PLACE_KINDS, VERSION, W, paint } from "../../site/schnauzer/scenes.js";
import { TEXT, TITLE } from "../../site/schnauzer/words.js";
import { Pictures, checksum, dayIn, night } from "../pictures.mjs";

const starter = JSON.parse(readFileSync(new URL("../../site/schnauzer/starter.json", import.meta.url), "utf8"));
const spare = (pic) => { for (let x = 150; x < W; x += 70) for (let y = 150; y < H - 100; y += 70) if (pic.dogs.every((d) => Math.hypot(d.x - x, d.y - y) > 190)) return { x, y }; };
const tapOn = (d, more = {}) => ({ a: "tap", x: d.x, y: d.y, s: 10, ...more });

test("a picture is the same each time, and VERSION was raised if any changed", () => {
  const two = [1, 2].map(() => JSON.stringify(paint({ place: "market", seed: 77 }).shapes.map((s) => [s.d, s.m, s.fill])));
  assert.equal(two[0], two[1]);
  assert.equal(starter.v, VERSION);
  assert.equal(starter.sum, checksum(), "The pictures are drawn differently now. Raise VERSION in site/schnauzer/scenes.js, then run: node card-server/pictures.mjs starter");
});

test("every level hides as many as it should, all on the picture, apart, and possible to see", () => {
  for (const [n, place] of PLACE_KINDS.entries()) for (const style of ["colour", "book"]) for (const level of ["easy", "normal", "hard"]) {
    const { scene, pic } = picture(place, 500 + n * 3, level, { style }), want = style === "book" ? BOOK[level] : LEVELS[level].n;
    assert.ok(pic.dogs.length >= want - 1, `${place} ${style} ${level}: ${pic.dogs.length}`);
    for (const [i, d] of pic.dogs.entries()) {
      for (const [x, y] of onPicture(d)) assert.ok(x > -12 && y > -12 && x < W + 12 && y < H + 12, `${place}: off the picture`);
      assert.ok(Math.abs(d.t ?? 0) <= 30, "none is upside down");
      assert.ok(pic.dogs.every((o, k) => k === i || Math.hypot(o.x - d.x, o.y - d.y) > 100), `${place}: too close`);
      if (style === "colour") { const under = d.k === "peek" || d.u !== undefined ? d.b : scene.shapes[scene.top(d.x, d.y)].fill; assert.ok(apart(under, d.i) > 0.05, `${place}: can't be seen`); }
      assert.equal(hit(pic.dogs, d.x, d.y, 0), i);
    }
  }
});

test("behind something: at most 40% is covered, the face shows, and harder levels have more of them", () => {
  const share = {};
  for (const level of ["easy", "normal", "hard"]) { let all = 0, some = 0; for (const [n, place] of PLACE_KINDS.entries()) for (const style of ["colour", "book"]) { const { scene, pic } = picture(place, 700 + n, level, { style }); for (const d of pic.dogs) { all++; if (d.u === undefined) continue; some++;
    const area = points(d, "area"), covered = area.filter(([x, y]) => scene.top(x, y) >= d.u).length / area.length; assert.ok(covered > 0.1 && covered <= MOST, `${place}: ${covered}`);
    assert.ok(points(d, "face").every(([x, y]) => scene.top(x, y) < d.u), `${place}: the face is covered`); assert.ok(behind(scene, d).some((o) => o.u === d.u)); assert.ok(d.u > 0 && !scene.shapes[d.u].flat); } } share[level] = some / all; }
  assert.ok(share.easy > 0.1 && share.easy < share.normal && share.normal < share.hard && share.hard < 0.6, JSON.stringify(share));
});

test("the dogs: many kinds, none a cat or a fox, and all in the album", () => {
  const seen = new Set();
  for (const k of KINDS) for (let v = 0; v < VARIETY; v++) for (const t of build(k, v).traits) seen.add(t);
  assert.deepEqual([...seen].sort(), [...ALBUM].sort());
  assert.ok(remembered() <= KEPT, "only the last ones are remembered, or the work at night runs out of memory");
  assert.ok(!FREE.includes("malou") && !KINDS.includes("malou"), "the decoy is never one to find");
  assert.ok(new Set([...Array(VARIETY).keys()].map((v) => JSON.stringify(build("sit", v).parts))).size > 150);
});

test("taps: on him, beside him, and not through him", () => {
  const d = { k: "sit", v: 3, x: 500, y: 500, z: 100 };
  assert.ok(touches(d, 500, 500) && touches(d, 500, 548, 20) && !touches(d, 500, 640, 20) && !touches(d, 400, 400, 10));
});

test("classic: hints, gifts, hearts, and wrong taps", () => {
  const { pic } = picture("garden", 12, "normal"), miss = spare(pic), g = rules.newCalm({ pic, hearts: true, now: 0 });
  assert.ok(rules.act(g, 0, { a: "hint", x: 0, y: 0 }, 1)); assert.equal(g.hints, 2);
  assert.ok(!rules.act(g, 0, { a: "hint" }, 2), "not a second ring before the first is found");
  assert.ok(rules.act(g, 0, tapOn(pic.dogs[g.ring]), 3)); assert.equal(g.ring, null);
  assert.ok(!rules.act(g, 0, tapOn(pic.dogs[g.found.indexOf(0)]), 4), "tapping him again does nothing"); assert.equal(g.hearts, 5);
  for (let i = 0, n = 1; n < 5; i++) if (g.found[i] === null) { rules.act(g, 0, tapOn(pic.dogs[i]), 5 + i); n++; }
  assert.equal(g.hints, 3, "one more for every five");
  rules.act(g, 0, tapOn(miss), 50); assert.equal(g.hearts, 4);
  for (const d of pic.dogs) rules.act(g, 0, tapOn(d), 60);
  assert.ok(g.won && g.phase === "done" && rules.view(g, 0).won);
  const lost = rules.newCalm({ pic, hearts: true }); for (let i = 0; i < 5; i++) rules.act(lost, 0, tapOn(miss), i * 10); assert.ok(lost.phase === "done" && lost.won === false);
  const free = rules.newCalm({ pic, free: true }); for (let i = 0; i < 9; i++) { rules.act(free, 0, { a: "hint" }, i); rules.act(free, 0, tapOn(pic.dogs[free.ring]), i); } assert.equal(free.score[0], 9);
  const odd = rules.newCalm({ pic }); for (const m of [null, 3, {}, { a: "tap" }, { a: "tap", x: "1", y: 2 }, { a: "tap", x: NaN, y: 1 }, { a: "card", i: 0 }]) assert.ok(!rules.act(odd, 0, m, 1));
});

const race = (n = 2, more = {}) => { const pic = { place: "toys", seed: 4, ...party(map(paint({ place: "toys", seed: 4 })), 4) }, g = rules.newRace({ pic: deal(pic, { mode: "race", n, level: "normal" }, rng(3)), n, now: 0, seed: 5, ...more }); rules.tick(g, rules.COUNT); return g; };
test("race: one gets it, cards come, and every card does what it says", () => {
  const g = race(3);
  assert.equal(g.phase, "play");
  assert.ok(rules.act(g, 0, tapOn(g.pic.dogs[0]), 4000) && !rules.act(g, 1, tapOn(g.pic.dogs[0]), 4001), "the second is too late");
  for (let i = 1; i < 4; i++) rules.act(g, 0, tapOn(g.pic.dogs[i]), 4100 + i);
  assert.ok(g.cards[0].length === 1);
  assert.ok(!rules.view(g, 1).cards.length && rules.view(g, 1).held[0] === 1 && !JSON.stringify(rules.view(g, 1)).includes("spare"));
  let now = 5000;
  for (const c of rules.CARD_KINDS) {
    now += 60000; g.fx = []; g.until = now + 1e6; g.cards = [[], [c], []];
    const before = JSON.stringify(g.pic.dogs);
    assert.ok(rules.act(g, 1, { a: "card", i: 0 }, now), c);
    if (rules.CARDS[c].kind === "trick") { assert.ok(rules.has(g, 0, c, now + 10) && !rules.has(g, 2, c, now), `${c} goes to the leader`); assert.ok(!rules.has(g, 0, c, now + rules.CARDS[c].ms + 1)); } else if (c === "squirrel") assert.notEqual(before, JSON.stringify(g.pic.dogs)); else assert.ok(rules.has(g, 1, c, now));
    assert.equal(rules.view(g, 0).decoys.length > 0, c === "malou");
  }
  now += 60000; g.fx = [{ k: "coat", to: 0, by: 0, from: now, until: now + 9000, d: null }]; g.cards = [[], ["dark"], []];
  rules.act(g, 1, { a: "card", i: 0 }, now); assert.ok(rules.has(g, 1, "dark", now) && !rules.has(g, 0, "dark", now), "a raincoat sends it back");
  now += 60000; g.fx = []; g.cards = [[], ["malou"], []]; rules.act(g, 1, { a: "card", i: 0 }, now); const d = g.pic.decoys[0];
  rules.act(g, 0, tapOn(d), now + 5); assert.ok(!rules.act(g, 0, tapOn(g.pic.dogs[9]), now + 900) && rules.act(g, 0, tapOn(g.pic.dogs[9]), now + 2100), "Malou costs two seconds");
  rules.tick(g, g.until); assert.ok(g.phase === "done" && g.winners.includes(0));
  const plain = race(2, { powers: false }); for (let i = 0; i < 9; i++) rules.act(plain, 0, tapOn(plain.pic.dogs[i]), 4000 + i); assert.ok(!plain.cards[0].length);
  for (let i = 9; i < plain.pic.dogs.length; i++) rules.act(plain, 1, tapOn(plain.pic.dogs[i]), 5000 + i); assert.ok(plain.phase === "done" && plain.score[1] === plain.many[1] + 4, "the last four count double");
});

const scene = map(paint({ place: "market", seed: 9 })), five = (seed = 1, size = 0) => hide(scene, rng(seed), { n: 5, size: [rules.SIZES[size], rules.SIZES[size]], solid: 0, peeks: 0 }).map((d) => ({ k: d.k, v: d.v, x: d.x, y: d.y, s: size, t: d.t ?? 0, f: d.f ?? 0 }));
test("hide and seek: hiding places are checked, and treats can't be overspent", () => {
  const dogs = five();
  assert.ok(rules.settle(scene, { dogs }).dogs.length === 5);
  const why = (p, more) => rules.settle(scene, p, more).why;
  assert.equal(why({ dogs: dogs.slice(1) }), "count"); assert.equal(why({ dogs: dogs.slice(1) }, { whole: false }), undefined);
  assert.equal(why({ dogs: dogs.map((d) => ({ ...d, s: 2, e: 1 })) }), "treats"); assert.equal(why({ dogs: [dogs[0], dogs[0], ...dogs.slice(2)] }), "near"); assert.equal(why({ dogs: [{ ...dogs[0], x: 10 }, ...dogs.slice(1)] }), "edge");
  for (const bad of [null, {}, { dogs: 3 }, { dogs: [null, 1, 2, 3, 4] }, { dogs: dogs.map((d) => ({ ...d, k: "malou" })) }, { dogs: dogs.map((d) => ({ ...d, s: 9 })) }, { dogs, decoys: [{}] }, { dogs: dogs.map((d) => ({ ...d, r: 1 })) }, { dogs, decoys: Array(4).fill({ x: 500, y: 500 }) }]) assert.ok(why(bad), JSON.stringify(bad)?.slice(0, 60));
  const odd = rules.settle(scene, { dogs: dogs.map((d) => ({ ...d, v: 1e9, t: 3.7, f: "x", i: "red" })) }).dogs; assert.ok(odd.every((d) => d.v === 0 && /^#/.test(d.i)), "the page can't choose its own colours");
  // Behind something: paid for, and only where there is something, with enough of him showing
  const d = { k: "stand", v: 1, s: 0, t: 0, f: 0, b: 1 }; let good = null; const no = new Set();
  for (let k = 0; k < 3000; k++) { const at = { ...d, x: 100 + (k * 373) % 2400, y: 100 + (k * 197) % 1400 }, r = rules.settle(scene, { dogs: [at] }, { whole: false }); if (r.why) no.add(r.why); else good ??= [at, r.dogs[0]]; }
  assert.ok(good && good[1].u > 0 && good[1].deep === 1 && no.has("front") && no.has("buried"), [...no].join()); assert.equal(rules.cost({ dogs: [good[0]] }), 1); assert.equal(rules.settle(scene, { dogs: [{ ...good[0], b: 0, u: 5 }] }, { whole: false }).dogs?.[0]?.u, undefined, "the page can't choose the layer itself");
  let busy = 0; for (let k = 0; k < 400; k++) { const r = check(scene, { k: "run", v: 1, x: 100 + (k * 373) % 2400, y: 100 + (k * 197) % 1400, z: 128 }); if (r.why === "busy") busy++; if (r.dog) assert.ok(r.seen >= 0.72); } assert.ok(busy > 20, "some places are refused");
});
test("hide and seek: a whole game, with running away, and only what each may know", () => {
  const g = rules.newSeek({ n: 2, places: [["market", 9]], now: 0, seed: 3 }), at = () => scene;
  const mine = five(1), theirs = five(2);
  mine[0].r = 1;
  assert.ok(rules.act(g, 0, { a: "hide", plan: { dogs: mine }, done: true }, 10, at));
  assert.ok(!rules.view(g, 1).mine && !JSON.stringify(rules.view(g, 1)).includes(`"x":${mine[1].x}`), "nothing is told while hiding");
  assert.ok(!rules.act(g, 0, { a: "hide", plan: { dogs: theirs }, done: true }, 11, at), "no second thoughts");
  rules.act(g, 1, { a: "hide", plan: { dogs: theirs, decoys: [] }, done: true }, 20, at);
  assert.equal(g.phase, "seek");
  const v = rules.view(g, 1); assert.ok(v.dogs.length === 5 && v.dogs.every((d) => d.own === undefined && !d.r && !d.to) && v.own.length === 5);
  const first = g.dogs.find((d) => d.r); assert.ok(first.to, "there is somewhere to run to");
  rules.act(g, 1, tapOn(first), 100); assert.ok(rules.view(g, 1).dogs.find((d) => d.x === first.to.x && !d.got), "he ran away");
  for (const d of rules.view(g, 1).dogs) rules.act(g, 1, tapOn(d), 200);
  assert.equal(rules.left(g, 1), 0); assert.equal(g.phase, "seek");
  rules.tick(g, g.until); assert.equal(g.phase, "done"); assert.deepEqual(g.score, [0, 20]); assert.deepEqual(g.winners, [1]);
});
test("hide and seek: whoever runs out of time still has five, and nobody waits for computers", () => {
  const g = rules.newSeek({ n: 3, places: [["market", 9], ["farm", 4]], now: 0, seed: 8 }), scenes = [scene, map(paint({ place: "farm", seed: 4 }))], at = () => scenes[g.round], rnd = rng(5);
  rules.tick(g, rules.TIMES.hide, at); assert.equal(g.phase, "seek"); assert.equal(g.dogs.length, 15);
  let now = rules.TIMES.hide + 100; assert.ok(!hurry(g, [1, 2], "normal", now, rnd, at), "not while someone is looking");
  for (const d of rules.view(g, 0).dogs) { now += 50; rules.act(g, 0, tapOn(d), now, at); }
  assert.ok(hurry(g, [1, 2], "normal", now, rnd, at)); assert.equal(g.phase, "show"); assert.ok(g.until <= now + rules.TIMES.show && g.until > now);
  rules.act(g, 0, { a: "go" }, now + 10, at); assert.ok(rules.goOn(g, [0], now + 10)); assert.ok(g.round === 1 && g.phase === "hide");
});

test("computers: fair plans everywhere, and they finish every kind of game", () => {
  for (const [i, place] of PLACE_KINDS.entries()) for (const level of [...SKILLS, 0.2]) { const s = map(paint({ place, seed: 900 + i })), p = plan(s, level, rng(i + 1)), r = rules.settle(s, p); assert.ok(!r.why, `${place} ${level}: ${r.why}`); assert.ok(rules.cost(p) <= rules.TREATS); }
  const quickest = SKILLS.map((level) => { let sum = 0; for (let k = 0; k < 5; k++) { const g = race(2, { powers: false }), rnd = rng(k + 1); for (let now = rules.COUNT; g.phase === "play"; now += 250) { const m = think(g, 0, level, now, 0.25, rnd); if (m) rules.act(g, 0, m, now); rules.tick(g, now); } sum += g.ended; } return sum; });
  assert.ok(quickest.every((t, i) => !i || t < quickest[i - 1]), "each is quicker than the one before: " + quickest.join());
  assert.ok(measure(20, [[10, 30], [3, 30]]) > measure(20, [[10, 60], [3, 60]]) && measure(5, [[10, 60]]) < measure(15, [[10, 60]]), "someone quicker is measured as quicker");
  for (const level of [...SKILLS, 0.15]) { const g = race(4), rnd = rng(7); for (let now = rules.COUNT; g.phase === "play"; now += 250) { for (let p = 0; p < 4; p++) { const m = think(g, p, level, now, 0.25, rnd); if (m) rules.act(g, p, m, now); } rules.tick(g, now); } assert.ok(g.winners.length); }
});

test("the night: pictures for the page and for playing together, seven nights kept, and a fallback", async () => {
  const folder = mkdtempSync(join(tmpdir(), "schnauzer-"));
  try {
    for (const d of ["2026-01-01", "2026-01-02", "2026-01-03", "2026-01-04", "2026-01-05", "2026-01-06", "2026-01-07"]) writeFileSync(join(folder, d + ".json"), JSON.stringify({ day: d, v: d === "2026-01-07" ? VERSION : -1, pictures: [] }));
    const { day } = await night({ folder, minutes: 0, least: 1, seed: 5, colour: 5, book: 2, parties: 3, log: () => {} });
    assert.equal(day, dayIn("America/Chicago"));
    const page = JSON.parse(readFileSync(join(folder, day + ".json"), "utf8")), latest = JSON.parse(readFileSync(join(folder, "latest.json"), "utf8")), games = new Pictures({ folder }).get();
    assert.deepEqual(latest, { v: VERSION, days: [day, "2026-01-07"] }, "nights that would now look different aren't offered");
    assert.equal(readdirSync(folder).filter((f) => /^\d/.test(f)).length, 7);
    assert.ok(page.daily.dogs.length === LEVELS.normal.n && page.pictures.length === 7 && page.pictures.every((p) => p.dogs.easy.length && p.dogs.hard.length) && !page.party);
    assert.ok(games.length && games.every((g) => g.dogs.length >= 26 && g.spare.length >= 3 && g.decoys.length >= 2));
    writeFileSync(join(folder, "party.json"), "{"); assert.equal(new Pictures({ folder }).get().length, starter.party.length, "a broken file falls back to the first set");
  } finally { rmSync(folder, { recursive: true, force: true }); }
});

test("words: the same in every language, for every place, card and kind", () => {
  const shape = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === "object" ? (Array.isArray(v) ? v.length : shape(v)) : (v.match(/\{\d\}/g) ?? []).sort().join()]));
  for (const l of ["en", "zh", "ja"]) {
    assert.ok(TITLE[l]); assert.deepEqual(shape(TEXT[l]), shape(TEXT.en), l);
    for (const p of PLACE_KINDS) assert.ok(TEXT[l].places[p]); for (const c of rules.CARD_KINDS) assert.ok(TEXT[l].cards[c]); for (const a of ALBUM) assert.ok(TEXT[l].things[a], a);
  }
  const plain = JSON.stringify(TEXT.zh).match(/[们这图画设备网络边听声开关门会员个见觉岛颜话转让还进远选择谁赢输]/g); // letters only Simplified Chinese has
  assert.equal(plain, null, `Traditional, not Simplified: ${plain}`);
});
