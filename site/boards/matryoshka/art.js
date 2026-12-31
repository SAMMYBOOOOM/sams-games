// The nesting dolls. The two players differ in more than colour: one has a flower, the other a star,
// and their scarves are tied differently.
const SCALE = [0.52, 0.76, 1];
const petals = [0, 72, 144, 216, 288].map((a) => `<circle cx="50" cy="62.5" r="4.6" transform="rotate(${a} 50 70)"/>`).join("");
const inside = (player, size) => {
  const colour = player ? "var(--ring)" : "var(--cross)", k = SCALE[size];
  return `<g transform="translate(${50 - 50 * k} ${97 - 97 * k}) scale(${k})">
<path d="M50 4C31 4 24 17 25 31C26 40 14 50 14 68C14 88 30 97 50 97S86 88 86 68C86 50 74 40 75 31C76 17 69 4 50 4Z" fill="${colour}" stroke="#1b1d24" stroke-width="${2.5 / k}"/>
<path d="M18 57C15 78 27 92 50 92S85 78 82 57C72 47 28 47 18 57Z" fill="#fff" opacity=".28"/>
<ellipse cx="50" cy="26" rx="16.5" ry="15.5" fill="#ffe3c8"/>
<path d="${player ? "M33.5 25C35 8 65 8 66.5 25C60 17 40 17 33.5 25Z" : "M33.5 26C34 9 50 9 50 13C50 9 66 9 66.5 26C62 20 53 19 50 13C47 19 38 20 33.5 26Z"}" fill="#5b3420"/>
<circle cx="43.5" cy="27" r="2.3" fill="#1b1d24"/><circle cx="56.5" cy="27" r="2.3" fill="#1b1d24"/>
<circle cx="39" cy="33" r="3" fill="#ff8f8f" opacity=".7"/><circle cx="61" cy="33" r="3" fill="#ff8f8f" opacity=".7"/>
<path d="M46 34Q50 38 54 34" fill="none" stroke="#b03a3a" stroke-width="2" stroke-linecap="round"/>
<path d="${player ? "M50 43L40 51L43 40ZM50 43L60 51L57 40Z" : "M50 42L36 47L38 38ZM50 42L64 47L62 38Z"}" fill="#1b1d24" opacity=".55"/>
${player ? `<path d="M50 55L54.4 65L65 66L57 73L59.5 83.5L50 78L40.5 83.5L43 73L35 66L45.6 65Z" fill="#fff3c4"/>` : `<g fill="#fff3c4">${petals}</g><circle cx="50" cy="70" r="4" fill="#1b1d24" opacity=".6"/>`}
</g>`;
};
export const doll = (player, size) => `<svg viewBox="0 0 100 100" class="doll" data-size="${size}" aria-hidden="true">${inside(player, size)}</svg>`;
// A small picture for the menus. squares: nine pairs such as "x2", or "--" for empty.
export function smallDolls(squares) {
  return `<svg viewBox="0 0 98 98" aria-hidden="true">${squares.map((s, i) => `<g transform="translate(${8 + (i % 3) * 28} ${8 + Math.floor(i / 3) * 28})"><rect width="26" height="26" rx="5" fill="var(--raised)"/>${s === "--" ? "" : `<g transform="translate(1.5 1) scale(.23)">${inside(s[0] === "x" ? 0 : 1, +s[1])}</g>`}</g>`).join("")}</svg>`;
}
export const MENU_PICTURE = ["o0", "--", "x1", "--", "x2", "o1", "o2", "--", "x0"];
