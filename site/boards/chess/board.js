// What the shared board in ../chess.js needs to know about chess.
import { lines, piece } from "./art.js";
import * as rules from "./rules.js";
import { TEXT } from "./text.js";

export const game = { id: "chess", TEXT, rules, piece, lines, king: rules.K, plain: true, become: (type, m) => [m.promote, "name" + m.promote] };
