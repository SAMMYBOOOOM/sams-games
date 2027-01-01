// The banqi page. The rules are in rules.js, and everything around the board in ../shell.js.
// Tap a face-down piece to turn it over, or tap your own and then where it should go.
import { h } from "/assets/client.js";
import { pieceButton, lettersOn, think, warm } from "../chess.js";
import { movesGuide } from "../moves.js";
import { runGame } from "../shell.js";
import { back, lines, piece } from "./art.js";
import * as rules from "./rules.js";
import { TEXT } from "./text.js";

const { A, C, E, H, HIDDEN, K, P, R, SPOTS, beats, movesFrom, sideOf, sideOfPlayer, sideToMove, typeOf } = rules;
const quiet = matchMedia("(prefers-reduced-motion: reduce)");
let board, cells, taken, shown, count, resign, style, picked = null; // picked: { from, at, moves }
const draw = (p) => (p === HIDDEN ? back : piece(typeOf(p), sideOf(p), { letters: lettersOn() }));
const name = (ui, p) => (p === HIDDEN ? ui.T("hidden") : `${ui.T("side" + sideOf(p))}, ${ui.T("name" + typeOf(p))}`);

// Pictures for "How to play". The cannon is the only one that takes by jumping.
function guide({ T }) {
  const letters = lettersOn(), ranks = [K, A, E, R, H, C, P], show = (t, side) => piece(t, side, { letters });
  return movesGuide(T("pieces"), T("moveOne"), [{ icon: back, name: T("hidden"), text: T("howFlip"), picture: " " }, ...ranks.map((t) => ({
    icon: show(t, 0), name: T("name" + t), text: T("how" + t), picture: t === C ? undefined : " ",
    ways: { style: "wood", rows: [".....", "..o..", ".o.#x", "..o..", "....."] }, takes: t === C ? undefined : ranks.filter((u) => beats(t, u)).map((u) => show(u, 1)),
  }))]);
}
runGame({
  id: "banqi", TEXT, sound: "stone", levels: ["easy", "medium", "hard"], kind: "chess", pause: 500,
  // The computer player isn't given what is face down.
  rules: { ...rules, choose: (s, level) => think("banqi", { ...s, secret: null }, level) },
  warm: () => warm("banqi"),
  guide,
  badge: (p, g) => { const side = g ? sideOfPlayer(g, p) : null; return side === null ? back : draw(K + side * rules.SIDE); },
  build(ui) {
    shown = Array(SPOTS).fill("");
    count = null;
    picked = null;
    cells = Array.from({ length: SPOTS }, (_, i) => h("button", { type: "button", onclick: () => press(ui, i) }));
    board = h("div", { class: "chess banqi", style: "--columns: 8", role: "group", "aria-label": ui.T("board") }, h("div", { class: "lines", svg: lines }), cells);
    taken = h("div", { class: "taken", role: "img" });
    return [board, taken];
  },
  tools(ui) {
    resign = h("button", { type: "button", id: "resign", onclick: () => { if (ui.mine() && confirm(ui.T("resignSure"))) ui.act({ resign: true }); } }, ui.T("resign"));
    style = h("span", {});
    return [style, resign];
  },
  small(ui) {
    const g = ui.game();
    if (g.winner !== null) return g.ended && ui.T("end_" + g.ended);
    if (picked) { const type = typeOf(g.board[picked.from]); return `${ui.T("name" + type)}${I18N.lang === "en" ? ": " : "："}${ui.T("how" + type)}`; }
    if (g.red === null) return ui.T("firstFlip");
    return ui.mine() && ui.T(sideToMove(g) ? "youBlack" : "youRed");
  },
  update(ui, still) {
    const g = ui.game(), mine = ui.mine(), { T } = ui;
    if (picked && (!mine || g.count !== picked.at)) picked = null;
    const moved = !still && !quiet.matches && g.last && g.count === count + 1 ? g.last : null;
    const start = moved && moved.from !== null && cells[moved.from].getBoundingClientRect();
    count = g.count;
    cells.forEach((b, i) => {
      const p = g.board[i], key = p ? `${p}${lettersOn()}` : "";
      if (key !== shown[i]) { b.innerHTML = p ? draw(p) : ""; shown[i] = key; }
      const can = !!picked?.moves.some((m) => m.to === i), own = p && p !== HIDDEN && sideOf(p) === sideToMove(g);
      b.classList.toggle("can", can);
      b.classList.toggle("take", can && !!p);
      b.classList.toggle("picked", picked?.from === i);
      b.classList.toggle("last", !!g.last && (g.last.to === i || g.last.from === i));
      b.setAttribute("aria-disabled", String(!can && !(mine && (own || p === HIDDEN))));
      b.setAttribute("aria-label", `${T("square", (i >> 3) + 1, (i & 7) + 1)}: ${p ? name(ui, p) : T("empty")}`);
    });
    const gone = [...g.taken].sort((a, b) => a - b);
    taken.innerHTML = [0, 1].map((side) => `<div>${gone.filter((p) => sideOf(p) === side).map(draw).join("")}</div>`).join("");
    taken.setAttribute("aria-label", `${T("taken")}: ${gone.map((p) => name(ui, p)).join("; ") || T("none")}`);
    style.replaceChildren(pieceButton(() => { ui.hint(""); ui.restyle(); }));
    resign.disabled = !mine;
    board.classList.toggle("over", g.winner !== null);
    if (!moved) return;
    const cell = cells[moved.to];
    if (start) {
      const to = cell.getBoundingClientRect();
      cell.style.zIndex = 3;
      cell.firstChild.animate([{ transform: `translate(${start.x - to.x}px, ${start.y - to.y}px)` }, { transform: "none" }], { duration: 260, easing: "ease-in-out" }).finished.catch(() => {}).then(() => { cell.style.zIndex = ""; });
    } else cell.firstChild.animate([{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], { duration: 220, easing: "ease-out" });
  },
});
function pick(ui, from) {
  picked = from === null ? null : { from, at: ui.game().count, moves: movesFrom(ui.game(), from) };
  ui.hint(picked && !picked.moves.length ? ui.T("noMoves") : "");
}
function press(ui, i) {
  if (!ui.mine()) return;
  const g = ui.game(), p = g.board[i];
  if (picked?.from === i) return pick(ui, null);
  if (picked?.moves.some((m) => m.to === i)) return ui.act({ from: picked.from, to: i });
  if (p === HIDDEN) { if (picked) return pick(ui, null); return ui.act({ flip: i }); } // not by accident while moving
  if (p && sideOf(p) === sideToMove(g)) return pick(ui, i);
  ui.hint(ui.T(picked ? "notThere" : "choosePiece"));
}
