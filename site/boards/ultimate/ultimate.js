// The Ultimate Tic-Tac-Toe page. The rules are in rules.js, and everything around the board in ../shell.js.
import { h } from "/assets/client.js";
import { runGame } from "../shell.js";
import { mark, strike } from "../endless/art.js";
import * as rules from "./rules.js";
import { TEXT } from "./text.js";

const { canPlace, canPlayIn, OPEN, SHARED } = rules;
let board, smalls, cells, shown, won;

runGame({
  id: "ultimate", TEXT, sound: "pen", levels: ["easy", "medium", "hard"], rules, badge: mark,
  build(ui) {
    shown = Array(81).fill(-1);
    won = Array(9).fill(OPEN);
    cells = Array.from({ length: 81 }, (_, i) => h("button", { type: "button", onclick: () => press(ui, i) }));
    smalls = Array.from({ length: 9 }, (_, b) => h("div", { class: "small", role: "group", "aria-label": ui.T("smallBoard", b + 1) }, cells.slice(b * 9, b * 9 + 9)));
    return (board = h("div", { class: "ultimate", role: "group", "aria-label": ui.T("board") }, smalls));
  },
  small: (ui) => { const g = ui.game(); return g.winner === null && ui.T(g.next === -1 ? "anywhere" : "there"); },
  update(ui, still) {
    const g = ui.game(), mine = ui.mine(), { T } = ui;
    cells.forEach((b, i) => {
      const owner = g.cells[i], c = i % 9;
      if (owner !== shown[i]) {
        b.innerHTML = owner === -1 ? "" : mark(owner);
        if (owner !== -1 && !still) b.firstChild.classList.add("new");
        shown[i] = owner;
      }
      b.classList.toggle("last", i === g.last);
      b.setAttribute("aria-disabled", String(!mine || !canPlace(g, i)));
      b.setAttribute("aria-label", `${T("square", Math.floor(c / 3) + 1, (c % 3) + 1)}: ${T(owner === -1 ? "empty" : owner ? "o" : "x")}`);
    });
    smalls.forEach((e, b) => {
      const now = g.boards[b];
      e.classList.toggle("live", canPlayIn(g, b));
      e.classList.toggle("closed", now !== OPEN);
      e.classList.toggle("shared", now === SHARED);
      if (now === won[b]) return;
      e.querySelector(".big")?.remove();
      if (now === 0 || now === 1) {
        e.insertAdjacentHTML("beforeend", mark(now));
        e.lastChild.classList.add("big");
        if (!still) e.lastChild.classList.add("new");
      }
      won[b] = now;
    });
    strike(board, g.line);
  },
});

function press(ui, cell) {
  if (!ui.mine()) return;
  if (canPlace(ui.game(), cell)) return ui.act({ cell });
  if (ui.game().cells[cell] === -1) ui.hint(ui.T("notThere"));
}
