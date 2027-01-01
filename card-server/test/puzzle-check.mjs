// Checks the daily puzzles of one game. Each game has its own test file, so that they run side by side.
import assert from "node:assert/strict";
import { test } from "node:test";
import { GAMES, makePuzzles } from "../puzzles.mjs";

// Checks a puzzle with nothing but the rules, by brute force: no part of the solver is used here.
function forced(rules, s, n, checks) { // every move that mates within n
  return rules.movesFrom(s, -1).filter((m) => {
    const next = structuredClone(s);
    rules.play(next, m);
    if (next.winner === s.turn) return true;
    if (n === 1 || next.winner !== null || (checks && !next.check)) return false;
    return rules.movesFrom(next, -1).every((reply) => {
      const then = structuredClone(next);
      rules.play(then, reply);
      return then.winner === null && forced(rules, then, n - 1, checks).length > 0;
    });
  });
}
const ready = (p) => ({ ...structuredClone(p.state), winner: null, ended: null, last: null, count: 0, quiet: 0, seen: [[0, false]] });
export function checkPuzzles(game) {
  test(`${game} puzzles: one right first move, no quicker mate, and every path in the answer ends in mate`, () => {
    const { rules, checks } = GAMES[game], puzzles = makePuzzles(game, { until: Date.now() + 25000, enough: 1, wanted: { 1: 1, 2: 1, 3: 1 } });
    assert.ok(puzzles.length >= 2, `only ${puzzles.length} made`);
    for (const p of puzzles) {
      assert.equal(Object.keys(p.tree).length, 1);
      if (p.moves < 3) assert.deepEqual(forced(rules, ready(p), p.moves, checks).map(rules.pack), Object.keys(p.tree).map(Number));
      if (p.moves > 1) assert.equal(forced(rules, ready(p), p.moves - 1, checks).length, 0);
      const walk = (s, tree, left) => {
        assert.ok(left > 0 && Object.keys(tree).length);
        for (const [m, then] of Object.entries(tree)) {
          const next = structuredClone(s);
          assert.ok(rules.play(next, rules.unpack(+m)));
          if (checks) assert.ok(next.check);
          if (!then) { assert.equal(next.winner, s.turn); continue; }
          assert.ok(rules.play(next, rules.unpack(then[0])));
          walk(next, then[1], left - 1);
        }
      };
      walk(ready(p), p.tree, p.moves);
    }
  });
}
