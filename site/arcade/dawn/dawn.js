// The Hold Till Dawn page: menus, games on this device, online rooms, and everything around the picture.
// On this device the whole game runs here. Online it runs on the server (card-server/dawn.mjs): the page moves
// its own player at once, says where they are, and shows a copy of the rest (pack.js).
import { codeFromLink, connection, h, storage } from "/assets/client.js";
import { nameBox, robot } from "/assets/names.js";
import { openLobby, openSwitch } from "/assets/lobby.js";
import { PICTURES, ROLE_COLOUR, buildPicture, foePicture, glyph, gunIcon, hatPicture, icon, personPicture } from "./art.js";
import { drive } from "./computer.js";
import * as D from "./data.js";
import { ACTIONS, KEYS, SECOND, hands, keyName } from "./hand.js";
import { calendar } from "./maps.js";
import { mirror } from "./pack.js";
import * as R from "./rules.js";
import { stage } from "./stage.js";
import { TEXT, WORDS, clock as clockIn, describe } from "./words.js";

const app = document.getElementById("app"), store = storage("dawn."), still = matchMedia("(prefers-reduced-motion: reduce)"), coarse = matchMedia("(pointer: coarse)");
let lang = I18N.lang;
const T = (key, ...args) => { const t = TEXT[lang][key]; return typeof t === "string" ? t.replace(/\{(\d)\}/g, (_, i) => args[i]) : t; };
const name = (group, k) => WORDS[lang][group][k]?.[0] ?? k, about = (group, k) => WORDS[lang][group][k]?.[1] ?? "";
const read = (k, or) => { try { return JSON.parse(store.get(k)) ?? or; } catch { return or; } }, write = (k, v) => store.set(k, JSON.stringify(v));
const { min, max, floor, round, hypot, cos, sin } = Math;
const clock = (hour) => clockIn(hour, lang);
const called = (C, short = false) => (C?.bot ? robot(room?.code, Math.max(0, game?.W.crew.findIndex((x) => x === C || x.name === C.name) ?? 0), short).slice(3) : C?.name) || ""; // without the robot in front: the list of the crew has a cog for it
const secs = (n) => String(max(0, Math.ceil(n)));
const text = (e, t) => { if (e && e.textContent !== String(t)) e.textContent = t; };

// --- What is remembered --------------------------------------------------------------------------------------------------------
const setup = { role: "gunner", role2: "medic", hat: null, ...read("setup", {}) };
setup.options = R.clean(setup.options);
const feel = { help: true, auto: true, effects: true, news: "few", ...read("feel", {}) };
const NEWS = ["all", "few", "none"], BRIEF = ["big", "foe boss", "event", "job", "gun", "gun final", "medal"]; // what still pops up with "few", without the explanation
let keys = Object.fromEntries(Object.entries(KEYS).map(([who, list]) => [who, { ...list, ...read("keys." + who, {}) }]));
let touching = coarse.matches, using = false;
window.addEventListener("pointerdown", (e) => { const was = touching; touching = e.pointerType !== "mouse"; if (was !== touching && game) game.parts.root.classList.toggle("touch", touching); }, true);

const ALONE = ["night", "endless", "road"], TABS = [...ALONE, "challenge", "online", "same", "medals", "guide"], asked = new URLSearchParams(location.search).get("play");
if (["daily", "weekly"].includes(setup.options.mode)) setup.options.mode = "night";
let tab = [asked, store.get("tab")].find((t) => TABS.includes(t)) ?? setup.options.mode;
if (ALONE.includes(tab)) setup.options.mode = tab;
let changing = null, notice = "", copied = "", opened = {}, game = null, room = null, code = codeFromLink(), tonight = calendar(null, R.weekRules);
// Tonight's maps from the server, or the starter set that comes with the page
const load = (url) => fetch(url).then((r) => (r.ok ? r.json() : Promise.reject()));
load("/arcade/dawn/streets/tonight.json").catch(() => load("/arcade/dawn/starter.json")).then((x) => { tonight = calendar(x, R.weekRules); if (!game) render(); }, () => {});

// --- Online ----------------------------------------------------------------------------------------------------------------------------
const savedName = () => store.get("name") ?? ["rowdy.", "poker.", "boards.", "cards."].map((p) => storage(p).get("name")).find(Boolean) ?? "";
function typedName() { const value = document.getElementById("name").value.trim(); if (value) store.set("name", value); return value; }
const lobby = openLobby("/dawn/ws", { describe: (r) => describe(r, lang), join(r) { enter(r.code, typedName()); } });
const net = connection("/dawn/ws", { message: receive, lost: () => (game ? warn() : render()) });
function enter(at, who) { if (!who) { notice = "bad_name"; render(); return document.getElementById("name").focus(); } notice = ""; code = at; net.connect({ t: "join", kind: "dawn", code: at, name: who, role: setup.role, hat: setup.hat }); }
function receive(m) {
  if (m instanceof ArrayBuffer) return game?.online ? game.M.frame(m) : undefined;
  if (m.t === "live") return game?.online ? game.M.live(m) : undefined;
  if (m.t === "seat") {
    code = m.code;
    store.set("seat." + code, m.token);
    store.set("last", code);
    net.remember({ t: "rejoin", code, token: m.token });
    history.replaceState(null, "", "#" + code);
    tab = "online";
    net.send({ t: "role", role: setup.role, hat: setup.hat });
  } else if (m.t === "bye") {
    if (m.why !== "elsewhere") return goHome(m.why === "removed" ? "removed" : "");
    net.state = "elsewhere";
    stop();
    render();
  } else if (m.t === "error") {
    if (m.code === "no_room" || m.code === "no_seat") { store.set("seat." + code, null); if (store.get("last") === code) store.set("last", null); return goHome(m.code); }
    if (!room) net.close();
    if (!["wrong_phase", "bad_message"].includes(m.code)) notice = m.code;
    if (!game) render();
  } else if (m.t === "room") {
    room = m;
    notice = "";
    if (m.game && m.me >= 0) {
      if (game?.online) { game.M.all(m.game, m.me); game.me = [m.me]; game.stage.setWorld(game.W); } else { const M = mirror(m.game, m.me); begin({ online: true, W: M.W, M, me: [m.me] }); }
    } else { if (game) stop(); render(); }
    warn();
  }
}
function warn() { if (game) game.parts.lost.hidden = net.state !== "lost"; }
function goHome(why = "") {
  net.close();
  if (room) { store.set("seat." + room.code, null); store.set("last", null); }
  stop();
  room = null;
  code = "";
  notice = why;
  history.replaceState(null, "", location.pathname);
  render();
}
async function copy(words, what) {
  try { await navigator.clipboard.writeText(words); copied = what; } catch { window.prompt("", words); }
  render();
  setTimeout(() => { copied = ""; if (!game) render(); }, 1800);
}

// --- Starting a game on this device -----------------------------------------------------------------------------------------------------------
function local(options, here = 1) {
  const o = R.clean(options), people = [{ name: here > 1 ? T("p1") : T("you"), role: setup.role, hat: setup.hat }, ...(here > 1 ? [{ name: T("p2"), role: setup.role2 }] : [])];
  while (people.length < o.size) people.push({ bot: true });
  const W = R.newGame(o, people, { tonight });
  begin({ W, me: here > 1 ? [0, 1] : [0], again: () => local(options, here) });
}

// --- While a game is on ------------------------------------------------------------------------------------------------------------------------------
function begin(g) {
  stop();
  Object.assign(g, { paused: false, last: performance.now(), building: [null, null], picked: [0, 0], toasts: [], panel: null, sent: 0, shotAt: 0, seen: {}, slowAt: 0, miniAt: 0, done: false, ghosts: {}, tally: { falls: 0, built: 0, counted: g.online ? g.W.slain : 0 }, won: [], fresh: new Set() });
  game = g;
  lobby.stop();
  document.body.classList.add("playing");
  app.replaceChildren(screen());
  g.stage = stage(g.parts.canvas);
  g.stage.setWorld(g.W);
  g.hands = hands({ canvas: g.parts.canvas, at: (x, y) => g.stage.at(x, y), press, seats: () => g.me.length, keys: () => keys, feel: () => ({ ...feel, touch: touching, using }), tap, pads: () => ({ move: g.parts.move, aim: g.parts.aim }) });
  document.title = `${T("title")} - Sam's Games`;
  scrollTo(0, 0);
  if (!store.get("taught")) { store.set("taught", "yes"); toast("star", T("firstTitle"), touching ? T("firstTouch") : T("firstKeys", keyName(keys.one.roll), keyName(keys.one.use), keyName(keys.one.skill)), "first"); }
  g.frame = requestAnimationFrame(frame);
}
function stop() {
  if (!game) return;
  bank();
  cancelAnimationFrame(game.frame);
  game.hands.stop();
  game = null;
  using = false;
  document.body.classList.remove("playing");
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
}
function pause(on = !game.paused) { if (!game || game.online || game.W.over) return; game.paused = on; game.hands.wipe(); veil(true); }
// Something a player here does. Online it is sent, and what can be shown at once is.
function act(seat, m) {
  const { W, online } = game, p = game.me[seat], P = W.crew[p];
  if (!P) return false;
  if (!online) { const did = R.act(W, p, m); veil(); return did; }
  if (m.a === "gun") { if (P.down || (m.k !== "pistol" && !P.kit.includes(m.k))) return false; P.gun = m.k; game.M.chose(); }
  if (m.a === "roll" && !R.startRoll(W, P, m.d)) return false;
  net.send({ t: "act", ...m });
  return true;
}
const mine = (seat = 0) => game?.W.crew[game.me[seat]];

// Keys and buttons that do something once
function press(seat, action) {
  if (!game) return;
  const { W } = game, P = mine(seat);
  if (action === "escape") { if (game.building[0]) return build(0, null); if (game.panel) return panel(null); return game.online ? undefined : pause(); }
  if (action === "pause") return pause();
  if (!P || game.paused) return;
  const place = game.building[seat];
  if (action === "next" || action === "prev") { const d = action === "next" ? 1 : -1; if (place && !seat) return build(0, D.KINDS[(D.KINDS.indexOf(place) + d + D.KINDS.length) % D.KINDS.length]); const list = ["pistol", ...P.kit]; return void (act(seat, { a: "gun", k: list[(list.indexOf(P.gun) + d + list.length) % list.length] }) && Sound.play("click")); }
  if (action === "last") return void (game.lastGun && ["pistol", ...P.kit].includes(game.lastGun) && act(seat, { a: "gun", k: game.lastGun }) && Sound.play("click"));
  if (action === "choose") return build(seat, D.KINDS[(D.KINDS.indexOf(place ?? "barricade") + (place ? 1 : 0)) % D.KINDS.length]);
  if (/^g\d$/.test(action)) { const n = +action[1]; if (game.panel === "say") return say(n); if (place && !seat) return D.KINDS[n] && build(0, D.KINDS[n]); const k = ["pistol", ...P.kit][n]; return void (k && act(seat, { a: "gun", k }) && Sound.play("click")); }
  if (action === "roll") { if (act(seat, { a: "roll", d: game.hands.moveAngle(seat, P) })) Sound.play("dash"); return; }
  if (action === "skill") { if (P.skillAt > W.t) return Sound.play("no"); return void act(seat, { a: "skill" }); }
  if (action === "build") { if (seat) return place ? putDown(seat) : build(seat, "barricade"); return build(0, place ? null : setup.last ?? "barricade"); }
  if (action === "rack") return panel(game.panel === "rack" ? null : "rack");
  if (action === "say") return panel(game.panel === "say" ? null : "say");
  if (action === "ready") { if (W.phase === "break" || W.phase === "stop") act(seat, { a: "ready", on: !P.ready }); }
}
window.addEventListener("keydown", (e) => { // choosing a card
  const i = ["KeyZ", "KeyX", "KeyC"].indexOf(e.code);
  if (game && i >= 0 && !e.ctrlKey && !e.repeat && game.parts.offers.childElementCount && !e.target.closest?.("input")) { const b = game.parts.offers.querySelectorAll(".offer")[0]?.querySelectorAll(".pick")[i]; b?.click(); }
});
function build(seat, k) {
  game.building[seat] = k;
  if (k) { if (!seat) { setup.last = k; write("setup", setup); } game.panel = null; }
  game.hands.drag(false);
  around(true);
}
const canvasSpot = () => { const m = game.hands.mouse(), b = game.parts.canvas.getBoundingClientRect(); return m && { x: m.x - b.left, y: m.y - b.top }; };
function why(seat, k, x, y) { return game.online ? R.canBuild({ ...game.W, d: game.W.d, map: game.W.map }, game.me[seat], k, x, y) : R.canBuild(game.W, game.me[seat], k, x, y); }
function putAt(seat, x, y, loud = true) { // builds, or says why not
  const k = game.building[seat], no = why(seat, k, x, y);
  if (!no) { act(seat, { a: "build", k, x, y }); return true; }
  const old = loud && no === "taken" && game.W.builds.find((b) => floor(b.x) === x && floor(b.y) === y);
  if (loud && game.taking && old) { act(seat, { a: "scrap", x, y }); return true; }
  if (loud) { Sound.play("no"); hint(T("no_" + no)); }
  return false;
}
function front(seat) { const P = mine(seat); return [floor(P.x + cos(P.a) * 1.25), floor(P.y + sin(P.a) * 1.25)]; }
const putDown = (seat) => putAt(seat, ...front(seat));
function tap(px, py, first) { // a click or a short touch: builds while building. Returns whether it was used
  if (!game || game.paused || !game.building[0]) return false;
  const at = game.stage.at(px, py);
  putAt(0, floor(at.x), floor(at.y), first);
  if (first) game.hands.drag(true);
  return true;
}
function say(i) { const k = D.SAYINGS[i]; if (!k) return; const P = mine(), m = canvasSpot(), at = !touching && m && ["hold", "run"].includes(k) ? game.stage.at(m.x, m.y) : P; act(0, { a: "say", k, x: at.x, y: at.y }); panel(null); }
function panel(k) { game.panel = k; around(true); }

// What happened, as sounds, pictures and words
const near = (x, y) => { const P = mine(); return !P || hypot(P.x - x, P.y - y) < 15; };
const GUN_SOUND = { shotgun: "blast", sniper: "blast", revolver: "blast", minigun: "tick", smgs: "tick", nailgun: "thunk", turret: "tick", dragon: "blast", lastword: "blast", verdict: "blast", storms: "tick", whiteout: "tick" };
function tell(f) {
  const { W, me, stage: S } = game, [k, a, b, c, d] = f, my = me.includes(a), who = (p) => (me.includes(p) && me.length < 2 ? T("you") : called(W.crew[p]));
  if (k === "place") { S.setWorld(W); return; }
  if (k === "shot" && game.online && my && f[7] !== undefined && game.faked) { return; } // already shown
  S.happened(f, my);
  switch (k) {
    case "shot": if (near(c, d)) Sound.play(my ? GUN_SOUND[b] ?? "shot" : "far"); break;
    case "throw": if (my) Sound.play(["rocket", "launcher", "flare", "swarm", "ballista", "buzzkill"].includes(b) ? "launch" : "whoosh"); break;
    case "zap": if (near(a, b)) Sound.play("arc"); break;
    case "swing": if (my) Sound.play(D.WEAPONS[b].bat ? "swing" : "saw"); break;
    case "sonic": Sound.play("sonic"); break;
    case "hook": case "fizz": if (my) Sound.play("thunk"); break;
    case "empty": if (my) { Sound.play("no"); hint(T("empty")); } break;
    case "boom": if (near(a, b)) Sound.play("bang"); break;
    case "die": if (near(b, c)) { if (D.FOES[a]?.boss) Sound.play("groan"); else if (W.t > (game.splatAt ?? 0)) { game.splatAt = W.t + 0.09; Sound.play("splat"); } } break; // not for every one in a crowd
    case "fall": if (near(a, b)) Sound.play("fall"); if (++game.tally.falls >= D.MEDALS.edge.goal) medal("edge"); break;
    case "ouch": if (my) { Sound.play("hurt"); game.tally.hurt = true; } break;
    case "pick": if (my || ["rage", "plenty", "wings", "stopwatch", "flash", "bubble"].includes(b)) Sound.play(b === "scrap" ? "bit" : "pickup"); if (my && !["scrap", "bolt"].includes(b)) toast(b, name("drops", b), about("drops", b), "small"); break;
    case "built": if (near(c, d)) Sound.play("hammer"); if (my && ++game.tally.built >= D.MEDALS.mason.goal) medal("mason"); break;
    case "broke": if (near(c, d)) Sound.play("crack"); break;
    case "unlock": newGun(a); Sound.play("unlock"); break;
    case "final": if (my) { toast(null, name("guns", b), about("guns", b), "gun final", b); Sound.play("rows4"); medal("smith"); } break;
    case "early": toast("early", T("early"), T("earlySub", a), "good"); Sound.play("rows1"); break;
    case "spring": if (near(a, b)) Sound.play("bounce"); break;
    case "hatch": if (my) Sound.play("dash"); break;
    case "fuse": if (near(a, b)) Sound.play("warn"); break;
    case "bells": Sound.play("clang"); break;
    case "bite": if (near(a, b)) Sound.play("chomp"); break;
    case "ride": Sound.play("event"); break;
    case "lob": if (near(a, b)) Sound.play("launch"); break;
    case "wave": toast("night", clock(a), T("about_" + b) ?? "", "big"); for (const t of W.twist) toast(t, name("twists", t), about("twists", t), D.TWISTS[t].good ? "good" : "bad"); Sound.play("siren"); game.tally.hurt = false; break;
    case "clear": toast("star", T("cleared", clock(a)), T("clearedSub"), "good"); Sound.play("rows4"); waveOver(a); break;
    case "new": toast(null, name("foes", a), about("foes", a), "foe", a); break;
    case "bossComes": toast(null, name("foes", a), about("foes", a), "foe boss", a); Sound.play("groan"); break;
    case "boss": toast("boss", T("bossDown", name("foes", a)), "", "good"); Sound.play("win"); { const list = new Set(read("bosses", [])).add(a); write("bosses", [...list]); if (list.size >= D.MEDALS.hunter.goal) medal("hunter"); } break;
    case "event": toast(a, name("events", a), about("events", a), "event"); Sound.play("event"); break;
    case "horde": Sound.play("warn"); break;
    case "job": toast(a === "rush" ? "rush2" : a, name("jobs", a), about("jobs", a), "job"); Sound.play("event"); break;
    case "jobDone": toast("star", T("jobDone"), W.road ? "" : T("jobPay"), "good"); Sound.play("rows3"); break;
    case "jobOver": toast("skip", T("jobOver"), "", "bad"); break;
    case "train": toast("warn2", T("train"), T("trainSub"), "bad"); Sound.play("train"); break;
    case "skill": Sound.play("guard"); break;
    case "up": toast("help", b >= 0 ? T("savedBy", who(a), who(b)) : T("gotUp", who(a)), "", "good"); Sound.play("helped"); break;
    case "card": if (my) Sound.play("card"); break;
    case "scream": Sound.play("scream"); break;
    case "raise": case "gloom": case "birth": case "warn": if (near(a, b)) Sound.play("groan"); break;
    case "crash": if (near(a, b)) Sound.play("rubble"); break;
    case "clang": if (near(a, b)) Sound.play("clang"); break;
    case "grab": if (my) Sound.play("warn"); break;
    case "spin": Sound.play("spin"); break;
    case "opened": case "plug": Sound.play("unlock"); break;
    case "powerdown": Sound.play("off"); break;
    case "talk": if (!my) Sound.play("turn"); break;
    case "won": Sound.play("win"); break;
    case "lost": Sound.play("lose"); break;
    case "freeze": Sound.play("guard"); break;
    case "flash": Sound.play("boom"); break;
    case "say": said(a, b, c, who); break;
  }
}
function said(k, p, q, who) {
  const my = game.me.includes(p);
  if (k === "down") { toast("help", T(my && game.me.length < 2 ? "youDown" : "isDown", who(p)), my ? T(game.W.crew.length > 1 ? "downHelp" : "downAlone") : T("goHelp"), "bad", null, true); Sound.play("alarm"); } else if (k === "dead") { toast("boss", T(my && game.me.length < 2 ? "youDead" : "isDead", who(p)), T("backSoon"), "bad", null, true); Sound.play("fall"); } else if (k === "gone") toast("people", T("said_left", p), "", "small");
  else if (["joined", "left"].includes(k)) { toast("people", T("said_" + k, called(game.W.crew[p])), "", "small"); Sound.play("turn"); } else if (k === "spare") { toast("rage", T("spareUsed"), T("spareLeft", p), "bad", null, true); } else if (["stolen", "robbed", "dark", "power", "overdrive", "guest", "rises", "wind", "grabbed", "dog"].includes(k)) { if (["wind", "grabbed"].includes(k) && !my) return; if (k === "dog") medal("stray"); toast({ stolen: "scrap", robbed: "scrap", dark: "blackout", power: "surge", overdrive: "rage", guest: "survivor", rises: "boss", wind: "up", grabbed: "help", dog: "stray" }[k], T("said_" + k), T("sub_" + k), ["power", "overdrive", "guest", "wind", "dog"].includes(k) ? "good" : "bad"); }
}
function toast(mark, title, sub, kind = "", pic = null, must = false) {
  const few = feel.news === "few" && kind !== "first";
  if (kind !== "first" && (feel.news === "none" || (few && !must && !BRIEF.includes(kind)))) return;
  if (few && !["big", "gun"].includes(kind)) sub = "";
  const box = game.parts.toasts, face = kind.startsWith("foe") ? h("span", { class: "face", svg: foePicture(pic) }) : kind.startsWith("gun") ? h("span", { class: "face", svg: gunIcon(pic) }) : mark === "night" ? null : h("i", { svg: mark === "warn2" ? glyph("fast", "#ff6b6b") : icon(mark) });
  const e = h("div", { class: "toast " + kind.replace("gun", "arm") + (few ? " brief" : "") }, face, h("div", {}, kind.startsWith("foe") && h("em", {}, T(kind.includes("boss") ? "boss" : "newFoe")), kind.startsWith("gun") && h("em", {}, T(kind === "gun" ? "newGun" : "c_final")), kind === "medal" && h("em", {}, T("medal")), h("strong", {}, title), sub && h("small", {}, sub)));
  box.append(e);
  while (box.childElementCount > (innerHeight < 500 || innerWidth < 640 || few ? 2 : 4)) box.firstChild.remove();
  const stays = few ? (kind === "big" ? 2600 : 2200) : kind === "small" ? 1700 : kind === "first" ? 14000 : kind.startsWith("foe") || kind === "medal" || kind === "gun final" ? 5200 : 3600;
  setTimeout(() => e.classList.add("gone"), stays);
  setTimeout(() => e.remove(), stays + 400);
}
// A new weapon goes into an empty place. What people hold stays in their hands, so this says how to get at it.
function newGun(k) {
  const P = mine(), at = P ? (P.kit.includes(k) ? P.kit.indexOf(k) : P.kit.length < P.slots ? P.kit.length : -1) : -1, key = at >= 0 && keys.one["g" + (at + 1)];
  toast(null, name("guns", k), [feel.news === "all" && about("guns", k), at >= 0 && (touching ? T("tapIt") : key && T("holdIt", keyName(key)))].filter(Boolean).join(" "), "gun", k);
  if (at >= 0) game.fresh.add(k);
}
// --- Medals, kept on this device -------------------------------------------------------------------------------------------------------------------------
const medals = () => read("medals", {});
function medal(k) {
  const have = medals();
  if (have[k]) return;
  write("medals", { ...have, [k]: new Date().toISOString().slice(0, 10) });
  if (!game) return;
  game.won.push(k);
  toast("m_" + k, name("medals", k), D.MEDALS[k].hat ? T("newHat", name("hats", D.MEDALS[k].hat)) : about("medals", k), "medal");
  Sound.play("win", 300);
}
function waveOver(hour) {
  const { W, tally } = game, P = mine();
  medal("first");
  if (hour >= 3 && !tally.hurt && P && !P.dead && !P.down) medal("clean");
  if (W.mode === "endless" && hour >= D.MEDALS.endless.goal) medal("endless");
}
function bank() { // adds what was beaten in this game to the total
  const { W, tally } = game, total = read("slain", 0) + max(0, W.slain - tally.counted);
  tally.counted = W.slain;
  write("slain", total);
  if (total >= D.MEDALS.legion.goal) medal("legion");
}
function gameOver() {
  const { W } = game, won = W.over === "won";
  bank();
  if (won && W.mode === "night") { medal("dawn"); if (["hard", "nightmare"].includes(W.opt.level)) medal("hard"); if (W.opt.level === "nightmare") medal("nightmare"); if (W.crew.length === 1) medal("alone"); }
  if (won && W.mode === "road") { medal("road"); if (W.opt.deep >= 3) medal("deep"); }
  if (won && W.mode === "weekly") medal("week");
  if (W.mode === "daily") { const days = new Set(read("days", [])).add(tonight.daily.id); write("days", [...days]); if (days.size >= D.MEDALS.days.goal) medal("days"); }
}
const progress = (k) => ({ legion: read("slain", 0), hunter: read("bosses", []).length, days: read("days", []).length })[k]; // the ones that take more than one game
let hinted = 0;
// How many messages pop up: all of them with what they mean, only the big ones, or none.
function nextNews(to = NEWS[(NEWS.indexOf(feel.news) + 1) % NEWS.length]) {
  feel.news = to; write("feel", feel);
  const b = document.getElementById("news"), words = T("news_" + to);
  if (b) { b.innerHTML = glyph({ all: "news", few: "newsfew", none: "newsnone" }[to]); b.title = words; b.setAttribute("aria-label", words); }
  if (to !== "all") game?.parts.toasts.replaceChildren();
  hint(words);
}
const newsPicker = (then) => h("div", { class: "newspick" }, h("strong", { id: "newslabel" }, T("news")), h("div", { class: "row", role: "radiogroup", "aria-labelledby": "newslabel" }, NEWS.map((k) => h("button", { type: "button", role: "radio", class: feel.news === k ? "main" : "", "aria-checked": String(feel.news === k), "data-news": k, onclick: () => { nextNews(k); then(); } }, T("news_" + k).split(/[:：] ?/)[1]))));
function hint(words) { const e = game?.parts.hint; if (!e) return; text(e, words); e.hidden = false; hinted = performance.now() + 1500; }

// --- Each frame ----------------------------------------------------------------------------------------------------------------------------------------------
function frame() {
  if (!game) return;
  game.frame = requestAnimationFrame(frame);
  const now = performance.now(), ms = min(200, now - game.last);
  game.last = now;
  go(ms, now);
}
function go(ms, now) {
  const g = game, { W } = g;
  if (!g.paused) {
    if (g.online) online(ms / 1000, now); else {
      if (W.phase === "choose" || W.phase === "stop") W.until = W.t + 99; // nobody else is waiting
      const most = g.stage.rough > 1 ? 1 / 20 : 1 / 30; // longer steps when the device can't keep up
      for (let left = ms / 1000; left > 0; left -= most) {
        const dt = min(left, most);
        g.me.forEach((p, seat) => { if (W.crew[p]) g.hands.read(seat, W, W.crew[p], seat === 0 && !!g.building[0] && !touching); });
        W.crew.forEach((P, p) => { if (P.bot) drive(W, p, dt); });
        R.step(W, dt);
      }
    }
    if (!game) return;
    const list = W.fx;
    W.fx = [];
    for (const f of list) { tell(f); if (game !== g) return; }
  }
  const m = canvasSpot(), P = mine(), b = g.building[0];
  let ghost = null;
  if (b && P && !P.dead && m && !touching) { const at = g.stage.at(m.x, m.y), x = floor(at.x), y = floor(at.y); ghost = { k: b, x, y, ok: !why(0, b, x, y) }; } else if (g.building[1] && mine(1)) { const [x, y] = front(1); ghost = { k: g.building[1], x, y, ok: !why(1, g.building[1], x, y) }; }
  g.stage.draw({ me: g.me, cursor: m && !touching && !g.paused && g.me.length === 1 ? g.stage.at(m.x, m.y) : null, ghost, calm: still.matches || !feel.effects, say: (k) => name("sayings", k), called }, g.paused ? 0 : ms);
  if (now - g.slowAt > 90) { g.slowAt = now; around(); }
  if (now - g.miniAt > 260) { g.miniAt = now; if (g.parts.mini.offsetParent) g.stage.mini(g.parts.mini); }
}
function online(dt, now) { // moves the player here at once, and tells the server
  const g = game, { W, M } = g, P = W.crew[M.you];
  M.tick();
  if (!P) return;
  const I = g.hands.read(0, W, P, !!g.building[0] && !touching);
  for (const f of W.fx) if (f[0] === "push" && f[1] === M.you) { P.px = f[2]; P.py = f[3]; }
  const busy = ["choose", "stop"].includes(W.phase) || W.over;
  if (!P.dead && !busy) { for (let left = min(dt, 0.1); left > 0; left -= 0.03) R.walk(W, P, min(left, 0.03)); }
  P.firing = I.fire && !busy && !(P.roll > 0) && !P.dead;
  fake(P, M.you);
  if (now - g.sent > 52) { g.sent = now; net.send({ t: "me", x: +P.x.toFixed(3), y: +P.y.toFixed(3), a: +I.a.toFixed(3), d: +I.d.toFixed(2), f: P.firing ? 1 : 0, u: I.use ? 1 : 0, j: P.jump ?? 0 }); }
}
// Its own bullets are shown at once. The server decides what they hit.
function fake(P, p) {
  const g = game, { W } = g, gun = P.down ? "pistol" : P.gun, w = D.WEAPONS[gun];
  g.faked = w.kind === "gun";
  if (!P.firing || !g.faked || (w.ammo && !(P.ammo[gun] >= 1))) { g.spun = 0; return; }
  if (w.spin && (g.spun = (g.spun ?? 0) + 1) < 36) return;
  if (W.t < g.shotAt) return;
  g.shotAt = max(W.t - 0.05, g.shotAt) + 1 / R.rateOf(W, P, gun);
  for (let i = 0; i < (w.pellets ?? 1); i++) {
    const a = P.a + (Math.random() + Math.random() - 1) * w.spread, c = cos(a), s = sin(a);
    let end = R.codeAt(W, P.x, P.y) === 1 ? 0 : min(w.range, wall(W, P, a, w.range));
    if ((w.pierce ?? 1) < 9) for (const z of W.foes) { if (z.under || z.still) continue; const dx = z.x - P.x, dy = z.y - P.y, t = dx * c + dy * s; if (t > 0 && t < end && Math.abs(dx * s - dy * c) < z.r + 0.1) end = t; }
    const f = ["shot", p, gun, P.x, P.y, P.x + c * end, P.y + s * end];
    g.stage.happened(f, i === 0);
  }
  Sound.play(GUN_SOUND[gun] ?? "shot");
}
const wall = (W, P, a, range) => R.cast(W, P.x, P.y, a, range);
document.addEventListener("visibilitychange", () => { if (!game) return; game.last = performance.now(); game.hands.wipe(); if (document.hidden && !game.online) pause(true); });

// --- Around the picture: clocks, health, weapons -----------------------------------------------------------------------------------------------------------------
const bar = (cls) => h("div", { class: "bar2 " + cls }, h("i"));
function screen() {
  const g = game, button = (id, words, go, mark) => h("button", { type: "button", id, "aria-label": words, title: words, onclick: (e) => { e.currentTarget.blur(); go(); }, svg: glyph(mark) });
  const pad = (id, words, mark, go, hold) => { const b = h("button", { type: "button", class: "pad", id, "aria-label": words }, h("span", { svg: glyph(mark) }), h("b")); b.addEventListener("pointerdown", (e) => { e.preventDefault(); e.stopPropagation(); b.classList.add("held"); hold ? hold(true) : go(); }); for (const t of ["pointerup", "pointercancel", "lostpointercapture"]) b.addEventListener(t, () => { b.classList.remove("held"); hold?.(false); }); b.addEventListener("touchstart", (e) => e.preventDefault(), { passive: false }); /* or the click after it lands on whatever just opened there */ b.addEventListener("contextmenu", (e) => e.preventDefault()); return b; };
  const stick = (cls) => h("div", { class: "stick " + cls, hidden: true, "aria-hidden": "true" }, h("i"));
  const p = (g.parts = { canvas: h("canvas", { class: "view", "aria-label": T("title") }), toasts: h("div", { class: "toasts", role: "status" }), hint: h("p", { class: "hint", hidden: true }), lost: h("p", { class: "notice lostbar", role: "status", hidden: true }, T("reconnecting")), clock: h("strong", { class: "hour" }), phase: h("span", { class: "phase" }), left: bar("wave"), score: h("span", { class: "score" }), chips: h("div", { class: "chips" }), crew: h("div", { class: "crew" }), streak: h("div", { class: "streak" }, h("span", {}), bar("heat"), h("b")), boss: h("div", { class: "bosses" }), guns: h("div", { class: "guns" }), me: h("div", { class: "self" }), purse: h("div", { class: "purse" }), mini: h("canvas", { class: "mini", width: 176, height: 120, "aria-hidden": "true" }), offers: h("div", { class: "offers" }), tray: h("div", { class: "tray", hidden: true }), side: h("div", { class: "side", hidden: true }), ready: h("div", { class: "readybar", hidden: true }), veil: h("div", { class: "veil", hidden: true }), move: stick("move"), aim: stick("aim") });
  p.pads = h("div", { class: "pads" }, pad("padroll", T("k_roll"), "spin", () => press(0, "roll")), pad("padskill", T("k_skill"), "star", () => press(0, "skill")), pad("paduse", T("k_use"), "hand", null, (on) => { using = on; }), pad("padnext", T("k_next"), "rounds", () => press(0, "next")), pad("padbuild", T("k_build"), "hammer", () => press(0, "build")), pad("padsay", T("k_say"), "radio", () => press(0, "say")));
  p.top = h("div", { class: "top" }, g.online ? button("leave", T("leave"), () => { if (confirm(T("leaveSure"))) net.send({ t: "leave" }); }, "off") : button("pause", T("k_pause"), () => pause(), "stop"),
    h("div", { class: "when" }, h("div", { class: "row2" }, p.clock, p.phase), p.left), p.score, button("news", T("news_" + feel.news), () => nextNews(), { all: "news", few: "newsfew", none: "newsnone" }[feel.news]), document.fullscreenEnabled && button("full", T("full"), () => { if (document.fullscreenElement) return document.exitFullscreen(); document.documentElement.requestFullscreen().then(() => screen_lock(), () => {}); }, "arrows"));
  p.root = h("div", { class: "play" + (touching ? " touch" : "") + (g.me.length > 1 ? " double" : "") }, p.canvas, p.lost, p.top, h("div", { class: "left" }, p.crew, p.streak), h("div", { class: "middle" }, p.boss, p.chips, p.toasts), h("div", { class: "corner" }, p.mini, p.ready), p.hint, h("div", { class: "bottom" }, p.me, p.guns, p.purse), p.offers, p.side, p.tray, p.move, p.aim, p.pads, p.veil);
  return p.root;
}
const screen_lock = () => { try { window.screen.orientation?.lock?.("landscape")?.catch?.(() => {}); } catch {} };
// Draws a part again only when what it shows has changed, so that buttons stay put under a finger.
function part(key, e, now, make) { const t = JSON.stringify(now); if (game.seen[key] === t) return; game.seen[key] = t; const list = make(); e.replaceChildren(...[list].flat(3).filter(Boolean)); e.hidden = !e.childElementCount; }
const used = () => (game.online ? game.W.used2 : R.powerUsed(game.W)), made = () => (game.online ? game.W.made2 : R.powerMade(game.W));

function around(force = false) {
  if (!game) return;
  const g = game, { W, parts: p } = g, P = mine(), t = W.t;
  if (force) g.seen = { ...g.seen, tray: "", side: "", guns: "" };
  if (!P) return;
  const wave = W.phase === "wave", resting = W.phase === "break";
  if (P.gun !== g.gunNow) { g.lastGun = g.gunNow; g.gunNow = P.gun; }
  g.fresh.delete(P.gun);
  if (W.slain >= D.MEDALS.thousand.goal) medal("thousand");
  if (P.saves >= D.MEDALS.angel.goal) medal("angel");
  if (P.kit.filter((k) => D.WEAPONS[k].tier === 9).length >= D.MEDALS.arsenal.goal) medal("arsenal");
  text(p.clock, W.road ? T("act", W.road.act + 1) : clock(max(1, resting ? W.hour + 1 : W.hour)));
  text(p.phase, wave ? (W.road && W.road.stop.goal !== "waves" ? name("goals", W.road.stop.goal) : T("left", W.left)) : resting ? T("buildTime", secs(W.until - t)) : "");
  p.left.firstChild.style.width = `${wave ? (1 - W.left / max(1, W.total)) * 100 : 0}%`;
  text(p.score, W.score.toLocaleString("en-US"));
  p.root.classList.toggle("resting", resting);
  p.root.classList.toggle("building", !!g.building[0]);
  p.root.classList.toggle("late", resting && W.until - t < 5);
  // The crew
  part("crew", p.crew, W.crew.map((C, i) => [C.name, C.role, C.bot, C.away, C.ready && !wave, C.down > 0, C.dead, round((C.hp / C.max) * 20), g.me.includes(i), C.gun, C.offers.length]), () => W.crew.map((C, i) => h("div", { class: `mate${g.me.includes(i) ? " me" : ""}${C.dead ? " dead" : C.down ? " down" : ""}`, style: `--c: ${ROLE_COLOUR[C.role]}` }, h("i", { svg: icon(C.role) }), h("div", {}, h("span", {}, C.bot || C.away ? h("small", { class: "robot", title: T("computer"), svg: glyph("gear") }) : null, called(C, innerWidth < 640 || innerHeight < 500), C.ready && !wave && h("b", {}, " ✓")), h("div", { class: "bar2 hp" }, h("i", { style: `width: ${C.dead ? 0 : max(0, (C.hp / C.max) * 100)}%` }))))));
  // The streak
  const all = W.mode === "road" || W.arsenal.length > D.PLAIN.length - 1;
  p.streak.lastChild.textContent = all ? T("overdrive") : T("nextGun");
  text(p.streak.firstChild, `×${floor(W.streak)}`);
  p.streak.querySelector(".bar2 i").style.width = `${min(100, (W.streak / W.need) * 100)}%`;
  p.streak.classList.toggle("hot", W.streak > W.need * 0.7);
  // What is going on
  const chips = [];
  if (W.event) chips.push([W.event.k, name("events", W.event.k), secs(W.event.to - t), "event"]);
  if (W.job && !W.job.done) { const j = W.job, n = j.k === "hold" ? `${floor((j.n / j.of) * 100)}%` : j.k === "rush" ? secs(j.of - j.n) : `${floor(j.n)}/${j.of}`; chips.push([j.k === "rush" ? "rush2" : j.k, name("jobs", j.k), j.main ? n : `${n} · ${secs(j.to - t)}`, "job"]); }
  for (const k of [...W.rules, ...W.twist]) chips.push([k, name("twists", k), "", D.TWISTS[k].good ? "good" : "bad"]);
  if (W.road) chips.push(["rage", T("spares", W.road.spare), "", ""]);
  part("chips", p.chips, [chips.map((c) => [c[0], c[3], c[2]]), lang], () => chips.map(([k, words, n, cls]) => h("span", { class: "chip " + cls, title: about("twists", k) || about("events", k) || about("jobs", k) }, h("i", { svg: icon(k) }), h("span", {}, words), n && h("b", {}, n))));
  const bosses = W.foes.filter((z) => D.FOES[z.k].boss), kinds = [...new Set(bosses.map((z) => z.k))];
  part("boss", p.boss, kinds.map((k) => [k, round(bosses.filter((z) => z.k === k).reduce((n, z) => n + z.hp / z.max, 0) * 50)]), () => kinds.map((k) => { const list = bosses.filter((z) => z.k === k); return h("div", { class: "boss" }, h("span", {}, name("foes", k)), h("div", { class: "bar2" }, h("i", { style: `width: ${(list.reduce((n, z) => n + z.hp / z.max, 0) / max(list.length, D.FOES[k].count ?? 1)) * 100}%` }))); }));
  // The players here
  part("me", p.me, [g.me.map((i) => { const C = W.crew[i]; return [round(C.hp), C.max, round(C.bubble ?? 0), secs(C.skillAt - t), C.rollAt > t, C.role, i !== g.me[0] && [C.gun, C.ammo[C.gun]], Object.entries(C.good).filter(([, to]) => to > t).map(([k, to]) => [k, secs(to - t)])]; }), lang, touching], () => g.me.map((i, seat) => { const C = W.crew[i], wait = C.skillAt - t; return h("div", { class: "vital", style: `--c: ${ROLE_COLOUR[C.role]}` }, h("div", { class: "health" }, h("div", { class: "bar2 hp big" }, h("i", { style: `width: ${max(0, (C.hp / C.max) * 100)}%` }), C.bubble > 0 && h("u", { style: `width: ${min(100, (C.bubble / C.max) * 100)}%` }), h("b", {}, `${round(C.hp)}`))), h("div", { class: "skill" + (wait <= 0 ? " on" : "") }, h("i", { svg: icon(C.role) }), h("span", {}, name("skills", C.role)), h("kbd", {}, wait > 0 ? secs(wait) : keyName(keys[seat ? "two" : "one"].skill))), seat > 0 && h("div", { class: "holds" }, h("span", { svg: gunIcon(C.gun) }), D.WEAPONS[C.gun].ammo ? C.ammo[C.gun] ?? 0 : "∞"), h("div", { class: "goods" }, Object.entries(C.good).filter(([k, to]) => to > t && D.DROPS[k] !== undefined).map(([k, to]) => h("span", { title: name("drops", k) }, h("i", { svg: icon(k) }), secs(to - t))))); }));
  const guns = ["pistol", ...P.kit];
  part("guns", p.guns, [guns, P.gun, guns.map((k) => P.ammo[k]), P.mods, [...g.fresh], lang], () => guns.map((k, i) => { const w = D.WEAPONS[k], n = P.ammo[k] ?? 0; return h("button", { type: "button", class: `gun${k === P.gun ? " on" : ""}${g.fresh.has(k) ? " fresh" : ""}${w.tier === 9 ? " final" : ""}${w.ammo && n < 1 ? " out" : w.ammo && n < w.ammo * 0.2 ? " few" : ""}`, "data-gun": k, title: name("guns", k), onclick: (e) => { e.currentTarget.blur(); act(0, { a: "gun", k }); around(); } }, h("kbd", {}, keyName(keys.one["g" + i] ?? "")), h("span", { svg: gunIcon(k) }), h("small", {}, w.ammo ? n : "∞"), P.mods[k]?.length && h("em", {}, P.mods[k].map((m) => h("i", { svg: icon(m) })))); }));
  part("purse", p.purse, [g.me.map((i) => floor(W.crew[i].scrap)), used(), made(), !!g.building[0], W.arsenal.length > P.kit.length + 1, touching, lang], () => [h("span", { class: "scrap", title: T("scrap") }, h("i", { svg: icon("scrap") }), g.me.map((i) => floor(W.crew[i].scrap)).join(" · ")), h("span", { class: "power", title: T("power") }, h("i", { svg: icon("surge") }), `${used()}/${made()}`), h("button", { type: "button", id: "buildbutton", "aria-pressed": String(!!g.building[0]), onclick: (e) => { e.currentTarget.blur(); press(0, "build"); } }, h("i", { svg: glyph("hammer") }), h("span", {}, T("build")), h("kbd", {}, keyName(keys.one.build))), W.mode !== "road" && W.arsenal.length > P.kit.length + 1 && h("button", { type: "button", id: "rackbutton", onclick: (e) => { e.currentTarget.blur(); press(0, "rack"); } }, h("i", { svg: glyph("box") }), h("span", {}, T("rack")), h("kbd", {}, keyName(keys.one.rack)))]);
  // Building, the rack and saying something
  const k = g.building[0];
  part("tray", p.tray, k ? [k, D.KINDS.map((b) => P.scrap >= R.costOf(P, b)), made() - used(), g.taking, lang] : null, () => k && [h("div", { class: "trayinfo" }, h("strong", {}, name("builds", k)), h("span", {}, about("builds", k)), h("button", { type: "button", id: "take", "aria-pressed": String(!!g.taking), onclick: () => { g.taking = !g.taking; around(); } }, T("takeDown")), h("button", { type: "button", id: "donebuilding", onclick: () => build(0, null) }, T("done"))), h("div", { class: "items" }, D.KINDS.map((b) => h("button", { type: "button", "data-build": b, class: `${b === k ? "on" : ""}${P.scrap < R.costOf(P, b) || (D.BUILDS[b].power ?? 0) > made() - used() ? " poor" : ""}`, title: name("builds", b), "aria-label": name("builds", b), onclick: (e) => { e.currentTarget.blur(); build(0, b); } }, h("span", { svg: buildPicture(b) }), h("small", {}, R.costOf(P, b), D.BUILDS[b].power && h("b", {}, ` ⚡${D.BUILDS[b].power}`)))))]);
  part("side", p.side, g.panel ? [g.panel, P.kit, W.arsenal, lang] : null, () => (g.panel === "rack" ? rack(P, W) : g.panel === "say" ? [h("h3", {}, T("k_say")), h("div", { class: "sayings" }, D.SAYINGS.map((s, i) => h("button", { type: "button", "data-say": s, onclick: () => say(i) }, h("i", { svg: icon(s) }), h("span", {}, name("sayings", s)), i < 6 && h("kbd", {}, keyName(keys.one["g" + i])))))] : g.panel === "cards" ? null : null));
  offers();
  part("ready", p.ready, resting && !g.paused ? [secs(W.until - t), g.me.map((i) => W.crew[i].ready), W.next, lang, W.crew.filter((C) => !C.bot).map((C) => C.ready)] : null, () => resting && ready(W));
  // A word about what is close by
  if (performance.now() > hinted) { const words = tip(W, P); text(p.hint, words); p.hint.hidden = !words || feel.news === "none"; document.getElementById("paduse")?.classList.toggle("wanted", !!words && P.scrap >= 0 && words.includes(useKey())); }
  for (const [id, until, whole] of [["padroll", P.rollAt, 2.6], ["padskill", P.skillAt, 30]]) { const b = document.getElementById(id); b?.style.setProperty("--wait", String(max(0, min(1, (until - t) / whole)))); }
  veil();
  if (W.over && !g.done) { g.done = true; record(); gameOver(); veil(true); }
  if (!W.over) g.done = false;
}
const useKey = () => (touching ? T("useButton") : keyName(keys.one.use));
function tip(W, P) {
  if (P.dead) return T("watching");
  if (P.down) return T(W.crew.some((C) => C !== P && R.standing(C)) ? "waitHelp" : "fightUp");
  if (P.held) return T("heldTip");
  const [cx, cy] = W.map.core, core = { x: cx, y: cy }, mates = W.crew.find((C) => C.down && C !== P && R.far(C, P) < 1.6);
  if (mates) return T("helping", called(mates));
  if (P.carry) return T("carryTip");
  if (R.far(P, core) < 2.5 && W.gen.hp < W.gen.max * 0.9 && !R.rule(W, "nopower")) return T(W.gen.hp <= 0 ? "startGen" : "mendGen", useKey());
  if (W.builds.some((b) => b.hp < b.max * 0.95 && !D.BUILDS[b.k].floor && R.far(b, P) < 1.9) && !W.foes.some((z) => R.far(z, P) < 3)) return T("mendTip", useKey());
  if (W.d.spots.some((s) => s.k === "vend" && R.far(s, P) < 1.7 && W.used[s.i] !== W.hour)) return T("vendTip", useKey());
  if (W.phase === "wave" && P.scrap >= 10 && W.d.spots.some((s) => s.k === "ride" && R.far(s, P) < 2.9 && W.used[s.i] !== W.hour)) return T("rideTip", useKey());
  const hatches = W.builds.filter((b) => b.k === "hatch");
  if (hatches.some((b) => R.far(b, P) < 0.75)) return hatches.length > 1 ? T("hatchTip", useKey()) : T("hatchOne");
  if (P.lost) return T("leashTip");
  return "";
}
function ready(W) {
  const n = W.next, P = mine(), people = W.crew.filter((C) => !C.bot), bits = [];
  if (n?.boss) bits.push(h("span", { class: "chip bad" }, h("i", { svg: icon("boss") }), name("foes", n.boss)));
  for (const k of n?.twist ?? []) bits.push(h("span", { class: "chip " + (D.TWISTS[k].good ? "good" : "bad"), title: about("twists", k) }, h("i", { svg: icon(k) }), name("twists", k)));
  return [h("div", { class: "next" }, h("small", {}, T("comes")), h("span", { class: "chip" }, h("i", { svg: icon("horde") }), T("theme_" + (n?.theme ?? "horde"))), bits), h("button", { type: "button", id: "ready", class: P.ready ? "" : "main", onclick: (e) => { e.currentTarget.blur(); game.me.forEach((_, seat) => act(seat, { a: "ready", on: !P.ready })); around(); } }, P.ready ? T("waiting", people.filter((C) => C.ready).length, people.length) : T("ready"), " ", h("kbd", {}, keyName(keys.one.ready)), h("b", {}, secs(W.until - W.t)), !P.ready && R.earlyBonus(W) > 0 && h("span", { class: "early", title: T("early") }, "+" + R.earlyBonus(W), h("i", { svg: icon("scrap") })))];
}
function rack(P, W) {
  const list = [...new Set([...W.arsenal, ...P.kit])].filter((k) => k !== "pistol");
  return [h("div", { class: "row spread" }, h("h3", {}, T("rackTitle", P.kit.length, P.slots)), h("button", { type: "button", id: "closeside", onclick: () => panel(null) }, T("done"))), h("div", { class: "racked" }, list.map((k) => { const on = P.kit.includes(k); return h("button", { type: "button", "data-rack": k, "aria-pressed": String(on), disabled: !on && P.kit.length >= P.slots, onclick: () => { act(0, { a: "carry", kit: on ? P.kit.filter((x) => x !== k) : [...P.kit, k] }); around(true); } }, h("span", { svg: gunIcon(k) }), h("strong", {}, name("guns", k)), h("small", {}, about("guns", k))); }))];
}
// Cards to choose from. They wait for a quiet moment, unless someone asks for them.
const leads = (k, gun) => { const f = D.finalOf(gun); return f && D.WEAPONS[f].needs === k ? ` ${T("leads", name("guns", f))}` : ""; };
const cardWords = ([what, k, gun]) => (what === "final" ? [name("guns", k), `${about("guns", k)} ${T("becomes", lang === "en" ? name("guns", gun).toLowerCase() : name("guns", gun))}`, T("c_final")] : what === "perk" ? [name("perks", k), about("perks", k), T("c_perk")] : what === "mod" ? [`${name("mods", k)}: ${name("guns", gun)}`, about("mods", k) + leads(k, gun), T("c_mod")] : what === "relic" ? [name("relics", k), about("relics", k), T("c_relic")] : what === "gun" ? [name("guns", k), about("guns", k), T("c_gun")] : [name("plain", what), about("plain", what), ""]);
const cardFace = ([what, k]) => (what === "gun" || what === "final" ? h("span", { class: "gunface", svg: gunIcon(k) }) : h("i", { svg: icon(what === "heal" || what === "skip" ? what : k) }));
function card(c, go, { key, price, sold, poor } = {}) { const [title, sub, kind] = cardWords(c); return h("button", { type: "button", class: `pick c-${c[0]}${sold ? " sold" : ""}`, "data-card": c.join(":"), disabled: sold || poor, onclick: go }, cardFace(c), h("div", {}, h("em", {}, kind), h("strong", {}, title), h("small", {}, sub)), price !== undefined ? h("b", { class: "price" }, sold ? "✓" : price) : key && !touching ? h("kbd", {}, key) : null); }
function offers() {
  const g = game, { W, parts: p } = g, calm = W.phase !== "wave" || g.panel === "cards", list = g.me.map((i, seat) => [seat, W.crew[i]]).filter(([, C]) => C?.offers.length);
  const shown = calm && !g.paused && !g.building[0] && W.phase !== "choose" && W.phase !== "stop" && !(W.over && W.over !== "won") && !W.over;
  part("offers", p.offers, list.length && !W.over ? [shown, W.phase === "choose" || W.phase === "stop", list.map(([s, C]) => [s, C.offers.length, C.offers[0], C.scrap >= 15]), lang, touching] : null, () => {
    if (!list.length || W.over || g.paused || W.phase === "choose" || W.phase === "stop") return null;
    if (!shown) return g.building[0] ? null : h("button", { type: "button", class: "waitingcards", onclick: (e) => { e.currentTarget.blur(); g.panel = "cards"; around(); } }, h("i", { svg: icon("star") }), T("cardsWait", list.reduce((n, [, C]) => n + C.offers.length, 0)));
    return list.map(([seat, C]) => offer(seat, C));
  });
}
const offer = (seat, C) => h("div", { class: "offer", "data-seat": seat }, h("div", { class: "row spread" }, h("strong", {}, game.me.length > 1 ? `${C.name}: ${T("choose")}` : T("choose"), C.offers.length > 1 && ` (${C.offers.length})`), C.offers[0].every((c) => !["heal", "skip"].includes(c[0])) && h("button", { type: "button", class: "reroll", disabled: C.scrap < 15, onclick: () => { act(seat, { a: "again" }); around(); } }, T("reroll"), h("i", { svg: icon("scrap") }), "15")),
  C.offers[0].map((c, i) => card(c, () => { act(seat, { a: "pick", i }); if (C.offers.length < 2) game.panel = null; game.seen.offers = ""; around(); }, { key: seat ? null : ["Z", "X", "C"][i] })));

// --- What covers the picture: paused, the road, a stop on it, and the end ---------------------------------------------------------------------------------------------
function veil(force = false) {
  if (!game) return;
  const g = game, { W } = g, cover = g.parts.veil, P = mine();
  const state = g.paused ? ["paused"] : W.over ? ["over", W.over, W.score, room?.host === room?.you] : W.phase === "choose" ? ["choose", W.road.act, W.road.row, W.road.at, W.road.votes, W.crew.map((C) => C.name), g.me.map((i) => W.crew[i]?.offers[0]), W.crew.length] : W.phase === "stop" ? ["stop", W.road.stop.k, g.me.map((i) => [W.crew[i]?.offers[0], W.crew[i]?.shop, floor(W.crew[i]?.scrap ?? 0), W.crew[i]?.ready])] : null;
  const key = state && JSON.stringify([state, lang]);
  if (!force && g.seen.veil === key) { if (state && (state[0] === "choose" || state[0] === "stop") && g.online) text(cover.querySelector(".until"), secs(W.until - W.t)); return; }
  g.seen.veil = key;
  const b = (id, words, go, main) => h("button", { type: "button", id, class: main ? "main" : "", onclick: go }, words), home = () => { stop(); render(); }, y = cover.querySelector(".panel")?.scrollTop ?? 0;
  cover.hidden = !state;
  cover.classList.toggle("dim", !!state);
  if (!state) return cover.replaceChildren();
  if (state[0] === "paused") cover.replaceChildren(h("div", { class: "panel" }, h("h2", {}, T("paused")), h("div", { class: "row centre" }, b("goon", T("goOn"), () => pause(false), true), b("restart", T("restart"), () => g.again()), b("menu", T("menu"), home)), newsPicker(() => veil(true)), h("h3", {}, T("howKeys")), keyList()));
  else if (state[0] === "over") cover.replaceChildren(results(b, home));
  else if (state[0] === "choose") cover.replaceChildren(h("div", { class: "panel road" }, roadMap(W), g.me.map((i, seat) => W.crew[i]?.offers.length > 0 && offer(seat, W.crew[i]))));
  else cover.replaceChildren(stopPanel(W, P));
  const box = cover.querySelector(".panel");
  if (box) box.scrollTop = y;
  if (state[0] !== "choose" && state[0] !== "stop") cover.querySelector("button.main")?.focus({ preventScroll: true });
}
function keyList() { const g = game, sets = g.me.length > 1 ? [["one", ACTIONS], ["two", SECOND]] : [["one", ACTIONS]]; return sets.map(([who, list]) => h("div", { class: "keylist" }, sets.length > 1 && h("strong", {}, T(who === "one" ? "p1" : "p2")), list.filter((a) => !/^g\d/.test(a)).map((a) => h("span", {}, h("kbd", {}, keyName(keys[who][a])), " ", T("k_" + a))))); }
function roadMap(W) {
  const Q = W.road, rows = Q.rows[Q.act], can = R.roadChoices(W), next = Q.row + 1, at = (r, i) => ({ x: ((i + 0.5) / rows[r].length) * 100, y: ((rows.length - 1 - r + 0.5) / rows.length) * 100 });
  const lines = rows.flatMap((row, r) => (rows[r + 1] ? row.flatMap((e, i) => e.to.map((j) => { const a = at(r, i), b = at(r + 1, j), on = r === Q.row && i === Q.at; return `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" class="${on ? "on" : ""}"/>`; })) : []));
  const voters = (i) => W.crew.filter((_, p) => Q.votes[p] === i).map((C) => called(C));
  return [h("div", { class: "row spread" }, h("h2", {}, T("roadTitle", Q.act + 1)), game.online && h("span", { class: "until" }, secs(W.until - W.t))), h("p", { class: "muted" }, T(game.online ? "roadVote" : "roadPick")),
    h("div", { class: "map" }, h("div", { class: "lines", svg: `<svg viewBox="0 0 100 100" preserveAspectRatio="none">${lines.join("")}</svg>` }), rows.map((row, r) => row.map((e, i) => { const s = at(r, i), open = r === next && can.includes(i), been = Q.path.some(([a, b, c]) => a === Q.act && b === r && c === i); return h("button", { type: "button", class: `stop ${e.k}${open ? " open" : ""}${been ? " been" : ""}`, style: `left: ${s.x}%; top: ${s.y}%`, disabled: !open, "data-stop": open ? i : undefined, "aria-label": name("stops", e.k), title: name("stops", e.k), onclick: () => { game.me.forEach((_, seat) => act(seat, { a: "vote", i })); veil(); } }, h("i", { svg: icon(e.k === "elite" ? "elite2" : e.k) }), voters(i).length > 0 && open && h("b", {}, voters(i).length)); }))),
    h("ul", { class: "ways" }, can.map((i) => { const e = rows[next]?.[i]; return e && h("li", {}, h("button", { type: "button", "data-way": i, onclick: () => { game.me.forEach((_, seat) => act(seat, { a: "vote", i })); veil(); } }, h("i", { svg: icon(e.k === "elite" ? "elite2" : e.k) }), h("div", {}, h("strong", {}, name("stops", e.k), ["fight", "elite", "boss"].includes(e.k) && ` · ${name("places", e.place)}`), h("small", {}, ["fight", "elite"].includes(e.k) ? `${name("goals", e.goal)}: ${about("goals", e.goal)}` : e.k === "boss" ? name("foes", e.boss) : about("stops", e.k)), e.curse && h("small", { class: "bad" }, `${name("twists", e.curse)}: ${about("twists", e.curse)}`)), h("span", { class: "votes" }, voters(i).join(", ")))); }))];
}
function stopPanel(W, P) {
  const k = W.road.stop.k;
  return h("div", { class: "panel road" }, h("div", { class: "row spread" }, h("h2", {}, h("i", { svg: icon(k) }), " ", name("stops", k)), h("span", { class: "row" }, h("span", { class: "scrap" }, h("i", { svg: icon("scrap") }), floor(P?.scrap ?? 0)), game.online && h("span", { class: "until" }, secs(W.until - W.t)))), h("p", { class: "muted" }, about("stops", k)),
    game.me.map((i, seat) => { const C = W.crew[i]; if (!C) return null; return [C.shop && h("div", { class: "offer", "data-seat": seat }, h("strong", {}, game.me.length > 1 ? `${C.name} · ${floor(C.scrap)}` : T("shop")), C.shop.map(([c, cost, sold], n) => card(c, () => { act(seat, { a: "buy", i: n }); veil(); }, { price: cost, sold, poor: C.scrap < cost }))), C.offers.length > 0 && offer(seat, C)]; }),
    h("div", { class: "row centre" }, h("button", { type: "button", class: "main", id: "leavestop", onclick: () => { game.me.forEach((_, seat) => act(seat, { a: "ready", on: true })); veil(); } }, P?.ready ? T("waiting", W.crew.filter((C) => !C.bot && C.ready).length, W.crew.filter((C) => !C.bot).length) : T("moveOn"))));
}
function bestKey() { const { W } = game; return W.mode === "daily" ? "daily." + tonight.daily.id : W.mode === "weekly" ? "weekly." + tonight.weekly.id : `best.${W.mode}.${W.opt.level}`; }
function record() { // the best results stay on this device
  const { W } = game, k = bestKey(), old = read(k, null);
  game.record = !old || W.score > old.score;
  if (game.record) write(k, { score: W.score, hour: W.hour });
  if (W.mode === "road" && W.over === "won" && W.opt.deep >= (setup.deepest ?? 0) && !game.online) { setup.deepest = min(D.DEEPEST, W.opt.deep + 1); write("setup", setup); }
  if (W.mode === "road" && W.over === "won" && game.online) { setup.deepest = max(setup.deepest ?? 0, min(D.DEEPEST, W.opt.deep + 1)); write("setup", setup); }
}
function results(b, home) {
  const g = game, { W } = g, won = W.over === "won", host = g.online && room.host === room.you, table = h("table", {}, h("thead", {}, h("tr", {}, h("th"), h("th", {}, T("kills")), h("th", {}, T("damage")), h("th", {}, T("rescues")))), h("tbody", {}, W.crew.map((C, i) => h("tr", { class: g.me.includes(i) ? "won" : "" }, h("th", {}, called(C)), h("td", {}, C.kills), h("td", {}, round(C.dealt).toLocaleString("en-US")), h("td", {}, C.saves)))));
  const title = W.mode === "road" ? T(won ? "roadWon" : "roadLost") : won ? T("sunrise") : T("nightLost", clock(max(1, W.hour)));
  return h("div", { class: "panel results" }, h("h2", {}, title), h("p", { class: "muted" }, T("totals", W.slain, W.unlocked)), h("p", { class: "bigscore" }, W.score.toLocaleString("en-US")), g.record && h("p", { class: "great" }, T("record")), g.won.length > 0 && h("div", { class: "row centre", id: "newmedals" }, g.won.map((k) => h("span", { class: "chip good", title: about("medals", k) }, h("i", { svg: icon("m_" + k) }), name("medals", k)))), table,
    h("div", { class: "row centre" }, won && W.mode !== "road" && (!g.online || host) && b("stay", T("playOn"), () => { if (g.online) net.send({ t: "on" }); else { R.goOn(W); veil(true); } }, true), g.online ? (host ? b("lobby", T("toRoom"), () => net.send({ t: "lobby" }), !won) : h("p", { class: "muted" }, T("waitHost", room.seats[room.host]?.name))) : [b("again", T("again"), () => g.again(), !won || W.mode === "road"), b("menu", T("menu"), home)], ["daily", "weekly"].includes(W.mode) && b("sharescore", T("share"), () => share(W.mode, W.score))));
}
function share(mode, score) { const words = `${T(mode === "daily" ? "shareDaily" : "shareWeekly", tonight[mode].id, score.toLocaleString("en-US"))}\n${location.origin}/arcade/dawn/?play=challenge`; navigator.clipboard?.writeText(words).then(() => { const e = document.getElementById("sharescore") ?? document.getElementById("share" + mode); text(e, T("shared")); }, () => {}); }

// --- Menus -------------------------------------------------------------------------------------------------------------------------------------------------------------------
const keep = () => write("setup", setup);
const radio = (id, label, list, now, pick, off) => h("div", { class: "choice" }, h("span", { id: "c-" + id }, label), h("div", { class: "options", role: "radiogroup", "aria-labelledby": "c-" + id }, list.map(([value, words]) => h("button", { type: "button", role: "radio", "aria-checked": String(value === now), disabled: off, "data-choice": `${id}:${value}`, onclick: () => pick(value) }, words))));
const check = (id, label, on, change) => h("label", { class: "check" }, h("input", { type: "checkbox", id, checked: on, onchange: (e) => change(e.target.checked) }), h("span", {}, label));
const fold = (id, label, ...inside) => h("details", { id, open: !!opened[id], ontoggle: (e) => { opened[id] = e.target.open; } }, h("summary", {}, label), ...inside);
const mapName = (m) => { const [first, last] = WORDS[lang].streets, [a, b] = m.name; return lang === "en" ? `${first[a]} ${last[m.place][b]}` : first[a] + last[m.place][b]; };
const small = new Map();
function mapPicture(m) { // a small drawing of a map
  const key = m.place + m.seed;
  if (!small.has(key)) { const e = document.createElement("canvas"), k = 3; e.width = m.w * k; e.height = m.h * k; const c = e.getContext("2d"), col = { "#": "#77738f", "%": "#0a0b16", o: "#565069", "~": "#2f5d86", "=": "#8a7350", "+": "#c0405a", _: "#3d3a4d", ",": "#35344a", ".": "#2d2c40" }; m.rows.forEach((r, y) => [...r].forEach((ch, x) => { c.fillStyle = col[ch]; c.fillRect(x * k, y * k, k, k); })); c.fillStyle = "#ffd166"; c.fillRect((m.core[0] - 1) * k, (m.core[1] - 1) * k, 2 * k, 2 * k); small.set(key, e.toDataURL()); }
  return h("img", { src: small.get(key), alt: "", width: m.w * 3, height: m.h * 3 });
}
function optionsPanel(o, change, { off = false, modes = ["night", "endless", "road"], least = 1 } = {}) {
  const list = tonight.maps ?? [];
  return [modes.length > 0 && h("div", { class: "styles", role: "radiogroup", "aria-label": T("mode") }, modes.map((m) => h("button", { type: "button", role: "radio", "aria-checked": String(o.mode === m), disabled: off, "data-mode": m, onclick: () => change({ mode: m }) }, h("strong", {}, name("modes", m)), h("small", {}, about("modes", m))))),
    radio("level", T("level"), Object.keys(D.LEVELS).map((l) => [l, name("levels", l)]), o.level, (level) => change({ level }), off), radio("size", T("size"), [1, 2, 3, 4].filter((n) => n >= least).map((n) => [n, String(n)]), max(least, o.size), (size) => change({ size }), off), h("p", { class: "muted small" }, T("sizeAbout")),
    o.mode === "road" && radio("deep", T("deep"), Array.from({ length: max(setup.deepest ?? 0, o.deep) + 1 }, (_, n) => [n, String(n)]), o.deep, (deep) => change({ deep }), off), o.mode === "road" && h("p", { class: "muted small" }, T("deepAbout")),
    (o.mode === "night" || o.mode === "endless") && [radio("place", T("place"), [["any", T("anyPlace")], ...D.PLACES.map((p) => [p, name("places", p)])], o.place, (place) => change({ place }), off), typeof o.place === "string" && o.place !== "any" && h("p", { class: "muted small" }, about("places", o.place)),
      list.length > 0 && fold("streets", T("tonight", list.length), h("p", { class: "muted" }, T("tonightAbout")), h("div", { class: "maps" }, list.map((m, i) => h("button", { type: "button", role: "radio", "aria-checked": String(o.place === i), "data-map": i, disabled: off, onclick: () => change({ place: i }) }, mapPicture(m), h("strong", {}, mapName(m)), h("small", {}, `${name("places", m.place)} · ${"★".repeat(m.stars ?? 2)}`)))))]];
}
function rolePanel(key, title = T("yourRole")) {
  return h("div", { class: "panel" }, h("h2", {}, title), h("div", { class: "roles", role: "radiogroup", "aria-label": title, "data-roles": key }, D.ROLE_KINDS.map((r) => h("button", { type: "button", role: "radio", class: "role", "aria-checked": String(setup[key] === r), "data-role": r, style: `--c: ${ROLE_COLOUR[r]}`, onclick: () => { setup[key] = r; keep(); if (room) net.send({ t: "role", role: r, hat: setup.hat }); render(); } }, h("span", { class: "portrait", svg: personPicture(r, D.ROLES[r].gun, key === "role" ? setup.hat : null) }), h("div", {}, h("strong", {}, name("roles", r)), h("small", {}, about("roles", r)), h("small", {}, h("b", {}, name("skills", r)), " ", about("skills", r)))))), key === "role" && hats());
}
function hats() { // the ones that came with medals
  const have = medals(), mineNow = Object.entries(D.MEDALS).filter(([k, m]) => m.hat && have[k]).map(([, m]) => m.hat);
  if (!mineNow.length) return null;
  return h("div", { class: "hats" }, h("h3", { id: "c-hat" }, T("hat")), h("div", { class: "options", role: "radiogroup", "aria-labelledby": "c-hat" }, [null, ...mineNow].map((k) => h("button", { type: "button", role: "radio", class: "hatpick", "aria-checked": String(setup.hat === k), "data-hat": k ?? "none", title: k ? name("hats", k) : T("noHat"), "aria-label": k ? name("hats", k) : T("noHat"), onclick: () => { setup.hat = k; keep(); if (room) net.send({ t: "role", role: setup.role, hat: k }); render(); } }, k ? h("span", { svg: hatPicture(k) }) : T("noHat")))));
}
const change = (x) => { setup.options = R.clean({ ...setup.options, ...x }); keep(); render(); };
const best = (mode, level) => { const v = read(`best.${mode}.${level}`, null); return v && h("p", { class: "muted", id: "best" }, T("best", v.score.toLocaleString("en-US"), mode === "road" ? "" : clock(v.hour))); };
const startButton = (id, go, words = T("start")) => h("button", { type: "button", class: "main start", id, onclick: go }, words);
const alone = () => [h("div", { class: "panel" }, h("h2", {}, name("modes", tab)), h("p", { class: "muted" }, about("modes", tab)), optionsPanel(setup.options, change, { modes: [] }), best(setup.options.mode, setup.options.level), startButton("start", () => local(setup.options))), rolePanel("role")];
const SCREENS = {
  night: alone, endless: alone, road: alone,
  medals: () => { const have = medals(), all = Object.keys(D.MEDALS); return [h("div", { class: "panel" }, h("h2", {}, `${T("tab_medals")} · ${T("t_medals", Object.keys(have).length, all.length)}`), h("p", { class: "muted" }, T("medalsAbout")), h("ul", { class: "almanac medals" }, all.map((k) => { const { hat, goal } = D.MEDALS[k], n = progress(k); return h("li", { class: have[k] ? "have" : "", "data-medal": k }, h("i", { svg: icon("m_" + k) }), h("span", {}, h("strong", {}, name("medals", k)), " ", about("medals", k), n !== undefined && !have[k] && h("small", {}, ` ${min(n, goal).toLocaleString("en-US")}/${goal.toLocaleString("en-US")}`), hat && h("small", { class: "hatname" }, `${T("hat")}: ${name("hats", hat)}`)), hat && h("span", { class: "hatface", svg: hatPicture(hat) })); }))), rolePanel("role")]; },
  same: () => [h("div", { class: "panel" }, h("p", { class: "muted" }, T("sameAbout")), optionsPanel(setup.options, change, { least: 2 }), startButton("start", () => local({ ...setup.options, size: max(2, setup.options.size) }, 2))), rolePanel("role", T("roleOf", T("p1"))), rolePanel("role2", T("roleOf", T("p2")))],
  online: () => [h("div", { class: "panel" }, h("h2", {}, T("onlineTitle")), h("p", { class: "muted" }, T("onlineAbout")), nameBox(T("yourName"), savedName()),
    h("div", { class: "two" }, h("form", { id: "joinform", onsubmit: (e) => { e.preventDefault(); enter(document.getElementById("code").value.trim().toUpperCase(), typedName()); } }, h("label", {}, h("span", {}, T("code")), h("input", { type: "text", id: "code", maxlength: 5, autocomplete: "off", autocapitalize: "characters", spellcheck: "false", value: code })), h("button", { class: code ? "main" : "" }, T("join"))),
      h("div", {}, h("button", { type: "button", id: "create", class: code ? "" : "main", onclick: () => { const who = typedName(); if (!who) { notice = "bad_name"; return render(); } notice = ""; net.connect({ t: "create", kind: "dawn", name: who, options: setup.options }); } }, T("create"))))), lobby.element, rolePanel("role")],
  challenge: () => { const one = (mode) => { const x = tonight[mode], v = read(`${mode}.${x.id}`, null); return h("div", { class: "panel challenge" }, h("div", { class: "shot2" }, mapPicture(x.map)), h("div", {}, h("h2", {}, `${name("modes", mode)} · ${x.id}`), h("p", { class: "muted" }, about("modes", mode)), h("p", {}, `${mapName(x.map)} (${name("places", x.map.place)})`), mode === "weekly" && h("ul", { class: "rules" }, x.rules.map((k) => h("li", {}, h("i", { svg: icon(k) }), h("span", {}, h("strong", {}, name("twists", k)), " ", about("twists", k))))), v && h("p", { id: mode + "best" }, T("best", v.score.toLocaleString("en-US"), clock(v.hour))), h("div", { class: "row" }, startButton(mode, () => local({ ...setup.options, mode, level: "normal" }), T("play")), v && h("button", { type: "button", id: "share" + mode, onclick: () => share(mode, v.score) }, T("share"))))); }; return [one("daily"), one("weekly"), h("div", { class: "panel" }, radio("size", T("size"), [1, 2, 3, 4].map((n) => [n, String(n)]), setup.options.size, (size) => change({ size })), h("p", { class: "muted small" }, T("challengeAbout"))), rolePanel("role")]; },
  guide: () => [h("div", { class: "panel" }, h("h2", {}, T("rules")), h("ul", {}, T("how").map((x) => h("li", {}, x)))), ...almanac(), h("div", { class: "panel" }, h("p", { class: "muted", id: "credits" }, T("credits")))],
};
function almanac() { // everything there is, by kind
  const list = (id, title, group, all, face) => h("div", { class: "panel" }, fold(id, `${title} (${all.length})`, h("ul", { class: "almanac" }, all.map((k) => h("li", {}, face(k), h("span", {}, h("strong", {}, name(group, k)), " ", about(group, k)))))));
  const mark = (k) => h("i", { svg: icon(k) });
  const finals = h("div", { class: "panel" }, fold("b-finals", `${T("finals")} (${D.FINALS.length})`, h("p", { class: "muted" }, T("finalHow")), h("ul", { class: "almanac" }, D.FINALS.map((k) => { const { from, needs } = D.WEAPONS[k]; return h("li", {}, h("span", { class: "gunface", svg: gunIcon(k) }), h("span", {}, h("strong", {}, name("guns", k)), " ", about("guns", k), h("small", { class: "recipe" }, h("i", { svg: icon(needs) }), `${name("guns", from)} + ${name("mods", needs)}`))); }))));
  return [list("b-guns", T("weapons"), "guns", D.PLAIN, (k) => h("span", { class: "gunface", svg: gunIcon(k) })), finals, list("b-foes", T("foes"), "foes", D.ENEMIES, (k) => h("span", { class: "face", svg: foePicture(k) })), list("b-bosses", T("bosses"), "foes", D.BOSSES, (k) => h("span", { class: "face", svg: foePicture(k) })), list("b-builds", T("buildings"), "builds", D.KINDS, (k) => h("span", { class: "face", svg: buildPicture(k) })), list("b-traits", T("traits"), "traits", D.TRAIT_KINDS, mark), list("b-perks", T("perks"), "perks", Object.keys(D.PERKS), mark), list("b-mods", T("changes"), "mods", Object.keys(D.MODS), mark), list("b-relics", T("relics"), "relics", D.RELICS, mark), list("b-events", T("events"), "events", Object.keys(D.EVENTS), mark), list("b-twists", T("twists"), "twists", Object.keys(D.TWISTS), mark), list("b-drops", T("drops"), "drops", D.DROP_KINDS, mark), list("b-places", T("places"), "places", D.PLACES, () => null)];
}
function menu() {
  const last = store.get("last");
  return [h("h1", {}, T("title")), h("p", { class: "muted" }, T("intro")), last && store.get("seat." + last) && h("p", {}, h("button", { id: "back", class: "main", onclick: () => { code = last; net.connect({ t: "rejoin", code: last, token: store.get("seat." + last) }); } }, T("back", last))),
    h("div", { class: "family plays", role: "tablist" }, TABS.map((t) => h("button", { type: "button", role: "tab", "aria-selected": String(t === tab), "data-tab": t, onclick: () => { tab = t; notice = ""; store.set("tab", t); if (ALONE.includes(t)) { setup.options.mode = t; keep(); } render(); } }, h("span", { class: "picture", svg: PICTURES[t === "challenge" ? "daily" : t]() }), h("strong", {}, ALONE.includes(t) ? name("modes", t) : T("tab_" + t)), h("small", {}, t === "medals" ? T("t_medals", Object.keys(medals()).length, Object.keys(D.MEDALS).length) : T("t_" + t))))), ...SCREENS[tab]().flat(3).filter(Boolean), settings()].filter(Boolean);
}
function waitingRoom() {
  const host = room.host === room.you, least = room.seats.length, o = room.options;
  return [h("div", { class: "panel" }, h("span", { class: "muted" }, T("code")), h("div", { class: "bigcode", id: "roomcode" }, room.code), h("h2", {}, `${T("players")} ${room.seats.length}/${D.MOST}`),
    h("ul", { class: "sitting" }, room.seats.map((s, i) => h("li", {}, room.roles[i] && h("i", { svg: icon(room.roles[i]), title: name("roles", room.roles[i]) }), h("strong", {}, s.name), h("span", { class: "muted" }, [room.roles[i] && name("roles", room.roles[i]), i === room.host && T("host"), i === room.you && T("you"), !s.online && T("offline")].filter(Boolean).map((x) => ` · ${x}`).join("")), host && i !== room.you && h("button", { type: "button", class: "kick", "data-kick": i, onclick: () => { if (confirm(T("removeSure", s.name))) net.send({ t: "remove", seat: i }); } }, T("remove"))))),
    openSwitch(room, net.send), host ? check("lock", T("lock"), room.locked, (v) => net.send({ t: "lock", locked: v })) : room.locked && h("p", { class: "muted" }, T("isLocked")), h("p", { class: "muted small" }, T("lockAbout")),
    h("div", { class: "row" }, host && h("button", { class: "main", id: "startmatch", onclick: () => net.send({ t: "start" }) }, T("start")), h("button", { onclick: () => copy(`${location.origin}${location.pathname}#${room.code}`, "link") }, T(copied === "link" ? "copied" : "invite")), h("button", { id: "leave", onclick: () => net.send({ t: "leave" }) }, T("leave"))), !host && h("p", { class: "muted" }, T("waitHost", room.seats[room.host].name))),
  h("div", { class: "panel" }, optionsPanel(o, (x) => { net.send({ t: "setup", options: { ...o, ...x } }); setup.options = R.clean({ ...o, ...x }); keep(); }, { off: !host, modes: D.MODES, least })), rolePanel("role"), settings()].flat(3).filter(Boolean);
}
function settings() {
  const save = () => { write("feel", feel); render(); }, sets = tab === "same" && !room ? [["one", ACTIONS], ["two", SECOND]] : [["one", ACTIONS]];
  return h("div", { class: "panel" }, fold("controls", T("settings"), h("p", { class: "muted" }, T("mouseHelp")), sets.map(([who, list]) => [sets.length > 1 && h("h3", {}, T(who === "one" ? "p1" : "p2")), h("div", { class: "keys" }, list.map((a) => h("button", { type: "button", "data-key": `${who}:${a}`, class: changing?.who === who && changing.action === a ? "main" : "", onclick: () => { changing = { who, action: a }; render(); } }, h("span", {}, /^g\d$/.test(a) ? T("k_gun", +a[1] + 1) : T("k_" + a)), h("kbd", {}, changing?.who === who && changing.action === a ? T("pressKey") : keyName(keys[who][a])))))]),
    h("button", { type: "button", id: "resetkeys", onclick: () => { for (const [who] of sets) { store.set("keys." + who, null); keys[who] = { ...KEYS[who] }; } changing = null; render(); } }, T("reset")), check("help", T("helpAim"), feel.help, (v) => { feel.help = v; save(); }), check("auto", T("autoFire"), feel.auto, (v) => { feel.auto = v; save(); }), check("effects", T("effects"), feel.effects, (v) => { feel.effects = v; save(); }), newsPicker(render), h("p", { class: "muted small" }, T("padHelp"))));
}
function render() {
  if (game) return;
  document.title = `${T("title")} - Sam's Games`;
  const typed = [...app.querySelectorAll("input[type=text]")].map((i) => [i.id, i.value]), y = scrollY;
  const top = [net.state === "lost" && h("p", { class: "notice", role: "status" }, T("reconnecting")), notice && h("p", { class: "notice", role: "alert" }, T("errors")[notice] ?? T("errors").other)].filter(Boolean);
  !room && tab === "online" && net.state !== "elsewhere" ? lobby.start() : lobby.stop();
  app.replaceChildren(...top, ...(net.state === "elsewhere" ? [h("div", { class: "panel" }, h("p", {}, T("elsewhere")), h("button", { class: "main", onclick: () => { net.state = "idle"; net.connect(); } }, T("useHere")))] : room ? waitingRoom() : menu()));
  for (const [key, value] of typed) if (document.getElementById(key)) document.getElementById(key).value = value;
  scrollTo(0, y);
}
window.addEventListener("keydown", (e) => { // choosing another key
  if (!changing || game) return;
  e.preventDefault();
  if (e.code !== "Escape") { const { who, action } = changing, other = Object.keys(keys[who]).find((a) => keys[who][a] === e.code); if (other) keys[who][other] = keys[who][action]; keys[who][action] = e.code; write("keys." + who, keys[who]); }
  changing = null;
  render();
}, true);
window.addEventListener("langchange", () => { lang = I18N.lang; if (game) { game.seen = {}; around(true); veil(true); } else render(); });
window.addEventListener("hashchange", () => { const c = codeFromLink(); if (c && c !== room?.code) location.reload(); });
if (code) tab = "online";
render();
const sent = sessionStorage.getItem("arcade.enter");
sessionStorage.removeItem("arcade.enter");
if (code && store.get("seat." + code)) net.connect({ t: "rejoin", code, token: store.get("seat." + code) });
else if (code && sent === code && savedName()) enter(code, savedName());
window.Dawn = { get game() { return game; }, rules: R, data: D, get tonight() { return tonight; }, go: (ms) => go(ms, performance.now()), pictures: PICTURES }; // for the tests
