// The page around every board game: the menu, games on this device, online rooms, the players, the
// clock and the result. Online, the server applies the rules and this only shows the result.
//
// A game gives runGame():
//   id, TEXT          its folder name and its wording, from withCommon() in text.js
//   levels            the names of the computer's levels
//   rules             newRound(starter), play(state, move) and choose(state, level), as in its rules.js.
//                     choose can also return a promise, and is told its milliseconds if there is a chess clock
//   pause             optional: milliseconds before the computer starts to think
//   warm()            optional: work to do early, while the player looks at the board
//   badge(player, state)  a small picture of that player's piece
//   kind              optional: a class for the styles of related games
//   tools(ui)         optional: more buttons for the top of the game
//   clocks            optional: true for chess clocks, and for taking moves back. The states need count
//   hint(state)       optional: a promise of a good move for the player to move
//   guide(ui)         optional: pictures for "How to play"
//   build(ui)         makes the elements of the board
//   update(ui, still) brings them up to date with ui.game(). "still" means without movement
//   sound             the sound of a move: a name from /assets/sound.js, or sound(state, before) which returns one or a list.
//                     Without it, pieces sound like wood, and taking one is heard
//   options           optional: { value(), panel() }, choices for a new game. newRound() is given them after the starter
//   status(ui)        optional: the words under the board, instead of whose turn it is
//   small(ui)         optional: a line of help under the status, or about how the round ended
// Rules can also have canAct(state, player), for games where it isn't simply one player's turn, with
// actor(state), whose go it is on a shared device; and untimed(state), for when the clock waits.
// ui has T (words), game() (the state), mine() (whether this device may move), seat() (which player
// this device is, or null with two on one device), act(move), hint(text) to explain why something can't be
// done, marks() (arrows to draw over the board), and restyle() for when the pieces look different.
import { familyTabs, codeFromLink, connection, h, storage } from "/assets/client.js";
import { openLobby, openSwitch } from "/assets/lobby.js";
import { LEAST, MOST, MOST_ADDED, PRESETS, fullClocks, readTime, stop, winnerOnTime } from "./clock.js";
import { PICTURES } from "./pictures.js";
import { ABOUT, FAMILIES, SHORT, TITLES } from "./text.js";

export function runGame(def) {
const { TEXT, rules } = def;
const app = document.getElementById("app"), store = storage(def.id + "."), shared = storage("boards.");
let lang = I18N.lang;
let mode = null;     // null (the menu), computer, local or online
let level = null, solo = null; // a game on this device: { round, starter, score, ...the rules' own state }
let room = null, code = codeFromLink(), notice = "", copied = false;
let parts = null;    // the elements of the board on screen, kept so that only changes move
let thinking = null, clock = null, asked = 0;
let heard = null; // the last position a sound was made for
let past = []; // a game on this device: how it was before each move, for taking them back
const family = FAMILIES.find((f) => f.includes(def.id)) ?? [def.id];
let ahead = Infinity; // how far this device's clock is ahead of the server's. Late messages make it look larger, so the smallest seen is right

const T = (key, ...args) => TEXT[lang][key].replace(/\{(\d)\}/g, (_, i) => args[i]);
const savedName = () => shared.get("name") ?? storage("endless.").get("name") ?? storage("cards.").get("name") ?? "";
const enter = (at, name) => { code = at; net.connect({ t: "join", code: at, name, kind: def.id }); };
const lobby = openLobby("/boards/ws", {
  show: (r) => family.includes(r.kind),
  describe: (r) => [TITLES[r.kind][lang], r.timer && timeName(r.time)].filter(Boolean).join(" · "),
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
const canAct = (g, p) => (rules.canAct ? rules.canAct(g, p) : g.winner === null && g.turn === p);
const mine = () => { const g = game(); return !!g && g.winner === null && (me() === null || canAct(g, me())); };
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
    const had = room?.game, myTurn = m.game?.winner === null && canAct(m.game, m.you), begun = room && !had && m.game;
    if ((begun || (myTurn && !(had && canAct(had, room.you)))) && navigator.vibrate) navigator.vibrate(40);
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
  asked++;
  mode = room = solo = heard = null;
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
  solo = { round: 1, starter: 0, score: [0, 0], options: def.options?.value() };
  deal(0);
  render();
  computerMove();
  scrollTo(0, 0);
  if (level && def.warm) setTimeout(def.warm, 400);
}
function deal(starter) {
  asked++;
  past = [];
  const time = def.clocks ? chosenTime() : null, total = time?.base ? time : null;
  Object.assign(solo, rules.newRound(starter, solo.options), { time: total, clocks: fullClocks(total), limit: time?.move, deadline: null, ends: null, late: false });
}
function next() {
  if (mode === "online") return net.send({ t: "next" });
  if (solo.winner === null) return;
  const starter = 1 - solo.starter;
  Object.assign(solo, { round: solo.round + 1, starter });
  deal(starter);
  update();
  computerMove();
}
function act(m) {
  if (!mine()) return;
  parts.hint = "";
  parts.marks = [];
  if (mode === "online") return net.send({ ...m, t: "place" });
  move(m, me() ?? undefined);
  computerMove();
}
function move(m, player) {
  const mover = solo.turn, before = def.clocks && structuredClone(solo);
  if (!rules.play(solo, m, player)) return;
  if (before) past.push(before);
  stop(solo, solo.time, mover, Date.now(), solo.winner === null);
  startClock();
  if (solo.winner >= 0 && solo.winner !== null) solo.score[solo.winner]++;
  update();
}
// The clock starts after the first move, as it does online.
function startClock() {
  const runs = solo.winner === null && solo.count > 0 && (solo.clocks || solo.limit);
  solo.deadline = solo.ends = runs ? Date.now() + (solo.clocks ? solo.clocks[solo.turn] : solo.limit) : null;
}
function outOfTime() {
  stop(solo, solo.time, solo.turn, Date.now(), false);
  solo.winner = winnerOnTime(solo, rules);
  Object.assign(solo, { late: true, ends: null });
  asked++;
  if (solo.winner >= 0) solo.score[solo.winner]++;
  update();
}
// Against the computer, back to this player's last turn. With two players, back one move.
const canUndo = () => mode !== "online" && !solo.late && past.some((g) => mode === "local" || g.turn === 0);
function undo() {
  if (!canUndo()) return;
  clearTimeout(thinking);
  asked++;
  let was = past.pop();
  while (mode === "computer" && was.turn !== 0) was = past.pop();
  Object.assign(solo, was);
  startClock();
  Object.assign(parts, { hint: "", marks: [] });
  update();
}
async function help() {
  if (!mine() || mode === "online" || parts.helping) return;
  const g = solo, now = ++asked, on = parts;
  Object.assign(on, { hint: T("hinting"), marks: [], helping: true });
  update();
  const m = await def.hint(g);
  on.helping = false;
  if (parts !== on) return;
  if (solo !== g || now !== asked || !mine() || on.hint !== T("hinting")) { if (on.hint === T("hinting")) on.hint = ""; return update(); }
  on.marks = m.declare ? [] : [{ from: m.drop ? null : m.from, to: m.to, kind: "good" }];
  on.hint = m.declare ? T("hintedClaim") : m.drop ? T("hintedDrop", T("name" + m.drop)) : T(m.promote === true ? "hintedPromote" : "hinted");
  update();
}
const ui = { T, game, mine, act, seat: () => me(), online: () => mode === "online", nameOf: (p) => nameOf(p), hint(text) { if (parts) { parts.hint = text; update(); } }, marks: () => parts?.marks ?? [],
  restyle() { const old = document.getElementById("guide"), now = guide(); now.open = old.open; old.replaceWith(now); } };
function computerMove() {
  if (mode !== "computer" || solo.winner !== null || !canAct(solo, 1)) return;
  const g = solo, now = ++asked;
  const current = () => solo === g && mode === "computer" && now === asked;
  const ms = g.clocks && Math.max(60, g.clocks[1] / 25 + g.time.inc * 500); // on a chess clock, it must not use its time up
  thinking = setTimeout(async () => {
    if (!current()) return;
    const m = await rules.choose(g, level, ...(ms ? [ms] : []));
    if (current()) { move(m, 1); computerMove(); } // some moves leave it its turn
  }, ms ? Math.min(def.pause, ms) : def.pause ?? 700 + Math.random() * 400);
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
// --- Chess clocks ---------------------------------------------------------------------------------------
// The choice is remembered as "none", "move" (60 seconds a move), "300+3", or "custom" with its own numbers.
const length = (s) => T("minutes", +(s / 60).toFixed(1)), timeName = (time) => (!time ? T("clock") : time.inc ? T("minutesMore", +(time.base / 60).toFixed(1), time.inc) : length(time.base));
const custom = () => [+(store.get("minutes") ?? 20), +(store.get("added") ?? 10)];
function chosenTime() {
  const key = store.get("time") ?? "none";
  if (key === "none") return null;
  if (key === "move") return { move: 60000 };
  const [base, inc] = key === "custom" ? [custom()[0] * 60, custom()[1]] : key.split("+").map(Number);
  return readTime({ base, inc });
}
function timePanel() {
  const now = store.get("time") ?? "none", option = (key, words) => h("option", { value: key, selected: key === now }, words);
  const number = (id, key, value, least, most, step, words) => h("label", {}, h("span", {}, T(words)), h("input", { type: "number", id, min: least, max: most, step, value, inputmode: "decimal", onchange: (e) => {
    const n = Math.min(most, Math.max(least, Math.round((+e.target.value || 0) / step) * step));
    e.target.value = n;
    store.set(key, n);
  } }));
  const own = h("div", { class: "two", id: "custom", hidden: now !== "custom" }, number("minutes", "minutes", custom()[0], LEAST / 60, MOST / 60, 0.5, "customMinutes"), number("added", "added", custom()[1], 0, MOST_ADDED, 1, "customMore"));
  return h("div", { class: "panel" }, h("h2", { id: "timelabel" }, T("time")),
    h("select", { id: "time", "aria-labelledby": "timelabel", onchange: (e) => { store.set("time", e.target.value); own.hidden = e.target.value !== "custom"; } }, option("none", T("t_none")), option("move", T("t_move")),
      Object.entries(PRESETS).map(([name, list]) => h("optgroup", { label: T("t_" + name) }, list.map(([base, inc]) => option(`${base}+${inc}`, `${T("t_" + name)} · ${timeName({ base, inc })}`)))), option("custom", T("t_custom"))),
    own, h("p", { class: "muted" }, T("timeAbout")));
}
const clockText = (ms) => (ms >= 20000 ? `${Math.floor(Math.ceil(ms / 1000) / 60)}:${String(Math.ceil(ms / 1000) % 60).padStart(2, "0")}` : (Math.ceil(ms / 100) / 10).toFixed(1));
function typedName() {
  const value = document.getElementById("name").value.trim();
  if (value) shared.set("name", value);
  return value;
}
function menu() {
  const create = () => {
    const time = def.clocks && chosenTime();
    go({ t: "create", kind: def.id, name: typedName(), options: def.options?.value(), timer: def.clocks ? !!time : document.getElementById("timed").checked, ...(time?.base ? { time } : {}) });
  };
  const go = (m) => { notice = ""; net.connect(m); }, last = store.get("last");
  const online = h("div", { class: "panel" }, h("h2", {}, T("online")),
    h("label", {}, h("span", {}, T("yourName")), h("input", { type: "text", id: "name", maxlength: 16, autocomplete: "nickname", value: savedName() })),
    h("div", { class: "two" },
      h("form", { id: "joinform", onsubmit: (e) => { e.preventDefault(); notice = ""; enter(document.getElementById("code").value.trim().toUpperCase(), typedName()); } },
        h("label", {}, h("span", {}, T("code")), h("input", { type: "text", id: "code", maxlength: 5, autocomplete: "off", autocapitalize: "characters", spellcheck: "false", value: code })),
        h("button", { class: code ? "main" : "" }, T("join"))),
      h("div", {}, !def.clocks && [h("label", { class: "check" }, h("input", { type: "checkbox", id: "timed" }), h("span", {}, T("clock"))), h("p", { class: "muted" }, T("clockAbout"))],
        h("button", { id: "create", class: code ? "" : "main", onclick: create }, T("create")))));
  const here = [
    h("div", { class: "panel" }, h("h2", {}, T("computer")), h("div", { class: "levels" }, def.levels.map((l) => h("button", { id: l, class: "main", onclick: () => begin("computer", l) }, T(l)))), h("p", { class: "muted" }, T("levels"))),
    h("div", { class: "panel" }, h("h2", {}, T("local")), h("p", { class: "muted" }, T("localAbout")), h("button", { id: "local", class: "main", onclick: () => begin("local") }, T("playLocal"))),
  ];
  return [
    h("h1", {}, T("title")),
    ...(family.length > 1 ? [familyTabs(family.map((id) => ({ href: `/boards/${id}/`, here: id === def.id, picture: PICTURES[id](), title: SHORT[id][lang], about: ABOUT[id][lang] })))] : []),
    h("p", { class: "muted" }, T("intro")), ...(def.clocks ? [timePanel()] : []), ...(def.options ? [def.options.panel()] : []),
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
    room.timer && h("p", { class: "muted" }, timeName(room.time)), openSwitch(room, net.send),
    h("div", { class: "row" }, h("button", { class: "main", onclick: copyLink }, T(copied ? "copied" : "share")), h("button", { id: "leave", onclick: leave }, T("leave")))), guide()];
}
function board() {
  parts = { hint: "", marks: [] };
  parts.round = h("span", { class: "muted" });
  parts.players = [0, 1].map((p) => h("div", {}, h("span"), h("span", {}), h("span", { class: "score" })));
  parts.badges = [];
  parts.times = [0, 1].map(() => h("span", { class: "time" }));
  parts.board = [def.build(ui)].flat();
  parts.clock = h("div", { class: "clock", "aria-hidden": "true" }, h("div"));
  parts.say = h("div", { class: "say", role: "status" });
  parts.next = h("button", { class: "main", id: "next", onclick: next }, T("next"));
  const button = (id, words, onclick, main) => h("button", { type: "button", id, class: main ? "main" : "", onclick }, T(words));
  parts.extra = !def.clocks ? {} : mode === "online" ? {
    askundo: button("askundo", "askUndo", () => net.send({ t: "ask", what: "undo" })), askdraw: button("askdraw", "askDraw", () => net.send({ t: "ask", what: "draw" })),
    yes: button("yes", "yes", () => net.send({ t: "answer", what: room.game.ask?.what, yes: true }), true), no: button("no", "no", () => net.send({ t: "answer", what: room.game.ask?.what, yes: false })),
  } : { undo: button("undo", "undo", undo), hint: button("hint", "hint", help) };
  return [h("div", { class: `game ${def.kind ?? ""}` }, h("div", { class: "row spread" }, parts.round, h("div", { class: "row" }, def.tools?.(ui) ?? [], h("button", { id: "leave", onclick: leave }, T(mode === "online" ? "leave" : "menu")))),
    h("div", { class: "players" }, parts.players), parts.board, parts.clock, parts.say, h("div", { class: "row centre" }, Object.values(parts.extra), parts.next), (parts.code = h("p", { class: "gamecode muted" }))), guide()];
}
function nameOf(p) {
  if (mode === "local") return T(p ? "o" : "x");
  if (p === me()) return T("you");
  return mode === "computer" ? T("robot") : room.seats[p].name;
}

// A move, a check, and how the round ended. Nothing is heard on joining or on coming back to a game.
function listen(g) {
  const place = JSON.stringify([g.marks, g.cells, g.dolls, g.board, g.count, g.heard]), old = heard;
  heard = { game: room?.code ?? solo, round: g.round, place, winner: g.winner, turn: g.turn, state: structuredClone(g) };
  if (!old || old.game !== heard.game) return;
  const on = mode === "online", again = old.round !== g.round;
  if (old.place !== place && !again) {
    const made = typeof def.sound === "function" ? def.sound(g, old.state) : g.last?.taken ? "take" : def.sound ?? "wood";
    [made].flat().forEach((name, i) => Sound.play(name, i * 260));
  }
  if (g.winner !== null && old.winner === null) return Sound.play(g.winner < 0 ? "turn" : me() === null || g.winner === me() ? "win" : "lose", 650);
  if (g.check && old.place !== place) return Sound.play("check", 200);
  if (on && canAct(g, me()) && (!canAct(old.state, me()) || again)) Sound.play("turn", 450);
}
// Brings the board on screen up to date, moving only what changed. "still" skips the movement.
function update(still = false) {
  if (!parts) return;
  const g = game(), over = g.winner !== null, myTurn = mine();
  parts.round.textContent = T("round", g.round);
  parts.players.forEach((e, p) => {
    e.className = `player ${p ? "ring" : "cross"}-side${canAct(g, p) ? " turn" : ""}`;
    const badge = def.badge(p, g);
    if (badge !== parts.badges[p]) e.children[0].innerHTML = parts.badges[p] = badge;
    e.children[1].replaceChildren(h("b", {}, nameOf(p)), ...(mode === "online" && !room.seats[p].online ? [h("small", {}, T("offline"))] : []), ...(g.clocks ? [parts.times[p]] : []));
    e.children[2].textContent = g.score[p];
  });
  def.update(ui, still);
  listen(g);
  const words = def.status?.(ui) || (over ? g.winner < 0 ? T("draw") : (me() === null ? T("wins", nameOf(g.winner)) : T(g.winner === me() ? "youWin" : "youLose"))
    : mode === "computer" && g.turn === 1 ? T("thinking") : me() === g.turn ? T("yourTurn") : T("turn", nameOf(g.turn)));
  const ask = !over && g.ask, asking = ask && (ask.from === me() ? T("asked") : T(ask.what === "undo" ? "asksUndo" : "asksDraw", nameOf(ask.from)));
  const small = over ? (g.late ? T(g.winner < 0 ? "lateDraw" : "late") : def.small?.(ui)) : asking || (myTurn && parts.hint) || def.small?.(ui) || (g.refused?.includes(me()) && T("declined"));
  const said = [h("p", { class: "status" }, words), h("small", {}, small || "")];
  if (parts.say.textContent !== said.map((e) => e.textContent).join("")) parts.say.replaceChildren(...said);
  parts.next.style.visibility = over ? "" : "hidden";
  const shows = (id, yes) => { if (parts.extra[id]) parts.extra[id].hidden = !yes; }, free = !over && !ask && !g.refused?.includes(me());
  if (def.clocks) parts.next.hidden = !over;
  shows("undo", mode !== "online" && canUndo());
  shows("hint", !over);
  if (parts.extra.hint) parts.extra.hint.disabled = !myTurn || !!parts.helping;
  shows("askundo", free && g.count >= (g.turn === me() ? 2 : 1));
  shows("askdraw", free && g.count > 0);
  for (const id of ["yes", "no"]) shows(id, ask && ask.from !== me());
  const code = over && mode === "online" && g.count >= 10 && g.review;
  parts.code.replaceChildren(...(code ? [T("gameCode"), " ", h("a", { href: "/boards/review/#" + code }, code), h("br"), T("reviewLater")] : []));
  document.title = (mode === "online" && myTurn ? "● " : "") + `${T("title")} - Sam's Games`;
  tick();
}
function tick() {
  cancelAnimationFrame(clock);
  if (!parts) return;
  const g = game();
  if (mode !== "online" && g.ends && Date.now() >= g.ends) return outOfTime();
  parts.clock.style.display = !g.clocks && (mode === "online" ? room.timer : g.limit) ? "" : "none";
  if (g.clocks) parts.times.forEach((e, p) => {
    const ms = g.turn === p && g.ends ? Math.max(0, g.ends - Date.now()) : g.clocks[p], words = clockText(ms);
    if (e.textContent !== words) e.textContent = words;
    e.classList.toggle("low", ms < 20000 && g.winner === null);
  });
  const left = g?.ends ? Math.max(0, g.ends - Date.now()) / (g.limit || 1) : g?.winner === null ? 1 : 0;
  parts.clock.firstChild.style.transform = `scaleX(${left})`;
  if (g?.ends && left > 0) clock = requestAnimationFrame(tick);
}
function guide() {
  return h("details", { class: "panel", id: "guide" }, h("summary", {}, T("rules")), h("ul", {}, TEXT[lang].how.map((line) => h("li", {}, line))), def.guide?.(ui));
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
