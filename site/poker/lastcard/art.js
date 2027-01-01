// The Last Card cards. Our own drawings. Each colour also has its own shape, so it can be told without seeing colour.
import { ALL, FOUR, REVERSE, SHUFFLE, SKIP, SKIP_ALL, SWAP, WILD, colourOf, drawsOf, faceOf, isWild } from "./rules.js";

export const PAINT = ["#d3262e", "#f2b705", "#218c46", "#1f62c9"]; // red, yellow, green, blue
const DARK = "#20232b", INK = ["#fff", "#2a2000", "#fff", "#fff"];
const SHAPES = ["M0 -5L5 0L0 5L-5 0Z", "M0 -5.200L5.400 4.300H-5.400Z", "M-4.500 -4.500H4.500V4.500H-4.500Z", "M0 -5A5 5 0 1 1 0 5A5 5 0 1 1 0 -5Z"]; // diamond, triangle, square, circle
export const shape = (colour, x, y, size = 1, fill = INK[colour]) => `<path transform="translate(${x} ${y}) scale(${size})" d="${SHAPES[colour]}" fill="${fill}"/>`;
const text = (t, x, y, size, ink, more = "") => `<text x="${x}" y="${y}" font-size="${size}" text-anchor="middle" font-weight="800" font-family="system-ui,'Segoe UI',sans-serif" fill="${ink}" ${more}>${t}</text>`;
const line = (d, ink, width = 3.4) => `<path d="${d}" fill="none" stroke="${ink}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
const card = (x, y, turn, fill, ink) => `<rect transform="translate(${x} ${y}) rotate(${turn})" x="-6" y="-8.500" width="12" height="17" rx="2" fill="${fill}" stroke="${ink}" stroke-width="1.600"/>`;
// The signs, each around the middle of a box about 28 wide
const SIGNS = {
  [SKIP]: (k) => line("M0 -11A11 11 0 1 1 0 11A11 11 0 1 1 0 -11M-7.600 7.600L7.600 -7.600", k, 4),
  [REVERSE]: (k) => line("M-10 3V-2A6 6 0 0 1 -4 -8H8M3.500 -12.500L8.500 -8L3.500 -3.500M10 -3V2A6 6 0 0 1 4 8H-8M-3.500 12.500L-8.500 8L-3.500 3.500", k),
  [SKIP_ALL]: (k) => `<g transform="translate(-5 -4) scale(.72)">${SIGNS[SKIP](k)}</g><g transform="translate(6 6) scale(.72)">${SIGNS[SKIP](k)}</g>`,
  [ALL]: (k, fill) => card(-7, 1, -22, fill, k) + card(0, -1, 0, fill, k) + card(7, 1, 22, fill, k) + line("M0 -6V3M-3.500 0L0 3.500L3.500 0", k, 2),
  [SHUFFLE]: (k) => line("M-12 -6H-7L6 7H11M-12 7H-7L-3.500 3.500M2.500 -2.500L6 -6H11M8 -10L12 -6L8 -2M8 3L12 7L8 11", k, 3),
  [SWAP]: (k, fill) => card(-5, -3, -8, fill, k) + card(6, 4, 8, fill, k) + line("M4 -11Q11 -11 11 -5M-3 13Q-11 13 -11 7", k, 2.2),
};
const frame = (fill, inside) => `<svg viewBox="0 0 60 84" class="face" aria-hidden="true"><rect x=".7" y=".7" width="58.600" height="82.600" rx="7" fill="#fdfcf7" stroke="#b9b4a5" stroke-width="1.400"/><rect x="4" y="4" width="52" height="76" rx="4.500" fill="${fill}"/>${inside}</svg>`;
const wheel = (x, y, r) => [0, 1, 2, 3].map((i) => `<path transform="translate(${x} ${y}) rotate(${i * 90})" d="M0 0V${-r}A${r} ${r} 0 0 1 ${r} 0Z" fill="${PAINT[i]}"/>`).join("") + `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="#fdfcf7" stroke-width="1.500"/>`;
const sign = (face, ink, fill, x, y, size) => `<g transform="translate(${x} ${y}) scale(${size})">${SIGNS[face](ink, fill)}</g>`;
export function face(c) {
  const f = faceOf(c), draws = drawsOf(c), label = draws ? "+" + draws : f < 10 ? String(f) : null;
  if (isWild(c)) {
    const corner = label ? text(label, 14.5, 20, draws > 9 ? 11 : 15, "#fff") : f === WILD ? wheel(14, 15, 6.5) : sign(f, "#fff", DARK, 14.5, 15, 0.55);
    return frame(DARK, corner + wheel(30, 50, 21) + (f === WILD ? "" : `<circle cx="30" cy="50" r="14.500" fill="${DARK}"/>` + (label ? text(label, 30, 57, draws > 9 ? 15 : 20, "#fff") : sign(f, "#fff", DARK, 30, 50, 0.85))));
  }
  const k = colourOf(c), ink = INK[k], under = label === "6" || label === "9" ? `text-decoration="underline"` : "";
  return frame(PAINT[k], (label ? text(label, 14, 22, label.length > 1 ? 15 : 19, ink, under) : sign(f, ink, PAINT[k], 14.5, 16, 0.58)) + shape(k, 14, 32, 0.8) + `<path d="M30 25L54 51L30 77L6 51Z" fill="none" stroke="${ink}" stroke-opacity=".35" stroke-width="2"/>`
    + (label ? text(label, 30, label.length > 1 ? 59 : 63, label.length > 1 ? 24 : 34, ink, under) : sign(f, ink, PAINT[k], 30, 51, 1)));
}
export const back = frame("#3a2d63", `<g fill="none" stroke="#b9a5ef" stroke-width="1.800"><path d="M30 14L50 42L30 70L10 42Z"/><path d="M30 25L42 42L30 59L18 42Z"/></g>` + [0, 1, 2, 3].map((k) => shape(k, [30, 42, 30, 18][k], [33, 42, 51, 42][k], 0.75, PAINT[k])).join(""));
const inner = (svg) => svg.replace(/^<svg[^>]*>|<\/svg>$/g, "");
export const arrow = (dir) => `<svg viewBox="-14 -14 28 28" aria-hidden="true"><g${dir > 0 ? ` transform="scale(-1 1)"` : ""}><path d="M-9 -4A10 10 0 1 1 -8 6" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><path d="M-13 1L-7.500 9L-3 1Z" fill="currentColor"/></g></svg>`;
export const picture = () => `<svg viewBox="0 0 98 98" aria-hidden="true"><rect width="98" height="98" rx="8" fill="#4b3a7c"/>${[3, 47, 20 + REVERSE, FOUR].map((c, i) => `<g transform="rotate(${(i - 1.5) * 15} 49 118) translate(26 20) scale(.77)">${inner(face(c))}</g>`).join("")}</svg>`;
// A large sign on its own, for the effects
export const signOf = (face) => `<svg viewBox="-16 -16 32 32" aria-hidden="true"><circle r="15.500" fill="#fdfcf7"/>${SIGNS[face]("#d3262e", "#fdfcf7")}</svg>`;
