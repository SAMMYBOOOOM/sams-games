// The banqi board and face-down pieces. Face-up ones are drawn as in xiangqi.
import { piece as xiangqi } from "../xiangqi/art.js";

const BACK = `<circle cx="50" cy="52" r="46" fill="#5b3d1e"/><circle cx="50" cy="49" r="45" fill="#b9824a" stroke="#6d4a25" stroke-width="2"/><circle cx="50" cy="49" r="35" fill="none" stroke="#6d4a25" stroke-width="2.5"/><path d="M50 24L75 49L50 74L25 49ZM50 36L63 49L50 62L37 49Z" fill="none" stroke="#6d4a25" stroke-width="2.5"/>`;
export const back = `<svg viewBox="0 0 100 100" class="piece" aria-hidden="true">${BACK}</svg>`;
export const piece = xiangqi;
export const lines = `<svg viewBox="0 0 80 40" aria-hidden="true"><path d="${Array.from({ length: 5 }, (_, n) => `M0 ${n * 10}H80`).join("")}${Array.from({ length: 9 }, (_, n) => `M${n * 10} 0V40`).join("")}" fill="none" stroke="var(--ink)" stroke-width=".4"/></svg>`;

const inner = (svg) => svg.replace(/^<svg[^>]*>|<\/svg>$/g, "");
// A small picture for the menus.
export const banqiPicture = () => `<svg viewBox="0 0 98 98" aria-hidden="true"><rect x="5" y="5" width="88" height="88" rx="6" fill="#c99f62"/><path d="M5 34.3H93M5 63.6H93M34.3 5V93M63.6 5V93" stroke="#5d4020" stroke-width="1"/>
${[0, [7, 0], 0, 0, 0, [1, 1], [6, 0], null, 0].map((p, i) => (p === null ? "" : `<g transform="translate(${6.5 + (i % 3) * 29.3} ${6.5 + Math.floor(i / 3) * 29.3}) scale(.265)">${p ? inner(xiangqi(p[0], p[1])) : BACK}</g>`)).join("")}</svg>`;
