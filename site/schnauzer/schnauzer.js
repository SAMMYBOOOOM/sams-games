// The page of Sit. Stay. Hide.: the menu with tonight's pictures, the waiting room, and the picture itself. Alone and
// against the computer the game runs here (session.js). Online it runs on the server, and this draws what it sends.
import { PICTURES } from "./art.js";
import { codeFromLink, connection, h, storage } from "/assets/client.js";
import { nameBox, robot } from "/assets/names.js";
import { popups } from "/assets/tips.js";
const pops = popups("schnauzer");
import { openLobby, openSwitch } from "/assets/lobby.js";
import { ALBUM, FREE, KINDS, VARIETY, build, happyFace, happySits, inColour, outline } from "./dogs.js";
import { SKILL, SKILLS } from "./computer.js";
import { Editor } from "./editor.js";
import { LEVELS, deal, map, party, picture } from "./hide.js";
import { rng, seedOf } from "./pen.js";
import * as rules from "./rules.js";
import { PLACE_KINDS, VERSION, paint } from "./scenes.js";
import { Local } from "./session.js";
import { Stage, drawScene } from "./stage.js";
import { TEXT, TITLE } from "./words.js";

const app = document.getElementById("app"), box = document.getElementById("play"), store = storage("schnauzer."), still = matchMedia("(prefers-reduced-motion: reduce)"), COLOURS = ["#2f7fd6", "#e0483e", "#2e9d5b", "#a65bd0", "#e88a1a", "#12a5b5"], TABS = ["classic", "daily", "race", "seek", "together"];
const read = (k, or) => { try { return JSON.parse(store.get(k)) ?? or; } catch { return or; } }, write = (k, v) => store.set(k, JSON.stringify(v));
let lang = I18N.lang, room = null, code = codeFromLink(), notice = "", copied = "", ahead = Infinity, play = null, paused = false;
let wish = { tab: "classic", level: "normal", skill: read("wish", {}).level ?? "normal", style: "any", hearts: false, free: false, size: 2, rounds: 3, powers: true, ...read("wish", {}) };
if (!TABS.includes(wish.tab)) wish.tab = "classic";
if (new URLSearchParams(location.search).has("daily")) wish.tab = "daily";
let days = [], day = null; // the nights there are pictures of, and which is shown
const sets = new Map();

const W = () => TEXT[lang], T = (key, ...args) => TEXT[lang][key].replace(/\{(\d)\}/g, (_, i) => args[i]).replace("あなたさん", "あなた");
const savedName = () => store.get("name") ?? ["ghost.", "poker.", "boards.", "cards."].map((p) => storage(p).get("name")).find(Boolean) ?? "";
const clock = (ms) => { const s = Math.max(0, Math.floor(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
const keyOf = (p) => `${p.place}:${p.seed}${p.style === "book" ? ":b" : ""}`;
const scenes = new Map();
function sceneOf(p) { const k = keyOf(p); if (!scenes.has(k)) { scenes.set(k, map(paint({ place: p.place, seed: p.seed, style: p.style ?? "colour" }))); if (scenes.size > 4) scenes.delete(scenes.keys().next().value); } return scenes.get(k); }

// --- Playing online ------------------------------------------------------------------------------------------------------
const net = connection("/schnauzer/ws", { message: receive, lost: () => { render(); play?.net && strip(); } });
const lobby = openLobby("/schnauzer/ws", { describe: (r) => `${T(r.mode)} · ${T(r.level)}`, join(r) { const name = typedName(); if (name) return enter(r.code, name); notice = "bad_name"; render(); document.getElementById("name")?.focus(); } });
const enter = (at, name) => { code = at; notice = ""; net.connect({ t: "join", code: at, name }); };
function receive(m) {
  if (m.t === "seat") { ahead = Infinity; code = m.code; store.set("seat." + code, m.token); store.set("last", code); net.remember({ t: "rejoin", code, token: m.token }); history.replaceState(history.state, "", "#" + code); }
  else if (m.t === "bye") { if (m.why !== "elsewhere") return goHome(); net.state = "elsewhere"; shut(); render(); }
  else if (m.t === "error") {
    if (m.code === "no_room" || m.code === "no_seat") { store.set("seat." + code, null); if (store.get("last") === code) store.set("last", null); return goHome(m.code); }
    if (!room) net.close();
    notice = ["bad_target", "wrong_phase", "bad_message"].includes(m.code) ? "" : m.code;
    render();
  } else if (m.t === "no") play?.editor?.sent !== null && play?.editor?.refused(m.why);
  else if (m.t === "room") {
    room = m; notice = ""; ahead = Math.min(ahead, Date.now() - m.now);
    if (!m.game) { shut(); return render(); }
    if (!play?.net) { open({ net: true, now: () => Date.now() - ahead, send: (x) => net.send({ t: "do", ...x }), stop() {} }, m.game.phase !== "count" && m.game.news > 0); render(); }
    play.people = m.game.people;
    show(m.game);
  }
}
function goHome(why = "") { net.close(); if (room) { store.set("seat." + room.code, null); store.set("last", null); } room = null; code = ""; notice = why; history.replaceState(history.state, "", location.pathname); shut(); render(); }
function leave() {
  if (room?.game && room.game.phase !== "done" && room.seats.filter((s) => !s.gone).length > 1 && !confirm(T("leaveSure"))) return;
  net.state === "open" ? net.send({ t: "leave" }) : goHome();
}
const typedName = () => { const v = document.getElementById("name")?.value.trim(); if (v) store.set("name", v); return v; };

// --- The menu ----------------------------------------------------------------------------------------------------------------
const choices = (id, label, list, now, pick, off = false) => h("div", { class: "choice" }, h("span", { id }, label), h("div", { class: "options", role: "radiogroup", "aria-labelledby": id }, list.map(([value, text]) => h("button", { role: "radio", "aria-checked": String(value === now), disabled: off, "data-k": `${id}:${value}`, "data-choice": `${id}:${value}`, onclick: () => pick(value) }, text))));
const tick = (id, label, on, change, off = false) => h("label", { class: "check" }, h("input", { type: "checkbox", id, checked: on, disabled: off, onchange: (e) => change(e.target.checked) }), h("span", {}, label));
const want = (x) => { Object.assign(wish, x); write("wish", wish); render(); };
const levels = (now, change, off) => choices("level", T("level"), Object.keys(LEVELS).map((l) => [l, T(l)]), now, (level) => change({ level }), off);
const skills = (now, change, off, own) => choices("skill", T("skill"), [...SKILLS, ...(own ? ["me"] : [])].map((l) => [l, T(l)]), now, (skill) => change({ skill }), off);
const style = (now, change, off) => choices("style", T("style"), ["any", "colour", "book"].map((s) => [s, T(s)]), now, (v) => change({ style: v }), off);
const tabs = () => h("div", { class: "family plays", role: "tablist", "aria-label": T("play") }, TABS.map((k) => h("button", { role: "tab", id: "tab-" + k, "data-k": "tab:" + k, "aria-selected": String(wish.tab === k), onclick: () => { want({ tab: k }); } }, h("span", { class: "picture", svg: PICTURES[k]() }), h("strong", {}, T(k)), h("small", {}, T("c_" + k)))));
const thumbs = new Map(), queue = [];
let painting = false;
function thumb(p) { // painted one after another, so that the menu is there at once
  const k = keyOf(p);
  if (!thumbs.has(k)) { const c = h("canvas", { width: 364, height: 224, "aria-hidden": "true" }); thumbs.set(k, c); queue.push([c, p]); }
  if (!painting) { painting = true; setTimeout(next, 30); }
  function next() { const job = queue.shift(); if (!job || play) { if (job) queue.unshift(job); painting = false; return; } const [c, q] = job; drawScene(c.getContext("2d"), paint({ place: q.place, seed: q.seed, style: q.style ?? "colour" }), [0.14, 0, 0]); c.className = "drawn"; setTimeout(next, 12); }
  return thumbs.get(k);
}
const done = () => read("done", {}), starsOf = (p, level = wish.level) => done()[keyOf(p)]?.[level] ?? 0;
const shown = () => (sets.get(day)?.pictures ?? []).filter((p) => wish.style === "any" || (p.style ?? "colour") === wish.style);
function classic() {
  const list = shown(), half = unfinished(), open = list.find((p) => !starsOf(p)), ready = list.length - list.filter((p) => !starsOf(p)).length;
  return [h("div", { class: "panel" },
    h("div", { class: "row" }, half && h("button", { id: "goon", class: "main", onclick: () => begin(half.pic, { half }) }, T("goOnWith")), h("button", { id: "begin", class: half ? "" : "main", disabled: !list.length, onclick: () => (open ? begin(open) : surprise()) }, T("play")), h("button", { id: "surprise", title: T("surpriseAbout"), onclick: surprise }, `✨ ${T("surprise")}`)),
    h("div", { class: "options2" }, levels(wish.level, want), style(wish.style, want), h("div", {}, tick("hearts", T("hearts"), wish.hearts, (hearts) => want({ hearts })), tick("free", T("free"), wish.free, (free) => want({ free }))))),
  h("div", { class: "panel" }, h("div", { class: "row spread" }, h("h2", {}, day === "starter" ? T("starter") : day === days[0] ? T("tonight") : T("nightOf", day)), h("span", { class: "muted" }, T("finished", ready, list.length))),
    days.length > 1 && h("div", { class: "days" }, days.map((d) => h("button", { "aria-pressed": String(d === day), "data-k": "day:" + d, onclick: () => pick(d) }, d.slice(5).replace("-", "/")))),
    list.length > 0 && !open && h("p", {}, T("allDone")),
    h("div", { class: "pictures" }, list.map((p, i) => { const s = starsOf(p); return h("button", { "data-picture": i, "data-k": "pic:" + keyOf(p), class: s ? "ready" : "", "aria-label": `${i + 1}. ${W().places[p.place]}${s ? " ✓" : ""}`, onclick: () => begin(p) }, thumb(p), h("span", { class: "label" }, h("b", {}, W().places[p.place]), h("i", { class: "paw", "aria-hidden": "true" }, "🐾".repeat(p.stars ?? 1))), s > 0 && h("span", { class: "medal" }, "★".repeat(s))); }))), album()];
}
const dailies = () => read("daily", {});
function daily() {
  const d = day === "starter" ? today() : day, p = dailyOf(d), was = dailies()[d];
  let streak = 0;
  for (let t = Date.parse(today() + "T12:00:00Z"), k = 0; k < 400; k++, t -= 86400000) { if (dailies()[new Date(t).toISOString().slice(0, 10)]) streak++; else if (k) break; }
  return [h("div", { class: "panel daily" }, h("button", { class: "bigpic", "aria-label": T("dailyPlay"), onclick: () => begin(p, { daily: d }) }, thumb(p)), h("div", {}, h("h2", {}, d), h("p", { class: "muted" }, T("dailyAbout")), was && h("p", { id: "dailyresult" }, T("dailyDone", clock(was.ms), was.hints, was.slips)), streak > 1 && h("p", {}, `🔥 ${T("streak", streak)}`),
    h("div", { class: "row" }, h("button", { id: "begin", class: was ? "" : "main", onclick: () => begin(p, { daily: d }) }, T(was ? "dailyAgain" : "dailyPlay")), was && h("button", { id: "shareresult", class: "main", onclick: () => copy(result(d, was), "result") }, T(copied === "result" ? "copied" : "share"))),
    days.length > 1 && h("div", { class: "days" }, days.map((x) => h("button", { "aria-pressed": String(x === day), "data-k": "day:" + x, onclick: () => pick(x) }, `${dailies()[x] ? "✓ " : ""}${x.slice(5).replace("-", "/")}`)))))];
}
const unfinished = () => { const x = read("half", null); return x?.v === VERSION ? x : null; }; // one from before the pictures changed wouldn't fit
function album() {
  const a = read("album", {}), n = ALBUM.filter((k) => a[k]).length, example = (k) => { if (KINDS.includes(k)) return [k, 3]; for (const p of ["face", "sit", "stand", "sleep"]) for (let v = 1; v < 300; v++) if (build(p, v).traits.includes(k) && build(p, v).traits.length < 4) return [p, v]; return ["sit", 0]; };
  return h("details", { class: "panel", id: "album" }, h("summary", {}, `${T("album")} ${n}/${ALBUM.length}`), h("p", { class: "muted" }, T("albumAbout", n, ALBUM.length, store.get("count") ?? 0)), h("div", { class: "album" }, ALBUM.map((k) => { const [p, v] = example(k); return h("figure", { class: a[k] ? "" : "unknown" }, h("span", { svg: `<svg viewBox="-6 -14 112 112">${a[k] ? inColour(p, v) : outline(p, v, "currentColor", "currentColor", 3)}</svg>` }), h("figcaption", {}, a[k] ? W().things[k] : "？")); })));
}
function settings(o, change, off) { // what a game with others can be
  const m = o.mode ?? o.tab;
  return [m !== "seek" && levels(o.level, change, off), m !== "together" && skills(o.skill, change, off, !o.mode), m !== "seek" && style(o.style, change, off), m !== "together" && choices("size", T("players"), [2, 3, 4, 5, 6].map((n) => [n, String(n)]), o.size, (size) => change({ size }), off), m === "seek" && choices("rounds", T("rounds"), rules.ROUNDS.map((n) => [n, String(n)]), o.rounds, (rounds) => change({ rounds }), off), m === "race" && tick("powers", T("powers"), o.powers, (powers) => change({ powers }), off)];
}
function others() {
  const m = wish.tab, name = nameBox(T("yourName"), savedName());
  return [h("div", { class: "panel" }, h("p", {}, T("a_" + m)), m === "race" && h("details", { id: "cardlist" }, h("summary", {}, T("powers")), h("dl", { class: "cardlist" }, rules.CARD_KINDS.map((c) => [h("dt", {}, `${SIGN[c]} ${W().cards[c][0]}`), h("dd", {}, W().cards[c][1])]))), h("div", { class: "options2" }, settings(wish, want))),
    h("div", { class: "two" }, m !== "together" && h("div", { class: "panel" }, h("h2", {}, T("play")), h("div", { class: "row" }, h("button", { id: "begin", class: code ? "" : "main", onclick: () => alone(m) }, `🤖 ${T("vsComputer")}`), m === "seek" && h("button", { id: "pass", onclick: () => alone(m, true) }, `📱 ${T("onePhone")}`))),
      h("div", { class: "panel" }, h("h2", {}, T("online")), name, h("form", { id: "joinform", onsubmit: (e) => { e.preventDefault(); enter(document.getElementById("code").value.trim().toUpperCase(), typedName()); } }, h("label", {}, h("span", {}, T("code")), h("input", { type: "text", id: "code", maxlength: 5, autocomplete: "off", autocapitalize: "characters", spellcheck: "false", value: code })), h("button", { class: code ? "main" : "" }, T("join"))),
        h("p", { class: "muted" }, m === "together" ? "" : T("fills")), h("button", { id: "create", class: code || m !== "together" ? "" : "main", onclick: () => { notice = ""; net.connect({ t: "create", name: typedName(), mode: m, level: wish.level, skill: wish.skill, style: wish.style, size: wish.size, rounds: wish.rounds, powers: wish.powers }); } }, T("create")))), lobby.element];
}
function waitingRoom() {
  const host = room.host === room.you, set = (x) => net.send({ t: "setup", ...x });
  return h("div", { class: "panel" }, h("span", { class: "muted" }, T("code")), h("div", { class: "bigcode", id: "roomcode" }, room.code), h("h2", {}, `${T(room.mode)} · ${room.seats.length}${room.mode === "together" ? "" : "/" + Math.max(room.size, room.seats.length)}`), h("ul", { class: "sitting" }, room.seats.map((s, i) => h("li", {}, h("strong", { style: `color:${COLOURS[i]}` }, s.name), i === room.host && ` · ${T("host")}`, i === room.you && ` · ${T("you")}`, !s.online && ` · ${T("offline")}`))),
    choices("mode", T("play"), rules.MODES.map((m) => [m, T(m)]), room.mode, (mode) => set({ mode }), !host), h("p", { class: "muted" }, T("a_" + room.mode)), h("div", { class: "options2" }, settings(room, set, !host)), openSwitch(room, net.send),
    h("div", { class: "row" }, host && h("button", { class: "main", id: "start", onclick: () => net.send({ t: "start" }) }, T("begin")), h("button", { id: "share", onclick: () => copy(`${location.origin}${location.pathname}#${room.code}`, "link") }, T(copied === "link" ? "copied" : "copyLink")), h("button", { id: "leave", onclick: leave }, T("leave"))), h("p", { class: "muted" }, host ? (room.mode === "together" ? "" : T("fills")) : T("waitHost", room.seats[room.host].name)));
}
const guide = () => h("details", { class: "panel", id: "guide" }, h("summary", {}, T("howTo")), h("ul", {}, W().how.map((x) => h("li", {}, x))), h("p", { class: "muted" }, T("credit")));
async function copy(text, what) { try { await navigator.clipboard.writeText(text); copied = what; } catch { window.prompt(T("share"), text); } render(); play && sheet(play.v); setTimeout(() => { copied = ""; render(); play && sheet(play.v); }, 2000); }

function render() {
  const typed = [...app.querySelectorAll("input[type=text]")].map((i) => [i.id, i.value]), opened = [...app.querySelectorAll("details[open]")].map((d) => d.id), had = document.activeElement?.closest?.("[data-k]")?.dataset.k;
  document.title = `${TITLE[lang]} - Sam's Games`;
  !play && !room && ["race", "seek", "together"].includes(wish.tab) && net.state !== "elsewhere" ? lobby.start() : lobby.stop();
  if (play) return;
  const last = store.get("last"), first = [room && net.state === "lost" && h("p", { class: "notice", role: "status" }, T("reconnecting")), notice && h("p", { class: "notice", role: "alert" }, W().errors[notice] ?? W().errors.other)];
  const body = net.state === "elsewhere" ? [h("div", { class: "panel" }, h("p", {}, T("elsewhere")), h("button", { class: "main", onclick: () => { net.state = "idle"; net.connect(); } }, T("useHere")))]
    : room ? [waitingRoom()] : [h("div", { class: "title" }, h("span", { class: "happy", svg: `<svg viewBox="0 0 100 152">${happySits(true)}</svg>`, onclick: () => Sound.play("bark") }), h("div", {}, h("h1", {}, TITLE[lang]), h("p", { class: "muted" }, T("intro")))), last && store.get("seat." + last) && h("p", {}, h("button", { id: "back", class: "main", onclick: () => { code = last; notice = ""; net.connect({ t: "rejoin", code: last, token: store.get("seat." + last) }); } }, T("back", last))), tabs(), ...(wish.tab === "classic" ? (day ? classic() : [h("p", { class: "muted" }, T("loading"))]) : wish.tab === "daily" ? (day ? daily() : []) : others())];
  app.replaceChildren(...[...first, ...body, guide()].flat(9).filter(Boolean));
  for (const [id, value] of typed) if (document.getElementById(id)) document.getElementById(id).value = value;
  for (const id of opened) if (id && document.getElementById(id)) document.getElementById(id).open = true;
  if (had) [...app.querySelectorAll("[data-k]")].find((e) => e.dataset.k === had)?.focus({ preventScroll: true });
}

// --- Starting a game here ---------------------------------------------------------------------------------------------------------
const today = () => new Date().toLocaleDateString("en-CA");
const made = new Map();
function dailyOf(d) { const own = sets.get(d)?.daily; if (own) return own; if (!made.has(d)) { const seed = seedOf("daily" + d), kinds = PLACE_KINDS; for (let k = 0; ; k++) { const { pic } = picture(kinds[(seed + k) % kinds.length], (seed + k * 7919) % 2147483647, "normal"); if (pic.dogs.length === LEVELS.normal.n || k > 5) { made.set(d, pic); break; } } } return made.get(d); }
function surprise() { const s = wish.style === "any" ? (Math.random() < 0.33 ? "book" : "colour") : wish.style; let pic; for (let k = 0; k < 6; k++) { ({ pic } = picture(PLACE_KINDS[Math.floor(Math.random() * PLACE_KINDS.length)], Math.floor(Math.random() * 2 ** 31), wish.level, { style: s })); if (pic.dogs.length >= (s === "book" ? { easy: 15, normal: 22, hard: 30 } : { easy: 10, normal: 15, hard: 20 })[wish.level]) break; } begin(pic); }
// p: a picture of the night, with dogs for every level, or one of its own with a plain list
function begin(p, { half = null, daily: d = null } = {}) {
  const level = half?.level ?? (d ? "normal" : wish.level), dogs = half?.pic.dogs ?? (Array.isArray(p.dogs) ? p.dogs : p.dogs[level]), pic = { place: p.place, seed: p.seed, style: p.style, level, dogs }, same = half ?? [unfinished()].find((x) => x && !d && !x.daily && keyOf(x.pic) === keyOf(pic) && x.level === level && x.pic.dogs.length === dogs.length);
  const g = rules.newCalm({ mode: "classic", pic, n: 1, hearts: !d && wish.hearts, free: !d && wish.free, now: Date.now() });
  if (same) { for (const i of same.found) g.found[i] = 0; Object.assign(g, { hints: same.hints, used: same.used, slips: same.slips, hearts: same.hearts, free: same.free, began: Date.now() - same.ms }); g.score[0] = same.found.length; }
  local(g, { daily: d ?? same?.daily ?? null, level });
}
function alone(mode, pass = false) { // against the computer, or one phone for everybody
  const n = wish.size, level = wish.level, seed = Math.floor(Math.random() * 2 ** 31), now = Date.now(), some = (k) => [...PLACE_KINDS].sort(() => Math.random() - 0.5).slice(0, k);
  let g;
  if (mode === "seek") g = rules.newSeek({ n, now, seed, pass, places: some(wish.rounds).map((p) => [p, Math.floor(Math.random() * 2 ** 31)]) });
  else for (let k = 0; k < 8; k++) { const s = wish.style === "any" ? (Math.random() < 0.33 ? "book" : "colour") : wish.style, pic = { place: some(1)[0], seed: Math.floor(Math.random() * 2 ** 31), ...(s === "book" && { style: "book" }) }, all = party(sceneOf(pic), pic.seed); g = rules.newRace({ pic: deal({ ...pic, ...all }, { mode, n, level }, Math.random), n, powers: wish.powers, now, seed }); if (all.dogs.length >= 26) break; }
  local(g, { level: wish.skill === "me" ? read("pace", null)?.s ?? SKILL.normal : wish.skill, bots: pass ? [] : [...Array(n).keys()].slice(1), pass });
}
function local(g, { daily: d = null, level, bots = [], pass = false }) {
  const s = new Local(g, { level, bots, show, no: (w) => play?.editor?.refused(w.why), scene: () => sceneOf(play.v.pic), paced: (s) => { const was = read("pace", null), v = Math.min(0.6, Math.max(0.03, s)); write("pace", { s: was ? Math.round((was.s * 0.55 + v * 0.45) * 1000) / 1000 : v, n: (was?.n ?? 0) + 1 }); } });
  open(s, false);
  Object.assign(play, { daily: d, people: Array.from({ length: g.n }, (_, p) => (pass ? { name: T("player", p + 1) } : p ? { bot: true } : { name: T("you") })), again: () => (g.mode === "classic" ? null : alone(g.mode, pass)) });
  s.tell();
  if (!store.get("tip")) { store.set("tip", "1"); toast(T(matchMedia("(pointer: coarse)").matches ? "first" : "firstPC"), 9000, "", true); } // once ever
}

// --- The picture, over the whole screen ---------------------------------------------------------------------------------------------
const SIGN = { pack: "🐕", dark: "🔦", mirror: "🪞", mud: "🐾", malou: "🦋", nose: "👃", whistle: "📣", treat: "🦴", coat: "🧥", squirrel: "🐿️" };
function open(session, late) {
  shut(false);
  const canvas = h("canvas", { id: "stage", "aria-label": T("intro") }), part = (id, more = {}) => h("div", { id, ...more });
  box.replaceChildren(part("top"), h("div", { id: "view" }, canvas, part("toast", { role: "status" }), part("big", { "aria-hidden": "true" }), h("div", { id: "zooms" }, h("button", { id: "zoomin", "aria-label": T("zoomIn"), onclick: () => play.stage.zoom(1.5) }, "+"), h("button", { id: "zoomout", "aria-label": T("zoomOut"), onclick: () => play.stage.zoom(1 / 1.5) }, "−"))), part("bottom"), part("over"));
  box.hidden = false;
  document.documentElement.classList.add("playing");
  const stage = new Stage(canvas, { tap, grab: (x, y, slack) => play?.editor?.sent === null ? play.editor.grab(x, y, slack) : null, dragged: (it, x, y, end) => play?.editor?.drag(it, x, y, end) });
  play = { session, net: !!session.net, stage, seen: late ? Infinity : 0, late, dogs: new Map(), people: [], streak: [], told: new Set(), fresh: true };
  Object.assign(canvas, { stage, game: () => play?.v }); // for the tests
  paused = false;
  if (!history.state?.playing) history.pushState({ playing: true }, "");
  play.ticking = setInterval(beat, 250);
  Sound.ready?.();
  window.scrollTo(0, 0);
}
function shut(back = true) {
  if (!play) return;
  play.session.stop(); play.stage.stop(); play.editor?.stop(); clearInterval(play.ticking); clearTimeout(play.hush);
  play = null; box.hidden = true; box.replaceChildren();
  document.documentElement.classList.remove("playing");
  if (back && history.state?.playing) { leaving = true; history.back(); }
}
let leaving = false;
// The phone's back gesture is easily made while sliding, so it only pauses.
window.addEventListener("popstate", () => { if (leaving) { leaving = false; if (play) history.pushState({ playing: true }, ""); return; } if (!play) return; history.pushState({ playing: true }, ""); pause(true); });
function pause(on) { if (!play || (on && play.v?.phase === "done")) return; paused = on; play.session.pause?.(on, "menu"); sheet(play.v); }
function quit() { if (play.net) return leave(); shut(); render(); }
const nameOf = (p) => { const o = play.people[p]; return !play.v.pass && p === play.v.you ? T("you") : !o ? "" : o.bot ? robot(room?.code, p) : o.name; };

function tap(x, y, slack, sure) {
  const v = play?.v;
  if (!v || paused) return;
  if (play.editor) { if (play.editor.sent === null) play.editor.tap(x, y, slack); return; }
  if (v.phase !== "play" && v.phase !== "seek") return;
  if (!sure) { // a clumsy tap may find one, but it is never wrong
    const open = [...play.dogs.values()].filter((d) => !d.got && !d.mine && !d.decoy);
    if (!open.some((d) => Math.hypot(d.x - x, d.y - y) < d.z * 0.5 + slack)) return;
  }
  play.session.send({ a: "tap", x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10, s: Math.round(slack) });
}
function show(v) {
  if (!play) return;
  const p = play, s = p.stage, key = `${keyOf(v.pic)}:${v.began}:${v.round ?? 0}:${v.then ?? ""}:${v.pass ? v.turn : ""}:${v.phase === "done" || v.phase === "show" ? "end" : ""}`, place = `${keyOf(v.pic)}:${v.began}`;
  p.v = v;
  s.ahead = p.session.now() - Date.now();
  if (p.place !== place) { if (p.place) { p.seen = 0; p.late = false; p.told.clear(); } p.place = place; s.show(sceneOf(v.pic)); p.streak = []; }
  if (p.key !== key) { p.key = key; p.dogs = new Map(); p.fresh = true; p.editor?.stop(); p.editor = null; s.rings = []; p.stopped = null; }
  if (v.phase === "cover") { s.dogs = []; } else if (v.phase === "hide") hiding(v); else if (v.phase === "show" || (v.phase === "done" && v.mode === "seek")) reveal(v); else if (v.mode === "seek") seeking(v); else finding(v);
  if (p.seen === Infinity) p.seen = v.news;
  news(v);
  p.fresh = false;
  if (v.phase === "done" && !p.ended) { p.ended = true; finished(v); } else if (v.phase !== "done") p.ended = false;
  box.classList.toggle("counting", v.phase === "count");
  strip(); bottom(v); sheet(v); s.redraw();
  keep(v);
}
const perf = (t) => t - play.session.now() + performance.now(); // from the game's clock to the screen's
const woof = () => { const l = W().woof; return l[Math.floor(Math.random() * l.length)]; };
function goodbye(o, who) { // one was found
  const mine = who === play.v.you || play.v.pass, now = performance.now();
  Object.assign(o, { got: true, done: now });
  play.stage.pop(o, mine ? woof() : nameOf(who), play.v.n > 1 ? COLOURS[who] : undefined);
}
function finding(v) {
  const p = play, s = p.stage, book = v.pic.style === "book", over = v.phase === "done", now = performance.now();
  v.pic.dogs.forEach((d, i) => {
    let o = p.dogs.get(i);
    if (!o || o.x !== d.x || o.y !== d.y) { const ran = !!o; o = { ...d, ...(ran && { born: now }) }; p.dogs.set(i, o); }
    const who = v.found[i];
    if (who !== null && !o.got) { if (p.fresh) { o.got = true; book ? (o.colour = true) : (o.hide = true); } else { o.stays = book; goodbye(o, who); } }
  });
  if (over && !p.shown) { p.shown = true; setTimeout(() => { if (play !== p || p.v.phase !== "done") return; let k = 0; const at = performance.now(); for (const [i, o] of p.dogs) { Object.assign(o, { hide: false, done: 0, colour: v.found[i] !== null, born: o.colour ? 0 : at + k++ * 45 }); if (v.found[i] === null) Object.assign(o, { mark: "#e5484d", dash: true, born: 0 }); else if (v.n > 1) o.mark = COLOURS[v.found[i]]; } s.zoom(0.01); s.redraw(); }, p.fresh ? 0 : 900); } else if (!over) p.shown = false;
  const decoys = v.decoys ?? [];
  if ((p.decoys?.length ?? 0) !== decoys.length) p.decoys = decoys.map((d) => ({ ...d, decoy: true, born: now }));
  s.dogs = [...p.dogs.values(), ...(p.decoys ?? [])];
  const rings = [];
  if (v.ring !== undefined && v.ring !== null && !over) { const d = v.pic.dogs[v.ring]; rings.push({ x: d.x, y: d.y, r: Math.max(66, d.z * 0.86), at: s.rings[0]?.at ?? now }); }
  for (const f of v.fx ?? []) if (f.to === v.you && v.phase === "play") {
    if (f.k === "nose" && f.d) rings.push({ x: f.d[0], y: f.d[1], r: 185, at: now, until: perf(f.until) });
    if (f.k === "whistle" && f.d) for (const i of f.d) { const o = p.dogs.get(i); if (o && !o.got) o.wag = perf(f.until); }
    const id = f.k + f.from;
    if (rules.CARDS[f.k].kind === "trick" && f.k !== "malou" && !p.told.has(id) && p.session.now() < f.until) { p.told.add(id); s.trick(f.k, f.until, Math.floor(f.from / 1000) % 97); }
  }
  s.rings = rings;
  if (over) for (const k of Object.keys(s.fx)) s.calm(k);
}
function seeking(v) {
  const p = play, s = p.stage, now = performance.now();
  for (const d of v.dogs) {
    let o = p.dogs.get(d.id);
    if (o && (o.x !== d.x || o.y !== d.y)) { s.pop(o, "💨"); o = { ...d, born: now + 300 }; p.dogs.set(d.id, o); }
    if (!o) { o = { ...d }; p.dogs.set(d.id, o); }
    if (d.got && !o.got) { if (p.fresh) { o.got = true; o.hide = true; } else goodbye(o, v.you); }
  }
  if (p.fresh) { v.own.forEach((d, i) => p.dogs.set("own" + i, { ...d, mine: true, alpha: 0.75, mark: COLOURS[v.you] })); v.decoys.forEach((d, i) => p.dogs.set("decoy" + i, { ...d, decoy: true })); }
  s.dogs = [...p.dogs.values()];
}
function reveal(v) {
  const p = play, s = p.stage;
  if (!p.fresh) return;
  const at = performance.now();
  s.zoom(0.01);
  s.dogs = [...v.all.map((d, i) => ({ ...d, colour: true, mark: COLOURS[d.own], born: at + i * 60 })), ...v.decoys.map((d) => ({ ...d, colour: true }))];
}
function hiding(v) {
  const p = play;
  if (!p.editor) { p.editor = new Editor({ stage: p.stage, scene: sceneOf(v.pic), T, W: W(), mine: v.mine, change: () => { p.editor && p.editor.draw(); bottom(p.v); }, save: (plan, over) => p.session.send({ a: "hide", plan, done: over }) }); p.editor.sent = v.ready[v.you] ? true : null; }
  p.editor.draw();
}

// What happened, in words and sounds
function toast(text, ms = 2200, kind = "", must = false) { const t = box.querySelector("#toast"); if (!t || (!pops.on && !must)) return; t.replaceChildren(h("span", { class: kind }, text)); clearTimeout(play.hush); play.hush = setTimeout(() => t.replaceChildren(), ms); }
function news(v) {
  const p = play, me = v.you, N = nameOf, C = (c) => `${SIGN[c]} ${W().cards[c][0]}`;
  for (const e of v.log) {
    if (e.id <= p.seen) continue;
    p.seen = e.id;
    const mine = e.p === me;
    if (e.k === "found" && mine) {
      Sound.play("confetti"); Sound.play("bark"); navigator.vibrate?.(18);
      const now = performance.now(); p.streak = [...p.streak.filter((t) => now - t < 6000), now];
      if (e.gift) toast(`💡 ${T("moreHint")}`); else if (p.streak.length > 2) toast(`🔥 ${T("combo", p.streak.length)}`, 1300);
      const d = e.i !== undefined && (v.mode === "seek" ? v.dogs?.find((x) => x.id === e.i) : v.pic.dogs[e.i]); if (d) collect(d);
      if (v.mode === "race" && v.found.filter((f) => f === null).length === rules.LATE) toast(`⚡ ${T("lastFour")}`);
    } else if (e.k === "found") { Sound.play("bit"); if (v.mode === "race" && v.found.filter((f) => f === null).length === rules.LATE) toast(`⚡ ${T("lastFour")}`); }
    else if (e.k === "miss") { p.stage.cross(e.x, e.y); Sound.play("no"); if (v.hearts !== null && v.hearts !== undefined) box.querySelector(".hearts")?.animate?.([{ transform: "scale(1.5)" }, { transform: "none" }], 350); }
    else if (e.k === "tired") { toast(`🐾 ${T("tired")}`, 1900, "bad"); Sound.play("growl"); }
    else if (e.k === "fooled") { p.stage.cross(e.x, e.y); toast(`🦋 ${T("fooled")}`, 2200, "bad"); Sound.play("growl"); }
    else if (e.k === "hint") { Sound.play("sniff"); if (mine) { const d = v.pic.dogs[e.i]; p.stage.go(d.x, d.y); } }
    else if (e.k === "card" && mine) { toast(T("drew", C(e.c)), 2200, "good"); Sound.play("pickup"); }
    else if (e.k === "wait") toast(T("waitTrick"));
    else if (e.k === "blocked") { toast(`🧥 ${T("bounced", C(e.c), N(e.to))}`, 2600, mine ? "bad" : "good"); Sound.play("bounce"); }
    else if (e.k === "used") {
      const trick = rules.CARDS[e.c].kind === "trick";
      if (trick && e.to === me) { toast(h("span", {}, h("b", {}, T("got", N(e.p), C(e.c))), h("br"), W().cards[e.c][2]), 3600, "bad"); Sound.play("trick"); }
      else { toast(trick ? T(mine ? "sent" : "other", ...(mine ? [C(e.c), N(e.to)] : [N(e.p), C(e.c), N(e.to)])) : mine ? T("mineCard", C(e.c)) : T("theirs", N(e.p), C(e.c)), 2200, mine ? "good" : ""); if (mine || e.c === "squirrel") Sound.play(e.c === "nose" ? "sniff" : e.c === "whistle" ? "found" : trick ? "whoosh" : "helped"); }
    } else if (e.k === "ready" && !mine && !v.pass) toast(T("hidden", N(e.p)));
    else if (e.k === "seek" && !v.pass) { toast(T("seekNow", v.total ?? ""), 2800, "good"); Sound.play("go"); }
    else if (e.k === "ran" && mine) { toast(`💨 ${T("ran")}`); Sound.play("whoosh"); }
    else if (e.k === "all" && mine && v.phase === "seek") toast(T("allFound"), 4000, "good");
    else if (e.k === "show") Sound.play("turn");
  }
}
function collect(d) {
  const a = read("album", {}), fresh = build(d.k, d.v ?? 0).traits.filter((k) => ALBUM.includes(k) && !a[k]);
  store.set("count", String(+(store.get("count") ?? 0) + 1));
  for (const k of build(d.k, d.v ?? 0).traits) a[k] = (a[k] ?? 0) + 1;
  write("album", a);
  if (fresh.length && play.v.n < 2) setTimeout(() => play && toast(`📒 ${T("newOne", fresh.map((k) => W().things[k]).join(", "))}`, 2200, "good"), 700);
}
// One unfinished picture is kept, to go on later.
function keep(v) { if (v.mode !== "classic" || play.net) return; if (v.phase === "done") return v.won ? write("half", null) : undefined; if (!v.found.some((f) => f !== null)) return; write("half", { v: VERSION, pic: v.pic, level: v.pic.level, daily: play.daily, found: v.found.flatMap((f, i) => (f === null ? [] : [i])), hints: v.hints, used: v.used, slips: v.slips, hearts: v.hearts, free: v.free, ms: play.session.now() - v.began }); }
function finished(v) {
  play.looking = false; play.waits = true;
  const p = play, mine = v.winners?.includes(v.you) || v.won, show2 = () => { if (play === p) { p.waits = false; sheet(p.v); } };
  setTimeout(show2, p.late ? 0 : v.mode === "seek" ? 2600 : 1500);
  if (v.mode === "classic" && v.won) {
    const s = 1 + (v.used ? 0 : 1) + (v.slips < 3 ? 1 : 0), ms = v.ended - v.began, d = done(), k = keyOf(v.pic);
    d[k] = { ...d[k], [v.pic.level]: Math.max(s, d[k]?.[v.pic.level] ?? 0) };
    write("done", Object.fromEntries(Object.entries(d).slice(-500)));
    if (p.daily) { const l = dailies(); if (!l[p.daily] || l[p.daily].ms > ms) { l[p.daily] = { ms, hints: v.used, slips: v.slips, n: v.found.length }; write("daily", Object.fromEntries(Object.entries(l).sort().slice(-400))); } }
  }
  if (!p.late) setTimeout(() => Sound.play(mine ? "win" : "lose"), 500);
}
const result = (d, r) => T("result_", TITLE[lang], d, `${r.n ?? 15}/${r.n ?? 15}`, clock(r.ms), r.hints, r.slips) + `\n${location.origin}/schnauzer/?daily`;

// --- Around the picture ------------------------------------------------------------------------------------------------------------------
const timer = (v) => { const now = play.session.now(); if (v.phase === "done") return clock((v.ended ?? now) - v.began); return v.until ? clock(v.until - now + 999) : v.mode === "seek" ? "" : clock(now - v.began); };
const people = (v, extra) => h("div", { class: "people" }, v.score.map((s, p) => h("span", { class: `who${p === v.you ? " me" : ""}`, style: `--c:${COLOURS[p]}`, "data-p": p }, h("b", { title: nameOf(p) }, !v.pass && play.people[p]?.bot ? robot(room?.code, p, true) : nameOf(p)), h("em", {}, extra ? extra(p) : String(s)), v.held?.[p] > 0 && h("i", {}, "🃏".repeat(v.held[p])), v.fx?.filter((f) => f.to === p && play.session.now() < f.until && rules.CARDS[f.k].kind === "trick").map((f) => h("i", {}, SIGN[f.k])))));
function strip() {
  const v = play?.v, top = box.querySelector("#top");
  if (!v || !top) return;
  const found = v.found?.filter((f) => f !== null).length, calm = v.mode === "classic" || v.mode === "together";
  top.replaceChildren(...[h("button", { id: "pause", "aria-label": T("pause"), onclick: () => (v.phase === "done" ? quit() : pause(true)) }, v.phase === "done" ? "✕" : "⏸"),
    calm || v.mode === "race" ? h("strong", { id: "count" }, h("span", { class: "paw" }, "🐾"), ` ${found}/${v.found.length}`) : h("strong", { id: "count" }, v.phase === "seek" ? [h("span", { class: "paw" }, "🐾"), ` ${v.total - v.left[v.you]}/${v.total}`] : T("roundOf", v.round + 1, v.rounds)),
    v.hearts !== null && v.hearts !== undefined && h("span", { class: "hearts", "aria-label": `${v.hearts}` }, "❤️".repeat(v.hearts) + "🤍".repeat(rules.HEARTS - v.hearts)),
    v.n > 1 && v.phase !== "cover" && v.phase !== "hide" && people(v, v.mode === "seek" && v.phase === "seek" ? (p) => (v.pass && p !== v.you ? "" : `${v.total - v.left[p]}`) : null), v.phase === "hide" && !v.pass && people(v, (p) => (v.ready[p] ? "✓" : "…")),
    play.net && net.state === "lost" && h("span", { class: "lost" }, "⚠️"), h("span", { class: "time", id: "time" }, v.phase === "hide" ? "" : timer(v)), h("button", { id: "mute", "aria-label": T("sound"), "aria-pressed": String(Sound.on), onclick: () => { Sound.toggle(); strip(); } }, Sound.on ? "🔊" : "🔇")].filter(Boolean));
}
function bottom(v) {
  const el = box.querySelector("#bottom"), p = play;
  if (!el || !p) return;
  box.dataset.mode = v.mode; box.dataset.phase = v.phase;
  if (v.phase === "hide") { const scroll = el.querySelector(".tools")?.scrollLeft ?? 0, was = el.dataset.was, at = JSON.stringify(p.editor.at); el.replaceChildren(...(p.editor.sent === null ? p.editor.bar(h("span", { class: "time", id: "left" }, timer(v))) : [h("p", { class: "muted" }, T("waitAll"))]).filter(Boolean)); if (was === at && el.querySelector(".tools")) el.querySelector(".tools").scrollLeft = scroll; el.dataset.was = at; return; }
  if ((v.mode === "classic" || v.mode === "together") && v.phase === "play") {
    const can = (v.free || v.hints > 0) && v.ring === null, [x, y] = p.stage.middle();
    return el.replaceChildren(h("button", { id: "hint", class: "hint", "aria-label": T("hintAsk"), onclick: () => { if (p.v.ring !== null) { const d = p.v.pic.dogs[p.v.ring]; return p.stage.go(d.x, d.y); } if (!p.v.free && p.v.hints < 1) return toast(T("noHints"), 2600, "", true); const [a, b] = p.stage.middle(); p.session.send({ a: "hint", x: a, y: b }); } }, h("span", { class: "nose", svg: `<svg viewBox="8 6 84 86">${happyFace(!can)}</svg>` }), h("b", {}, T("hint")), h("span", { class: "n" }, v.free ? "∞" : String(v.hints))));
  }
  if (v.mode === "race" && v.powers && v.phase !== "done") return el.replaceChildren(h("span", { class: "charge", "aria-label": `${v.charge}/${rules.NEED}` }, [0, 1, 2].map((i) => h("i", { class: i < v.charge ? "on" : "" }, "🐾"))), ...[0, 1].map((i) => { const c = v.cards[i]; return c ? h("button", { class: `card ${rules.CARDS[c].kind}`, "data-card": c, onclick: () => p.session.send({ a: "card", i }) }, h("span", {}, SIGN[c]), h("div", {}, h("b", {}, W().cards[c][0]), h("small", {}, W().cards[c][1]))) : h("span", { class: "card empty" }); }));
  el.replaceChildren();
}
const ranking = (v, line) => h("ol", { class: "ranking" }, v.score.map((s, p) => [s, p]).sort((a, b) => b[0] - a[0]).map(([s, p]) => h("li", { style: `--c:${COLOURS[p]}`, class: v.winners?.includes(p) ? "first" : "" }, h("strong", {}, `${v.winners?.includes(p) ? "👑 " : ""}${nameOf(p)}`), h("span", {}, line(s, p)))));
function sheet(v) {
  const el = box.querySelector("#over"), p = play;
  if (!el || !v) return;
  const b = (id, text, go, main) => h("button", { id, class: main ? "main" : "", onclick: go }, text), host = !p.net || room.host === room.you, wrap = (...x) => h("div", { class: "card2", role: "dialog", "aria-modal": "true" }, ...x);
  const buttons = () => [host && b("again", T("again"), () => (p.net ? net.send({ t: "start" }) : p.again()), true), p.net && host && b("tolobby", T("lobby"), () => net.send({ t: "lobby" })), b("admire", T("admire"), () => { p.looking = true; sheet(v); }), b("quit", T(p.net ? "leave" : "menu"), quit)];
  let body = null, solid = false;
  if (paused) body = wrap(h("h2", {}, T("pause")), v.mode === "classic" && h("p", { class: "muted" }, T("saved")), h("div", { class: "row centre" }, b("keep", T("keep"), () => pause(false), true), b("quit", T(p.net ? "leave" : "menu"), quit), b("pops", pops.words(), () => { pops.flip(); sheet(v); })));
  else if (v.phase === "cover") { solid = true; body = wrap(h("span", { class: "sits", svg: `<svg viewBox="0 0 100 152">${happySits(true)}</svg>` }), h("h2", { style: `color:${COLOURS[v.turn]}` }, T("pass", nameOf(v.turn))), h("p", {}, T(v.then === "hide" ? "passHide" : "passSeek")), b("go", T("show"), () => p.session.send({ a: "go" }), true)); }
  else if ((v.phase === "show" || v.phase === "done") && (p.looking === v.round || (p.looking === true && v.phase === "done"))) body = h("button", { id: "results", class: "main corner", onclick: () => { p.looking = false; sheet(v); } }, T(v.phase === "show" ? "goOn" : "results"));
  else if (v.phase === "show" || (v.phase === "done" && !p.waits && v.mode === "seek")) {
    const end = v.phase === "done", best = v.all.filter((d) => !d.by.length).length, went = v.went.includes(v.you);
    body = wrap(h("h2", {}, end ? (v.winners.length > 1 ? T("draw") : !v.pass && v.winners[0] === v.you ? T("youWin") : T("winner", nameOf(v.winners[0]))) : T("roundOf", v.round + 1, v.rounds)), ranking(v, (s, q) => `${T("points", s)} (+${v.gain[q]}) · ⏱ ${clock(v.took[q])}`), h("p", { class: "muted" }, `${T("reveal")} · ${T("mostMissed", [...new Set(v.all.filter((d) => d.by.length === 0).map((d) => nameOf(d.own)))].join(", ") || T("nobody"))}${best ? ` (${best})` : ""}`), h("div", { class: "row centre" }, end ? buttons() : [b("goon", went ? T("waitAll") : T("goOn"), () => p.session.send({ a: "go" }), !went), b("admire", T("admire"), () => { p.looking = v.round; sheet(v); })]));
  } else if (v.phase === "done" && !p.waits) {
    const calm = v.mode !== "race", found = v.found.filter((f) => f !== null).length, left = v.found.length - found;
    if (v.mode === "classic") {
      const was = p.daily && dailies()[p.daily], s = 1 + (v.used ? 0 : 1) + (v.slips < 3 ? 1 : 0);
      body = v.won ? wrap(h("span", { class: "sits jump", svg: `<svg viewBox="0 0 100 152">${happySits(true)}</svg>` }), h("div", { class: "stars", "aria-label": `${s}/3` }, "★".repeat(s), h("i", {}, "★".repeat(3 - s))), h("h2", {}, T("won", v.found.length)), h("p", { class: "stats" }, `⏱ ${timer(v)} · 💡 ${v.used} · ✕ ${v.slips}`), h("div", { class: "row centre" }, was && b("shareresult", T(copied === "result" ? "copied" : "share"), () => copy(result(p.daily, { ms: v.ended - v.began, hints: v.used, slips: v.slips, n: v.found.length }), "result"), true), b("next", T("next"), following, !was), b("admire", T("admire"), () => { p.looking = true; sheet(v); }), b("quit", T("menu"), quit)))
        : wrap(h("h2", {}, `💔 ${T("lostHearts")}`), h("p", {}, T("left", left)), h("div", { class: "row centre" }, b("keeplooking", T("keepLooking"), () => { const g = p.session.g; Object.assign(g, { hearts: null, phase: "play" }); g.began += p.session.now() - g.ended; g.ended = null; p.dogs = new Map(); p.fresh = true; p.ended = false; p.shown = false; p.session.tell(); }, true), b("retry", T("retry"), () => { const d = p.v.pic; write("half", null); begin(d, { daily: p.daily }); }), b("quit", T("menu"), quit)));
    } else body = wrap(h("h2", {}, calm ? T("won", v.found.length) : v.winners.length > 1 ? T("draw") : v.winners[0] === v.you ? T("youWin") : T("winner", nameOf(v.winners[0]))), ranking(v, (s, q) => (calm ? T("foundN", s) : `${T("points", s)} · ${T("foundN", v.many[q])}`)), calm && h("p", { class: "stats" }, `⏱ ${timer(v)} · 💡 ${v.used}`), h("div", { class: "row centre" }, buttons()));
  }
  const was = el.firstChild, same = body && was && el.dataset.html === body.outerHTML;
  if (same) return;
  el.dataset.html = body?.outerHTML ?? "";
  el.className = body ? (solid ? "solid" : body.id === "results" ? "free" : "veil2") : "";
  el.replaceChildren(...(body ? [body] : []));
  if (body && body.id !== "results") body.querySelector("button.main")?.focus({ preventScroll: true });
}
function following() { const list = shown(), p = list.find((x) => !starsOf(x) && keyOf(x) !== keyOf(play.v.pic)); p && !play.daily ? begin(p) : play.daily ? (shut(), want({ tab: "classic" })) : surprise(); }
function beat() {
  const v = play?.v;
  if (!v) return;
  const t = box.querySelector("#time"), l = box.querySelector("#left"), now = play.session.now(), text = timer(v);
  play.stage.ahead = now - Date.now();
  if (t && v.phase !== "hide" && t.textContent !== text) t.textContent = text;
  if (l) { l.textContent = text; l.classList.toggle("short", v.until && v.until - now < 15000); }
  const big = box.querySelector("#big"), n = v.phase === "count" ? Math.ceil((v.starts - now) / 1000) : 0, say = v.phase === "count" ? (n > 3 ? T("ready") : n > 0 ? String(n) : T("go")) : "";
  if (big && big.textContent !== say) { big.textContent = say; if (n > 0 && n < 4) Sound.play("count"); else if (v.mode === "race" && v.phase === "play") Sound.play("go"); big.animate?.([{ transform: "scale(1.6)", opacity: 0.2 }, { transform: "none", opacity: 1 }], 260); }
  if (v.mode === "race" && v.fx.some((f) => now > f.until && !play.told.has("end" + f.k + f.from) && play.told.add("end" + f.k + f.from))) show(v);
  if (v.mode === "classic" && v.phase === "play" && Math.floor(now / 1000) % 5 === 0) keep(v);
}
window.addEventListener("keydown", (e) => {
  if (!play || e.target.matches?.("input")) return;
  const s = play.stage, go = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
  if (e.key === "Escape") { e.preventDefault(); paused ? pause(false) : play.v.phase === "done" ? quit() : pause(true); }
  else if (paused) return;
  else if (go) { e.preventDefault(); const [x, y] = s.middle(); s.going = null; s.x += go[0] * 130 / s.s; s.y += go[1] * 130 / s.s; s.settle(); }
  else if (e.key === "+" || e.key === "=") s.zoom(1.25); else if (e.key === "-") s.zoom(0.8);
  else if (e.key.toLowerCase() === "h") box.querySelector("#hint")?.click(); else if (e.key === "1" || e.key === "2") box.querySelectorAll("#bottom [data-card]")[e.key - 1]?.click();
});
window.addEventListener("langchange", () => { lang = I18N.lang; render(); if (play) { if (play.editor) play.editor.W = W(); show(play.v); } });
window.addEventListener("hashchange", () => { const c = codeFromLink(); if (c && c !== room?.code) location.reload(); });

// --- The pictures of the night -----------------------------------------------------------------------------------------------------------------
async function pick(d) {
  if (!sets.has(d)) { const r = await fetch(d === "starter" ? "/schnauzer/starter.json" : `/schnauzer/tonight/${d}.json`).then((x) => (x.ok ? x.json() : null)).catch(() => null); if (!r || r.v !== VERSION) { if (d !== "starter") { days = days.filter((x) => x !== d); return pick(days[0] ?? "starter"); } sets.set(d, { pictures: [] }); } else sets.set(d, r); }
  day = d;
  render();
}
fetch("/schnauzer/tonight/latest.json", { cache: "no-cache" }).then((r) => (r.ok ? r.json() : {})).catch(() => ({})).then(({ v, days: list }) => { days = v === VERSION && Array.isArray(list) ? list.filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)) : []; return pick(days[0] ?? "starter"); });
if (code && store.get("seat." + code)) net.connect({ t: "rejoin", code, token: store.get("seat." + code) }); else if (code && wish.tab === "classic") wish.tab = "race";
render();
