// The box for a player's name, with a dice button for people who don't want to think of one. The dice puts an
// adjective and a noun together in the page's language. The words are in name-words.js.
import { h } from "./client.js";
import { NAMES, randomName, robotName } from "./name-words.js";
export { randomName };

const LABEL = { en: "Random name", zh: "隨機取名", ja: "名前をランダムに決める" };
const speak = () => (NAMES[window.I18N?.lang] ? I18N.lang : "en");

// A computer's name on this page. code: the room's code, or nothing when playing on this device, where there are new ones at each visit.
const visit = Math.random();
export const robot = (code, place, short = false) => `🤖 ${robotName(code || visit, place, speak(), short)}`;

const PIPS = { 1: [[12, 12]], 2: [[8, 8], [16, 16]], 3: [[7.5, 7.5], [12, 12], [16.5, 16.5]], 4: [[8, 8], [16, 8], [8, 16], [16, 16]], 5: [[7.5, 7.5], [16.5, 7.5], [12, 12], [7.5, 16.5], [16.5, 16.5]], 6: [[8, 7], [16, 7], [8, 12], [16, 12], [8, 17], [16, 17]] };
const dice = (n) => `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2.5" y="2.5" width="19" height="19" rx="4.5" fill="none" stroke="currentColor" stroke-width="2"/>${PIPS[n].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.9" fill="currentColor"/>`).join("")}</svg>`;
let side = 5;
export function nameBox(label, value = "") {
  const box = h("input", { type: "text", id: "name", maxlength: 16, autocomplete: "nickname", value }), words = LABEL[speak()];
  const roll = h("button", { type: "button", class: "dice", id: "dice", "aria-label": words, title: words, svg: dice(side), onclick: () => {
    box.value = randomName(speak(), box.value);
    box.dispatchEvent(new Event("input", { bubbles: true }));
    side = (side % 6) + 1;
    roll.innerHTML = dice(side);
    window.Sound?.play("bit");
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) roll.firstChild.animate([{ transform: "rotate(-200deg) scale(.6)" }, { transform: "rotate(0) scale(1)" }], { duration: 300, easing: "cubic-bezier(.2,1.5,.5,1)" });
  } });
  return h("label", { class: "named" }, h("span", {}, label), h("div", { class: "namebox" }, box, roll));
}
