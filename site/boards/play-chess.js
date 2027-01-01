// The chess, xiangqi and shogi pages: the board from chess.js inside the page from shell.js.
import { boardFor, think, warm } from "./chess.js";
import { runGame } from "./shell.js";

export const runChess = (def) => runGame({
  ...boardFor(def), id: def.id, TEXT: def.TEXT, levels: ["easy", "medium", "hard"], kind: "chess", pause: 250,
  rules: { ...def.rules, choose: (s, level) => think(def.id, s, level) },
  warm: () => warm(def.id),
});
