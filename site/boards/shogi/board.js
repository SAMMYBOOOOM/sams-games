// What the shared board in ../chess.js needs to know about shogi, and its pictures for "How to play".
import { legend, movesGuide } from "../moves.js";
import { labels, lines, piece } from "./art.js";
import * as rules from "./rules.js";
import { TEXT } from "./text.js";

const { B, G, K, L, N, P, R, S, SLIDES, STEPS, UP } = rules;
const AROUND = [[2, 1], [3, 1], [3, 2], [3, 3], [2, 3], [1, 3], [1, 2], [1, 1]], has = (mask, d) => mask >> d & 1;
// Worked out from the rules, so the pictures can't disagree with the game.
function waysOf(type) {
  const rows = Array.from({ length: 5 }, () => Array(5).fill("."));
  AROUND.forEach(([x, y], d) => { if (has(STEPS[type], d)) rows[y][x] = "o"; });
  if (type === N) rows[0][1] = rows[0][3] = "o";
  return { style: "shogi", rows: rows.map((r) => r.join("")), slides: AROUND.map((_, d) => d).filter((d) => has(SLIDES[type] ?? 0, d)) };
}
function guide(T, letters) {
  const card = (type) => ({ icon: piece(type, 1, { letters }), name: T("name" + type), text: T("how" + type), ways: waysOf(type) });
  return movesGuide(T("pieces"), legend(T, false), [K, R, B, G, S, N, L, P].map((type) => ({ ...card(type), more: type !== K && type !== G && card(type + UP) })));
}
export const game = { id: "shogi", TEXT, rules, piece, lines, labels, king: K, hands: [P, L, N, S, G, B, R], guide };
