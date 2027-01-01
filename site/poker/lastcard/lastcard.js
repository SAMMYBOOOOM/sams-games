// The Last Card page. The rules are in rules.js. ../table.js looks after the rooms, and this draws the menu,
// the table and the results. Others can jump in or catch you at any time, so the table is drawn again whenever anyone acts.
import { h, storage } from "/assets/client.js";
import { runPoker } from "../table.js";
import { PAINT, arrow, back, face, shape } from "./art.js";
import { effects } from "./effects.js";
import * as brain from "./computer.js";
import * as rules from "./rules.js";

const COLOURS = ["red", "yellow", "green", "blue"], store = storage("lastcard.");
const load = () => { try { return JSON.parse(store.get("rules")) ?? {}; } catch { return {}; } };

const SPEEDS = { normal: 1, fast: 0.5, off: 0 };

function live({ T, lang, act: send, render, nameOf, online }) {
  const saved = load();
  let options = rules.clean(saved.options), size = saved.size >= rules.MIN && saved.size <= rules.MAX ? saved.size : 4;
  let choosing = null, shouting = false, old = null, opened = {}; // choosing: a card that still needs a colour or a player
  const fx = effects({ T, nameOf }), motion = () => (store.get("motion") in SPEEDS ? store.get("motion") : "normal"), speed = () => SPEEDS[motion()];
  let waiting = null; // a move made while the last card's effects are still going. It is sent when they end
  // Jumping in and catching someone are races, so those go at once.
  function act(m, race = false) {
    clearTimeout(waiting?.timer);
    waiting = null;
    if (race || !fx.left()) return send(m);
    waiting = { card: m.card, timer: setTimeout(() => { waiting = null; send(m); }, fx.left()) };
    render();
  }
  const title = (k) => T.list("o_" + k)[0], name = (c) => (rules.isWild(c) ? T("w" + rules.kindOf(c)) : T("card", T(COLOURS[rules.colourOf(c)]), rules.faceOf(c) < 10 ? rules.faceOf(c) : T("f" + rules.faceOf(c))));
  const few = (cards) => h("span", { class: "few", role: "img", "aria-label": cards.map(name).join(", "), svg: cards.map(face).join("") });
  const fold = (id, label, ...inside) => h("details", { id, open: !!opened[id], ontoggle: (e) => { opened[id] = e.target.open; } }, h("summary", {}, label), ...inside);

  // --- Choosing the rules ------------------------------------------------------------------------------
  const choices = (id, label, about, list, now, pick, disabled) => h("div", { class: "choice" }, h("span", { id: "c-" + id }, label), h("div", { class: "options", role: "radiogroup", "aria-labelledby": "c-" + id }, list.map(([value, text, off]) => h("button", { role: "radio", "aria-checked": String(value === now), disabled: disabled || off, "data-choice": `${id}:${value}`, onclick: () => pick(value) }, text))), about && h("p", { class: "muted small" }, about));
  function setup(o, n, least, change, disabled) {
    const set = rules.presetOf(o), one = (k) => {
      const [label, about] = T.list("o_" + k), list = rules.OPTIONS[k];
      return typeof list[0] === "boolean" ? h("label", { class: "check house" }, h("input", { type: "checkbox", "data-rule": k, checked: o[k], disabled, onchange: (e) => change({ options: { ...o, [k]: e.target.checked } }) }), h("span", {}, h("strong", {}, label), h("small", {}, about)))
        : choices(k, label, about, [...list].sort((a, b) => (typeof a === "number" ? a - b : k === "level" ? ["easy", "medium", "hard"].indexOf(a) - ["easy", "medium", "hard"].indexOf(b) : 0)).map((v) => [v, T(`v_${k}_${v}`)]), o[k], (v) => change({ options: { ...o, [k]: v } }), disabled);
    };
    const switches = Object.keys(rules.OPTIONS).filter((k) => typeof rules.OPTIONS[k][0] === "boolean");
    return [choices("size", T("size"), null, Array.from({ length: rules.MAX - rules.MIN + 1 }, (_, i) => [i + rules.MIN, String(i + rules.MIN), i + rules.MIN < least]), n, (v) => change({ size: v }), disabled), one("level"),
      choices("set", T("sets"), set ? T("about_" + set) : T("own"), Object.keys(rules.PRESETS).map((k) => [k, T("set_" + k)]), set, (k) => change({ options: rules.preset(k, o) }), disabled), one("goal"),
      fold("houserules", T("change"), ["deck", "hand", "stack", "call"].map(one), switches.map(one)), o.teams && n !== 4 && h("p", { class: "muted", id: "needsfour" }, T("partnersFour"))];
  }
  const inForce = (o, n) => Object.keys(rules.OPTIONS).filter((k) => k !== "level" && o[k] !== rules.OPTIONS[k][0] && (k !== "teams" || n === 4)).map((k) => (o[k] === true ? title(k) : `${title(k)}: ${o[k] === false ? "✕" : T(`v_${k}_${o[k]}`)}`));

  // --- The table ---------------------------------------------------------------------------------------
  const points = (g, p) => (g.options.goal === "one" ? T("wins", g.score[p]) : T("score", g.score[p]));
  const did = (g, p) => (g.did[p] ? T("d_" + g.did[p].t, g.did[p].n ?? "") : g.said[p] && g.counts[p] === 1 ? T("shout") : "");
  function seat(g, p) {
    const who = g.people[p], n = g.counts[p], mate = p !== g.you && rules.sameSide(g, p, g.you);
    return h("div", { class: `seat${g.phase === "play" && g.turn === p ? " turn" : ""}${g.out[p] ? " gone" : ""}`, "data-place": p }, h("b", {}, nameOf(g, p)), mate && h("small", { class: "note" }, T("partner")), !who.bot && p !== g.you && (who.gone || !who.online) && h("small", {}, T(who.gone ? "left" : "offline")),
      p !== g.you && h("span", { class: "count" }, h("span", { svg: back }), h("strong", { title: T("cards", n), class: n === 1 ? "last" : "" }, g.out[p] ? T("outNow") : g.n > 7 ? n : n === 1 ? T("oneCard") : T("cards", n))), h("small", {}, points(g, p)), h("span", { class: "said" }, did(g, p)));
  }
  const mid = (g, p) => (p === g.you ? T("me") : nameOf(g, p)); // in the middle of a sentence
  const news = (g) => (g.news ? T("n_" + g.news.t, g.news.t === "swapped" || g.news.t === "jumped" ? nameOf(g, g.news.p) : mid(g, g.news.p), g.news.to !== undefined ? mid(g, g.news.to) : "", g.news.n ?? "") : "");
  const mine = (g) => g.phase === "play" && g.turn === g.you;
  const playable = (g) => (g.phase !== "play" || g.out[g.you] ? [] : mine(g) ? rules.legal(g, g.hand) : rules.jumps(g, g.hand));
  const mayKeep = (g) => !g.options.must || rules.bluffs(g, g.hand, g.drawn);
  function status(g, can) {
    if (g.out[g.you]) return T("youOut");
    if (g.risk === g.you) return T("sayIt");
    if (!mine(g)) return can.length ? T("jumpNow") : "";
    if (g.pending) return g.pending.open ? T("hitOpen", g.pending.n, mid(g, g.pending.by), T(COLOURS[g.pending.was])) : T(g.options.stack !== "no" && can.length ? "hitStack" : "hit", g.pending.n);
    if (g.drawn !== null) return T(mayKeep(g) ? "drewFits" : "drewMust");
    return T(!can.length ? "noneFits" : rules.mayDraw(g, g.hand) ? "tapCard" : "mustTap");
  }
  function tap(g, c) {
    if (!playable(g).includes(c)) return;
    const others = rules.alive(g).filter((p) => p !== g.you);
    choosing = { card: c, racing: !mine(g), colour: rules.isWild(c) ? null : undefined, to: rules.needsPlayer(g, g.hand, c) && others.length > 1 ? null : undefined };
    settle();
  }
  function settle(more = {}) {
    Object.assign(choosing, more);
    if (choosing.colour === null || choosing.to === null) return render();
    const { card, colour, to, racing } = choosing, call = shouting;
    choosing = null;
    shouting = false;
    render();
    act({ act: "play", card, colour, to, call }, racing);
  }
  function picker(g) {
    const colour = choosing.colour === null;
    return h("div", { class: "panel picker", role: "group", "aria-label": T(colour ? "pickColour" : "pickPlayer") }, h("p", { class: "status" }, T(colour ? "pickColour" : "pickPlayer")),
      h("div", { class: "options" }, colour ? COLOURS.map((k, i) => h("button", { class: "paint " + k, "data-colour": i, onclick: () => settle({ colour: i }) }, h("span", { svg: `<svg viewBox="-7 -7 14 14" aria-hidden="true">${shape(i, 0, 0)}</svg>` }), T(k)))
        : rules.alive(g).filter((p) => p !== g.you).map((p) => h("button", { "data-to": p, onclick: () => settle({ to: p }) }, h("strong", {}, nameOf(g, p)), h("small", {}, ` ${g.counts[p] === 1 ? T("oneCard") : T("cards", g.counts[p])}`)))),
      h("button", { id: "cancel", onclick: () => { choosing = null; render(); } }, T("cancel")));
  }
  function hand(g, can) {
    const turn = mine(g), cards = g.hand, rows = Math.max(1, Math.ceil(cards.length / (cards.length > 27 ? 13 : 9))), each = Math.ceil(cards.length / rows);
    return h("div", { class: "mine", role: "group", "aria-label": T("yourCards") }, Array.from({ length: rows }, (_, r) => h("div", { class: "cards", style: `--n: ${Math.max(each, 7)}` }, cards.slice(r * each, (r + 1) * each).map((c) => h("button", { type: "button", class: `card${can.includes(c) ? " can" : turn ? " cannot" : ""}${choosing?.card === c || waiting?.card === c ? " chosen" : ""}`, "data-card": c, "aria-label": name(c), "aria-disabled": String(!can.includes(c)), svg: face(c), onclick: () => tap(g, c) })))));
  }
  function buttons(g, can) {
    const turn = mine(g), risky = g.risk !== null && !rules.sameSide(g, g.risk, g.you) && !g.out[g.you], last = g.options.call > 0 && turn && g.hand.length === 2 && can.length > 0, drawing = turn && g.drawn === null && rules.mayDraw(g, g.hand);
    return h("div", { class: "row centre" },
      g.risk === g.you ? h("button", { class: "main shout", id: "shout", onclick: () => act({ act: "call" }, true) }, T("shout")) : last && h("button", { id: "shout", class: shouting ? "main" : "", "aria-pressed": String(shouting), onclick: () => { shouting = !shouting; render(); } }, T(shouting ? "shouting" : "shout")),
      risky && h("button", { class: "main shout", id: "catch", onclick: () => act({ act: "catch" }, true) }, T("catch", nameOf(g, g.risk))),
      turn && rules.mayChallenge(g) && h("button", { id: "challenge", onclick: () => act({ act: "challenge" }) }, T("challenge")),
      turn && g.drawn !== null ? mayKeep(g) && h("button", { id: "keep", onclick: () => act({ act: "keep" }) }, T("keep")) : h("button", { id: "draw", class: drawing && !can.length ? "main" : "", disabled: !drawing, onclick: () => act({ act: "draw" }) }, turn && g.pending ? T("takeAll", g.pending.n) : T(g.options.until ? "drawOn" : "draw")));
  }
  function results(g) {
    return h("div", { class: "results" }, g.news?.t === "long" && h("p", { class: "news" }, news(g)), h("div", { class: "laid final" }, h("small", {}, T("lastPlay")), few([g.top])), h("table", {}, h("thead", {}, h("tr", {}, h("th", {}, T("players")), h("th", {}, T("points")), h("th", {}, T("total")))),
      h("tbody", {}, g.people.map((_, p) => [h("tr", { class: rules.sameSide(g, p, g.winner) ? "won" : "" }, h("th", {}, nameOf(g, p), g.out[p] && h("small", {}, ` ${T("outNow")}`)), h("td", {}, g.points[p]), h("td", {}, g.score[p])),
        g.hands[p].length > 0 && h("tr", { class: "left" }, h("td", { colspan: 3 }, few(g.hands[p])))]))));
  }
  function board(g) {
    const done = g.phase === "done", others = Array.from({ length: g.n - 1 }, (_, i) => (g.you + 1 + i) % g.n), can = playable(g), won = done && rules.sameSide(g, g.you, g.winner);
    if (choosing && !can.includes(choosing.card)) choosing = null; // someone was quicker
    if (!mine(g) || g.hand.length !== 2) shouting = false;
    const words = !done ? (mine(g) ? T("yourTurn") : T("turn", nameOf(g, g.turn))) : g.over ? (g.over.includes(g.you) ? T("gameWon") : T("gameLost", g.over.map((p) => nameOf(g, p)).join(", "))) : won ? T("roundWon") : T("roundLost", nameOf(g, g.winner));
    const list = inForce(g.options, g.n), canDraw = mine(g) && g.drawn === null && rules.mayDraw(g, g.hand);
    return [h("div", { class: "felt last" }, done ? results(g) : [h("div", { class: "mates" + (g.n > 7 ? " many" : "") }, others.map((p) => seat(g, p))),
      h("div", { class: "middle", "data-round": g.round }, h("div", { class: "piles" },
        h("span", { class: "way", role: "img", "aria-label": T(g.dir > 0 ? "clockwise" : "anticlockwise"), title: T(g.dir > 0 ? "clockwise" : "anticlockwise"), svg: arrow(g.dir) }),
        h("button", { class: "pile", id: "deck", disabled: !canDraw, "aria-label": `${T("draw")}: ${T("deckLeft", g.deckSize)}`, title: T("deckLeft", g.deckSize), onclick: () => act({ act: "draw" }), svg: back }),
        h("span", { class: "top " + COLOURS[g.colour], role: "img", "aria-label": name(g.top), "data-top": g.top, svg: face(g.top) }),
        h("span", { class: "now" }, h("span", { class: "dot", style: `background: ${PAINT[g.colour]}`, svg: `<svg viewBox="-9 -9 18 18" aria-hidden="true">${shape(g.colour, 0, 0)}</svg>` }), h("small", { "aria-label": T("colourNow", T(COLOURS[g.colour])) }, T(COLOURS[g.colour])), g.pending && h("strong", { class: "coming" }, "+" + g.pending.n))),
      h("p", { class: "news", "aria-live": "polite" }, news(g)))]),
    g.deadline && h("div", { class: "clock", "aria-hidden": "true" }, h("div")),
    h("div", { class: "say", role: "status" }, h("p", { class: "status" }, words), !done && h("small", {}, status(g, can))),
    !done && [choosing && picker(g), h("div", { class: "me" }, seat(g, g.you)), hand(g, can)],
    done ? h("div", { class: "row centre" }, h("button", { class: "main", id: "next", onclick: () => act({ act: "next" }) }, T(g.over ? "again" : "nextRound"))) : buttons(g, can),
    h("div", { class: "panel" }, fold("inforce", T("inForce"), list.length ? h("ul", {}, list.map((x) => h("li", {}, x))) : h("p", {}, T("none"))))];
  }
  // A card just played comes from whoever played it, and new cards arrive in the hand.
  function drawn(g) {
    const was = old, turn = mine(g);
    old = { moves: g.moves, round: g.round, top: g.top, hand: g.hand, turn, fx: g.fx?.id, done: g.phase === "done" };
    if (was && was.fx !== g.fx?.id) g.phase === "done" ? fx.stop() : fx.play(g, speed());
    if (was && was.round !== g.round) Sound.play("deal");
    else if (was && was.top !== g.top) Sound.play("card");
    if (was && g.phase === "done" && !was.done) Sound.play(rules.sameSide(g, g.you, g.winner) ? "win" : "lose", 500);
    if (online()) {
      if (turn) document.title = "● " + document.title;
      if (turn && was && !was.turn) { navigator.vibrate?.(40); Sound.play("turn", fx.left() + 250); }
    }
    if (!was || g.phase === "done" || was.moves === g.moves || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const ease = { duration: 300, easing: "cubic-bezier(.2,.8,.3,1)", fill: "backwards" }, fresh = was.round !== g.round;
    const top = document.querySelector("[data-top]"), from = g.by !== null && document.querySelector(`[data-place="${g.by}"]`);
    if (top && from && was.top !== g.top && !fresh) { const a = from.getBoundingClientRect(), b = top.getBoundingClientRect(); top.animate([{ transform: `translate(${a.x + a.width / 2 - b.x - b.width / 2}px, ${a.y + a.height / 2 - b.y - b.height / 2}px) scale(.6)`, opacity: 0.4 }, { transform: "none", opacity: 1 }], ease); }
    [...document.querySelectorAll(".mine .card")].filter((c) => fresh || !was.hand.includes(+c.dataset.card)).forEach((c, i) => c.animate([{ transform: "translateY(-5rem)", opacity: 0 }, { transform: "none", opacity: 1 }], { ...ease, delay: (g.fx?.list.some((x) => x.t === "take" && x.to === g.you) ? fx.left() * 0.6 : 0) + Math.min(i, 12) * 35 }));
  }
  const change = (x) => { options = x.options ?? options; size = x.size ?? size; store.set("rules", JSON.stringify({ options, size })); render(); };
  return {
    menu: (begin) => h("div", { class: "panel" }, h("h2", {}, T("computer")), setup(options, size, rules.MIN, change), h("button", { id: "begin", class: "main", onclick: () => { old = null; begin(options, size); } }, T("begin")), h("p", { class: "muted" }, T("levels"))),
    wish: () => ({ mode: options, team: size }), // what a new room starts with
    about: () => T("sameRules"),
    waiting: (room, host, send) => { old = null; return h("div", {}, setup(room.mode, Math.max(room.team, room.seats.length), room.seats.length, (x) => send({ t: "setup", mode: x.options, team: x.size }), !host)); },
    pace: (s) => rules.pace(s, speed()),
    left: () => { fx.stop(); clearTimeout(waiting?.timer); waiting = old = null; },
    top: (g) => [h("span", { class: "muted" }, [T("roundNo", g.round), g.options.goal !== "one" && T("v_goal_" + g.options.goal)].filter(Boolean).join(" · ")),
      h("button", { id: "motion", onclick: () => { const all = Object.keys(SPEEDS); store.set("motion", all[(all.indexOf(motion()) + 1) % all.length]); if (!speed()) fx.stop(); render(); } }, T("motion", T("motion_" + motion())))],
    board, drawn,
    guide: () => [h("h3", {}, T("cardsHeading")), h("ul", { class: "samples kinds" }, [[10, 10], [11, 31], [12, 52], [80, 80], [81, 81], [13, 73], [14, 14], [82, 82], [83, 83], [84, 84], [85, 85]].map(([k, c]) => h("li", {}, few([c]), h("span", {}, T("g_" + k))))),
      h("h3", {}, T("optionsHeading")), h("ul", {}, Object.keys(rules.OPTIONS).filter((k) => T.list("o_" + k)[1]).map((k) => h("li", {}, h("strong", {}, title(k)), lang() === "en" ? ": " : "：", T.list("o_" + k)[1])))],
  };
}
runPoker("lastcard", rules, brain, live);
