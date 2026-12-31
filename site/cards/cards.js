// The card room page. The server decides everything; this only shows the room and sends choices.
import { art } from "./art.js";
import { COPIES, TEXT, THEMES } from "./text.js";

const app = document.getElementById("app");
const store = {
  get: (k) => { try { return localStorage.getItem("cards." + k); } catch { return null; } },
  set: (k, v) => { try { v === null ? localStorage.removeItem("cards." + k) : localStorage.setItem("cards." + k, v); } catch {} },
};
const LANGUAGES = { en: "en", zh: "zh-Hant", ja: "ja" }; // our name for each: the browser's
let lang = [store.get("lang"), navigator.language.slice(0, 2).toLowerCase()].find((l) => l in LANGUAGES) ?? "en";
let room = null;     // the latest room message
let code = location.hash.slice(1).toUpperCase().replace(/[^A-Z]/g, "").slice(0, 5);
let pick = {};       // the move being put together: { card, target, guess, flip }
let notice = "";     // an error code or message key to show
let link = "idle";   // idle, open, lost, elsewhere
let wasMyTurn = false, copied = false;
let dragging = false; // while the host drags a player, updates wait so the list stays put

// --- Small helpers ----------------------------------------------------------------------------------
const T = (key, ...args) => TEXT[lang][key].replace(/\{(\d)\}/g, (_, i) => args[i]);
function h(tag, props = {}, ...children) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else if (k === "svg") e.innerHTML = v; // only ever our own drawings from art.js
    else e.setAttribute(k, v === true ? "" : v);
  }
  e.append(...children.flat(Infinity).filter((c) => c !== null && c !== undefined && c !== false));
  return e;
}
const theme = () => room?.theme ?? "fox";
const cardName = (c) => THEMES[theme()].names[lang][c];
const label = (c) => (lang !== "en" ? `「${c} ${cardName(c)}」` : `${cardName(c)} (${c})`);
const rule = (c) => TEXT[lang].cards[c].replace(/\{(\d)\}/g, (_, n) => cardName(+n));
function who(seat, midSentence) {
  if (lang === "ja") return seat === room.you ? "あなた" : `${room.seats[seat].name}さん`;
  if (seat === room.you) return lang === "zh" ? "你" : midSentence ? "you" : "You";
  return lang === "zh" ? ` ${room.seats[seat].name} ` : room.seats[seat].name;
}
const list = (seats) => {
  const names = seats.map((s) => who(s).trim());
  return names.length < 2 ? names.join("") : names.slice(0, -1).join(T("comma")) + T("and") + names.at(-1);
};
const drawing = (c) => { const box = document.createElement("template"); box.innerHTML = art(theme(), c); return box.content.firstChild; };

// --- Connection -------------------------------------------------------------------------------------
let ws = null, tries = 0, timer = null, first = null;
function connect(message) {
  first = message ?? first;
  clearTimeout(timer);
  if (ws && ws.readyState < 2) { ws.onclose = null; ws.close(); }
  const socket = (ws = new WebSocket(`${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/cards/ws`));
  socket.onopen = () => { tries = 0; link = "open"; socket.send(JSON.stringify(first)); };
  socket.onmessage = (e) => receive(JSON.parse(e.data));
  socket.onclose = () => {
    if (link === "elsewhere" || !first) return;
    link = "lost";
    render();
    timer = setTimeout(connect, Math.min(10000, 700 * 2 ** tries++));
  };
}
function send(message) {
  if (ws?.readyState === 1) ws.send(JSON.stringify(message));
}
function disconnect() {
  first = null;
  clearTimeout(timer);
  link = "idle";
  if (ws) { ws.onclose = null; ws.close(); }
}
document.addEventListener("visibilitychange", () => { if (!document.hidden && link === "lost") connect(); });

function goHome(message = "") {
  disconnect();
  if (room) store.set("seat." + room.code, null);
  store.set("last", null);
  room = null;
  code = "";
  pick = {};
  notice = message;
  history.replaceState(null, "", location.pathname);
  render();
}
function receive(m) {
  if (m.t === "seat") {
    code = m.code;
    store.set("seat." + code, m.token);
    store.set("last", code);
    first = { t: "rejoin", code, token: m.token }; // what to say if the connection drops
    history.replaceState(null, "", "#" + code);
    notice = "";
    return;
  }
  if (m.t === "bye") {
    if (m.why !== "elsewhere") return goHome(m.why === "removed" ? "removed" : "");
    link = "elsewhere";
    return render();
  }
  if (m.t === "error") {
    if (m.code === "no_room" || m.code === "no_seat") {
      store.set("seat." + code, null);
      if (store.get("last") === code) store.set("last", null);
      if (m.code === "no_room" && room) return goHome("no_room");
      room = null;
    }
    if (!room) disconnect();
    notice = m.code;
    return render();
  }
  if (m.t === "room") {
    const g = m.game, before = room?.game;
    if (!before || !g || before.turn !== g.turn || before.phase !== g.phase || before.log.length !== g.log.length || String(before.hand) !== String(g.hand)) pick = {};
    room = m;
    const myTurn = !!g && g.turn === m.you && (g.phase === "play" || g.phase === "keep");
    if (myTurn && !wasMyTurn && navigator.vibrate) navigator.vibrate(60);
    wasMyTurn = myTurn;
    notice = "";
    render();
  }
}

// --- Screens ----------------------------------------------------------------------------------------
function render() {
  if (dragging) return;
  document.documentElement.lang = LANGUAGES[lang];
  document.body.dataset.game = theme();
  document.getElementById("lang").value = lang;
  document.getElementById("here").textContent = T("room");
  document.title = (wasMyTurn && room?.game ? "● " : "") + T("room") + " - Sam's Games";
  window.dispatchEvent(new Event("langchange"));
  const typed = [...app.querySelectorAll("input")].map((i) => [i.id, i.value]);
  const opened = [...app.querySelectorAll("details[open]")].map((d) => d.id);
  const focused = document.activeElement?.id;
  const top = [];
  if (link === "lost") top.push(h("p", { class: "notice", role: "status" }, T("reconnecting")));
  if (notice) top.push(h("p", { class: "notice", role: "alert" }, TEXT[lang].errors[notice] ?? TEXT[lang][notice] ?? TEXT[lang].errors.other));
  const body = link === "elsewhere"
    ? [h("div", { class: "panel" }, h("p", {}, T("elsewhere")), h("button", { class: "main", onclick: () => { link = "idle"; connect(); } }, T("useHere")))]
    : !room ? home() : room.game ? table() : lobby();
  app.replaceChildren(...top, ...body);
  for (const [id, value] of typed) if (id && document.getElementById(id)) document.getElementById(id).value = value;
  for (const id of opened) document.getElementById(id)?.setAttribute("open", "");
  if (focused) document.getElementById(focused)?.focus({ preventScroll: true });
}

function home() {
  const name = () => {
    const value = document.getElementById("name").value.trim();
    if (value) store.set("name", value);
    return value;
  };
  const last = store.get("last");
  const go = (message) => { notice = ""; connect(message); };
  return [
    h("h1", {}, T("room")), h("p", { class: "muted" }, T("intro")),
    last && store.get("seat." + last) && h("p", {}, h("button", { class: "main", onclick: () => { code = last; go({ t: "rejoin", code: last, token: store.get("seat." + last) }); } }, T("back", last))),
    h("div", { class: "panel" }, h("label", {}, h("span", {}, T("yourName")), h("input", { type: "text", id: "name", maxlength: 16, autocomplete: "nickname", value: store.get("name") ?? "" })),
      h("div", { class: "two" },
        h("form", { onsubmit: (e) => { e.preventDefault(); code = document.getElementById("code").value.trim().toUpperCase(); go({ t: "join", code, name: name() }); } },
          h("h2", {}, T("joinTitle")), h("label", {}, h("span", {}, T("code")), h("input", { type: "text", id: "code", maxlength: 5, autocomplete: "off", autocapitalize: "characters", spellcheck: "false", value: code })),
          h("button", { class: code ? "main" : "" }, T("join"))),
        h("div", {}, h("h2", {}, T("create")), h("p", { class: "muted" }, T("hostPicks")),
          h("button", { class: code ? "" : "main", onclick: () => go({ t: "create", name: name(), theme: "fox" }) }, T("create"))))),
    guide(),
  ].filter(Boolean);
}

async function copyLink() {
  const url = `${location.origin}/cards/#${room.code}`;
  try { await navigator.clipboard.writeText(url); copied = true; } catch { window.prompt(T("share"), url); }
  render();
  setTimeout(() => { copied = false; if (room) render(); }, 2000);
}
const leave = () => { if (confirm(T("leaveSure"))) send({ t: "leave" }); };

// The host's own playing order. Shown at once, then sent; the server's answer is what counts.
function setOrder(names) {
  const { seats, you, host } = room, me = seats[you], boss = seats[host];
  const place = (s) => (names.includes(s.name) ? names.indexOf(s.name) : names.length);
  room.seats = [...seats].sort((a, b) => place(a) - place(b));
  room.you = room.seats.indexOf(me);
  room.host = room.seats.indexOf(boss);
  send({ t: "order", order: "set", names: room.seats.map((s) => s.name) });
  render();
}
function moveSeat(i, by) {
  const names = room.seats.map((s) => s.name);
  names.splice(i + by, 0, ...names.splice(i, 1));
  setOrder(names);
}
function dragSeat(e) {
  const row = e.currentTarget, rows = row.parentNode, handle = e.target.closest(".handle");
  // Touches must start on the handle, so that the page can still be scrolled.
  if (dragging || e.button || (!handle && (e.pointerType !== "mouse" || e.target.closest("button")))) return;
  e.preventDefault();
  dragging = true;
  let from = e.clientY;
  row.classList.add("dragged");
  const move = (ev) => {
    if (ev.pointerId !== e.pointerId) return;
    // The neighbours move around the dragged row. Moving the row itself would lose the finger.
    for (const [side, sign] of [["previousElementSibling", -1], ["nextElementSibling", 1]]) {
      for (let next; (next = row[side]) && (ev.clientY - from) * sign > next.offsetHeight / 2; ) {
        const before = row.offsetTop;
        sign < 0 ? row.after(next) : row.before(next);
        from += row.offsetTop - before;
      }
    }
    row.style.transform = `translateY(${ev.clientY - from}px)`;
  };
  const end = (ev) => {
    if (ev.pointerId !== e.pointerId) return;
    for (const [name, f] of [["pointermove", move], ["pointerup", end], ["pointercancel", end]]) document.removeEventListener(name, f);
    dragging = false;
    if (room && !room.game) setOrder([...rows.children].map((r) => r.dataset.name));
    else render();
  };
  document.addEventListener("pointermove", move);
  document.addEventListener("pointerup", end);
  document.addEventListener("pointercancel", end);
}

function lobby() {
  const isHost = room.host === room.you, enough = room.seats.length >= 2, arranging = isHost && room.order === "set";
  return [
    h("div", { class: "panel row spread" }, h("div", {}, h("span", { class: "muted" }, T("code")), h("div", { class: "bigcode", id: "roomcode" }, room.code)),
      h("div", { class: "row" }, h("button", { class: enough ? "" : "main", onclick: copyLink }, T(copied ? "copied" : "share")), h("button", { onclick: leave }, T("leave")))),
    h("div", { class: "panel" }, h("h2", {}, `${T("players")} ${room.seats.length}/6`),
      h("div", { class: "order" }, h("strong", { id: "orderlabel" }, T("order")),
        isHost && h("div", { class: "row", role: "radiogroup", "aria-labelledby": "orderlabel" }, ["random", "set"].map((o) =>
          h("button", { id: "order-" + o, role: "radio", "aria-checked": String(room.order === o), onclick: () => send({ t: "order", order: o }) }, T("order_" + o)))),
        h("p", { class: "muted" }, T(room.order === "set" ? (isHost ? "orderDrag" : "orderSet") : "orderRandom"))),
      h("ul", { class: "seats" + (room.order === "set" ? " ordered" : "") }, room.seats.map((s, i) => h("li", { class: "seat row spread", "data-name": s.name, onpointerdown: arranging && dragSeat },
        h("span", { class: "row" }, arranging && h("span", { class: "handle", "aria-hidden": "true" }, "⠿"), h("span", {}, room.order === "set" && `${i + 1}. `, h("strong", {}, s.name), " ", tags(i))),
        arranging && h("span", { class: "row updown" },
          h("button", { id: "up:" + s.name, disabled: i === 0, "aria-label": T("moveUp", s.name), onclick: () => moveSeat(i, -1) }, "↑"),
          h("button", { id: "down:" + s.name, disabled: i === room.seats.length - 1, "aria-label": T("moveDown", s.name), onclick: () => moveSeat(i, 1) }, "↓")),
        isHost && i !== room.you && h("button", { onclick: () => { if (confirm(T("removeSure", s.name))) send({ t: "remove", seat: i }); } }, T("remove"))))),
      isHost ? h("div", { class: "row" }, h("button", { class: "main", id: "start", disabled: !enough, onclick: () => send({ t: "start" }) }, T("start")), !enough && h("span", { class: "muted" }, T("needTwo")))
        : h("p", { class: "status" }, T("waitHost", room.seats[room.host].name))),
    h("div", { class: "panel" }, h("h2", { id: "themelabel" }, T("theme")), !isHost && h("p", { class: "muted" }, T("hostPicks")),
      h("div", { class: "themes", role: "radiogroup", "aria-labelledby": "themelabel" }, Object.entries(THEMES).map(([id, t]) =>
        h("button", { role: "radio", "aria-checked": String(id === room.theme), disabled: !isHost, onclick: () => send({ t: "theme", theme: id }) },
          h("span", { svg: art(id, 9) }), h("span", {}, h("strong", {}, t.title[lang]), h("small", {}, t.story[lang])))))),
    guide(),
  ];
}
function tags(i) {
  const s = room.seats[i];
  return [i === room.you && "you", i === room.host && "host", s.gone ? "left" : !s.online && "offline"].filter(Boolean).map((k) => [h("span", { class: "tag" }, T(k)), " "]);
}
const chip = (c) => h("span", { class: "chip", title: cardName(c) }, drawing(c), String(c));

function bigCard(c, props = {}) {
  return h(props.onclick ? "button" : "div", { class: "card", ...props }, h("span", { svg: art(theme(), c) }), h("span", { class: "rank" }, String(c)), h("b", {}, cardName(c)), h("small", {}, rule(c)));
}

function table() {
  const g = room.game, me = g.players[room.you], over = g.phase === "roundEnd" || g.phase === "matchEnd";
  const mine = !over && g.turn === room.you, isHost = room.host === room.you;
  return [
    h("div", { class: "row spread" }, h("span", { class: "muted" }, `${T("round", g.round)} · ${T("deck", g.deck)}`),
      h("span", { class: "row" }, h("span", { class: "tag" }, room.code), h("button", { onclick: leave }, T("leave")))),
    g.open.length > 0 && h("div", { class: "row" }, h("span", { class: "muted" }, T("open")), h("span", { class: "chips" }, g.open.map(chip))),
    over && results(g, isHost),
    !over && h("div", { class: "panel mine" + (mine ? " turn" : "") },
      h("p", { class: "status", role: "status" }, mine ? T(g.phase === "keep" ? "keepTurn" : "yourTurn") : me.out ? T("youAreOut") : T("theirTurn", room.seats[g.turn].name)),
      news(recent(g.log)),
      h("div", { class: "hand" }, g.hand.map((c, i) => {
        const blocked = mine && g.phase === "play" && g.options[c].blocked;
        return bigCard(c, mine ? { "aria-pressed": String(pick.at === i), disabled: blocked, onclick: () => { pick = pick.at === i ? {} : { at: i, card: c }; render(); } } : {});
      })),
      mine && Object.values(g.options ?? {}).some((o) => o.blocked) && h("p", { class: "muted" }, T("must8", cardName(8))),
      mine && pick.card !== undefined && (g.phase === "keep" ? keepPanel(g) : playPanel(g))),
    h("ul", { class: "seats table" }, g.players.map((p, i) => h("li", { class: `seat${!over && g.turn === i ? " turn" : ""}${p.out || p.gone ? " dim" : ""}` },
      h("div", {}, `${i + 1}. `, h("strong", {}, room.seats[i].name), " ", tags(i), p.out && !p.gone && h("span", { class: "tag" }, T("out")), p.safe && h("span", { class: "tag safe" }, T("safe"))),
      h("div", { class: "pts" }, T("points", p.points, g.goal)),
      h("div", { class: "chips", "aria-label": T("played") }, p.played.map(chip)),
      isHost && i !== room.you && !room.seats[i].gone && !room.seats[i].online && h("button", { onclick: () => { if (confirm(T("removeSure", room.seats[i].name))) send({ t: "remove", seat: i }); } }, T("remove"))))),
    h("div", { class: "panel" }, h("details", { id: "history", open: over }, h("summary", {}, T("history")), news(g.log))),
    guide(),
  ].filter(Boolean);
}

function playPanel(g) {
  const { targets, needsTarget } = g.options[pick.card];
  const needGuess = pick.card === 1 && targets.length > 0;
  if (targets.length === 1) pick.target = targets[0];
  const ready = !targets.length || (pick.target !== undefined && (!needGuess || pick.guess !== undefined));
  const choose = (key, value) => () => { pick[key] = value; render(); };
  return h("div", { id: "action" },
    targets.length > 0 && [h("h2", {}, T("chooseTarget")), h("div", { class: "choices people" }, targets.map((i) =>
      h("button", { "aria-pressed": String(pick.target === i), onclick: choose("target", i) }, room.seats[i].name, i === room.you && ` (${T("you")})`)))],
    needsTarget && !targets.length && h("p", {}, T("noTarget")),
    needGuess && [h("h2", {}, T("chooseGuess")), h("div", { class: "choices", id: "guesses" }, [0, 2, 3, 4, 5, 6, 7, 8, 9].map((c) =>
      h("button", { "aria-pressed": String(pick.guess === c), onclick: choose("guess", c) }, drawing(c), `${c} ${cardName(c)}`)))],
    h("div", { class: "row" }, h("button", { class: "main", id: "confirm", disabled: !ready, onclick: () => send({ t: "play", card: pick.card, target: pick.target, guess: pick.guess }) }, T("play", cardName(pick.card))),
      h("button", { onclick: () => { pick = {}; render(); } }, T("cancel"))));
}
function keepPanel(g) {
  const under = g.hand.filter((_, i) => i !== pick.at);
  if (pick.flip) under.reverse();
  return h("div", { id: "action" }, h("p", {}, T("under", cardName(under.at(-1)))),
    h("div", { class: "row" }, h("button", { class: "main", id: "confirm", onclick: () => send({ t: "keep", card: pick.card, under }) }, T("keep", cardName(pick.card))),
      under.length > 1 && h("button", { onclick: () => { pick.flip = !pick.flip; render(); } }, T("swapOrder"))));
}
function results(g, isHost) {
  const r = g.result, ended = g.phase === "matchEnd", shown = r.hands.map((c, i) => [c, i]).filter(([c]) => c !== null);
  return h("div", { class: "panel mine turn", id: "results" },
    ended && h("h1", {}, T("champion", list(r.champions))),
    r.winners.length > 0 && h("p", { class: "status" }, T(r.winners.length > 1 ? "winsMany" : "wins", list(r.winners))),
    r.bonus !== null && h("p", {}, T("bonus", who(r.bonus).trim(), cardName(0))),
    shown.length > 0 && h("div", { class: "row" }, h("span", { class: "muted" }, T("finalHands")), shown.map(([c, i]) => h("span", { class: "row" }, room.seats[i].name, chip(c)))),
    h("div", { class: "row", style: "margin-top:.8rem" }, isHost
      ? ended ? [h("button", { class: "main", id: "next", disabled: room.seats.filter((s) => !s.gone).length < 2, onclick: () => send({ t: "start" }) }, T("again")), h("button", { onclick: () => send({ t: "lobby" }) }, T("lobby"))]
        : h("button", { class: "main", id: "next", onclick: () => send({ t: "next" }) }, T("next"))
      : h("span", { class: "muted" }, T(ended ? "waitHost" : "waitNext", room.seats[room.host].name))));
}
// The last few events, plus the latest secret one, so a card you have seen stays in view.
function recent(log) {
  const last = log.slice(-3), secret = log.findLast((e) => e.secret);
  return secret && !last.includes(secret) ? [secret, ...last] : last;
}
function news(events) {
  const name = Object.assign((seat, mid) => who(seat, mid), { you: room.you });
  return h("ul", { class: "news" }, [...events].reverse().map((e) =>
    h("li", { class: e.secret ? "secret" : "" }, e.secret && h("em", {}, T("secret")), TEXT[lang].log[e.t](e, name, label).trim() + (lang === "en" ? "." : "。"))));
}
function guide() {
  return h("details", { class: "panel", id: "guide" }, h("summary", {}, T("rules")), h("ul", {}, TEXT[lang].how.map((line) => h("li", {}, line))),
    h("div", { class: "guide" }, COPIES.map((n, c) => h("div", {}, h("span", { svg: art(theme(), c) }), h("span", {}, h("strong", {}, `${c} ${cardName(c)}`), " ", h("small", {}, T("copies", n)), h("br"), rule(c))))));
}

// --- Start ------------------------------------------------------------------------------------------
document.getElementById("lang").addEventListener("change", (e) => { lang = e.target.value; store.set("lang", lang); render(); });
window.addEventListener("hashchange", () => {
  const next = location.hash.slice(1).toUpperCase();
  if (next && next !== room?.code) location.reload();
});
render();
if (code && store.get("seat." + code)) connect({ t: "rejoin", code, token: store.get("seat." + code) });
