// The Endless Tic-Tac-Toe page. The rules are in rules.js. Online, the server applies them and this
// page only shows the result.
import { codeFromLink, connection, h, storage } from "/assets/client.js";
import { mark } from "./art.js";
import { canPlace, choose, leaving, newRound, place, solve } from "./rules.js";
import { TEXT } from "./text.js";

const app = document.getElementById("app"), store = storage("endless.");
let lang = I18N.lang;
let mode = null;     // null (the menu), computer, local or online
let level = null, solo = null; // a game on this device: { round, starter, score, ...the rules' own state }
let room = null, code = codeFromLink(), notice = "", copied = false;
let parts = null;    // the elements of the board on screen, kept so that only changes move
let thinking = null, clock = null;
let ahead = Infinity; // how far this device's clock is ahead of the server's. Late messages make it look larger, so the smallest seen is right

const T = (key, ...args) => TEXT[lang][key].replace(/\{(\d)\}/g, (_, i) => args[i]);
const net = connection("/boards/ws", { message: receive, lost: render });
const game = () => (mode === "online" ? room?.game : solo);
const me = () => (mode === "online" ? room.you : mode === "computer" ? 0 : null); // null: both players are here

// --- Online -------------------------------------------------------------------------------------------
function receive(m) {
  if (m.t === "seat") {
    ahead = Infinity;
    code = m.code;
    store.set("seat." + code, m.token);
    store.set("last", code);
    net.remember({ t: "rejoin", code, token: m.token });
    history.replaceState(null, "", "#" + code);
    return;
  }
  if (m.t === "bye") {
    if (m.why !== "elsewhere") return goHome();
    net.state = "elsewhere";
    return render();
  }
  if (m.t === "error") {
    if (m.code === "no_room" || m.code === "no_seat") {
      store.set("seat." + code, null);
      if (store.get("last") === code) store.set("last", null);
      return goHome(m.code);
    }
    if (!room) net.close();
    notice = ["not_your_turn", "bad_target", "wrong_phase"].includes(m.code) ? "" : m.code;
    return render();
  }
  if (m.t === "room") {
    const had = room?.game, mine = m.game?.winner === null && m.game.turn === m.you;
    if (mine && !(had && had.winner === null && had.turn === room.you) && navigator.vibrate) navigator.vibrate(40);
    const inPlace = mode === "online" && had && m.game && parts && !document.querySelector(".notice");
    room = m;
    mode = "online";
    notice = "";
    if (m.game) {
      ahead = Math.min(ahead, Date.now() - m.now);
      m.game.ends = m.game.deadline && m.game.deadline + ahead;
    }
    inPlace ? update() : render();
  }
}
function goHome(message = "") {
  net.close();
  if (room) { store.set("seat." + room.code, null); store.set("last", null); }
  clearTimeout(thinking);
  mode = room = solo = null;
  code = "";
  notice = message;
  history.replaceState(null, "", location.pathname);
  render();
}
async function copyLink() {
  const url = `${location.origin}${location.pathname}#${room.code}`;
  try { await navigator.clipboard.writeText(url); copied = true; } catch { window.prompt(T("share"), url); }
  render();
  setTimeout(() => { copied = false; if (room && !room.game) render(); }, 2000);
}

// --- Games on this device -------------------------------------------------------------------------------
function begin(newMode, newLevel = null) {
  mode = newMode;
  level = newLevel;
  notice = "";
  solo = { round: 1, starter: 0, score: [0, 0], ...newRound(0) };
  render();
  scrollTo(0, 0);
  if (level) setTimeout(solve, 400); // works out the positions while the player looks at the board
}
function next() {
  if (mode === "online") return net.send({ t: "next" });
  if (solo.winner === null) return;
  const starter = 1 - solo.starter;
  Object.assign(solo, newRound(starter), { round: solo.round + 1, starter });
  update();
  computerMove();
}
function press(cell) {
  const g = game();
  if (!g || g.winner !== null || (me() !== null && g.turn !== me())) return;
  if (!canPlace(g, cell)) {
    if (cell === leaving(g)) {
      parts.hint = T("taken");
      const b = parts.cells[cell];
      b.classList.remove("no");
      void b.offsetWidth;
      b.classList.add("no");
      update();
    }
    return;
  }
  parts.hint = "";
  if (mode === "online") return net.send({ t: "place", cell });
  move(cell);
  computerMove();
}
function move(cell) {
  place(solo, cell);
  if (solo.winner !== null) solo.score[solo.winner]++;
  update();
}
function computerMove() {
  if (mode !== "computer" || solo.winner !== null || solo.turn !== 1) return;
  const g = solo;
  thinking = setTimeout(() => { if (solo === g && mode === "computer") move(choose(g, level)); }, 700 + Math.random() * 400);
}

// --- Screens --------------------------------------------------------------------------------------------
function render() {
  document.title = `${T("title")} - Sam's Games`;
  const typed = [...app.querySelectorAll("input[type=text]")].map((i) => [i.id, i.value]), timed = document.getElementById("timed")?.checked;
  const opened = [...app.querySelectorAll("details[open]")].map((d) => d.id);
  parts = null;
  const top = [];
  if (mode === "online" && net.state === "lost") top.push(h("p", { class: "notice", role: "status" }, T("reconnecting")));
  if (notice) top.push(h("p", { class: "notice", role: "alert" }, TEXT[lang].errors[notice] ?? TEXT[lang].errors.other));
  const body = net.state === "elsewhere" ? [h("div", { class: "panel" }, h("p", {}, T("elsewhere")), h("button", { class: "main", onclick: () => { net.state = "idle"; net.connect(); } }, T("useHere")))]
    : mode === null ? menu() : mode === "online" && !room.game ? waitingRoom() : board();
  app.replaceChildren(...top, ...body);
  for (const [id, value] of typed) if (document.getElementById(id)) document.getElementById(id).value = value;
  if (timed && document.getElementById("timed")) document.getElementById("timed").checked = true;
  for (const id of opened) document.getElementById(id)?.setAttribute("open", "");
  if (parts) update(true);
}
function menu() {
  const go = (m) => { notice = ""; net.connect(m); }, last = store.get("last");
  const name = () => {
    const value = document.getElementById("name").value.trim();
    if (value) store.set("name", value);
    return value;
  };
  const online = h("div", { class: "panel" }, h("h2", {}, T("online")),
    h("label", {}, h("span", {}, T("yourName")), h("input", { type: "text", id: "name", maxlength: 16, autocomplete: "nickname", value: store.get("name") ?? storage("cards.").get("name") ?? "" })),
    h("div", { class: "two" },
      h("form", { id: "joinform", onsubmit: (e) => { e.preventDefault(); code = document.getElementById("code").value.trim().toUpperCase(); go({ t: "join", code, name: name() }); } },
        h("label", {}, h("span", {}, T("code")), h("input", { type: "text", id: "code", maxlength: 5, autocomplete: "off", autocapitalize: "characters", spellcheck: "false", value: code })),
        h("button", { class: code ? "main" : "" }, T("join"))),
      h("div", {}, h("label", { class: "check" }, h("input", { type: "checkbox", id: "timed" }), h("span", {}, T("clock"))), h("p", { class: "muted" }, T("clockAbout")),
        h("button", { id: "create", class: code ? "" : "main", onclick: () => go({ t: "create", name: name(), timer: document.getElementById("timed").checked }) }, T("create")))));
  const here = [
    h("div", { class: "panel" }, h("h2", {}, T("computer")), h("div", { class: "levels" }, ["easy", "medium", "perfect"].map((l) => h("button", { id: l, class: "main", onclick: () => begin("computer", l) }, T(l)))), h("p", { class: "muted" }, T("levels"))),
    h("div", { class: "panel" }, h("h2", {}, T("local")), h("p", { class: "muted" }, T("localAbout")), h("button", { id: "local", class: "main", onclick: () => begin("local") }, T("playLocal"))),
  ];
  return [
    h("h1", {}, T("title")), h("p", { class: "muted" }, T("intro")),
    ...(last && store.get("seat." + last) ? [h("p", {}, h("button", { id: "back", class: "main", onclick: () => { code = last; go({ t: "rejoin", code: last, token: store.get("seat." + last) }); } }, T("back", last)))] : []),
    ...(code ? [online, ...here] : [...here, online]), // someone with an invitation wants to join
    guide(),
  ];
}
function leave() {
  if (mode !== "online") goHome();
  else if (!room.game || confirm(T("leaveSure"))) net.send({ t: "leave" });
}
function waitingRoom() {
  return [h("div", { class: "panel" }, h("p", {}, T("waiting")), h("span", { class: "muted" }, T("code")), h("div", { class: "bigcode", id: "roomcode" }, room.code),
    room.timer && h("p", { class: "muted" }, T("clock")),
    h("div", { class: "row" }, h("button", { class: "main", onclick: copyLink }, T(copied ? "copied" : "share")), h("button", { id: "leave", onclick: leave }, T("leave")))), guide()];
}
function board() {
  parts = { shown: Array(9).fill(null), hint: "" };
  parts.round = h("span", { class: "muted" });
  parts.players = [0, 1].map((p) => h("div", {}, h("span", { svg: mark(p) }), h("span", {}), h("span", { class: "score" })));
  parts.cells = Array.from({ length: 9 }, (_, i) => h("button", { type: "button", onclick: () => press(i) }));
  parts.board = h("div", { class: "board", role: "group", "aria-label": T("board") }, parts.cells);
  parts.clock = h("div", { class: "clock", "aria-hidden": "true" }, h("div"));
  parts.say = h("div", { class: "say", role: "status" });
  parts.next = h("button", { class: "main", id: "next", onclick: next }, T("next"));
  return [h("div", { class: "game" }, h("div", { class: "row spread" }, parts.round, h("button", { id: "leave", onclick: leave }, T(mode === "online" ? "leave" : "menu"))),
    h("div", { class: "players" }, parts.players), parts.board, parts.clock, parts.say, h("div", { class: "row centre" }, parts.next)), guide()];
}
function nameOf(p) {
  if (mode === "local") return T(p ? "o" : "x");
  if (p === me()) return T("you");
  return mode === "computer" ? T("robot") : room.seats[p].name;
}

// Brings the board on screen up to date, moving only what changed. "still" skips the movement.
function update(still = false) {
  if (!parts) return;
  const g = game(), over = g.winner !== null, going = leaving(g), mine = !over && (me() === null || g.turn === me());
  parts.round.textContent = T("round", g.round);
  parts.players.forEach((e, p) => {
    e.className = `player ${p ? "ring" : "cross"}-side${!over && g.turn === p ? " turn" : ""}`;
    e.children[1].replaceChildren(h("b", {}, nameOf(p)), ...(mode === "online" && !room.seats[p].online ? [h("small", {}, T("offline"))] : []));
    e.children[2].textContent = g.score[p];
  });
  parts.cells.forEach((b, i) => {
    const owner = g.marks[0].includes(i) ? 0 : g.marks[1].includes(i) ? 1 : null, had = parts.shown[i];
    if (owner !== had) {
      if (had !== null && !still) {
        const ghost = b.firstChild;
        ghost.setAttribute("class", ghost.getAttribute("class").replace(/ (new|going)/g, "") + " gone");
        Object.assign(ghost.style, { left: b.offsetLeft + "px", top: b.offsetTop + "px", width: b.offsetWidth + "px" });
        parts.board.append(ghost);
        setTimeout(() => ghost.remove(), 450);
      }
      b.innerHTML = owner === null ? "" : mark(owner);
      if (owner !== null && !still) b.firstChild.classList.add("new");
      parts.shown[i] = owner;
    }
    b.firstChild?.classList.toggle("going", i === going);
    b.classList.toggle("won", !!g.line?.includes(i));
    b.setAttribute("aria-disabled", String(!mine || !canPlace(g, i)));
    b.setAttribute("aria-label", `${T("square", Math.floor(i / 3) + 1, (i % 3) + 1)}: ${T(owner === null ? "empty" : owner ? "o" : "x")}`);
  });
  parts.board.classList.toggle("over", over);
  parts.board.querySelector(".strike")?.remove();
  if (g.line) {
    const at = (c) => `${17.6 + (c % 3) * 32.4} ${17.6 + Math.floor(c / 3) * 32.4}`;
    parts.board.append(h("div", { svg: `<svg class="strike" viewBox="0 0 100 100" aria-hidden="true"><path pathLength="1" d="M${at(g.line[0])}L${at(g.line[2])}"/></svg>` }).firstChild);
  }
  const words = over ? (me() === null ? T("wins", nameOf(g.winner)) : T(g.winner === me() ? "youWin" : "youLose"))
    : mode === "computer" && g.turn === 1 ? T("thinking") : me() === g.turn ? T("yourTurn") : T("turn", nameOf(g.turn));
  const small = over ? g.late && T("late") : (mine && parts.hint) || (going !== null && T("fades"));
  const said = [h("p", { class: "status" }, words), h("small", {}, small || "")];
  if (parts.say.textContent !== said.map((e) => e.textContent).join("")) parts.say.replaceChildren(...said);
  parts.next.style.visibility = over ? "" : "hidden";
  document.title = (mode === "online" && mine ? "● " : "") + `${T("title")} - Sam's Games`;
  tick();
}
function tick() {
  cancelAnimationFrame(clock);
  if (!parts) return;
  const g = game();
  parts.clock.style.visibility = mode === "online" && room.timer ? "" : "hidden";
  const left = g?.ends ? Math.max(0, g.ends - Date.now()) / g.limit : g?.winner === null ? 1 : 0;
  parts.clock.firstChild.style.transform = `scaleX(${left})`;
  if (g?.ends && left > 0) clock = requestAnimationFrame(tick);
}
function guide() {
  return h("details", { class: "panel", id: "guide" }, h("summary", {}, T("rules")), h("ul", {}, TEXT[lang].how.map((line) => h("li", {}, line))));
}

window.addEventListener("langchange", () => { lang = I18N.lang; render(); });
window.addEventListener("hashchange", () => { const c = codeFromLink(); if (c && c !== room?.code) location.reload(); });
render();
if (code && store.get("seat." + code)) net.connect({ t: "rejoin", code, token: store.get("seat." + code) });
