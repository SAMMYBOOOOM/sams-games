// The pages of Sea Battle, Salvo and Ship Powers. The rules are in rules.js, and everything around the
// boards in ../shell.js. Whatever is drawn comes from view(), so a player's page never shows more than
// they may know. With two on one device, a cover hides everything until the next player says they are ready.
import { h, storage } from "/assets/client.js";
import { runGame } from "../shell.js";
import { ICONS, MARKS, badge, ship, unsure } from "./art.js";
import { choose } from "./computer.js";
import { POWERS, SHIPS, SIZE, SPOTS, actor, around, canAct, cellsOf, crossOf, fits, mendable, ready, shotsFor, shuffleFleet, unfired, view } from "./rules.js";

export function runSea(id, rules, TEXT) {
const saved = storage("sea."), quiet = matchMedia("(prefers-reduced-motion: reduce)");
let parts = null, seas = [], ui = null;
let viewer = null;             // with two on one device, whose boards are on screen. null: the cover
let draft = shuffleFleet();    // the ships while they are being placed
let picks = [], power = null;  // the squares aimed at, and the power chosen
let game = null, round = 0, count = 0;

const local = () => ui.seat() === null;
const me = () => ui.seat() ?? viewer ?? 0;
const covered = () => local() && viewer === null && ui.game().winner === null;
const myGo = () => { const g = ui.game(); return !covered() && canAct(g, me()) && (!local() || actor(g) === viewer); };
const own = () => power === "shield" || power === "repair"; // these are aimed at your own sea
const place = (c) => [Math.floor(c / SIZE) + 1, (c % SIZE) + 1];
const names = (list) => list.map((i) => ui.T("s" + i)).join(ui.T("comma"));

// --- Placing ships -------------------------------------------------------------------------------------
const spotOf = (i, { at, down }) => { const long = SHIPS[i] * 10; return `left: ${(at % SIZE) * 10}%; top: ${Math.floor(at / SIZE) * 10}%; width: ${down ? 10 : long}%; height: ${down ? long : 10}%`; };
// The place nearest to where it was asked for that is inside the sea.
function inside(i, row, col, down) {
  const r = Math.max(0, Math.min(SIZE - (down ? SHIPS[i] : 1), row)), c = Math.max(0, Math.min(SIZE - (down ? 1 : SHIPS[i]), col));
  return { at: r * SIZE + c, down };
}
const withShip = (i, x) => draft.map((y, k) => (k === i ? x : y));
function turn(i, pivot) { // about the square that was tapped, or as near to it as there is room
  const old = draft[i], k = pivot === undefined ? 0 : Math.max(0, cellsOf(i, old).indexOf(pivot)), base = cellsOf(i, old)[k], down = !old.down;
  const row = Math.floor(base / SIZE) - (down ? k : 0), col = (base % SIZE) - (down ? 0 : k), far = (x) => Math.abs(Math.floor(x.at / SIZE) - row) + Math.abs((x.at % SIZE) - col);
  const found = Array.from({ length: SPOTS }, (_, at) => ({ at, down })).filter((x) => cellsOf(i, x) && fits(withShip(i, x))).sort((a, b) => far(a) - far(b))[0];
  if (!found) return;
  draft = withShip(i, found);
  Sound.play("doll");
  drawDraft(i);
}
function drawDraft(focus) {
  const layer = parts.placing.querySelector(".ships");
  layer.replaceChildren(...draft.map((x, i) => h("button", { type: "button", class: "ship", "data-ship": i, style: spotOf(i, x), "aria-label": ui.T("shipAt", ui.T("s" + i), ...place(x.at)), svg: ship(i, x.down), onpointerdown: (e) => grab(e, i), onkeydown: (e) => keys(e, i) })));
  if (focus !== undefined) layer.children[focus].focus({ preventScroll: true });
}
function keys(e, i) {
  const step = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[e.key];
  if (e.key === "Enter" || e.key === " ") { e.preventDefault(); return turn(i); }
  if (!step) return;
  e.preventDefault();
  const x = draft[i], now = inside(i, Math.floor(x.at / SIZE) + step[0], (x.at % SIZE) + step[1], x.down);
  if (fits(withShip(i, now))) { draft = withShip(i, now); drawDraft(i); }
}
function grab(e, i) {
  if (e.button || !e.isPrimary) return;
  e.preventDefault();
  const button = e.currentTarget, box = button.parentNode.getBoundingClientRect(), one = box.width / SIZE, old = draft[i];
  const pivot = Math.floor((e.clientY - box.y) / one) * SIZE + Math.floor((e.clientX - box.x) / one);
  let now = old, moved = false;
  button.setPointerCapture(e.pointerId);
  const move = (ev) => {
    const dx = (ev.clientX - e.clientX) / one, dy = (ev.clientY - e.clientY) / one;
    if (!moved && Math.hypot(dx, dy) < 0.35) return;
    moved = true;
    now = inside(i, Math.floor(old.at / SIZE) + Math.round(dy), (old.at % SIZE) + Math.round(dx), old.down);
    button.style.cssText = spotOf(i, now);
    button.classList.add("held");
    button.classList.toggle("bad", !fits(withShip(i, now)));
  };
  const end = (ev) => {
    for (const [name, f] of [["pointermove", move], ["pointerup", end], ["pointercancel", end]]) button.removeEventListener(name, f);
    if (ev.type === "pointerup" && !moved) return turn(i, pivot);
    if (ev.type === "pointerup" && fits(withShip(i, now))) { if (now.at !== old.at) Sound.play("doll"); draft = withShip(i, now); }
    if (button.isConnected) drawDraft();
  };
  for (const [name, f] of [["pointermove", move], ["pointerup", end], ["pointercancel", end]]) button.addEventListener(name, f);
}
function placed() {
  if (!myGo()) return;
  const ships = draft;
  draft = shuffleFleet(); // the next player must not see these
  if (local()) viewer = null;
  ui.act({ ships });
}

// --- Aiming -----------------------------------------------------------------------------------------------
const needed = (v) => (power && power !== "double" ? 1 : shotsFor(v, me(), power));
function mayAim(v, side, c) {
  if (!myGo() || v.phase !== "fire" || (side === "own") !== own()) return false;
  if (power === "shield" || power === "sonar") return true;
  if (power === "repair") return mendable(v, me()).includes(c);
  const free = new Set(unfired(v, me()));
  return power === "cross" ? crossOf(c).some((x) => free.has(x)) : free.has(c);
}
function press(side, c) {
  const v = view(ui.game(), me()), most = needed(v);
  if (!mayAim(v, side, c)) return;
  if (picks.includes(c)) { if (most === 1) return fire(); picks = picks.filter((x) => x !== c); } // a second tap fires a single shot
  else picks = most === 1 ? [c] : [...picks, c].slice(-most);
  ui.hint("");
}
function fire() {
  const v = view(ui.game(), me());
  if (!myGo() || v.phase !== "fire" || picks.length !== needed(v)) return;
  const m = { cells: picks, ...(power && { power }) };
  ui.act(m);
}
function usePower(k) {
  const v = view(ui.game(), me());
  if (!myGo() || !ready(v, me(), k)) return;
  power = power === k ? null : k;
  picks = [];
  ui.hint("");
}

// --- Drawing ----------------------------------------------------------------------------------------------
function sea(side) {
  const cells = Array.from({ length: SPOTS }, (_, c) => h("button", { type: "button", onclick: () => press(side, c) })), ships = h("div", { class: "ships", "aria-hidden": "true" });
  seas.push({ side, cells, ships, shown: Array(SPOTS).fill("") });
  return h("div", { class: "sea", role: "group", "aria-label": ui.T(side) }, ships, cells);
}
function drawSea({ side, cells, ships, shown }, v, hide) {
  const p = me(), q = 1 - p, mine = side === "own", { T } = ui, shots = hide ? [] : v.shots[mine ? q : p], fleet = hide ? null : v.fleets[mine ? p : q], lost = (hide ? null : v.sunk[mine ? p : q]) ?? [];
  const marks = new Map(shots.map((x) => [x.cell, x])), at = new Set((fleet ?? []).flatMap((x, i) => (x ? cellsOf(i, x) : [])));
  const key = JSON.stringify([fleet, lost]);
  if (ships.dataset.key !== key) { ships.dataset.key = key; ships.replaceChildren(...(fleet ?? []).flatMap((x, i) => (x ? [h("div", { class: "ship" + (lost.includes(i) ? " lost" : ""), style: spotOf(i, x), svg: ship(i, x.down) })] : []))); }
  const aimed = new Set(!hide && own() === mine ? picks : []), area = new Set(power === "cross" ? [...aimed].flatMap(crossOf) : power === "shield" || power === "sonar" ? [...aimed].flatMap(around) : []);
  const guard = mine && !hide && v.shield[p] !== null ? new Set(around(v.shield[p])) : new Set(), heard = new Map(mine || hide ? [] : v.scans[p].map((x) => [x.cell, x.n])), swept = new Set([...heard.keys()].flatMap(around));
  const last = !hide && v.last && (v.last.by === p) !== mine && v.last.shots ? new Set(v.last.shots.map((x) => x.cell)) : new Set();
  cells.forEach((b, c) => {
    const x = marks.get(c), kind = aimed.has(c) ? "aim" : x ? (x.hit === null ? "unsure" + (x.n + 1) : x.hit ? "hit" : "miss") : "";
    if (kind !== shown[c]) { b.innerHTML = kind.startsWith("unsure") ? unsure(x.n + 1) : MARKS[kind] ?? ""; shown[c] = kind; }
    const can = !hide && mayAim(v, side, c);
    b.classList.toggle("area", area.has(c));
    b.classList.toggle("guard", guard.has(c));
    b.classList.toggle("swept", swept.has(c));
    b.classList.toggle("last", last.has(c));
    heard.has(c) ? (b.dataset.heard = heard.get(c)) : delete b.dataset.heard;
    b.setAttribute("aria-disabled", String(!can));
    b.tabIndex = can ? 0 : -1;
    const what = [x ? T(x.hit === null ? "mUnsure" : x.hit ? "mHit" : "mMiss", x.n + 1) : "", at.has(c) ? T("mShip") : "", aimed.has(c) ? T("mAim") : "", heard.has(c) ? T("sonarIs", heard.get(c)) : ""].filter(Boolean).join(T("comma"));
    b.setAttribute("aria-label", `${T("square", ...place(c))}: ${what || T("empty")}`);
  });
}
// Splashes and explosions where the last shots landed.
function land(v) {
  const { last } = v;
  if (!last || quiet.matches) return;
  const { cells } = seas.find((x) => x.side === ((last.by === me()) === (last.t === "fire" || last.t === "sonar") ? "enemy" : "own"));
  (last.shots ?? (last.cell === undefined ? [] : [{ cell: last.cell, kind: last.t }])).forEach((x, i) => {
    const e = h("span", { class: "burst " + (x.kind ?? (x.blocked ? "shield" : x.hit ? "boom" : "splash")), style: `animation-delay: ${i * 90}ms`, onanimationend: () => e.remove() });
    cells[x.cell].append(e);
  });
}

runGame({
  id, TEXT, kind: "atsea", levels: ["easy", "medium", "hard"], pause: 1500, badge,
  rules: { ...rules, choose: (s, level) => choose(s, level) },
  options: {
    value: () => ({ silent: saved.get("silent") === "1", hidden: id === "salvo" && saved.get("hidden") === "1" }),
    panel: () => { const T = (k) => TEXT[I18N.lang][k]; return h("div", { class: "panel" }, h("h2", {}, T("options")), ["silent", ...(id === "salvo" ? ["hidden"] : [])].map((k) => h("label", { class: "check house" }, h("input", { type: "checkbox", id: k, checked: saved.get(k) === "1", onchange: (e) => saved.set(k, e.target.checked ? "1" : "0") }), h("span", {}, h("strong", {}, T(k)), h("small", {}, T(k + "About")))))); },
  },
  sound(g, before) {
    const { last } = view(g, me());
    if (g.phase === "place" || before.phase === "place") return "doll";
    if (last.t !== "fire") return { sonar: "sonar", shield: "check", repair: "chip" }[last.t];
    return last.sunk.length ? "sink" : last.hits ? "boom" : last.shots.every((x) => x.blocked) ? "stone" : "splash";
  },
  build(u) {
    ui = u;
    seas = [];
    const { T } = ui;
    parts = {
      cover: h("div", { class: "cover" }, h("span", { svg: ship(0) }), h("h2", {}), h("p", {}), h("button", { type: "button", class: "main", id: "imready", onclick: () => { viewer = actor(ui.game()); ui.hint(""); } }, T("imReady"))),
      placing: h("div", { class: "placing" }, h("div", { class: "sea" }, h("div", { class: "ships" })), h("div", { class: "row centre" }, h("button", { type: "button", id: "shuffle", onclick: () => { draft = shuffleFleet(); Sound.play("doll"); drawDraft(); } }, T("shuffle")), h("button", { type: "button", id: "placed", class: "main", onclick: placed }, T("done")))),
      enemy: h("div", { class: "enemy" }, sea("enemy")), own: h("div", { class: "own" }, h("small", { class: "title" }, T("own")), sea("own")),
      doubt: h("p", { class: "doubt" }), fleet: h("div", { class: "fleet" }),
      powers: id === "powers" && h("div", { class: "powers", role: "group", "aria-label": T("powers") }, Object.keys(POWERS).map((k) => h("button", { type: "button", "data-power": k, onclick: () => usePower(k) }, h("span", { svg: ICONS[k] }), h("b", {}, T("p_" + k)), h("small", {})))),
      fire: h("button", { type: "button", id: "fire", class: "main", onclick: fire }), hide: h("button", { type: "button", id: "hide", class: "main", onclick: () => { viewer = null; picks = []; power = null; ui.hint(""); } }, T("hide")),
    };
    parts.battle = h("div", { class: "battle" }, parts.enemy, parts.doubt, parts.powers || "", h("div", { class: "row centre" }, parts.fire, parts.hide), h("div", { class: "below" }, parts.own, parts.fleet));
    return [parts.cover, parts.placing, parts.battle];
  },
  status(u) {
    const g = u.game();
    if (g.winner !== null) return "";
    if (covered()) return " ";
    if (g.phase === "place") return u.T(myGo() ? "place" : "waitPlace");
    return local() && !myGo() ? u.T("hide") : "";
  },
  small(u) {
    const g = u.game(), { T } = u;
    if (covered()) return "";
    if (g.winner !== null) return T("allSunk");
    if (g.phase === "place") return myGo() ? T("placeHow") : "";
    const v = view(g, me()), { last } = v, mine = last?.by === me(), go = myGo(), ask = go ? (power ? T("a_" + power) : needed(v) > 1 ? T("aimMany", needed(v)) : T("aim")) : "";
    let said = "";
    if (last?.t === "sonar") said = mine ? T("sonarIs", last.n) : T("theySonar");
    else if (last?.t === "shield") said = T(mine ? "shieldUp" : "theyShield");
    else if (last?.t === "repair") said = T(mine ? "repaired" : "theyRepair");
    else if (last) {
      const landed = last.shots.filter((x) => !x.blocked).length, way = (a, b) => T(mine ? a : b);
      said = (!landed ? way("blocked", "theyBlocked") : landed > 1 ? T(mine ? "count" : "theyCount", last.hits, landed) : way(last.hits ? "hit" : "miss", last.hits ? "theyHit" : "theyMiss")) + (last.sunk.length ? ` ${T(mine ? "sank" : "theySank", names(last.sunk))}` : "");
    }
    if (power || (last && mine && go)) return power ? ask : said;
    return [said, ask].filter(Boolean).join(" ");
  },
  update(u, still) {
    ui = u;
    const g = ui.game(), { T } = ui, fresh = ui.online() ? g.round !== round : g !== game || g.round !== round;
    if (fresh) { viewer = null; draft = shuffleFleet(); }
    if (fresh || g.count !== count) { picks = []; power = null; }
    const moved = !fresh && !still && g.count === count + 1;
    game = g; round = g.round; count = g.count;
    const hide = covered(), go = myGo(), placing = g.phase === "place", v = view(g, me()), over = g.winner !== null;
    parts.cover.hidden = !hide;
    parts.placing.hidden = hide || !placing;
    parts.battle.hidden = hide || placing;
    if (hide) { const who = ui.nameOf(actor(g)); parts.cover.children[1].textContent = T("passTo", who); parts.cover.children[2].textContent = T("passAbout", who); parts.placing.querySelector(".ships").replaceChildren(); }
    else if (placing) {
      const mineNow = go ? draft : v.fleets[me()];
      if (go) { if (!parts.placing.querySelector(".held")) drawDraft(); } else parts.placing.querySelector(".ships").replaceChildren(...mineNow.map((x, i) => h("div", { class: "ship", style: spotOf(i, x), svg: ship(i, x.down) })));
      parts.placing.lastChild.style.visibility = go ? "" : "hidden";
    }
    for (const s of seas) drawSea(s, v, hide || placing);
    if (hide || placing) { parts.fleet.replaceChildren(); parts.doubt.replaceChildren(); return; }
    parts.battle.classList.toggle("turned", own());
    const q = 1 - me(), gone = v.sunk[q];
    parts.fleet.replaceChildren(h("small", { class: "title" }, T("fleet"), v.shield[q] !== null && !over && h("span", { class: "tag" }, T("shieldTag"))), ...(gone ? SHIPS.map((_, i) => h("div", { class: gone.includes(i) ? "gone" : "", style: `--long: ${SHIPS[i]}` }, h("span", { svg: ship(i) }), h("small", {}, T("s" + i)))) : [h("p", { class: "muted" }, `${T("silent")}: ${T("unknown")}`)]));
    const unclear = v.turns[me()].map((t, n) => ({ ...t, n })).filter((t) => v.options.hidden && !over && t.hits && t.hits < t.shots);
    parts.doubt.replaceChildren(...unclear.slice(-8).map((t) => h("span", {}, T("salvoIs", t.n + 1, t.hits, t.shots))));
    parts.doubt.hidden = !unclear.length;
    if (parts.powers) for (const b of parts.powers.children) {
      const k = b.dataset.power;
      b.setAttribute("aria-pressed", String(power === k));
      b.disabled = !go || !ready(v, me(), k);
      b.lastChild.textContent = v.sunk[me()].includes(POWERS[k].ship) ? "✕" : "×" + v.uses[me()][k];
    }
    const most = needed(v);
    parts.fire.hidden = over || (local() && !go);
    parts.fire.disabled = !go || picks.length !== most;
    parts.fire.textContent = most > 1 ? T("fireCount", picks.length, most) : T(power && power !== "cross" ? "use" : "fire");
    parts.hide.hidden = over || !local() || go;
    if (moved && g.last) land(v);
  },
});
}
