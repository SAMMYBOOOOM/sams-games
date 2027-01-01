// What the chess, xiangqi and shogi pages share: the board, picking up and moving pieces, captured pieces,
// and asking the computer player for a move. Everything around the board is in shell.js.
//
// Each game describes itself in its board.js, for runChess() in play-chess.js:
//   id, TEXT, rules
//   piece(type, side, { down, letters })  a picture. "down" is for pieces that face down the screen
//   lines                                 the picture of the empty board
//   king                                  the type of its king or general
//   hands                                 optional: the types of piece that can be held and dropped
//   become(type, move)                    optional: where a move can end in more than one piece, the type
//                                         it makes and the name of its wording
//   labels                                optional: { files, ranks }, written along the top and right
//   also(last, board)                     optional: a second piece that moved, { from, to }, as in castling
//   guide(T, letters)                     optional: pictures of the pieces for "How to play"
//   plain                                 optional: no choice between characters and letters
// boardFor() makes just the board, for the puzzle and review pages. There, ui can also have marks():
// a list of { from, to, kind } to draw as arrows, or as rings without "from".
import { h, storage } from "/assets/client.js";

const quiet = matchMedia("(prefers-reduced-motion: reduce)"), saved = storage("boards.");

export const lettersOn = () => (saved.get("pieces") ?? (I18N.lang === "en" ? "letters" : "characters")) === "letters";

// --- The computer player ------------------------------------------------------------------------------
let worker = null, asked = 0;
const wake = () => (worker ??= new Worker("/boards/thinker.js", { type: "module" }));
export const warm = (game) => { try { wake().postMessage({ game }); } catch {} };
export function think(game, state, level, ms) { // ms: at most this long
  return new Promise((resolve) => {
    const id = ++asked, here = () => import(`/boards/${game}/computer.js`).then((c) => resolve(c.choose(state, level, undefined, ms)));
    try {
      wake().onmessage = ({ data }) => { if (data.id === id) resolve(data.move); };
      worker.onerror = () => { worker = null; here(); }; // an old browser: think on the page instead
      worker.postMessage({ id, game, state, level, ms });
    } catch { here(); }
  });
}

export function boardFor({ id, rules, piece, lines, king, hands = [], labels = null, also = () => null, guide = null, plain = false, become = (type, m) => (m.promote ? [type + rules.UP, "promote"] : [type, "keep"]) }) {
  const { SPOTS, COLUMNS = 9, ROWS, sideOf, typeOf, sideToMove } = rules;
  let board, cells, trays, tools, shown, count, edges, flipped = false;
  let picked = null, asking = null; // picked: { from } or { drop }, and its moves
  const letters = lettersOn;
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
    if (ways.length > 1) { asking = ways; return ui.hint(""); }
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
    board.append(h("div", { class: "ask", role: "group", "aria-label": ui.T("promoteAsk") }, [...asking].sort((a, b) => b.promote - a.promote).map((m) => {
      const [now, words] = become(type, m);
      return h("button", { type: "button", "data-promote": String(m.promote), onclick: () => ui.act(m) }, h("span", { svg: draw(now, side) }), ui.T(words));
    })));
    board.querySelector(".ask button").focus();
  }

  // Slides the piece in a square there from where it was.
  function glide(cell, start, delay) {
    const to = cell.getBoundingClientRect(), x = start.x + start.width / 2 - to.x - to.width / 2, y = start.y + start.height / 2 - to.y - to.height / 2;
    cell.style.zIndex = 3;
    cell.firstChild.animate([{ transform: `translate(${x}px, ${y}px)` }, { transform: "none" }], { duration: 320, delay, fill: "backwards", easing: "ease-in-out" }).finished.catch(() => {}).then(() => { cell.style.zIndex = ""; });
  }
  // Arrows and rings over the board.
  function showMarks(list) {
    board.querySelector(".marks")?.remove();
    if (!list?.length) return;
    const xy = (i) => { const n = spot(i); return [(n % COLUMNS) * 10 + 5, Math.floor(n / COLUMNS) * 10 + 5]; };
    board.append(h("div", { class: "marks", svg: `<svg viewBox="0 0 ${COLUMNS * 10} ${ROWS * 10}" preserveAspectRatio="none" aria-hidden="true">${list.map(({ from, to, kind }) => {
      const [x, y] = xy(to);
      if (from === undefined || from === null) return `<circle class="${kind}" cx="${x}" cy="${y}" r="4.6"/>`;
      const [a, b] = xy(from), turn = Math.atan2(y - b, x - a), tip = (way, far) => `${x - Math.cos(turn + way) * far} ${y - Math.sin(turn + way) * far}`;
      return `<path class="${kind}" d="M${a} ${b}L${x} ${y}M${tip(0.5, 3.6)}L${x} ${y}L${tip(-0.5, 3.6)}"/>`;
    }).join("")}</svg>` }));
  }

  return {
    guide: guide && ((ui) => guide(ui.T, letters())),
    badge: (p, g) => piece(king, g ? sideOfPlayer(g, p) : p, { letters: letters(), down: false }),
    build(ui) {
      shown = Array(SPOTS).fill("");
      count = null;
      picked = asking = null;
      const me = below(ui);
      trays = (hands.length ? [0, 1] : []).map((p) => h("div", { class: "hand", "data-player": p, role: "group", "aria-label": ui.T(p === me ? "handBelow" : "handAbove") },
        hands.map((type) => h("button", { type: "button", "data-type": type, onclick: () => pressHand(ui, p, type) }, h("span"), h("small")))));
      cells = Array.from({ length: SPOTS }, (_, n) => h("button", { type: "button", onclick: () => press(ui, n) }));
      board = h("div", { class: `chess ${id}`, style: `--columns: ${COLUMNS}`, role: "group", "aria-label": ui.T("board") }, h("div", { class: "lines", svg: lines }), cells);
      edges = labels && ["files", "ranks"].map((k) => h("div", { class: k, "aria-hidden": "true", translate: "no" }, labels[k].map((t) => h("span", {}, t))));
      if (edges) board.firstChild.append(...edges);
      board.addEventListener("keydown", (e) => { if (e.key === "Escape" && picked) pick(ui, null); });
      return hands.length ? [trays[1 - me], board, trays[me]] : [board];
    },
    tools(ui) {
      tools = {
        declare: rules.canDeclare && h("button", { type: "button", id: "declare", onclick: () => ui.act({ declare: true }) }, ui.T("declare")),
        pieces: !plain && h("button", { type: "button", id: "pieces", onclick: () => { saved.set("pieces", letters() ? "characters" : "letters"); shown.fill(""); ui.hint(""); ui.restyle(); } }),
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
      const second = flew && !flew.drop && also(flew, g.board), begin = second && cells[spot(second.from)].getBoundingClientRect();
      count = g.count;
      const turned = sideOfPlayer(g, below(ui)) === 1;
      if (turned !== flipped) shown.fill("");
      flipped = turned;
      edges?.forEach((e) => e.classList.toggle("turned", flipped));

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
        b.setAttribute("aria-label", `${T("square", Math.floor(n / COLUMNS) + 1, (n % COLUMNS) + 1)}: ${p ? name(ui, p) : T("empty")}`);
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
      showMarks(ui.marks?.());
      board.classList.toggle("over", g.winner !== null);
      if (tools?.pieces) {
        tools.pieces.textContent = letters() ? "漢字" : "ABC";
        tools.pieces.setAttribute("aria-label", T(letters() ? "useCharacters" : "useLetters"));
      }
      if (tools) tools.resign.disabled = !mine;
      if (tools?.declare) tools.declare.style.display = mine && rules.canDeclare(g) ? "" : "none";
      if (flew) glide(cells[spot(flew.to)], start, 0);
      if (second) glide(cells[spot(second.to)], begin, 280); // the rook sets off as the king arrives
    },
  };
}
// The same button as in a game, for the other pages.
export const pieceButton = (done) => h("button", { type: "button", id: "pieces", onclick: () => { saved.set("pieces", lettersOn() ? "characters" : "letters"); done(); } }, lettersOn() ? "漢字" : "ABC");
