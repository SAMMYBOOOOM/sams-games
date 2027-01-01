// What the shared board in ../chess.js needs to know about xiangqi.
import { lines, piece } from "./art.js";
import * as rules from "./rules.js";
import { TEXT } from "./text.js";

export const game = { id: "xiangqi", TEXT, rules, piece, lines, king: rules.K };
