// The shogi pieces and board. Pieces show their characters, or a letter with marks for how they move:
// a dot for one step, and a bar for any distance. scripts/make-textures.py draws the stone and the metal.
import { brush } from "../brush.js";
import { K, N, SLIDES, STEPS, UP } from "./rules.js";

const CHARACTERS = { 1: "歩兵", 2: "香車", 3: "桂馬", 4: "銀将", 5: "角行", 6: "飛車", 7: "金将", 8: "玉将", 9: "と", 10: "成香", 11: "成桂", 12: "成銀", 13: "龍馬", 14: "龍王" }, LETTERS = " PLNSBRGK";
const FONT = `font-family="${brush("shogi")},'Yu Mincho','Hiragino Mincho ProN','Noto Serif CJK JP',serif" text-anchor="middle"`;
const AT = [[50, 19], [68, 28], [74, 55], [76, 82], [50, 84], [24, 82], [26, 55], [32, 28]];
const marks = (type) => (type === N ? [[39, 23], [61, 23]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4.5"/>`).join("")
  : AT.map(([x, y], d) => (SLIDES[type] >> d & 1 ? `<rect x="${x - 2.6}" y="${y - 7}" width="5.2" height="14" rx="2.6" transform="rotate(${d * 45} ${x} ${y})"/>` : STEPS[type] >> d & 1 ? `<circle cx="${x}" cy="${y}" r="4"/>` : "")).join(""));
// The pale copy underneath makes the characters look cut into the stone.
const cut = (words, ink) => `<g fill="#fff" opacity=".75" transform="translate(1 1.3)">${words}</g><g fill="${ink}">${words}</g>`;
function inside(type, side, { down = false, letters = false } = {}) {
  const up = type > UP, ink = up ? "#b0170f" : "#16140f", characters = type === K && !side ? "王将" : CHARACTERS[type];
  const words = letters ? `<text x="50" y="${down ? 61 : 67}" ${down ? `transform="rotate(180 50 54)"` : ""} font-family="system-ui,sans-serif" font-weight="800" font-size="${up ? 29 : 37}" text-anchor="middle">${up ? "+" + LETTERS[type - UP] : LETTERS[type]}</text>${marks(type)}`
    : characters.length > 1 ? `<g ${FONT} font-size="37"><text x="50" y="48">${characters[0]}</text><text x="50" y="82">${characters[1]}</text></g>` : `<text x="50" y="74" font-size="56" ${FONT}>${characters}</text>`;
  return `<image href="/boards/shogi/piece${down ? "-down" : ""}.webp" width="100" height="100"/><g${down ? ` transform="rotate(180 50 47.5)"` : ""}>${cut(words, ink)}</g>`;
}
export const piece = (type, side, options) => `<svg viewBox="0 0 100 100" class="piece" aria-hidden="true">${inside(type, side, options)}</svg>`;

const GRID = Array.from({ length: 10 }, (_, n) => `M0 ${n * 10}H90M${n * 10} 0V90`).join("");
export const lines = `<svg viewBox="-.4 -.4 90.8 90.8" preserveAspectRatio="none" aria-hidden="true"><path d="${GRID}" transform="translate(.35 .35)" fill="none" stroke="#fff" stroke-opacity=".28" stroke-width=".35"/><path d="${GRID}" fill="none" stroke="var(--ink)" stroke-width=".42"/><g fill="var(--ink)">${[30, 60].flatMap((x) => [30, 60].map((y) => `<circle cx="${x}" cy="${y}" r=".9"/>`)).join("")}</g></svg>`;
export const labels = { files: [..."987654321"], ranks: [..."一二三四五六七八九"] }; // as in Japanese books

// A small picture for the menus.
export const shogiPicture = () => `<svg viewBox="0 0 98 98" aria-hidden="true"><image href="/boards/shogi/board.webp" x="5" y="5" width="88" height="88" preserveAspectRatio="xMidYMid slice"/><path d="M5 34.3H93M5 63.6H93M34.3 5V93M63.6 5V93" stroke="#2c2c24" stroke-width="1"/>
${[[8, 1, 0, 0, true], [7, 1, 2, 0, true], [14, 0, 1, 1, false], [1, 0, 0, 2, false], [8, 0, 2, 2, false]].map(([t, s, c, r, down]) => `<g transform="translate(${5 + c * 29.3} ${5.5 + r * 29.3}) scale(.29)">${inside(t, s, { down })}</g>`).join("")}</svg>`;
