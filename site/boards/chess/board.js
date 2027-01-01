// What the shared board in ../chess.js needs to know about chess, and its pictures for "How to play".
import { beforeAfter, legend, movesGuide, put, waysPicture } from "../moves.js";
import { lines, piece } from "./art.js";
import * as rules from "./rules.js";
import { TEXT } from "./text.js";

const { B, K, N, P, Q, R } = rules;
// In castling the rook moves too: from its corner to the king's other side.
function also({ from, to }, board) {
  if (board[to] % rules.SIDE !== K || Math.abs(from - to) !== 2) return null;
  return to > from ? { from: to + 1, to: to - 1 } : { from: to - 2, to: to + 1 };
}
function guide(T) {
  const white = (t) => piece(t, 0), black = (t) => piece(t, 1);
  const card = (t, ways) => ({ icon: white(t), name: T("name" + t), text: T("how" + t), ways: { style: "chess", ...ways } });
  return movesGuide(T("pieces"), legend(T), [
    card(P, { rows: ["..o..", ".xox.", ".....", ".....", "....."] }), card(N, { rows: [".o.o.", "o...o", ".....", "o...o", ".o.o."] }),
    card(B, { slides: [1, 3, 5, 7] }), card(R, { slides: [0, 2, 4, 6] }), card(Q, { slides: [0, 1, 2, 3, 4, 5, 6, 7] }), card(K, { rows: [".....", ".ooo.", ".o.o.", ".ooo.", "....."] }),
    { picture: `<svg viewBox="0 0 100 100" class="ways" aria-hidden="true"><rect width="100" height="100" class="light"/>${put(white(P), 30, 52, 40)}<path class="far" d="M50 52V42M44 47L50 41L56 47"/>${[Q, R, B, N].map((t, i) => put(white(t), i * 25, 8, 25)).join("")}</svg>`, name: T("promotion"), text: T("promotionHow") },
    { picture: beforeAfter([["K..R", ".RK."], ["R...K", "..KR."]], { K: white(K), R: white(R) }), name: T("castling"), text: T("castlingHow") },
    { picture: waysPicture({ icon: white(P), style: "chess", rows: [".....", "...x.", ".....", ".....", "....."], extra: `<path class="far" d="M70 8V37M64 31L70 37L76 31"/>${put(black(P), 60, 40)}` }), name: T("passing"), text: T("passingHow") },
  ]);
}
export const game = { id: "chess", TEXT, rules, piece, lines, king: K, plain: true, become: (type, m) => [m.promote, "name" + m.promote], also, guide };
