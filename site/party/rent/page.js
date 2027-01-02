// The page of Rent Is Due: the menu, and the waiting room for games online. The game itself is in show.js and table.js.
import { codeFromLink, connection, h, storage } from "/assets/client.js";
import { openLobby, openSwitch } from "/assets/lobby.js";
import { qrPicture } from "../qr.js";
import { EVENTS, TRICKS } from "./duck.js";
import { LEVELS, MODES, PLACES, isCards, lengths, newGame, sizeFor, sizes } from "./games.js";
import { names } from "./names.js";
import { PICTURES } from "./pictures.js";
import { CHEATS, POWERS } from "./rules.js";
import { CARDS } from "./deal.js";
import { Local, Online } from "./session.js";
import { Show, face } from "./show.js";
import { Cards } from "./table.js";
import { TEXT, TITLE, WORDS } from "./words.js";

const app = document.getElementById("app"), box = document.getElementById("play"), store = storage("rent."), GUESTS = Object.keys(POWERS), HERE = `${location.origin}/party/rent/`;
const read = (k, or) => { try { return JSON.parse(store.get(k)) ?? or; } catch { return or; } }, write = (k, v) => store.set(k, v === null ? null : JSON.stringify(v));
let lang = I18N.lang, room = null, code = codeFromLink(), notice = "", copied = "", show = null, board = read("board", true);
let wish = { mode: "classic", guests: ["banana", "duck", "toast", "cactus"], size: 4, rounds: 20, place: "any", light: "auto", level: "normal", speed: "normal", people: 1, timer: true, auction: true, jackpot: false, double: false, quick: false, powers: false, ...read("wish", {}) };
if (!MODES.includes(wish.mode)) wish.mode = "classic"; if (!Array.isArray(wish.guests) || new Set(wish.guests).size !== 4 || !wish.guests.every((g) => GUESTS.includes(g))) wish.guests = GUESTS.slice(0, 4);

const T = (key, ...args) => TEXT[lang][key].replace(/\{(\d)\}/g, (_, i) => args[i]), W = (part, id) => WORDS[lang][part][id];
const savedName = () => store.get("name") ?? ["party.", "schnauzer.", "ghost.", "dawn.", "poker.", "boards.", "cards."].map((p) => storage(p).get("name")).find(Boolean) ?? "", typedName = () => { const v = document.getElementById("name")?.value.trim(); if (v) store.set("name", v); return v; };
const want = (x) => { Object.assign(wish, x); write("wish", wish); render(); }, mix = (l) => [...l].sort(() => Math.random() - 0.5), lit = (light) => (light === "auto" ? (document.documentElement.dataset.theme === "day" ? "day" : "night") : light), length = (mode, rounds) => (lengths(mode).includes(rounds) ? rounds : lengths(mode)[1] ?? 0);
const minutes = (mode, rounds, size) => Math.max(5, Math.round((mode === "duck" ? rounds * (0.55 + size * 0.05) : rounds * size * { classic: 0.42, big: 0.5, sticky: 0.55 }[mode]) / 5) * 5); // with everyone taking their time

// --- Playing on this device --------------------------------------------------------------------------------------------------
function shut() { show?.close(); show = null; }
function open(mode, place, light, more) { shut(); show = new (isCards(mode) ? Cards : Show)(box, { T, W, N: (id) => names(lang, place())[id], light: lit(light), ...more }); show.wanted = light; return show; }
function leaveLocal() { const s = show; if (s && !s.finale && !confirm(T("stopSure"))) return; shut(); render(); scrollTo(0, 0); }
function keep(S, people, said) { if (S.phase !== "play") return write("saved", null); if (S.ask) write("saved", { S: { ...S, log: S.log.slice(-6) }, people, names: said, at: Date.now() }); }
function play(S, people, said) {
  let me = null; const s = open(S.mode, () => S.place, S.light, { leave: leaveLocal, again: startLocal, saved: () => write("saved", null) });
  me = new Local(S, people, { names: said, like: read("like", 0.45), hold: () => s.acting || s.acts.length > 0, show: (v) => { s.hear(v); keep(S, people, said); if (me) write("like", me.host.like); } }); s.speedy = (speed) => { wish.speed = speed; write("wish", wish); }; s.go(me); keep(S, people, said); render();
}
function startLocal() {
  const { mode } = wish, size = Math.max(sizeFor(mode, wish.size), sizeFor(mode, wish.people)), here = Math.min(wish.people, size), mine = wish.guests.slice(0, here), left = mix(GUESTS.filter((g) => !mine.includes(g))), people = Array.from({ length: size }, (_, i) => i < here), own = savedName();
  play(newGame({ ...wish, rounds: length(mode, wish.rounds), place: wish.place === "any" ? mix(PLACES)[0] : wish.place, players: people.map((on, i) => ({ guest: on ? mine[i] : left.shift() })) }), people, people.map((on, i) => (on && here === 1 && i === 0 ? own || null : null)));
}
function goOn() { const s = read("saved", null); if (!s) return; try { play(s.S, s.people, s.names); } catch (e) { console.error(e); write("saved", null); shut(); render(); } }

// --- Playing online ----------------------------------------------------------------------------------------------------------
const net = connection("/rent/ws", { message: receive, lost: () => { if (show && !show.session?.local) show.offline(true); else if (!show) render(); } });
const lobby = openLobby("/rent/ws", { describe: (r) => `${W("modes", r.mode)[0]}${r.round ? ` · ${r.rounds ? T("round", r.round, r.rounds) : T("roundN", r.round)}` : ""}`, join(r) { const name = typedName(); if (name) return enter(r.code, name); notice = "bad_name"; render(); document.getElementById("name")?.focus(); } });
const enter = (at, name) => { code = at; notice = ""; net.connect({ t: "join", code: at, name, guest: wish.guests[0] }); };
function receive(m) {
  if (m.t === "seat") { code = m.code; store.set("seat." + code, m.token); store.set("last", code); net.remember({ t: "rejoin", code, token: m.token }); history.replaceState(history.state, "", "#" + code); return; }
  if (m.t === "bye") { if (m.why !== "elsewhere") return goHome(); net.state = "elsewhere"; shut(); return render(); }
  if (m.t === "error") { if (m.code === "no_room" || m.code === "no_seat") { store.set("seat." + code, null); if (store.get("last") === code) store.set("last", null); return goHome(m.code); } if (!room) net.close(); notice = ["bad_target", "wrong_phase", "bad_message", "not_in_room"].includes(m.code) ? "" : m.code; if (!show) render(); return; }
  if (m.t !== "room") return; const was = room; room = m; if (!was || was.code !== m.code) notice = ""; if (!m.game) { if (show && !show.session?.local) shut(); return render(); }
  const plain = !!m.screen && !m.iam && !board; if (!show || show.session?.local || show.plain !== plain || show.game !== m.game.mode || (show.finale && m.game.phase === "play")) { shut(); const g = m.game, s = open(g.mode, () => g.place, g.light, { plain, leave: leaveRoom, again: m.host === m.you ? () => net.send({ t: "lobby" }) : null }); s.game = g.mode; s.toggle = m.screen && !m.iam ? () => { board = !board; write("board", board); net.send({ t: "sync" }); } : null; const o = new Online((x) => net.send(x), (v) => s.hear(v)); s.go(o); render(); } show.offline(false); show.session.hear(m);
}
function goHome(why = "") { net.close(); if (room) { store.set("seat." + room.code, null); store.set("last", null); } room = null; code = ""; notice = why; history.replaceState(history.state, "", location.pathname); shut(); render(); }
function leaveRoom() { if (room?.game && room.game.phase !== "over" && !confirm(T("leaveSure"))) return; if (net.state === "open") net.send({ t: "leave" }); else goHome(); }

// --- Choices -------------------------------------------------------------------------------------------------------------------
const choices = (id, label, list, now, pick, off = false) => h("div", { class: "choice" }, h("span", { id }, label), h("div", { class: "options", role: "radiogroup", "aria-labelledby": id }, list.map(([value, text, small]) => h("button", { role: "radio", "aria-checked": String(value === now), disabled: off, "data-k": `${id}:${value}`, onclick: () => pick(value) }, text, small && h("small", {}, small)))));
const tabs = (now, pick) => h("div", { class: "family plays", role: "tablist", "aria-label": T("ways") }, MODES.map((k) => h("button", { role: "tab", id: "tab-" + k, "data-k": "tab:" + k, "aria-selected": String(now === k), onclick: () => pick(k) }, h("span", { class: "picture", svg: PICTURES[k]() }), h("strong", {}, W("modes", k)[0]), h("small", {}, W("modes", k)[1]))));
const guests = (id, label, now, taken, pick, powers) => h("div", { class: "choice" }, h("span", { id }, label), h("div", { class: "guests", role: "radiogroup", "aria-labelledby": id }, GUESTS.map((g) => h("button", { role: "radio", "aria-checked": String(g === now), disabled: taken.includes(g) && g !== now, "data-k": `${id}:${g}`, onclick: () => pick(g) }, face(g), h("span", {}, W("guests", g)[0])))), powers && now && h("p", { class: "muted" }, W("guests", now)[1]));
const places = (now, pick, off) => { const list = [...PLACES, "any"]; return h("div", { class: "choice" }, h("span", { id: "place" }, T("place")), h("div", { class: "boardpick", role: "radiogroup", "aria-labelledby": "place" }, list.map((b, i) => h("button", { role: "radio", "aria-checked": String(b === now), disabled: off, "data-k": "place:" + b, onclick: () => pick(b) }, h("span", { class: "pic", style: b === "any" ? "background:linear-gradient(135deg,#ffd9a0,#c9b8ee 50%,#8fdcff)" : `background-image:url(places.webp);background-position:${(i % 3) * 50}% ${Math.floor(i / 3) * 100}%` }, b === "any" ? "?" : ""), h("strong", {}, W("places", b)[0]))))); };
const check = (id, o, set, text, off) => h("label", { class: "check" }, h("input", { type: "checkbox", id, checked: !!o[id], disabled: off, onchange: (e) => set({ [id]: e.target.checked }) }), h("span", {}, text));
function options(o, set, { off = false, local = false } = {}) {
  const { mode } = o, l = lengths(mode), real = ["classic", "big", "sticky"].includes(mode), size = Math.max(sizeFor(mode, o.size), local ? sizeFor(mode, wish.people) : 0);
  return [places(o.place, (place) => set({ place }), off), choices("size", T("players"), sizes(mode).filter((n) => n >= (local ? wish.people : 1)).map((n) => [n, String(n)]), size, (s) => set({ size: s }), off), l.length > 0 && choices("rounds", T("rounds"), l.map((r) => [r, r ? T("roundsN", r) : T("last"), r ? T("minutes", minutes(mode, r, size)) : null]), length(mode, o.rounds), (rounds) => set({ rounds }), off),
    choices("level", T("level"), LEVELS.map((x) => [x, T(x)]), o.level, (level) => set({ level }), off), o.level === "like" && h("p", { class: "muted" }, T("likeAbout")),
    h("details", { id: "more" }, h("summary", {}, T("more")), choices("light", T("light"), ["auto", "day", "evening", "night"].map((x) => [x, W("lights", x)[0]]), o.light, (light) => set({ light }), off), real && [check("auction", o, set, T("auction"), off), check("jackpot", o, set, T("jackpot", names(lang, PLACES.includes(o.place) ? o.place : "house").nap), off), check("double", o, set, T("double"), off), check("quick", o, set, T("quick"), off), check("powers", o, set, T("powers"), off)], choices("speed", T("speed"), ["normal", "fast"].map((x) => [x, T(x)]), o.speed, (speed) => set({ speed }), off), !local && check("timer", o, set, T("timer"), off))];
}
function howTo(mode) {
  const list = (part, ids) => h("ul", { class: "things" }, ids.map((i) => { const [n, a] = W(part, i); return h("li", {}, part === "guests" && face(i), h("span", {}, h("strong", {}, n), h("small", {}, a))); })), kinds = (m) => { const all = [...new Set(CARDS[m].map((c) => c.k))]; return all; };
  return h("details", { class: "panel", id: "how" }, h("summary", {}, `${T("how")}: ${W("modes", mode)[0]}`), h("p", {}, T("how_" + mode)), mode === "sticky" && [h("h3", {}, T("cheatsTitle")), list("cheats", CHEATS)], isCards(mode) && [h("h3", {}, T("cardsTitle")), list("cards", kinds(mode))], mode === "duck" && [h("h3", {}, T("tricksTitle")), list("tricks", Object.keys(TRICKS)), h("h3", {}, T("eventsTitle")), list("events", [...new Set(EVENTS)].filter((e) => e !== "special").concat(PLACES))], ["classic", "big", "sticky"].includes(mode) && [h("h3", {}, T("powersTitle")), list("guests", GUESTS)], h("h3", {}, T("credits")), h("p", { class: "muted" }, T("credit")));
}
// --- The menu --------------------------------------------------------------------------------------------------------------------
function menu() {
  const { mode } = wish, saved = read("saved", null), last = store.get("last"), most = Math.min(4, sizes(mode).at(-1)), people = Math.min(wish.people, most), pick = (i) => (g) => { const l = [...wish.guests], j = l.indexOf(g); if (j >= 0) l[j] = l[i]; l[i] = g; want({ guests: l }); };
  return [h("h1", {}, TITLE[lang]), h("p", { class: "muted" }, T("intro")), notice && h("p", { class: "notice", role: "alert" }, T("e_" + notice)), saved && h("div", { class: "panel row spread" }, h("span", {}, W("modes", saved.S.mode)[0]), h("button", { class: "main", id: "resume", onclick: goOn }, T("resume", saved.S.round))), tabs(mode, (k) => want({ mode: k })),
    h("div", { class: "panel", id: "options" }, choices("people", T("people"), Array.from({ length: most }, (_, i) => [i + 1, i ? String(i + 1) : T("alone")]), people, (n) => want({ people: n })), Array.from({ length: people }, (_, i) => guests("guest" + i, people > 1 ? T("guestOf", i + 1) : T("guest"), wish.guests[i], wish.guests.slice(0, i), pick(i), wish.powers)), options(wish, want, { local: true }), h("button", { class: "main wide", id: "begin", onclick: startLocal }, T("start"))),
    h("div", { class: "panel", id: "online" }, h("h2", {}, T("online")), last && store.get("seat." + last) && h("p", {}, h("button", { id: "back", onclick: () => { code = last; net.connect({ t: "rejoin", code: last, token: store.get("seat." + last) }); } }, T("back", last))), h("div", { class: "two" }, h("label", {}, h("span", {}, T("yourName")), h("input", { type: "text", id: "name", maxlength: 16, autocomplete: "nickname", value: savedName() })), h("label", {}, h("span", {}, T("code")), h("input", { type: "text", id: "code", maxlength: 5, autocapitalize: "characters", autocomplete: "off", value: code }))),
      h("div", { class: "row" }, h("button", { class: "main", id: "join", onclick: () => { const name = typedName(), c = document.getElementById("code").value.trim().toUpperCase(); if (!name) { notice = "bad_name"; return render(); } if (c.length !== 5) { notice = "no_room"; return render(); } enter(c, name); } }, T("join")), h("button", { id: "create", onclick: () => make(false) }, T("create")), h("button", { id: "tv", onclick: () => make(true) }, T("screen"))), h("p", { class: "muted" }, T("screenAbout"))), lobby.element, howTo(mode)];
}
const sent = ({ mode, rounds, size, place, light, level, speed, timer, auction, jackpot, double, quick, powers }) => ({ mode, rounds, size: Math.max(2, size), place, light, level, speed, timer, auction, jackpot, double, quick, powers });
function make(screen) { const name = screen ? typedName() || TITLE[lang].slice(0, 16) : typedName(); if (!name) { notice = "bad_name"; return render(); } notice = ""; net.connect({ t: "create", kind: "rent", name, guest: wish.guests[0], screen, options: sent(wish) }); }

// --- The waiting room ------------------------------------------------------------------------------------------------------------
function waiting() {
  const host = room.you === room.host, me = room.seats[room.you], link = `${HERE}#${room.code}`, o = room.options, set = (x) => net.send({ t: "setup", options: x }), people = room.seats.map((s, i) => ({ ...s, i })).filter((s) => !s.screen), taken = people.map((s) => s.guest);
  const big = me.screen && h("div", { class: "panel qr" }, h("span", { svg: qrPicture(link) }), h("p", { class: "bigcode" }, room.code), h("p", {}, T("screenJoin", `${location.host}/party/rent/`)));
  return [h("h1", {}, TITLE[lang]), notice && h("p", { class: "notice", role: "alert" }, T("e_" + notice)), net.state === "lost" && h("p", { class: "notice" }, T("lost")), big || h("div", { class: "panel row spread" }, h("span", { class: "bigcode" }, room.code), h("button", { id: "copy", onclick: () => { navigator.clipboard?.writeText(link); copied = "link"; render(); setTimeout(() => { copied = ""; if (room && !show) render(); }, 1500); } }, T(copied ? "copied" : "copyLink"))),
    h("div", { class: "panel" }, h("h2", {}, `${T("players2")} (${people.length}/${o.size})`), people.length ? h("ul", { class: "seatlist" }, people.map((s) => h("li", { class: s.online ? "" : "off" }, face(s.guest), h("strong", {}, s.name, h("small", { class: "muted" }, ` ${[s.i === room.you && T("you"), s.i === room.host && T("host"), !s.online && T("offline")].filter(Boolean).join(" · ")}`)), host && s.i !== room.you && h("button", { onclick: () => net.send({ t: "remove", seat: s.i }) }, T("remove"))))) : h("p", { class: "muted" }, T("nobody")), h("p", { class: "muted" }, T("botSeat")), openSwitch(room, (m) => net.send(m))),
    !me.screen && h("div", { class: "panel" }, guests("guest", T("guest"), me.guest, taken, (guest) => { net.send({ t: "guest", guest }); }, o.powers)), host ? [tabs(o.mode, (mode) => set({ mode, size: sizeFor(mode, o.size) })), h("div", { class: "panel", id: "options" }, options(o, set))] : h("div", { class: "panel" }, h("p", {}, h("strong", {}, W("modes", o.mode)[0]), " · ", W("modes", o.mode)[1]), h("p", { class: "muted" }, [W("places", o.place)[0], lengths(o.mode).length && (o.rounds ? T("roundsN", o.rounds) : T("last")), `${T("level")}: ${T(o.level)}`].filter(Boolean).join(" · ")), h("p", { class: "status" }, T("waitHost"))),
    h("div", { class: "row" }, host && h("button", { class: "main", id: "begin", disabled: !people.length, onclick: () => net.send({ t: "start" }) }, T("start")), h("button", { id: "leave", onclick: leaveRoom }, T("leave"))), howTo(o.mode)];
}
const elsewhere = () => [h("h1", {}, TITLE[lang]), h("p", { class: "notice" }, T("elsewhere")), h("button", { class: "main", onclick: () => { net.state = "idle"; net.connect({ t: "rejoin", code, token: store.get("seat." + code) }); } }, T("backHere"))];

// --- Drawing the page -------------------------------------------------------------------------------------------------------------
function render() {
  document.title = `${TITLE[lang]} - Sam's Games`; if (show) { lobby.stop(); return; } const at = document.activeElement, k = at?.dataset?.k, id = at?.id, sel = at?.selectionStart, typed = { name: document.getElementById("name")?.value, code: document.getElementById("code")?.value }, opened = [...app.querySelectorAll("details[open]")].map((d) => d.id), where = scrollY;
  app.replaceChildren(...(net.state === "elsewhere" ? elsewhere() : room ? waiting() : menu()).flat(4).filter(Boolean)); for (const d of opened) if (d) document.getElementById(d)?.setAttribute("open", ""); for (const [n, v] of Object.entries(typed)) { const e = document.getElementById(n); if (e && v !== undefined) e.value = v; }
  const back = (k && app.querySelector(`[data-k="${CSS.escape(k)}"]`)) || (id && document.getElementById(id)); if (back) { back.focus({ preventScroll: true }); if (sel !== undefined && back.setSelectionRange) try { back.setSelectionRange(sel, sel); } catch {} } scrollTo(0, where); room || net.state === "elsewhere" ? lobby.stop() : lobby.start();
}
for (const e of ["pointerdown", "keydown"]) addEventListener(e, () => { if (room?.helped && show && !show.session?.local) { room.helped = false; net.send({ t: "here" }); } }, { passive: true }); // back after a computer played for us
new MutationObserver(() => { if (show && show.wanted === "auto" && show.D && show.light !== lit("auto")) show.redress(lit("auto")); }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
addEventListener("langchange", () => { lang = I18N.lang; render(); if (show) { show.hud(); if (show.table) show.table.dress({ theme: show.D.place, light: show.light }); show.tableau?.(); } });
addEventListener("hashchange", () => { const c = codeFromLink(); if (c && c !== room?.code) { code = c; render(); } });
render();
if (code && store.get("seat." + code)) net.connect({ t: "rejoin", code, token: store.get("seat." + code) });
else if (code && sessionStorage.getItem("party.enter") === code) { sessionStorage.removeItem("party.enter"); const name = typedName(); if (name) enter(code, name); else { notice = "bad_name"; render(); document.getElementById("name")?.focus(); } } // from the list of open rooms
