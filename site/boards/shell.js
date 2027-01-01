// The page around every board game: the menu, games on this device, online rooms, the players, the
// clock and the result. Online, the server applies the rules and this only shows the result.
//
// A game gives runGame():
//   id, TEXT          its folder name and its wording, from withCommon() in text.js
//   levels            the names of the computer's levels
//   rules             newRound(starter), play(state, move) and choose(state, level), as in its rules.js.
//                     choose can also return a promise
//   pause             optional: milliseconds before the computer starts to think
//   warm()            optional: work to do early, while the player looks at the board
//   badge(player, state)  a small picture of that player's piece
//   kind              optional: a class for the styles of related games
//   tools(ui)         optional: more buttons for the top of the game
//   build(ui)         makes the elements of the board
//   update(ui, still) brings them up to date with ui.game(). "still" means without movement
//   small(ui)         optional: a line of help under the status, or about how the round ended
// ui has T (words), game() (the state), mine() (whether this device may move), seat() (which player
// this device is, or null with two on one device), act(move), and hint(text) to explain why something can't be done.
import { codeFromLink, connection, h, storage } from "/assets/client.js";
import { openLobby, openSwitch } from "/assets/lobby.js";

export function runGame(def) {
const { TEXT, rules } = def;
const app = document.getElementById("app"), store = storage(def.id + "."), shared = storage("boards.");
let lang = I18N.lang;
let mode = null;     // null (the menu), computer, local or online
let level = null, solo = null; // a game on this device: { round, starter, score, ...the rules' own state }
let room = null, code = codeFromLink(), notice = "", copied = false;
let parts = null;    // the elements of the board on screen, kept so that only changes move
let thinking = null, clock = null;
let ahead = Infinity; // how far this device's clock is ahead of the server's. Late messages make it look larger, so the smallest seen is right

const T = (key, ...args) => TEXT[lang][key].replace(/\{(\d)\}/g, (_, i) => args[i]);
const savedName = () => shared.get("name") ?? storage("endless.").get("name") ?? storage("cards.").get("name") ?? "";
const enter = (at, name) => { code = at; net.connect({ t: "join", code: at, name, kind: def.id }); };
const lobby = openLobby("/boards/ws", {
  show: (r) => r.kind === def.id,
  describe: (r) => T("title") + (r.timer ? ` · ${T("clock")}` : ""),
  join(r) {
    const name = typedName();
    notice = name ? "" : "bad_name";
    if (name) return enter(r.code, name);
    render();
    document.getElementById("name").focus();
  },
});
const net = connection("/boards/ws", { message: receive, lost: render });
const game = () => (mode === "online" ? room?.game : solo);
const mine = () => { const g = game(); return !!g && g.winner === null && (me() === null || g.turn === me()); };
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
  if (m.t === "goto") { // the code belongs to another game
    sessionStorage.setItem("boards.enter", m.code);
    location.href = `/boards/${m.kind}/#${m.code}`;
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
    render();
    if (!room) m.code === "bad_name" ? document.getElementById("name")?.focus() : app.querySelector(".notice")?.scrollIntoView({ block: "center" });
    return;
  }
  if (m.t === "room") {
    const had = room?.game, myTurn = m.game?.winner === null && m.game.turn === m.you, begun = room && !had && m.game;
    if ((begun || (myTurn && !(had && had.winner === null && had.turn === room.you))) && navigator.vibrate) navigator.vibrate(40);
    const inPlace = mode === "online" && had && m.game && parts && !document.querySelector(".notice");
    room = m;
    mode = "online";
    notice = "";
    if (m.game) {
      if (m.game.review && m.game.count >= 10) rememberGame(m);
      ahead = Math.min(ahead, Date.now() - m.now);
      m.game.ends = m.game.deadline && m.game.deadline + ahead;
    }
    inPlace ? update() : render();
  }
}
// Chess, xiangqi and shogi games can be looked at again later. Keep their codes on this device.
function rememberGame(m) {
  let games = [];
  try { games = JSON.parse(shared.get("games") ?? "[]"); } catch {}
  if (games.some((g) => g.id === m.game.review)) return;
  games.unshift({ id: m.game.review, kind: def.id, names: m.seats.map((s) => s.name), you: m.you, when: Date.now() });
  shared.set("games", JSON.stringify(games.slice(0, 60)));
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
  solo = { round: 1, starter: 0, score: [0, 0], ...rules.newRound(0) };
  render();
  scrollTo(0, 0);
  if (level && def.warm) setTimeout(def.warm, 400);
}
function next() {
  if (mode === "online") return net.send({ t: "next" });
  if (solo.winner === null) return;
  const starter = 1 - solo.starter;
  Object.assign(solo, rules.newRound(starter), { round: solo.round + 1, starter });
  update();
  computerMove();
}
function act(m) {
  if (!mine()) return;
  parts.hint = "";
  if (mode === "online") return net.send({ ...m, t: "place" });
  move(m);
  computerMove();
}
function move(m) {
  if (!rules.play(solo, m)) return;
  if (solo.winner >= 0 && solo.winner !== null) solo.score[solo.winner]++;
  update();
}
const ui = { T, game, mine, act, seat: () => me(), hint(text) { if (parts) { parts.hint = text; update(); } } };
function computerMove() {
  if (mode !== "computer" || solo.winner !== null || solo.turn !== 1) return;
  const g = solo;
  const current = () => solo === g && mode === "computer";
  thinking = setTimeout(async () => {
    if (!current()) return;
    const m = await rules.choose(g, level);
    if (current()) move(m);
  }, def.pause ?? 700 + Math.random() * 400);
}

// --- Screens --------------------------------------------------------------------------------------------
function render() {
  document.title = `${T("title")} - Sam's Games`;
  const typed = [...app.querySelectorAll("input[type=text]")].map((i) => [i.id, i.value]), timed = document.getElementById("timed")?.checked;
  const opened = [...app.querySelectorAll("details[open]")].map((d) => d.id);
  parts = null;
  mode === null && net.state !== "elsewhere" ? lobby.start() : lobby.stop();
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
function typedName() {
  const value = document.getElementById("name").value.trim();
  if (value) shared.set("name", value);
  return value;
}
function menu() {
  const go = (m) => { notice = ""; net.connect(m); }, last = store.get("last");
  const online = h("div", { class: "panel" }, h("h2", {}, T("online")),
    h("label", {}, h("span", {}, T("yourName")), h("input", { type: "text", id: "name", maxlength: 16, autocomplete: "nickname", value: savedName() })),
    h("div", { class: "two" },
      h("form", { id: "joinform", onsubmit: (e) => { e.preventDefault(); notice = ""; enter(document.getElementById("code").value.trim().toUpperCase(), typedName()); } },
        h("label", {}, h("span", {}, T("code")), h("input", { type: "text", id: "code", maxlength: 5, autocomplete: "off", autocapitalize: "characters", spellcheck: "false", value: code })),
        h("button", { class: code ? "main" : "" }, T("join"))),
      h("div", {}, h("label", { class: "check" }, h("input", { type: "checkbox", id: "timed" }), h("span", {}, T("clock"))), h("p", { class: "muted" }, T("clockAbout")),
        h("button", { id: "create", class: code ? "" : "main", onclick: () => go({ t: "create", kind: def.id, name: typedName(), timer: document.getElementById("timed").checked }) }, T("create")))));
  const here = [
    h("div", { class: "panel" }, h("h2", {}, T("computer")), h("div", { class: "levels" }, def.levels.map((l) => h("button", { id: l, class: "main", onclick: () => begin("computer", l) }, T(l)))), h("p", { class: "muted" }, T("levels"))),
    h("div", { class: "panel" }, h("h2", {}, T("local")), h("p", { class: "muted" }, T("localAbout")), h("button", { id: "local", class: "main", onclick: () => begin("local") }, T("playLocal"))),
  ];
  return [
    h("h1", {}, T("title")), h("p", { class: "muted" }, T("intro")),
    ...(last && store.get("seat." + last) ? [h("p", {}, h("button", { id: "back", class: "main", onclick: () => { code = last; go({ t: "rejoin", code: last, token: store.get("seat." + last) }); } }, T("back", last)))] : []),
    ...(code ? [online, lobby.element, ...here] : [...here, online, lobby.element]), // someone with an invitation wants to join
    guide(),
  ];
}
function leave() {
  if (mode !== "online") goHome();
  else if (!room.game || confirm(T("leaveSure"))) net.send({ t: "leave" });
}
function waitingRoom() {
  return [h("div", { class: "panel" }, h("p", {}, T("waiting")), h("span", { class: "muted" }, T("code")), h("div", { class: "bigcode", id: "roomcode" }, room.code),
    room.timer && h("p", { class: "muted" }, T("clock")), openSwitch(room, net.send),
    h("div", { class: "row" }, h("button", { class: "main", onclick: copyLink }, T(copied ? "copied" : "share")), h("button", { id: "leave", onclick: leave }, T("leave")))), guide()];
}
function board() {
  parts = { hint: "" };
  parts.round = h("span", { class: "muted" });
  parts.players = [0, 1].map((p) => h("div", {}, h("span"), h("span", {}), h("span", { class: "score" })));
  parts.badges = [];
  parts.board = [def.build(ui)].flat();
  parts.clock = h("div", { class: "clock", "aria-hidden": "true" }, h("div"));
  parts.say = h("div", { class: "say", role: "status" });
  parts.next = h("button", { class: "main", id: "next", onclick: next }, T("next"));
  return [h("div", { class: `game ${def.kind ?? ""}` }, h("div", { class: "row spread" }, parts.round, h("div", { class: "row" }, def.tools?.(ui) ?? [], h("button", { id: "leave", onclick: leave }, T(mode === "online" ? "leave" : "menu")))),
    h("div", { class: "players" }, parts.players), parts.board, parts.clock, parts.say, h("div", { class: "row centre" }, parts.next), (parts.code = h("p", { class: "gamecode muted" }))), guide()];
}
function nameOf(p) {
  if (mode === "local") return T(p ? "o" : "x");
  if (p === me()) return T("you");
  return mode === "computer" ? T("robot") : room.seats[p].name;
}

// Brings the board on screen up to date, moving only what changed. "still" skips the movement.
function update(still = false) {
  if (!parts) return;
  const g = game(), over = g.winner !== null, myTurn = mine();
  parts.round.textContent = T("round", g.round);
  parts.players.forEach((e, p) => {
    e.className = `player ${p ? "ring" : "cross"}-side${!over && g.turn === p ? " turn" : ""}`;
    const badge = def.badge(p, g);
    if (badge !== parts.badges[p]) e.children[0].innerHTML = parts.badges[p] = badge;
    e.children[1].replaceChildren(h("b", {}, nameOf(p)), ...(mode === "online" && !room.seats[p].online ? [h("small", {}, T("offline"))] : []));
    e.children[2].textContent = g.score[p];
  });
  def.update(ui, still);
  const words = over ? g.winner < 0 ? T("draw") : (me() === null ? T("wins", nameOf(g.winner)) : T(g.winner === me() ? "youWin" : "youLose"))
    : mode === "computer" && g.turn === 1 ? T("thinking") : me() === g.turn ? T("yourTurn") : T("turn", nameOf(g.turn));
  const small = over ? (g.late ? T("late") : def.small?.(ui)) : (myTurn && parts.hint) || def.small?.(ui);
  const said = [h("p", { class: "status" }, words), h("small", {}, small || "")];
  if (parts.say.textContent !== said.map((e) => e.textContent).join("")) parts.say.replaceChildren(...said);
  parts.next.style.visibility = over ? "" : "hidden";
  const code = over && mode === "online" && g.count >= 10 && g.review;
  parts.code.replaceChildren(...(code ? [T("gameCode"), " ", h("a", { href: "/boards/review/#" + code }, code), h("br"), T("reviewLater")] : []));
  document.title = (mode === "online" && myTurn ? "● " : "") + `${T("title")} - Sam's Games`;
  tick();
}
function tick() {
  cancelAnimationFrame(clock);
  if (!parts) return;
  const g = game();
  parts.clock.style.display = mode === "online" && room.timer ? "" : "none";
  const left = g?.ends ? Math.max(0, g.ends - Date.now()) / g.limit : g?.winner === null ? 1 : 0;
  parts.clock.firstChild.style.transform = `scaleX(${left})`;
  if (g?.ends && left > 0) clock = requestAnimationFrame(tick);
}
function guide() {
  return h("details", { class: "panel", id: "guide" }, h("summary", {}, T("rules")), h("ul", {}, TEXT[lang].how.map((line) => h("li", {}, line))));
}

window.addEventListener("langchange", () => { lang = I18N.lang; render(); });
window.addEventListener("hashchange", () => { const c = codeFromLink(); if (c && c !== room?.code) location.reload(); });
// Sent here by the list of open rooms, or by the page of another game: go straight in.
const sent = sessionStorage.getItem("boards.enter");
sessionStorage.removeItem("boards.enter");
render();
if (code && store.get("seat." + code)) net.connect({ t: "rejoin", code, token: store.get("seat." + code) });
else if (code && sent === code && savedName()) enter(code, savedName());
}
