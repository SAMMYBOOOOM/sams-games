// Hold Till Dawn: the maps, the rules, and whole nights played by computers.
import assert from "node:assert/strict";
import { test } from "node:test";
import { drive } from "../../site/arcade/dawn/computer.js";
import * as D from "../../site/arcade/dawn/data.js";
import { goodMap, makeMap, survey } from "../../site/arcade/dawn/maps.js";
import * as R from "../../site/arcade/dawn/rules.js";

const people = (n = 1, role = "gunner") => Array.from({ length: n }, (_, i) => ({ name: "P" + i, role }));
function game(options = {}, n = 1, role) { const W = R.newGame({ mode: "night", place: "station", size: n, ...options }, people(n, role), { seed: 5 }); W.fx = []; return W; }
function wave(W, hour = 1) { W.hour = hour - 1; W.next = { theme: "horde", twist: [], boss: null }; W.until = 0; R.step(W, 0.01); W.queue = []; W.jobAt = W.eventAt = W.trainAt = 1e9; W.fx = []; return W; } // a quiet one, for tests
const run = (W, s, each) => { for (let t = 0; t < s; t += 0.05) { each?.(); R.step(W, 0.05); } };
const shown = (W, k) => W.fx.filter((f) => f[0] === k);
const keep = (W) => { W.queue = [{ at: 1e9, k: "walker", g: 0 }]; }; // so the hour doesn't end

test("every kind of place is playable, and the same seed gives the same map", () => {
  for (const place of D.PLACES) {
    for (let s = 0; s < 60; s++) { const m = makeMap(place, s * 977); assert.ok(survey(m), `${place} ${s}`); assert.ok(m.w * 1000 < 65536 && m.rows.every((r) => r.length === m.w)); }
    assert.deepEqual(makeMap(place, 42), makeMap(place, 42));
    assert.notDeepEqual(makeMap(place, 42).rows, makeMap(place, 43).rows);
    assert.ok(goodMap(place, 1).things.some(([k]) => k === "lamp"));
  }
});
test("settings from a stranger are cleaned", () => {
  assert.deepEqual(R.clean({ mode: "nonsense", place: "__proto__", level: "constructor", size: 99, deep: -1 }), R.START);
  assert.deepEqual(R.clean({ mode: "road", place: 3, level: "hard", size: 2, deep: 4, more: 1 }), { mode: "road", place: 3, level: "hard", size: 2, deep: 4 });
  assert.deepEqual(R.clean(null), R.START);
});
test("weekly rules go together, and a week is the same for everyone", () => {
  for (let i = 0; i < 200; i++) { const list = R.weekRules(i); assert.equal(list.length, 3); assert.deepEqual(list, R.weekRules(i)); for (const c of D.CLASH) assert.ok(!(list.includes(c[0]) && list.includes(c[1])), list.join()); }
});
test("every weapon fires, and hurts what is in front of it", () => {
  for (const gun of D.GUNS) for (const mods of [[], Object.keys(D.MODS).filter((m) => D.modFits(m, gun))]) {
    const W = wave(game()), P = W.crew[0];
    keep(W);
    Object.assign(P, { kit: gun === "pistol" ? [] : [gun], gun, mods: { [gun]: mods } });
    P.ammo[gun] = 50;
    const spot = [1, -1].map((s) => ({ x: P.x + s, s })).find(() => true), z = R.spawn(W, "brute", P.x + 1.5, P.y), before = z.hp;
    assert.ok(spot);
    z.stun = 99; z.speed = 0;
    let least = 50;
    run(W, 4, () => { least = Math.min(least, P.ammo[gun] ?? 50); P.in.fire = true; P.in.a = Math.atan2(z.y - P.y, z.x - P.x); P.in.d = R.far(z, P); z.stun = 9; P.hp = P.max; });
    assert.ok(z.hp < before || z.gone, `${gun} ${mods}`);
    if (D.WEAPONS[gun].ammo) assert.ok(least < 50, `${gun} uses ammunition`);
  }
});
test("an empty weapon gives way to another, and the pistol never runs out", () => {
  const W = wave(game()), P = W.crew[0];
  keep(W);
  Object.assign(P, { kit: ["shotgun"], gun: "shotgun" }); P.ammo.shotgun = 1;
  P.in.fire = true;
  run(W, 3);
  assert.equal(P.gun, "pistol");
  assert.ok(shown(W, "empty").length && shown(W, "shot").some((f) => f[2] === "pistol"));
});
test("everything can be built and taken down, but not on top of something or without scrap", () => {
  const W = game({}, 2), P = W.crew[0], x = Math.floor(P.x) - 1, y = Math.floor(P.y) - 1;
  P.scrap = 1e4;
  for (const k of D.KINDS) {
    assert.equal(R.act(W, 0, { a: "build", k, x, y }), true, k);
    assert.equal(R.canBuild(W, 0, k, x, y), "taken");
    assert.equal(R.act(W, 1, { a: "scrap", x, y }, { host: false }), false, "not somebody else's");
    assert.equal(R.act(W, 1, { a: "scrap", x, y }, { host: true }), true, "unless they are the host");
  }
  P.scrap = 0;
  assert.equal(R.canBuild(W, 0, "wire", x, y), "poor");
  P.scrap = 1e4;
  assert.equal(R.canBuild(W, 0, "wire", x + 30, y), "far");
  let n = 0;
  for (let i = -3; i <= 3 && n < 9; i++) for (let j = -2; j <= 2; j++) if (R.act(W, 0, { a: "build", k: "turret", x: x + i, y: y + j })) n++;
  assert.equal(n, 4, "eight units of power are four turrets");
  for (const bad of [{ k: "__proto__", x, y }, { k: "turret", x: 1.5, y }, { k: "turret" }, {}]) assert.equal(R.act(W, 0, { a: "build", ...bad }), false);
});
test("turrets shoot, and stop when the generator is out", () => {
  const W = wave(game()), P = W.crew[0];
  keep(W);
  P.scrap = 1e4;
  R.act(W, 0, { a: "build", k: "turret", x: Math.floor(P.x) - 2, y: Math.floor(P.y) });
  const b = W.builds[0], z = R.spawn(W, "brute", b.x - 2, b.y);
  run(W, 2, () => { z.stun = 9; });
  const after = z.hp;
  assert.ok(after < z.max);
  W.gen.hp = 0;
  run(W, 2, () => { z.stun = 9; });
  assert.equal(z.hp, after);
  P.in.use = true; P.x = W.map.core[0] - 1.8; P.y = W.map.core[1];
  run(W, 4, () => { z.stun = 9; P.hp = P.max; });
  assert.ok(W.gen.hp > 0, "and it can be mended");
});
test("each enemy and boss lives through half a minute of a fight without a fault", () => {
  for (const k of D.FOE_KINDS) for (const tr of [null, ...D.TRAIT_KINDS]) {
    const W = wave(game({ place: "mall" }, 2), 8);
    keep(W);
    for (let i = 0; i < (D.FOES[k].count ?? 2); i++) R.spawn(W, k, W.map.gates[0][0] + 0.5, W.map.gates[0][1] + 0.5, { tr });
    run(W, 30, () => { for (const P of W.crew) { P.hp = P.max; P.in.fire = true; P.in.a += 0.2; } });
    for (const z of W.foes) assert.ok(Number.isFinite(z.x + z.y + z.hp), `${k} ${tr}`);
  }
});
test("special enemies follow their own rules", () => {
  const W = wave(game({}, 2)), [P] = W.crew;
  keep(W);
  const riot = R.spawn(W, "riot", P.x + 3, P.y, { a: Math.PI }), front = R.hurt(W, riot, 20, 0, "bullet", P);
  riot.a = 0;
  assert.ok(R.hurt(W, riot, 20, 0, "bullet", P) > front * 5, "a shield only covers the front");
  const butcher = R.spawn(W, "butcher", 9, 9), hard = R.hurt(W, butcher, 100, -1, "fire");
  butcher.stun = 3;
  assert.ok(R.hurt(W, butcher, 100, -1, "fire") > hard * 3, "the butcher is open once it has run into something");
  const mole = R.spawn(W, "digger", 9, 9);
  assert.equal(R.hurt(W, mole, 50, -1, "bullet"), 0);
  assert.ok(R.hurt(W, mole, 50, -1, "boom") > 0, "a bang brings a digger up");
  assert.equal(mole.under, false);
  const a = R.spawn(W, "twins", 9, 9), b = R.spawn(W, "twins", 10, 9);
  a.twin = b.id; b.twin = a.id;
  R.hurt(W, a, 1e5, -1, "boom");
  assert.ok(!a.gone && a.fallen > 0, "one twin alone only falls");
  R.hurt(W, b, 1e5, -1, "boom");
  assert.ok(a.gone && b.gone, "both together are beaten");
});
test("frozen enemies break, wet ones conduct, and fire thaws", () => {
  const W = wave(game());
  const one = (more) => R.spawn(W, "brute", 9, 9, more), plain = R.hurt(W, one(), 20, -1, "volt"), wet = R.hurt(W, one({ wet: 3 }), 20, -1, "volt");
  assert.equal(Math.round(wet / plain), 2);
  assert.ok(R.hurt(W, one({ frozen: 2 }), 20, -1, "boom") > 40);
});
test("someone who is down is helped up by a friend, and dies if nobody comes", () => {
  const W = wave(game({}, 2)), [A, B] = W.crew;
  keep(W);
  const fall = () => { const z = R.spawn(W, "brute", A.x + 0.4, A.y, { dmg: 999 }); z.cool = 0; A.roll = 0; A.bubble = 0; run(W, 0.3); z.hp = 0; z.gone = true; };
  B.x = A.x + 14; B.y = A.y;
  fall();
  assert.ok(A.down > 0 && A.hp === 0);
  B.x = A.x + 1; B.y = A.y;
  run(W, 4);
  assert.equal(A.down, 0);
  assert.ok(A.hp > 0 && B.saves === 1);
  B.x = 2.5; B.y = A.y;
  fall();
  run(W, 27, () => { B.hp = B.max; });
  assert.ok(A.dead && !W.over);
  W.queue = [];
  run(W, 1);
  assert.equal(W.phase, "break", "the next break");
  assert.ok(!A.dead && A.hp > 0, "brings the dead back");
});
test("when everyone is dead the night is lost, and on the road a spare chance is used first", () => {
  for (const [mode, over] of [["night", "lost"], ["road", null]]) {
    const W = R.newGame({ mode, place: "station" }, people(1), { seed: 9 });
    if (mode === "road") { R.act(W, 0, { a: "vote", i: 0 }); R.step(W, 0.05); W.road.stop.goal = "waves"; }
    wave(W);
    keep(W);
    Object.assign(W.crew[0], { dead: true, hp: 0 });
    run(W, 0.1);
    assert.equal(W.over, over, mode);
    if (mode === "road") assert.ok(W.road.spare === 1 && !W.crew[0].dead);
  }
});
test("starting early gives everyone a little scrap", () => {
  const W = game({}, 2), had = W.crew.map((P) => P.scrap); W.until = W.t + 20; const n = R.earlyBonus(W);
  assert.ok(n > 0 && n <= 12); W.crew.forEach((P, p) => R.act(W, p, { a: "ready", on: true })); R.step(W, 0.01);
  assert.deepEqual(W.crew.map((P) => P.scrap), had.map((s) => s + n)); assert.equal(R.earlyBonus(W), 0); assert.equal(shown(W, "early").length, 1);
});
test("the streak unlocks weapons for the whole crew", () => {
  const W = wave(game({}, 3)), before = W.arsenal.length;
  keep(W);
  W.streak = W.need - 0.5;
  R.hurt(W, R.spawn(W, "walker", 9, 9), 999, 0, "bullet");
  assert.equal(W.arsenal.length, before + 1);
  const g = W.arsenal.at(-1);
  assert.ok(W.crew.every((P) => P.kit.includes(g) && P.ammo[g] > 0) && shown(W, "unlock").length === 1);
  for (let i = 0; i < 12; i++) { const held = W.crew.map((P) => P.gun); W.streak = W.need - 0.5; R.hurt(W, R.spawn(W, "walker", 9, 9), 999, 0, "bullet"); assert.deepEqual(W.crew.map((P) => P.gun), held, "nobody's weapon changes by itself"); }
});
test("what is in the rack can be carried, and nothing else", () => {
  const W = game({}, 1);
  W.arsenal.push("bat", "flare");
  assert.equal(R.act(W, 0, { a: "carry", kit: ["bat", "rocket", "bat"] }), true);
  assert.deepEqual(W.crew[0].kit, ["bat"]);
  assert.equal(R.act(W, 0, { a: "gun", k: "rocket" }), false);
});
test("every upgrade, change and relic can be taken, and cards never repeat", () => {
  const W = game({}, 1), P = W.crew[0];
  for (const k of Object.keys(D.PERKS)) for (let i = 0; i < D.PERKS[k].most; i++) R.takeCard(W, 0, ["perk", k]);
  for (const k of D.RELICS) R.takeCard(W, 0, ["relic", k]);
  for (const v of Object.values(P.s)) assert.ok(Number.isFinite(v));
  wave(W);
  keep(W);
  P.in.fire = true;
  for (let i = 0; i < 30; i++) R.spawn(W, "walker", P.x + 3 + (i % 5) * 0.4, P.y + (i % 7) * 0.3 - 1);
  run(W, 12, () => { P.hp = P.max; });
  const fresh = game({}, 1);
  for (let i = 0; i < 300; i++) { const list = R.cards(fresh, 0, Math.random, { relics: i % 3 === 0, guns: i % 2 === 0 }); assert.equal(list.length, 3); assert.equal(new Set(list.map(String)).size, 3, JSON.stringify(list)); }
});
test("each surprise, job and hour rule runs to its end", () => {
  for (const k of Object.keys(D.EVENTS)) { const W = wave(game({ place: "mall" }, 2), 5); keep(W); R.beginEvent(W, k); assert.equal(W.event.k, k); run(W, D.EVENTS[k] + 1, () => { keep(W); W.eventAt = 1e9; for (const P of W.crew) P.hp = P.max; }); assert.equal(W.event, null, k); }
  for (const k of D.JOBS) { const W = wave(game({}, 2), 5); keep(W); R.startJob(W, k); assert.equal(W.job.k, k); run(W, 57, () => { keep(W); for (const P of W.crew) P.hp = P.max; }); assert.equal(W.job, null, k); }
  for (const k of Object.keys(D.TWISTS)) { const W = game({ place: "subway" }, 2); W.rules = [k]; for (const P of W.crew) R.refresh(W, P); W.until = 0; run(W, 25, () => { for (const P of W.crew) { P.in.fire = true; P.in.a += 0.1; } }); assert.ok(W.crew.every((P) => Number.isFinite(P.hp + P.x)), k); }
});
test("holding the beacon and bringing batteries finish a job", () => {
  const W = wave(game({}, 1), 4), P = W.crew[0];
  keep(W);
  R.startJob(W, "hold");
  const offers = P.offers.length;
  run(W, 20, () => { keep(W); if (W.job) { P.x = W.job.x; P.y = W.job.y; } });
  assert.ok(shown(W, "jobDone").length === 1 && P.offers.length === offers + 1);
  R.startJob(W, "fetch");
  for (let i = 0; i < 3; i++) { const b = W.items.find((o) => o.k === "battery"); P.x = b.x; P.y = b.y; run(W, 0.1); assert.ok(P.carry); P.x = W.map.core[0] - 2; P.y = W.map.core[1] + 0.5; run(W, 0.1); }
  assert.equal(shown(W, "jobDone").length, 2);
});
test("someone pushed off a roof falls, and the crew can't walk off", () => {
  const W = wave(R.newGame({ place: "roofs" }, people(1), { seed: 3 })), P = W.crew[0];
  keep(W);
  let edge = null;
  W.map.rows.forEach((row, y) => { const x = row.indexOf(".%"); if (x > 3 && !edge && row[x - 1] === "." && row[x + 2] === "%") edge = [x + 0.5, y + 0.5]; });
  const z = R.spawn(W, "walker", ...edge);
  z.vx = 20; z.stun = 5;
  run(W, 1);
  assert.ok(z.gone && shown(W, "fall").length === 1);
  P.x = edge[0]; P.y = edge[1]; P.in.x = 1;
  run(W, 2);
  assert.ok(R.codeAt(W, P.x, P.y) !== 3);
});
test("a page can't put its player somewhere they couldn't have got to", () => {
  const W = wave(game()), P = W.crew[0], x = P.x;
  P.remote = true;
  assert.equal(R.moved(W, 0, { x: x + 0.2, y: P.y, a: 1, j: P.jump }, 0.06), true);
  assert.equal(P.x, x + 0.2);
  assert.equal(R.moved(W, 0, { x: x + 12, y: P.y, a: 1, j: P.jump }, 0.06), false);
  assert.equal(P.x, x + 0.2);
  for (const bad of [{ x: NaN, y: 1 }, { x: "a", y: {} }, { x: 1e9, y: -1e9 }, {}]) { R.moved(W, 0, { ...bad, j: P.jump }, 0.06); assert.ok(Number.isFinite(P.x + P.y)); }
});
test("a game can be saved and goes on afterwards", () => {
  const W = wave(game({ place: "harbour" }, 2), 6);
  for (const k of ["thief", "breaker", "walker", "twins"]) R.spawn(W, k, W.map.gates[0][0] + 0.5, W.map.gates[0][1] + 0.5);
  run(W, 3);
  const again = R.derive(JSON.parse(JSON.stringify(W)));
  run(again, 5);
  assert.ok(again.t > W.t && JSON.stringify(again).length < 120000);
});
test("joining in the middle: a computer's place first, then a new one as strong as the rest", () => {
  const W = R.newGame({ size: 3 }, [{ name: "A" }, { bot: true }, { name: "B" }], { seed: 1 });
  W.arsenal.push("bat", "rifle"); W.crew[0].picked = 4; W.crew[2].picked = 4; W.crew[0].scrap = 300;
  const role = W.crew[1].role;
  assert.equal(R.comeIn(W, { name: "C", role: "medic" }), 1);
  assert.deepEqual([W.crew[1].bot, W.crew[1].name, W.crew[1].role], [false, "C", role]);
  assert.equal(R.comeIn(W, { name: "D", role: "medic" }), 3);
  const D4 = W.crew[3];
  assert.ok(D4.role === "medic" && D4.kit.includes("rifle") && D4.scrap > 100 && D4.offers.length >= 2);
  assert.equal(R.comeIn(W, { name: "E" }), -1);
});
test("the road always leads on, and every act ends with a boss", () => {
  for (let s = 0; s < 40; s++) { const W = R.newGame({ mode: "road" }, people(1), { seed: s }); for (const rows of W.road.rows) { assert.equal(rows.length, 5); assert.equal(rows[4][0].k, "boss"); rows.slice(0, 4).forEach((row, r) => { const next = rows[r + 1]; for (const e of row) assert.ok(e.to.length && e.to.every((i) => next[i])); next.forEach((_, j) => assert.ok(row.some((e) => e.to.includes(j)))); }); } }
});
test("computers play a whole night, a daily night, a week and the road", () => {
  for (const mode of ["night", "daily", "weekly", "road"]) {
    const W = R.newGame({ mode, level: "calm", size: 4 }, Array.from({ length: 4 }, () => ({ bot: true })), { seed: 77 });
    let phases = new Set();
    while (!W.over && W.t < 6000) { for (let p = 0; p < 4; p++) drive(W, p, 0.05); R.step(W, 0.05); phases.add(W.phase); W.fx.length = 0; if (["break", "choose", "stop"].includes(W.phase)) W.until = Math.min(W.until, W.t + 4); }
    assert.ok(W.over, `${mode} ends: ${W.phase} hour ${W.hour}`);
    assert.ok(W.hour >= 3 && W.slain > 50, `${mode} ${W.hour} ${W.slain}`);
  }
});
test("a challenge has the same waves, rules and bosses for everyone, however they play", () => {
  const day = { daily: { seed: 20270101, map: goodMap("mall", 9) }, weekly: { seed: 77, map: goodMap("roofs", 9), rules: ["haste"] } };
  const night = (mode, size, more) => {
    const W = R.newGame({ mode, size }, [{ name: "Ann", role: more ? "medic" : "gunner" }, ...Array.from({ length: size - 1 }, () => ({ bot: true }))], { tonight: day }), seen = [];
    for (let h = 0; h < 7; h++) {
      seen.push([W.next.theme, W.next.boss, ...W.next.twist]);
      W.until = 0; while (W.phase !== "wave") R.step(W, 0.05);
      if (more) for (const k of ["stampede", "meteors"]) R.beginEvent(W, k); // one of them has more surprises
      if (!W.road) seen.push(W.map.gates.length);
      W.foes = []; W.queue = []; R.step(W, 0.05);
      if (W.over) break;
    }
    return seen;
  };
  for (const mode of ["daily", "weekly"]) assert.deepEqual(night(mode, 1, false), night(mode, 3, true), mode);
});
test("a weapon with the right change and one more takes its final form, from the fourth hour", () => {
  for (const to of D.FINALS) {
    const { from, needs } = D.WEAPONS[to], W = wave(game(), 4), P = W.crew[0], other = Object.keys(D.MODS).find((m) => m !== needs && D.modFits(m, from));
    assert.ok(D.PLAIN.includes(from) && D.modFits(needs, from) && other, to);
    Object.assign(P, { kit: [from], gun: from, mods: { [from]: [needs, other] } });
    const found = (hour) => { W.hour = hour; return R.cards(W, 0, Math.random).some((c) => c.join() === ["final", to, from].join()); };
    assert.ok(!found(3) && found(4), to + " is offered from the fourth hour");
    P.mods[from] = [other]; assert.ok(!found(9), to + " needs its own change"); P.mods[from] = [needs, other];
    R.takeCard(W, 0, ["final", to, from]);
    assert.ok(P.kit.join() === to && P.gun === to && P.ammo[to] >= 0 && P.mods[to].join() === [needs, other].join() && shown(W, "final").length === 1, to);
    assert.ok(!found(9), "and only once");
  }
});
test("the newer enemies and bosses follow their own rules", () => {
  const W = wave(game({}, 2)), [P] = W.crew, near = (x, y) => W.foes.find((z) => z.x === x && z.y === y);
  keep(W);
  for (const C of W.crew) C.hp = C.max = 1e6;
  assert.ok(near(1, 1) === undefined);
  // A flicker is somewhere else when a bullet comes, and hardly hurt. Fire and blasts don't miss
  const flicker = R.spawn(W, "flicker", P.x + 3, P.y), was = flicker.x + flicker.y, shot = R.hurt(W, flicker, 20, 0, "bullet", P); flicker.blinkAt = 0;
  assert.ok(flicker.x + flicker.y !== was && R.hurt(W, flicker, 20, 0, "fire") > shot * 2);
  // The Tailor can't be hurt until its spools are cut
  const tailor = R.spawn(W, "tailor", P.x + 4, P.y + 2); run(W, 0.3);
  const spools = W.foes.filter((z) => z.k === "spool"); assert.equal(spools.length, 3);
  const sewn = R.hurt(W, tailor, 100, 0, "fire"); for (const z of spools) R.hurt(W, z, 1e6, 0, "fire"); run(W, 0.1); assert.ok(!tailor.sewn && R.hurt(W, tailor, 100, 0, "fire") > sewn * 8);
  // The Conductor is open once its own tram has hit it
  const c = R.spawn(W, "conductor", P.x - 4, P.y), before = R.hurt(W, c, 100, 0, "fire"); c.stun = 3; assert.ok(R.hurt(W, c, 100, 0, "fire") > before * 5);
  // Tar slows people, and burns
  W.foes = []; W.zones = []; const tar = R.spawn(W, "tar", P.x + 0.5, P.y); R.hurt(W, tar, 1e6, 0, "melee"); run(W, 0.2);
  assert.ok(W.zones.some((g) => g.k === "tar") && P.good.mud > W.t); W.zones.push({ k: "fire", x: P.x + 0.5, y: P.y, r: 1, at: W.t, to: W.t + 1, by: 0, dps: 1 }); run(W, 0.3); assert.ok(!W.zones.some((g) => g.k === "tar" && g.to > W.t), "tar burns away");
});
test("the newer things to build do their work", () => {
  const built = (k, more = 1) => { const W = wave(game({}, 1)), P = W.crew[0]; keep(W); P.scrap = 999; P.hp = P.max = 1e6; const out = []; for (let d = 2; d < 9 && out.length < more; d++) for (const [i, j] of [[d, 0], [-d, 0], [0, d], [0, -d], [d, d], [-d, d]]) if (out.length < more && !R.canBuild(W, 0, k, Math.floor(P.x + i), Math.floor(P.y + j)) && R.act(W, 0, { a: "build", k, x: Math.floor(P.x + i), y: Math.floor(P.y + j) })) out.push(W.builds.at(-1)); assert.equal(out.length, more, k); return [W, P, ...out]; };
  { const [W, , b] = built("spring"), z = R.spawn(W, "walker", b.x, b.y), to = Math.hypot(b.x - W.map.core[0], b.y - W.map.core[1]); run(W, 0.3); assert.ok(shown(W, "spring").length && Math.hypot(z.x - W.map.core[0], z.y - W.map.core[1]) > to + 0.4, "a spring plate throws them outwards"); }
  { const [W, , b] = built("magnet"); W.items.push({ id: W.id++, k: "scrap", x: b.x + 2, y: b.y, n: 5, to: 1e9 }); run(W, 1.5); assert.ok(!W.items.some((i) => i.k === "scrap" && i.n === 5), "a magnet brings in scrap"); }
  { const [W, , b] = built("mortar"), a = Math.atan2(b.y - W.map.core[1], b.x - W.map.core[0]), far = Array.from({ length: 5 }, (_, i) => R.spawn(W, "brute", b.x + Math.cos(a) * -6 + i * 0.3, b.y - Math.sin(a) * 6)); for (const z of far) z.speed = 0; run(W, 7); assert.ok(shown(W, "lob").length && far.some((z) => z.hp < z.max), "a mortar lobs at a crowd"); }
  { const [W, P, a, b] = built("hatch", 2); Object.assign(P, { x: a.x, y: a.y }); P.in.use = true; run(W, 0.1); assert.ok(Math.hypot(P.x - b.x, P.y - b.y) < 0.6 && shown(W, "hatch").length === 1, "a hatch leads to the other one"); }
});
test("a stray dog, a ride at the funfair, and graves that open", () => {
  const W = wave(game({}, 1)), P = W.crew[0]; keep(W); P.hp = P.max = 1e6;
  W.items.push({ id: W.id++, k: "crate", x: P.x + 0.5, y: P.y, n: 1, to: 1e9, guest: "dog" }); run(W, 3);
  assert.ok(W.pet && shown(W, "say").some((f) => f[1] === "dog")); const z = R.spawn(W, "brute", P.x + 1.5, P.y); run(W, 3, () => { P.hp = P.max; }); assert.ok(z.hp < z.max && shown(W, "bite").length, "it bites");
  const F = wave(game({ place: "funfair" })), ride = F.d.spots.find((s) => s.k === "ride"), Q = F.crew[0]; keep(F); assert.ok(ride);
  Object.assign(Q, { x: ride.x, y: ride.y + 2.2, scrap: 25 }); Q.in.use = true; run(F, 0.2); assert.ok(Q.scrap === 15 && shown(F, "ride").length === 1, "a ride costs 10 scrap, once an hour");
  const G = game({ place: "graveyard" }); assert.ok(G.d.graves.length > 10); G.until = 0; R.step(G, 0.01); const inside = []; run(G, 12, () => { for (const o of G.foes) if (!o.seenHere) { o.seenHere = true; inside.push(Math.min(o.x, o.y, G.d.w - o.x, G.d.h - o.y)); } }); assert.ok(inside.some((d) => d > 4), "some come out of the ground");
});
test("nobody gets stuck on the way in", () => {
  let seconds = 0, held = 0;
  for (const [i, place] of ["station", "mall", "harbour", "graveyard"].entries()) {
    const W = R.newGame({ mode: "night", place, size: 1 }, [{ name: "Ann", role: "gunner" }], { seed: 40 + i }), P = W.crew[0], log = new Map(); W.hour = 3; W.until = 0; W.eventAt = W.jobAt = W.trainAt = 1e9;
    for (let n = 0; n < 900; n++) {
      P.hp = P.max = 1e6; W.gen.hp = W.gen.max; W.event = null; W.eventAt = W.jobAt = W.trainAt = 1e9; R.step(W, 0.05); W.fx = [];
      if (n % 10) continue;
      for (const z of W.foes) { const e = log.get(z.id), busy = z.still || z.under || z.stun > 0 || z.holds >= 0 || D.FOES[z.k].fixed || D.FOES[z.k].boss || R.far(z, P) < 2.6 || Math.hypot(z.x - W.map.core[0], z.y - W.map.core[1]) < 2.8; seconds += 0.5; if (busy || !e || Math.hypot(z.x - e.x, z.y - e.y) > 0.3) log.set(z.id, { x: z.x, y: z.y, t: W.t }); else if (W.t - e.t > 4) held += 0.5; }
    }
  }
  assert.ok(seconds > 300 && held / seconds < 0.02, `${held} of ${seconds} seconds stuck`);
});
