// The xiangqi page. The rules are in rules.js, and the board and moving pieces in ../chess.js.
import { runChess } from "../chess.js";
import { lines, piece } from "./art.js";
import * as rules from "./rules.js";
import { TEXT } from "./text.js";

runChess({ id: "xiangqi", TEXT, rules, piece, lines, king: rules.K });
