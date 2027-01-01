// Sea Battle and its variations: the rules, what each player may know, and the computer player.
import assert from "node:assert/strict";
import { test } from "node:test";
import { choose } from "../../site/boards/sea/computer.js";
import * as sea from "../../site/boards/sea/rules.js";
import * as salvo from "../../site/boards/salvo/rules.js";
import * as powers from "../../site/boards/powers/rules.js";

const ROWS = [0, 20, 40, 60, 80].map((at) => ({ at, down: false })); // 0-4, 20-23, 40-42, 60-62, 80-81
const ready = (rules, options) => { const s = rules.newRound(0, options); assert.ok(rules.play(s, { ships: ROWS }, 1) && rules.play(s, { ships: ROWS }, 0)); return s; };
const fire = (rules, s, ...cells) => rules.play(s, { cells });

test("placing: in any order, only whole fleets that fit", () => {
  const s = sea.newRound(1);
  const bad = [undefined, [], ROWS.slice(1), [{ at: 6, down: false }, ...ROWS.slice(1)], [{ at: 60, down: true }, ...ROWS.slice(1)], [ROWS[0], { at: 0, down: true }, ...ROWS.slice(2)], [{ at: 1.5, down: false }, ...ROWS.slice(1)], [{ at: 0 }, ...ROWS.slice(1)], [null, ...ROWS.slice(1)]];
  for (const ships of bad) assert.ok(!sea.play(s, { ships }, 0));
  assert.ok(!sea.play(s, { cells: [3] }, 1));
  assert.ok(sea.play(s, { ships: ROWS }, 0) && !sea.play(s, { ships: ROWS }, 0));
  assert.equal(s.phase, "place");
  assert.ok(sea.play(s, { ships: ROWS }, 1));
  assert.deepEqual([s.phase, s.turn], ["fire", 1]);
  for (let i = 0; i < 300; i++) assert.ok(sea.fits(sea.shuffleFleet()));
});
test("one shot each, hits, sinking and winning", () => {
  const s = ready(sea);
  assert.ok(!fire(sea, s) && !fire(sea, s, 1, 2) && !fire(sea, s, 100) && !fire(sea, s, -1) && !sea.play(s, { cells: [5] }, 1) && !sea.play(s, { power: "cross", cells: [5] }));
  assert.ok(fire(sea, s, 80) && fire(sea, s, 99));
  assert.ok(!fire(sea, s, 80)); // already fired there
  assert.ok(fire(sea, s, 81));
  assert.deepEqual([s.last.sunk, s.sunk, s.turn], [[4], [[], [4]], 1]);
  let other = 90;
  for (const c of [0, 1, 2, 3, 4, 20, 21, 22, 23, 40, 41, 42, 60, 61, 62]) { fire(sea, s, other++ === 99 ? 50 : other > 99 ? other - 50 : other - 1); assert.ok(fire(sea, s, c)); }
  assert.equal(s.winner, 0);
  assert.ok(!fire(sea, s, 9) && !sea.play(s, { cells: [9] }, 1));
});
test("nobody is sent what they may not know", () => {
  const s = ready(sea);
  fire(sea, s, 80); fire(sea, s, 9); fire(sea, s, 81);
  const mine = sea.view(s, 0), theirs = sea.view(s, 1);
  assert.deepEqual(mine.fleets[0], ROWS);
  assert.deepEqual(mine.fleets[1], [null, null, null, null, ROWS[4]]); // only what has sunk
  assert.deepEqual(theirs.fleets[0], Array(5).fill(null));
  assert.deepEqual(sea.view(mine, 0), mine); // looking twice changes nothing
  const quiet = ready(sea, { silent: true });
  fire(sea, quiet, 80); fire(sea, quiet, 9); fire(sea, quiet, 81);
  const v = sea.view(quiet, 0);
  assert.deepEqual([v.fleets[1], v.sunk, v.last.sunk, v.shots[0].map((x) => x.hit)], [Array(5).fill(null), [[], null], [], [true, true]]);
  assert.deepEqual(sea.view(quiet, 1).last.sunk, [4]); // the owner sees their own ship go
  const half = sea.newRound(0);
  sea.play(half, { ships: ROWS }, 1);
  assert.deepEqual(sea.view(half, 0).fleets, [null, Array(5).fill(null)]);
});
test("salvo: a shot for each ship, and only the count with that option", () => {
  const s = ready(salvo, { hidden: true });
  assert.ok(!fire(salvo, s, 80) && !fire(salvo, s, 80, 80, 1, 2, 3) && !fire(salvo, s, 1, 2, 3, 4, 5, 6));
  assert.ok(fire(salvo, s, 80, 81, 90, 91, 92)); // sinks the patrol boat
  const v = salvo.view(s, 0);
  assert.deepEqual([v.shots[0].map((x) => x.hit), v.last.shots.map((x) => x.hit), v.last.hits, v.last.sunk, v.sunk[1], v.fleets[1]], [Array(5).fill(null), Array(5).fill(null), 2, [4], [4], Array(5).fill(null)]);
  assert.ok(!fire(salvo, s, 90, 91, 92, 93, 94) && fire(salvo, s, 90, 91, 92, 93)); // one fewer now
  assert.ok(fire(salvo, s, 0, 1, 2, 3, 4));
  assert.deepEqual(salvo.view(s, 0).shots[0].slice(5).map((x) => x.hit), Array(5).fill(true)); // every one hit, so there is no doubt
  assert.deepEqual(salvo.view(s, 1).shots[0].map((x) => x.hit), [true, true, false, false, false, ...Array(5).fill(true)]);
  assert.ok(!sea.newRound(0, { hidden: true }).options.hidden); // not in the other games
});
test("powers: shield, double, cross, sonar and repair", () => {
  const s = ready(powers), use = (power, ...cells) => powers.play(s, { power, cells });
  assert.ok(!use("repair", 0) && !use("nothing", 0) && !use("toString", 0) && !use("double", 1));
  assert.ok(use("shield", 1) && s.turn === 0 && !use("shield", 1));
  assert.deepEqual([powers.view(s, 1).shield, powers.view(s, 1).last], [[true, null], { by: 0, t: "shield" }]); // not where
  assert.ok(use("cross", 50)); // 40 is a hit
  assert.deepEqual(s.last.shots.map((x) => x.cell), [40, 50, 51, 60]);
  assert.equal(s.last.hits, 2);
  assert.ok(use("double", 0, 20)); // 0 is under the shield
  assert.deepEqual([s.last.shots[0], s.shots[1].map((x) => x.cell), s.shield[0]], [{ cell: 0, blocked: true }, [20], null]);
  assert.ok(use("repair", 20) && s.turn === 0 && s.shots[1].length === 0);
  assert.ok(!use("cross", 77) && use("sonar", 11));
  assert.deepEqual(s.scans[0], [{ cell: 11, n: 6 }]); // 0 1 2 and 20 21 22
  assert.ok(powers.play(s, { cells: [0] })); // the shield is gone
  s.sunk[0].push(1);
  assert.ok(!use("double", 5, 6)); // no battleship, no power
});
function duel(rules, a, b, options) {
  const s = rules.newRound(Math.random() < 0.5 ? 0 : 1, options);
  for (let i = 0; i < 1500 && s.winner === null; i++) { const p = sea.actor(s), m = choose(s, p ? b : a, p); assert.ok(rules.play(s, m, p), JSON.stringify(m)); }
  assert.notEqual(s.winner, null);
  return s.winner;
}
for (const [name, rules, options] of [["classic", sea], ["silent", sea, { silent: true }], ["salvo", salvo], ["salvo, counts only", salvo, { hidden: true, silent: true }], ["powers", powers]]) test(`the computer, ${name}: always plays by the rules, and medium beats easy, and hard beats medium`, () => {
  const wins = (a, b, n) => { let w = 0; for (let i = 0; i < n; i++) w += duel(rules, a, b, options) === 0; return w / n; };
  const one = wins("medium", "easy", 60), two = wins("hard", "medium", 60);
  console.log(name, one.toFixed(2), two.toFixed(2));
  assert.ok(one > 0.5 && two > 0.45, `${one} ${two}`);
});
