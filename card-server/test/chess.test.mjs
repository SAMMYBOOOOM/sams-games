// Xiangqi and shogi: the rules, and the computer players.
import assert from "node:assert/strict";
import { test } from "node:test";
import * as shogi from "../../site/boards/shogi/rules.js";
import * as shogiComputer from "../../site/boards/shogi/computer.js";
import * as xiangqi from "../../site/boards/xiangqi/rules.js";
import * as xiangqiComputer from "../../site/boards/xiangqi/computer.js";

const allow = (r, s, list) => { for (const m of list) assert.ok(r.play(s, m), JSON.stringify(m)); return s; };
// A position from a list of [piece, row, column].
function xiangqiWith(pieces, turn = 0) {
  const s = xiangqi.newRound(0);
  s.board.fill(0);
  for (const [p, r, c] of pieces) s.board[r * 9 + c] = p;
  return Object.assign(s, { turn, seen: [[1, false]] });
}
// A shogi position in the usual notation (SFEN).
function shogiWith(text) {
  const [rows, turn, held] = text.split(" "), types = " plnsbrgk", s = shogi.newRound(0), board = [];
  let up = 0;
  for (const c of rows.replaceAll("/", "")) {
    if (c === "+") { up = shogi.UP; continue; }
    if (c >= "1" && c <= "9") for (let i = 0; i < +c; i++) board.push(0);
    else board.push(types.indexOf(c.toLowerCase()) + up + (c === c.toLowerCase() ? shogi.SIDE : 0));
    up = 0;
  }
  assert.equal(board.length, 81);
  if (held !== "-") for (const [, n, c] of held.matchAll(/(\d*)([a-z])/gi)) s.hands[c === c.toLowerCase() ? 1 : 0][types.indexOf(c.toLowerCase())] = +(n || 1);
  return Object.assign(s, { board, turn: turn === "b" ? 0 : 1, seen: [[1, false]] });
}
const at = (r, c) => r * 9 + c;

// The number of ways to play the first few moves is published for both games. Any rule got wrong changes it.
test("xiangqi: the right number of ways to play the first three moves", () => {
  const ways = (b, side, more) => xiangqi.legal(b, side).reduce((n, m) => {
    if (more === 1) return n + 1;
    const { from, to } = xiangqi.unpack(m), next = [...b];
    next[to] = next[from];
    next[from] = 0;
    return n + ways(next, 1 - side, more - 1);
  }, 0);
  assert.deepEqual([1, 2, 3].map((n) => ways(xiangqi.newRound(0).board, 0, n)), [44, 1920, 79666]);
});
test("shogi: the right number of ways to play the first three moves, and the position with the most moves", () => {
  const ways = (b, hands, side, more) => shogi.legal(b, hands, side).reduce((n, m) => {
    if (more === 1) return n + 1;
    const taken = shogi.put(b, hands[side], side, m), found = ways(b, hands, 1 - side, more - 1);
    shogi.takeBack(b, hands[side], side, m, taken);
    return n + found;
  }, 0);
  const s = shogi.newRound(0);
  assert.deepEqual([1, 2, 3].map((n) => ways(s.board, s.hands, 0, n)), [30, 900, 25470]);
  assert.equal(shogi.movesFrom(shogiWith("R8/2K1S1SSk/4B4/9/9/9/9/9/1L1L1L3 b RBGSNLP3g3n17p"), -1).length, 593);
});
for (const [name, r] of [["xiangqi", xiangqi], ["shogi", shogi]]) {
  test(`${name}: bad moves are refused and change nothing`, () => {
    const s = r.newRound(1), before = JSON.stringify(s);
    for (const m of [{}, { from: 0 }, { from: -1, to: 5 }, { from: "54", to: 45 }, { from: 54.5, to: 45 }, { from: 54, to: 54 }, { from: 54, to: 200 }, { from: 27, to: 36 }, { from: 54, to: 45, drop: 1 }, { drop: 1, to: 40 }, { drop: 99, to: 40 }, { declare: true }, { resign: "yes" }, { from: null, to: null }]
      .filter((m) => name === "shogi" || !(m.drop && m.from !== undefined))) assert.ok(!r.play(s, m), JSON.stringify(m));
    assert.equal(JSON.stringify(s), before);
    assert.ok(r.play(s, { resign: true }));
    assert.deepEqual([s.winner, s.ended], [0, "resign"]);
    assert.ok(!r.play(s, { from: 54, to: 45 }));
  });
  test(`${name}: random games end, and a saved game carries on`, () => {
    for (let i = 0; i < 6; i++) {
      let s = r.newRound(i % 2);
      while (s.winner === null) {
        const all = r.movesFrom(s, -1);
        assert.ok(r.play(s, all[Math.floor(Math.random() * all.length)]));
        if (s.count % 50 === 0) s = JSON.parse(JSON.stringify(s));
      }
      assert.ok([0, 1, -1].includes(s.winner) && s.ended);
    }
  });
}
// --- Xiangqi ----------------------------------------------------------------------------------------------
const { K, A, H, R, C, P, SIDE } = xiangqi;
test("xiangqi: generals can't face each other, so a piece between them can't step aside", () => {
  const s = xiangqiWith([[K, 9, 4], [K + SIDE, 0, 4], [R, 5, 4]]);
  assert.ok(!xiangqi.canPlay(s, { from: at(5, 4), to: at(5, 0) }));
  assert.ok(xiangqi.canPlay(s, { from: at(5, 4), to: at(3, 4) }));
});
test("xiangqi: a horse is blocked by its neighbour, and a cannon needs exactly one piece to jump", () => {
  const s = xiangqiWith([[K, 9, 3], [K + SIDE, 0, 5], [H, 5, 4], [P, 4, 4], [C, 7, 0], [P + SIDE, 5, 0], [R + SIDE, 2, 0]]);
  const horse = xiangqi.movesFrom(s, at(5, 4)).map((m) => m.to);
  assert.ok(!horse.includes(at(3, 3)) && !horse.includes(at(3, 5)) && horse.includes(at(4, 2)) && horse.includes(at(7, 3)));
  const cannon = xiangqi.movesFrom(s, at(7, 0)).map((m) => m.to);
  assert.ok(cannon.includes(at(2, 0)) && cannon.includes(at(6, 0)) && !cannon.includes(at(5, 0)) && !cannon.includes(at(4, 0)));
});
test("xiangqi: having no move loses, even without check", () => {
  const s = xiangqiWith([[K, 9, 4], [R, 5, 3], [P, 3, 5], [K + SIDE, 0, 3], [P, 1, 5]]);
  s.board[at(5, 3)] = 0;
  s.board[at(5, 8)] = R;
  s.board[at(0, 3)] = 0;
  s.board[at(0, 5)] = K + SIDE; // the soldier in front of it is guarded, and the generals' column is closed to it
  s.board[at(1, 5)] = 0;
  s.board[at(2, 5)] = P;
  allow(xiangqi, s, [{ from: at(5, 8), to: at(1, 8) }]);
  assert.deepEqual([s.winner, s.ended, s.check], [0, "stuck", false]);
});
test("xiangqi: coming back to the same position three times is a draw", () => {
  const s = xiangqi.newRound(0), round = [{ from: 81, to: 72 }, { from: 0, to: 9 }, { from: 72, to: 81 }, { from: 9, to: 0 }];
  allow(xiangqi, s, round);
  assert.equal(s.winner, null);
  allow(xiangqi, s, round);
  assert.deepEqual([s.winner, s.ended], [-1, "repeat"]);
});
const chasing = () => xiangqiWith([[K, 9, 3], [A, 8, 4], [R, 5, 5], [K + SIDE, 0, 4], [R + SIDE, 6, 0], [R + SIDE, 7, 1]]);
const CHECKS = [{ from: at(5, 5), to: at(5, 4) }, { from: at(0, 4), to: at(0, 5) }, { from: at(5, 4), to: at(5, 5) }, { from: at(0, 5), to: at(0, 4) }];
test("xiangqi: giving check for ever loses", () => {
  const s = chasing();
  for (let i = 0; i < 20 && s.winner === null; i++) assert.ok(xiangqi.play(s, CHECKS[i % 4]), String(i));
  assert.deepEqual([s.winner, s.ended], [1, "chase"]);
});
test("xiangqi: the computer stops giving check before that", () => {
  const s = chasing();
  for (let i = 0; i < 20 && s.winner === null; i++) {
    const mine = s.turn === 0 && i >= 4 ? xiangqiComputer.choose(s, "medium") : CHECKS[i % 4];
    if (i >= 4 && JSON.stringify(mine) !== JSON.stringify(CHECKS[i % 4])) return; // it has done something else
    assert.ok(xiangqi.play(s, mine));
  }
  assert.notEqual(s.ended, "chase");
});
test("xiangqi: 60 moves each without a capture is a draw", () => {
  const s = xiangqi.newRound(0);
  s.quiet = xiangqi.QUIET - 1;
  allow(xiangqi, s, [{ from: 81, to: 72 }]);
  assert.deepEqual([s.winner, s.ended], [-1, "quiet"]);
});
// --- Shogi --------------------------------------------------------------------------------------------------
test("shogi: a captured piece changes sides unpromoted, and can be dropped", () => {
  const s = allow(shogi, shogi.newRound(0), [{ from: 56, to: 47 }, { from: 24, to: 33 }, { from: 64, to: 16, promote: true }, { from: 6, to: 16, promote: false }]);
  assert.equal(s.hands[0][shogi.B], 1);
  assert.equal(s.hands[1][shogi.B], 1);
  assert.ok(!shogi.canPlay(s, { drop: shogi.B, to: 16 }) && !shogi.canPlay(s, { drop: shogi.R, to: 40 }));
  allow(shogi, s, [{ drop: shogi.B, to: 40 }]);
  assert.equal(s.board[40], shogi.B);
  assert.equal(s.hands[0][shogi.B], 0);
});
test("shogi: no second pawn in a column, and no piece that could never move", () => {
  const s = shogiWith("4k4/9/9/9/9/9/P+P7/9/4K4 b PLN");
  const columns = new Set(shogi.dropsOf(s, shogi.P).map((m) => m.to % 9)), rows = (type) => Math.min(...shogi.dropsOf(s, type).map((m) => Math.floor(m.to / 9)));
  assert.ok(!columns.has(0) && columns.has(1)); // a promoted pawn doesn't count
  assert.deepEqual([shogi.P, shogi.L, shogi.N].map(rows), [1, 1, 2]);
});
test("shogi: promotion is a choice, except where the piece would be stranded", () => {
  const s = shogiWith("4k4/P8/9/2S6/9/9/9/9/4K4 b -");
  assert.deepEqual(shogi.movesFrom(s, 9).map((m) => m.promote), [true]);
  assert.equal(shogi.movesFrom(s, at(3, 2)).filter((m) => m.to === at(2, 2)).length, 2);
});
test("shogi: a dropped pawn can't give checkmate, but other pieces can, and a pawn on the board can", () => {
  // The king in the corner has nowhere to go, and the gold guards the square in front of it.
  const s = shogiWith("7nk/7l1/8G/9/9/9/9/9/4K4 b PG");
  assert.ok(!shogi.canPlay(s, { drop: shogi.P, to: at(1, 8) }));
  allow(shogi, s, [{ drop: shogi.G, to: at(1, 8) }]);
  assert.deepEqual([s.winner, s.ended], [0, "mate"]);
  const moved = shogiWith("7nk/7l1/8P/8L/9/9/9/9/4K4 b -");
  assert.ok(shogi.canPlay(moved, { from: at(2, 8), to: at(1, 8), promote: false }));
});
test("shogi: the same position four times is a draw, and giving check for ever loses", () => {
  const s = shogi.newRound(0), round = [{ from: 76, to: 67 }, { from: 4, to: 13 }, { from: 67, to: 76 }, { from: 13, to: 4 }];
  for (let i = 0; i < 3; i++) { assert.equal(s.winner, null); allow(shogi, s, round); }
  assert.deepEqual([s.winner, s.ended], [-1, "repeat"]);
  const t = shogiWith("4k4/9/9/9/5R3/9/9/9/K8 b -"), checks = [{ from: at(4, 5), to: at(4, 4), promote: false }, { from: 4, to: 5 }, { from: at(4, 4), to: at(4, 5), promote: false }, { from: 5, to: 4 }];
  for (let i = 0; i < 20 && t.winner === null; i++) assert.ok(shogi.play(t, checks[i % 4]), String(i));
  assert.deepEqual([t.winner, t.ended], [1, "chase"]);
});
test("shogi: a king in the far rows wins with enough points, and not with fewer", () => {
  // Ten pieces there: two rooks, two bishops and six others, so 26 points, and then those in hand.
  const ready = (held) => shogiWith(`K+R+R+B+BGGSS/GG7/9/9/9/9/9/4k4/9 b ${held}`);
  assert.ok(!shogi.play(ready("P"), { declare: true }));
  const s = ready("2P");
  assert.ok(shogi.canDeclare(s));
  allow(shogi, s, [{ declare: true }]);
  assert.deepEqual([s.winner, s.ended], [0, "declare"]);
  assert.deepEqual(shogiComputer.choose(ready("2P"), "easy"), { declare: true });
});
// --- The computer players ---------------------------------------------------------------------------------
for (const [name, r, c] of [["xiangqi", xiangqi, xiangqiComputer], ["shogi", shogi, shogiComputer]]) {
  test(`${name}: the computer's own record of a position stays right, and undoes exactly`, () => {
    for (let game = 0; game < 4; game++) {
      const s = r.newRound(0), p = new c.Position(s), before = [], facts = (q) => [q.h1, q.h2, q.total, q.side, ...q.kings].join();
      while (s.winner === null && s.count < 150) {
        const all = r.movesFrom(s, -1), m = all[Math.floor(Math.random() * all.length)];
        before.push(facts(p));
        assert.ok(p.make(r.pack.length === 1 ? r.pack(m) : r.pack(m.from, m.to)));
        assert.ok(r.play(s, m));
        assert.equal(facts(p), facts(new c.Position(s)));
      }
      while (before.length) { p.undo(); assert.equal(facts(p), before.pop()); }
    }
  });
  test(`${name}: medium beats easy`, () => {
    let wins = 0;
    for (let i = 0; i < 4; i++) {
      const s = r.newRound(i % 2);
      while (s.winner === null) assert.ok(r.play(s, c.choose(s, s.turn ? "medium" : "easy")));
      wins += s.winner === 1;
    }
    assert.ok(wins >= 3, `${wins} of 4`);
  });
}
test("the hard computers find a forced win two moves deep", () => {
  const s = xiangqiWith([[K, 9, 3], [R, 3, 0], [R, 4, 8], [K + SIDE, 0, 4]]);
  for (let i = 0; i < 9 && s.winner === null; i++) allow(xiangqi, s, [s.turn ? xiangqi.movesFrom(s, -1)[0] : xiangqi.unpack(xiangqiComputer.think(s, { depth: 6, ms: 800 }).m)]);
  assert.equal(s.winner, 0);
  const t = shogiWith("7nk/7l1/8G/9/9/9/9/9/4K4 b PG");
  allow(shogi, t, [shogi.unpack(shogiComputer.think(t, { depth: 4, ms: 800 }).m)]);
  assert.equal(t.winner, 0);
});
