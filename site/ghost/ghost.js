// The page of The 2 A.M. Ghost: menu, waiting room, the table for the ghost and for the investigators, and the
// ending. The game runs on the server, even alone, and this draws what it sends: see view() in rules.js.
import { codeFromLink, connection, h, storage } from "/assets/client.js";
import { openLobby, openSwitch } from "/assets/lobby.js";
import { CASES, GROUPS, caseName, idea } from "./names.js";
import * as rules from "./rules.js";
import { TEXT, TITLE } from "./words.js";

const app = document.getElementById("app"), store = storage("ghost."), { STAGES } = rules, still = matchMedia("(prefers-reduced-motion: reduce)");
let lang = I18N.lang, room = null, code = codeFromLink(), notice = "", copied = "", tonight = null, starting = null;
let wish = { as: "any", mode: "classic", level: "normal", size: 4, ...JSON.parse(store.get("wish") ?? "{}") };
let focus = null, chosen = new Set(), glow = null, glowing = false, viewing = null, talking = false, tab = "line", words = [], read = 0, toast = null, group = null, before = null, ahead = Infinity, ticking = null, finger = false, waiting = false;
const seen = new Map(), images = new Map(); // when each dream was first shown, and the pictures on the page

const T = (key, ...args) => TEXT[lang][key].replace(/\{(\d)\}/g, (_, i) => args[i]).replace("あなたさん", "あなた");
const savedName = () => store.get("name") ?? storage("poker.").get("name") ?? storage("boards.").get("name") ?? storage("cards.").get("name") ?? "";
const say = (m) => net.send({ t: "do", ...m });
const net = connection("/ghost/ws", { message: receive, lost: () => render() });
const lobby = openLobby("/ghost/ws", {
  describe: (r) => `${T(r.mode)} · ${T(r.level)}`,
  join(r) { const name = typedName(); if (name) return enter(r.code, name); notice = "bad_name"; render(); document.getElementById("name").focus(); },
});
const enter = (at, name) => { code = at; notice = ""; net.connect({ t: "join", code: at, name }); };

// --- Messages -----------------------------------------------------------------------------------------------
function receive(m) {
  if (m.t === "seat") {
    ahead = Infinity;
    code = m.code;
    store.set("seat." + code, m.token);
    store.set("last", code);
    net.remember({ t: "rejoin", code, token: m.token });
    history.replaceState(null, "", "#" + code);
  } else if (m.t === "bye") {
    if (m.why !== "elsewhere") return goHome();
    net.state = "elsewhere";
    render();
  } else if (m.t === "error") {
    starting = null;
    if (m.code === "no_room" || m.code === "no_seat") {
      store.set("seat." + code, null);
      if (store.get("last") === code) store.set("last", null);
      return goHome(m.code);
    }
    if (!room) net.close();
    notice = ["bad_target", "wrong_phase"].includes(m.code) ? "" : m.code;
    render();
  } else if (m.t === "room") {
    room = m;
    notice = "";
    if (starting && !m.game) { const go = starting; starting = null; return net.send({ t: "start", ...go }); }
    ahead = Math.min(ahead, Date.now() - m.now);
    if (m.game) { m.game.ends = m.game.deadline && m.game.deadline + ahead; settle(m.game); } else { before = null; images.clear(); }
    render();
    if (m.game) happened(m.game);
  }
}
function goHome(why = "") {
  net.close();
  if (room) { store.set("seat." + room.code, null); store.set("last", null); }
  room = before = viewing = focus = starting = null;
  talking = false;
  images.clear(); seen.clear(); chosen.clear();
  code = "";
  notice = why;
  history.replaceState(null, "", location.pathname);
  render();
}
// What follows from the news, before it is drawn.
function settle(g) {
  const old = before, me = g.you - 1, open = g.stage.map((s, i) => i).filter((i) => g.stage[i] < STAGES);
  if (!old || old.round !== g.round || old.phase !== g.phase) {
    if (old && g.phase !== old.phase) viewing = null;
    glow = null; glowing = false; group = null;
    chosen.clear();
    focus = me >= 0 && g.stage[me] < STAGES ? me : open[0] ?? Math.max(0, me);
  }
  if (g.you === 0 && g.phase === "play" && g.sent[focus]) focus = open.find((i) => !g.sent[i]) ?? focus;
  if (g.hand) { for (const x of chosen) if (!g.hand.includes(x)) chosen.delete(x); if (glow && !g.hand.includes(glow.pic)) glow = null; }
  if (focus >= g.n) focus = 0;
}
// Sounds, and a word when something needs attention.
function happened(g) {
  const old = before, news = g.talk.at(-1), dreams = g.dreams.flat().length, mine = g.you ? g.dreams[g.you - 1].length : 0;
  if (old) {
    if (g.phase === "play" && old.round !== g.round) { Sound.play("toll"); if (g.event) Sound.play("event", 900); }
    else if (g.phase === "result" && old.phase !== "result") Sound.play(g.results.some((r) => r.ok) ? "found" : "lose", 250);
    else if (g.phase === "done" && old.phase !== "done") Sound.play(g.over.won !== (g.accomplice === g.you - 1 && g.you > 0) ? "win" : "lose", 300);
    else if (dreams > old.dreams) { Sound.play("dream"); if (mine > old.mine) navigator.vibrate?.(40); }
    else if (g.phase !== old.phase) Sound.play("turn");
    if (news && news.id > old.talk && news.p !== g.you) {
      if (!talking && !beside()) { clearTimeout(toast?.timer); toast = { id: news.id, timer: setTimeout(() => { toast = null; render(); }, 6000) }; render(); }
      Sound.play("pen");
    }
  }
  before = { round: g.round, phase: g.phase, dreams, mine, talk: news?.id ?? old?.talk ?? 0 };
  if (talking || beside()) read = before.talk;
  if (g.phase === "done" && g.daily) remember(g);
  // Fetch the large pictures ahead, so that looking closer is quick.
  for (const d of (g.you ? g.dreams[focus] ?? [] : (g.hand ?? []).map((pic) => ({ pic })))) new Image().src = picture(g, d.pic);
}
const wide = () => innerWidth >= 1040, beside = () => wide() && room?.game?.phase === "play"; // whether talking has a column of its own

// --- Words -------------------------------------------------------------------------------------------------------
const folder = (g) => (g.night === "starter" ? "/ghost/starter/" : `/ghost/pictures/${g.night}/`);
const picture = (g, pic, small = false) => `${folder(g)}${small ? "s" : ""}${pic}.webp`;
const card = (g, s, c, small = false) => `${folder(g)}${small ? "s" : ""}c${s}-${c}.webp`;
const cardName = (g, s, c) => caseName(s, g.keys[s][g.board[s].indexOf(c)] ?? "", lang);
function nameOf(g, p) {
  if (p === g.you) return T("you");
  const who = g.people[p];
  return who.bot ? (p === 0 ? T("robotGhost") : T("robot", g.people.slice(1, p + 1).filter((x) => x.bot).length)) : who.name;
}
const spoken = (g, m) => (m.line ? TEXT[lang].lines[m.line] : m.emoji ? m.emoji : m.point !== undefined ? `👉 ${T("pointed")}` : m.words.map((w) => (w[0] === "#" ? `「${cardName(g, ...w.slice(1).split(":").map(Number))}」` : w[0] === "@" ? nameOf(g, +w[1]) : rules.JOIN.includes(w) ? TEXT[lang].join_[w] : idea(w, lang))).join(" "));
const signs = ["👻", "1", "2", "3", "4", "5", "6"];
const badge = (p) => h("i", { class: "badge", style: `--c: var(--p${p})` }, signs[p]);

// --- Pieces of the page ---------------------------------------------------------------------------------------------
// A picture's element is kept while the page is drawn again, so that it never blinks.
function image(src, alt, place) {
  const key = place + src;
  let e = images.get(key);
  if (!e) { e = h("img", { draggable: "false", decoding: "async" }); e.src = src; images.set(key, e); }
  e.alt = alt;
  return e;
}
const look = (d) => {
  if (!d.look) return {};
  if (!seen.has(d.pic + d.look)) seen.set(d.pic + d.look, Date.now());
  return { class: ` look-${d.look}`, style: `animation-delay: -${Date.now() - seen.get(d.pic + d.look)}ms` };
};
const spots = (g, d) => [d.glow && h("span", { class: "glow", style: `left: ${d.glow[0] * 100}%; top: ${(d.look === "upside" ? 1 - d.glow[1] : d.glow[1]) * 100}%` }),
  ...Object.entries(g.marks).filter(([, m]) => m.pic === d.pic).map(([p, m]) => h("span", { class: "mark", style: `left: ${m.x * 100}%; top: ${m.y * 100}%; --c: var(--p${p})` }, signs[p]))];
function dream(g, d, k, { place, list, large = false, extra = "", onclick, pressed } = {}) {
  const l = look(d), fresh = !seen.has("new" + place + d.pic);
  if (fresh) seen.set("new" + place + d.pic, 1);
  const inner = [h("span", { class: "sheet" + (l.class ?? ""), style: l.style }, image(picture(g, d.pic, !large), `${T("dreams")} ${k + 1}`, place)), spots(g, d), d.forged && h("small", { class: "false" }, T("forged"))];
  return h("button", { class: `pic${extra}${d.round === g.round && g.phase === "play" ? " now" : ""}${fresh && !still.matches ? " arrive" : ""}`, "data-k": `${place}${d.pic}`, "data-pic": d.pic, "aria-pressed": pressed === undefined ? undefined : String(pressed), "aria-label": `${T("dreams")} ${k + 1}`, onclick: onclick ?? (() => { viewing = { list, at: k }; render(); }) }, inner);
}
const zoom = (open) => h("button", { class: "zoom", "aria-label": T("look"), onclick: (e) => { e.stopPropagation(); open(); render(); } }, "🔍");
function suspectCard(g, s, c, { place, extra = "", onclick, disabled, pressed, tokens = [], plain = false } = {}) {
  const name = cardName(g, s, c);
  return h("div", { class: "card" + extra, "data-card": `${s}:${c}` }, h(onclick ? "button" : "div", { class: "face", "data-k": `${place}${s}:${c}`, disabled, "aria-pressed": pressed === undefined ? undefined : String(pressed), onclick }, image(card(g, s, c, true), "", place), h("span", { class: "name" }, name), tokens.length > 0 && h("span", { class: "tokens" }, tokens.map(badge))),
    !plain && zoom(() => { viewing = { card: [s, c] }; }));
}
const choices = (id, label, list, now, pick, disabled = false) => h("div", { class: "choice" }, h("span", { id }, label), h("div", { class: "options", role: "radiogroup", "aria-labelledby": id }, list.map(([value, text]) => h("button", { role: "radio", "aria-checked": String(value === now), disabled, "data-k": `${id}:${value}`, "data-choice": `${id}:${value}`, onclick: () => pick(value) }, text))));
const stageWord = (s) => T(["suspect", "place", "object"][s]), ask = (s) => T(["findS", "findP", "findO"][s]);

// --- The table --------------------------------------------------------------------------------------------------------
function people(g) {
  const busy = new Set(g.phase === "result" ? g.people.flatMap((_, p) => (g.went.includes(p) ? [] : [p])) : []);
  return h("div", { class: "people", role: "group", "aria-label": T("players") }, g.people.map((who, p) => {
    const i = p - 1, done = i >= 0 && g.stage[i] >= STAGES, on = i >= 0 && i === focus && g.phase === "play";
    const state = i < 0 ? (g.phase === "play" && g.sent.some((x, j) => !x && g.stage[j] < STAGES) ? "…" : "") : g.phase === "play" ? (done ? "★" : g.ready[i] ? "✓" : g.guess[i].length ? "?" : g.sent[i] ? "" : "…") : busy.has(p) ? "…" : "";
    return h(i >= 0 && g.phase === "play" ? "button" : "div", { class: `who${on ? " on" : ""}${p === g.you ? " me" : ""}`, "data-k": "who" + p, "data-place": p, "aria-pressed": i >= 0 && g.phase === "play" ? String(on) : undefined, onclick: i >= 0 && g.phase === "play" ? () => { focus = i; chosen.clear(); glow = null; render(); } : undefined },
      badge(p), h("span", { class: "label" }, h("b", {}, nameOf(g, p)), h("small", {}, i < 0 ? T("ghost") : h("span", { class: "dots", role: "img", "aria-label": `${g.stage[i]}/3` }, [0, 1, 2].map((s) => h("i", { class: s < g.stage[i] ? "on" : s === g.stage[i] ? "here" : "" }))), !who.bot && p !== g.you && (who.gone || !who.online) && ` ${T(who.gone ? "left" : "offline")}`, g.accomplice === i && i >= 0 && " 🎭")), h("span", { class: "state" }, state));
  }));
}
function top(g) {
  const left = rules.ROUNDS - g.round;
  return h("div", { class: "top" }, h("div", { class: "hours", role: "img", "aria-label": T("round", g.round, rules.ROUNDS) }, Array.from({ length: rules.ROUNDS }, (_, i) => h("i", { class: i < left ? "lit" : i === left ? "low" : "out" }))),
    h("span", { class: "muted" }, T("round", g.round, rules.ROUNDS)), h("span", { class: "grow" }), g.you > 0 && g.n > 2 && g.phase !== "done" && h("span", { class: "muted", title: T("hunchAbout") }, T("insight", g.insight[g.you - 1])), h("button", { id: "leave", onclick: leave }, T(room.seats.length > 1 ? "leave" : "menu")));
}
const happening = (g) => g.phase === "play" && g.event && h("p", { class: "event", role: "status", "data-event": g.event }, h("strong", {}, TEXT[lang].events[g.event][0]), " ", TEXT[lang].events[g.event][1]);
const columns = (n) => (n <= 4 ? 2 : n <= 9 ? 3 : 4);

function dreamsOf(g, i, place = "d") {
  const list = g.dreams[i];
  return h("div", { class: "dreams", id: "dreams" }, list.length ? list.map((d, k) => dream(g, d, k, { place, list })) : h("p", { class: "muted empty" }, T(g.crossing ? "crossing" : "noDreams")));
}
// The cards this investigator can still choose from.
function cards(g, i, { pick = null, right = null, place = "c" } = {}) {
  const s = Math.min(g.stage[i], STAGES - 1), all = g.board[s].filter((c) => !g.gone.includes(`${s}:${c}`));
  return h("div", { class: "cards", style: `--n: ${columns(all.length)}; --r: ${Math.ceil(all.length / columns(all.length))}` }, all.map((c) => {
    const out = g.tried[i].includes(c), by = g.stage.flatMap((x, j) => (x === s && j !== i && g.guess[j].includes(c) ? [j + 1] : []));
    return suspectCard(g, s, c, { place, extra: `${out ? " out" : ""}${c === right ? " right" : ""}${g.guess[i].includes(c) ? " chosen" : ""}`, onclick: pick && !out ? () => pick(c) : undefined, pressed: pick ? g.guess[i].includes(c) : undefined, tokens: [...(g.guess[i].includes(c) && !pick ? [i + 1] : []), ...by] });
  }));
}
function playing(g) {
  return g.you === 0 ? haunting(g) : investigating(g);
}
function investigating(g) {
  const me = g.you - 1, i = focus, mine = i === me, s = g.stage[i], done = s >= STAGES, traitor = g.accomplice === me;
  const left = [h("h2", {}, mine ? T("yourDreams") : T("dreamsOf", nameOf(g, i + 1))), done ? h("p", { class: "muted" }, mine ? T("finished") : "★★★") : dreamsOf(g, i), traitor && !mine && !done && forging(g, i)];
  const right = done ? [] : [h("h2", {}, mine ? ask(s) : stageWord(s)), cards(g, i, mine && rules.shown({ ...g, held: g.crossing }, me) ? { pick: (card) => say({ act: "guess", card }) } : {})];
  return [people(g), g.mode === "accomplice" && (traitor || g.round === 1) && h("p", { class: "secret" }, `🎭 ${traitor ? T("forgeAbout", g.forge.left) : T("notAccomplice")}`), happening(g), h("div", { class: "desk" }, h("section", { class: "left" }, left), h("section", { class: "right" }, right), wide() && h("section", { class: "chat" }, chat(g))), foot(g, actions(g, mine, i))];
}
function actions(g, mine, i) {
  const me = g.you - 1;
  if (!mine && g.stage[i] < STAGES && g.guess[i].length && g.n > 2 && g.phase === "play") {
    const now = g.hunch[me][i], press = (yes) => say({ act: "hunch", to: i, yes: now === yes ? null : yes }), can = g.tokens[me] > 0 || now !== undefined;
    return [h("span", { class: "asks" }, T("hunch", nameOf(g, i + 1)), h("small", {}, T("hunches", g.tokens[me]))), h("button", { class: "yes", "aria-pressed": String(now === true), disabled: !can, "data-k": "yes", onclick: () => press(true) }, T("yes")), h("button", { class: "no", "aria-pressed": String(now === false), disabled: !can, "data-k": "no", onclick: () => press(false) }, T("no"))];
  }
  if (g.stage[me] >= STAGES) return [h("span", { class: "asks" }, T("waitAll"))];
  if (!mine) return [h("span", { class: "asks" }, g.ready[me] ? T("waitAll") : ""), h("button", { class: g.ready[me] ? "" : "main", onclick: () => { focus = me; render(); } }, T("yourDreams"))];
  const s = g.stage[me], now = g.guess[me];
  return [h("span", { class: "asks" }, g.ready[me] ? T("waitAll") : now.length ? T("yourChoice", now.map((c) => cardName(g, s, c)).join(" + ")) : T(g.event === "candles" ? "twoChoices" : "choose")), h("button", { id: "ready", "data-k": "ready", class: g.ready[me] ? "" : "main", disabled: !now.length, onclick: () => say({ act: "ready", on: !g.ready[me] }) }, T(g.ready[me] ? "notReady" : "ready"))];
}
function forging(g, to) {
  const f = g.forge;
  if (!f.left || f.done) return h("p", { class: "secret" }, T(f.left ? "forgeDone" : "forgeNone"));
  return h("details", { class: "secret", id: "forge" }, h("summary", {}, T("forge")), h("div", { class: "dreams" }, f.hand.map((pic, k) => h("div", { class: "forgery" }, dream(g, { pic }, k, { place: "f", list: f.hand.map((x) => ({ pic: x })) }), h("button", { "data-forge": pic, onclick: () => say({ act: "forge", to, pic }) }, T("forgeTo", nameOf(g, to + 1)))))));
}
function haunting(g) {
  const i = focus, s = g.stage[i], done = s >= STAGES, sent = g.sent[i], who = nameOf(g, i + 1), all = g.stage.every((x, j) => x >= STAGES || g.sent[j]);
  const toggle = (x) => { chosen.has(x) ? chosen.delete(x) : chosen.size < rules.SEND_MOST && chosen.add(x); if (glow && !chosen.has(glow.pic)) glow = null; render(); };
  const hand = h("div", { class: "hand" }, g.hand.map((pic, k) => h("div", { class: "slot" }, dream(g, { pic, ...(glow?.pic === pic && { glow: [glow.x, glow.y] }) }, k, { place: "h", extra: chosen.has(pic) ? " picked" : "", pressed: chosen.has(pic), onclick: () => toggle(pic) }), zoom(() => { viewing = { list: g.hand.map((x) => ({ pic: x })), at: k, hand: true }; }))));
  return [people(g), happening(g), h("div", { class: "desk ghostly" },
    h("section", { class: "left" }, !done && h("div", { class: "answer" }, suspectCard(g, s, g.secret[i][s], { place: "n" }), h("h2", {}, `${T("target", who)}: `, h("strong", {}, cardName(g, s, g.secret[i][s])))), h("h2", {}, T("hand")), hand, h("div", { class: "row" }, h("button", { id: "swap", disabled: !chosen.size || !g.swaps, onclick: () => { say({ act: "swap", pics: [...chosen] }); chosen.clear(); } }, T("swap")), h("small", { class: "muted" }, T("swapsLeft", g.swaps)))),
    h("section", { class: "right" }, done ? h("p", {}, "★★★") : [h("h2", {}, `${T("target", who)}: ${cardName(g, s, g.secret[i][s])}`), cards(g, i, { right: g.secret[i][s], place: "t" }), g.dreams[i].length > 0 && [h("h2", {}, T("dreamsOf", who)), dreamsOf(g, i, "o")]]),
    wide() && h("section", { class: "chat" }, chat(g))),
  foot(g, [h("span", { class: "asks" }, all ? T("allSent") : sent ? `✓ ${T("sent")}` : chosen.size ? T("toWho", who) : T("pickPics", who)), !all && !done && !sent && h("button", { id: "send", class: "main", disabled: !chosen.size, onclick: () => { say({ act: "send", to: i, pics: [...chosen], ...(glow && { glow }) }); chosen.clear(); glow = null; } }, chosen.size ? T("sendN", chosen.size) : T("send"))])];
}
// The bar at the bottom: talking on the left, and what to do next on the right.
function foot(g, now = []) {
  const last = toast && g.talk.find((m) => m.id === toast.id), news = g.talk.filter((m) => m.id > read && m.p !== g.you).length;
  return h("div", { class: "foot" }, h("div", { class: "clock", "aria-hidden": "true" }, h("div")), last && !talking && h("button", { class: "toast", onclick: () => { talking = true; toast = null; render(); } }, badge(last.p), " ", spoken(g, last)),
    h("div", { class: "acts" }, !beside() && h("button", { id: "talk", "data-k": "talk", "aria-label": T("say"), onclick: () => { talking = true; toast = null; read = g.talk.at(-1)?.id ?? 0; render(); } }, "💬", news > 0 && h("b", { class: "news" }, String(news))), now));
}

// --- Talking ------------------------------------------------------------------------------------------------------------
function chat(g) {
  const may = rules.mayTalk(g, g.you);
  const log = h("ol", { class: "log", "data-scroll": "log", "aria-live": "polite" }, g.talk.length ? g.talk.map((m) => h("li", { class: m.emoji ? "big" : "" }, badge(m.p), h("span", {}, h("b", {}, nameOf(g, m.p)), " ", m.point !== undefined ? h("button", { class: "link", onclick: () => { const i = g.dreams.findIndex((l) => l.some((d) => d.pic === m.point)); if (i >= 0) { focus = i; viewing = { list: g.dreams[i], at: g.dreams[i].findIndex((d) => d.pic === m.point) }; talking = false; render(); } } }, spoken(g, m)) : spoken(g, m)))) : h("li", { class: "muted" }, T("nobody")));
  if (!may) return [h("h2", {}, T("say")), log, h("p", { class: "muted" }, T(g.you === 0 ? "silent" : "hush"))];
  const tabs = h("div", { class: "options", role: "tablist" }, [["line", "sayLines"], ["emoji", "sayEmoji"], ["word", "sayWords"]].map(([id, key]) => h("button", { role: "tab", "aria-selected": String(tab === id), "data-k": "tab" + id, "data-tab": id, onclick: () => { tab = id; render(); } }, T(key))));
  const send = (m) => { say({ act: "say", ...m }); if (!beside()) talking = false; render(); };
  const s = Math.min(g.stage[focus] ?? 0, STAGES - 1);
  const add = (w) => { if (words.length < 6) words.push(w); render(); };
  const chip = (w, text) => h("button", { class: "chip", "data-k": "w" + w, "data-word": w, onclick: () => add(w) }, text);
  const body = tab === "line" ? h("div", { class: "lines" }, rules.LINES.map((l) => h("button", { class: "chip", "data-line": l, onclick: () => send({ line: l }) }, TEXT[lang].lines[l])))
    : tab === "emoji" ? h("div", { class: "emoji" }, rules.EMOJI.map((e) => h("button", { "data-emoji": e, onclick: () => send({ emoji: e }) }, e)))
      : h("div", { class: "words" }, h("div", { class: "said" }, h("span", {}, words.length ? spoken(g, { words }) : "…"), h("button", { id: "clear", disabled: !words.length, onclick: () => { words = []; render(); } }, T("clear")), h("button", { id: "saysend", class: "main", disabled: !words.length, onclick: () => { const w = words; words = []; send({ words: w }); } }, T("saySend"))),
        h("div", { class: "pile", "data-scroll": "pile" }, h("div", {}, rules.JOIN.map((w) => chip(w, TEXT[lang].join_[w])), g.people.map((_, p) => p > 0 && chip("@" + p, nameOf(g, p)))), h("div", {}, g.board[s].map((c) => chip(`#${s}:${c}`, cardName(g, s, c)))), GROUPS.map((list) => h("div", {}, list.map((w) => chip(w, idea(w, lang)))))));
  return [h("h2", {}, T("say")), log, tabs, body];
}
const sheet = (g) => talking && !beside() && h("div", { class: "veil", onclick: (e) => { if (e.target === e.currentTarget) { talking = false; render(); } } }, h("div", { class: "sheetbox", role: "dialog", "aria-modal": "true", "aria-label": T("say") }, h("button", { class: "close", "data-k": "close", "aria-label": T("close"), onclick: () => { talking = false; render(); } }, "✕"), chat(g)));

// --- Looking closer --------------------------------------------------------------------------------------------------------
function viewer(g) {
  if (!viewing) return null;
  const shut = () => { viewing = null; glowing = false; render(); }, v = viewing;
  if (v.card) {
    const [s, c] = v.card, me = g.you - 1, can = g.phase === "play" && me >= 0 && focus === me && g.stage[me] === s && rules.shown({ ...g, held: g.crossing }, me) && !g.tried[me].includes(c);
    return box(shut, [h("div", { class: "big cardbig" }, image(card(g, s, c), cardName(g, s, c), "v")), h("h2", {}, cardName(g, s, c))], can && h("button", { class: "main", id: "pickthis", onclick: () => { if (!g.guess[me].includes(c)) say({ act: "guess", card: c }); shut(); } }, T("choose")));
  }
  v.at = Math.min(v.at, v.list.length - 1);
  if (v.at < 0) { viewing = null; return null; }
  const live = g.dreams.flat().find((d) => d.pic === v.list[v.at].pic), d = { ...v.list[v.at], ...live, ...(glow?.pic === v.list[v.at].pic && { glow: [glow.x, glow.y] }) }, l = look(d), may = live ? rules.mayTalk(g, g.you) && g.phase !== "done" : g.phase === "vote" && rules.mayTalk(g, g.you);
  const tap = (e) => {
    const r = e.currentTarget.getBoundingClientRect(), x = Math.min(1, Math.max(0, (e.clientX - r.x) / r.width)), y = Math.min(1, Math.max(0, (e.clientY - r.y) / r.height));
    if (v.hand) { if (!glowing) return; glow = { pic: d.pic, x, y }; glowing = false; chosen.add(d.pic); return render(); }
    if (may) say({ act: "point", pic: d.pic, x, y });
  };
  const step = (n) => () => { v.at = (v.at + n + v.list.length) % v.list.length; glowing = false; render(); };
  const big = h("div", { class: `big${may || glowing ? " aim" : ""}`, id: "big", "data-pic": d.pic, onclick: tap }, h("span", { class: "sheet" + (l.class ?? ""), style: l.style }, image(picture(g, d.pic), `${T("dreams")} ${v.at + 1}`, "v")), spots(g, d));
  return box(shut, [big, h("p", { class: "muted" }, v.hand ? (glowing ? T("touchAbout") : glow?.pic === d.pic ? T("glowing") : g.touched ? T("touched") : "") : g.marks[g.you]?.pic === d.pic ? T("pointing") : may ? T("tapPoint") : "")],
    [v.list.length > 1 && h("button", { class: "side prev", "data-k": "prev", "aria-label": "◀", onclick: step(-1) }, "◀"), v.hand && g.phase === "play" && !g.touched && h("button", { id: "glow", "data-k": "glow", "aria-pressed": String(glowing), onclick: () => { glowing = !glowing; render(); } }, `✨ ${T("touch")}`),
      v.hand && g.phase === "play" && h("button", { id: "pickthis", class: "main", onclick: () => { chosen.has(d.pic) ? chosen.delete(d.pic) : chosen.add(d.pic); if (glow && !chosen.has(glow.pic)) glow = null; shut(); } }, T(chosen.has(d.pic) ? "putBack" : "pickThis")), v.list.length > 1 && h("button", { class: "side next", "data-k": "next", "aria-label": "▶", onclick: step(1) }, "▶")]);
}
const box = (shut, body, buttons) => h("div", { class: "veil", onclick: (e) => { if (e.target === e.currentTarget) shut(); } }, h("div", { class: "viewer", role: "dialog", "aria-modal": "true", "aria-label": T("look") }, h("button", { class: "close", "data-k": "close", "aria-label": T("close"), onclick: shut }, "✕"), body, h("div", { class: "row centre" }, buttons)));

// --- Results and the ending ----------------------------------------------------------------------------------------------------
function results(g) {
  const went = g.went.includes(g.you);
  return [people(g), h("div", { class: "panel reveal" }, h("h2", {}, T("results", g.round)), h("ul", {}, g.results.map((r, i) => r.stage < STAGES && h("li", { class: r.ok ? "ok" : "bad", style: `--i: ${i}` }, h("span", { class: "pair" }, r.guess.map((c) => suspectCard(g, r.stage, c, { place: "r" + i, plain: true }))), h("div", {}, h("strong", {}, `${r.ok ? "✓" : "✗"} `, T(r.ok ? "found" : "wrong", nameOf(g, i + 1), r.guess.map((c) => cardName(g, r.stage, c)).join(" + "))), r.hits > 0 && h("small", {}, T("hunchRight", r.hits)))))),
    g.crossed && h("p", {}, T("crossedWere", ...g.crossed.map((i) => nameOf(g, i + 1)))), h("p", { class: "muted" }, T("roundsLeft", rules.ROUNDS - g.round))), foot(g, [h("span", { class: "asks" }, went ? T("waitAll") : ""), h("button", { id: "go", class: "main", disabled: went, onclick: () => say({ act: "go" }) }, T("goOn"))])];
}
function accusing(g) {
  const me = g.you - 1, now = g.accused[me];
  return [people(g), h("div", { class: "panel" }, h("h2", {}, T("accuseAsk")), h("p", { class: "muted" }, T("accuseAbout")), me >= 0 && h("div", { class: "options" }, g.stage.map((_, i) => i !== me && h("button", { "data-accuse": i, "aria-pressed": String(now === i), disabled: now !== null, onclick: () => say({ act: "accuse", who: i }) }, badge(i + 1), " ", nameOf(g, i + 1))), h("button", { "data-accuse": -1, "aria-pressed": String(now === -1), disabled: now !== null, onclick: () => say({ act: "accuse", who: -1 }) }, T("dontKnow")))), foot(g, [h("span", { class: "asks" }, me < 0 || now !== null ? T("waitAll") : "")])];
}
const last = (f) => f.pics.map((pic) => ({ pic, ...(pic === f.false && { forged: true }) }));
const trio = (g, cards3, place) => h("div", { class: "trio" }, cards3.map((c, s) => suspectCard(g, s, c, { place: place + s })));
function caughtLine(g) { return g.final?.caught === null || g.mode !== "accomplice" ? null : h("p", { class: "secret" }, g.final.caught ? T("caught", nameOf(g, g.accused.length && mostAccused(g) + 1)) : T("notCaught")); }
const mostAccused = (g) => { const n = g.accused.filter((x) => typeof x === "number" && x >= 0), by = (x) => n.filter((y) => y === x).length; return [...n].sort((a, b) => by(b) - by(a))[0] ?? 0; };
function ending(g) {
  const f = g.final;
  if (g.phase === "final" && g.you > 0) return [people(g), caughtLine(g), h("div", { class: "panel" }, h("h2", {}, T("finalWait"))), f.groups.map((t, k) => h("div", { class: "panel group" }, trio(g, t, "g" + k))), foot(g, [])];
  if (g.phase === "final") {
    const toggle = (x) => { chosen.has(x) ? chosen.delete(x) : chosen.size < 3 && chosen.add(x); render(); };
    return [people(g), caughtLine(g), h("h2", {}, T("finalGhost")), h("p", { class: "muted" }, T("finalPick")), h("div", { class: "groups" }, f.groups.map((t, k) => h("div", { class: `panel group${group === k ? " on" : ""}` }, trio(g, t, "g" + k), h("button", { class: group === k ? "main" : "", "data-group": k, "aria-pressed": String(group === k), onclick: () => { group = k; render(); } }, T("culprit"))))),
      h("h2", {}, T("hand")), h("div", { class: "hand" }, g.hand.map((pic, k) => h("div", { class: "slot" }, dream(g, { pic }, k, { place: "h", extra: chosen.has(pic) ? " picked" : "", pressed: chosen.has(pic), onclick: () => toggle(pic) }), zoom(() => { viewing = { list: g.hand.map((x) => ({ pic: x })), at: k, hand: true }; })))),
      foot(g, [h("button", { id: "swap", disabled: !chosen.size || !g.swaps, onclick: () => { say({ act: "swap", pics: [...chosen] }); chosen.clear(); } }, T("swap")), h("button", { id: "show", class: "main", disabled: group === null || chosen.size !== 3, onclick: () => say({ act: "show", group, pics: [...chosen] }) }, `${T("show")} ${chosen.size}/3`)])];
  }
  const me = g.you - 1, now = me >= 0 ? f.votes[me] : null, list = last(f);
  return [people(g), caughtLine(g), h("h2", {}, me >= 0 ? T("voteAsk") : T("allSent")), me >= 0 && g.n > 2 && h("p", { class: "muted" }, `${T("sees", f.pics.length)} ${f.pics.length < 3 ? T("seesMore") : ""}`), h("div", { class: "dreams", id: "last" }, list.map((d, k) => dream(g, d, k, { place: "l", list }))),
    h("div", { class: "groups" }, f.groups.map((t, k) => h("div", { class: `panel group${now === k || (me < 0 && f.culprit === k) ? " on" : ""}` }, trio(g, t, "g" + k), me >= 0 && h("button", { class: now === null ? "main" : "", "data-vote": k, disabled: now !== null, onclick: () => say({ act: "vote", group: k }) }, now === k ? `✓ ${T("vote")}` : T("vote"))))), foot(g, [h("span", { class: "asks" }, now !== null || me < 0 ? T(me < 0 ? "waitAll" : "voted") : "")])];
}
function over(g) {
  const o = g.over, f = g.final, traitor = g.mode === "accomplice" && nameOf(g, g.accomplice + 1), host = room.host === room.you;
  const why = o.why === "dawn" ? T("w_dawn", o.done, o.needed) : T("w_" + o.why), iWon = o.won !== (traitor && g.accomplice === g.you - 1);
  return [h("div", { class: `panel verdict ${iWon ? "won" : "lost"}` }, h("h1", {}, T(o.won ? "won" : "lost")), h("p", {}, why), traitor && h("p", { class: "secret" }, `🎭 ${o.won ? T("traitorWas", traitor) : T("traitorWon", traitor)}`),
    f?.culprit !== null && f && [h("div", { class: "group on" }, trio(g, f.groups[f.culprit], "w")), h("div", { class: "dreams" }, last(f).map((d, k) => dream(g, d, k, { place: "w", list: last(f) }))), h("p", { class: "muted" }, T("votes", `${o.count[f.culprit]}/${o.count.reduce((a, b) => a + b, 0)}`))],
    h("div", { class: "row centre" }, g.daily && h("button", { id: "shareresult", onclick: () => copy(result(g), "result") }, T(copied === "result" ? "copied" : "shareResult")), host && h("button", { class: "main", id: "again", onclick: () => net.send({ t: "start", daily: g.daily }) }, T("again")), host && room.seats.length > 1 && h("button", { id: "lobby", onclick: () => net.send({ t: "lobby" }) }, T("lobby")), h("button", { id: "leave", onclick: leave }, T(room.seats.length > 1 ? "leave" : "menu")))),
  h("h2", {}, T("album")), g.album.map((pages, i) => h("div", { class: "panel album" }, h("h3", {}, badge(i + 1), " ", nameOf(g, i + 1)), [0, 1, 2].map((s) => { const page = pages[s]; return (page || s <= g.stage[i]) && s < STAGES && page && h("div", { class: "page" }, suspectCard(g, s, g.secret[i][s], { place: `a${i}` }), h("div", { class: "dreams" }, page.dreams.map((d, k) => h("figure", {}, dream(g, { ...d, look: undefined }, k, { place: `a${i}${s}`, list: page.dreams }), g.meant?.[i]?.[s]?.[k]?.length > 0 && h("figcaption", {}, g.meant[i][s][k].map((t) => idea(t, lang)).join(" · ")))), h("small", { class: "muted" }, page.tries.map((t) => (t.ok ? "✓" : "✗")).join(" ") || T("never")))); }))), room.seats.length > 1 && foot(g, [])];
}

// --- Tonight's case ---------------------------------------------------------------------------------------------------------------
const marks = (g) => ["🕵️", "🏠", "🗝️"].map((sign, s) => sign + (g.album[0][s]?.tries.map((t) => (t.ok ? "✅" : "❌")).join("") || "➖")).join(" ") + ` 👻${g.final ? (g.over.won ? "✅" : "❌") : "➖"}`;
const result = (g) => T("share_", TITLE[lang], g.night, `${marks(g)}\n${location.origin}/ghost/`);
function remember(g) { const was = store.get("day." + g.night); if (!was || (!JSON.parse(was).won && g.over.won)) store.set("day." + g.night, JSON.stringify({ won: g.over.won, rounds: g.round, marks: marks(g) })); }
async function copy(text, what) {
  try { await navigator.clipboard.writeText(text); copied = what; } catch { window.prompt(T("share"), text); }
  render();
  setTimeout(() => { copied = ""; render(); }, 2000);
}

// --- Menu and waiting room ------------------------------------------------------------------------------------------------------------
function typedName() {
  const value = document.getElementById("name")?.value.trim();
  if (value) store.set("name", value);
  return value;
}
const setWish = (x) => { wish = { ...wish, ...x }; if (wish.mode === "accomplice" && wish.size < 4) wish.size = 4; store.set("wish", JSON.stringify(wish)); render(); };
const settings = (o, size, change, off) => [choices("mode", T("mode"), rules.MODES.map((m) => [m, T(m)]), o.mode, (mode) => change({ mode }), off), h("p", { class: "muted" }, T("a_" + o.mode)),
  choices("level", T("level"), rules.LEVELS.map((l) => [l, T(l)]), o.level, (level) => change({ level }), off), choices("size", T("players"), (o.mode === "accomplice" ? [4, 5, 6, 7] : [2, 3, 4, 5, 6, 7]).map((n) => [n, String(n)]), size, (n) => change({ size: n }), off)];
function alone(extra, go) { // playing alone is a room of its own that starts at once
  starting = go;
  notice = "";
  const name = document.getElementById("name")?.value.trim() || savedName() || T("you");
  net.connect({ t: "create", name: [...name].slice(0, 16).join(""), ...extra });
  render();
}
function menu() {
  const last = store.get("last"), day = tonight && JSON.parse(store.get("day." + tonight.night) ?? "null");
  const teasers = h("div", { class: "teasers", "aria-hidden": "true" }, (tonight?.show ?? []).map((src) => image(src, "", "m")));
  const daily = h("div", { class: "panel tonight" }, h("div", {}, h("h2", {}, T("daily")), h("p", { class: "muted" }, day ? T(day.won ? "dailyDone" : "dailyLost") : T("dailyAbout")), day && h("p", {}, `${day.marks}  ${T(day.won ? "tonightDone" : "tonightLost", day.rounds)}`), h("button", { class: day?.won ? "" : "main", id: "daily", onclick: () => alone({ size: 2, ghost: "bot" }, { daily: true }) }, T("dailyPlay"))), teasers);
  const quick = h("div", { class: "panel" }, h("h2", {}, T("play")), choices("as", T("iAm"), [["investigator", T("investigate")], ["ghost", T("haunt")], ["any", T("either")]], wish.as, (as) => setWish({ as })), settings(wish, wish.size, setWish), h("button", { id: "begin", class: "main", onclick: () => alone({ options: { mode: wish.mode, level: wish.level }, size: wish.size, ghost: wish.as === "investigator" ? "bot" : wish.as === "ghost" ? (document.getElementById("name")?.value.trim() || savedName() || T("you")) : Math.random() < 1 / wish.size ? "any" : "bot" }, {}) }, T("begin")), h("p", { class: "muted" }, T("withBots")));
  const online = h("div", { class: "panel" }, h("h2", {}, T("online")), h("label", {}, h("span", {}, T("yourName")), h("input", { type: "text", id: "name", maxlength: 16, autocomplete: "nickname", value: savedName() })),
    h("div", { class: "two" }, h("form", { id: "joinform", onsubmit: (e) => { e.preventDefault(); enter(document.getElementById("code").value.trim().toUpperCase(), typedName()); } }, h("label", {}, h("span", {}, T("code")), h("input", { type: "text", id: "code", maxlength: 5, autocomplete: "off", autocapitalize: "characters", spellcheck: "false", value: code })), h("button", { class: code ? "main" : "" }, T("join"))),
      h("div", {}, h("p", { class: "muted" }, T("withBots")), h("button", { id: "create", class: code ? "" : "main", onclick: () => { notice = ""; net.connect({ t: "create", name: typedName(), options: { mode: wish.mode, level: wish.level }, size: wish.size, ghost: "any" }); } }, T("create")))));
  return [h("h1", {}, TITLE[lang]), h("p", { class: "muted" }, T("intro")), last && store.get("seat." + last) && h("p", {}, h("button", { id: "back", class: "main", onclick: () => { code = last; notice = ""; net.connect({ t: "rejoin", code: last, token: store.get("seat." + last) }); } }, T("back", last))), ...(code ? [online, lobby.element, daily, quick] : [daily, h("div", { class: "two" }, quick, h("div", {}, online, lobby.element))])].filter(Boolean);
}
function waitingRoom() {
  const host = room.host === room.you, send = (x) => net.send({ t: "setup", options: room.options, size: room.size, ghost: room.ghost, ...x }), size = Math.max(room.size, room.seats.length);
  const change = ({ size: n, ...o }) => send({ ...(n && { size: n }), ...((o.mode === "accomplice" && size < 4) && { size: 4 }), options: { ...room.options, ...o } });
  return [h("div", { class: "panel" }, h("span", { class: "muted" }, T("code")), h("div", { class: "bigcode", id: "roomcode" }, room.code), h("h2", {}, `${T("players")} ${room.seats.length}/${size}`), h("ul", { class: "sitting" }, room.seats.map((s, i) => h("li", {}, h("strong", {}, s.name), i === room.host && ` · ${T("host")}`, i === room.you && ` · ${T("you")}`, !s.online && ` · ${T("offline")}`))),
    choices("ghost", T("whoGhost"), [["any", T("any")], ["bot", T("botGhost")], ...room.seats.map((s) => [s.name, s.name])], room.ghost, (ghost) => send({ ghost }), !host), settings(room.options, size, change, !host),
    h("label", { class: "check" }, h("input", { type: "checkbox", id: "timed", checked: room.options.timer, disabled: !host, onchange: (e) => change({ timer: e.target.checked }) }), h("span", {}, T("timer"))), openSwitch(room, net.send),
    h("div", { class: "row" }, host && h("button", { class: "main", id: "start", onclick: () => net.send({ t: "start" }) }, T("start")), h("button", { id: "share", onclick: () => copy(`${location.origin}${location.pathname}#${room.code}`, "link") }, T(copied === "link" ? "copied" : "share")), h("button", { id: "leave", onclick: leave }, T("leave"))), h("p", { class: "muted" }, host ? T("needTwo") : T("waitHost", room.seats[room.host].name)))];
}
function leave() {
  const g = room?.game;
  if (g && g.phase !== "done" && room.seats.filter((s) => !s.gone).length > 1 && !confirm(T("leaveSure"))) return;
  net.state === "open" ? net.send({ t: "leave" }) : goHome();
}
const guide = () => h("details", { class: "panel", id: "guide" }, h("summary", {}, T("howTo")), h("ul", {}, TEXT[lang].how.map((x) => h("li", {}, x))), h("h3", {}, T("restless")), h("dl", {}, rules.EVENTS.map((e) => [h("dt", {}, TEXT[lang].events[e][0]), h("dd", {}, TEXT[lang].events[e][1])])), h("p", { class: "muted" }, T("credit")), h("p", { class: "muted" }, T("art")));

// --- Drawing --------------------------------------------------------------------------------------------------------------------------
function render() {
  if (finger) { waiting = true; return; } // drawing now would lose what is under the finger
  const g = room?.game, typed = [...app.querySelectorAll("input[type=text]")].map((i) => [i.id, i.value]), opened = [...app.querySelectorAll("details[open]")].map((d) => d.id), had = document.activeElement?.closest?.("[data-k]")?.dataset.k, scrolls = [...app.querySelectorAll("[data-scroll]")].map((e) => [e.dataset.scroll, e.scrollTop, e.scrollHeight - e.scrollTop - e.clientHeight < 30]);
  document.title = `${TITLE[lang]} - Sam's Games`;
  const home = !room && net.state !== "elsewhere" && !starting;
  home ? lobby.start() : lobby.stop();
  const first = [];
  if (room && net.state === "lost") first.push(h("p", { class: "notice", role: "status" }, T("reconnecting")));
  if (notice) first.push(h("p", { class: "notice", role: "alert" }, TEXT[lang].errors[notice] ?? TEXT[lang].errors.other));
  const body = net.state === "elsewhere" ? [h("div", { class: "panel" }, h("p", {}, T("elsewhere")), h("button", { class: "main", onclick: () => { net.state = "idle"; net.connect(); } }, T("useHere")))]
    : starting ? [h("p", { class: "muted", id: "opening" }, T("connecting"))] : !room ? menu() : !g ? waitingRoom()
      : [h("div", { class: `table phase-${g.phase}` }, g.phase !== "done" && top(g), ...(g.phase === "play" ? playing(g) : g.phase === "result" ? results(g) : g.phase === "accuse" ? accusing(g) : g.phase === "done" ? over(g) : ending(g)).flat(9).filter(Boolean)), sheet(g), viewer(g)];
  app.replaceChildren(...first, ...body.flat(9).filter(Boolean), ...(g && g.phase !== "done" ? [] : [guide()]));
  document.body.classList.toggle("playing", !!g);
  document.body.classList.toggle("locked", !!viewing || (talking && !beside()));
  for (const [id, value] of typed) if (document.getElementById(id)) document.getElementById(id).value = value;
  for (const id of opened) if (id && document.getElementById(id)) document.getElementById(id).open = true;
  for (const e of app.querySelectorAll("[data-scroll]")) { const s = scrolls.find(([k]) => k === e.dataset.scroll); e.scrollTop = s && !(s[2] && e.dataset.scroll === "log") ? s[1] : e.dataset.scroll === "log" ? e.scrollHeight : 0; }
  const dialog = app.querySelector("[role=dialog]");
  const back = had && [...(dialog ?? app).querySelectorAll("[data-k]")].find((e) => e.dataset.k === had);
  if (back) back.focus({ preventScroll: true }); else if (dialog && !dialog.contains(document.activeElement)) dialog.querySelector(".close").focus({ preventScroll: true });
  tick();
}
function tick() {
  cancelAnimationFrame(ticking);
  const bar = app.querySelector(".foot .clock"), g = room?.game;
  if (!bar || !g) return;
  bar.style.visibility = g.ends && g.phase !== "result" ? "" : "hidden";
  if (!g.ends || g.phase === "result") return;
  const left = Math.max(0, g.ends - Date.now()) / g.limit;
  bar.firstChild.style.transform = `scaleX(${Math.min(1, left)})`;
  bar.classList.toggle("short", left < 0.2);
  if (left > 0) ticking = requestAnimationFrame(tick);
}
const free = () => { finger = false; if (waiting) { waiting = false; render(); } };
window.addEventListener("pointerdown", () => { finger = !!room?.game; }, true);
window.addEventListener("click", free);
window.addEventListener("pointercancel", free);
window.addEventListener("pointerup", () => setTimeout(free, 400));
window.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && (viewing || talking)) { viewing = null; talking = false; render(); }
  else if (viewing?.list && ["ArrowLeft", "ArrowRight"].includes(e.key)) { viewing.at = (viewing.at + (e.key === "ArrowLeft" ? -1 : 1) + viewing.list.length) % viewing.list.length; render(); }
});
let was = wide();
window.addEventListener("resize", () => { if (wide() !== was) { was = wide(); render(); } });
window.addEventListener("langchange", () => { lang = I18N.lang; render(); });
window.addEventListener("hashchange", () => { const c = codeFromLink(); if (c && c !== room?.code) location.reload(); });
// Which night the newest pictures are from. Without an answer, the starter set is shown.
const newest = (night, folder) => { tonight = { night, show: [0, 1, 2, 3].map((i) => `${folder}s${i}.webp`) }; if (!room) render(); };
fetch("/ghost/pictures/latest.json").then((r) => (r.ok ? r.json() : {})).catch(() => ({})).then(({ night }) => (/^\d{4}-\d{2}-\d{2}$/.test(night) ? newest(night, `/ghost/pictures/${night}/`) : newest("starter", "/ghost/starter/")));
render();
if (code && store.get("seat." + code)) net.connect({ t: "rejoin", code, token: store.get("seat." + code) });
