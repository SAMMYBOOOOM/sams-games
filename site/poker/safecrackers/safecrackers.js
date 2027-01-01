// The Safecrackers page. The rules are in rules.js. ../table.js looks after the rooms, and this draws the
// menu, the table and the results. There are no turns, so the table is drawn again whenever anyone acts.
import { h } from "/assets/client.js";
import { RANKS, back, chip, extraJack, face } from "../art.js";
import { runPoker } from "../table.js";
import * as brain from "./computer.js";
import * as rules from "./rules.js";

const VALUES = ["2", ...RANKS.slice(0, -1)]; // as valueOf() in rules.js
const LOCK = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 11V8a6 6 0 0 1 12 0v3" fill="none" stroke="currentColor" stroke-width="2.6"/><rect x="4" y="10.5" width="16" height="11" rx="2.5" fill="currentColor"/></svg>`;
const OPEN = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 11V7a6 6 0 0 1 11.6 -2" fill="none" stroke="currentColor" stroke-width="2.6"/><rect x="4" y="10.5" width="16" height="11" rx="2.5" fill="currentColor"/></svg>`;
const BELL = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a6.5 6.5 0 0 1 6.5 6.500V14l2 3.500H3.500l2-3.500V8.500A6.5 6.5 0 0 1 12 2ZM9 19h6a3 3 0 0 1-6 0Z" fill="currentColor"/></svg>`;

function live({ T, lang, act, render, nameOf, cardName, online }) {
  let mode = "basic", size = 4, draft = null, old = null; // draft: who and how, while choosing how to use a helper
  const card = (kind, i) => T.list(kind + i), name = (c) => (c === rules.JACK ? T("jack") : cardName(c)), draw = (c) => (c === rules.JACK ? extraJack : face(c));
  const choices = (id, label, list, now, pick, disabled = false) => h("div", { class: "choice" }, h("span", { id }, label), h("div", { class: "options", role: "radiogroup", "aria-labelledby": id }, list.map(([value, text]) => h("button", { role: "radio", "aria-checked": String(value === now), disabled, "data-choice": `${id}:${value}`, onclick: () => pick(value) }, text))));
  const setup = (m, n, change, disabled) => [choices("mode", T("mode"), rules.MODES.map((x) => [x, T("m_" + x)]), m, (x) => change({ mode: x }), disabled), h("p", { class: "muted" }, T("a_" + m)),
    choices("size", T("team"), [3, 4, 5, 6].map((x) => [x, String(x)]), n, (x) => change({ team: x }), disabled)];
  const cards = (list, { lit, press, pop } = {}) => h("span", { class: "hole" }, list.map((c, i) => {
    const props = { class: "one" + (lit && !lit.includes(c) ? " dim" : "") + (pop?.(i) ? " pop" : ""), svg: c === null ? back : draw(c) };
    return press && c !== null ? h("button", { ...props, "data-card": c, "aria-label": name(c), onclick: () => press(c) }) : h("span", { ...props, role: "img", "aria-label": c === null ? "?" : name(c) });
  }));
  const counter = (text, on, all, yes, no) => h("span", { class: "counter", role: "img", "aria-label": text, title: text }, Array.from({ length: all }, (_, i) => h("i", { class: i < on ? "on" : "", svg: i < on ? yes : no })));

  // The chips one player has taken, round by round. The newest can be taken from them.
  function trail(g, p) {
    return h("span", { class: "trail" }, g.chips.map((row, r) => {
      if (r > g.round || (row && !row[p] && r < g.round)) return null;
      const star = row?.[p];
      if (!star) return h("span", { class: "chip none" });
      const dark = r < 3 && rules.locked({ ...g, round: r }, star), may = r === g.round && g.phase === "chips" && !g.pending && !dark && !(g.chips[r][g.you] && rules.locked(g, g.chips[r][g.you])) && p !== g.you;
      return may ? h("button", { class: "chip", "data-star": star, "aria-label": T("chipOf", star, nameOf(g, p)), svg: chip(r, star, dark), onclick: () => act({ act: "take", star, round: r }) })
        : h("span", { class: "chip" + (r < g.round ? " past" : ""), role: "img", "aria-label": T("chip", star), svg: chip(r, star, dark) });
    }));
  }
  const notes = (g, p) => [
    ...g.told.filter((t) => t.by === p).map((t) => T("t_" + t.kind, t.kind === "hand" ? T("h" + t.n) : t.n, t.kind === "count" ? VALUES[t.value] : "")),
    g.redrawn === p && T("redrew"), g.muscle === p && T("muscle"), g.jack === p && `+ ${T("jack")}`,
  ].filter(Boolean).map((x) => h("small", { class: "note" }, x));
  function mate(g, p) {
    const who = g.people[p], shown = g.hands?.[p];
    return h("div", { class: `seat${g.ready[p] && g.phase === "chips" ? " ready" : ""}`, "data-place": p }, h("b", {}, nameOf(g, p)), !who.bot && (who.gone || !who.online) && h("small", {}, T(who.gone ? "left" : "offline")),
      trail(g, p), shown && cards(shown), notes(g, p));
  }
  function jobs(g) {
    const manual = g.helper && !g.used && g.phase === "chips" && !g.plan && !draft;
    return [...g.active.map((i) => h("div", { class: "job bad" }, h("strong", {}, card("o", i)[0]), " ", card("o", i)[1])),
      g.helper && h("div", { class: "job good" + (g.used ? " spent" : "") }, h("span", {}, h("strong", {}, card("p", g.helper)[0]), " ", card("p", g.helper)[1]), manual && h("button", { id: "use", onclick: () => { draft = { who: g.you, to: null, value: null }; render(); } }, T("use")))];
  }
  function drafting(g) {
    if (!draft || g.used || g.plan || g.phase !== "chips") { draft = null; return null; }
    const set = (x) => { draft = { ...draft, ...x }; render(); }, people = g.people.map((_, p) => [p, nameOf(g, p)]), show = g.helper === rules.SHOW_ONE, count = g.helper === rules.TELL_COUNT;
    const whole = (!show || (draft.to !== null && draft.to !== draft.who)) && (!count || draft.value !== null);
    return h("div", { class: "panel plan" }, choices("who", T("useWho"), people, draft.who, (who) => set({ who })), show && choices("to", T("useTo"), people.filter(([p]) => p !== draft.who), draft.to, (to) => set({ to })),
      count && choices("value", T("useValue"), VALUES.map((v, i) => [i, v]), draft.value, (value) => set({ value })),
      h("div", { class: "row" }, h("button", { class: "main", id: "suggest", disabled: !whole, onclick: () => { const m = { act: "plan", ...draft }; draft = null; act(m); } }, T("suggest")), h("button", { onclick: () => { draft = null; render(); } }, T("cancel"))));
  }
  function planned(g) {
    const p = g.plan;
    if (!p) return null;
    const what = [nameOf(g, p.who), p.to !== null && `→ ${nameOf(g, p.to)}`, p.value !== null && VALUES[p.value]].filter(Boolean).join(" ");
    return h("div", { class: "panel plan", role: "status" }, h("p", {}, T("plan", nameOf(g, p.by), card("p", g.helper)[0], what)), h("div", { class: "row" }, !p.yes.includes(g.you) && h("button", { class: "main", id: "agree", onclick: () => act({ act: "agree" }) }, T("agree")), h("button", { id: "refuse", onclick: () => act({ act: "refuse" }) }, T(p.yes.includes(g.you) ? "cancel" : "refuse")), h("span", { class: "muted" }, T("agreed", p.yes.length, g.n))));
  }
  function status(g) {
    const has = g.chips[g.round][g.you], p = g.pending;
    if (p) return !p.who.includes(g.you) ? T("waitCard", p.who.map((x) => nameOf(g, x)).join(", ")) : p.kind === "show" ? T("showCard", nameOf(g, p.to)) : p.kind === "discard" ? T("discardCard") : T("passCard", nameOf(g, (g.you + 1) % g.n));
    return !has ? T("takeOne", g.n) : g.chips[g.round].includes(0) ? T("waitChips") : g.ready[g.you] ? T("waitReady") : T("allIn");
  }
  function guessing(g) {
    const { kind, top, votes } = g.guess, byCard = kind === rules.GUESS_CARD;
    if (top === g.you) return h("p", { class: "status" }, T("guessYou"));
    return h("div", { class: "guess" }, h("p", { class: "status" }, T(byCard ? "guessCard" : "guessHand", nameOf(g, top))), h("div", { class: "options" + (byCard ? "" : " long") }, (byCard ? VALUES : Array.from({ length: 10 }, (_, i) => T("h" + i))).map((text, value) => {
      const n = votes.filter((v) => v === value).length;
      return h("button", { "data-guess": value, "aria-pressed": String(votes[g.you] === value), onclick: () => act({ act: "guess", value }) }, text, n > 0 && h("small", {}, ` ${"●".repeat(n)}`));
    })));
  }
  function results(g) {
    const r = g.result;
    return h("ol", { class: "reveal" }, r.order.map((p, i) => h("li", { class: r.wrong.includes(p) ? "wrong" : "right", style: `--i: ${i}` }, h("span", { class: "chip", svg: chip(3, i + 1, false) }), h("span", { class: "who" }, h("b", {}, nameOf(g, p)), h("small", {}, T("h" + r.kinds[p]), g.muscle === p && ` · ${T("muscle")}`, r.wrong.includes(p) && ` · ${T("outOfOrder")}`)),
      cards([...g.hands[p]], { lit: rules.bestFive([...g.hands[p], ...g.board]) }))), g.guesses.map((x) => h("li", { class: x.ok ? "right" : "wrong", style: `--i: ${g.n}` }, T("guessed", x.kind === rules.GUESS_CARD ? VALUES[x.value] : T("h" + x.value)))));
  }
  function board(g) {
    const done = g.phase === "done", others = Array.from({ length: g.n - 1 }, (_, i) => (g.you + 1 + i) % g.n), chips = g.chips[g.round], free = Array.from({ length: g.n }, (_, i) => i + 1).filter((s) => !chips.includes(s)), stuck = chips[g.you] && rules.locked(g, chips[g.you]);
    const fresh = !old || old.heist !== g.heist || old.board !== g.board.length, from = old?.heist === g.heist ? old.board : 0, mustPick = g.pending?.who.includes(g.you);
    const seen = g.seen && (g.seen.card !== undefined ? T("sawCard", nameOf(g, g.seen.from), nameOf(g, g.seen.to), name(g.seen.card)) : T("sees", nameOf(g, g.seen.from), nameOf(g, g.seen.to)));
    return [jobs(g), h("div", { class: "felt safe" }, done ? results(g) : h("div", { class: "mates" }, others.map((p) => mate(g, p))),
      h("div", { class: "board", role: "group", "aria-label": T("middle") }, cards([...g.board, ...Array(5 - g.board.length).fill(null)], { pop: (i) => fresh && i >= from && i < g.board.length })),
      g.phase === "chips" && h("div", { class: "pool", role: "group", "aria-label": T("chipsHere") }, free.length ? free.map((star) => h("button", { class: "chip", "data-star": star, disabled: !!stuck || !!g.pending, title: rules.locked(g, star) ? T("fixed") : undefined, "aria-label": T("chip", star) + (rules.locked(g, star) ? `, ${T("fixed")}` : ""), svg: chip(g.round, star, rules.locked(g, star)), onclick: () => act({ act: "take", star, round: g.round }) })) : "")),
    h("div", { class: "say", role: "status" }, done ? h("p", { class: "status" }, T(g.over ? (g.over === "won" ? "wonAll" : "lostAll") : g.result.ok ? "opened" : "alarm")) : g.phase === "guess" ? "" : [h("strong", {}, T("r" + g.round)), h("small", {}, status(g))]),
    planned(g), drafting(g), g.phase === "guess" && guessing(g),
    !done && h("div", { class: "own" }, cards(g.hand, mustPick ? { press: (c) => { if (c !== rules.JACK || g.pending.kind !== "discard") act({ act: "card", card: c }); } } : {}), h("div", {}, h("b", {}, T("you")), trail(g, g.you), h("small", { id: "kind" }, T("yourHand", T("h" + rules.kindOf(rules.score([...g.hand, ...g.board]))))), notes(g, g.you))),
    seen && h("p", { class: "muted centre-text" }, seen), g.before && !done && h("p", { class: "muted centre-text" }, `${T("oldCards")}: ${g.before.map(name).join(", ")}`),
    h("div", { class: "row centre" }, done ? h("button", { class: "main", id: "next", onclick: () => act({ act: "next" }) }, T(g.over ? "again" : "nextHeist"))
      : g.phase === "chips" && [h("button", { id: "drop", disabled: !chips[g.you] || !!stuck || !!g.pending, onclick: () => act({ act: "drop", round: g.round }) }, T("putBack")),
        h("button", { class: g.ready[g.you] ? "" : "main", id: "ready", disabled: chips.includes(0) || !!g.pending, onclick: () => act({ act: "ready", round: g.round, on: !g.ready[g.you] }) }, T(g.ready[g.you] ? "notReady" : "ready"))])];
  }
  return {
    menu: (begin) => h("div", { class: "panel" }, h("h2", {}, T("computer")), setup(mode, size, (x) => { mode = x.mode ?? mode; size = x.team ?? size; render(); }), h("button", { id: "begin", class: "main", onclick: () => begin(mode, size) }, T("begin")), h("p", { class: "muted" }, T("teammates"))),
    waiting: (room, host, send) => h("div", {}, setup(room.mode, Math.max(room.team, room.seats.length), (x) => send({ t: "setup", ...x }), !host)),
    top: (g) => h("div", { class: "tally" }, h("span", { class: "muted" }, T("heist", g.heist)), counter(T("vaults", g.vaults), g.vaults, 3, OPEN, LOCK), h("span", { class: "red" }, counter(T("alarms", g.alarms, g.limit), g.alarms, g.limit, BELL, BELL))),
    board,
    drawn(g) {
      const chips = JSON.stringify(g.chips), done = g.phase === "done";
      if (old && old.heist !== g.heist) Sound.play("deal");
      else if (old && old.board !== g.board.length) Sound.play("card");
      else if (old && old.chips !== chips) Sound.play("chip");
      if (old && done && !old.done) Sound.play(g.result.ok ? "win" : "lose", 500);
      old = { chips, done, heist: g.heist, board: g.board.length }; },
    guide: () => ["o", "p"].map((kind) => [h("h3", {}, T(kind === "o" ? "obstacles" : "helpers")), h("ul", {}, Array.from({ length: 10 }, (_, i) => h("li", {}, h("strong", {}, card(kind, i + 1)[0]), " ", card(kind, i + 1)[1])))]),
  };
}
runPoker("safecrackers", rules, brain, live);
