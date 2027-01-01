// Looks at a finished online game again, with what the server's nightly review found.
import { h, storage } from "/assets/client.js";
import { pieceButton } from "../chess.js";
import { TITLES } from "../text.js";
import { GAMES, ask, study, wording } from "../studies.js";
import { TEXT } from "./text.js";

const app = document.getElementById("app"), store = storage("boards.");
const codeIn = (text) => text.trim().toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 10);
let code = codeIn(decodeURIComponent(location.hash.slice(1))), game = null, state = null, step = 0, chosen = null, board = null, words = null;
const mine = () => { try { return JSON.parse(store.get("games") ?? "[]"); } catch { return []; } };
const T = (key, ...args) => wording(TEXT, game?.kind)(key, ...args);
const you = () => mine().find((g) => g.id === game.id)?.you ?? game.starter;
const ui = {
  T, game: () => state, mine: () => false, seat: you, act() {}, hint() {},
  marks() {
    if (!chosen) return [];
    const { unpack } = GAMES[game.kind].rules;
    return [[chosen.played, "bad"], [chosen.better, "good"]].map(([m, kind]) => ({ ...unpack(m), kind }));
  },
};
async function load() {
  game = null;
  chosen = null;
  if (!code) return render();
  const answer = await ask("games/" + code);
  game = answer.moves ? answer : { error: answer.status === 404 ? "missing" : "offline" };
  if (game.moves) go(game.moves.length, false);
  render();
}
// Puts the game at the position after n moves.
function go(n, draw = true) {
  const { rules } = GAMES[game.kind];
  step = Math.max(0, Math.min(game.moves.length, n));
  state = rules.newRound(game.starter);
  for (const m of game.moves.slice(0, step)) rules.play(state, rules.unpack(m));
  if (draw) show();
}
function look(mistake) {
  chosen = mistake;
  go(mistake.ply);
  app.querySelector(".game").scrollIntoView({ block: "start" });
}
const move = (n) => { chosen = null; go(n); };
function show() {
  board.update();
  const { rules } = GAMES[game.kind], chances = game.review?.chances?.[step], [first, second] = [game.starter, 1 - game.starter].map((p) => game.names[p]), lines = [];
  lines.push(h("p", { class: "status" }, chosen ? T("mistake", chosen.ply + 1, game.names[state.turn]) : step ? T("position", step, game.moves.length) : T("start")));
  if (chosen) {
    const played = rules.unpack(chosen.played), better = rules.unpack(chosen.better);
    const more = [played.drop && T("dropPlayed", T("name" + played.drop)), better.drop && T("dropBetter", T("name" + better.drop)), better.promote === true && T("promoteBetter")].filter(Boolean);
    lines.push(h("small", {}, [T("played"), ...more].join(" ")));
  }
  if (chances !== undefined) lines.push(h("small", {}, T("chances", first, chances, second, 100 - chances)));
  words.replaceChildren(...lines);
  app.querySelectorAll("[data-ply]").forEach((b) => b.setAttribute("aria-pressed", String(+b.dataset.ply === chosen?.ply)));
  app.querySelector("#stepback").disabled = app.querySelector("#stepfirst").disabled = step === 0;
  app.querySelector("#stepforward").disabled = app.querySelector("#steplast").disabled = step === game.moves.length;
}
function render() {
  document.title = `${T("title")} - Sam's Games`;
  board = null;
  const list = mine(), parts = [h("h1", {}, T("title")), h("p", { class: "muted" }, T("intro")),
    h("form", { class: "panel row", id: "codeform", onsubmit: (e) => { e.preventDefault(); location.hash = codeIn(document.getElementById("gamecode").value); } },
      h("label", { style: "flex: 1; margin: 0" }, h("span", {}, T("code")), h("input", { type: "text", id: "gamecode", maxlength: 10, autocomplete: "off", autocapitalize: "characters", spellcheck: "false", placeholder: "ABCDE-1", value: code })),
      h("button", { class: "main", style: "align-self: end" }, T("open")))];
  const games = h("div", { class: "panel" }, h("h2", {}, T("yours")), list.length ? h("ul", { class: "mistakes", id: "yourgames" }, list.map((g) => h("li", {}, h("button", { type: "button", onclick: () => { location.hash = g.id; } },
    h("strong", {}, g.id), ` · ${TITLES[g.kind]?.[I18N.lang] ?? g.kind} · ${new Date(g.when).toLocaleDateString(I18N.lang === "zh" ? "zh-TW" : I18N.lang)}`, h("br"), T("versus", ...g.names))))) : h("p", { class: "muted" }, T("noGames")));
  if (!game) return app.replaceChildren(...parts, games);
  if (game.error) return app.replaceChildren(...parts, h("p", { class: "notice", role: "alert" }, T(game.error)), games);

  const result = game.winner === null ? T("unfinished") : game.winner < 0 ? T("draw") : T("won", game.names[game.winner]), found = game.review?.mistakes;
  board = study(game.kind, ui);
  words = h("div", { class: "say", role: "status" });
  const button = (id, sign, n) => h("button", { type: "button", id, "aria-label": T(id.slice(4)), onclick: () => move(n()) }, sign);
  parts.push(h("div", { class: "panel" }, h("h2", {}, T("versus", ...game.names)), h("p", { class: "muted", style: "margin: 0" }, `${TITLES[game.kind][I18N.lang]} · ${game.id} · ${result}`)),
    h("div", { class: "game chess" }, board.elements, h("div", { class: "row steps" }, button("stepfirst", "|◀", () => 0), button("stepback", "◀", () => step - 1), button("stepforward", "▶", () => step + 1), button("steplast", "▶|", () => game.moves.length), game.kind !== "chess" && pieceButton(() => { render(); })), words),
    h("div", { class: "panel" }, h("h2", {}, T("mistakes")), !found ? h("p", { id: "notyet" }, T(game.failed ? "failed" : "waiting")) : !found.length ? h("p", {}, T("clean"))
      : h("ul", { class: "mistakes", id: "found" }, found.map((m) => h("li", {}, h("button", { type: "button", "data-ply": m.ply, onclick: () => look(m) }, h("strong", {}, T("mistake", m.ply + 1, game.names[m.ply % 2 ? 1 - game.starter : game.starter])), h("br"), T("cost", m.drop)))))),
    games, h("p", { class: "muted" }, T("about")));
  app.replaceChildren(...parts);
  board.update(true);
  show();
}
window.addEventListener("langchange", () => { if (game?.moves || game?.error || !code) render(); });
window.addEventListener("hashchange", () => { code = codeIn(decodeURIComponent(location.hash.slice(1))); load(); });
window.addEventListener("keydown", (e) => { if (!board || e.target.tagName === "INPUT") return; if (e.key === "ArrowLeft") move(step - 1); if (e.key === "ArrowRight") move(step + 1); });
render();
if (code) load();
