// What the xiangqi and shogi pages share: the board, picking up and moving pieces, captured pieces,
// and asking the computer player for a move. Everything around the board is in shell.js.
//
// A game gives runChess():
//   id, TEXT, rules
//   piece(type, side, { down, letters })  a picture. "down" is for pieces that face down the screen
//   lines                                 the picture of the empty board
//   king                                  the type of its king or general
//   hands                                 optional: the types of piece that can be held and dropped
import { h, storage } from "/assets/client.js";
import { runGame } from "./shell.js";

const quiet = matchMedia("(prefers-reduced-motion: reduce)"), saved = storage("boards.");

// --- The computer player ------------------------------------------------------------------------------
let worker = null, asked = 0;
const start = () => (worker ??= new Worker("/boards/thinker.js", { type: "module" }));
function think(game, state, level) {
  return new Promise((resolve) => {
    const id = ++asked, here = () => import(`/boards/${game}/computer.js`).then((c) => resolve(c.choose(state, level)));
    try {
      start().onmessage = ({ data }) => { if (data.id === id) resolve(data.move); };
      worker.onerror = () => { worker = null; here(); }; // an old browser: think on the page instead
      worker.postMessage({ id, game, state, level });
    } catch { here(); }
  });
}

export function runChess({ id, TEXT, rules, piece, lines, king, hands = [] }) {
  const { SPOTS, ROWS, sideOf, typeOf, sideToMove } = rules;
  let board, cells, trays, tools, shown, count, flipped = false;
  let picked = null, asking = null; // picked: { from } or { drop }, and its moves
  const letters = () => (saved.get("pieces") ?? (I18N.lang === "en" ? "letters" : "characters")) === "letters";
  const sideOfPlayer = (g, p) => (p === g.first ? 0 : 1);
  const below = (ui) => ui.seat() ?? 0; // the player at the bottom of the screen
  const spot = (n) => (flipped ? SPOTS - 1 - n : n); // from a place on the screen to one on the board, or back
  const draw = (type, side) => piece(type, side, { down: side !== +flipped, letters: letters() });
  const name = (ui, p) => `${ui.T("side" + sideOf(p))}, ${ui.T("name" + typeOf(p))}`;

  function pick(ui, what) {
    const g = ui.game();
    picked = what && { ...what, at: g.count, moves: what.drop ? rules.dropsOf(g, what.drop) : rules.movesFrom(g, what.from) };
    asking = null;
    ui.hint(picked && !picked.moves.length ? ui.T(g.check ? "stillCheck" : "noMoves") : "");
  }
  function press(ui, n) {
    if (!ui.mine()) return;
    const g = ui.game(), i = spot(n), p = g.board[i];
    if (asking) return pick(ui, null);
    if (picked?.from === i) return pick(ui, null);
    const ways = picked?.moves.filter((m) => m.to === i) ?? [];
    if (ways.length === 2) { asking = ways; return ui.hint(""); }
    if (ways.length) return ui.act(ways[0]);
    if (p && sideOf(p) === sideToMove(g)) return pick(ui, { from: i });
    ui.hint(ui.T(picked ? "notThere" : "choosePiece"));
  }
  function pressHand(ui, player, type) {
    const g = ui.game();
    if (ui.mine() && g.turn === player && g.hands[sideToMove(g)][type]) pick(ui, picked?.drop === type ? null : { drop: type });
  }
  function showQuestion(ui) {
    board.querySelector(".ask")?.remove();
    if (!asking) return;
    const from = ui.game().board[picked.from], side = sideOf(from), type = typeOf(from);
    board.append(h("div", { class: "ask", role: "group", "aria-label": ui.T("promoteAsk") }, [...asking].sort((a, b) => b.promote - a.promote).map((m) =>
      h("button", { type: "button", "data-promote": String(m.promote), onclick: () => ui.act(m) }, h("span", { svg: draw(type + (m.promote ? rules.UP : 0), side) }), ui.T(m.promote ? "promote" : "keep")))));
    board.querySelector(".ask button").focus();
  }

  runGame({
    id, TEXT, levels: ["easy", "medium", "hard"], kind: "chess", pause: 250,
    rules: { ...rules, choose: (s, level) => think(id, s, level) },
    warm() { try { start().postMessage({ game: id }); } catch {} },
    badge: (p, g) => piece(king, g ? sideOfPlayer(g, p) : p, { letters: letters(), down: false }),
    build(ui) {
      shown = Array(SPOTS).fill("");
      count = null;
      picked = asking = null;
      const me = below(ui);
      trays = (hands.length ? [0, 1] : []).map((p) => h("div", { class: "hand", "data-player": p, role: "group", "aria-label": ui.T(p === me ? "handBelow" : "handAbove") },
        hands.map((type) => h("button", { type: "button", "data-type": type, onclick: () => pressHand(ui, p, type) }, h("span"), h("small")))));
      cells = Array.from({ length: SPOTS }, (_, n) => h("button", { type: "button", onclick: () => press(ui, n) }));
      board = h("div", { class: `chess ${id}`, role: "group", "aria-label": ui.T("board") }, h("div", { class: "lines", svg: lines }), cells);
      board.addEventListener("keydown", (e) => { if (e.key === "Escape" && picked) pick(ui, null); });
      return hands.length ? [trays[1 - me], board, trays[me]] : [board];
    },
    tools(ui) {
      tools = {
        declare: rules.canDeclare && h("button", { type: "button", id: "declare", onclick: () => ui.act({ declare: true }) }, ui.T("declare")),
        pieces: h("button", { type: "button", id: "pieces", onclick: () => { saved.set("pieces", letters() ? "characters" : "letters"); shown.fill(""); ui.hint(""); } }),
        resign: h("button", { type: "button", id: "resign", onclick: () => { if (ui.mine() && confirm(ui.T("resignSure"))) ui.act({ resign: true }); } }, ui.T("resign")),
      };
      return Object.values(tools).filter(Boolean);
    },
    small(ui) {
      const g = ui.game();
      if (g.winner !== null) return g.ended && ui.T("end_" + g.ended);
      if (asking) return ui.T("promoteAsk");
      if (picked) { const type = picked.drop ?? typeOf(g.board[picked.from]); return `${ui.T("name" + type)}${I18N.lang === "en" ? ": " : "："}${ui.T("how" + type)}`; }
      return g.check && ui.T("inCheck");
    },
    update(ui, still) {
      const g = ui.game(), mine = ui.mine(), { T } = ui;
      if (picked && (!mine || g.count !== picked.at)) picked = asking = null;
      // Where the piece that has just moved came from, measured before anything changes.
      const flew = !still && !quiet.matches && g.last && g.count === count + 1 ? g.last : null;
      const mover = trays[1 - g.turn];
      const start = flew && (flew.drop ? mover.querySelector(`[data-type="${flew.drop}"]`) : cells[spot(flew.from)]).getBoundingClientRect();
      count = g.count;
      const turned = sideOfPlayer(g, below(ui)) === 1;
      if (turned !== flipped) shown.fill("");
      flipped = turned;

      const checked = g.check ? g.board.indexOf(king + sideToMove(g) * rules.SIDE) : -1;
      cells.forEach((b, n) => {
        const i = spot(n), p = g.board[i], key = p ? String(p) : "";
        if (key !== shown[n]) { b.innerHTML = p ? draw(typeOf(p), sideOf(p)) : ""; shown[n] = key; }
        else if (!p && b.firstChild) b.replaceChildren();
        const can = !!picked && picked.moves.some((m) => m.to === i), own = mine && p && sideOf(p) === sideToMove(g);
        b.classList.toggle("can", can);
        b.classList.toggle("take", can && !!p);
        b.classList.toggle("picked", picked?.from === i);
        b.classList.toggle("last", !!g.last && (g.last.to === i || g.last.from === i));
        b.classList.toggle("danger", checked === i);
        b.setAttribute("aria-disabled", String(!can && !own));
        b.setAttribute("aria-label", `${T("square", Math.floor(n / 9) + 1, (n % 9) + 1)}: ${p ? name(ui, p) : T("empty")}`);
      });
      trays.forEach((tray, p) => {
        const side = sideOfPlayer(g, p), may = mine && g.turn === p;
        for (const b of tray.children) {
          const type = +b.dataset.type, n = g.hands[side][type], key = `${side}${flipped}${letters()}`;
          if (b.dataset.key !== key) { b.firstChild.innerHTML = draw(type, side); b.dataset.key = key; }
          b.lastChild.textContent = n > 1 ? n : "";
          b.classList.toggle("none", !n);
          b.classList.toggle("picked", may && picked?.drop === type);
          b.setAttribute("aria-disabled", String(!may || !n));
          b.setAttribute("aria-label", `${T("name" + type)}: ${n}`);
        }
      });
      showQuestion(ui);
      board.classList.toggle("over", g.winner !== null);
      tools.pieces.textContent = letters() ? "漢字" : "ABC";
      tools.pieces.setAttribute("aria-label", T(letters() ? "useCharacters" : "useLetters"));
      tools.resign.disabled = !mine;
      if (tools.declare) tools.declare.style.display = mine && rules.canDeclare(g) ? "" : "none";
      if (flew) {
        const cell = cells[spot(flew.to)], to = cell.getBoundingClientRect();
        const x = start.x + start.width / 2 - to.x - to.width / 2, y = start.y + start.height / 2 - to.y - to.height / 2;
        cell.style.zIndex = 3;
        cell.firstChild.animate([{ transform: `translate(${x}px, ${y}px)` }, { transform: "none" }], { duration: 260, easing: "ease-in-out" }).finished.catch(() => {}).then(() => { cell.style.zIndex = ""; });
      }
    },
  });
}
