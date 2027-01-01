// The chess pieces and board. Our own drawings.
const BASE = "M24 90V84Q24 80 30 79H70Q76 80 76 84V90Z";
const SHAPES = { // by type: the shape, then details drawn as lines
  1: ["M50 22A13 13 0 0 1 58 45Q56 48 62 50V54H56Q57 70 68 79H32Q43 70 44 54H38V50Q44 48 42 45A13 13 0 0 1 50 22Z", ""],
  2: ["M34 79Q34 62 48 52Q52 48 50 43Q42 50 34 51L27 57Q21 56 20 49L31 30Q34 22 42 19L44 10L52 17Q76 22 76 52Q76 68 72 79Z", "M37 32L40 31M58 26Q68 36 67 60"],
  3: ["M50 8A6 6 0 0 1 54 18Q70 32 67 46Q65 54 58 57L66 79H34L42 57Q35 54 33 46Q30 32 46 18A6 6 0 0 1 50 8Z", "M50 27V43M42 35H58M40 58H60"],
  4: ["M28 14H38V22H45V14H55V22H62V14H72V34L64 41V68L70 79H30L36 68V41L28 34Z", "M34 37H66M36 68H64"],
  5: ["M14 28A5 5 0 1 1 21 31L32 50L33 24A5 5 0 1 1 39 24L48 46L50 18A5 5 0 1 1 51 18L53 46L61 24A5 5 0 1 1 67 24L68 50L79 31A5 5 0 1 1 86 28Q84 33 82 33L70 66L72 79H28L30 66L18 33Q16 33 14 28Z", "M31 66H69"],
  6: ["M46 6H54V13H61V21H54V30Q58 32 60 36Q84 30 82 50Q80 62 70 68L72 79H28L30 68Q20 62 18 50Q16 30 40 36Q42 32 46 30V21H39V13H46Z", "M31 67Q50 60 69 67M50 40V58"],
};
function inside(type, side) {
  const [shape, details] = SHAPES[type], fill = side ? "#2b2f38" : "#fbf7ee", line = side ? "#0d0f13" : "#2b2f38", thin = side ? "#c9ced8" : "#2b2f38";
  return `<g fill="${fill}" stroke="${line}" stroke-width="3.5" stroke-linejoin="round"><path d="${BASE}"/><path d="${shape}"/></g><path d="${details}M30 84.5H70" fill="none" stroke="${thin}" stroke-width="2.8" stroke-linecap="round"/>`;
}
export const piece = (type, side) => `<svg viewBox="0 0 100 100" class="piece western" aria-hidden="true">${inside(type, side)}</svg>`;

const dark = (n, size) => Array.from({ length: n * n }, (_, i) => [i % n, Math.floor(i / n)]).filter(([x, y]) => (x + y) % 2).map(([x, y]) => `M${x * size} ${y * size}h${size}v${size}h-${size}z`).join("");
export const lines = `<svg viewBox="0 0 80 80" aria-hidden="true"><rect width="80" height="80" fill="var(--light)"/><path d="${dark(8, 10)}" fill="var(--dark)"/></svg>`;

// A small picture for the menus.
export const chessPicture = () => `<svg viewBox="0 0 98 98" aria-hidden="true"><rect x="5" y="5" width="88" height="88" rx="6" fill="#e9dcc0"/><path transform="translate(5 5)" d="${dark(4, 22)}" fill="#a97c50"/>
${[[6, 1, 0, 0], [5, 0, 2, 1], [2, 1, 3, 0], [2, 0, 1, 2], [1, 0, 2, 3], [6, 0, 3, 3]].map(([t, s, c, r]) => `<g transform="translate(${5.5 + c * 22} ${5 + r * 22}) scale(.21)">${inside(t, s)}</g>`).join("")}</svg>`;
