// Makes checkmate puzzles. The computer plays itself, and the last moves of each game are searched for
// a position with a forced mate and only one right way to start it.
import * as chess from "../site/boards/chess/computer.js";
import * as chessRules from "../site/boards/chess/rules.js";
import * as shogi from "../site/boards/shogi/computer.js";
import * as shogiRules from "../site/boards/shogi/rules.js";
import * as xiangqi from "../site/boards/xiangqi/computer.js";
import * as xiangqiRules from "../site/boards/xiangqi/rules.js";
import { Solver, gaveUp } from "./mate.mjs";

export const GAMES = { chess: { ...chess, rules: chessRules }, xiangqi: { ...xiangqi, rules: xiangqiRules }, shogi: { ...shogi, rules: shogiRules, checks: true } };
export const PER_DAY = { 1: 1, 2: 2, 3: 2, 4: 1 }; // for each game: how many that are mate in 1, 2, 3 and 4
const LEAD = { chess: 400, xiangqi: 500, shogi: 900 }; // a clear lead, in each game's points
const LONGEST_GAME = 240, POOL = 12; // the best of each length to remember while searching

function selfPlay({ rules, think }, random) {
  const s = rules.newRound(0), before = [];
  while (s.winner === null && s.count < LONGEST_GAME) {
    before.push(structuredClone({ ...s, seen: [] }));
    const wild = s.count < 6; // so that every game is different
    rules.play(s, rules.unpack(think(s, { depth: wild ? 2 : 3, ms: 1500, noise: wild ? 90 : 30 }, random).m));
  }
  return s.ended === "mate" ? { before, winner: s.winner } : null;
}
// What a position is as a puzzle, or null if it isn't one.
export function examine(game, s, { work, longest = 4 } = {}) {
  const { Position, checks, rules } = GAMES[game];
  try {
    const solver = new Solver(new Position(s), { checks, work }), { p } = solver, moves = solver.shortest(longest);
    if (!moves) return null;
    const first = solver.answers(moves);
    if (first.length !== 1) return null;
    // How good a puzzle it is. Best is giving something up, or a quiet move, when not already winning.
    const lead = p.score() / LEAD[game], takes = p.gain(first[0]), { to, drop } = rules.unpack(first[0]), tree = solver.tree(moves), then = tree[first[0]];
    let worth = -Math.max(-1, Math.min(4, lead)) - (takes > 2500 ? 2 : takes ? 0.5 : 0);
    if (then && rules.unpack(then[0]).to === to) worth += drop ? 1 : 2; // the piece is taken, and it still works
    p.make(first[0]);
    if (!p.check()) worth += 2;
    return { moves, tree, worth };
  } catch (e) { if (gaveUp(e)) return null; throw e; }
}
const keep = ({ board, hands, castle, passing, first, turn, check }) => ({ board, hands, castle, passing, first, turn, check });
export const fingerprintOf = (p) => JSON.stringify([p.game, p.state.board, p.state.hands, p.state.turn]);

// The best puzzles found for one game by "until". known holds fingerprints of old ones. enough stops
// it early, once there are that many to choose from for each one wanted.
export function makePuzzles(game, { until, known = new Set(), wanted = PER_DAY, enough = Infinity, random = Math.random, now = Date.now }) {
  const lengths = Object.keys(wanted).map(Number), longest = Math.max(...lengths), pool = Object.fromEntries(lengths.map((n) => [n, []]));
  let looked = 0;
  while (now() < until && lengths.some((n) => pool[n].length < wanted[n] * enough)) {
    const played = selfPlay(GAMES[game], random);
    if (!played) continue;
    const taken = new Set(); // one of each length from any game
    for (let back = 1; back < longest * 2 + 2 && back <= played.before.length && now() < until; back += 2) {
      const state = played.before.at(-back), solved = examine(game, state, { longest });
      looked++;
      if (!solved || !pool[solved.moves] || taken.has(solved.moves)) continue;
      const puzzle = { game, moves: solved.moves, state: keep(state), tree: solved.tree }, mark = fingerprintOf(puzzle);
      if (known.has(mark)) continue;
      known.add(mark);
      taken.add(solved.moves);
      pool[solved.moves].push({ puzzle, worth: solved.worth });
      pool[solved.moves].sort((a, b) => b.worth - a.worth).splice(Number.isFinite(enough) ? Infinity : POOL);
    }
  }
  return Object.assign(lengths.flatMap((n) => pool[n].slice(0, wanted[n]).map((x) => x.puzzle)), { looked });
}
