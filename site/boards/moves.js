// The pictures in "How to play": each piece, a small board with where it can go, and the words.
//
// A card is { icon, name, text } with, as wanted:
//   ways    the small board: { rows, slides, icon, style, extra }
//   more    a second { icon, name, text, ways } below it: what it is promoted to, or the same piece later on
//   takes   pictures of what it takes, for banqi
//   picture a ready-made picture instead of the small board, or " " for none
// rows are five strings of five squares with the piece in the middle: o it can go there, x only to
// capture, # another piece. slides are directions for any distance, clockwise from 0, straight ahead.
import { h } from "/assets/client.js";

export const inner = (svg) => svg.replace(/^<svg[^>]*>|<\/svg>$/g, "");
const AROUND = [[0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]];
const NONE = [".....", ".....", ".....", ".....", "....."];
export const put = (icon, x, y, size = 20) => `<g transform="translate(${x} ${y}) scale(${size / 100})">${inner(icon)}</g>`;
const svg = (w, body) => `<svg viewBox="0 0 ${w} 100" class="ways" aria-hidden="true">${body}</svg>`;
const GRID = [10, 30, 50, 70, 90].map((n) => `M${n} 0V100M0 ${n}H100`).join("");
function ground(style) {
  if (style === "points" || style === "palace") return `<rect width="100" height="100" class="wood"/><path class="thin" d="${style === "palace" ? "M30 30H70V70H30ZM30 50H70M50 30V70M30 30L70 70M70 30L30 70" : GRID}"/>`;
  return `<rect width="100" height="100" class="${style === "chess" ? "light" : style === "wood" ? "wood" : "stone"}"/>${style === "chess" ? `<path class="dark" d="${Array.from({ length: 25 }, (_, i) => (i % 2 ? `M${(i % 5) * 20} ${Math.floor(i / 5) * 20}h20v20h-20z` : "")).join("")}"/>` : `<path class="thin" d="${[20, 40, 60, 80].map((n) => `M${n} 0V100M0 ${n}H100`).join("")}"/>`}`;
}
export function waysPicture({ rows = NONE, slides = [], icon, style, extra = "" }) {
  const lines = slides.map((d) => {
    const [x, y] = AROUND[d], far = 46, [tx, ty] = [50 + x * far, 50 + y * far], turn = Math.atan2(y, x), wing = (way) => `${tx - Math.cos(turn + way) * 9} ${ty - Math.sin(turn + way) * 9}`;
    return `M${50 + x * 11} ${50 + y * 11}L${tx} ${ty}M${wing(0.6)}L${tx} ${ty}L${wing(-0.6)}`;
  }).join("");
  const spots = rows.flatMap((row, r) => [...row].map((c, n) => { const x = n * 20 + 10, y = r * 20 + 10; return c === "o" ? `<circle class="go" cx="${x}" cy="${y}" r="5"/>` : c === "x" ? `<circle class="take" cx="${x}" cy="${y}" r="7"/>` : c === "#" ? `<circle class="block" cx="${x}" cy="${y}" r="8"/>` : ""; })).join("");
  return svg(100, `${ground(style)}<path class="far" d="${lines}"/>${spots}${put(icon, 40, 40)}${extra}`);
}
// Short rows of squares before and after a move, such as "K..R" and ".RK.".
export function beforeAfter(pairs, icons) {
  const wide = Math.max(...pairs.flat().map((s) => s.length)) * 20, gap = 100 / pairs.length;
  const row = (text, x, y) => [...text].map((c, n) => `<rect x="${x + n * 20}" y="${y}" width="20" height="20" class="${n % 2 ? "light" : "dark"}"/>${icons[c] ? put(icons[c], x + n * 20, y) : ""}`).join("");
  return svg(wide, pairs.map(([a, b], i) => row(a, 0, i * gap + 2) + row(b, 0, i * gap + 26)).join(""));
}

const words = ({ name, text, takes }) => h("span", {}, h("strong", {}, name), h("br"), text, takes && h("span", { class: "takes", svg: takes.join("") }));
const line = (c) => h("div", { class: `way${c.picture === " " ? " plain" : ""}` }, c.picture !== " " && h("span", { svg: c.picture ?? waysPicture({ icon: c.icon, ...c.ways }) }), c.icon ? h("span", { class: "face", svg: c.icon }) : "", words(c));
export function movesGuide(title, legend, cards) {
  return h("div", { class: "moves" }, h("h3", {}, title), legend && h("p", { class: "muted", svg: legend }), cards.map((c) => h("div", { class: "card-way" }, line(c), c.more && line(c.more))));
}
// What the marks mean. capture: whether this game has moves only for capturing.
const MARKS = { keyGo: `<circle class="go" cx="10" cy="10" r="6"/>`, keyFar: `<path class="far" d="M2 10H17M11 4L17 10L11 16"/>`, keyTake: `<circle class="take" cx="10" cy="10" r="7"/>` };
export const legend = (T, capture = true) => Object.entries(MARKS).slice(0, capture ? 3 : 2).map(([key, mark]) => `<span><svg viewBox="0 0 20 20">${mark}</svg>${T(key)}</span>`).join("");
