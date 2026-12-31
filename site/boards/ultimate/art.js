// A small picture of Ultimate Tic-Tac-Toe for the menus.
const CROSS = "M26 26L74 74M74 26L26 74", RING = "M50 22A28 28 0 1 1 49.9 22";
const path = (c, size) => `<path transform="scale(${size / 100})" d="${c === "x" ? CROSS : RING}" fill="none" stroke="${c === "x" ? "var(--cross)" : "var(--ring)"}" stroke-width="13" stroke-linecap="round"/>`;
const SMALL = ["x", "--o-x---x", "o", "o---x----", "x", "-x-o--o--", "--x-o----", "o", "x--------"];
export const ultimatePicture = () => `<svg viewBox="0 0 98 98" aria-hidden="true">${SMALL.map((b, i) => `<g transform="translate(${8 + (i % 3) * 28} ${8 + Math.floor(i / 3) * 28})"><rect width="26" height="26" rx="4" fill="var(--line)"/>${b.length === 1 ? path(b, 26)
  : [...b].map((c, j) => `<g transform="translate(${1.5 + (j % 3) * 8} ${1.5 + Math.floor(j / 3) * 8})"><rect width="7" height="7" rx="1" fill="var(--raised)"/>${c === "-" ? "" : path(c, 7)}</g>`).join("")}</g>`).join("")}</svg>`;
