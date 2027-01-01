// The shogi page. The rules are in rules.js, and the board and moving pieces in ../chess.js.
import { runChess } from "../chess.js";
import { lines, piece } from "./art.js";
import * as rules from "./rules.js";
import { TEXT } from "./text.js";

const { B, G, K, L, N, P, R, S } = rules;
runChess({ id: "shogi", TEXT, rules, piece, lines, king: K, hands: [P, L, N, S, G, B, R] });
