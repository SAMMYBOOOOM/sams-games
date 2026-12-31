// The two marks, and a small picture of a board for the menus.
const CROSS = "M26 26L74 74M74 26L26 74", RING = "M50 22A28 28 0 1 1 49.9 22";
export const mark = (player) => `<svg viewBox="0 0 100 100" class="mark ${player ? "ring" : "cross"}" aria-hidden="true"><path pathLength="1" d="${player ? RING : CROSS}"/></svg>`;
// squares: nine letters, x, o, - for empty. Capitals are drawn faded.
export function smallBoard(squares) {
  const one = (c, i) => {
    const at = `translate(${8 + (i % 3) * 28} ${8 + Math.floor(i / 3) * 28})`, player = c.toLowerCase();
    return `<g transform="${at}"><rect width="26" height="26" rx="5" fill="var(--raised)"/>` + (player === "-" ? "" :
      `<path transform="scale(.26)" d="${player === "x" ? CROSS : RING}" fill="none" stroke="${player === "x" ? "var(--cross)" : "var(--ring)"}" stroke-width="13" stroke-linecap="round"${c === player ? "" : ' opacity=".3"'}/>`) + "</g>";
  };
  return `<svg viewBox="0 0 98 98" aria-hidden="true">${[...squares].map(one).join("")}</svg>`;
}
// Draws the line through three squares of a three-by-three board, or takes it away.
export function strike(board, line) {
  board.querySelector(":scope > .strike")?.remove();
  if (!line) return;
  const at = (c) => `${17.6 + (c % 3) * 32.4} ${17.6 + Math.floor(c / 3) * 32.4}`;
  board.insertAdjacentHTML("beforeend", `<svg class="strike" viewBox="0 0 100 100" aria-hidden="true"><path pathLength="1" d="M${at(line[0])}L${at(line[2])}"/></svg>`);
}
