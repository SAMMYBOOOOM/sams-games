// Draws the boards while a game is on: one big one for each person playing here, and small ones for the others.
// They only look at the match, and never change it.
import { h } from "/assets/client.js";
import { SKIN, icon, piece, pile, portrait } from "./art.js";
import { keyName } from "./hand.js";
import { BAD, H, NEXT, POWERS, TOP, W, cellsOf, colourOf, copies, has, heightOf, pack, stonesWaiting, unpack } from "./rules.js";

const SEEN = H - TOP, still = matchMedia("(prefers-reduced-motion: reduce)");
const GOOD = [["guard", "shield"], ["bounce", "bounce"], ["calm", "coffee"], ["loud", "loud"]]; // where a player keeps each, and its icon
const ease = (k) => 1 - (1 - k) ** 3;
export const ratio = () => Math.min(3, window.devicePixelRatio || 1);
const set = (e, text) => { if (e.textContent !== String(text)) e.textContent = text; };
const css = (e, k, v) => { if (e.style.getPropertyValue(k) !== v) e.style.setProperty(k, v); };
const day = () => document.documentElement.dataset.theme === "day";

function backdrop(c, s) {
  const sky = c.createLinearGradient(0, 0, 0, SEEN * s), light = day();
  sky.addColorStop(0, light ? "#f4effc" : "#191430");
  sky.addColorStop(1, light ? "#d9cff0" : "#2c2150");
  c.fillStyle = sky;
  c.fillRect(0, 0, W * s, SEEN * s);
  c.fillStyle = light ? "#5a3f9026" : "#ffffff1c";
  for (let y = 1; y < SEEN; y++) for (let x = 1; x < W; x++) { c.beginPath(); c.arc(x * s, y * s, Math.max(0.7, s * 0.045), 0, 7); c.fill(); }
}
const moodOf = (g) => (heightOf(g) > 11 ? "scared" : "asleep");
const sheet = () => document.createElement("canvas");
function paint(canvas, g, s, options) {
  canvas.width = W * s;
  canvas.height = SEEN * s;
  pile(canvas.getContext("2d"), g, s, options);
  return canvas;
}

// --- A big board -----------------------------------------------------------------------------------------------
// keys: what to press for each power, or null on a phone. use(i): a power was pressed. T: the wording.
export function stage({ T, powerName, keys, use, pocket }) {
  const canvas = h("canvas", { class: "pit" }), c = canvas.getContext("2d"), pops = h("div", { class: "pops", "aria-live": "polite" }), effects = h("div", { class: "upon" }), coming = h("div", { class: "coming" }), stones = h("div", { class: "stones", "aria-hidden": "true" }, h("i"), h("b"));
  const kept = h("canvas", { class: "small" }), line = Array.from({ length: NEXT - 1 }, () => h("canvas", { class: "small" })), belt = h("div", { class: "belt" }), facts = h("dl", { class: "facts" }), title = h("b"), lamps = h("span", { class: "lamps" }), jar = h("div", { class: "jar" }, canvas, stones, coming, effects, pops);
  const element = h("section", { class: "side" }, h("header", {}, title, lamps),
    h("div", { class: "well" }, h("div", { class: "near" }, h("button", { type: "button", class: "keep", onclick: pocket }, h("small", {}, T("pocket")), kept), belt), jar, h("div", { class: "far" }, h("small", {}, T("next")), h("div", { class: "line" }, line), facts)));
  let s = 0, back = null, done = { key: "", canvas: sheet() }, clear = null, land = null, rise = null, bits = [], shown = {}, buttons = [], shaken = 0;

  function size(px) { // the side of one square, in CSS pixels
    s = Math.max(8, Math.floor(px * ratio()));
    canvas.width = W * s;
    canvas.height = SEEN * s;
    css(element, "--s", `${s / ratio()}px`);
    for (const k of [kept, ...line]) { const wide = k.clientWidth || 70; k.width = Math.round(wide * ratio()); k.height = Math.round(wide * 0.62 * ratio()); }
    back = null;
    done.key = "";
    shown = {};
  }
  function pop(text, kind = "") {
    const e = h("span", { class: kind }, text);
    pops.append(e);
    if (pops.childElementCount > 4) pops.firstChild.remove();
    setTimeout(() => e.remove(), 1300);
  }
  function burst(x, y, colour, n, far = 1) {
    if (still.matches) return;
    for (let i = 0; i < n && bits.length < 260; i++) { const a = Math.random() * 6.3, v = (2 + Math.random() * 6) * far; bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 4, left: 0.5 + Math.random() * 0.4, colour, r: 0.07 + Math.random() * 0.1 }); }
  }
  // What a move of this player did, to be acted out.
  function happened(did, g, now) {
    if (did.before && did.rows.length) {
      clear = { from: now, ms: still.matches ? 1 : 230, rows: did.rows, canvas: paint(sheet(), unpack(did.before), s, { mood: "awake" }) };
      for (const y of did.rows) for (let x = 0; x < W; x++) burst(x + 0.5, y - TOP + 0.5, SKIN[1 + ((x + y) % 10)].body, 3);
    } else if (did.a === "put" && did.cells && !did.blast && !did.fell && !did.out && !still.matches) {
      const own = new Set(did.cells.map(String)), held = did.came.length ? null : g;
      if (held) land = { from: now, ms: 150, cells: did.cells.map(([x, y]) => [x, y - TOP]), colour: colourOf(did.kind), canvas: paint(sheet(), g, s, { skip: own, mood: moodOf(g) }) };
    }
    if (did.blast) { for (const [x, y] of did.blast) burst(x + 0.5, y - TOP + 0.5, did.kind === "bomb" ? "#ffb347" : "#c9cfdd", 5, 1.5); if (did.kind === "bomb") shake(); }
    const up = (did.came ?? []).reduce((n, x) => n + (x.k === "stone" ? x.n : x.k === "quake" || x.k === "cata" ? 2 : 0), 0);
    if (up) { rise = { from: now + (clear?.from === now ? clear.ms : 0), ms: 170, n: up }; shake(); }
    if (did.chute) pop(T("x_chute"), "good");
    if (did.fell) { pop(T("fellPoints", did.lost), "bad"); for (let i = 0; i < 60; i++) burst(Math.random() * W, Math.random() * SEEN, SKIN[1 + (i % 10)].body, 2); }
    if (did.rows.length) {
      const words = [did.squeeze && T("x_squeeze"), did.rows.length > 1 && T("x_rows", did.rows.length), did.streak > 1 && T("x_streak", did.streak), did.empty && T("x_empty")].filter(Boolean);
      if (words.length) pop(words.join(" "), did.squeeze || did.rows.length > 3 || did.empty ? "great" : "");
    }
  }
  function shake() {
    if (still.matches || performance.now() - shaken < 200) return;
    shaken = performance.now();
    jar.animate([0, -5, 5, -3, 3, 0].map((x) => ({ transform: `translate(${x}px, ${Math.abs(x) / 2}px)` })), { duration: 260 });
  }

  // --- One frame -----------------------------------------------------------------------------------------------
  function draw(M, p, at, now, ms) {
    const P = M.players[p], g = P.g;
    if (!back) { back = sheet(); back.width = canvas.width; back.height = canvas.height; backdrop(back.getContext("2d"), s); }
    c.globalAlpha = 1;
    c.drawImage(back, 0, 0);
    const key = pack(g) + s;
    if (key !== done.key) { paint(done.canvas, g, s, { mood: moodOf(g) }); done.key = key; }
    if (!P.alive) c.globalAlpha = 0.35;
    if (clear && now < clear.from + clear.ms) {
      const k = Math.max(0, (now - clear.from) / clear.ms);
      for (let y = TOP; y < H; y++) {
        const Y = y - TOP, full = clear.rows.includes(y);
        if (full) { c.globalAlpha = 1 - k; const grow = k * s * 0.35; c.drawImage(clear.canvas, 0, Y * s, W * s, s, -grow, Y * s + grow / 2, W * s + 2 * grow, s - grow); c.globalAlpha = 1; } else c.drawImage(clear.canvas, 0, Y * s, W * s, s, 0, (Y + clear.rows.filter((r) => r > y).length * ease(k)) * s, W * s, s);
      }
    } else {
      clear = null;
      const k = rise ? Math.min(1, Math.max(0, (now - rise.from) / rise.ms)) : 1;
      if (land && now < land.from + land.ms && !rise) {
        c.drawImage(land.canvas, 0, 0);
        const t = (now - land.from) / land.ms, squash = 1 - 0.28 * Math.sin(t * Math.PI), low = Math.max(...land.cells.map(([, y]) => y)) + 1, mid = land.cells.reduce((n, [x]) => n + x + 0.5, 0) / land.cells.length;
        c.save();
        c.translate(mid * s, low * s);
        c.scale(1 + (1 - squash) * 0.35, squash);
        c.translate(-mid * s, -low * s);
        monsterOf(land);
        c.restore();
      } else { land = null; c.drawImage(done.canvas, 0, rise ? rise.n * s * (1 - ease(k)) : 0); }
      if (k >= 1) rise = null;
    }
    c.globalAlpha = 1;
    if (at) {
      const cells = cellsOf(at.kind, at.r), glow = SKIN[colourOf(at.kind)]?.body ?? "#ffcf3f";
      if (at.to > at.y) { // where it would land: a light on each square, and a beam down to it
        for (const x of new Set(cells.map(([a]) => a))) {
          const low = Math.max(...cells.filter(([a]) => a === x).map(([, b]) => b)) + 1;
          c.globalAlpha = day() ? 0.13 : 0.09;
          c.fillStyle = glow;
          c.fillRect((at.x + x) * s + s * 0.12, (at.y + low - TOP) * s, s * 0.76, (at.to - at.y) * s);
        }
        for (const [x, y] of cells) { const X = (at.x + x + 0.5) * s, Y = (at.to + y - TOP + 0.5) * s; c.globalAlpha = 0.32; c.fillStyle = glow; c.beginPath(); c.arc(X, Y, s * 0.36, 0, 7); c.fill(); c.globalAlpha = 0.95; c.beginPath(); c.arc(X, Y, s * 0.13, 0, 7); c.fill(); }
      }
      c.globalAlpha = 1;
    }
    if (has(P, "fog", now)) fog(now, Math.max(3, SEEN - heightOf(g) - 1));
    if (at) {
      c.save();
      c.translate(at.x * s, (at.y - TOP) * s);
      piece(c, at.kind, at.r, s, at.lock > 0 ? "happy" : "awake");
      if (at.lock > 0.35) { c.globalAlpha = (at.lock - 0.35) * 0.5; c.fillStyle = "#fff"; for (const [x, y] of cellsOf(at.kind, at.r)) { c.beginPath(); c.roundRect((x + 0.05) * s, (y + 0.05) * s, s * 0.9, s * 0.9, s * 0.3); c.fill(); } }
      c.restore();
    }
    if (has(P, "dark", now)) {
      const X = at ? (at.x + 1.5) * s : (W / 2) * s, Y = at ? (at.y - TOP + 1) * s : 0, d = c.createRadialGradient(X, Y, s * 1.6, X, Y, s * 4.6);
      d.addColorStop(0, "#07041200");
      d.addColorStop(1, "#070412fa");
      c.fillStyle = d;
      c.fillRect(0, 0, W * s, SEEN * s);
    }
    bits = bits.filter((b) => (b.left -= ms / 1000) > 0);
    for (const b of bits) { b.x += (b.vx * ms) / 1000; b.y += (b.vy * ms) / 1000; b.vy += (16 * ms) / 1000; c.globalAlpha = Math.min(1, b.left * 2.5); c.fillStyle = b.colour; c.beginPath(); c.arc(b.x * s, b.y * s, b.r * s, 0, 7); c.fill(); }
    c.globalAlpha = 1;
    words(M, p, P, now);
  }
  const monsterOf = (x) => { const g = Array.from({ length: H }, () => Array(W).fill(0)); for (const [a, b] of x.cells) if (b >= -TOP) g[b + TOP][a] = x.colour * 8; pile(c, g, s, { mood: "happy" }); };
  function fog(now, top) {
    const t = now / 1000;
    c.fillStyle = "#cfd6e6";
    c.fillRect(0, (top + 0.7) * s, W * s, SEEN * s);
    for (let i = 0; i < 9; i++) { c.beginPath(); c.arc((i * 1.25 + Math.sin(t + i) * 0.5) * s, (top + 0.8 + Math.sin(t * 1.3 + i * 2) * 0.25) * s, s * 1.15, 0, 7); c.fill(); }
    c.fillStyle = "#b4bed4";
    c.globalAlpha = 0.6;
    for (let i = 0; i < 14; i++) { c.beginPath(); c.arc((((i * 2.3 + t * 0.5) % 11) - 1) * s, (top + 2 + ((i * 1.7) % (SEEN - top))) * s, s * 0.8, 0, 7); c.fill(); }
    c.globalAlpha = 1;
  }

  // --- Everything around the board, changed only when it is different ---------------------------------------------
  function words(M, p, P, now) {
    const faint = P.swapped, pocketed = (P.pocket ?? "-") + faint;
    if (shown.pocket !== pocketed) { shown.pocket = pocketed; portrait(kept, P.pocket, faint); }
    const next = P.q.slice(0, line.length).join();
    if (shown.next !== next) { shown.next = next; line.forEach((k, i) => portrait(k, P.q[i])); }
    const waiting = stonesWaiting(P), ripe = P.wait.some((op) => op.k === "stone" && op.due <= now);
    if (shown.waiting !== waiting) { shown.waiting = waiting; css(stones, "--n", String(Math.min(SEEN, waiting))); set(stones.lastChild, waiting || ""); }
    stones.classList.toggle("ripe", ripe);
    // What is on its way, and what is upon this player now
    const due = P.wait.filter((op) => op.k !== "stone" && op.k !== "grid" && op.from !== null), list = due.map((op) => op.id).join();
    if (shown.due !== list) { shown.due = list; coming.replaceChildren(...due.map((op) => h("span", {}, h("i", { svg: icon(op.k) }), powerName(op.k)))); }
    const on = [...BAD.filter((k) => has(P, k, now)).map((k) => [k, P.fx[k], "bad"]), (P.still || P.stuck > 0) && ["stuck", 0, "bad"], ...GOOD.filter(([k]) => P[k] > now).map(([k, mark]) => [mark, P[k], "good"]), has(P, "gold", now) && ["gold", P.fx.gold, "good"], ...M.potatoes.filter((b) => b.p === p).map((b) => ["potato", b.at, "bad hot"])].filter(Boolean);
    const upon = on.map(([k, to]) => k + (to ? Math.ceil((to - now) / 1000) : "")).join();
    if (shown.upon !== upon) { shown.upon = upon; effects.replaceChildren(...on.map(([k, to, kind]) => h("span", { class: kind, title: powerName(k) }, h("i", { svg: icon(k) }), to ? Math.max(0, Math.ceil((to - now) / 1000)) : ""))); }
    for (const k of ["dizzy", "flip", "jam", "wind"]) jar.classList.toggle(k, has(P, k, now));
    element.classList.toggle("locked", has(P, "jam", now));
    element.classList.toggle("out", !P.alive);
    // Powers
    const kit = P.pow.map((x) => x.k).join();
    if (shown.kit !== kit) {
      shown.kit = kit;
      buttons = P.pow.map((x, i) => h("button", { type: "button", class: `power ${POWERS[x.k].group}`, "data-power": x.k, "aria-label": powerName(x.k), onpointerdown: (e) => { e.preventDefault(); use(i); }, onclick: (e) => { if (e.detail === 0) use(i); } }, h("i", { svg: icon(x.k) }), h("span", {}, powerName(x.k)), h("kbd", {}, keys?.()?.[i] ? keyName(keys()[i]) : "")));
      belt.replaceChildren(...buttons);
    }
    P.pow.forEach((x, i) => {
      const left = Math.max(0, x.ready - now), k = Math.round((100 * left) / (POWERS[x.k].cool * 1000)), b = buttons[i];
      css(b, "--left", `${Math.min(100, k)}%`);
      b.classList.toggle("ready", !left);
      if (!left && shown["r" + i] === false && M.phase === "play") b.animate([{ transform: "scale(1)" }, { transform: "scale(1.12)" }, { transform: "scale(1)" }], { duration: 300 });
      shown["r" + i] = !left;
      if (x.k === "copy") { const as = copies(M, p)[0] ?? "copy"; if (shown.as !== as) { shown.as = as; b.querySelector("i").innerHTML = icon(as); } }
    });
  }
  return { element, canvas, size, draw, happened, pop, title, lamps, facts, jar, relabel() { set(element.querySelector(".keep small"), T("pocket")); set(element.querySelector(".far small"), T("next")); facts.replaceChildren(); shown = {}; }, clearAll() { clear = land = rise = null; bits = []; pops.replaceChildren(); shown = {}; } };
}

// --- A small board ------------------------------------------------------------------------------------------------
// A computer playing here shows where its piece is going. For people online only what has landed is known.
export function rival({ T, powerName, aim }) {
  const canvas = h("canvas"), c = canvas.getContext("2d"), title = h("b"), lamps = h("span", { class: "lamps" }), note = h("small"), stones = h("i", { class: "heap" }), signs = h("span", { class: "signs" });
  const element = h("button", { type: "button", class: "rival", onclick: (e) => { aim(); e.currentTarget.blur(); } }, h("span", { class: "who" }, title, lamps), h("span", { class: "view" }, canvas, stones, signs), note);
  let s = 0, key = "", sign = "", flash = 0, last = "";
  const copy = sheet();
  return {
    element, title, lamps,
    size(px) { s = Math.max(3, Math.floor(px * ratio())); canvas.width = W * s; canvas.height = SEEN * s; css(element, "--s", `${s / ratio()}px`); key = ""; },
    draw(M, p, now, aimed) {
      const P = M.players[p], packed = typeof P.g === "string" ? P.g : pack(P.g), plan = P.robot?.to && P.robot.n === P.pieces && P.alive && M.phase === "play" ? P.robot : null;
      if (packed + s + day() !== key) {
        key = packed + s + day();
        copy.width = W * s; copy.height = SEEN * s;
        const k = copy.getContext("2d"), g = typeof P.g === "string" ? unpack(P.g) : P.g;
        backdrop(k, s);
        pile(k, g, s, { mood: moodOf(g) });
        last = "";
        flash = now;
      }
      const t = plan ? Math.min(1, Math.max(0, (now - plan.from) / Math.max(1, plan.at - plan.from))) : 0, frame = `${plan ? Math.round(t * 30) : P.cur}${P.alive}${has(P, "fog", now)}`;
      if (frame !== last) {
        last = frame;
        c.globalAlpha = P.alive ? 1 : 0.35;
        c.clearRect(0, 0, canvas.width, canvas.height);
        c.drawImage(copy, 0, 0);
        if (plan) {
          const k = Math.min(1, t / 0.6), x = Math.round(3 + (plan.to.x - 3) * k), y = t < 0.94 ? Math.min(plan.to.y, TOP - 1 + Math.floor(t * 5)) : plan.to.y;
          c.save(); c.translate(x * s, (y - TOP) * s); piece(c, plan.cur, t > 0.3 ? plan.to.r : 0, s); c.restore();
        }
        c.globalAlpha = 1;
        if (has(P, "fog", now)) { c.fillStyle = "#cfd6e6e0"; c.fillRect(0, 6 * s, canvas.width, canvas.height); }
      }
      const waiting = P.stones ?? stonesWaiting(P), on = [...BAD.filter((k) => has(P, k, now)), ...GOOD.filter(([k]) => P[k] > now).map(([, mark]) => mark), ...M.potatoes.filter((b) => b.p === p).map(() => "potato")].filter(Boolean), list = on.join();
      css(stones, "--n", String(Math.min(SEEN, waiting)));
      if (list !== sign) { sign = list; signs.replaceChildren(...on.map((k) => h("i", { title: powerName(k), svg: icon(k) }))); }
      element.classList.toggle("out", !P.alive);
      element.classList.toggle("aimed", aimed);
      element.classList.toggle("flip", has(P, "flip", now));
      set(note, M.options.goal === "points" ? `${P.points}` : P.alive ? `${T("rows")} ${P.rows}` : T("x_out"));
    },
  };
}
