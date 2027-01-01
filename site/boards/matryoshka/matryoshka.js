// The Matryoshka page. The rules are in rules.js, and everything around the board in ../shell.js.
// Tap a doll in your tray or on the board to pick it up, then tap where it should go.
import { h } from "/assets/client.js";
import { runGame } from "../shell.js";
import { strike } from "../endless/art.js";
import { doll } from "./art.js";
import * as rules from "./rules.js";
import { TEXT } from "./text.js";

const { canPlay, lifted, topOwner, topSize } = rules;
const quiet = matchMedia("(prefers-reduced-motion: reduce)");
let board, cells, trays, shown, count, picked = null; // picked: { size } from the tray, or { from }

runGame({
  id: "matryoshka", TEXT, sound: "doll", levels: ["easy", "medium", "hard"], rules, badge: (p) => doll(p, 2),
  build(ui) {
    shown = Array(9).fill("");
    count = null;
    picked = null;
    // The other player's tray is above the board and mine below. With two on one device, the first player is below.
    trays = [0, 1].map((p) => h("div", { class: "tray", "data-player": p, role: "group", "aria-label": ui.T(p ? "trayO" : "trayX") },
      [0, 1, 2].map((size) => h("button", { type: "button", onclick: () => pickNew(ui, p, size) }, h("span", { svg: doll(p, size), style: "height:100%" }), h("small", {})))));
    cells = Array.from({ length: 9 }, (_, i) => h("button", { type: "button", onclick: () => press(ui, i) }));
    board = h("div", { class: "board dolls", role: "group", "aria-label": ui.T("board") }, cells);
    const below = ui.seat() ?? 0;
    return [trays[1 - below], board, trays[below]];
  },
  small: (ui) => (ui.game().winner === null ? ui.mine() && ui.T(picked ? "choosePlace" : "chooseDoll") : ui.game().winner < 0 && ui.T("repeated")),
  update(ui, still) {
    const g = ui.game(), mine = ui.mine(), { T } = ui;
    if (picked && (!mine || lifted(g, picked) < 0 || g.count !== picked.at)) picked = null;
    // Where the doll that has just moved came from, measured before anything changes.
    const flew = !still && !quiet.matches && g.last && g.count === count + 1 ? g.last : null;
    const start = flew && (flew.from === null ? trays[flew.player].children[flew.size].querySelector(".doll") : cells[flew.from]).getBoundingClientRect();
    count = g.count;
    trays.forEach((tray, p) => [...tray.children].forEach((b, size) => {
      const n = g.left[p][size], mayPick = mine && g.turn === p && n > 0;
      b.lastChild.textContent = "×" + n;
      b.classList.toggle("none", !n);
      b.classList.toggle("picked", !!picked && picked.size === size && g.turn === p);
      b.setAttribute("aria-disabled", String(!mayPick));
      b.setAttribute("aria-label", `${T(p ? "o" : "x")}, ${T("size" + size)}: ${n}`);
    }));
    cells.forEach((b, i) => {
      const size = topSize(g.dolls, i), owner = topOwner(g.dolls, i), now = size < 0 ? "" : `${owner}${size}`;
      if (now !== shown[i]) b.innerHTML = now && doll(owner, size);
      shown[i] = now;
      const can = !!picked && canPlay(g, { ...picked, to: i });
      b.classList.toggle("can", can);
      b.classList.toggle("picked", picked?.from === i);
      b.classList.toggle("won", !!g.line?.includes(i));
      b.setAttribute("aria-disabled", String(!can && !(mine && owner === g.turn)));
      b.setAttribute("aria-label", `${T("square", Math.floor(i / 3) + 1, (i % 3) + 1)}: ${size < 0 ? T("empty") : `${T(owner ? "o" : "x")}, ${T("size" + size)}`}`);
    });
    if (flew) {
      const to = cells[flew.to].getBoundingClientRect(), x = start.x + start.width / 2 - to.x - to.width / 2, y = start.y + start.height / 2 - to.y - to.height / 2;
      cells[flew.to].style.zIndex = 2;
      cells[flew.to].firstChild.animate([{ transform: `translate(${x}px, ${y}px) scale(${flew.from === null ? 0.6 : 1})` }, { transform: `translate(${x / 2}px, ${y / 2 - 12}px) scale(1.1)` }, { transform: "none" }], { duration: 380, easing: "ease-in-out" })
        .finished.catch(() => {}).then(() => { cells.forEach((b) => (b.style.zIndex = "")); });
    }
    board.classList.toggle("over", g.winner !== null);
    strike(board, g.line);
  },
});

const pick = (ui, what) => { picked = what && { ...what, at: ui.game().count }; ui.hint(""); };
function pickNew(ui, player, size) {
  if (!ui.mine() || ui.game().turn !== player || lifted(ui.game(), { size }) < 0) return;
  pick(ui, picked?.size === size ? null : { size });
}
function press(ui, i) {
  if (!ui.mine()) return;
  const g = ui.game();
  if (picked?.from === i) return pick(ui, null);
  if (picked && canPlay(g, { ...picked, to: i })) {
    const { at, ...m } = picked;
    return ui.act({ ...m, to: i });
  }
  if (lifted(g, { from: i }) >= 0) return pick(ui, { from: i });
  ui.hint(ui.T(picked ? "tooSmall" : "chooseDoll"));
}
