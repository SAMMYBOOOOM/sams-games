// The daily puzzles. nightly.mjs on the server makes them. Each comes with its tree of right moves:
// { move: null } is checkmate, and { move: [the best defence, what is right after it] } carries on.
import { h, storage } from "/assets/client.js";
import { pieceButton } from "../chess.js";
import { TITLES } from "../text.js";
import { GAMES, ask, study, wording } from "../studies.js";
import { TEXT } from "./text.js";

const app = document.getElementById("app"), store = storage("daily.");
let data = null, puzzle = null, state, node, message = "", helped = false, done = false, marks = [], board = null, say, waiting = null, chosen = 0;
const T = (key, ...args) => wording(TEXT, puzzle?.game)(key, ...args);
const solved = () => { try { return JSON.parse(store.get("solved") ?? "{}"); } catch { return {}; } };
// Days in a row with something solved, up to the newest. Today still counts as open.
function streak() {
  const all = solved(), [today, ...before] = data.days;
  let n = all[today] ? 1 : 0;
  for (const day of before) { if (!all[day]) break; n++; }
  return n;
}
const length = (p) => (p.game === "shogi" ? wording(TEXT)("mateBoth", p.moves * 2 - 1) : wording(TEXT)("mate", p.moves));

async function load(day = "") {
  data = await ask("puzzles" + (day && "/" + day));
  puzzle = data.puzzles?.find((p) => !solved()[data.day]?.includes(p.id)) ?? data.puzzles?.[0] ?? null;
  begin();
}
function begin() {
  clearTimeout(waiting);
  waiting = null;
  chosen++;
  if (puzzle) {
    state = { ...structuredClone(puzzle.state), winner: null, ended: null, last: null, count: 0, quiet: 0, seen: [[0, false]] };
    node = puzzle.tree;
  }
  message = "";
  marks = [];
  helped = done = false;
  render();
}
const clack = () => Sound.play(state.last?.taken ? "take" : puzzle.game === "xiangqi" ? "stone" : "wood");
const solver = () => puzzle.state.turn;
const ui = {
  T, game: () => state, seat: () => solver(), marks: () => marks, hint(text) { message = text; marks = []; show(); },
  mine: () => !done && state.winner === null && state.turn === solver() && waiting === null,
  act(m) {
    const move = GAMES[puzzle.game].rules.pack(m);
    if (!Object.hasOwn(node, move)) { message = T(puzzle.game === "shogi" ? "wrongShogi" : "wrong"); marks = []; Sound.play("skip"); return show(true); }
    forward(move);
  },
};
function forward(move) {
  const { rules } = GAMES[puzzle.game], next = node[move], now = chosen;
  rules.play(state, rules.unpack(+move));
  clack();
  marks = [];
  if (!next) return finish();
  message = helped ? "" : T("good");
  waiting = setTimeout(() => {
    waiting = null;
    if (now !== chosen) return;
    rules.play(state, rules.unpack(next[0]));
    clack();
    node = next[1];
    show();
    if (helped) waiting = setTimeout(() => { waiting = null; if (now === chosen) forward(Object.keys(node)[0]); }, 900);
  }, 700);
  show();
}
function finish() {
  done = true;
  message = T(helped ? "shown" : "done");
  if (!helped) {
    Sound.play("win", 300);
    const all = solved();
    all[data.day] = [...new Set([...(all[data.day] ?? []), puzzle.id])];
    store.set("solved", JSON.stringify(Object.fromEntries(Object.entries(all).sort().slice(-90))));
  }
  render(false);
}
function hint() {
  const { rules } = GAMES[puzzle.game], m = rules.unpack(+Object.keys(node)[0]);
  message = m.drop ? T("hintedDrop", T("name" + m.drop)) : T("hinted");
  marks = m.drop ? [] : [{ to: m.from, kind: "good" }];
  show();
}
function solution() {
  begin();
  helped = true;
  forward(Object.keys(node)[0]);
}
function show(redraw = false) {
  if (!board) return;
  if (redraw) { const { count } = state; state = { ...state, count: count + 1000 }; board.update(true); state.count = count; } // lets go of the piece
  board.update();
  const shogi = puzzle.game === "shogi", one = puzzle.moves === 1;
  const goal = shogi ? T(one ? "goalShogiOne" : "goalShogi", puzzle.moves * 2 - 1) : T(one ? "goalOne" : "goal", T("side" + GAMES[puzzle.game].rules.sideToMove(puzzle.state)), puzzle.moves);
  say.replaceChildren(h("p", { class: "status" }, message || goal), h("small", {}, (!done && !helped && board.small()) || (message ? goal : "")));
}
function render(fresh = true) {
  const W = wording(TEXT);
  document.title = `${W("title")} - Sam's Games`;
  board = null;
  const top = [h("h1", {}, W("title")), h("p", { class: "muted" }, W("intro"))];
  if (!data) return app.replaceChildren(...top);
  if (!data.puzzles) return app.replaceChildren(...top, h("p", { class: "notice" }, W(data.status === 404 ? "none" : "offline")));
  const mine = solved()[data.day] ?? [];
  const day = h("select", { id: "day", "aria-label": W("day"), onchange: (e) => load(e.target.value) }, data.days.map((d) => h("option", { value: d, selected: d === data.day }, new Date(d + "T12:00").toLocaleDateString(I18N.lang === "zh" ? "zh-TW" : I18N.lang, { month: "long", day: "numeric", weekday: "short" }))));
  const picks = h("div", { class: "panel picks" }, Object.keys(GAMES).map((g) => h("div", {}, h("h3", {}, TITLES[g][I18N.lang]), h("div", { class: "row" }, data.puzzles.filter((p) => p.game === g).map((p) =>
    h("button", { type: "button", "data-puzzle": p.id, class: mine.includes(p.id) ? "solved" : "", "aria-pressed": String(p === puzzle), onclick: () => { puzzle = p; begin(); app.querySelector(".game").scrollIntoView({ block: "start" }); } }, length(p), mine.includes(p.id) && h("span", { role: "img", "aria-label": W("solved") }, " ✓")))))));
  const at = data.puzzles.indexOf(puzzle), after = data.puzzles[at + 1];
  board = study(puzzle.game, ui);
  say = h("div", { class: "say", role: "status" });
  app.replaceChildren(...top, h("div", { class: "row spread" }, day, h("strong", { id: "streak" }, W("days", streak()))), picks,
    h("div", { class: "game chess" }, h("div", { class: "row spread oneline" }, h("strong", {}, `${TITLES[puzzle.game][I18N.lang]} · ${length(puzzle)}`), puzzle.game !== "chess" && pieceButton(() => render(false))),
      board.elements, say, h("div", { class: "row centre" }, !done && h("button", { type: "button", id: "hint", onclick: () => ui.mine() && hint() }, W("hint")), !done && h("button", { type: "button", id: "solution", onclick: solution }, W("solution")),
        h("button", { type: "button", id: "again", onclick: begin }, W("again")), after && h("button", { type: "button", id: "next", class: done ? "main" : "", onclick: () => { puzzle = after; begin(); } }, W("next")))),
    h("p", { class: "muted" }, W("about")));
  board.update(true);
  show();
}
window.addEventListener("langchange", () => { message = ""; render(false); });
render();
load();
