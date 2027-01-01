// The Endless Tic-Tac-Toe page. The rules are in rules.js, and everything around the board in ../shell.js.
import { h } from "/assets/client.js";
import { runGame } from "../shell.js";
import { mark, strike } from "./art.js";
import * as rules from "./rules.js";
import { TEXT } from "./text.js";

const { canPlace, leaving } = rules;
let board, cells, shown;

runGame({
  id: "endless", TEXT, sound: "pen", levels: ["easy", "medium", "perfect"], warm: rules.solve, badge: mark,
  rules: { ...rules, choose: (s, level) => ({ cell: rules.choose(s, level) }) },
  build(ui) {
    shown = Array(9).fill(null);
    cells = Array.from({ length: 9 }, (_, i) => h("button", { type: "button", onclick: () => press(ui, i) }));
    return (board = h("div", { class: "board", role: "group", "aria-label": ui.T("board") }, cells));
  },
  small: (ui) => ui.game().winner === null && leaving(ui.game()) !== null && ui.T("fades"),
  update(ui, still) {
    const g = ui.game(), going = leaving(g), mine = ui.mine(), { T } = ui;
    cells.forEach((b, i) => {
      const owner = g.marks[0].includes(i) ? 0 : g.marks[1].includes(i) ? 1 : null, had = shown[i];
      if (owner !== had) {
        if (had !== null && !still) {
          const ghost = b.firstChild;
          ghost.setAttribute("class", ghost.getAttribute("class").replace(/ (new|going)/g, "") + " gone");
          Object.assign(ghost.style, { left: b.offsetLeft + "px", top: b.offsetTop + "px", width: b.offsetWidth + "px" });
          board.append(ghost);
          setTimeout(() => ghost.remove(), 450);
        }
        b.innerHTML = owner === null ? "" : mark(owner);
        if (owner !== null && !still) b.firstChild.classList.add("new");
        shown[i] = owner;
      }
      b.firstChild?.classList.toggle("going", i === going);
      b.classList.toggle("won", !!g.line?.includes(i));
      b.setAttribute("aria-disabled", String(!mine || !canPlace(g, i)));
      b.setAttribute("aria-label", `${T("square", Math.floor(i / 3) + 1, (i % 3) + 1)}: ${T(owner === null ? "empty" : owner ? "o" : "x")}`);
    });
    board.classList.toggle("over", g.winner !== null);
    strike(board, g.line);
  },
});

function press(ui, cell) {
  if (!ui.mine()) return;
  if (canPlace(ui.game(), cell)) return ui.act({ cell });
  if (cell !== leaving(ui.game())) return;
  const b = cells[cell];
  b.classList.remove("no");
  void b.offsetWidth;
  b.classList.add("no");
  ui.hint(ui.T("taken"));
}
