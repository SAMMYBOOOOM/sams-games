// What the shared board in ../chess.js needs to know about shogi.
import { lines, piece } from "./art.js";
import * as rules from "./rules.js";
import { TEXT } from "./text.js";

const { B, G, K, L, N, P, R, S } = rules;
export const game = { id: "shogi", TEXT, rules, piece, lines, king: K, hands: [P, L, N, S, G, B, R] };
