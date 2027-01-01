// What the shared board in ../chess.js needs to know about xiangqi, and its pictures for "How to play".
import { legend, movesGuide } from "../moves.js";
import { lines, piece } from "./art.js";
import * as rules from "./rules.js";
import { TEXT } from "./text.js";

const { A, C, E, H, K, P, R } = rules;
function guide(T, letters) {
  const card = (t, ways) => ({ icon: piece(t, 0, { letters }), name: T("name" + t), text: T("how" + t), ways: { style: "points", ...ways } });
  return movesGuide(T("pieces"), legend(T), [
    card(K, { style: "palace", rows: [".....", "..o..", ".o.o.", "..o..", "....."] }), card(A, { style: "palace", rows: [".....", ".o.o.", ".....", ".o.o.", "....."] }),
    card(E, { rows: ["o...o", ".....", ".....", ".....", "o...o"] }), card(H, { rows: [".o.o.", "o...o", ".....", "o...o", ".o.o."] }),
    card(R, { slides: [0, 2, 4, 6] }), card(C, { rows: [".....", ".....", "...#x", ".....", "....."], slides: [0, 4, 6] }),
    { ...card(P, { rows: [".....", "..o..", ".....", ".....", "....."] }), text: T("beforeRiver"), more: { ...card(P, { rows: [".....", "..o..", ".o.o.", ".....", "....."] }), text: T("afterRiver") } },
  ]);
}
export const game = { id: "xiangqi", TEXT, rules, piece, lines, king: K, guide };
