// The xiangqi pieces and board. Pieces show the traditional character, or a letter with the character below.
const RED = ["", "帥", "仕", "相", "傌", "俥", "炮", "兵"], BLACK = ["", "將", "士", "象", "馬", "車", "砲", "卒"], LETTERS = " GAEHRCS";
const FONT = `font-family="'Kaiti TC','BiauKai','DFKai-SB','KaiTi','Noto Serif CJK TC','Noto Serif TC',serif" text-anchor="middle"`;
function inside(type, side, letters) {
  const ink = side ? "#1f2328" : "#b3211a", character = (side ? BLACK : RED)[type];
  return `<circle cx="50" cy="52" r="46" fill="#7d5a30"/><circle cx="50" cy="49" r="45" fill="#f6e3ba" stroke="#8a6436" stroke-width="2"/><circle cx="50" cy="49" r="38" fill="none" stroke="${ink}" stroke-width="2.5"/>`
    + (letters ? `<text x="50" y="57" font-family="system-ui,sans-serif" font-weight="800" font-size="46" text-anchor="middle" fill="${ink}">${LETTERS[type]}</text><text x="50" y="80" font-size="23" ${FONT} fill="${ink}">${character}</text>`
      : `<text x="50" y="68" font-size="54" font-weight="700" ${FONT} fill="${ink}">${character}</text>`);
}
export const piece = (type, side, { letters } = {}) => `<svg viewBox="0 0 100 100" class="piece" aria-hidden="true">${inside(type, side, letters)}</svg>`;

const corner = (x, y) => [[-1, -1], [1, -1], [-1, 1], [1, 1]].filter(([a]) => x + a > 0 && x + a < 90).map(([a, b]) => `M${x + a * 1.1} ${y + b * 3}V${y + b * 1.1}H${x + a * 3}`).join("");
const MARKS = [[15, 25], [75, 25], [15, 75], [75, 75], ...[5, 25, 45, 65, 85].flatMap((x) => [[x, 35], [x, 65]])].map(([x, y]) => corner(x, y)).join("");
const ROWS = Array.from({ length: 10 }, (_, r) => `M5 ${r * 10 + 5}H85`).join(""), COLUMNS = Array.from({ length: 9 }, (_, c) => (c % 8 ? `M${c * 10 + 5} 5V45M${c * 10 + 5} 55V95` : `M${c * 10 + 5} 5V95`)).join("");
export const lines = `<svg viewBox="0 0 90 100" aria-hidden="true"><g fill="none" stroke="var(--ink)" stroke-width=".35"><path d="${ROWS}${COLUMNS}M35 5L55 25M55 5L35 25M35 75L55 95M55 75L35 95"/><path d="${MARKS}"/></g>
<g fill="var(--ink)" opacity=".6" font-size="6" ${FONT}><text x="25" y="52.2" letter-spacing="3">楚河</text><text x="66" y="52.2" letter-spacing="3">漢界</text></g></svg>`;

// A small picture for the menus.
export const xiangqiPicture = () => `<svg viewBox="0 0 98 98" aria-hidden="true"><rect x="5" y="5" width="88" height="88" rx="6" fill="#c99f62"/><path d="M5 27H93M5 49H93M5 71H93M27 5V93M49 5V93M71 5V93" stroke="#5d4020" stroke-width="1"/>
${[[1, 1, 27, 27], [5, 1, 71, 27], [4, 0, 49, 49], [6, 0, 27, 71], [1, 0, 71, 71]].map(([t, s, x, y]) => `<g transform="translate(${x - 12} ${y - 12}) scale(.24)">${inside(t, s, false)}</g>`).join("")}</svg>`;
