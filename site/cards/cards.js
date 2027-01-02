// The card room page. The server decides everything; this only shows the room and sends choices.
import { codeFromLink, connection, h, storage } from "/assets/client.js";
import { nameBox, randomName } from "/assets/names.js";
import { openLobby, openSwitch } from "/assets/lobby.js";
import { art } from "./art.js";
import { COPIES, DEEP, TEXT, THEMES } from "./text.js";

const app = document.getElementById("app");
const store = storage("cards.");
let lang = I18N.lang; // the whole site's choice, from /assets/lang.js
let room = null;     // the latest room message
let code = codeFromLink();
let pick = {};       // the move being put together: { card, target, guess, flip }, and for the deep game { mad, deal, from }
let notice = "";     // an error code or message key to show
let wasMyTurn = false, copied = false;
let wanted = 0;          // computers to ask for as soon as the room is there
let dragging = false; // while the host drags a player, updates wait so the list stays put

// --- Small helpers ----------------------------------------------------------------------------------
const T = (key, ...args) => TEXT[lang][key].replace(/\{(\d)\}/g, (_, i) => args[i]);
// Letters from the Deep ("deep") has its own cards and one fixed look. Its cards from 10 up are the
// insanity cards, and the last digit is the number.
const isDeep = () => room?.kind === "deep";
const theme = () => (isDeep() ? "deep" : room?.theme ?? "court");
const nameIn = (game, c) => (game === "deep" ? DEEP : THEMES[game]).names[lang][c];
const cardName = (c) => nameIn(theme(), c);
const numberOf = (c) => (isDeep() ? c % 10 : c);
const label = Object.assign((c) => (lang !== "en" ? `「${numberOf(c)} ${cardName(c)}」` : `${cardName(c)} (${numberOf(c)})`),
  { guess: (c) => (!isDeep() ? label(c) : lang === "en" ? String(c) : `「${c}」`) });
const fill = (text, game) => text.replace(/\{(\d+)\}/g, (_, n) => nameIn(game, +n));
const rule = (c) => (isDeep() ? fill(TEXT[lang].deepCards[c === 10 ? 10 : c % 10], "deep") : fill(TEXT[lang].cards[c], theme()));
const madRule = (c) => fill(TEXT[lang].madCards[c], "deep");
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

// --- Messages from the server -------------------------------------------------------------------------
const lobbyList = openLobby("/cards/ws", {
  describe: (r) => (r.kind === "deep" ? DEEP.title[lang] : T("classic")),
  join(r) {
    const name = typedName();
    notice = name ? "" : "bad_name";
    if (!name) { render(); return document.getElementById("name").focus(); }
    code = r.code;
    net.connect({ t: "join", code, name });
  },
});
const net = connection("/cards/ws", { message: receive, lost: render });

function goHome(message = "") {
  net.close();
  finishMoving();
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
    net.remember({ t: "rejoin", code, token: m.token });
    history.replaceState(null, "", "#" + code);
    notice = "";
    return;
  }
  if (m.t === "bye") {
    if (m.why !== "elsewhere") return goHome(m.why === "removed" ? "removed" : "");
    net.state = "elsewhere";
    finishMoving();
    return render();
  }
  if (m.t === "error") {
    wanted = 0;
    if (m.code === "no_room" || m.code === "no_seat") {
      store.set("seat." + code, null);
      if (store.get("last") === code) store.set("last", null);
      if (m.code === "no_room" && room) return goHome("no_room");
      room = null;
    }
    if (!room) net.close();
    notice = m.code;
    render();
    if (!room) m.code === "bad_name" ? document.getElementById("name")?.focus() : app.querySelector(".notice")?.scrollIntoView({ block: "center" });
    return;
  }
  if (m.t === "room") {
    const g = m.game, before = room?.game;
    if (!before || !g || before.turn !== g.turn || before.phase !== g.phase || before.log.length !== g.log.length || String(before.hand) !== String(g.hand)) pick = {};
    // Act out what is new. While that goes on, "stage" is the table as it looks at that moment.
    const act = moving(room, m);
    if (!act && (!g || !before || g.log.at(-1)?.id !== before.log.at(-1)?.id || g.round !== before.round)) finishMoving();
    room = m;
    notice = "";
    if (wanted && !g) for (; wanted; wanted--) net.send({ t: "bot", lang });
    if (act) waitingActs.push(act);
    if (act && !stage) perform();
    else render();
    if (!act && before && g && before.log.at(-1)?.id !== g.log.at(-1)?.id) Sound.play(before.round !== g.round ? "deal" : "card"); // nothing is acted out
    if (!stage) announce();
  }
}

let heardEnd = true; // whether the end of this round has been heard, or was already there on arriving
function announce() {
  const g = room?.game, myTurn = !!g && g.turn === room.you && (g.phase === "play" || g.phase === "keep");
  if (myTurn && !wasMyTurn) { navigator.vibrate?.(60); Sound.play("turn"); }
  const over = g?.result ?? null;
  if (over && !heardEnd) Sound.play(over.winners.includes(room.you) ? "win" : "lose", 200);
  heardEnd = !!over;
  if (myTurn !== wasMyTurn) { wasMyTurn = myTurn; title(); }
}

// --- Movement -------------------------------------------------------------------------------------------
// The server sends the whole table after each move. moving() compares two of those and lists what
// happened; perform() acts it out one step at a time and then shows the real table.
const SPEEDS = ["normal", "fast", "off"];
const speed = () => { const s = store.get("motion"); return SPEEDS.includes(s) ? s : "fast"; };
const still = matchMedia("(prefers-reduced-motion: reduce)"); // then cards change place without flying
let stage = null, waitingActs = [], skipping = false, wake = null;

function moving(from, to) {
  const g = to.game, before = from?.game;
  if (!from || !g || speed() === "off" || document.hidden) return null;
  const ended = (x) => x.phase === "roundEnd" || x.phase === "matchEnd";
  // Being dealt a card can win the round at once in the deep game, so more than the start may be new.
  if (g.log[0]?.t === "round" && g.log.every((e) => e.t === "round" || e.t === "shine") && (!before || ended(before))) return { deal: true, before, after: g, events: g.log, fresh: !before || before.phase === "matchEnd" };
  if (!before || before.round !== g.round) return null;
  const last = before.log.at(-1)?.id ?? 0, events = g.log.filter((e) => e.id > last);
  // More than one move means this browser was away, so go straight to the present.
  if (!events.length || events.filter((e) => ["play", "kept", "dealt"].includes(e.t)).length > 1) return null;
  return { before, after: g, events };
}
function finishMoving() {
  waitingActs = [];
  skipping = !!stage;
  wake?.();
}
// "steady" is for what everyone needs time to read: hardly quicker at fast speed, and never hurried.
const wait = (ms, steady = false) => new Promise((done) => {
  if (skipping) return done();
  const pace = steady ? (speed() === "normal" ? 1 : 0.8) : (speed() === "normal" ? 1 : 0.45) * (waitingActs.length ? 0.5 : 1); // hurry if more has happened
  const timer = setTimeout(end, ms * pace);
  function end() { clearTimeout(timer); wake = null; done(); }
  wake = end;
});
// Redraws the table only, so that nothing else on the page is replaced under a finger.
function paint() {
  if (skipping || !stage || !room?.game) return;
  const felt = app.querySelector(".felt"), mine = app.querySelector(".mine");
  if (!felt || !mine) return render();
  felt.replaceWith(theTable(stage));
  mine.replaceWith(myPanel(stage));
}
const placeOf = (seat) => app.querySelector(`.place[data-seat="${seat}"]`);
const handOf = (seat) => (seat === room?.you && app.querySelector(".hand .card")) || placeOf(seat)?.querySelector(".backs") || placeOf(seat);
const boxOf = (e) => { const r = e?.getBoundingClientRect(); return r && { x: r.x + r.width / 2 + scrollX, y: r.y + r.height / 2 + scrollY }; };
// Flies a face-down card between two places. The faces only show once it has arrived.
async function fly(from, to, delay = 0) {
  if (skipping || still.matches || !from || !to) return;
  if (!delay) Sound.play("card");
  if (delay) await wait(delay);
  if (skipping) return;
  const card = h("div", { class: "flying" }, h("span", { class: "back" }));
  document.body.append(card);
  const at = (p, more) => `translate(${p.x - card.offsetWidth / 2}px, ${p.y - card.offsetHeight / 2}px) ${more}`;
  Object.assign(card.style, { left: 0, top: 0 });
  const quick = speed() === "normal" ? 1 : 0.5;
  const flight = card.animate([{ transform: at(from, "scale(.8)") }, { transform: at({ x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 }, "scale(1.15) rotate(6deg)") }, { transform: at(to, "scale(.9)") }], { duration: 480 * quick, easing: "ease-in-out" });
  flights.add(flight);
  await flight.finished.catch(() => {});
  flights.delete(flight);
  card.remove();
}
const flights = new Set();
function arrow(from, to) {
  document.querySelector(".arrow")?.remove();
  if (skipping || from === undefined) return;
  const a = placeOf(from)?.getBoundingClientRect(), b = placeOf(to)?.getBoundingClientRect(), felt = app.querySelector(".felt")?.getBoundingClientRect();
  if (!a || !b) return;
  // From inside one seat to the edge of the other, bending away from the middle of the table.
  const mid = (r) => ({ x: r.x + r.width / 2, y: r.y + r.height / 2 }), p = mid(a), q = mid(b);
  const edge = (r, c, d) => { const dx = d.x - c.x, dy = d.y - c.y, k = Math.min(r.width / 2 / Math.abs(dx || 1e-6), r.height / 2 / Math.abs(dy || 1e-6), 0.45); return { x: c.x + dx * k, y: c.y + dy * k }; };
  const rim = edge(a, p, q), e = edge(b, q, p), s = { x: p.x + (rim.x - p.x) * 0.4, y: p.y + (rim.y - p.y) * 0.4 }, len = Math.hypot(e.x - s.x, e.y - s.y) || 1;
  const side = felt && (e.x - s.x) * (felt.y + felt.height / 2 - s.y) - (e.y - s.y) * (felt.x + felt.width / 2 - s.x) > 0 ? 1 : -1, bend = len > 150 ? Math.min(140, len * 0.45) : len / 5; // long ones go around the card in the middle
  const c = { x: (s.x + e.x) / 2 + ((e.y - s.y) / len) * bend * side, y: (s.y + e.y) / 2 - ((e.x - s.x) / len) * bend * side };
  const turn = Math.atan2(e.y - c.y, e.x - c.x), tip = (by) => `${e.x - 15 * Math.cos(turn + by)} ${e.y - 15 * Math.sin(turn + by)}`;
  document.body.append(h("div", { svg: `<svg class="arrow" style="left:${scrollX}px;top:${scrollY}px" width="1" height="1" aria-hidden="true"><path class="line" pathLength="1" d="M${s.x} ${s.y}Q${c.x} ${c.y} ${e.x} ${e.y}"/><path class="head" d="M${tip(0.5)}L${e.x} ${e.y}L${tip(-0.5)}"/></svg>` }).firstChild);
}
const drop = (cards, card) => { const i = cards.indexOf(card); if (i >= 0) cards.splice(i, 1); };

async function perform() {
  while (waitingActs.length && !skipping) {
    const { deal, before, after, events, fresh } = waitingActs.shift(), you = room.you;
    const s = (stage = structuredClone(deal ? after : before));
    Object.assign(s, { options: null, pool: null, result: null, phase: "play", say: null, spot: [] });
    const deep = after.kind === "deep";
    const strange = (p) => deep && p.played.some((c) => c >= 10);
    lookAt(".felt", "start");
    const deck = () => boxOf(app.querySelector(".deck .stackup"));
    const draw = async (seat, hand) => {
      const from = s.deck > 0 ? deck() : boxOf(app.querySelector(".spare .stackup"));
      if (s.deck > 0) s.deck--; else s.spare = false;
      paint();
      await fly(from, boxOf(handOf(seat)));
      s.players[seat].cards++;
      if (seat === you) s.hand = [...hand];
      paint();
    };
    const tell = (e, tone = "", spot = s.spot) => { s.log = [...s.log, e]; Object.assign(s, { say: { e, tone }, spot }); paint(); };

    if (deal) {
      const seats = after.players.flatMap((p, i) => (p.gone ? [] : [i]));
      s.players.forEach((p) => Object.assign(p, { cards: 0, played: [], safe: false, shield: false, insane: false, out: p.gone, points: p.points, ...(before && !fresh && deep ? { sane: p.sane, mad: p.mad } : {}) }));
      Object.assign(s, { deck: after.deck + seats.length + 1, hand: [], log: [], turn: null });
      if (fresh) render(); else paint();
      tell(events[0]);
      Sound.play("shuffle");
      await wait(500);
      await Promise.all(seats.map((i, n) => fly(deck(), boxOf(handOf(i)), n * 130)));
      s.deck -= seats.length;
      seats.forEach((i) => { s.players[i].cards = 1; });
      s.hand = after.hand.slice(0, 1);
      paint();
      await wait(600);
    }
    for (const e of deal ? events.slice(1) : events) {
      const p = s.players[e.p], them = s.players[e.target];
      if (e.t === "play") {
        const from = boxOf(handOf(e.p));
        p.cards--;
        if (e.p === you) drop(s.hand, e.card);
        Object.assign(s, { spot: [], say: null });
        paint();
        await fly(from, boxOf(app.querySelector(".spot")));
        p.played.push(e.card);
        if (e.mad && e.card === 14) p.shield = true;
        else if (deep ? e.card % 10 === 4 : e.card === 4) p.safe = true;
        s.aimed = e.target;
        tell(e, "", [e.card]);
        if (e.target !== undefined && e.target !== e.p) arrow(e.p, e.target);
        await wait(e.target === undefined ? 1300 : 1900);
        if (!deep && e.card === 6) for (let n = before.deck - after.deck - (after.phase === "play" ? 1 : 0); n > 0; n--) await draw(e.p, after.hand);
        if ((deep ? e.card % 10 === 6 && !e.mad : e.card === 7) && them) {
          const a = boxOf(handOf(e.p)), b = boxOf(handOf(e.target));
          await Promise.all([fly(a, b), fly(b, a)]);
        }
      } else if (e.t === "right" || e.t === "wrong") {
        tell(e, e.t === "right" ? "good" : "bad");
        if (e.t === "right") placeOf(e.target)?.classList.add("hit");
        await wait(1200);
      } else if (e.t === "out") {
        arrow();
        p.out = true;
        p.safe = false;
        p.cards = 0;
        p.played.push(...e.cards);
        if (e.p === you) s.hand = [];
        tell(e, "bad", e.cards.length ? e.cards : s.spot);
        placeOf(e.p)?.classList.add("hit");
        Sound.play("skip");
        await wait(1800);
      } else if (e.t === "discard") {
        p.cards--;
        p.played.push(e.card);
        if (e.p === you) s.hand = [];
        tell(e, "", [e.card]);
        await wait(1400);
        p.insane = p.insane || strange(p);
        await draw(e.p, after.hand.slice(0, 1));
      } else if (e.t === "saw" || e.t === "compared") {
        tell(e, "secret", e.t === "saw" ? [e.card] : [e.mine, e.theirs]);
        await wait(2200);
      } else if (e.t === "swapped") {
        s.hand = [e.got];
        tell(e, "secret", [e.got]);
        await wait(2000);
      } else if (e.t === "check") {
        arrow();
        s.turn = e.p;
        s.aimed = null;
        p.safe = false;
        // Turn the cards over one at a time.
        for (const [k, card] of e.cards.entries()) {
          s.deck--;
          p.played.push(card);
          Object.assign(s, { say: { text: T("checking", who(e.p).trim(), k + 1, e.need) }, spot: e.cards.slice(0, k + 1) });
          paint();
          await wait(1800, true);
        }
        tell(e, e.ok ? "good" : "bad");
        await wait(2400, true);
      } else if (e.t === "mad") {
        p.insane = true;
        tell(e, "strange");
        await wait(1200);
      } else if (e.t === "drew") {
        arrow();
        tell(e);
        await draw(e.p, after.hand);
        await wait(900);
      } else if (e.t === "took") {
        tell(e, "strange", [10]);
        await fly(boxOf(handOf(e.target)), boxOf(handOf(e.p)));
        s.caseTaken = true;
        p.cards++;
        if (e.p === you) s.hand = [...after.hand];
        if (e.target === you) s.hand = [10];
        paint();
        await wait(1600);
      } else if (e.t === "pool") {
        tell(e, "secret", []);
        await wait(1200);
      } else if (e.t === "dealt") {
        tell(e, "strange", []);
        const middle = boxOf(app.querySelector(".spot"));
        await Promise.all(e.ps.map((i) => fly(boxOf(handOf(i)), middle)));
        await Promise.all(e.ps.map((i) => fly(middle, boxOf(handOf(i)))));
        await wait(700);
      } else if (e.t === "given") {
        s.hand = [e.card];
        tell(e, "secret", [e.card]);
        await wait(1800);
      } else if (e.t === "shine") {
        s.turn = e.p;
        p.safe = false;
        if (p.cards < 2) await draw(e.p, after.hand);
        tell(e, "strange", e.cards);
        await wait(2400);
      } else if (e.t === "rise") {
        tell(e, "strange");
        await wait(2400);
      } else if (e.t === "kept") {
        const from = boxOf(handOf(e.p));
        p.cards = 1;
        if (e.p === you) s.hand = after.hand.slice(0, 1);
        tell(e, "", []);
        await Promise.all(Array.from({ length: e.n }, (_, n) => fly(from, deck(), n * 150)));
        s.deck += e.n;
        paint();
        await wait(900);
      } else {
        tell(e);
        await wait(1200);
      }
    }
    arrow();
    s.aimed = null;
    if (after.phase === "play" && (deal || after.turn !== before.turn || before.phase === "keep")) {
      s.turn = after.turn;
      s.players[s.turn].safe = false;
      await draw(after.turn, after.hand);
    }
    if (after.result) await wait(400);
    if (!skipping) dispatchEvent(new CustomEvent("moved", { detail: { shown: s, real: after } })); // for the tests
  }
  stage = null;
  waitingActs = [];
  skipping = false;
  for (const f of flights) f.cancel();
  document.querySelectorAll(".flying, .arrow").forEach((e) => e.remove());
  render();
  announce();
  if (wasMyTurn) lookAt(".mine", "nearest");
}
// On a small screen, brings the part that matters into view, unless the rules are being read.
function lookAt(part, block) {
  const e = app.querySelector(part), r = e?.getBoundingClientRect(), rules = document.getElementById("guide")?.getBoundingClientRect();
  if (!r || document.hidden || rules?.top < innerHeight / 2) return;
  if (r.top < 0 || (block === "nearest" && r.bottom > innerHeight)) e.scrollIntoView({ block, behavior: still.matches ? "auto" : "smooth" });
}
document.addEventListener("visibilitychange", () => { if (document.hidden && stage) finishMoving(); });
window.addEventListener("resize", () => arrow());
document.addEventListener("click", (e) => {
  const r = stage && app.querySelector(".felt")?.getBoundingClientRect();
  if (r && !e.target.closest("button") && e.clientX > r.left && e.clientX < r.right && e.clientY > r.top && e.clientY < r.bottom) finishMoving();
});

// --- Screens ----------------------------------------------------------------------------------------
const title = () => { document.title = (wasMyTurn && room?.game ? "● " : "") + T("room") + " - Sam's Games"; };
function render() {
  if (dragging) return;
  document.body.dataset.game = theme();
  title();
  const typed = [...app.querySelectorAll("input")].map((i) => [i.id, i.value]);
  const opened = [...app.querySelectorAll("details[open]")].map((d) => d.id);
  const focused = document.activeElement?.id;
  const top = [];
  !room && net.state !== "elsewhere" ? lobbyList.start() : lobbyList.stop();
  if (net.state === "lost") top.push(h("p", { class: "notice", role: "status" }, T("reconnecting")));
  if (notice) top.push(h("p", { class: "notice", role: "alert" }, TEXT[lang].errors[notice] ?? TEXT[lang][notice] ?? TEXT[lang].errors.other));
  const body = net.state === "elsewhere"
    ? [h("div", { class: "panel" }, h("p", {}, T("elsewhere")), h("button", { class: "main", onclick: () => { net.state = "idle"; net.connect(); } }, T("useHere")))]
    : !room ? home() : room.game ? table() : lobby();
  app.replaceChildren(...top, ...body);
  for (const [id, value] of typed) if (id && document.getElementById(id)) document.getElementById(id).value = value;
  for (const id of opened) document.getElementById(id)?.setAttribute("open", "");
  if (focused) document.getElementById(focused)?.focus({ preventScroll: true });
}

function typedName() {
  const value = document.getElementById("name").value.trim();
  if (value) store.set("name", value);
  return value;
}
function home() {
  const last = store.get("last");
  const go = (message) => { notice = ""; net.connect(message); };
  return [
    h("h1", {}, T("room")), h("p", { class: "muted" }, T("intro")),
    last && store.get("seat." + last) && h("p", {}, h("button", { class: "main", onclick: () => { code = last; go({ t: "rejoin", code: last, token: store.get("seat." + last) }); } }, T("back", last))),
    h("div", { class: "panel" }, nameBox(T("yourName"), store.get("name") ?? ""),
      h("div", { class: "two" },
        h("form", { onsubmit: (e) => { e.preventDefault(); code = document.getElementById("code").value.trim().toUpperCase(); go({ t: "join", code, name: typedName() }); } },
          h("h2", {}, T("joinTitle")), h("label", {}, h("span", {}, T("code")), h("input", { type: "text", id: "code", maxlength: 5, autocomplete: "off", autocapitalize: "characters", spellcheck: "false", value: code })),
          h("button", { class: code ? "main" : "" }, T("join"))),
        h("div", {}, h("h2", {}, T("create")), h("p", { class: "muted" }, T("hostPicks")), h("div", { class: "row" },
          h("button", { class: code ? "" : "main", onclick: () => go({ t: "create", name: typedName(), theme: "court" }) }, T("create")),
          h("button", { id: "alone", onclick: () => { const name = typedName() || randomName(); store.set("name", name); wanted = 3; go({ t: "create", name, theme: "court" }); } }, T("vsComputers")))))),
    lobbyList.element,
    guide(),
  ].filter(Boolean);
}

async function copyLink() {
  const url = `${location.origin}/cards/#${room.code}`;
  try { await navigator.clipboard.writeText(url); copied = true; } catch { window.prompt(T("share"), url); }
  render();
  setTimeout(() => { copied = false; if (room) render(); }, 2000);
}
const leave = () => { if (confirm(T("leaveSure"))) net.send({ t: "leave" }); };

// The host's own playing order. Shown at once, then sent; the server's answer is what counts.
function setOrder(names) {
  const { seats, you, host } = room, me = seats[you], boss = seats[host];
  const place = (s) => (names.includes(s.name) ? names.indexOf(s.name) : names.length);
  room.seats = [...seats].sort((a, b) => place(a) - place(b));
  room.you = room.seats.indexOf(me);
  room.host = room.seats.indexOf(boss);
  net.send({ t: "order", order: "set", names: room.seats.map((s) => s.name) });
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
    h("div", { class: "panel" }, openSwitch(room, net.send) || h("p", { class: "muted", id: "isprivate" }, T("private"))),
    h("div", { class: "panel" }, h("h2", {}, `${T("players")} ${room.seats.length}/6`),
      h("div", { class: "order" }, h("strong", { id: "orderlabel" }, T("order")),
        isHost && h("div", { class: "row", role: "radiogroup", "aria-labelledby": "orderlabel" }, ["random", "set"].map((o) =>
          h("button", { id: "order-" + o, role: "radio", "aria-checked": String(room.order === o), onclick: () => net.send({ t: "order", order: o }) }, T("order_" + o)))),
        h("p", { class: "muted" }, T(room.order === "set" ? (isHost ? "orderDrag" : "orderSet") : "orderRandom"))),
      h("ul", { class: "seats" + (room.order === "set" ? " ordered" : "") }, room.seats.map((s, i) => h("li", { class: "seat row spread", "data-name": s.name, onpointerdown: arranging && dragSeat },
        h("span", { class: "row" }, arranging && h("span", { class: "handle", "aria-hidden": "true" }, "⠿"), h("span", {}, room.order === "set" && `${i + 1}. `, h("strong", {}, s.name), " ", tags(i))),
        arranging && h("span", { class: "row updown" },
          h("button", { id: "up:" + s.name, disabled: i === 0, "aria-label": T("moveUp", s.name), onclick: () => moveSeat(i, -1) }, "↑"),
          h("button", { id: "down:" + s.name, disabled: i === room.seats.length - 1, "aria-label": T("moveDown", s.name), onclick: () => moveSeat(i, 1) }, "↓")),
        isHost && i !== room.you && h("button", { onclick: () => { if (s.bot || confirm(T("removeSure", s.name))) net.send({ t: "remove", seat: i }); } }, T("remove"))))),
      isHost && h("div", { class: "row bots" }, h("button", { id: "addbot", disabled: room.seats.length >= 6, onclick: () => net.send({ t: "bot", lang }) }, `🤖 ${T("addBot")}`),
        room.seats.some((s) => s.bot) && h("div", { class: "row", role: "radiogroup", "aria-label": T("botLevel") }, ["easy", "normal", "hard"].map((l) =>
          h("button", { id: "level-" + l, role: "radio", "aria-checked": String(room.level === l), onclick: () => net.send({ t: "level", level: l }) }, T("level_" + l))))),
      isHost ? h("div", { class: "row" }, h("button", { class: "main", id: "start", disabled: !enough, onclick: () => net.send({ t: "start" }) }, T("start")), !enough && h("span", { class: "muted" }, T("needTwo")))
        : h("p", { class: "status" }, T("waitHost", room.seats[room.host].name))),
    h("div", { class: "panel" }, h("h2", { id: "kindlabel" }, T("kind")), !isHost && h("p", { class: "muted" }, T("hostPicks")),
      h("div", { class: "themes", role: "radiogroup", "aria-labelledby": "kindlabel" }, [["classic", art(room.theme, 9), T("classic"), T("classicAbout")], ["deep", art("deep", 18), DEEP.title[lang], DEEP.story[lang]]].map(([id, picture, title, about]) =>
        h("button", { id: "kind-" + id, role: "radio", "aria-checked": String(id === room.kind), disabled: !isHost, onclick: () => net.send({ t: "kind", kind: id }) },
          h("span", { svg: picture }), h("span", {}, h("strong", {}, title), h("small", {}, about)))))),
    !isDeep() && h("div", { class: "panel" }, h("h2", { id: "themelabel" }, T("theme")),
      h("div", { class: "themes", id: "themes", role: "radiogroup", "aria-labelledby": "themelabel" }, Object.entries(THEMES).map(([id, t]) =>
        h("button", { role: "radio", "aria-checked": String(id === room.theme), disabled: !isHost, onclick: () => net.send({ t: "theme", theme: id }) },
          h("span", { svg: art(id, 9) }), h("span", {}, h("strong", {}, t.title[lang]), h("small", {}, t.story[lang])))))),
    guide(),
  ].filter(Boolean);
}
function tags(i, mine) {
  const s = room.seats[i];
  return [i === room.you && !mine && "you", i === room.host && "host", s.bot && "computer", s.gone ? "left" : !s.online && "offline"].filter(Boolean).map((k) => [h("span", { class: "tag" }, T(k)), " "]);
}
const chip = (c) => h("span", { class: "chip" + (c >= 10 ? " strange" : ""), title: cardName(c) }, drawing(c), String(numberOf(c)));

function bigCard(c, props = {}) {
  return h(props.onclick ? "button" : "div", { class: "card" + (c >= 10 ? " strange" : ""), ...props }, h("span", { svg: art(theme(), c) }), h("span", { class: "rank" }, String(numberOf(c))), h("b", {}, cardName(c)), h("small", {}, rule(c)),
    c > 10 && h("small", { class: "side" }, h("b", {}, T("madSide")), " ", madRule(c)));
}

function table() {
  const g = stage ?? room.game, over = !stage && (g.phase === "roundEnd" || g.phase === "matchEnd"), isHost = room.host === room.you;
  const away = isHost ? room.seats.flatMap((s, i) => (i !== room.you && !s.gone && !s.online ? [i] : [])) : [];
  const nextSpeed = () => { store.set("motion", SPEEDS[(SPEEDS.indexOf(speed()) + 1) % SPEEDS.length]); if (speed() === "off") finishMoving(); render(); };
  return [
    h("div", { class: "row spread" }, h("span", { class: "muted" }, T("round", g.round)),
      h("span", { class: "row" }, h("button", { id: "motion", onclick: nextSpeed }, T("motion", T("motion_" + speed()))), h("button", { onclick: leave }, T("leave")))),
    over && results(g, isHost),
    theTable(g),
    !over && myPanel(g),
    away.length > 0 && h("div", { class: "row" }, away.map((i) => h("button", { onclick: () => { if (confirm(T("removeSure", room.seats[i].name))) net.send({ t: "remove", seat: i }); } }, `${T("remove")}: ${room.seats[i].name} (${T("offline")})`))),
    h("div", { class: "panel" }, h("details", { id: "history", open: over }, h("summary", {}, T("history")), news(g.log))),
    guide(),
  ].filter(Boolean);
}
const back = () => h("span", { class: "back" });
const PLACES = { 1: "b", 2: "ac", 3: "lbr", 4: "lacr", 5: "labcr" }; // where the others sit, clockwise from this player
function theTable(g) {
  const n = g.players.length, others = Array.from({ length: n - 1 }, (_, k) => (room.you + 1 + k) % n);
  const last = g.log.at(-1), said = g.say === undefined ? last && { e: last, tone: last.secret ? "secret" : "" } : g.say;
  const played = g.log.findLast((e) => e.t === "play"), spot = g.spot ?? (played ? [played.card] : []);
  const layers = Math.min(5, Math.ceil(g.deck / 3));
  return h("section", { class: `felt n${n - 1}` },
    others.map((i, k) => seatAt(g, i, `grid-area:${PLACES[n - 1][k]}`)),
    h("div", { class: "mid" },
      h("div", { class: "piles" },
        h("div", { class: "pile deck", role: "img", "aria-label": T("deck", g.deck) },
          h("span", { class: "stackup" + (g.deck ? "" : " none") }, Array.from({ length: layers }, (_, i) => h("span", { class: "back", style: `transform:translate(${i * 1.5}px,${(layers - 1 - i) * 1.5}px)` })), h("b", {}, h("span", {}, String(g.deck)))), T("deckShort")),
        g.spare !== false && h("div", { class: "pile spare" }, h("span", { class: "stackup" }, back()), T("spare")),
        g.open.length > 0 && h("div", { class: "pile" }, h("span", { class: "chips" }, g.open.map(chip)), T("open")),
        g.caseTaken === false && h("div", { class: "pile" }, h("span", { class: "chips" }, chip(10)), T("caseAside"))),
      h("div", { class: "spot" }, spot.map((c) => h("div", { class: "big" + (stage ? " pop" : "") + (c >= 10 ? " strange" : "") }, h("span", { svg: art(theme(), c) }), h("i", {}, String(numberOf(c))), cardName(c))))),
    h("div", { class: `say ${said?.tone ?? ""}` }, said && h("span", {}, said.text, said.e?.secret && h("small", {}, T("secret"), h("br")), said.e && line(said.e)), stage && h("small", {}, T("skip"))),
    seatAt(g, room.you));
}
function seatAt(g, i, style) {
  const p = g.players[i], over = !stage && !!g.result, mine = i === room.you, shown = over ? g.result.hands[i] : null;
  // While choosing whom a card is for, the seats on the table can be pressed as well as the buttons.
  const can = !stage && pick.card !== undefined && g.phase === "play" && !!sideOf(g)?.targets.includes(i);
  const state = [!over && g.turn === i && "turn", (p.out || p.gone) && "out", can && "can", can && pick.target === i && "chosen", g.aimed === i && "aimed", over && g.result.winners.includes(i) && "win", p.insane && !p.out && "insane", mine && "me"].filter(Boolean).join(" ");
  return h("div", { class: "place " + state, "data-seat": i, style, onclick: can ? () => { pick.target = i; render(); } : undefined },
    h("div", {}, h("strong", {}, room.seats[i].name), g.kind === "deep" ? h("div", { class: "pts" }, h("span", {}, `${T("sane")} ${p.sane}/2`), " ", h("span", {}, `${T("insane")} ${p.mad}/3`)) : h("div", { class: "pts" }, T("points", p.points, g.goal)),
      tags(i, mine), p.out && !p.gone && h("span", { class: "tag" }, T("out")), p.safe && h("span", { class: "tag safe pop" }, T("safe")), p.shield && !p.out && h("span", { class: "tag safe" }, T("shield")), p.insane && !p.out && h("span", { class: "tag strange" }, T("insane"))),
    (!mine || shown !== null) && h("div", { class: "backs" }, shown !== null ? chip(shown) : Array.from({ length: p.cards }, back)),
    h("div", { class: "chips", "aria-label": T("played") }, p.played.map(chip)));
}
function myPanel(g) {
  const me = g.players[room.you], mine = !stage && g.turn === room.you;
  return h("div", { class: "panel mine" + (mine ? " turn" : "") },
    h("p", { class: "status", role: "status" }, mine ? T({ keep: "keepTurn", deal: "dealTurn" }[g.phase] ?? "yourTurn") : me.out ? T("youAreOut") : stage || g.turn === room.you ? "\u00a0" : T("theirTurn", room.seats[g.turn].name)),
    h("div", { class: "hand" }, g.hand.map((c, i) => {
      const blocked = mine && g.phase === "play" && g.options[c].blocked;
      return bigCard(c, mine && g.phase !== "deal" ? { "aria-pressed": String(pick.at === i), disabled: blocked, onclick: () => { pick = pick.at === i ? {} : { at: i, card: c }; render(); document.getElementById("action")?.scrollIntoView({ block: "nearest", behavior: "smooth" }); } } : {});
    })),
    mine && Object.values(g.options ?? {}).some((o) => o.blocked) && h("p", { class: "muted" }, isDeep() ? T("mustKey", Object.keys(g.options).filter((c) => !g.options[c].blocked).map(cardName).join(" / ")) : T("must8", cardName(8))),
    mine && g.phase === "deal" && dealPanel(g),
    mine && pick.card !== undefined && (g.phase === "keep" ? keepPanel(g) : playPanel(g)),
    news(recent(g.log)));
}

// What the chosen card can do. In the deep game that depends on which of its two effects is used.
function sideOf(g) {
  const o = g.options?.[pick.card];
  return !isDeep() ? o : !o ? null : !o.mad ? o.sane : pick.mad === undefined ? null : pick.mad ? o.mad : o.sane;
}
function playPanel(g) {
  const side = sideOf(g), deep = isDeep(), targets = side?.targets ?? [], guesses = deep ? [0, 2, 3, 4, 5, 6, 7, 8] : [0, 2, 3, 4, 5, 6, 7, 8, 9];
  const needGuess = numberOf(pick.card) === 1 && targets.length > 0;
  if (targets.length === 1) pick.target = targets[0];
  const ready = side && (!targets.length || (targets.includes(pick.target) && (!needGuess || pick.guess !== undefined)));
  const choose = (key, value) => () => { pick[key] = value; render(); };
  // A number in the deep game can be two different cards.
  const both = (n) => (n ? [n, n + 10] : [10]).map(cardName).join(" / ");
  return h("div", { id: "action" },
    deep && g.options[pick.card].mad && [h("h2", {}, T("chooseSide")), h("div", { class: "choices sides" }, [false, true].map((mad) =>
      h("button", { class: mad ? "strange" : "", "aria-pressed": String(pick.mad === mad), onclick: () => { Object.assign(pick, { mad, target: undefined }); render(); } }, h("b", {}, T(mad ? "madSide" : "normalSide")), h("small", {}, mad ? madRule(pick.card) : rule(pick.card)))))],
    targets.length > 0 && [h("h2", {}, T("chooseTarget")), h("div", { class: "choices people" }, targets.map((i) =>
      h("button", { "aria-pressed": String(pick.target === i), onclick: choose("target", i) }, room.seats[i].name, i === room.you && ` (${T("you")})`)))],
    side?.needsTarget && !targets.length && h("p", {}, T("noTarget")),
    needGuess && [h("h2", {}, T("chooseGuess")), h("div", { class: "choices", id: "guesses" }, guesses.map((c) =>
      h("button", { "aria-pressed": String(pick.guess === c), onclick: choose("guess", c) }, drawing(deep && !c ? 10 : c), `${c} ${deep ? both(c) : cardName(c)}`)))],
    h("div", { class: "row" }, h("button", { class: "main", id: "confirm", disabled: !ready, onclick: () => net.send({ t: "play", card: pick.card, target: pick.target, guess: pick.guess, mad: deep ? !!pick.mad : undefined }) }, T("play", cardName(pick.card))),
      h("button", { onclick: () => { pick = {}; render(); } }, T("cancel"))));
}
// After the insane effect of Nyarlathotep: tap two players to swap what they will get.
function dealPanel(g) {
  const cards = (pick.deal ??= g.pool.map(([, c]) => c));
  const tap = (k) => () => {
    if (pick.from === undefined) pick.from = k;
    else { [cards[k], cards[pick.from]] = [cards[pick.from], cards[k]]; pick.from = undefined; }
    render();
  };
  return h("div", { id: "action" }, h("p", {}, T("dealHow")), h("div", { class: "choices", id: "dealing" }, g.pool.map(([seat], k) =>
    h("button", { "aria-pressed": String(pick.from === k), onclick: tap(k) }, drawing(cards[k]), h("span", {}, h("b", {}, room.seats[seat].name), h("br"), `${numberOf(cards[k])} ${cardName(cards[k])}`)))),
    h("button", { class: "main", id: "confirm", onclick: () => net.send({ t: "deal", cards }) }, T("dealDone")));
}
function keepPanel(g) {
  const under = g.hand.filter((_, i) => i !== pick.at);
  if (pick.flip) under.reverse();
  return h("div", { id: "action" }, h("p", {}, T("under", cardName(under.at(-1)))),
    h("div", { class: "row" }, h("button", { class: "main", id: "confirm", onclick: () => net.send({ t: "keep", card: pick.card, under }) }, T("keep", cardName(pick.card))),
      under.length > 1 && h("button", { onclick: () => { pick.flip = !pick.flip; render(); } }, T("swapOrder"))));
}
function results(g, isHost) {
  const r = g.result, ended = g.phase === "matchEnd", shown = r.hands.map((c, i) => [c, i]).filter(([c]) => c !== null);
  return h("div", { class: "panel mine turn", id: "results" },
    ended && h("h1", {}, T("champion", list(r.champions))),
    r.winners.length > 0 && h("p", { class: "status" }, T(r.winners.length > 1 ? "winsMany" : "wins", list(r.winners))),
    !r.winners.length && !ended && h("p", { class: "status" }, T("nobodyWon")),
    isDeep() && r.winners.length > 0 && h("p", {}, T(r.mad ? "wonMad" : "wonSane")),
    r.bonus !== null && h("p", {}, T("bonus", who(r.bonus).trim(), cardName(0))),
    shown.length > 0 && h("div", { class: "row" }, h("span", { class: "muted" }, T("finalHands")), shown.map(([c, i]) => h("span", { class: "row" }, room.seats[i].name, chip(c)))),
    h("div", { class: "row", style: "margin-top:.8rem" }, isHost
      ? ended ? [h("button", { class: "main", id: "next", disabled: room.seats.filter((s) => !s.gone).length < 2, onclick: () => net.send({ t: "start" }) }, T("again")), h("button", { onclick: () => net.send({ t: "lobby" }) }, T("lobby"))]
        : h("button", { class: "main", id: "next", onclick: () => net.send({ t: "next" }) }, T("next"))
      : h("span", { class: "muted" }, T(ended ? "waitHost" : "waitNext", room.seats[room.host].name))));
}
// The last few events, plus the latest secret one, so a card you have seen stays in view.
function recent(log) {
  const last = log.slice(-3), secret = log.findLast((e) => e.secret);
  return secret && !last.includes(secret) ? [secret, ...last] : last;
}
const line = (e) => TEXT[lang].log[e.t](e, Object.assign((seat, mid) => who(seat, mid), { you: room.you }), label).trim() + (lang === "en" ? "." : "。");
function news(events) {
  return h("ul", { class: "news" }, [...events].reverse().map((e) =>
    h("li", { class: e.secret ? "secret" : "" }, e.secret && h("em", {}, T("secret")), line(e))));
}
function guide() {
  // Outside a room both games are explained. Inside one, only the one being played.
  const picture = (game, c) => h("span", { svg: art(game, c) });
  const classic = () => h("details", { class: "panel", id: "guide" }, h("summary", {}, room ? T("rules") : `${T("rules")}: ${T("classic")}`), h("ul", {}, TEXT[lang].how.map((l) => h("li", {}, l))),
    h("div", { class: "guide" }, COPIES.map((n, c) => h("div", {}, picture(theme(), c), h("span", {}, h("strong", {}, `${c} ${cardName(c)}`), " ", h("small", {}, T("copies", n)), h("br"), rule(c))))));
  const say = (text) => fill(text, "deep");
  const deep = () => h("details", { class: "panel", id: room ? "guide" : "guide-deep" }, h("summary", {}, room ? T("rules") : `${T("rules")}: ${DEEP.title[lang]}`), h("h2", {}, T("deepName")), h("ul", {}, TEXT[lang].deepHow.map((l) => h("li", {}, say(l)))),
    h("div", { class: "guide" }, [10, 1, 11, 2, 12, 3, 13, 4, 14, 5, 15, 6, 16, 7, 17, 8, 18].map((c) => h("div", { class: c >= 10 ? "strange" : "" }, picture("deep", c), h("span", {}, h("strong", {}, `${c % 10} ${nameIn("deep", c)}`), " ", c !== 10 && h("small", {}, T("copies", DEEP.copies[c])), h("br"), say(TEXT[lang].deepCards[c === 10 ? 10 : c % 10]),
      c > 10 && [h("br"), h("b", {}, T("madSide")), " ", say(TEXT[lang].madCards[c])])))),
    h("p", { class: "muted", id: "credit" }, T("credit")));
  return !room ? h("div", {}, classic(), deep()) : isDeep() ? deep() : classic();
}

// --- Start ------------------------------------------------------------------------------------------
window.addEventListener("langchange", () => { lang = I18N.lang; render(); });
window.addEventListener("hashchange", () => {
  const next = location.hash.slice(1).toUpperCase();
  if (next && next !== room?.code) location.reload();
});
render();
if (code && store.get("seat." + code)) net.connect({ t: "rejoin", code, token: store.get("seat." + code) });
