// The shogi pieces and board. Pieces show one character, or a letter with marks for how they move:
// a dot for one step, and a bar for any distance.
import { K, N, SLIDES, STEPS, UP } from "./rules.js";

const CHARACTERS = { 1: "歩", 2: "香", 3: "桂", 4: "銀", 5: "角", 6: "飛", 7: "金", 8: "玉", 9: "と", 10: "杏", 11: "圭", 12: "全", 13: "馬", 14: "龍" }, LETTERS = " PLNSBRGK";
const FONT = `font-family="'Yu Mincho','Hiragino Mincho ProN','Noto Serif CJK JP','Noto Serif JP',serif" text-anchor="middle" font-weight="700"`;
const AT = [[50, 17], [73, 27], [80, 57], [81, 86], [50, 88], [19, 86], [20, 57], [27, 27]];
const marks = (type) => (type === N ? [[36, 20], [64, 20]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5"/>`).join("")
  : AT.map(([x, y], d) => (SLIDES[type] >> d & 1 ? `<rect x="${x - 3}" y="${y - 9}" width="6" height="18" rx="3" transform="rotate(${d * 45} ${x} ${y})"/>` : STEPS[type] >> d & 1 ? `<circle cx="${x}" cy="${y}" r="4.6"/>` : "")).join(""));
function inside(type, side, { down = false, letters = false } = {}) {
  const up = type > UP, ink = up ? "#b3211a" : "#22201c", character = type === K && !side ? "王" : CHARACTERS[type];
  const shape = `<path d="M50 4L81 17L92 97H8L19 17Z" fill="#7d5a30"/><path d="M50 3L80 16L90 93H10L20 16Z" fill="${side ? "#ecc98d" : "#f8e2b4"}" stroke="#8a6436" stroke-width="2" stroke-linejoin="round"/>`;
  const words = letters ? `<text x="50" y="${down ? 64 : 71}" ${down ? `transform="rotate(180 50 56)"` : ""} font-family="system-ui,sans-serif" font-weight="800" font-size="${up ? 34 : 42}" text-anchor="middle" fill="${ink}">${up ? "+" + LETTERS[type - UP] : LETTERS[type]}</text><g fill="${ink}" opacity=".75">${marks(type)}</g>`
    : `<text x="50" y="78" font-size="58" ${FONT} fill="${ink}">${character}</text>`;
  return `<g${down ? ` transform="rotate(180 50 50)"` : ""}>${shape}${words}</g>`;
}
export const piece = (type, side, options) => `<svg viewBox="0 0 100 100" class="piece" aria-hidden="true">${inside(type, side, options)}</svg>`;

const GRID = Array.from({ length: 10 }, (_, n) => `M0 ${n * 10}H90M${n * 10} 0V90`).join("");
export const lines = `<svg viewBox="0 0 90 90" preserveAspectRatio="none" aria-hidden="true"><path d="${GRID}" fill="none" stroke="var(--ink)" stroke-width=".4"/><g fill="var(--ink)">${[30, 60].flatMap((x) => [30, 60].map((y) => `<circle cx="${x}" cy="${y}" r=".9"/>`)).join("")}</g></svg>`;

// A small picture for the menus.
export const shogiPicture = () => `<svg viewBox="0 0 98 98" aria-hidden="true"><rect x="5" y="5" width="88" height="88" rx="6" fill="#d3ab6c"/><path d="M5 34.3H93M5 63.6H93M34.3 5V93M63.6 5V93" stroke="#5d4020" stroke-width="1"/>
${[[8, 1, 0, 0, true], [7, 1, 2, 0, true], [14, 0, 1, 1, false], [1, 0, 0, 2, false], [8, 0, 2, 2, false]].map(([t, s, c, r, down]) => `<g transform="translate(${6.5 + c * 29.3} ${6.5 + r * 29.3}) scale(.265)">${inside(t, s, { down })}</g>`).join("")}</svg>`;
