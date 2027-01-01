// What the daily puzzle and game review pages share.
import { boardFor } from "./chess.js";
import { game as chess } from "./chess/board.js";
import { game as shogi } from "./shogi/board.js";
import { game as xiangqi } from "./xiangqi/board.js";

export const GAMES = { chess, xiangqi, shogi };
// The words of a page, then those of the game on its board.
export const wording = (own, game) => (key, ...args) => ((own[I18N.lang][key] ?? GAMES[game]?.TEXT[I18N.lang][key]) ?? key).replace(/\{(\d)\}/g, (_, i) => args[i]);
// A board on its own. ui is what shell.js gives a game: T, game(), mine(), seat(), act(move), hint(text), and marks().
export function study(game, ui) {
  const board = boardFor(GAMES[game]), elements = board.build(ui);
  return { elements, update: (still = false) => board.update(ui, still), small: () => board.small(ui) };
}
export async function ask(path) {
  try {
    const answer = await fetch("/boards/api/" + path);
    return { status: answer.status, ...(answer.headers.get("content-type")?.includes("json") ? await answer.json() : {}) };
  } catch { return { status: 0 }; }
}
