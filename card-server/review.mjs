// Reviews a finished game: looks at every position, then more carefully at the worst moves.
import { SURE, WIN } from "../site/boards/search.js";
import { GAMES } from "./puzzles.mjs";

const WORST = 3;       // mistakes shown for each player
const SMALL = 0.1;     // a smaller drop in the chance of winning isn't shown
const SCALE = { chess: 260, xiangqi: 300, shogi: 600 }; // how big a lead means a good chance of winning

// The chance of winning that a score suggests.
const chance = (game, score) => (score > SURE ? 1 : score < -SURE ? 0 : 1 / (1 + Math.exp(-score / SCALE[game])));

// quick and careful are milliseconds for each position. Returns:
//   chances   for each position from the start, how likely whoever moved first is to win, from 0 to 100
//   mistakes  { ply, played, better, reply, drop }: moves as numbers, and drop out of 100
export function review({ kind, starter, moves, winner, ended }, { quick = 400, careful = 2500, depth = 40 } = {}) {
  const { rules, think } = GAMES[kind], s = rules.newRound(starter), states = [], seen = [];
  for (const m of moves) {
    states.push(structuredClone(s));
    if (!rules.play(s, rules.unpack(m))) throw new Error("a saved move isn't allowed");
  }
  for (const state of states) seen.push(think(state, { depth, ms: quick }));
  // After the last move: what the result was, or how it stood if someone resigned, left or ran out of time.
  const last = s.winner === null ? think(s, { depth, ms: quick }) : { score: s.winner === -1 ? 0 : s.winner === s.turn ? WIN : -WIN };
  const scores = [...seen.map((t) => t.score), last.score];
  const chances = scores.map((score, i) => { const c = chance(kind, score), first = i % 2 === 0; return Math.round((first ? c : 1 - c) * 100); });

  const drops = states.map((_, i) => ({ ply: i, drop: chance(kind, scores[i]) - (1 - chance(kind, scores[i + 1])), player: states[i].turn }));
  const mistakes = [0, 1].flatMap((player) => drops.filter((d) => d.player === player && d.drop > SMALL / 2).sort((a, b) => b.drop - a.drop).slice(0, WORST * 2)
    .map(({ ply }) => {
      const state = states[ply], best = think(state, { depth, ms: careful }), played = moves[ply];
      if (best.m === played) return null;
      const after = structuredClone(state);
      rules.play(after, rules.unpack(played));
      const answer = after.winner === null ? think(after, { depth, ms: careful }) : null;
      const now = answer ? -answer.score : after.winner === -1 ? 0 : after.winner === player ? WIN : -WIN;
      return { ply, played, better: best.m, reply: answer?.m ?? null, drop: Math.round((chance(kind, best.score) - chance(kind, now)) * 100) };
    }).filter((d) => d && d.drop >= SMALL * 100).sort((a, b) => b.drop - a.drop).slice(0, WORST));
  return { chances, mistakes: mistakes.sort((a, b) => a.ply - b.ply) };
}
