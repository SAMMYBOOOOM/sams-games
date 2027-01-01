// The poker pages: the menu, games against the computer, online rooms, and the table. Both
// ways of playing are drawn from the same thing, one player's view: see viewOf() in cards.js.
// In Safecrackers and Last Card people act out of turn, so each brings its own table and menu: "live", made in its own folder.
import { codeFromLink, connection, familyTabs, h, storage } from "/assets/client.js";
import { openLobby, openSwitch } from "/assets/lobby.js";
import { PICTURES, RANKS, back, face } from "./art.js";
import { rankOf, shuffled, suitOf } from "./cards.js";
import { ABOUT, SHORT, TEXT, TITLES } from "./text.js";

const SAMPLES = { // for "How to play"
  big2: [["single", [16]], ["pair", [20, 22]], ["triple", [24, 25, 26]], ["straight", [8, 13, 18, 23, 24]], ["flush", [2, 14, 22, 30, 42]], ["full", [28, 29, 31, 4, 5]], ["four", [32, 33, 34, 35, 1]], ["straightflush", [27, 31, 35, 39, 43]]],
  doudizhu: [["single", [16]], ["pair", [20, 22]], ["three", [24, 25, 26]], ["threeone", [24, 25, 26, 4]], ["threetwo", [24, 25, 26, 4, 5]], ["run", [8, 13, 18, 23, 24]], ["pairs", [8, 9, 12, 14, 17, 19]], ["plane", [8, 9, 10, 12, 13, 14]], ["planeones", [8, 9, 10, 12, 13, 14, 0, 29]],
    ["planetwos", [8, 9, 10, 12, 13, 14, 0, 1, 29, 30]], ["fourtwo", [24, 25, 26, 27, 1, 38]], ["fourpairs", [24, 25, 26, 27, 1, 2, 36, 38]], ["bomb", [20, 21, 22, 23]], ["rocket", [52, 53]]],
  safecrackers: [["h0", [47, 41, 24, 14, 1]], ["h1", [28, 30, 45, 21, 4]], ["h2", [40, 43, 16, 17, 33]], ["h3", [24, 25, 26, 44, 5]], ["h4", [16, 21, 26, 31, 32]], ["h5", [46, 38, 26, 14, 2]], ["h6", [36, 37, 39, 8, 10]], ["h7", [20, 21, 22, 23, 47]], ["h8", [19, 23, 27, 31, 35]], ["h9", [29, 33, 37, 41, 45]]],
};

export function runPoker(id, rules, brain, makeLive = null) {
const app = document.getElementById("app"), store = storage(id + "."), shared = storage("poker."), still = matchMedia("(prefers-reduced-motion: reduce)");
let lang = I18N.lang, mode = null; // null (the menu), computer or online
let solo = null, room = null, code = codeFromLink(), notice = "", copied = false;
let picked = new Set(), message = "", shownHints = -1, bySuit = false, before = null, thinking = null, asked = 0, ticking = null, ahead = Infinity, swipe = null, waiting = false, tapped = 0, showing = null, finger = false;

const T = (key, ...args) => TEXT[id][lang][key].replace(/\{(\d)\}/g, (_, i) => args[i]);
T.list = (key) => TEXT[id][lang][key];
const live = makeLive?.({ T, lang: () => lang, act: doNow, render: () => render(), nameOf: (g, p) => nameOf(g, p), cardName: (c) => cardName(c), online: () => mode === "online" }) ?? null;
const savedName = () => shared.get("name") ?? storage("boards.").get("name") ?? storage("cards.").get("name") ?? "";
const enter = (at, name) => { code = at; net.connect({ t: "join", code: at, name, kind: id }); };
const lobby = openLobby("/poker/ws", {
  describe: (r) => [TITLES[r.kind][lang], r.timer && T("clock")].filter(Boolean).join(" · "),
  join(r) {
    const name = typedName();
    notice = name ? "" : "bad_name";
    if (name) return enter(r.code, name);
    render();
    document.getElementById("name").focus();
  },
});
const net = connection("/poker/ws", { message: receive, lost: render });
// What this player sees, or null.
const game = () => (mode === "online" ? room?.game : solo && view(0));
const view = (at) => (makeLive ? { ...rules.view(solo.state, at), people: solo.people } : { ...rules.view(solo.state, at), round: solo.round, score: solo.score, people: solo.people });
const mine = (g) => !!g && !live && g.winner === null && g.turn === g.you;

// --- Online -------------------------------------------------------------------------------------------
function receive(m) {
  if (m.t === "seat") {
    ahead = Infinity;
    code = m.code;
    store.set("seat." + code, m.token);
    store.set("last", code);
    net.remember({ t: "rejoin", code, token: m.token });
    history.replaceState(null, "", "#" + code);
  } else if (m.t === "goto") {
    sessionStorage.setItem("poker.enter", m.code);
    location.href = `/poker/${m.kind}/#${m.code}`;
  } else if (m.t === "bye") {
    if (m.why !== "elsewhere") return goHome();
    net.state = "elsewhere";
    render();
  } else if (m.t === "error") {
    if (m.code === "no_room" || m.code === "no_seat") {
      store.set("seat." + code, null);
      if (store.get("last") === code) store.set("last", null);
      return goHome(m.code);
    }
    if (!room) net.close();
    notice = ["not_your_turn", "bad_target", "wrong_phase"].includes(m.code) ? "" : m.code; // the table had already moved on
    render();
  } else if (m.t === "room") {
    const was = mine(room?.game);
    room = m;
    mode = "online";
    notice = "";
    if (m.game) {
      ahead = Math.min(ahead, Date.now() - m.now);
      m.game.ends = m.game.deadline && m.game.deadline + ahead;
      if (mine(m.game) && !was) navigator.vibrate?.(40);
    } else before = null;
    render();
  }
}
function goHome(why = "") {
  net.close();
  if (room) { store.set("seat." + room.code, null); store.set("last", null); }
  clearTimeout(thinking);
  asked++;
  mode = room = solo = before = null;
  live?.left?.();
  picked.clear();
  code = "";
  notice = why;
  history.replaceState(null, "", location.pathname);
  render();
}
async function copyLink() {
  const url = `${location.origin}${location.pathname}#${room.code}`;
  try { await navigator.clipboard.writeText(url); copied = true; } catch { window.prompt(T("share"), url); }
  render();
  setTimeout(() => { copied = false; if (room && !room.game) render(); }, 2000);
}

// --- Against the computer ---------------------------------------------------------------------------------
let worker = null;
function think(seen, level) { // the computer player is given only its own view
  return new Promise((done) => {
    const now = ++asked, here = () => done(brain.choose(seen, level === "hard" ? "medium" : level));
    try {
      worker ??= new Worker("/poker/thinker.js", { type: "module" });
      worker.onmessage = ({ data }) => { if (data.id === now) done(data.move); };
      worker.onerror = () => { worker = null; here(); }; // an old browser
      worker.postMessage({ id: now, game: id, view: seen, level, ms: 900 });
    } catch { here(); }
  });
}
function begin(level, size) {
  const empty = Array(live ? size : rules.SEATS).fill(0);
  solo = live ? { people: empty.map((_, i) => (i ? { bot: true } : { online: true })), state: rules.newGame(size, level) } : { level, round: 1, score: empty, people: empty.map((_, i) => (i ? { bot: true } : { online: true })), state: rules.newRound() };
  mode = "computer";
  notice = "";
  before = null;
  render();
  scrollTo(0, 0);
  others();
}
function played() {
  const s = solo.state;
  if (s.winner !== null) solo.score = solo.score.map((n, p) => n + s.points[p]);
  render();
  others();
}
function others() {
  clearTimeout(thinking);
  const now = solo, { state } = solo;
  if (live) {
    thinking = setTimeout(() => {
      if (solo !== now || mode !== "computer") return;
      for (const p of shuffled(solo.people.length)) {
        const m = p && brain.choose(rules.view(state, p));
        if (m && rules.act(state, p, m)) { render(); return others(); }
      }
    }, rules.pace ? 650 * (live.pace ?? rules.pace)(state) : Math.min(650, 1950 / (solo.people.length - 1)));
    return;
  }
  if (state.winner !== null || state.turn === 0) return;
  const from = Date.now();
  thinking = setTimeout(async () => {
    const m = await think(rules.view(state, state.turn), solo.level), rest = Math.max(0, 750 - (Date.now() - from));
    thinking = setTimeout(() => { if (solo === now && solo.state === state && mode === "computer" && rules.play(state, state.turn, m)) played(); }, rest);
  }, 250);
}
function next() {
  if (mode === "online") return net.send({ t: "next" });
  if (solo.state.winner === null) return;
  solo.round++;
  solo.state = rules.newRound();
  render();
  others();
}

// For a game without turns.
function doNow(m) {
  if (mode === "online") return net.send({ ...m, t: "place" });
  if (!rules.act(solo.state, 0, m)) return;
  render();
  others();
}

// --- Playing ------------------------------------------------------------------------------------------------
function act(m) {
  const g = game();
  if (!mine(g)) return;
  if (m.cards) {
    const why = m.cards.length ? rules.wrong(g, m.cards) : "what";
    if (why) { message = T(why); return refresh(); }
  }
  message = "";
  picked.clear();
  if (mode === "online") { refresh(); return net.send({ ...m, t: "place" }); }
  if (rules.play(solo.state, 0, m)) played();
}
function suggest() { // each press shows the next idea
  const g = game(), list = brain.hints(g);
  if (!list.length) return;
  shownHints = (shownHints + 1) % list.length;
  picked = new Set(list[shownHints]);
  message = "";
  refresh();
}
const toggle = (c) => { picked.has(c) ? picked.delete(c) : picked.add(c); };
const lifted = () => { swipe = null; if (waiting) { waiting = false; render(); } };
// Sliding a finger along the cards picks them all up, or puts them down.
const cardAt = (e) => document.elementFromPoint(e.clientX, e.clientY)?.closest?.(".mine .card");
function slide(e) {
  if (!swipe) return;
  const over = cardAt(e);
  if (over) swipe.to = +over.dataset.at;
  const [a, b] = [swipe.from, swipe.to].sort((x, y) => x - y);
  document.querySelectorAll(".mine .card").forEach((c) => c.classList.toggle("sweep", a !== b && +c.dataset.at >= a && +c.dataset.at <= b));
}
function drop() {
  if (!swipe) return;
  const [a, b] = [swipe.from, swipe.to].sort((x, y) => x - y), cards = [...document.querySelectorAll(".mine .card")];
  const own = cards.filter((c) => +c.dataset.at >= a && +c.dataset.at <= b).map((c) => +c.dataset.card), up = own.some((c) => !picked.has(c));
  own.forEach((c) => (up ? picked.add(c) : picked.delete(c)));
  tapped = Date.now();
  message = "";
  refresh();
}
window.addEventListener("pointermove", (e) => { if (swipe) slide(e); });
window.addEventListener("pointerup", () => { if (swipe) { drop(); lifted(); } });
window.addEventListener("pointercancel", () => { document.querySelectorAll(".sweep").forEach((c) => c.classList.remove("sweep")); lifted(); });

// --- Words ------------------------------------------------------------------------------------------------
const cardName = (c) => (c > 51 ? T("joker" + (c - 52)) : T(["diamonds", "clubs", "hearts", "spades"][suitOf(c)], RANKS[rankOf(c)]));
function nameOf(g, p) {
  if (p === g.you) return T("you");
  const who = g.people[p];
  return who.bot ? T("robot", g.people.slice(0, p + 1).filter((x) => x.bot).length) : who.name;
}
const small = (cards) => h("span", { class: "few", role: "img", "aria-label": cards.map(cardName).join(", "), svg: cards.map(face).join("") });
const ordered = (hand) => (bySuit ? [...hand].sort((a, b) => suitOf(a) - suitOf(b) || a - b) : [...hand]).reverse(); // high cards first, as people hold them
const signed = (n) => (n > 0 ? "+" : "") + n;

// --- Screens ------------------------------------------------------------------------------------------------
function render() {
  if (swipe || finger) { waiting = true; return; } // drawing now would lose the card under the finger
  document.title = `${T("title")} - Sam's Games`;
  const typed = [...app.querySelectorAll("input[type=text]")].map((i) => [i.id, i.value]), timed = document.getElementById("timed")?.checked, opened = document.getElementById("guide")?.open;
  mode === null && net.state !== "elsewhere" ? lobby.start() : lobby.stop();
  const top = [];
  if (mode === "online" && net.state === "lost") top.push(h("p", { class: "notice", role: "status" }, T("reconnecting")));
  if (notice) top.push(h("p", { class: "notice", role: "alert" }, TEXT[id][lang].errors[notice] ?? TEXT[id][lang].errors.other));
  const g = game();
  if (!live) pauseAtEnd(g);
  const body = net.state === "elsewhere" ? [h("div", { class: "panel" }, h("p", {}, T("elsewhere")), h("button", { class: "main", onclick: () => { net.state = "idle"; net.connect(); } }, T("useHere")))]
    : mode === null ? menu() : !g ? waitingRoom() : board(g);
  app.replaceChildren(...top, ...body, guide());
  for (const [key, value] of typed) if (document.getElementById(key)) document.getElementById(key).value = value;
  if (timed && document.getElementById("timed")) document.getElementById("timed").checked = true;
  if (opened) document.getElementById("guide").open = true;
  cancelAnimationFrame(ticking);
  if (g && net.state !== "elsewhere") { if (live) { live.drawn(g); tick(); } else { refresh(); move(g); tick(); } }
}
// The last cards stay on the table for a moment before the results.
function pauseAtEnd(g) {
  if (!g || g.winner === null) showing = null;
  else if (before && !before.over && before.round === g.round && !showing) {
    showing = {};
    const now = showing;
    setTimeout(() => { if (showing === now) { showing = { done: true }; render(); } }, 2200);
  } else showing ??= { done: true };
}
function typedName() {
  const value = document.getElementById("name").value.trim();
  if (value) shared.set("name", value);
  return value;
}
function menu() {
  const go = (m) => { notice = ""; net.connect(m); }, last = store.get("last");
  const online = h("div", { class: "panel" }, h("h2", {}, T("online")), h("p", { class: "muted" }, T("fill")),
    h("label", {}, h("span", {}, T("yourName")), h("input", { type: "text", id: "name", maxlength: 16, autocomplete: "nickname", value: savedName() })),
    h("div", { class: "two" },
      h("form", { id: "joinform", onsubmit: (e) => { e.preventDefault(); notice = ""; enter(document.getElementById("code").value.trim().toUpperCase(), typedName()); } },
        h("label", {}, h("span", {}, T("code")), h("input", { type: "text", id: "code", maxlength: 5, autocomplete: "off", autocapitalize: "characters", spellcheck: "false", value: code })), h("button", { class: code ? "main" : "" }, T("join"))),
      h("div", {}, live?.about && h("p", { class: "muted" }, live.about()), (!live || rules.TURNS) && [h("label", { class: "check" }, h("input", { type: "checkbox", id: "timed" }), h("span", {}, T("clock"))), h("p", { class: "muted" }, T("clockAbout"))],
        h("button", { id: "create", class: code ? "" : "main", onclick: () => go({ t: "create", kind: id, name: typedName(), timer: !!document.getElementById("timed")?.checked, ...live?.wish?.() }) }, T("create")))));
  const here = live ? live.menu(begin) : h("div", { class: "panel" }, h("h2", {}, T("computer")), h("div", { class: "levels" }, ["easy", "medium", "hard"].map((l) => h("button", { id: l, class: "main", onclick: () => begin(l) }, T(l)))), h("p", { class: "muted" }, T("levels")));
  return [h("h1", {}, T("title")),
    familyTabs(Object.keys(TITLES).map((k) => ({ href: `/poker/${k}/`, here: k === id, picture: PICTURES[k](), title: SHORT[k][lang], about: ABOUT[k][lang] }))),
    h("p", { class: "muted" }, T("intro")),
    last && store.get("seat." + last) && h("p", {}, h("button", { id: "back", class: "main", onclick: () => { code = last; go({ t: "rejoin", code: last, token: store.get("seat." + last) }); } }, T("back", last))),
    ...(code ? [online, lobby.element, here] : [here, online, lobby.element])].filter(Boolean);
}
function leave() {
  if (mode !== "online") goHome();
  else if (!room.game || confirm(T("leaveSure"))) net.send({ t: "leave" });
}
function waitingRoom() {
  const host = room.host === room.you, enough = room.seats.length > 1;
  return [h("div", { class: "panel" }, h("span", { class: "muted" }, T("code")), h("div", { class: "bigcode", id: "roomcode" }, room.code), room.timer && h("p", { class: "muted" }, T("clock")),
    h("h2", {}, `${T("players")} ${room.seats.length}/${room.size}`), h("ul", { class: "sitting" }, room.seats.map((s, i) => h("li", {}, h("strong", {}, s.name), i === room.host && ` · ${T("host")}`, i === room.you && ` · ${T("you")}`, !s.online && ` · ${T("offline")}`))),
    live ? live.waiting(room, host, net.send) : h("p", { class: "muted" }, T("fill")), openSwitch(room, net.send),
    h("div", { class: "row" }, host && h("button", { class: "main", id: "start", disabled: !enough, onclick: () => net.send({ t: "start" }) }, T("start")), h("button", { class: enough ? "" : "main", onclick: copyLink }, T(copied ? "copied" : "share")), h("button", { id: "leave", onclick: leave }, T("leave"))),
    h("p", { class: "muted" }, host ? !enough && T("needTwo") : T("waitHost", room.seats[room.host].name)))];
}
function seat(g, p) {
  const who = g.people[p], n = g.counts[p], did = g.acts[p], over = g.winner !== null;
  const said = g.phase === "bid" ? (g.bids[p] === null ? "" : g.bids[p] ? T("bid", g.bids[p]) : T("noBid")) : did === "pass" ? T("passed") : "";
  return h("div", { class: `seat${!over && g.turn === p ? " turn" : ""}${p === g.landlord ? " boss" : ""}`, "data-place": p },
    h("b", {}, nameOf(g, p)), g.landlord !== undefined && g.landlord !== null && h("small", { class: "role" }, T(p === g.landlord ? "landlord" : "farmer")),
    !who.bot && p !== g.you && (who.gone || !who.online) && h("small", {}, T(who.gone ? "left" : "offline")),
    p !== g.you && h("span", { class: "count" }, h("span", { svg: back }), h("strong", { class: n === 1 ? "last" : "" }, n === 1 && !over ? T("last") : T("cards", n))), h("span", { class: "said" }, said));
}
function board(g) {
  if (live) return [h("div", { class: "table" }, h("div", { class: "row spread oneline" }, live.top(g), h("button", { id: "leave", onclick: leave }, T(mode === "online" ? "leave" : "menu"))), live.board(g), mode === "online" && g.phase === "done" && room.host === room.you && h("div", { class: "row centre" }, h("button", { id: "lobby", onclick: () => net.send({ t: "lobby" }) }, T("lobby"))))];
  const over = g.winner !== null && !!showing?.done, n = g.counts.length, rest = Array.from({ length: n - 1 }, (_, i) => (g.you + 1 + i) % n), T0 = g.table, online = mode === "online", ddz = id === "doudizhu";
  const middle = over ? results(g) : h("div", { class: "middle", "data-round": g.round }, ddz && h("div", { class: "extra" }, h("small", {}, T("bottom")), g.bottom ? small(g.bottom) : h("span", { class: "few", svg: back.repeat(3) }), g.bid > 0 && h("small", { id: "worth" }, T("worth", rules.worth(g)))),
    h("div", { class: "laid", "aria-live": "polite" }, T0 ? [h("small", {}, `${nameOf(g, T0.by)} · ${T(T0.kind.type).split(/[:：]/)[0]}`), small(ddz ? grouped(T0.cards) : T0.cards)] : g.phase !== "bid" && g.gone.length ? h("small", {}, T("nothing")) : ""));
  return [h("div", { class: "table" }, h("div", { class: "row spread oneline" }, h("span", { class: "muted" }, T("round", g.round)), h("div", { class: "row" }, h("button", { id: "leave", onclick: leave }, T(online ? "leave" : "menu")))),
    h("div", { class: "felt" }, h("div", { class: "seats" }, rest.map((p) => seat(g, p))), middle),
    h("div", { class: "clock", "aria-hidden": "true" }, h("div")), h("div", { class: "say", role: "status" }),
    !over && [h("div", { class: "me" }, seat(g, g.you), id === "big2" && h("button", { id: "sort", onclick: () => { bySuit = !bySuit; render(); } }, T(bySuit ? "sortRank" : "sortSuit"))), hand(g)],
    h("div", { class: "row centre" }, over ? [h("button", { class: "main", id: "next", onclick: next }, T("next")), online && room.host === room.you && h("button", { id: "lobby", onclick: () => net.send({ t: "lobby" }) }, T("lobby"))]
      : g.phase === "bid" ? [0, 1, 2, 3].map((b) => h("button", { class: `bid${b ? " main" : ""}`, "data-bid": b, disabled: !mine(g) || (b > 0 && b <= g.bid), onclick: () => act({ bid: b }) }, b ? T("bid", b) : T("noBid")))
        : [h("button", { id: "pass", onclick: () => act({ pass: true }) }, T("pass")), h("button", { id: "hint", onclick: suggest }, T("hint")), h("button", { class: "main", id: "play", onclick: () => act({ cards: [...picked] }) }, T("play"))]))];
}
// Triplets and fours first, then what goes with them.
const grouped = (cards) => { const many = (c) => cards.filter((x) => rankOf(x) === rankOf(c)).length; return [...cards].sort((a, b) => many(b) - many(a) || a - b); };
function hand(g) {
  const cards = ordered(g.hand), rows = cards.length > 10 ? 2 : 1, each = Math.ceil(cards.length / rows);
  for (const c of picked) if (!cards.includes(c)) picked.delete(c);
  return h("div", { class: "mine", role: "group", "aria-label": T("yourCards"), onpointerdown: (e) => { const c = e.target.closest(".card"); swipe = c && e.isPrimary && !e.button ? { from: +c.dataset.at, to: +c.dataset.at } : null; if (c?.hasPointerCapture?.(e.pointerId)) c.releasePointerCapture(e.pointerId); } },
    Array.from({ length: rows }, (_, r) => h("div", { class: "cards", style: `--n: ${Math.max(each, 7)}` }, cards.slice(r * each, (r + 1) * each).map((c, i) => h("button", { type: "button", class: "card", "data-card": c, "data-at": r * each + i, "aria-label": cardName(c), svg: face(c),
      onclick: () => { if (Date.now() - tapped < 500) return; toggle(c); // a keyboard or screen reader: fingers and mice are done already
        message = ""; refresh(); } })))));
}
function results(g) {
  const ddz = id === "doudizhu";
  return h("div", { class: "results" }, g.spring && h("p", { class: "status" }, T("spring")), h("div", { class: "laid final" }, h("small", {}, `${T("lastPlay")}: ${nameOf(g, g.winner)} · ${T(g.table.kind.type).split(/[:：]/)[0]}`), small(ddz ? grouped(g.table.cards) : g.table.cards)), h("table", {}, h("thead", {}, h("tr", {}, h("th", {}, T("players")), h("th", {}, T("points")), h("th", {}, T("total")))),
    h("tbody", {}, g.people.map((_, p) => [h("tr", { class: p === g.winner ? "won" : "" }, h("th", {}, nameOf(g, p), ddz && h("small", {}, " " + T(p === g.landlord ? "landlord" : "farmer"))), h("td", {}, signed(g.points[p])), h("td", {}, signed(g.score[p]))),
      g.hands[p].length > 0 && h("tr", { class: "left" }, h("td", { colspan: 3 }, small([...g.hands[p]].reverse())))]))));
}
// Brings the chosen cards, the buttons and the words up to date, without drawing the table again.
function refresh() {
  const g = game();
  if (!g || !app.querySelector(".table")) return;
  const turn = mine(g), over = g.winner !== null;
  app.querySelectorAll(".mine .card").forEach((c) => { c.classList.remove("sweep"); c.setAttribute("aria-pressed", String(picked.has(+c.dataset.card))); });
  const bid = g.phase === "bid", can = turn && !bid && rules.legal(g, g.hand).length > 0, cards = [...picked], on = (key, yes) => { const b = document.getElementById(key); if (b) b.disabled = !yes; };
  on("pass", turn && g.table);
  on("hint", can);
  on("play", turn && cards.length > 0);
  document.getElementById("play")?.classList.toggle("ready", turn && cards.length > 0 && !rules.wrong(g, cards));
  document.getElementById("pass")?.classList.toggle("main", turn && !!g.table && !can);
  const ddz = id === "doudizhu", team = ddz && over && (g.winner === g.landlord) === (g.you === g.landlord);
  const words = over ? (ddz ? `${T(team ? "won" : g.winner === g.landlord ? "landlordWins" : "farmersWin")}` : g.winner === g.you ? T("won") : T("lost", nameOf(g, g.winner))) : turn ? T("yourTurn") : T("turn", nameOf(g, g.turn));
  const kind = cards.length && !bid ? (ddz ? rules.kindsOf(cards)[0] : rules.kindOf(cards)) : null;
  const more = over ? "" : message || (kind ? T(kind.type).split(/[:：]/)[0] : bid ? (turn ? T("bidAsk") : g.again ? T("again") : T("bidding")) : !turn ? "" : g.opening ? T("opening") : !g.table ? T("lead") : can ? T("beat") : T("cant"));
  app.querySelector(".say").replaceChildren(h("p", { class: "status" }, words), h("small", {}, more));
  document.title = (mode === "online" && turn ? "● " : "") + `${T("title")} - Sam's Games`;
}
// Cards just played come from whoever played them, and a new hand is dealt out.
function move(g) {
  const old = before;
  before = { round: g.round, gone: g.gone.length, again: g.again, phase: g.phase, over: g.winner !== null };
  if (!old || g.turn === g.you !== old.mine) shownHints = -1;
  before.mine = g.turn === g.you;
  const dealt = !old || old.round !== g.round || old.again !== g.again, played = !dealt && g.gone.length > old.gone;
  if (dealt) { if (old || solo) Sound.play("deal"); }
  else if (played) Sound.play(["bomb", "rocket"].includes(g.table?.kind.type) ? "boom" : "card");
  if (old && g.winner !== null && !old.over) Sound.play((id === "doudizhu" ? (g.winner === g.landlord) === (g.you === g.landlord) : g.winner === g.you) ? "win" : "lose", 600);
  else if (old && mode === "online" && before.mine && !old.mine && g.winner === null) Sound.play("turn", 300);
  if (still.matches) return;
  const slideIn = { duration: 300, easing: "cubic-bezier(.2,.8,.3,1)", fill: "backwards" };
  if (!old || old.round !== g.round || old.again !== g.again) return app.querySelectorAll(".mine .card").forEach((c, i) => c.animate([{ transform: "translateY(-9rem) rotate(-8deg)", opacity: 0 }, { transform: "none", opacity: 1 }], { ...slideIn, delay: i * 28 }));
  if ((g.winner !== null && showing?.done) || g.gone.length <= old.gone || !g.table) return;
  const from = app.querySelector(`[data-place="${g.table.by}"]`)?.getBoundingClientRect(), laid = app.querySelector(".laid .few"), to = laid?.getBoundingClientRect();
  if (from && to) laid.animate([{ transform: `translate(${from.x + from.width / 2 - to.x - to.width / 2}px, ${from.y + from.height / 2 - to.y - to.height / 2}px) scale(.6)`, opacity: 0.4 }, { transform: "none", opacity: 1 }], slideIn);
}
function tick() {
  cancelAnimationFrame(ticking);
  const bar = app.querySelector(".clock"), g = game();
  if (!bar || !g) return;
  bar.style.visibility = g.ends ? "" : "hidden";
  if (!g.ends) return;
  const left = Math.max(0, g.ends - Date.now()) / g.limit;
  bar.firstChild.style.transform = `scaleX(${left})`;
  if (left > 0) ticking = requestAnimationFrame(tick);
}
function guide() {
  return h("details", { class: "panel", id: "guide" }, h("summary", {}, T("rules")), h("ul", {}, TEXT[id][lang].how.map((line) => h("li", {}, line))), SAMPLES[id] && [h("h3", {}, T("plays")),
    h("ol", { class: "samples" }, SAMPLES[id].map(([type, cards]) => h("li", {}, h("span", {}, T(type)), small(cards))))], live?.guide());
}

// Where others act at any time, the table isn't redrawn between a finger going down and its tap.
if (makeLive) {
  const free = () => { finger = false; lifted(); };
  window.addEventListener("pointerdown", () => { finger = !!game(); });
  window.addEventListener("click", free);
  window.addEventListener("pointercancel", free);
  window.addEventListener("pointerup", () => setTimeout(free, 400));
}
window.addEventListener("langchange", () => { lang = I18N.lang; render(); });
window.addEventListener("hashchange", () => { const c = codeFromLink(); if (c && c !== room?.code) location.reload(); });
const sent = sessionStorage.getItem("poker.enter");
sessionStorage.removeItem("poker.enter");
render();
if (code && store.get("seat." + code)) net.connect({ t: "rejoin", code, token: store.get("seat." + code) });
else if (code && sent === code && savedName()) enter(code, savedName());
}
