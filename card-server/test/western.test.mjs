// Chess and banqi: the rules, and the computer players.
import assert from "node:assert/strict";
import { test } from "node:test";
import * as banqiComputer from "../../site/boards/banqi/computer.js";
import * as banqi from "../../site/boards/banqi/rules.js";
import * as chessComputer from "../../site/boards/chess/computer.js";
import * as chess from "../../site/boards/chess/rules.js";

// A position in the usual notation (FEN).
function fen(text) {
  const [rows, turn, castle, passing] = text.split(" "), s = chess.newRound(0);
  s.board = [...rows.replaceAll("/", "")].flatMap((c) => (c > "0" && c < "9" ? Array(+c).fill(0) : [" pnbrqk".indexOf(c.toLowerCase()) + (c === c.toLowerCase() ? chess.SIDE : 0)]));
  return Object.assign(s, { turn: turn === "w" ? 0 : 1, castle: [..."KQkq"].reduce((n, c, i) => n | (castle.includes(c) ? 1 << i : 0), 0), passing: passing === "-" ? -1 : sq(passing), seen: [] });
}
const sq = (name) => (8 - name[1]) * 8 + name.charCodeAt(0) - 97;
const go = (s, ...moves) => { for (const m of moves) assert.ok(chess.play(s, { from: sq(m), to: sq(m.slice(2)), ...(m[4] && { promote: " pnbrq".indexOf(m[4]) }) }), m); return s; };
const can = (s, m) => chess.canPlay(s, { from: sq(m), to: sq(m.slice(2)), ...(m[4] && { promote: " pnbrq".indexOf(m[4]) }) });

// Published counts for five positions chosen to catch mistakes in castling, en passant and promotion.
test("chess: the right number of ways to play the next three moves, from five tricky positions", () => {
  const ways = (p, more) => { const list = []; p.moves(list, false); let n = 0; for (const m of list) { if (!p.make(m)) continue; n += more === 1 ? 1 : ways(p, more - 1); p.undo(); } return n; };
  for (const [at, want] of [["rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq -", [20, 400, 8902]], ["r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq -", [48, 2039, 97862]], ["8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - -", [14, 191, 2812, 43238]],
    ["r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq -", [6, 264, 9467]], ["rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ -", [44, 1486, 62379]]]) {
    const p = new chessComputer.Position(fen(at)), before = [p.h1, p.h2, p.total].join();
    assert.deepEqual(want.map((_, i) => ways(p, i + 1)), want, at);
    assert.equal([p.h1, p.h2, p.total].join(), before);
  }
});
test("chess: castling, and when it isn't allowed", () => {
  const s = fen("r3k2r/8/8/8/8/8/8/R3K2R w KQkq -");
  assert.ok(can(s, "e1g1") && can(s, "e1c1"));
  go(s, "e1g1");
  assert.deepEqual([s.board[sq("g1")], s.board[sq("f1")], s.board[sq("h1")]], [chess.K, chess.R, 0]);
  assert.ok(!can(s, "e8g8") && can(s, "e8c8")); // the rook now looks down the f column
  const moved = go(fen("r3k2r/8/8/8/8/8/8/R3K2R w KQkq -"), "h1h2", "a8a7", "h2h1", "a7a8");
  assert.ok(!can(moved, "e1g1") && can(moved, "e1c1"));
});
test("chess: en passant only straight away", () => {
  const s = go(chess.newRound(0), "e2e4", "a7a6", "e4e5", "d7d5");
  assert.ok(can(s, "e5d6"));
  const late = go(structuredClone(s), "a2a3", "a6a5");
  assert.ok(!can(late, "e5d6"));
  go(s, "e5d6");
  assert.equal(s.board[sq("d5")], 0);
});
test("chess: a pawn must say what it becomes", () => {
  const s = fen("8/P6k/8/8/8/8/8/K7 w - -");
  assert.ok(!can(s, "a7a8") && can(s, "a7a8n"));
  assert.ok(!chess.canPlay(s, { from: sq("a7"), to: sq("a8"), promote: 6 }) && !chess.canPlay(s, { from: sq("a1"), to: sq("a2"), promote: 5 }));
  go(s, "a7a8q");
  assert.equal(s.board[0], chess.Q);
});
test("chess: how games end", () => {
  const mate = go(chess.newRound(1), "f2f3", "e7e5", "g2g4", "d8h4");
  assert.deepEqual([mate.winner, mate.ended], [0, "mate"]);
  const stale = go(fen("7k/5Q2/8/8/8/8/8/K7 w - -"), "f7f5", "h8g8");
  assert.equal(stale.winner, null);
  const stuck = go(fen("7k/8/5Q2/8/8/8/8/K7 w - -"), "f6f7");
  assert.deepEqual([stuck.winner, stuck.ended], [-1, "stalemate"]);
  const few = go(fen("7k/8/8/8/8/8/1p6/K1B5 w - -"), "a1b2");
  assert.equal(few.ended, "few");
  assert.equal(go(fen("7k/8/8/8/8/8/1p6/K1R5 w - -"), "a1b2").winner, null);
  const again = chess.newRound(0);
  for (let i = 0; i < 2; i++) go(again, "g1f3", "g8f6", "f3g1", "f6g8");
  assert.deepEqual([again.winner, again.ended], [-1, "repeat"]);
  const quiet = fen("7k/8/8/8/8/8/8/K6R w - -");
  quiet.quiet = 99;
  assert.equal(go(quiet, "h1g1").ended, "quiet");
});
test("chess: bad moves are refused", () => {
  const s = chess.newRound(0), before = JSON.stringify(s);
  for (const m of [{}, { from: 52 }, { from: 52, to: 28 }, { from: "52", to: 44 }, { from: 52, to: 44, promote: 5 }, { from: 52, to: 44, promote: "x" }, { from: 12, to: 20 }, { from: -1, to: 3 }, { from: 52, to: 99 }, { declare: true }]) assert.ok(!chess.play(s, m), JSON.stringify(m));
  assert.equal(JSON.stringify(s), before);
});
test("chess: medium beats easy, and the computer can finish off a bare king", () => {
  let wins = 0;
  for (let i = 0; i < 4; i++) {
    const s = chess.newRound(i % 2);
    while (s.winner === null) assert.ok(chess.play(s, chessComputer.choose(s, s.turn ? "medium" : "easy")));
    wins += s.winner === 1;
  }
  assert.ok(wins >= 3, `${wins} of 4`);
  const s = fen("8/8/8/4k3/8/8/8/Q3K3 w - -");
  while (s.winner === null) assert.ok(chess.play(s, s.turn ? chess.movesFrom(s, -1)[0] : chess.unpack(chessComputer.think(s, { depth: 8, ms: 120 }).m)));
  assert.equal(s.ended, "mate");
});

// --- Banqi ------------------------------------------------------------------------------------------------
const { A, C, E, H, HIDDEN, K, P, R, SIDE } = banqi;
function laid(pieces, turn = 0) { // all face up, with the rest already taken
  const s = banqi.newRound(0), left = [...banqi.SET];
  s.board.fill(0);
  for (const [p, i] of pieces) { s.board[i] = p; left.splice(left.indexOf(p), 1); }
  return Object.assign(s, { red: 0, turn, taken: left, secret: Array(32).fill(0) });
}
test("banqi: every piece is there, shuffled, and the first one turned over decides the colours", () => {
  const s = banqi.newRound(1);
  assert.deepEqual([...s.secret].sort((a, b) => a - b), [...banqi.SET].sort((a, b) => a - b));
  assert.notDeepEqual(s.secret, banqi.newRound(1).secret);
  const p = s.secret[5];
  assert.ok(!banqi.play(s, { from: 0, to: 1 }) && banqi.play(s, { flip: 5 }));
  assert.equal(s.board[5], p);
  assert.equal(s.red, banqi.sideOf(p) ? 0 : 1); // player 1 turned it over
  assert.ok(!banqi.play(s, { flip: 5 }) && !banqi.play(s, { flip: 32 }) && !banqi.play(s, { flip: "3" }));
});
test("banqi: who can take whom", () => {
  const takes = (a, b) => banqi.canPlay(laid([[a, 9], [b + SIDE, 10], [P, 31], [P + SIDE, 29]]), { from: 9, to: 10 });
  for (const [a, can] of [[K, [K, A, E, R, H, C]], [A, [A, E, R, H, C, P]], [E, [E, R, H, C, P]], [R, [R, H, C, P]], [H, [H, C, P]], [C, []], [P, [P, K]]])
    for (const b of [K, A, E, R, H, C, P]) assert.equal(takes(a, b), can.includes(b), `${a} takes ${b}`);
});
test("banqi: a cannon takes by jumping exactly one piece, face up or down, but nothing face down", () => {
  const s = laid([[C, 0], [P, 2], [K + SIDE, 4], [P + SIDE, 24]]);
  assert.deepEqual(banqi.movesFrom(s, 0).map((m) => m.to).sort((a, b) => a - b), [1, 4, 8]);
  s.board[2] = HIDDEN;
  assert.ok(banqi.canPlay(s, { from: 0, to: 4 }));
  s.board[4] = HIDDEN;
  assert.ok(!banqi.canPlay(s, { from: 0, to: 4 }));
  s.board[4] = K + SIDE;
  s.board[3] = P;
  assert.ok(!banqi.canPlay(s, { from: 0, to: 4 }));
});
test("banqi: taking everything wins, and so does leaving no move", () => {
  const s = laid([[K, 0], [A + SIDE, 1]]);
  assert.ok(banqi.play(s, { from: 0, to: 1 }));
  assert.deepEqual([s.winner, s.ended], [0, "all"]);
  const t = laid([[P + SIDE, 0], [A, 1], [A, 16]]);
  assert.ok(banqi.play(t, { from: 16, to: 8 }));
  assert.deepEqual([t.winner, t.ended], [0, "stuck"]);
});
test("banqi: going round in circles, or 50 quiet moves, is a draw", () => {
  const s = laid([[R, 0], [R + SIDE, 31]]), round = [[0, 1], [31, 30], [1, 0], [30, 31]];
  for (let i = 0; s.winner === null; i++) assert.ok(banqi.play(s, { from: round[i % 4][0], to: round[i % 4][1] }));
  assert.equal(s.ended, "repeat");
  const t = laid([[R, 0], [R + SIDE, 31]]);
  t.quiet = 49;
  banqi.play(t, { from: 0, to: 1 });
  assert.equal(t.ended, "quiet");
});
test("banqi: the computer plays without being told what is face down, and medium does better than easy", () => {
  let wins = 0, losses = 0;
  for (let i = 0; i < 16; i++) {
    const s = banqi.newRound(i % 2);
    while (s.winner === null) assert.ok(banqi.play(s, banqiComputer.choose({ ...s, secret: null }, s.turn ? "medium" : "easy")));
    wins += s.winner === 1;
    losses += s.winner === 0;
  }
  assert.ok(wins >= losses, `${wins} wins, ${losses} losses`);
});
