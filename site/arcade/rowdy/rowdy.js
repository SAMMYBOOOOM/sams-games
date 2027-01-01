// The Rowdy Blocks page: the menus, choosing powers, keys, games on this device, and online rooms.
// A game here runs the whole match in the page. Online, the page makes its own player's moves at once and
// sends them; the server makes the same moves and sends back everything else (see card-server/arcade.mjs).
import { codeFromLink, connection, h, storage } from "/assets/client.js";
import { openLobby, openSwitch } from "/assets/lobby.js";
import { PICTURES, boss as bossPicture, icon } from "./art.js";
import { BOSSES, anyKit, drive } from "./computer.js";
import { ACTIONS, KEYS, hand, keyName, slides } from "./hand.js";
import * as R from "./rules.js";
import { ratio, rival, stage } from "./stage.js";
import { BOSS_WORDS, EVENT_WORDS, POWER_WORDS, TEXT, TITLES } from "./words.js";

const app = document.getElementById("app"), store = storage("rowdy."), still = matchMedia("(prefers-reduced-motion: reduce)"), touch = matchMedia("(pointer: coarse)");
let lang = I18N.lang;
const T = (key, ...args) => { const text = TEXT[lang][key]; return typeof text === "string" ? text.replace(/\{(\d)\}/g, (_, i) => args[i]) : text; };
const powerName = (k) => (POWER_WORDS[lang][k] ?? EVENT_WORDS[lang][k] ?? [k])[0], powerAbout = (k) => POWER_WORDS[lang][k][1], bossName = (b) => BOSS_WORDS[lang][b.id][0];
const read = (k, or) => { try { return JSON.parse(store.get(k)) ?? or; } catch { return or; } }, write = (k, v) => store.set(k, JSON.stringify(v));
const clock = (ms, parts = 0) => { const s = Math.max(0, ms) / 1000; return `${Math.floor(s / 60)}:${(parts ? (s % 60).toFixed(parts) : String(Math.floor(s % 60))).padStart(parts ? 3 + parts : 2, "0")}`; };

// --- What is remembered --------------------------------------------------------------------------------------------
const START_KIT = ["quake", "shield", "wish"];
let kits = { one: R.loadout(read("kit", START_KIT)), two: R.loadout(read("kit2", ["hail", "bomb", "fog", "sponge"])), solo: R.loadout(read("kit.solo", ["bomb", "settle", "wish"]), true) };
for (const [k, or] of [["one", START_KIT], ["two", START_KIT], ["solo", ["bomb", "wish"]]]) if (kits[k].length < R.FEWEST) kits[k] = or;
const setup = { level: "medium", rivals: 1, ...read("setup", {}) };
setup.options = R.clean(setup.options, R.styled("battle"));
const controls = { wait: 150, each: 35, pads: "auto", slides: true, ...read("controls", {}) };
let keys = Object.fromEntries(Object.entries(KEYS).map(([who, list]) => [who, { ...list, ...read("keys." + who, {}) }]));
const padsOn = () => controls.pads === "on" || (controls.pads === "auto" && touch.matches);

const TABS = ["computer", "online", "ladder", "daily", "solo", "same"], TAB_PICTURES = { computer: "battle", online: "rowdy" };
const asked = new URLSearchParams(location.search).get("play");
let tab = [asked, store.get("tab")].find((t) => TABS.includes(t)) ?? "computer";
let picking = null, changing = null, notice = "", copied = "", opened = {};
// The game being played. mode: what kind, M: the match, you: the place of whoever is at this page.
let game = null, room = null, code = codeFromLink();

// --- Online ----------------------------------------------------------------------------------------------------------
const savedName = () => store.get("name") ?? ["poker.", "boards.", "cards."].map((p) => storage(p).get("name")).find(Boolean) ?? "";
function typedName() { const value = document.getElementById("name").value.trim(); if (value) store.set("name", value); return value; }
const styleName = (s) => (s ? T(s)[0] : T("own"));
const lobby = openLobby("/arcade/ws", { describe: (r) => `${TITLES[r.kind][lang]} · ${styleName(r.style)}`, join(r) { enter(r.code, typedName()); } });
const net = connection("/arcade/ws", { message: receive, lost: () => (game ? warn() : render()) });
function enter(at, name) { if (!name) { notice = "bad_name"; render(); return document.getElementById("name").focus(); } notice = ""; code = at; net.connect({ t: "join", kind: "rowdy", code: at, name }); }
let ahead = Infinity, unheard = [], count = 0; // unheard: moves the server hasn't answered yet
const serverTime = () => Date.now() - ahead;
function receive(m) {
  if (m.now) ahead = Math.min(ahead, Date.now() - m.now);
  if (m.t === "seat") {
    code = m.code;
    store.set("seat." + code, m.token);
    store.set("last", code);
    net.remember({ t: "rejoin", code, token: m.token });
    history.replaceState(null, "", "#" + code);
    tab = "online";
    net.send({ t: "powers", powers: kits.one });
  } else if (m.t === "bye") {
    if (m.why !== "elsewhere") return goHome();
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
    if (m.game) adopt(m.game);
    else { if (game) stop(); render(); }
  } else if (m.t === "live") news(m);
}
// The server has sent everything. Moves it hasn't counted are made again on top, if they still can be.
function adopt(g) {
  g.players[g.you] = g.me;
  if (!game?.online) { unheard = []; count = Math.max(count, g.ack); begin({ online: true, mode: "online", M: g, people: g.people, you: g.you }); } else {
    if (game.M.round !== g.round) unheard = [];
    Object.assign(game, { M: g, people: g.people });
    count = Math.max(count, g.ack);
    const again = unheard.filter((u) => u.n > g.ack);
    unheard = [];
    for (const u of again) { if (u.at !== g.me.pieces || !make(g.you, u.m, true)) break; }
    for (const x of game.sides) x.hand.fresh();
    if (game.round !== g.round) roundStarts();
  }
  warn();
}
function news(m) {
  const M = game?.online && game.M;
  if (!M || m.epoch !== M.epoch) return;
  if (m.all) { const { phase } = M; Object.assign(M, m.all); if (phase === "play" && M.phase === "count") M.phase = phase; }
  m.players?.forEach((s, p) => { if (!s) return; if (p === M.you) Object.assign(M.players[p], { sent: s.sent, loud: s.loud }); else M.players[p] = s; });
  for (const op of m.log) R.hear(M.players[M.you], op);
  unheard = unheard.filter((u) => u.n > m.ack);
}
function warn() { const bar = document.querySelector(".lostbar"); if (bar) bar.hidden = net.state !== "lost"; }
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
async function copy(text, what) {
  try { await navigator.clipboard.writeText(text); copied = what; } catch { window.prompt("", text); }
  render();
  setTimeout(() => { copied = ""; if (!game) render(); }, 1800);
}

// --- Starting a game on this device -------------------------------------------------------------------------------------
// people: { name } or { bot: true }. The first ones are here, one for each set of keys.
function local({ mode, options, people, here = 1, seed, twist = null, more = {} }) {
  const now = performance.now();
  const M = R.newMatch(options, people.map((p) => ({ powers: p.powers, bot: p.bot ?? null })), now, { seed, twist });
  begin({ mode, M, people, you: 0, here, again: () => local({ mode, options, people: people.map((p) => (p.bot && !p.fixed ? { ...p, powers: anyKit() } : p)), here, seed, twist, more }), ...more });
}
const bots = (n, level) => Array.from({ length: n }, () => ({ bot: level, powers: anyKit() }));
const startComputer = () => local({ mode: "computer", options: { ...setup.options, level: setup.level }, people: [{ powers: kits.one }, ...bots(setup.rivals, setup.level)] });
const startSame = () => local({ mode: "same", options: setup.options, people: [{ name: T("p1"), powers: kits.one }, { name: T("p2"), powers: kits.two }], here: 2 });
const startSolo = (goal) => local({ mode: "solo", options: { goal, powers: setup.soloPowers !== false, events: false, pieces: "mixed" }, people: [{ powers: kits.solo }] });
function startBoss(n) {
  const b = BOSSES[n], one = { bot: b.level, powers: b.powers ?? kits.one, name: bossName(b), fixed: true };
  local({ mode: "ladder", options: { ...R.styled("battle"), pieces: b.twist === "giant" ? "giant" : "mixed" }, twist: b.twist ?? null, people: [{ powers: kits.one }, ...(b.twist === "twins" ? [...BOSS_WORDS[lang].twins[2].map((name) => ({ ...one, name }))] : [one])], more: { boss: n } });
}
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const dailySeed = () => Number(today().replaceAll("-", ""));
const dailyKit = () => R.anyLoadout(R.random(dailySeed(), 3), true);
const startDaily = () => local({ mode: "daily", options: { goal: "timed", powers: true, events: false, pieces: "mixed" }, seed: dailySeed(), people: [{ powers: dailyKit() }], more: { day: today() } });

// --- While a game is on ----------------------------------------------------------------------------------------------------
const nameOf = (p) => { const who = game.people[p]; return p === game.you && game.sides.length < 2 ? T("you") : who.name ?? T("robot", game.people.slice(0, p + 1).filter((x) => x.bot && !x.name).length); };
function begin(g) {
  stop();
  Object.assign(g, { sides: [], rivals: [], paused: false, time: performance.now(), shift: 0, heard: 0, round: 0, last: performance.now() });
  game = g;
  const { M } = g, here = g.here ?? 1;
  for (let p = 0; p < here; p++) {
    const at = g.online ? g.you : p, who = here > 1 ? ["left", "right"][p] : "one";
    const S = { p: at, who };
    S.hand = hand({ send: (m) => make(at, m), feel: () => controls, noise: (n) => Sound.play(n) });
    S.stage = stage({ T, powerName, keys: () => (padsOn() && here < 2 ? null : ["p1", "p2", "p3", "p4"].map((k) => keys[who][k])), use: (i) => usePower(S, i), pocket: () => { S.hand.press("pocket"); S.hand.release("pocket"); } });
    slides(S.stage.canvas, () => parseFloat(S.stage.element.style.getPropertyValue("--s")) || 30, S.hand, () => controls.slides && !game?.paused);
    g.sides.push(S);
  }
  if (!g.online || g.you >= 0) for (let p = 0; p < M.players.length; p++) if (!g.sides.some((x) => x.p === p)) { const r = rival({ T, powerName, aim: () => aimAt(p) }); g.rivals.push({ p, ...r }); }
  lobby.stop();
  document.body.classList.add("playing");
  render();
  roundStarts();
  scrollTo(0, 0);
  g.frame = requestAnimationFrame(frame);
}
function stop() {
  if (!game) return;
  cancelAnimationFrame(game.frame);
  clearInterval(game.hidden);
  game = null;
  document.body.classList.remove("playing");
  document.title = `${T("title")} - Sam's Games`;
}
function roundStarts() {
  game.round = game.M.round;
  game.told = null;
  game.beeped = null;
  game.heard = game.M.news.at(-1)?.id ?? 0;
  for (const x of game.sides) { x.stage.clearAll(); x.hand.fresh(); x.hand.letGo(); }
  fit();
}
// The time the match goes by. On this device it stops when the game is paused.
const time = () => (game.online ? serverTime() : game.paused ? game.pausedAt : performance.now() - game.shift);
function pause(on = !game.paused) {
  if (!game || game.online || game.paused === on || (on && game.M.phase === "done")) return;
  if (on) { game.pausedAt = time(); game.paused = true; } else { game.shift = performance.now() - game.pausedAt; game.paused = false; }
  for (const x of game.sides) x.hand.letGo();
  veil();
}
// Makes a move for a player at this page. Online it is also sent.
function make(p, m, again = false) {
  const { M } = game, now = time(), P = M.players[p], full = again ? m : { ...m, ...R.notes(P, now) }, at = P.pieces;
  let did;
  if (!game.online) did = R.input(M, p, full, now);
  else {
    if (M.phase !== "play" || !P.alive) return null;
    did = R.apply(P, full, R.context(M, p, now));
    if (did) { const n = ++count; unheard.push({ n, m: full, at }); net.send({ t: "do", epoch: M.epoch, list: [{ ...full, n, sum: R.sum(P) }] }); }
  }
  if (did) show(p, did, now);
  return did;
}
function usePower(S, i) {
  const { M } = game, P = M.players[S.p], s = P.pow[i], now = time();
  if (!s || game.paused || M.phase !== "play" || !P.alive) return;
  const as = s.k === "copy" ? R.copies(M, S.p)[0] : undefined;
  if (s.ready > now || R.POWERS[s.k].passive || R.has(P, "jam", now) || (s.k === "copy" && !as) || !make(S.p, { a: "use", i, as })) return Sound.play("no");
}
function aimAt(p) {
  const S = game.sides[0], { M } = game;
  if (game.sides.length > 1 || M.players.length < 3 || !R.foes(M, S.p).includes(p)) return;
  game.aim = game.aim === p ? null : p;
  if (game.online) net.send({ t: "do", epoch: M.epoch, list: [{ a: "aim", to: game.aim, n: ++count }] });
  else R.input(M, S.p, { a: "aim", to: game.aim }, time());
}
function nextTarget() { const list = R.foes(game.M, game.sides[0].p); if (list.length > 1) { const at = list.indexOf(game.aim); game.aim = null; aimAt(list[(at + 1) % list.length]); } }

// Sounds and pictures for what a player here did.
function show(p, did, now) {
  const S = game.sides.find((x) => x.p === p);
  if (!S) return;
  S.stage.happened(did, game.M.players[p].g, now);
  if (did.blast) Sound.play(did.kind === "bomb" ? "boom" : "bore");
  else if (did.rows.length) Sound.play("rows" + Math.min(4, did.rows.length + (did.squeeze ? 1 : 0)));
  else if (did.a === "put") Sound.play("land");
  if (did.came?.some((x) => x.k === "stone" || x.k === "quake" || x.k === "hail" || x.k === "cata")) Sound.play("rubble", 60);
  if (did.out || did.fell) Sound.play("fall");
  if (did.chute) Sound.play("whoosh");
  if (did.a === "use") Sound.play({ attack: "zap", trick: "trick", defend: "guard", help: "helped" }[R.POWERS[did.k].group]);
}
const middle = (p) => { const e = game.sides.find((x) => x.p === p)?.stage.jar ?? game.rivals.find((x) => x.p === p)?.element, b = e?.getBoundingClientRect(); return b && { x: b.x + b.width / 2, y: b.y + b.height * 0.4 }; };
const sky = h("div", { id: "flying", "aria-hidden": "true" });
function fly(k, from, to, label = "") {
  const a = middle(from), b = middle(to);
  if (!a || !b) return;
  const e = h("div", { class: R.POWERS[k]?.group ?? "stone", style: `left: ${a.x}px; top: ${a.y}px` }, h("i", { svg: icon(k) }), label);
  sky.append(e);
  const d = `${b.x - a.x}px, ${b.y - a.y}px`;
  e.animate(still.matches ? [{ transform: `translate(${d})`, opacity: 0 }, { transform: `translate(${d})`, opacity: 1 }, { transform: `translate(${d})`, opacity: 0 }] : from === to ? [{ transform: "translate(-50%, -50%) scale(.4)", opacity: 0 }, { transform: "translate(-50%, -50%) scale(1.5)", opacity: 1, offset: 0.3 }, { transform: "translate(-50%, -120%) scale(1)", opacity: 0 }]
    : [{ transform: "translate(-50%, -50%) scale(.6)" }, { transform: `translate(calc(-50% + ${(b.x - a.x) / 2}px), calc(-50% + ${(b.y - a.y) / 2 - 60}px)) scale(1.5)` }, { transform: `translate(calc(-50% + ${b.x - a.x}px), calc(-50% + ${b.y - a.y}px)) scale(1)`, opacity: 1, offset: 0.9 }, { transform: `translate(calc(-50% + ${b.x - a.x}px), calc(-50% + ${b.y - a.y}px)) scale(1.8)`, opacity: 0 }], { duration: from === to ? 700 : 520, easing: "ease-in-out" }).onfinish = () => e.remove();
}
function tidings() { // acts out the match's news
  const { M } = game;
  for (const x of M.news) {
    if (x.id <= game.heard) continue;
    game.heard = x.id;
    const S = game.sides.find((y) => y.p === x.to), me = !!S;
    if (x.how === "sent") { if (x.from !== null) fly(x.k, x.from, x.to, x.k === "stone" ? x.n : ""); if (me && x.from !== null && x.from !== x.to && x.k !== "stone") { Sound.play("warn"); S.stage.pop(`${powerName(x.k)} · ${T("x_from", nameOf(x.from))}`, "bad"); } }
    if (x.how === "used" && x.from === x.to) fly(x.k, x.from, x.to);
    if (x.how === "used" && x.by === "box") game.sides.find((y) => y.p === x.from)?.stage.pop(powerName(x.k), "great");
    if (["blocked", "bounced", "soaked"].includes(x.how)) { fly(x.how === "blocked" ? "shield" : x.how === "bounced" ? "bounce" : "sponge", x.to, x.to); if (x.how !== "bounced") S?.stage.pop(T("x_" + x.how), "good"); else game.sides.find((y) => y.p === x.from || y.p === x.to)?.stage.pop(T("x_bounced"), "good"); if (me) Sound.play("guard"); }
    if (x.how === "burst") { fly("potato", x.to, x.to); S?.stage.pop(T("x_burst"), "bad"); Sound.play("boom"); }
    if (x.how === "won") { S?.stage.pop(powerName("bounty") + "!", "great"); if (me) Sound.play("check"); }
    if (x.how === "out" && !me) Sound.play("fall");
  }
}

// --- Each frame ------------------------------------------------------------------------------------------------------------------
function frame() {
  if (!game) return;
  game.frame = requestAnimationFrame(frame);
  const real = performance.now(), ms = Math.min(250, real - game.last);
  game.last = real;
  step(ms);
}
function step(ms) {
  const { M } = game;
  if (!game.paused) {
    const now = time();
    if (game.online) { if (M.phase === "count" && now >= M.starts) M.phase = "play"; if (M.phase === "play") R.pass(M.players[M.you], now); } else {
      const round = M.round;
      R.tick(M, now);
      if (M.round !== round) { roundStarts(); veil(); }
      M.players.forEach((P, p) => { if (P.bot) drive(M, p, now); });
    }
    for (const S of game.sides) S.hand.step(M, M.players[S.p], now, ms);
    if (!game) return;
  }
  const now = time();
  tidings();
  for (const S of game.sides) S.stage.draw(M, S.p, game.paused ? null : S.hand.where(), now, ms);
  for (const r of game.rivals) r.draw(M, r.p, now, game.aim === r.p);
  around(now);
  if (game.told !== M.phase) { const was = game.told; game.told = M.phase; if (was !== null || M.phase !== "play") phaseChanged(); }
}
document.addEventListener("visibilitychange", () => {
  if (!game) return;
  clearInterval(game.hidden);
  if (!document.hidden) { game.last = performance.now(); return; }
  for (const x of game.sides) x.hand.letGo();
  if (!game.online) pause(true);
  else game.hidden = setInterval(() => { if (game) frame.slow(); }, 250); // pieces keep falling while the page is out of sight
});
frame.slow = () => { const real = performance.now(), ms = Math.min(1500, real - game.last); game.last = real; step(ms); };

const text = (e, t) => { if (e && e.textContent !== String(t)) e.textContent = t; };
// The countdown, the event, the rope, the clock and the numbers.
function around(now) {
  const { M } = game, show = game.parts, big = M.phase === "count" ? Math.ceil((M.starts - now) / 1000) : M.phase === "play" && now - M.starts < 700 ? T("go") : "";
  if (big !== game.beeped) { game.beeped = big; text(show.big, big > 3 ? "" : big); show.big.classList.toggle("go", typeof big === "string" && !!big); if (big && big <= 3) Sound.play("count"); if (typeof big === "string" && big) { Sound.play("go"); } }
  const e = M.event, key = e ? e.k + (now >= e.at) : "";
  if (key !== game.event) {
    game.event = key;
    show.event.hidden = !e;
    if (e) { const on = now >= e.at; show.event.classList.toggle("on", on); show.event.replaceChildren(h("i", { svg: icon(e.k) }), h("div", {}, h("strong", {}, EVENT_WORDS[lang][e.k][0]), h("small", {}, EVENT_WORDS[lang][e.k][1])), h("b", {})); Sound.play(on ? "event" : "warn"); }
  }
  if (e) text(show.event.lastChild, Math.max(0, Math.ceil(((now < e.at ? e.at : e.to) - now) / 1000)));
  if (M.options.goal === "rope" && M.side.length > 1) { const mine = M.side[game.you] ? -M.rope : M.rope, need = R.ropeTo(M, now); show.rope.hidden = false; show.rope.style.setProperty("--pull", `${50 - Math.max(-50, Math.min(50, (mine / need) * 50))}%`); text(show.rope.lastChild, `${Math.abs(mine)} / ${need}`); }
  const left = M.ends ? clock(Math.max(0, M.ends - (M.phase === "play" ? now : Math.max(M.starts, Math.min(now, M.endedAt ?? now))))) : clock(Math.max(0, (M.phase === "play" || M.phase === "count" ? now : M.endedAt) - M.starts), M.options.goal === "race" ? 1 : 0);
  text(show.clock, left);
  show.clock.classList.toggle("late", !!M.ends && M.phase === "play" && M.ends - now < 11000);
  for (const S of game.sides) {
    const P = M.players[S.p], f = S.stage.facts, rows = [[T("points"), P.points], [T("rows"), M.options.goal === "race" ? `${Math.min(P.rows, R.RACE)}/${R.RACE}` : P.rows], ...(R.alone(M) ? [[T("speed"), R.levelOf(M, S.p, now)]] : [[T("sent"), P.sent]])];
    if (f.childElementCount !== rows.length) f.replaceChildren(...rows.map(([name]) => h("div", {}, h("dt", {}, name), h("dd"))));
    rows.forEach(([, v], i) => text(f.children[i].lastChild, v));
    const b = M.potatoes.find((x) => x.p === S.p);
    text(S.stage.element.querySelector(".hotnote") ?? S.stage.jar.appendChild(h("p", { class: "hotnote" })), b && P.alive ? T("x_got", b.rows) : "");
  }
}
function lamps() { // rounds won, and names
  const { M } = game, small = ["narrow", "corners"].some((k) => game.parts.root.classList.contains(k));
  for (const x of [...game.sides.map((S) => ({ p: S.p, ...S.stage })), ...game.rivals]) {
    text(x.title, game.people[x.p].bot && !game.people[x.p].name && small ? T("robotShort", nameOf(x.p).match(/\d+/)[0]) : nameOf(x.p));
    const mine = M.side[x.p] === M.side[game.you];
    x.element.classList.toggle("mate", mine && x.p !== game.you && M.players.length > 2);
    x.lamps.replaceChildren(...(R.alone(M) || M.options.wins < 2 ? [] : Array.from({ length: M.options.wins }, (_, i) => h("i", { class: i < M.wins[M.side[x.p]] ? "lit" : "" }))));
  }
}
function phaseChanged() {
  const { M } = game;
  lamps();
  if (M.phase === "rest" || M.phase === "done") {
    const mine = game.sides.length > 1 ? true : M.over === M.side[game.you];
    if (!R.alone(M)) Sound.play(mine ? "win" : "lose", 250);
    if (M.phase === "done") record();
  }
  veil();
}
// Best results, and the ladder.
function record() {
  const { M, mode } = game, P = M.players[0];
  game.record = false;
  if (mode === "solo" || mode === "daily") {
    const race = M.options.goal === "race", done = M.over === 0, value = race ? Math.round(M.endedAt - M.starts) : P.points, key = mode === "daily" ? "daily." + game.day : "best." + M.options.goal, old = read(key, null);
    if ((!race || done) && (old === null || (race ? value < old : value > old)) && value > 0) { write(key, value); game.record = true; }
    Sound.play(game.record || done ? "win" : "lose", 250);
  }
  if (mode === "ladder" && M.over === 0) write("ladder", Math.max(read("ladder", 0), game.boss + 1));
}

// --- What covers the board: paused, and the results -----------------------------------------------------------------------------
function veil() {
  if (!game) return;
  const { M, mode, online } = game, cover = game.parts.veil, b = (id, words, go, main) => h("button", { type: "button", id, class: main ? "main" : "", onclick: go }, words);
  clearInterval(game.counting);
  const home = () => { stop(); render(); };
  if (game.paused) cover.replaceChildren(h("div", { class: "panel" }, h("h2", {}, T("paused")), h("div", { class: "row centre" }, b("goon", T("goOn"), () => pause(false), true), b("restart", T("restart"), () => game.again()), b("menu", T("menu"), home))));
  else if (M.phase === "rest" || M.phase === "done") {
    const done = M.phase === "done", mine = M.over === M.side[game.you], solo = R.alone(M), P = M.players[game.you], winners = M.players.map((_, p) => p).filter((p) => M.side[p] === M.over), names = winners.map(nameOf).join(", "), team = M.wins.length < M.players.length;
    const title = solo ? (M.options.goal === "race" && M.over === 0 ? T("time40", clock(M.endedAt - M.starts, 2)) : M.over === 0 ? T("finished") : T("over")) : M.over < 0 ? T("roundDraw") : mode === "ladder" && done && mine ? (game.boss === BOSSES.length - 1 ? T("ladderDone") : T("bossWon", bossName(BOSSES[game.boss])))
      : team && game.sides.length < 2 ? T(mine ? "teamWon" : "teamLost") : mine && game.sides.length < 2 ? T(done ? "won" : "roundWon") : T(done ? "lost" : "roundLost", names);
    const order = M.players.map((_, p) => p).sort((a, z) => (M.side[z] === M.over) - (M.side[a] === M.over) || M.players[z].points - M.players[a].points);
    const table = solo ? h("p", { class: "score" }, `${T("points")} ${P.points} · ${T("rows")} ${P.rows}`) : h("table", {}, h("thead", {}, h("tr", {}, h("th"), h("th", {}, T("points")), h("th", {}, T("rows")), h("th", {}, T("sent")))), h("tbody", {}, order.map((p) => h("tr", { class: M.side[p] === M.over ? "won" : "" }, h("th", {}, nameOf(p)), ["points", "rows", "sent"].map((k) => h("td", {}, M.players[p][k]))))));
    const host = online && room.host === room.you, wait = h("p", { class: "muted", id: "nextin" });
    const next = !done ? [(!online || host) && b("next", T("nextNow"), () => (online ? net.send({ t: "next" }) : (M.nextAt = time())), true)]
      : online ? [host && b("lobby", T("toRoom"), () => net.send({ t: "lobby" }), true)]
        : [mode === "ladder" && mine && game.boss < BOSSES.length - 1 && b("nextboss", T("bossNext"), () => startBoss(game.boss + 1), true), b("again", T("again"), () => game.again(), !(mode === "ladder" && mine)), mode === "daily" && b("sharescore", T("share"), () => navigator.clipboard?.writeText(`${T("dailyShare", game.day, P.points)}\n${location.origin}/arcade/rowdy/?play=daily`).then(() => text(document.getElementById("sharescore"), T("shared")), () => {})), b("menu", T("menu"), home)];
    cover.replaceChildren(h("div", { class: "panel results" }, h("h2", {}, title), game.record && done && h("p", { class: "great" }, T("record")), table, !done && wait, online && done && !host && h("p", { class: "muted" }, T("waitHost", room.seats[room.host].name)), h("div", { class: "row centre" }, next)));
    if (!done) { const tick = () => game && text(wait, T("nextIn", Math.max(0, Math.ceil((game.M.nextAt - time()) / 1000)))); tick(); game.counting = setInterval(tick, 300); const g = game; setTimeout(() => { if (game !== g) clearInterval(g.counting); }, 12000); }
  } else cover.replaceChildren();
  cover.hidden = !cover.childElementCount;
  cover.querySelector("button.main")?.focus({ preventScroll: true });
}

// --- The size of everything --------------------------------------------------------------------------------------------------------
// The board is as tall as fits. What is left over at the side goes to the others. On a phone one or two
// others go beside the board and more go above it, and lying down the keys are in the corners.
function fit() {
  if (!game?.parts) return;
  const { root, field, others, pads, top } = game.parts, width = document.documentElement.clientWidth, narrow = width < 760, keysOn = padsOn() && game.sides.length < 2, corners = keysOn && !narrow && innerHeight < 560, many = game.rivals.length, tall = R.H - R.TOP, first = game.sides[0].stage.element;
  for (const [name, on] of Object.entries({ narrow, padded: keysOn, corners })) root.classList.toggle(name, on);
  const put = (place) => { if (many && others.parentNode !== place) place.append(others); root.classList.toggle("beside", place !== field); };
  const below = keysOn && !corners ? pads.offsetHeight + 8 : 4;
  if (narrow) {
    const belt = game.M.players[game.sides[0].p].pow.length ? 60 : 0, sized = () => {
      const high = root.clientHeight - top.offsetHeight - (many && others.parentNode === field ? others.offsetHeight + 6 : 0) - below - belt - 14, size = Math.floor(Math.max(10, Math.min(high / tall, (width - 16 - 30 - 82) / R.W)) * ratio()) / ratio(), far = Math.min(150, width - 16 - 30 - size * R.W);
      root.style.setProperty("--far", `${far}px`);
      for (const S of game.sides) S.stage.size(size);
      return { far, left: size * tall - first.querySelector(".line").offsetHeight - first.querySelector(".keep").offsetHeight - 96 };
    };
    put(many > 0 && many < 3 ? first.querySelector(".far") : field);
    for (const r of game.rivals) r.size(3.6);
    let { far, left } = sized(), each = Math.min((far - 16) / R.W, (left / many - 44) / tall);
    if (many && many < 3 && each < 3.4) { put(field); each = 3.6; sized(); }
    if (many && many < 3) for (const r of game.rivals) r.size(each);
    return lamps();
  }
  put(field);
  const high = root.clientHeight - top.offsetHeight - below - 44, wide = width - 16 - (corners ? 300 : 0), around = corners ? 186 : 278, size = Math.max(10, Math.min(high / tall, (wide / game.sides.length - around - (many && game.sides.length < 2 ? (corners ? 74 : 150) : 0)) / R.W, 54));
  for (const S of game.sides) S.stage.size(size);
  lamps();
  if (!many) return;
  const room = wide - game.sides.length * (size * R.W + around) - 50, [cols, each] = [1, 2, 3, 5].filter((n) => n <= many).map((n) => [n, Math.min(size * 0.82, (high / Math.ceil(many / n) - 62) / tall, (room / n - 26) / R.W)]).sort((a, b) => b[1] - a[1])[0];
  others.style.setProperty("--cols", cols);
  for (const r of game.rivals) r.size(Math.max(4, each));
}
window.addEventListener("resize", () => { if (game) fit(); });
window.addEventListener("themechange", () => { if (game) fit(); });

// --- Keys --------------------------------------------------------------------------------------------------------------------------
function act(S, action, down) {
  if (!game) return;
  if (action === "pause") { if (down) pause(); return; }
  if (action === "aim") { if (down) nextTarget(); return; }
  const n = ["p1", "p2", "p3", "p4"].indexOf(action);
  if (n >= 0) { if (down) usePower(S, n); return; }
  if (!down) return S.hand.release(action);
  if (!game.paused) S.hand.press(action);
}
const pressed = new Set();
window.addEventListener("keydown", (e) => {
  if (changing) {
    e.preventDefault();
    if (e.code !== "Escape") { const { who, action } = changing, other = ACTIONS.find((a) => keys[who][a] === e.code); if (other) keys[who][other] = keys[who][action]; keys[who][action] = e.code; write("keys." + who, keys[who]); }
    changing = null;
    return render();
  }
  if (!game || e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.("select, input")) return;
  if (e.code === "Escape" && !game.online) { e.preventDefault(); return pause(); }
  for (const S of game.sides) {
    const action = ACTIONS.find((a) => keys[S.who][a] === e.code);
    if (!action) continue;
    if (game.parts.veil.hidden) e.preventDefault(); // so that the page doesn't scroll, and buttons can still be used when they are there
    else if (action !== "pause") return;
    if (!pressed.has(e.code)) { pressed.add(e.code); document.activeElement?.blur?.(); act(S, action, true); }
    return;
  }
});
window.addEventListener("keyup", (e) => { pressed.delete(e.code); if (game) for (const S of game.sides) for (const a of ACTIONS) if (keys[S.who][a] === e.code) act(S, a, false); });
window.addEventListener("blur", () => { pressed.clear(); if (game) for (const S of game.sides) S.hand.letGo(); });

const PADS = { left: "M15 5l-8 7 8 7Z", right: "M9 5l8 7-8 7Z", down: "M5 9l7 8 7-8Z", drop: "M5 4l7 8 7-8ZM5 13l7 8 7-8Z", pocket: "M5 7h14v11a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3ZM8 3h8v3H8Z" };
const TURN = (way) => `<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round"${way < 0 ? ' transform="matrix(-1 0 0 1 24 0)"' : ""}><path d="M19 12a7 7 0 1 1-2.500-5.400"/><path d="M17.500 2.500v4.500H13"/></g></svg>`;
function pads() {
  const key = (action) => {
    const e = h("button", { type: "button", class: "pad " + action, "data-pad": action, "aria-label": T("k_" + action), svg: PADS[action] ? `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${PADS[action]}" fill="currentColor"/></svg>` : TURN(action === "turn" ? 1 : -1) });
    e.addEventListener("pointerdown", (x) => { x.preventDefault(); e.setPointerCapture?.(x.pointerId); e.classList.add("held"); act(game.sides[0], action, true); });
    for (const t of ["pointerup", "pointercancel", "lostpointercapture"]) e.addEventListener(t, () => { e.classList.remove("held"); if (game) act(game.sides[0], action, false); });
    e.addEventListener("contextmenu", (x) => x.preventDefault());
    return e;
  };
  return h("div", { class: "pads" }, ["left", "right", "back", "turn", "down", "pocket", "drop"].map(key));
}

// --- Screens ---------------------------------------------------------------------------------------------------------------------------
function playScreen() {
  const parts = { big: h("div", { class: "big", "aria-hidden": "true" }), event: h("div", { class: "event", role: "status", hidden: true }), rope: h("div", { class: "rope", hidden: true }, h("span", {}, T("ropeYou")), h("div", {}, h("i")), h("span", {}, T("ropeThem")), h("b")), clock: h("strong", { class: "clock" }), veil: h("div", { class: "veil", hidden: true }), others: h("div", { class: "others" }, game.rivals.map((r) => r.element)), pads: pads(), top: h("div", { class: "top" }) };
  parts.field = h("div", { class: "field" }, game.sides.map((S) => S.stage.element), game.rivals.length > 0 && parts.others);
  const button = (id, words, go, mark) => h("button", { type: "button", id, "aria-label": words, title: words, onclick: (e) => { e.currentTarget.blur(); go(); }, svg: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${mark}" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"/></svg>` });
  parts.root = h("div", { class: "play" + (game.sides.length > 1 ? " double" : "") }, h("p", { class: "notice lostbar", role: "status", hidden: true }, T("reconnecting")),
    parts.top, parts.field, parts.pads, parts.big, parts.veil);
  parts.top.append(...[game.online ? button("leave", T("leave"), () => { if (confirm(T("leaveSure"))) net.send({ t: "leave" }); }, "M14 4H5v16h9M10 12h10M17 8l4 4-4 4") : button("pause", T("k_pause"), () => pause(), "M8 5v14M16 5v14"), parts.clock, parts.event, parts.rope,
      document.fullscreenEnabled && button("full", T("full"), () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => {})), "M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5")].filter(Boolean));
  game.parts = parts;
  return [parts.root];
}
function render() {
  if (game) { app.replaceChildren(...playScreen()); document.title = `${T("title")} - Sam's Games`; fit(); game.event = null; veil(); return; }
  document.title = `${T("title")} - Sam's Games`;
  const typed = [...app.querySelectorAll("input[type=text]")].map((i) => [i.id, i.value]), y = scrollY;
  const top = [net.state === "lost" && h("p", { class: "notice", role: "status" }, T("reconnecting")), notice && h("p", { class: "notice", role: "alert" }, T("errors")[notice] ?? T("errors").other)].filter(Boolean);
  !room && tab === "online" && net.state !== "elsewhere" ? lobby.start() : lobby.stop();
  app.replaceChildren(...top, ...(net.state === "elsewhere" ? [h("div", { class: "panel" }, h("p", {}, T("elsewhere")), h("button", { class: "main", onclick: () => { net.state = "idle"; net.connect(); } }, T("useHere")))] : room ? waitingRoom() : menu()), guide());
  for (const [key, value] of typed) if (document.getElementById(key)) document.getElementById(key).value = value;
  scrollTo(0, y);
}
const radio = (id, label, list, now, pick, off) => h("div", { class: "choice" }, h("span", { id: "c-" + id }, label), h("div", { class: "options", role: "radiogroup", "aria-labelledby": "c-" + id }, list.map(([value, words]) => h("button", { type: "button", role: "radio", "aria-checked": String(value === now), disabled: off, "data-choice": `${id}:${value}`, onclick: () => pick(value) }, words))));
const check = (id, label, on, change, off) => h("label", { class: "check" }, h("input", { type: "checkbox", id, checked: on, disabled: off, onchange: (e) => change(e.target.checked) }), h("span", {}, label));
const fold = (id, label, ...inside) => h("details", { id, open: !!opened[id], ontoggle: (e) => { opened[id] = e.target.open; } }, h("summary", {}, label), ...inside);
// The rules of a match. change(options): what is different.
function rulesPanel(o, change, { off = false, players = 2 } = {}) {
  const style = R.styleOf(o), one = (k, list = R.OPTIONS[k]) => radio(k, T(k), [...list].sort((a, b) => (typeof a === "number" ? a - b : 0)).map((v) => [v, typeof v === "number" ? String(v) : T(`${k}_${v}`)]), o[k], (v) => change({ [k]: v }), off), yes = (k) => check("r-" + k, T(k), o[k], (v) => change({ [k]: v }), off);
  return [h("div", { class: "styles", role: "radiogroup", "aria-label": T("style") }, Object.keys(R.STYLES).map((s) => h("button", { type: "button", role: "radio", "aria-checked": String(style === s), disabled: off, "data-style": s, onclick: () => change(R.STYLES[s]) }, h("strong", {}, T(s)[0]), h("small", {}, T(s)[1])))), !style && h("p", { class: "muted", id: "ownrules" }, T("own")),
    fold("morerules", T("more"), one("goal"), one("pieces"), one("wins"), o.goal === "points" && one("minutes"), yes("powers"), yes("events"), players > 3 && o.goal !== "rope" && yes("teams"), o.goal === "points" && yes("help"))];
}
function kitPanel(which, title = T("yourPowers"), alone = false) {
  const kit = kits[which], save = (list) => { kits[which] = list; if (list.length >= R.FEWEST) { write({ one: "kit", two: "kit2", solo: "kit.solo" }[which], list); if (which === "one" && room) net.send({ t: "powers", powers: list }); } render(); };
  const card = (k, go, state) => h(go ? "button" : "div", { type: go && "button", class: `card ${R.POWERS[k].group}`, "data-card": k, "aria-pressed": state?.on !== undefined ? String(state.on) : undefined, disabled: state?.off, onclick: go }, h("i", { svg: icon(k) }), h("strong", {}, powerName(k)), h("span", { class: "cost", "aria-label": T("budget", R.POWERS[k].cost, R.BUDGET) }, "●".repeat(R.POWERS[k].cost)), h("small", {}, powerAbout(k)), h("em", {}, R.POWERS[k].passive ? T("byItself") : T("seconds", R.POWERS[k].cool)));
  const used = R.weigh(kit);
  if (picking !== which) return h("div", { class: "panel kit", "data-kit": which }, h("div", { class: "row spread" }, h("h2", {}, title), h("button", { type: "button", class: "changekit", onclick: () => { picking = which; render(); } }, T("change"))), h("div", { class: "cards few" }, kit.map((k) => card(k))));
  return h("div", { class: "panel kit open", "data-kit": which }, h("div", { class: "row spread sticky" }, h("div", {}, h("h2", {}, title), h("p", { class: "muted" }, T("pickSome"))), h("div", { class: "row" }, h("strong", { class: "budget" }, T("budget", used, R.BUDGET)), h("button", { type: "button", id: "surprise", onclick: () => save(R.anyLoadout(Math.random, alone)) }, T("surprise")), h("button", { type: "button", class: "main", id: "kitdone", disabled: kit.length < R.FEWEST, onclick: () => { picking = null; render(); } }, T("done")))),
    R.GROUPS.map((g) => { const list = Object.keys(R.POWERS).filter((k) => R.POWERS[k].group === g && (!alone || R.POWERS[k].alone)); return list.length > 0 && [h("h3", {}, T("group_" + g)), h("div", { class: "cards" }, list.map((k) => { const on = kit.includes(k); return card(k, () => save(on ? kit.filter((x) => x !== k) : [...kit, k]), { on, off: !on && (kit.length >= R.MOST || used + R.POWERS[k].cost > R.BUDGET) }); }))]; }));
}
const LEVELS = ["easy", "medium", "hard", "wild"], keep = () => write("setup", setup);
const startButton = (id, go, words = T("start")) => h("button", { type: "button", class: "main start", id, onclick: go }, words);
const SCREENS = {
  computer: () => [h("div", { class: "panel" }, h("h2", {}, T("style")), rulesPanel(setup.options, (x) => { setup.options = R.clean({ ...setup.options, ...x }); keep(); render(); }, { players: setup.rivals + 1 }),
    radio("level", T("level"), LEVELS.map((l) => [l, T(l)]), setup.level, (v) => { setup.level = v; keep(); render(); }), radio("rivals", T("rivals"), [1, 2, 3, 4, 5].map((n) => [n, String(n)]), setup.rivals, (v) => { setup.rivals = v; keep(); render(); }), startButton("start", startComputer)),
  setup.options.powers ? kitPanel("one") : h("p", { class: "muted" }, T("noPowers"))],
  daily: () => {
    const day = read("daily." + today(), null);
    return [h("div", { class: "panel daily" }, h("div", { class: "portrait", svg: PICTURES.daily() }), h("div", {}, h("h2", {}, `${T("daily")} · ${today()}`), h("p", { class: "muted" }, T("dailyAbout")), h("div", { class: "row kitrow" }, dailyKit().map((k) => h("span", { class: "chip " + R.POWERS[k].group, title: powerAbout(k) }, h("i", { svg: icon(k) }), powerName(k)))), day !== null && h("p", { id: "dailybest" }, T("dailyBest", day)), h("div", { class: "row" }, startButton("daily", startDaily, T("play")), day !== null && h("button", { type: "button", onclick: () => copy(`${T("dailyShare", today(), day)}\n${location.origin}/arcade/rowdy/?play=daily`, "daily") }, T(copied === "daily" ? "shared" : "share")))))];
  },
  solo: () => {
    const best = (g) => { const v = read("best." + g, null); return v === null ? T("noBest") : T("best", g === "race" ? clock(v, 2) : v); };
    return [h("div", { class: "solos" }, ["endless", "race", "timed"].map((g) => h("div", { class: "panel" }, h("h2", {}, T(g)[0]), h("p", { class: "muted" }, T(g)[1]), h("p", {}, best(g)), startButton(g, () => startSolo(g))))), check("solopowers", T("soloPowers"), setup.soloPowers !== false, (v) => { setup.soloPowers = v; keep(); render(); }), setup.soloPowers !== false && kitPanel("solo", T("yourPowers"), true)];
  },
  ladder: () => { const won = read("ladder", 0); return [h("p", { class: "muted" }, T("ladderAbout")), h("ol", { class: "ladder" }, BOSSES.map((b, n) => h("li", { class: `panel${n > won ? " shut" : ""}${n < won ? " beaten" : ""}`, "data-boss": b.id }, h("div", { class: "portrait", svg: bossPicture(n) }), h("div", {}, h("strong", {}, `${n + 1}. ${bossName(b)}`), h("small", {}, `${T(b.level)} · ${BOSS_WORDS[lang][b.id][1]}`), h("span", { class: "row kitrow" }, (b.powers ?? kits.one).map((k) => h("span", { class: "chip " + R.POWERS[k].group, title: powerAbout(k) }, h("i", { svg: icon(k) }), powerName(k))))), n > won ? h("small", { class: "muted" }, T("beat", bossName(BOSSES[n - 1]))) : h("button", { type: "button", class: n === won ? "main" : "", id: "boss-" + b.id, onclick: () => startBoss(n) }, n < won ? `★ ${T("fight")}` : T("fight"))))), kitPanel("one")]; },
  same: () => [h("div", { class: "panel" }, h("p", { class: "muted" }, T("sameAbout")), rulesPanel(setup.options, (x) => { setup.options = R.clean({ ...setup.options, ...x }); keep(); render(); }), startButton("start", startSame)), setup.options.powers && [kitPanel("one", `${T("p1")} · ${T("powers")}`), kitPanel("two", `${T("p2")} · ${T("powers")}`)]],
  online: () => [h("div", { class: "panel" }, h("h2", {}, T("onlineTitle")), h("p", { class: "muted" }, T("onlineAbout")), h("label", {}, h("span", {}, T("yourName")), h("input", { type: "text", id: "name", maxlength: 16, autocomplete: "nickname", value: savedName() })),
    h("div", { class: "two" }, h("form", { id: "joinform", onsubmit: (e) => { e.preventDefault(); enter(document.getElementById("code").value.trim().toUpperCase(), typedName()); } }, h("label", {}, h("span", {}, T("code")), h("input", { type: "text", id: "code", maxlength: 5, autocomplete: "off", autocapitalize: "characters", spellcheck: "false", value: code })), h("button", { class: code ? "main" : "" }, T("join"))),
      h("div", {}, h("button", { type: "button", id: "create", class: code ? "" : "main", onclick: () => { const name = typedName(); if (!name) { notice = "bad_name"; return render(); } notice = ""; net.connect({ t: "create", kind: "rowdy", name, options: { ...setup.options, level: setup.level }, size: 2 }); } }, T("create"))))), lobby.element, kitPanel("one")],
};
function menu() {
  const last = store.get("last");
  return [h("h1", {}, T("title")), h("p", { class: "muted" }, T("intro")), last && store.get("seat." + last) && h("p", {}, h("button", { id: "back", class: "main", onclick: () => { code = last; net.connect({ t: "rejoin", code: last, token: store.get("seat." + last) }); } }, T("back", last))),
    h("div", { class: "family plays", role: "tablist" }, TABS.map((t) => h("button", { type: "button", role: "tab", "aria-selected": String(t === tab), "data-tab": t, onclick: () => { tab = t; picking = null; notice = ""; store.set("tab", t); render(); } }, h("span", { class: "picture", svg: PICTURES[TAB_PICTURES[t] ?? t]() }), h("strong", {}, T("tab" + t[0].toUpperCase() + t.slice(1))), h("small", {}, T("t_" + t))))), ...SCREENS[tab]().flat(2).filter(Boolean), settings()].filter(Boolean);
}
function waitingRoom() {
  const host = room.host === room.you, send = (x) => net.send({ t: "setup", ...x }), least = room.seats.length, ready = Math.max(room.size, least) > 1;
  return [h("div", { class: "panel" }, h("span", { class: "muted" }, T("code")), h("div", { class: "bigcode", id: "roomcode" }, room.code), h("h2", {}, `${T("players")} ${room.seats.length}/${R.MAX}`),
    h("ul", { class: "sitting" }, room.seats.map((s, i) => h("li", {}, h("strong", {}, s.name), h("span", { class: "muted" }, [i === room.host && T("host"), i === room.you && T("you"), !s.online && T("offline")].filter(Boolean).map((x) => ` · ${x}`).join("")), room.options.powers && h("span", { class: "marks" }, (room.kits[i] ?? []).map((k) => h("i", { class: R.POWERS[k].group, title: powerName(k), svg: icon(k) })))))),
    openSwitch(room, net.send), h("div", { class: "row" }, host && h("button", { class: "main", id: "startmatch", disabled: !ready, onclick: () => net.send({ t: "start" }) }, T("startMatch")), h("button", { onclick: () => copy(`${location.origin}${location.pathname}#${room.code}`, "link") }, T(copied === "link" ? "copied" : "invite")), h("button", { id: "leave", onclick: () => net.send({ t: "leave" }) }, T("leave"))), !host && h("p", { class: "muted" }, T("waitHost", room.seats[room.host].name))),
  h("div", { class: "panel" }, radio("size", T("size"), [2, 3, 4, 5, 6].map((n) => [n, String(n)]), Math.max(room.size, least), (v) => send({ size: v }), !host), rulesPanel(room.options, (x) => send({ options: { ...room.options, ...x } }), { off: !host, players: Math.max(room.size, least) }), Math.max(room.size, least) > least && radio("level", T("level"), LEVELS.map((l) => [l, T(l)]), room.options.level, (v) => send({ options: { ...room.options, level: v } }), !host)),
  room.options.powers ? kitPanel("one") : h("p", { class: "muted" }, T("noPowers")), settings()].flat(2).filter(Boolean);
}
function settings() {
  const save = () => { write("controls", controls); render(); }, sets = tab === "same" && !room ? ["left", "right"] : ["one"], slide = (id, label, low, high, k) => h("label", { class: "slide" }, h("span", {}, label), h("input", { type: "range", id, min: low, max: high, step: 5, value: controls[k], oninput: (e) => { controls[k] = +e.target.value; text(e.target.nextSibling, T("ms", controls[k])); write("controls", controls); } }), h("output", {}, T("ms", controls[k])));
  return h("div", { class: "panel" }, fold("controls", T("settings"), h("p", { class: "muted" }, T("keyHelp")), sets.map((who) => [sets.length > 1 && h("h3", {}, T(who === "left" ? "p1" : "p2")), h("div", { class: "keys" }, ACTIONS.filter((a) => a !== "pause" || who !== "right").map((a) => h("button", { type: "button", "data-key": `${who}:${a}`, class: changing?.who === who && changing.action === a ? "main" : "", onclick: () => { changing = { who, action: a }; render(); } }, h("span", {}, T("k_" + a)), h("kbd", {}, changing?.who === who && changing.action === a ? T("pressKey") : keyName(keys[who][a])))))]),
    h("button", { type: "button", id: "resetkeys", onclick: () => { for (const who of sets) { store.set("keys." + who, null); keys[who] = { ...KEYS[who] }; } changing = null; Object.assign(controls, { wait: 150, each: 35 }); save(); } }, T("reset")), slide("wait", T("repeatWait"), 60, 300, "wait"), slide("each", T("repeatEach"), 0, 120, "each"),
    radio("pads", T("pads"), ["auto", "on", "off"].map((v) => [v, T("pads_" + v)]), controls.pads, (v) => { controls.pads = v; save(); }), check("slides", T("slides"), controls.slides, (v) => { controls.slides = v; save(); })));
}
function guide() {
  return h("div", { class: "panel" }, fold("guide", T("rules"), h("ul", {}, T("how").map((x) => h("li", {}, x))), h("h3", {}, T("events")), h("ul", { class: "events" }, R.EVENTS.map((k) => h("li", {}, h("i", { svg: icon(k) }), h("span", {}, h("strong", {}, EVENT_WORDS[lang][k][0]), " ", EVENT_WORDS[lang][k][1])))), h("p", { class: "muted" }, T("credits"))));
}

document.body.append(sky);
window.addEventListener("langchange", () => { lang = I18N.lang; if (game) { const g = game; for (const S of g.sides) S.stage.relabel(); } render(); });
window.addEventListener("hashchange", () => { const c = codeFromLink(); if (c && c !== room?.code) location.reload(); });
if (code) tab = "online";
render();
const sent = sessionStorage.getItem("arcade.enter");
sessionStorage.removeItem("arcade.enter");
if (code && store.get("seat." + code)) net.connect({ t: "rejoin", code, token: store.get("seat." + code) });
else if (code && sent === code && savedName()) enter(code, savedName());
window.Rowdy = { get game() { return game; }, rules: R }; // for the tests
