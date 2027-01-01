// The playing cards. Our own drawings. Cards are numbered as in cards.js.
import { rankOf, suitOf } from "./cards.js";
import { picture as lastCards } from "./lastcard/art.js";

export const RANKS = ["3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K", "A", "2"];
const SUITS = [ // diamonds, clubs, hearts, spades, each in a box of 24
  "M12 1.5Q15.5 7.5 20 12Q15.5 16.5 12 22.500Q8.5 16.5 4 12Q8.5 7.5 12 1.500Z",
  "M12 2a4.7 4.7 0 0 1 4 7.200A4.8 4.8 0 1 1 13.3 16.400Q13.6 20 16 22H8Q10.4 20 10.7 16.400A4.8 4.8 0 1 1 8 9.200A4.7 4.7 0 0 1 12 2Z",
  "M12 21.500C5 15.5 2 11.5 2 7.700A5.2 5.2 0 0 1 12 5.600A5.2 5.2 0 0 1 22 7.700C22 11.5 19 15.5 12 21.500Z",
  "M12 2C17 8 22 11 22 15A4.7 4.7 0 0 1 13.3 17.500Q13.7 20.5 16 22H8Q10.3 20.5 10.7 17.500A4.7 4.7 0 0 1 2 15C2 11 7 8 12 2Z",
];
const INK = ["#c8201a", "#15181d", "#c8201a", "#15181d"];
const suit = (s, x, y, size) => `<path transform="translate(${x - size / 2} ${y - size / 2}) scale(${size / 24})" d="${SUITS[s]}"/>`;
const CROWNS = { // above the letter of a jack, queen or king
  J: `<path d="M19 33Q20 22 31 22Q41 22 41 33ZM38 24Q45 18 47 10Q36 12 34 22Z"/>`,
  Q: `<path d="M17 33L14 19L23 26L30 15L37 26L46 19L43 33Z"/><circle cx="14" cy="17" r="2.3"/><circle cx="30" cy="12.5" r="2.6"/><circle cx="46" cy="17" r="2.3"/>`,
  K: `<path d="M17 33L15 18L24 25L27 17H33L36 25L45 18L43 33ZM28.5 7H31.500V10H34.500V13H31.500V16H28.500V13H25.500V10H28.500Z"/>`,
};
const HAT = `<path d="M16 46Q14 27 7 27Q16 18 23 31Q24 17 30 13Q36 17 37 31Q44 18 53 27Q46 27 44 46Z"/><circle cx="7" cy="28" r="3.2"/><circle cx="30" cy="12" r="3.2"/><circle cx="53" cy="28" r="3.2"/><path d="M16 49H44V53H16Z"/>`;
const FONT = `font-family="Georgia,'Times New Roman','Noto Serif',serif" font-weight="700"`;
const sheet = (body, ink, extra = "") => `<svg viewBox="0 0 60 84" class="face" aria-hidden="true"><rect x=".7" y=".7" width="58.6" height="82.6" rx="6" fill="#fdfcf7" stroke="#b9b4a5" stroke-width="1.4"/>${extra}<g fill="${ink}">${body}</g></svg>`;
export function face(c) {
  if (c > 51) {
    const ink = c === 53 ? "#c8201a" : "#15181d";
    return sheet(`${[..."JOKER"].map((l, i) => `<text x="9" y="${16 + i * 11.5}" font-size="11.5" text-anchor="middle" ${FONT}>${l}</text>`).join("")}<g transform="translate(13 27) scale(.74)">${HAT}</g>`, ink);
  }
  const s = suitOf(c), r = RANKS[rankOf(c)], wide = r === "10" ? ` textLength="17" lengthAdjust="spacingAndGlyphs"` : "";
  const corner = `<text x="10.5" y="20" font-size="20" text-anchor="middle" ${FONT}${wide}>${r}</text>${suit(s, 10.5, 30, 12)}`;
  return CROWNS[r] ? sheet(`${corner}<g transform="translate(12 24) scale(.78)">${CROWNS[r]}</g><text x="35.5" y="73" font-size="27" text-anchor="middle" ${FONT}>${r}</text>`, INK[s], `<rect x="20" y="22" width="34" height="56" rx="3" fill="#f3ead2" stroke="#c9a85c" stroke-width="1"/>`)
    : sheet(corner + suit(s, 36, 55, 32), INK[s]);
}
export const back = `<svg viewBox="0 0 60 84" class="face" aria-hidden="true"><rect x=".7" y=".7" width="58.6" height="82.6" rx="6" fill="#fdfcf7" stroke="#b9b4a5" stroke-width="1.4"/><rect x="5" y="5" width="50" height="74" rx="3" fill="#8c1f2f"/><path d="${Array.from({ length: 5 }, (_, y) => Array.from({ length: 3 }, (_, x) => `M${13.3 + x * 16.7} ${7 + y * 14.5}l7 6.500l-7 6.500l-7 -6.500z`).join("")).join("")}" fill="none" stroke="#e7b8a0" stroke-width="1.3"/></svg>`;

// A fan of cards for the menus.
export function fan(cards) {
  const turn = 15, first = -(cards.length - 1) / 2;
  return `<svg viewBox="0 0 98 98" aria-hidden="true"><rect width="98" height="98" rx="8" fill="#1d6b48"/>${cards.map((c, i) => `<g transform="rotate(${(first + i) * turn} 49 118) translate(26 20) scale(.77)">${face(c).replace(/^<svg[^>]*>|<\/svg>$/g, "")}</g>`).join("")}</svg>`;
}
export const PICTURES = { big2: () => fan([44, 46, 48, 51]), doudizhu: () => fan([12, 13, 52, 53]) };

// Safecrackers: chips for the four rounds, and the helper's jack.
const CHIPS = [["#f4f1e8", "#8a8475", "#2a2720"], ["#ffd23e", "#a37a00", "#3a2b00"], ["#ff9233", "#a84d00", "#3a1900"], ["#e0392f", "#7c0f0a", "#fff"]];
const STAR = "M0 -10L2.9 -3.600L9.8 -3L4.6 1.600L6.2 8.500L0 4.800L-6.2 8.500L-4.6 1.600L-9.8 -3L-2.9 -3.600Z";
export function chip(round, stars, dark) {
  const [fill, edge, ink] = dark ? ["#3b3f4d", CHIPS[round][0], CHIPS[round][0]] : CHIPS[round];
  return `<svg viewBox="0 0 60 60" aria-hidden="true"><circle cx="30" cy="30" r="27" fill="${fill}" stroke="${edge}" stroke-width="3"/><circle cx="30" cy="30" r="24" fill="none" stroke="${edge}" stroke-width="5" stroke-dasharray="9.4 15.730" opacity=".75"/>`
    + `<text x="21" y="40" font-size="27" text-anchor="middle" font-weight="800" font-family="system-ui,sans-serif" fill="${ink}">${stars}</text><path transform="translate(40 30.5) scale(.9)" d="${STAR}" fill="${ink}"/></svg>`;
}
export const extraJack = sheet(`<text x="11" y="20" font-size="20" text-anchor="middle" ${FONT}>J</text><g transform="translate(9 28) scale(.7)">${CROWNS.J}</g><path transform="translate(30 66) scale(1.1)" d="${STAR}"/>`, "#5a2d91");
PICTURES.safecrackers = () => `<svg viewBox="0 0 98 98" aria-hidden="true"><rect width="98" height="98" rx="8" fill="#232a3d"/><rect x="13" y="11" width="72" height="68" rx="7" fill="#8792a8" stroke="#c9d1e0" stroke-width="3"/><rect x="21" y="19" width="56" height="52" rx="4" fill="#5d677d"/><circle cx="49" cy="45" r="17" fill="#c9d1e0"/><circle cx="49" cy="45" r="12" fill="#39425a"/><path d="M49 24V66M28 45H70" stroke="#c9d1e0" stroke-width="4" stroke-linecap="round"/><circle cx="49" cy="45" r="5" fill="#ffd166"/>${[0, 1, 2, 3].map((r) => `<g transform="translate(${8 + r * 20.5} 69) scale(.36)">${chip(r, r + 1, false).replace(/^<svg[^>]*>|<\/svg>$/g, "")}</g>`).join("")}</svg>`;
PICTURES.lastcard = lastCards;
