// The banqi board and face-down pieces. Face-up ones are drawn as in xiangqi.
import { piece as xiangqi } from "../xiangqi/art.js";

const MARK = `<circle cx="50" cy="48" r="32"/><path d="M50 27L71 48L50 69L29 48ZM50 38L60 48L50 58L40 48Z"/>`;
const BACK = `<image href="/boards/xiangqi/back.webp" width="100" height="100"/><g fill="none" stroke="#e0a067" stroke-width="1.6" opacity=".55" transform="translate(.9 1.2)">${MARK}</g><g fill="none" stroke="#3d1f0e" stroke-width="2.2">${MARK}</g>`;
export const back = `<svg viewBox="0 0 100 100" class="piece" aria-hidden="true">${BACK}</svg>`;
export const piece = xiangqi;
export const lines = `<svg viewBox="0 0 80 40" aria-hidden="true"><path d="${Array.from({ length: 5 }, (_, n) => `M0 ${n * 10}H80`).join("")}${Array.from({ length: 9 }, (_, n) => `M${n * 10} 0V40`).join("")}" fill="none" stroke="var(--ink)" stroke-width=".4"/></svg>`;

const inner = (svg) => svg.replace(/^<svg[^>]*>|<\/svg>$/g, "");
// A small picture for the menus.
export const banqiPicture = () => `<svg viewBox="0 0 98 98" aria-hidden="true"><image href="/boards/xiangqi/board.webp" x="5" y="5" width="88" height="88" preserveAspectRatio="xMidYMid slice"/><path d="M5 34.3H93M5 63.6H93M34.3 5V93M63.6 5V93" stroke="#5d4020" stroke-width="1"/>
${[0, [7, 0], 0, 0, 0, [1, 1], [6, 0], null, 0].map((p, i) => (p === null ? "" : `<g transform="translate(${6.5 + (i % 3) * 29.3} ${6.5 + Math.floor(i / 3) * 29.3}) scale(.265)">${p ? inner(xiangqi(p[0], p[1])) : BACK}</g>`)).join("")}</svg>`;
