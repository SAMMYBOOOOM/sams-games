// The xiangqi pieces and board. Pieces show the traditional character, or a letter with the character
// below. scripts/make-textures.py draws the wood.
import { brush } from "../brush.js";

const RED = ["", "帥", "仕", "相", "傌", "俥", "炮", "兵"], BLACK = ["", "將", "士", "象", "馬", "車", "砲", "卒"], LETTERS = " GAEHRCS";
const FONT = `font-family="${brush("xiangqi")},'Kaiti TC','BiauKai','DFKai-SB','KaiTi','Noto Serif CJK TC',serif" text-anchor="middle"`;
// The pale copy underneath makes the characters look carved.
const cut = (words, ink) => `<g fill="#fff3d6" stroke="#fff3d6" opacity=".8" transform="translate(.9 1.2)">${words}</g><g fill="${ink}" stroke="${ink}">${words}</g>`;
function inside(type, side, letters) {
  const ink = side ? "#171a1c" : "#a8120c", character = (side ? BLACK : RED)[type];
  return `<image href="/boards/xiangqi/piece.webp" width="100" height="100"/>` + cut(`<circle cx="50" cy="48" r="34.5" fill="none" stroke-width="2"/>`
    + (letters ? `<text x="50" y="54" font-family="system-ui,sans-serif" font-weight="800" font-size="40" text-anchor="middle" stroke="none">${LETTERS[type]}</text><text x="50" y="75" font-size="21" ${FONT} stroke-width=".8">${character}</text>`
      : `<text x="50" y="66.5" font-size="51" ${FONT} stroke-width="2.2">${character}</text>`), ink);
}
export const piece = (type, side, { letters } = {}) => `<svg viewBox="0 0 100 100" class="piece" aria-hidden="true">${inside(type, side, letters)}</svg>`;

const corner = (x, y) => [[-1, -1], [1, -1], [-1, 1], [1, 1]].filter(([a]) => x + a > 0 && x + a < 90).map(([a, b]) => `M${x + a * 1.1} ${y + b * 3}V${y + b * 1.1}H${x + a * 3}`).join("");
const MARKS = [[15, 25], [75, 25], [15, 75], [75, 75], ...[5, 25, 45, 65, 85].flatMap((x) => [[x, 35], [x, 65]])].map(([x, y]) => corner(x, y)).join("");
const ROWS = Array.from({ length: 10 }, (_, r) => `M5 ${r * 10 + 5}H85`).join(""), COLUMNS = Array.from({ length: 9 }, (_, c) => (c % 8 ? `M${c * 10 + 5} 5V45M${c * 10 + 5} 55V95` : `M${c * 10 + 5} 5V95`)).join("");
export const lines = `<svg viewBox="0 0 90 100" aria-hidden="true"><g fill="none" stroke="var(--ink)" stroke-width=".35"><path d="${ROWS}${COLUMNS}M35 5L55 25M55 5L35 25M35 75L55 95M55 75L35 95"/><path d="${MARKS}"/></g>
<g fill="var(--ink)" opacity=".6" font-size="6" ${FONT}><text x="25" y="52.2" letter-spacing="3">楚河</text><text x="66" y="52.2" letter-spacing="3">漢界</text></g></svg>`;

// A small picture for the menus.
export const xiangqiPicture = () => `<svg viewBox="0 0 98 98" aria-hidden="true"><image href="/boards/xiangqi/board.webp" x="5" y="5" width="88" height="88" preserveAspectRatio="xMidYMid slice"/><path d="M5 27H93M5 49H93M5 71H93M27 5V93M49 5V93M71 5V93" stroke="#5d4020" stroke-width="1"/>
${[[1, 1, 27, 27], [5, 1, 71, 27], [4, 0, 49, 49], [6, 0, 27, 71], [1, 0, 71, 71]].map(([t, s, x, y]) => `<g transform="translate(${x - 13} ${y - 12.5}) scale(.26)">${inside(t, s, false)}</g>`).join("")}</svg>`;
