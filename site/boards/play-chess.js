// The chess, xiangqi and shogi pages: the board from chess.js inside the page from shell.js.
import { boardFor, think, warm } from "./chess.js";
import { runGame } from "./shell.js";

export const runChess = (def) => runGame({
  ...boardFor(def), id: def.id, TEXT: def.TEXT, levels: ["easy", "medium", "hard"], kind: "chess", pause: 250,
  rules: { ...def.rules, choose: (s, level, ms) => think(def.id, s, level, ms) },
  sound: def.id === "xiangqi" ? "stone" : "wood",
  clocks: true, hint: (s) => think(def.id, s, "hard", 1200),
  warm: () => warm(def.id),
});
