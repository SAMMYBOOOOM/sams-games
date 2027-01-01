// The ships, seen from above, the marks on the sea, and small pictures for the menus. Our own drawings.
import { SHIPS } from "./rules.js";

const turret = (x) => `<circle cx="${x}" cy="5" r="1.7" fill="#5d6977"/><path d="M${x} 5h3.600" stroke="#3d4753" stroke-width="1" stroke-linecap="round"/>`;
const DECKS = [
  `<path d="M6 5H44" stroke="#e8edf2" stroke-width=".7" stroke-dasharray="3 2"/><rect x="26" y="6.300" width="8" height="1.900" rx=".5" fill="#3d4753"/><path d="M8 3.200L18 2.800M8 6.800L18 7.200" stroke="#e8edf2" stroke-width=".4"/>`,
  turret(9) + turret(14.5) + `<rect x="19" y="3" width="7" height="4" rx="1" fill="#3d4753"/>` + turret(30.5),
  turret(8) + `<rect x="13" y="3.300" width="5" height="3.400" rx=".8" fill="#3d4753"/>` + turret(21.5),
  `<ellipse cx="15" cy="5" rx="3.600" ry="1.500" fill="#2f3842"/><circle cx="15" cy="5" r=".7" fill="#9fb0bf"/><path d="M4 2.700V7.300" stroke="#2f3842" stroke-width="1.200"/>`,
  `<rect x="6" y="3.200" width="5.500" height="3.600" rx="1" fill="#e8edf2"/><path d="M10 3.600V6.400" stroke="#3d4753" stroke-width="1"/>`,
];
function hull(i) {
  const end = SHIPS[i] * 10;
  return (i === 3 ? `<path d="M2 5Q3 2.600 8 2.400H${end - 8}Q${end - 2} 2.600 ${end - 1.2} 5Q${end - 2} 7.400 ${end - 8} 7.600H8Q3 7.400 2 5Z" fill="#5a6672" stroke="#1d2731" stroke-width=".5"/>`
    : `<path d="M1.500 2.300Q1.500 1.300 3 1.300H${end - 9}Q${end - 3.5} 2 ${end - 1} 5Q${end - 3.5} 8 ${end - 9} 8.700H3Q1.500 8.700 1.500 7.700Z" fill="${i === 4 ? "#b06f3c" : "#9aa8b5"}" stroke="#1d2731" stroke-width=".5"/>`) + DECKS[i];
}
export const ship = (i, down = false) => { const len = SHIPS[i] * 10; return `<svg viewBox="0 0 ${down ? `10 ${len}` : `${len} 10`}" aria-hidden="true"><g${down ? ` transform="translate(10 0) rotate(90)"` : ""}>${hull(i)}</g></svg>`; };

const svg = (inside) => `<svg viewBox="0 0 10 10" aria-hidden="true">${inside}</svg>`;
export const MARKS = {
  miss: svg(`<circle cx="5" cy="5" r="1.700" fill="#eaf6ff"/><circle cx="5" cy="5" r="3.100" fill="none" stroke="#eaf6ff" stroke-opacity=".5" stroke-width=".7"/>`),
  hit: svg(`<path d="M5 .6L6.300 3L9 2.300L7.800 4.800L9.600 6.700L7 7L6.600 9.500L4.800 7.700L2.400 9L2.700 6.400L.5 5.200L2.900 4.100L2 1.600L4.400 2.700Z" fill="#ff5a3c" stroke="#7c1408" stroke-width=".4"/><circle cx="5" cy="5" r="1.500" fill="#ffd166"/>`),
  aim: svg(`<circle cx="5" cy="5" r="3.200" fill="none" stroke="#ffd166" stroke-width="1"/><path d="M5 .5V3.200M5 6.800V9.500M.5 5H3.200M6.800 5H9.500" stroke="#ffd166" stroke-width="1"/>`),
};
export const unsure = (n) => svg(`<circle cx="5" cy="5" r="4" fill="#ffd166"/><text x="5" y="7" font-size="5.500" font-weight="800" text-anchor="middle" font-family="system-ui,sans-serif" fill="#2b2005">${n}</text>`);
const line = (d, more = "") => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" ${more}/>`, icon = (inside) => `<svg viewBox="0 0 24 24" aria-hidden="true">${inside}</svg>`;
export const ICONS = {
  shield: icon(line("M12 3L19.500 6V11.500Q19 18 12 21Q5 18 4.500 11.500V6Z")), double: icon(line("M8 5.500a4 4 0 1 0 .01 0M16 10.500a4 4 0 1 0 .01 0")),
  cross: icon(line("M12 3V21M3 12H21")), sonar: icon(line("M12 12L18 6M12 4a8 8 0 1 0 8 8M12 8a4 4 0 1 0 4 4")), repair: icon(line("M14.500 6.500a4.500 4.500 0 0 1 5.500-3l-3 3 1 2 2 1 2.500-3a4.500 4.500 0 0 1-6.500 5.500L8 20a2 2 0 0 1-4-4L12.500 9Z", `transform="translate(-1 1) scale(.95)"`)),
};
export const badge = (p) => `<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="9" fill="var(--${p ? "ring" : "cross"})"/><g fill="none" stroke="#fff" stroke-width="1.700" stroke-linecap="round"><circle cx="10" cy="5.300" r="1.500"/><path d="M10 7V15.500M5 10.500Q5.500 15 10 15.500Q14.500 15 15 10.500M7.500 8.800H12.500"/></g></svg>`;

const at = (i, x, y, down = false, size = 1) => `<g transform="translate(${x} ${y}) scale(${size})${down ? " translate(10 0) rotate(90)" : ""}">${hull(i)}</g>`, mark = (kind, x, y, size = 1) => `<g transform="translate(${x} ${y}) scale(${size})">${MARKS[kind].replace(/^<svg[^>]*>|<\/svg>$/g, "")}</g>`;
const grid = Array.from({ length: 6 }, (_, i) => `<path d="M${14 + i * 14} 0V98M0 ${14 + i * 14}H98" stroke="#5aa2d6" stroke-opacity=".35" stroke-width=".8"/>`).join("");
const scene = (inside) => `<svg viewBox="0 0 98 98" aria-hidden="true"><rect width="98" height="98" rx="8" fill="#14507f"/>${grid}${inside}</svg>`;
export const seaPicture = () => scene(at(1, 14, 28, false, 1.4) + at(4, 70, 56, true, 1.4) + mark("hit", 28, 28, 1.4) + mark("miss", 42, 56, 1.4) + mark("miss", 14, 70, 1.4) + mark("aim", 56, 14, 1.4));
export const salvoPicture = () => scene(at(2, 28, 42, false, 1.4) + [[28, 42], [56, 42]].map(([x, y]) => mark("hit", x, y, 1.4)).join("") + [[14, 14], [70, 28], [42, 70]].map(([x, y]) => mark("aim", x, y, 1.4)).join(""));
export const powersPicture = () => scene(at(3, 28, 56, false, 1.4) + `<g fill="none" stroke="#7fe3b1" stroke-width="2"><circle cx="49" cy="63" r="14"/><circle cx="49" cy="63" r="25" opacity=".6"/><circle cx="49" cy="63" r="36" opacity=".3"/></g>` + mark("hit", 14, 14, 1.4) + mark("aim", 70, 14, 1.4));
