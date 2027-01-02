// Draws Hold Till Dawn on one canvas: the ground once per place, then everything standing on it from back to
// front, then the dark with holes for every light, and last whatever glows. It only looks at the game, and
// keeps what is just for show (sparks, ink, shaking) to itself.
import { BUILDS, FOES, WEAPONS } from "./data.js";
import { DOG, K, MARKS, THING_HEIGHT, Z, boxColour, build, crate, fallen, figure, generator, lookOf, mark, roleLook, ROLE_COLOUR, shade, thing, weapon } from "./art.js";
import { cast, codeAt, costOf, lampsOn, standing, working } from "./rules.js";

const { cos, sin, PI, max, min, abs, round, floor, hypot, atan2, random: rnd } = Math, TAU = PI * 2, WALL = 1.25;
// Colours for each place: two floors, rooms, walls, what is painted on the ground, the dark, and two neons
const LOOK = {
  station: { a: "#5b6274", b: "#4b515f", room: "#7b7467", wall: "#6d6377", line: "#b9b074", night: [46, 56, 104], neon: ["#ff3d7f", "#3df5ff"] },
  hospital: { a: "#6b7f83", b: "#7b9294", room: "#88a09a", wall: "#7d9599", line: "#a8c3bd", night: [40, 62, 92], neon: ["#5dffb0", "#ff5d6a"] },
  subway: { a: "#5a586b", b: "#686579", room: "#77707f", wall: "#6c6284", line: "#c9a23a", night: [44, 46, 92], neon: ["#ffb03d", "#5d8bff"] },
  mall: { a: "#6b5d78", b: "#7a6b87", room: "#8f7c92", wall: "#7d688c", line: "#a58fb5", night: [56, 44, 100], neon: ["#ff7ad9", "#ffe45d"] },
  harbour: { a: "#56666f", b: "#62737b", room: "#7a6b55", wall: "#5b6d78", line: "#c2a24a", night: [34, 56, 98], neon: ["#3dd6ff", "#ff8a3d"] },
  roofs: { a: "#625e6b", b: "#6e6a78", room: "#7d6a55", wall: "#6b6072", line: "#8f8799", night: [50, 48, 108], neon: ["#ff4d6d", "#8f7dff"] },
  funfair: { a: "#5d5566", b: "#756372", room: "#7a5f6e", wall: "#7a4f72", line: "#ffcf6b", night: [62, 40, 96], neon: ["#ffcf3d", "#ff4fa3"] },
  graveyard: { a: "#4c5a50", b: "#6d6c66", room: "#6f655b", wall: "#6a6a78", line: "#8fa08a", night: [34, 58, 78], neon: ["#8fffcf", "#9f8dff"] },
};
const TRAIT_GLOW = { armoured: "#c3cde0", swift: "#5fe0d0", giant: "#ff6b6b", mending: "#7ddf8f", bursting: "#ff8a4d", frosty: "#8fdcff", charged: "#a99bff", golden: "#ffd166" };
const hash = (x, y) => { let n = (x * 374761393 + y * 668265263) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
const make = (w, h) => { const e = document.createElement("canvas"); e.width = max(1, round(w)); e.height = max(1, round(h)); return [e, e.getContext("2d")]; };
const glows = new Map();
function glow(colour) { // a soft round light
  if (!glows.has(colour)) { const [e, c] = make(128, 128), g = c.createRadialGradient(64, 64, 0, 64, 64, 64), n = parseInt(colour.slice(1), 16), rgb = `${n >> 16},${(n >> 8) & 255},${n & 255}`; for (const [at, a] of [[0, 1], [0.25, 0.72], [0.5, 0.34], [0.75, 0.1], [1, 0]]) g.addColorStop(at, `rgba(${rgb},${a})`); c.fillStyle = g; c.fillRect(0, 0, 128, 128); glows.set(colour, e); }
  return glows.get(colour);
}

export function stage(canvas) {
  const c = canvas.getContext("2d", { alpha: false }), [dim, l] = make(1, 1);
  let W = null, S = 48, dpr = 1, wide = 0, high = 0, ground = null, gc = null, G = 40, look = LOOK.station, walls = null, lows = [], signs = [], sprites = new Map(), base = 48, place = null, zoom = 1;
  const cam = { x: 0, y: 0, set: false }, bits = [], lines = [], rings = [], flashes = [], hints = [], talks = [], falling = [], steps = new Map();
  let shake = 0, white = 0, freeze = 0, calm = false, rough = 0, pace = 16, slowFor = 0; // rough: 1 or 2 when the device can't keep up, for less detail
  const X = (x) => (x - cam.x) * S + wide / 2, Y = (y) => (y - cam.y) * S * K + high / 2;

  function resize() {
    const box = canvas.getBoundingClientRect(), touch = matchMedia("(pointer: coarse)").matches;
    dpr = min(window.devicePixelRatio || 1, (touch ? 1.75 : 1.5) * [1, 0.78, 0.6][rough]);
    wide = canvas.width = max(2, round(box.width * dpr)); high = canvas.height = max(2, round(box.height * dpr));
    base = round(max(Math.sqrt(box.width * box.height) / 18.5, 30) * dpr);
    S = base;
    dim.width = max(2, wide >> 2); dim.height = max(2, high >> 2);
    sprites = new Map();
    if (W) paint();
  }

  // --- The place ---------------------------------------------------------------------------------------------------
  function setWorld(w) { W = w; if (place !== W.map || !ground) { place = W.map; paint(); cam.set = false; bits.length = lines.length = rings.length = flashes.length = falling.length = 0; } }
  function paint() {
    const { w, h, rows, things, core } = W.map;
    look = LOOK[W.map.place];
    G = min(base, 52);
    [ground, gc] = make(w * G, h * G * K);
    const g = gc, D = G * K, at = (x, y) => rows[y]?.[x] ?? "#", deep = (ch) => ch === "%";
    const colour = { ".": look.a, ",": look.b, _: look.room, "+": "#3a3040", "~": look.a, "=": "#4a4450", "#": "#181620", o: look.a };
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const ch = at(x, y), n = hash(x, y), px = x * G, py = y * D;
      if (deep(ch)) { // far below, or the sea
        if (W.map.place === "harbour") { g.fillStyle = shade("#16324a", (n - 0.5) * 0.2); g.fillRect(px, py, G + 1, D + 1); g.strokeStyle = "rgba(150,210,235,.16)"; g.lineWidth = G * 0.03; g.beginPath(); g.ellipse(px + G * n, py + D * 0.5, G * 0.34, D * 0.1, 0, PI, TAU); g.stroke(); } else { g.fillStyle = "#0a0b17"; g.fillRect(px, py, G + 1, D + 1); if (n > 0.66) { g.fillStyle = ["#ffd16655", "#ff8a4d44", "#8fdcff44"][floor(n * 97) % 3]; g.fillRect(px + G * ((n * 13) % 0.8), py + D * ((n * 29) % 0.8), G * 0.07, G * 0.07); } if (x % 7 === 3) { g.fillStyle = "rgba(255,190,110,.05)"; g.fillRect(px, py, G * 0.5, D + 1); } }
        continue;
      }
      g.fillStyle = shade(colour[ch] ?? look.a, (n - 0.5) * (ch === "." ? 0.035 : 0.08));
      g.fillRect(px, py, G + 1, D + 1);
      if (ch === "_" || (ch === "," && !["station", "harbour", "funfair"].includes(W.map.place))) { g.strokeStyle = "rgba(0,0,0,.13)"; g.lineWidth = 1; g.strokeRect(px + 0.5, py + 0.5, G, D); }
      if (ch === "_" && ["roofs", "harbour"].includes(W.map.place)) { g.fillStyle = "rgba(0,0,0,.2)"; for (let i = 1; i < 4; i++) g.fillRect(px, py + (D * i) / 4, G, 1.5); }
      if (ch === "_" && W.map.place === "station" && at(x, y - 1) === ",") { g.fillStyle = look.line; g.fillRect(px, py + D * 0.38, G + 1, D * 0.2); }
      for (let i = 0; i < 4; i++) { const a = hash(x * 7 + i, y * 13 + i * 3); g.fillStyle = a > 0.5 ? "rgba(255,255,255,.045)" : "rgba(0,0,0,.09)"; g.fillRect(px + a * G * 0.9, py + ((a * 7919) % 1) * D * 0.9, G * (0.03 + (a % 0.1)), G * 0.035); }
      if (ch === "." && W.map.place === "graveyard" && n > 0.3) { g.strokeStyle = n > 0.7 ? "rgba(150,190,140,.35)" : "rgba(20,34,26,.4)"; g.lineWidth = G * 0.03; g.beginPath(); for (let i = 0; i < 4; i++) { const q = hash(x * 5 + i, y * 3) * G * 0.9, r = hash(x, y * 7 + i) * D * 0.8 + D * 0.15; g.moveTo(px + q, py + r); g.lineTo(px + q + G * 0.05, py + r - D * 0.18); } g.stroke(); }
      if (W.map.place === "funfair" && ch === "." && n > 0.9) { g.fillStyle = ["#ff7ad066", "#ffd16666", "#5fe0d066"][floor(n * 311) % 3]; for (let i = 0; i < 3; i++) g.fillRect(px + hash(x + i, y) * G * 0.8, py + hash(x, y + i) * D * 0.8, G * 0.07, G * 0.05); }
      if (n > 0.972 && ch !== "_") { // a crack, each with its own shape
        let cx = px + G * hash(x, y + 9), cy = py + D * hash(x + 5, y), way = hash(x + 2, y + 2) * TAU;
        g.strokeStyle = "rgba(0,0,0,.3)"; g.lineWidth = G * 0.022; g.beginPath(); g.moveTo(cx, cy);
        for (let i = 0; i < 6; i++) { way += (hash(x + i * 3, y + 31) - 0.5) * 1.7; cx += cos(way) * G * 0.24; cy += sin(way) * D * 0.24; g.lineTo(cx, cy); if (i === 2) { g.lineTo(cx + cos(way + 1.1) * G * 0.3, cy + sin(way + 1.1) * D * 0.3); g.moveTo(cx, cy); } }
        g.stroke();
      }
      if (ch === "=") { g.fillStyle = "#57402f"; for (const i of [0.1, 0.45, 0.8]) g.fillRect(px + G * i, py, G * 0.16, D + 1); }
      if (ch === "+") { const r = g.createLinearGradient(px, py, px, py + D); g.fillStyle = "rgba(200,40,60,.25)"; g.fillRect(px, py, G + 1, D + 1); void r; }
    }
    for (let i = 0; i < (w * h) / 26; i++) { // worn and damp patches over several tiles, so that it isn't a grid
      const x = hash(i, 77) * w, y = hash(77, i) * h, r = 0.8 + hash(i, 5) * 2.4, e = g.createRadialGradient(x * G, y * D, 0, x * G, y * D, r * G), dark2 = hash(i, 9) > 0.42;
      if (["#", "%"].includes(at(floor(x), floor(y)))) continue;
      e.addColorStop(0, dark2 ? "rgba(8,10,24,.2)" : "rgba(235,235,255,.055)"); e.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = e; g.fillRect((x - r) * G, (y - r) * D, 2 * r * G, 2 * r * D);
    }
    // Rails, water with the neon in it, and edges
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const ch = at(x, y), px = x * G, py = y * D;
      if (ch === "=") { g.fillStyle = "#a9b2c0"; g.fillRect(px, py + D * (at(x, y - 1) === "=" ? 0.62 : 0.3), G + 1, D * 0.09); }
      if (ch === "~") { const r = G * 0.34, p = (i, j) => at(x + i, y + j) === "~"; g.fillStyle = "#26405c"; g.beginPath(); g.roundRect(px - (p(-1, 0) ? 1 : 0), py - (p(0, -1) ? 1 : 0), G + 2, D + 2, [p(-1, 0) || p(0, -1) ? 0 : r, p(1, 0) || p(0, -1) ? 0 : r, p(1, 0) || p(0, 1) ? 0 : r, p(-1, 0) || p(0, 1) ? 0 : r]); g.fill(); const q = hash(x + 3, y * 5); if (q > 0.45) { g.fillStyle = `${look.neon[q > 0.72 ? 1 : 0]}26`; g.beginPath(); g.ellipse(px + G * q, py + D * 0.5, G * 0.07, D * (0.25 + q * 0.3), 0, 0, TAU); g.fill(); } if (q < 0.6) { g.fillStyle = "rgba(190,225,255,.12)"; g.fillRect(px + G * q * 0.6, py + D * (0.15 + q), G * 0.45, D * 0.06); } }
      if (!deep(ch) && ch !== "#" && deep(at(x, y + 1))) { g.fillStyle = "#3d3a46"; g.fillRect(px, py + D, G + 1, D * 0.34); g.fillStyle = look.line; g.fillRect(px, py + D * 0.93, G + 1, D * 0.09); }
      if (!deep(ch) && ch !== "#") for (const i of [-1, 1]) if (deep(at(x + i, y))) { g.fillStyle = look.line; g.fillRect(px + (i > 0 ? G * 0.94 : 0), py, G * 0.06, D + 1); }
      if (ch !== "#" && !deep(ch) && at(x, y - 1) === "#") { const s = g.createLinearGradient(0, py, 0, py + D * 0.5); s.addColorStop(0, "rgba(0,0,0,.42)"); s.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = s; g.fillRect(px, py, G + 1, D * 0.5); }
    }
    g.fillStyle = "rgba(255,209,102,.12)"; g.beginPath(); g.ellipse(core[0] * G, core[1] * D, G * 4.6, D * 3.6, 0, 0, TAU); g.lineWidth = G * 0.09; g.strokeStyle = "rgba(255,209,102,.2)"; g.stroke();
    // What each wall looks like
    walls = new Array(w * h).fill(null);
    lows = []; signs = [];
    for (const [k, x, y, a, b, n] of things) {
      if (k === "sign") { signs.push({ x, y, w: a, n }); continue; }
      if (k === "lamp") { lows.push({ k, x, y, w: 1, d: 1, n, key: y + 0.55 }); continue; }
      if (["container", "block", "pillar", "hut", "stall", "crypt", "hedge", "tree"].includes(k)) { for (let j = y; j < y + b; j++) for (let i = x; i < x + a; i++) if (at(i, j) === "#") walls[j * w + i] = { k, c: k === "container" ? boxColour(n) : k === "hut" ? "#7d7086" : k === "stall" ? ["#b8434f", "#3f7fa8", "#c98f2e", "#4f8f5f"][n % 4] : k === "crypt" ? "#7f8494" : k === "hedge" ? "#3b5f41" : k === "tree" ? "#33523a" : k === "pillar" ? shade(look.wall, 0.16) : shade(look.wall, (n - 3.5) * 0.05), i: i - x, n }; continue; }
      if (THING_HEIGHT[k]) lows.push({ k, x, y, w: a, d: b, n, key: y + b - 0.12 });
    }
  }
  function wallRow(y, x0, x1) {
    const { w, h, rows } = W.map, H = WALL * S * Z, D = S * K;
    for (let x = x0; x <= x1; x++) {
      if (rows[y]?.[x] !== "#") continue;
      const own = walls[y * w + x], px = X(x), py = Y(y), col = own?.c ?? look.wall, n = hash(x, y * 3), open = y + 1 < h && rows[y + 1][x] !== "#", tall = own?.k === "pillar" ? H * 1.15 : own?.k === "hedge" ? H * 0.72 : H;
      if (own?.k === "tree") { c.fillStyle = "#3a2c24"; c.fillRect(px + S * 0.38, py + D - H * 1.1, S * 0.24, H * 1.1); for (const [i, j, r] of [[0.5, 1.15, 0.56], [0.24, 1.45, 0.4], [0.76, 1.5, 0.42], [0.5, 1.85, 0.38]]) { c.fillStyle = shade(col, j > 1.4 ? 0.1 : -0.15); c.beginPath(); c.ellipse(px + S * i, py + D - H * j, S * r, S * r * 0.8, 0, 0, TAU); c.fill(); } continue; }
      if (open) {
        c.fillStyle = shade(col, -0.34); c.fillRect(px, py + D - tall, S + 1, tall + 1);
        if (own?.k === "hedge") { c.fillStyle = shade(col, -0.18); for (let i = 0; i < 5; i++) c.fillRect(px + S * hash(x * 3 + i, y), py + D - tall * (0.2 + 0.7 * hash(x, y * 5 + i)), S * 0.14, S * 0.09); } else if (own?.k === "stall") { for (let i = 0; i < 4; i++) { c.fillStyle = i % 2 ? "#efe4cf" : col; c.beginPath(); c.moveTo(px + (i * S) / 4, py + D - tall); c.lineTo(px + ((i + 1) * S) / 4, py + D - tall); c.lineTo(px + ((i + 1) * S) / 4, py + D - tall * 0.66); c.lineTo(px + ((i + 0.5) * S) / 4, py + D - tall * 0.56); c.lineTo(px + (i * S) / 4, py + D - tall * 0.66); c.fill(); } } else if (own?.k === "crypt") { c.fillStyle = "rgba(0,0,0,.22)"; c.fillRect(px, py + D - tall * 0.5, S + 1, 1.5); if (own.i % 2 === 0) { c.fillStyle = "#14161f"; c.beginPath(); c.moveTo(px + S * 0.3, py + D); c.lineTo(px + S * 0.3, py + D - tall * 0.5); c.quadraticCurveTo(px + S * 0.5, py + D - tall * 0.78, px + S * 0.7, py + D - tall * 0.5); c.lineTo(px + S * 0.7, py + D); c.fill(); } } else if (own?.k === "container") { c.fillStyle = shade(col, -0.48); for (let i = 0; i < 5; i++) c.fillRect(px + (i * S) / 5, py + D - tall * 0.9, S * 0.07, tall * 0.8); } else if (!own || own.k === "block" || own.k === "hut") {
          c.fillStyle = "rgba(0,0,0,.2)"; for (let i = 1; i < 5; i++) c.fillRect(px, py + D - (tall * i) / 5, S + 1, 1.5);
          if (y > 0 && n > 0.62) { const on = n > 0.86; c.fillStyle = on ? "#d9a860" : "#1d2536"; c.fillRect(px + S * 0.24, py + D - tall * 0.78, S * 0.5, tall * 0.42); c.fillStyle = "rgba(0,0,0,.5)"; c.fillRect(px + S * 0.47, py + D - tall * 0.78, S * 0.04, tall * 0.42); }
        }
        c.fillStyle = "rgba(0,0,0,.35)"; c.fillRect(px, py + D - tall * 0.08, S + 1, tall * 0.08);
      }
      c.fillStyle = col; c.fillRect(px, py - tall, S + 1, D + 1);
      c.fillStyle = "rgba(255,255,255,.1)";
      if (rows[y - 1]?.[x] !== "#") c.fillRect(px, py - tall, S + 1, max(1, S * 0.05));
      if (open) { c.fillStyle = "rgba(255,255,255,.2)"; c.fillRect(px, py - tall + D - S * 0.05, S + 1, S * 0.05); }
      if (rows[y]?.[x - 1] !== "#") { c.fillStyle = "rgba(255,255,255,.08)"; c.fillRect(px, py - tall, S * 0.05, D); }
      if (own?.k === "stall") { c.fillStyle = "#efe4cf"; for (let i = 1; i < 4; i += 2) c.fillRect(px + (i * S) / 4, py - tall, S / 4, D + 1); }
      if (own?.k === "hedge") { c.fillStyle = "rgba(160,210,150,.16)"; for (let i = 0; i < 4; i++) c.fillRect(px + S * hash(x + i, y * 9), py - tall + D * hash(x * 9, y + i), S * 0.16, S * 0.08); }
      if (own?.k === "container") { c.fillStyle = "rgba(0,0,0,.14)"; for (let i = 0; i < 4; i++) c.fillRect(px + (i * S) / 4, py - tall, S * 0.05, D); }
    }
  }

  // --- Enemies, kept as small pictures ---------------------------------------------------------------------------------------
  function sprite(k, a, step, attack) {
    const f = lookOf(k), flip = cos(a) < -0.01, b = flip ? PI - a : a, way = round(((((b + PI / 2) % TAU) + TAU) % TAU) / (PI / 4)) % 8, pace = floor(step * 4) % 4, key = `${k}${way}${pace}${attack ? "!" : ""}`;
    let s = sprites.get(key);
    if (!s) {
      const big = f.shape ? 1 : max(1, (f.w ?? 0.44) / 0.6), w = S0() * (1.9 + big * 0.9), h = S0() * ((f.h ?? 1.2) * Z * 1.35 + 0.95), [e, x] = make(w, h);
      x.translate(w / 2, h - S0() * 0.5);
      const R = FOES[k].r * S0(), sh = x.createRadialGradient(0, 0, R * 0.3, 0, 0, R * 1.25);
      sh.addColorStop(0, "rgba(0,0,0,.5)"); sh.addColorStop(1, "rgba(0,0,0,0)"); x.save(); x.scale(1, 0.5); x.fillStyle = sh; x.fillRect(-R * 1.3, -R * 1.3, R * 2.6, R * 2.6); x.restore();
      const eyes = figure(x, S0(), f, way * (PI / 4) - PI / 2, pace / 4, { attack });
      const mid = eyes.length ? [eyes.reduce((n, q) => n + q[0], 0) / eyes.length, eyes[0][1]] : null, lights = mid && make(S0() * 0.5, S0() * 0.3); // both eyes in one picture
      if (lights) for (const q of eyes) { const r = S0() * (f.boss ? 0.15 : 0.11); lights[1].globalCompositeOperation = "lighter"; lights[1].drawImage(glow(f.eyes), S0() * 0.25 + q[0] - mid[0] - r, S0() * 0.15 - r, r * 2, r * 2); }
      s = { e, w, h, mid, lights: lights?.[0], colour: f.eyes };
      sprites.set(key, s);
      if (sprites.size > 1400) sprites.delete(sprites.keys().next().value);
    }
    return [s, flip];
  }
  const S0 = () => base;

  // --- What just happened ---------------------------------------------------------------------------------------------------------------
  const bit = (x, y, z, colour, more = {}) => { if (bits.length > (calm ? 160 : [520, 200, 90][rough])) bits.shift(); const a = rnd() * TAU, v = more.v ?? 2; bits.push({ x, y, z, vx: cos(a) * v * rnd(), vy: sin(a) * v * rnd(), vz: (more.up ?? 2) * rnd(), t: 0, life: (more.life ?? 0.5) * (0.6 + rnd() * 0.7), colour, size: more.size ?? 0.06, grow: more.grow ?? 0, glow: more.glow, fall: more.fall ?? 7, soft: more.soft, a: more.a }); };
  const many = (n, ...rest) => { for (let i = 0; i < (calm || rough ? n / (1 + rough) : n); i++) bit(...rest); };
  function ink(x, y, r, colour = "#0d0a16") { // stays on the ground
    if (!gc || codeAt(W, x, y) === 1 || codeAt(W, x, y) === 3) return;
    gc.fillStyle = colour; gc.globalAlpha = 0.5 + rnd() * 0.3;
    for (let i = 0; i < 6; i++) { const a = rnd() * TAU, d = rnd() * r; gc.beginPath(); gc.ellipse((x + cos(a) * d) * G, (y + sin(a) * d) * G * K, G * r * (0.1 + rnd() * 0.3), G * r * (0.07 + rnd() * 0.2), a, 0, TAU); gc.fill(); }
    gc.globalAlpha = 1;
  }
  const line = (x0, y0, x1, y1, colour, width, life, z = 0.5) => lines.push({ x0, y0, x1, y1, colour, width, life, t: 0, z });
  const flash = (x, y, r, colour, life = 0.12) => flashes.push({ x, y, r, colour, life, t: 0 });
  const TRACE = { pistol: "#ffe9a8", revolver: "#ffd27a", sniper: "#a8f0ff", minigun: "#ffdf8a", nailgun: "#dfe7f2", turret: "#a8ffbe", rifle: "#ffe9a8", smgs: "#ffe9a8", shotgun: "#ffcf7a", dragon: "#ff8a3d", lastword: "#ff8a8a", storms: "#b9a8ff", hornet: "#ffe04d", verdict: "#ff6b7d", whiteout: "#cdf3ff" }, BIG = ["shotgun", "sniper", "revolver", "dragon", "lastword", "verdict"], lobs = [];
  function happened(f, mine = false) {
    const [k, a, b, x, y, x1, y1] = f;
    switch (k) {
      case "shot": { const ang = atan2(y1 - y, x1 - x), gun = b, muzzle = a === -1 ? 0.35 : a < -1 ? 0 : 0.6; line(x + cos(ang) * muzzle, y + sin(ang) * muzzle, x1, y1, TRACE[gun] ?? "#ffe9a8", gun === "sniper" || gun === "verdict" ? 0.09 : 0.045, gun === "sniper" || gun === "verdict" ? 0.2 : 0.07); flash(x + cos(ang) * 0.7, y + sin(ang) * 0.7, BIG.includes(gun) ? 2.9 : 2.1, "#ffcf7a", 0.06); if (W.foes.length < 60 || rnd() < 0.35) many(2, x1, y1, 0.5, "#ffe2a0", { v: 3, life: 0.16, size: 0.04, glow: true }); if (mine && BIG.includes(gun)) shake = max(shake, 0.12); break; }
      case "zap": { for (let i = 1; i + 3 < f.length; i += 2) { const [p, q, r, s] = f.slice(i, i + 4); let lx = p, ly = q; const n = max(2, round(hypot(r - p, s - q) * 2.2)); for (let j = 1; j <= n; j++) { const nx = p + ((r - p) * j) / n + (j < n ? (rnd() - 0.5) * 0.35 : 0), ny = q + ((s - q) * j) / n + (j < n ? (rnd() - 0.5) * 0.35 : 0); line(lx, ly, nx, ny, "#b9f1ff", 0.06, 0.13); lx = nx; ly = ny; } flash(r, s, 2.2, "#8fdcff", 0.1); } break; }
      case "boom": { const r = x; flash(a, b, r * 3, "#ffb45c", 0.3); flash(a, b, r * 1.4, "#fff3cf", 0.1); rings.push({ x: a, y: b, r, t: 0, life: 0.3, colour: "#ffd9a0" }); many(12 + r * 5, a, b, 0.3, "#ff9a3d", { v: r * 3.4, up: 4, life: 0.5, size: 0.11, glow: true }); many(6 + r * 3, a, b, 0.4, "#39343f", { v: r * 1.6, up: 2, life: 1.1, size: 0.3, grow: 0.5, fall: -0.4, soft: true }); ink(a, b, r * 0.8, "#15110f"); shake = max(shake, min(0.55, 0.14 * r)); break; }
      case "die": { const [, kind, px, py, ang, how, , size = 1] = f, r = (FOES[kind]?.r ?? 0.3) * size; ink(px, py, r * 2.3); if (how === "cold" || how === "boom") ink(px, py, r * 3); many(how === "boom" ? 14 : 8, px, py, 0.5, "#17111f", { v: how === "boom" ? 6 : 3.4, up: 3.4, life: 0.6, size: 0.09 * (size > 1 ? 1.5 : 1) }); if (how === "fire") many(5, px, py, 0.3, "#ff8a3d", { v: 1, up: 3, life: 0.6, fall: -2, glow: true }); if (how === "volt") many(5, px, py, 0.5, "#a8f0ff", { v: 4, life: 0.3, glow: true }); void ang; break; }
      case "fall": many(6, a, b, 0, "#b9c3d6", { v: 1.5, up: 1, life: 0.5, soft: true, size: 0.15 }); break;
      case "sonic": for (let i = 1; i < 5; i++) rings.push({ x: b + cos(y) * i * 1.1, y: x + sin(y) * i * 1.1, r: 0.5 + i * 0.5, t: -i * 0.03, life: 0.22, colour: "#e58aec", from: y }); break;
      case "ring": rings.push({ x: a, y: b, r: x, t: 0, life: 0.45, colour: "#bfe9ff" }); flash(a, b, x * 1.6, "#9fd8ff", 0.25); break;
      case "hook": { const P = W.crew[a]; if (P) line(P.x, P.y, b, x, "#dfe7ef", 0.07, 0.18); break; }
      case "flames": many(16, a, b, 0.2, "#ff8a3d", { v: 3, up: 3, life: 0.6, fall: -1, glow: true }); break;
      case "flame": break;
      case "ping": many(3, a, b, 0.5, "#ffe9b0", { v: 3, life: 0.2, glow: true, size: 0.04 }); break;
      case "clang": many(4, a, b, 0.6, "#ffe9b0", { v: 3.5, life: 0.22, glow: true, size: 0.045 }); break;
      case "built": many(7, x, y, 0.1, "#c9bfae", { v: 1.8, up: 1.4, life: 0.5, size: 0.12, soft: true }); break;
      case "broke": many(9, x, y, 0.4, BUILDS[b]?.wood ? "#94693c" : "#8b97ad", { v: 3, up: 3, life: 0.6, size: 0.09 }); break;
      case "pick": many(b === "scrap" ? 1 : 9, x, y, 0.4, b === "scrap" ? "#d7deea" : MARKS[b]?.[1] ?? "#ffd166", { v: 2, up: 2.4, life: 0.45, size: 0.05, glow: true, fall: 0 }); break;
      case "ouch": if (W.crew[a]) many(4, W.crew[a].x, W.crew[a].y, 0.7, "#ff5a68", { v: 2.4, life: 0.35, size: 0.06 }); if (mine) shake = max(shake, min(0.3, b * 0.012)); break;
      case "skill": { const col = ROLE_COLOUR[b]; rings.push({ x, y, r: 2.4, t: 0, life: 0.5, colour: col }); many(18, x, y, 0.5, col, { v: 4, up: 3, life: 0.6, glow: true, fall: 1 }); flash(x, y, 4, col, 0.3); break; }
      case "up": if (W.crew[a]) { rings.push({ x: W.crew[a].x, y: W.crew[a].y, r: 1.8, t: 0, life: 0.5, colour: "#7ddf8f" }); many(12, W.crew[a].x, W.crew[a].y, 0.3, "#9dffb5", { v: 1.6, up: 3, life: 0.7, fall: -1, glow: true }); } break;
      case "died": ink(b, x, 1); break;
      case "flash": case "freeze": white = k === "flash" ? 0.6 : 0; freeze = k === "freeze" ? 0.5 : freeze; if (k === "flash") flash(a, b, 24, "#ffffff", 0.35); break;
      case "scream": case "birth": case "raise": case "gloom": rings.push({ x: a, y: b, r: k === "scream" ? 9 : 4, t: 0, life: 0.7, colour: k === "scream" ? "#ff6bd0" : k === "raise" ? "#b56bff" : k === "gloom" ? "#333355" : "#ffb35c" }); break;
      case "rise": case "dig": many(12, a, b, 0.1, "#5d4c3b", { v: 2.4, up: 3.4, life: 0.6, size: 0.12 }); ink(a, b, 0.7, "#2a211a"); break;
      case "crash": many(22, a, b, 0.2, "#7b7288", { v: 4.5, up: 4, life: 0.8, size: 0.14 }); rings.push({ x: a, y: b, r: 2.5, t: 0, life: 0.4, colour: "#ffffff" }); shake = max(shake, 0.5); break;
      case "blink": many(14, a, b, 0.9, "#111122", { v: 1.6, up: 2, life: 0.8, size: 0.24, soft: true, fall: 0 }); many(14, x, y, 0.9, "#111122", { v: 1.6, up: 2, life: 0.8, size: 0.24, soft: true, fall: 0 }); break;
      case "warn": flash(a, b, 4, "#ff4d4d", 0.6); rings.push({ x: a, y: b, r: 1.6, t: 0, life: 0.9, colour: "#ff4d4d" }); break;
      case "mimic": many(10, a, b, 0.5, "#c9a063", { v: 3, up: 3, life: 0.5 }); break;
      case "horde": hints.push({ x: a + 0.5, y: b + 0.5, t: 0, life: 4.5 }); break;
      case "lob": lobs.push({ x0: a, y0: b, x1: x, y1: y, t: 0, life: 0.9 }); flash(a, b, 2.4, "#ffcf7a", 0.1); break;
      case "spring": many(8, a, b, 0.2, "#ffcf3d", { v: 2.4, up: 3.4, life: 0.35, size: 0.06, glow: true }); rings.push({ x: a, y: b, r: 1, t: 0, life: 0.25, colour: "#ffcf3d" }); break;
      case "hatch": for (const [p, q] of [[b, x], [y, x1]]) { rings.push({ x: p, y: q, r: 1.1, t: 0, life: 0.4, colour: "#5fe0d0" }); many(8, p, q, 0.2, "#5fe0d0", { v: 1.6, up: 2.6, life: 0.5, glow: true, fall: 0 }); } if (mine) cam.set = false; break;
      case "fuse": many(10, a, b, 0.9, "#ffd166", { v: 2.4, up: 2, life: 0.5, size: 0.06, glow: true }); flash(a, b, 2.6, "#ff5a4d", 0.5); break;
      case "bells": rings.push({ x: a, y: b, r: 5, t: 0, life: 0.7, colour: "#ffcf4d" }); break;
      case "bite": many(3, a, b, 0.4, "#17111f", { v: 2.2, up: 2, life: 0.3, size: 0.07 }); break;
      case "ride": rings.push({ x: a, y: b, r: 3.8, t: 0, life: 0.6, colour: "#ffcf3d" }); break;
      case "final": if (W.crew[a]) { const P = W.crew[a]; rings.push({ x: P.x, y: P.y, r: 3, t: 0, life: 0.8, colour: "#ffd166" }); many(34, P.x, P.y, 0.5, "#ffd166", { v: 4.5, up: 5, life: 1, glow: true, fall: 2 }); flash(P.x, P.y, 6, "#ffd166", 0.5); } break;
      case "falling": falling.push({ x: a, y: b, t: 0, life: 1.3 }); break;
      case "talk": talks.push({ p: a, k: b, x, y, t: 0, life: 4 }); break;
      case "opened": case "plug": many(20, a, b, 0.5, "#ffd166", { v: 3, up: 4, life: 0.7, glow: true }); break;
      case "powerdown": shake = max(shake, 0.25); break;
    }
  }

  // --- A frame -------------------------------------------------------------------------------------------------------------------------------
  // o.me: who is playing here. o.cursor: where the mouse points, in tiles. o.ghost: what is about to be built.
  function draw(o, ms) {
    if (!W?.d || !ground) return;
    const dt = min(0.05, ms / 1000), t = W.t, { w, h, core } = W.map, mine = o.me.map((i) => W.crew[i]).filter(Boolean);
    calm = o.calm;
    if (ms > 0 && ms < 190) { pace += (ms - pace) * 0.06; slowFor = pace > 27 ? slowFor + dt : 0; if (slowFor > 1.5 && rough < 2) { rough++; slowFor = 0; pace = 16; resize(); } }
    // The camera follows whoever plays here, or a friend once they are dead
    const watch = mine.filter((P) => !P.dead), list = watch.length ? watch : [W.crew.find((P) => !P.dead) ?? W.crew[0]].filter(Boolean);
    let tx = list.reduce((n, P) => n + P.x, 0) / max(1, list.length), ty = list.reduce((n, P) => n + P.y, 0) / max(1, list.length), want = 1;
    if (!list.length) [tx, ty] = core;
    if (list.length > 1) { const dx = abs(list[0].x - list[1].x) + 7, dy = abs(list[0].y - list[1].y) + 6; want = max(0.42, min(1, wide / (dx * base), high / (dy * base * K))); }
    if (o.cursor && list.length === 1 && watch.length) { tx += max(-2, min(2, (o.cursor.x - list[0].x) * 0.16)); ty += max(-1.6, min(1.6, (o.cursor.y - list[0].y) * 0.16)); }
    zoom += (want - zoom) * min(1, dt * 4);
    S = base * zoom;
    const vw = wide / S, vh = high / (S * K), lim = (v, size, view) => (view >= size + 1 ? size / 2 : max(view / 2 - 0.5, min(size - view / 2 + 0.5, v)));
    tx = lim(tx, w, vw); ty = lim(ty - 0.3, h, vh);
    if (!cam.set) { cam.x = tx; cam.y = ty; cam.set = true; } else { const k = min(1, dt * 9); cam.x += (tx - cam.x) * k; cam.y += (ty - cam.y) * k; }
    shake = max(0, shake - dt * 1.3);
    const ox = cam.x, oy = cam.y;
    if (shake && !calm) { cam.x += (rnd() - 0.5) * shake * 0.5; cam.y += (rnd() - 0.5) * shake * 0.5; }

    const x0 = max(0, floor(cam.x - vw / 2)), x1 = min(w - 1, Math.ceil(cam.x + vw / 2)), y0 = max(0, floor(cam.y - vh / 2) - 1), y1 = min(h - 1, Math.ceil(cam.y + vh / 2) + 2), inView = (x, y, m = 2) => x > x0 - m && x < x1 + m && y > y0 - m && y < y1 + m;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = W.map.place === "harbour" ? "#122a3e" : "#0a0b14"; c.fillRect(0, 0, wide, high);
    c.imageSmoothingEnabled = true;
    { const sx = max(0, cam.x - vw / 2), sy = max(0, cam.y - vh / 2), ex = min(w, cam.x + vw / 2), ey = min(h, cam.y + vh / 2); if (ex > sx && ey > sy) c.drawImage(ground, sx * G, sy * G * K, (ex - sx) * G, (ey - sy) * G * K, X(sx), Y(sy), (ex - sx) * S, (ey - sy) * S * K); }

    const shine = []; // [x, y, size, colour, strength] on the screen, added at the end
    const beam = [];
    // Flat things first
    for (const q of W.zones) if (inView(q.x, q.y, q.r)) zoneOnGround(q, t, dt, shine);
    for (const b of W.builds) if (BUILDS[b.k].floor && inView(b.x, b.y)) { c.save(); c.translate(X(b.x), Y(b.y)); build(c, S, b.k, { hp: b.hp / b.max, t }); c.restore(); }
    for (const q of falling) { q.t += dt; const p = q.t / q.life; c.strokeStyle = `rgba(255,120,70,${0.35 + p * 0.5})`; c.lineWidth = S * 0.06; c.beginPath(); c.ellipse(X(q.x), Y(q.y), S * 2.1 * (1.4 - p * 0.4), S * 2.1 * K * (1.4 - p * 0.4), 0, 0, TAU); c.stroke(); shine.push([X(q.x) + (1 - p) * S * 5, Y(q.y) - (1 - p) * S * 11, S * 1.3, "#ffb45c", 1]); }
    clear(falling);
    if (W.train) train(t, shine);
    for (const it of W.items) if (inView(it.x, it.y)) item(it, t, shine);
    if (o.ghost) ghost(o.ghost);

    // Then everything that stands, from back to front
    const stand = [];
    for (const q of lows) if (q.x + q.w > x0 - 1 && q.x < x1 + 1 && q.key > y0 - 1 && q.key < y1 + 2) stand.push([q.key, 0, q]);
    for (const b of W.builds) if (!BUILDS[b.k].floor && inView(b.x, b.y)) stand.push([b.y + 0.2, 1, b]);
    for (const z of W.foes) if (!z.gone && inView(z.x, z.y)) stand.push([z.y, 2, z]);
    W.crew.forEach((P, i) => { const s = steps.get("c" + i); if ((!P.dead || (s && t - (s.died ?? t) < 2.2)) && inView(P.x, P.y)) stand.push([P.y + 0.01, 3, P, i]); });
    for (const q of W.shots) if (inView(q.x, q.y)) stand.push([q.y + 0.1, 4, q]);
    if (W.pet && inView(W.pet.x, W.pet.y)) stand.push([W.pet.y, 6, W.pet]);
    stand.push([core[1] + 0.9, 5, null]);
    stand.sort((a, b) => a[0] - b[0]);
    let n = 0;
    for (let y = y0; y <= y1; y++) {
      wallRow(y, x0, x1);
      for (const s of signs) if (s.y === y && inView(s.x, s.y, 4)) sign(s, t, shine);
      for (; n < stand.length && stand[n][0] < y + 1; n++) one(stand[n], t, dt, o, shine, beam);
    }
    for (; n < stand.length; n++) one(stand[n], t, dt, o, shine, beam);
    particles(dt, false);

    dark(t, mine);
    // And last whatever glows
    c.globalCompositeOperation = "lighter";
    for (const [x, y, r, colour, a] of shine) { if (typeof r === "object") { const w = r.width * abs(colour), h = r.height * abs(colour); c.globalAlpha = 0.95; c.drawImage(r, x - w / 2, y - h / 2, w, h); continue; } c.globalAlpha = a; c.drawImage(glow(colour), x - r, y - r, r * 2, r * 2); }
    c.globalAlpha = 1;
    for (const f of beam) f();
    for (const q of lines) { q.t += dt; const a = max(0, 1 - q.t / q.life); c.strokeStyle = q.colour; c.globalAlpha = a; c.lineWidth = max(1, q.width * S * (0.5 + a)); c.lineCap = "round"; c.beginPath(); c.moveTo(X(q.x0), Y(q.y0) - q.z * S * Z); c.lineTo(X(q.x1), Y(q.y1) - q.z * S * Z); c.stroke(); }
    for (const q of rings) { q.t += dt; if (q.t < 0) continue; const p = q.t / q.life; c.globalAlpha = max(0, 1 - p); c.strokeStyle = q.colour; c.lineWidth = S * 0.1 * (1 - p) + 1; c.beginPath(); q.from === undefined ? c.ellipse(X(q.x), Y(q.y) - S * 0.15, q.r * S * p, q.r * S * K * p, 0, 0, TAU) : c.ellipse(X(q.x), Y(q.y) - S * 0.3, q.r * S, q.r * S * K, 0, q.from - 0.6, q.from + 0.6); c.stroke(); }
    c.globalAlpha = 1;
    particles(dt, true);
    c.globalCompositeOperation = "source-over";
    for (const q of lobs) { q.t += dt; const p = min(1, q.t / q.life), x = X(q.x0 + (q.x1 - q.x0) * p), y = Y(q.y0 + (q.y1 - q.y0) * p) - S * (0.7 + sin(p * PI) * 4); c.globalCompositeOperation = "source-over"; c.fillStyle = "#3a3f33"; c.beginPath(); c.arc(x, y, S * 0.13, 0, TAU); c.fill(); c.strokeStyle = `rgba(255,160,80,${0.25 + p * 0.5})`; c.lineWidth = S * 0.05; c.beginPath(); c.ellipse(X(q.x1), Y(q.y1), S * 2 * (1.3 - p * 0.3), S * 2 * K * (1.3 - p * 0.3), 0, 0, TAU); c.stroke(); }
    clear(lines); clear(rings); clear(lobs); clear(flashes, dt);
    weather(t, dt);
    if (white > 0) { c.fillStyle = `rgba(255,255,255,${calm ? white * 0.4 : white})`; c.fillRect(0, 0, wide, high); white -= dt * 1.6; }
    if (freeze > 0) { c.fillStyle = `rgba(150,220,255,${freeze * 0.5})`; c.fillRect(0, 0, wide, high); freeze -= dt; }
    names(o, t, dt);
    markers(o, t, dt);
    if (o.cursor && !o.ghost && mine[0] && !mine[0].dead) cross(o.cursor, mine[0]);
    cam.x = ox; cam.y = oy;
  }
  const clear = (list, dt = 0) => { for (let i = list.length; i--;) { list[i].t += dt; if (list[i].t >= list[i].life) list.splice(i, 1); } };

  function one([, what, q, i], t, dt, o, shine, beam) {
    if (what === 0) { if (q.k === "lamp") return lamp(q, t, shine); if (!q.pic) { const [e, x] = make((q.w + 0.5) * S0(), (q.d * K + 1.6) * S0()); x.translate(S0() * 0.2, S0() * 1.25); thing(x, S0(), q.k, q.w, q.d, q.n); q.pic = e; } c.drawImage(q.pic, X(q.x) - S * 0.2, Y(q.y) - S * 1.25, q.pic.width * zoom, q.pic.height * zoom); if (q.k === "vend") shine.push([X(q.x + 0.4), Y(q.y + 0.6) - S * 0.5, S * 0.8, "#8fdcff", 0.28]); return; }
    if (what === 5) { c.save(); c.translate(X(W.map.core[0]), Y(W.map.core[1])); generator(c, S, W.gen.hp / W.gen.max, t); c.restore(); if (W.gen.hp > 0) { shine.push([X(W.map.core[0]), Y(W.map.core[1]) - S * 0.4, S * 1.5, "#ffb45c", 0.25]); if (rnd() < 0.1) bit(W.map.core[0] + 0.6, W.map.core[1] - 0.4, 1.4, "#4a4654", { v: 0.3, up: 1, life: 1.4, size: 0.12, grow: 0.3, fall: -0.6, soft: true }); } else if (rnd() < 0.2) bit(W.map.core[0], W.map.core[1], 0.8, "#ffd166", { v: 3, life: 0.3, glow: true, size: 0.05 }); return; }
    if (what === 1) {
      const live = W.online ? !q.dark : working(W, q), hit = q.hitAt > t - 0.12;
      c.save(); c.translate(X(q.x) + (hit ? (rnd() - 0.5) * S * 0.08 : 0), Y(q.y)); build(c, S, q.k, { hp: q.hp / q.max, a: q.a, t, off: !live, guest: q.guest }); c.restore();
      const top = Y(q.y) - S;
      if (live && BUILDS[q.k].power) { const col = { turret: "#7dff9a", flamet: "#ffb13d", coil: "#aef0ff", frost: "#9fe6ff", flood: "#fff7d1", medic: "#35d07f", fan: "#b9e6ff", mortar: "#ff8a4d", magnet: "#ff6b8a" }[q.k];
        if (q.k === "fan" && rnd() < 0.5) { const a = atan2(q.y - W.map.core[1], q.x - W.map.core[0]) + (rnd() - 0.5) * 1.3; bits.push({ x: q.x + cos(a) * 0.6, y: q.y + sin(a) * 0.6, z: 0.4 + rnd() * 0.4, vx: cos(a) * 7, vy: sin(a) * 7, vz: 0, t: 0, life: 0.6, colour: "#d7efff", size: 0.05, grow: 0.08, fall: 0, soft: true, a: 0.4 }); } shine.push([X(q.x), top + S * 0.35, S * 0.5, col, 0.4 + 0.15 * sin(t * 5 + q.id)]); } else if (BUILDS[q.k].power && sin(t * 8) > 0) mark(c, "blackout", X(q.x), top - S * 0.2, S * 0.4);
      if (q.burn > 0 && rnd() < 0.5) bit(q.x + (rnd() - 0.5) * 0.6, q.y, 0.5, "#ff8a3d", { v: 0.4, up: 2, life: 0.5, fall: -2, glow: true, size: 0.1 });
      if (q.hp < q.max * 0.98) bar(X(q.x), Y(q.y) - S * (BUILDS[q.k].low ? 0.75 : 1.25), S * 0.7, q.hp / q.max, "#8fdcff");
      return;
    }
    if (what === 2) return foe(q, t, dt, shine);
    if (what === 6) return dog(q, t, shine);
    if (what === 3) return person(q, i, t, dt, o, shine, beam);
    shot(q, t, shine);
  }
  function bar(x, y, w, p, colour) { c.fillStyle = "rgba(8,8,16,.75)"; c.fillRect(x - w / 2 - 1, y - 1, w + 2, S * 0.08 + 2); c.fillStyle = colour; c.fillRect(x - w / 2, y, w * max(0, min(1, p)), S * 0.08); }

  function foe(z, t, dt, shine) {
    const x = X(z.x), y = Y(z.y), f = FOES[z.k], size = z.size ?? 1, unseen = z.dim ?? (z.hid && !z.lit);
    if (z.under) { if (rnd() < 0.35) bit(z.x, z.y, 0.05, "#5d4c3b", { v: 1, up: 1.6, life: 0.4, size: 0.1 }); c.fillStyle = "#4a3b2e"; c.beginPath(); c.ellipse(x, y, S * (f.r + 0.2), S * (f.r + 0.2) * 0.45, 0, PI, TAU); c.fill(); c.fillStyle = "#6b5744"; c.beginPath(); c.ellipse(x - S * 0.05, y - S * 0.05, S * f.r * 0.8, S * f.r * 0.35, 0, PI, TAU); c.fill(); return; }
    if (z.still) { c.save(); c.translate(x, y); crate(c, S, "#8a6a3a"); c.restore(); mark(c, "airdrop", x, y - S * 1.02, S * 0.3); return; }
    let s = steps.get(z.id);
    if (!s) steps.set(z.id, (s = { p: rnd(), x: z.x, y: z.y, seen: t }));
    const went = hypot(z.x - s.x, z.y - s.y);
    s.p = (s.p + (z.k === "nest" || z.k === "bender" || f.fly ? dt * 0.6 : min(0.2, went * (f.speed > 2.4 ? 0.62 : 0.85) / max(0.8, size)))) % 1; s.x = z.x; s.y = z.y; s.seen = t;
    if (unseen) { if (rnd() > 0.06) { c.globalAlpha = 0.07; } else c.globalAlpha = 0.3; }
    if (f.fly) { c.fillStyle = "rgba(0,0,0,.35)"; c.beginPath(); c.ellipse(x, y, S * 0.3, S * 0.15, 0, 0, TAU); c.fill(); }
    if (z.k === "tailor") for (const o of W.foes) if (o.k === "spool") { c.strokeStyle = "rgba(255,110,130,.75)"; c.lineWidth = S * 0.035; c.beginPath(); c.moveTo(X(o.x), Y(o.y) - S * 0.5); c.quadraticCurveTo((X(o.x) + x) / 2, (Y(o.y) + y) / 2 - S * (0.2 + 0.2 * sin(t * 5 + o.id)), x, y - S * 0.9); c.stroke(); }
    const lift = z.air > 0 ? S * 0.5 : f.fly ? S * (0.75 + 0.1 * sin(t * 2.4 + z.id)) : 0, aura = z.tr ? TRAIT_GLOW[z.tr] : z.fury > t ? "#ff5a4d" : null;
    if (aura && z.tr) { c.strokeStyle = aura; c.lineWidth = S * 0.05; c.beginPath(); c.ellipse(x, y, S * (z.r ?? f.r) * 1.35, S * (z.r ?? f.r) * 0.72, 0, 0, TAU); c.stroke(); if (rough < 2) shine.push([x, y - S * 0.3, S * (0.7 * size + 0.25), aura, 0.22]); }
    const striking = z.hitAt > t - 0.22 || z.wind > 0 || z.charge > 0, [p, flip] = sprite(z.k, z.a, s.p, striking), k = zoom * size, tilt = z.fallen > 0 ? 1.35 : 0, jitter = z.stun > 0 ? sin(t * 60) * S * 0.03 : 0;
    if (tilt) { c.save(); c.translate(x + jitter, y - lift); c.rotate(tilt); c.scale(flip ? -k : k, k); } else c.setTransform(flip ? -k : k, 0, 0, k, x + jitter, y - lift);
    c.drawImage(p.e, -p.w / 2, -p.h + S0() * 0.5);
    if (s.hp !== undefined && z.hp < s.hp - 0.001 && !rough) { c.globalCompositeOperation = "lighter"; c.globalAlpha *= 0.65; c.drawImage(p.e, -p.w / 2, -p.h + S0() * 0.5); c.globalCompositeOperation = "source-over"; if (rnd() < 0.5) bit(z.x, z.y, 0.6, "#17111f", { v: 2.4, up: 2.4, life: 0.4, size: 0.06 }); }
    if (tilt) c.restore(); else c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalAlpha = 1;
    s.hp = z.hp;
    if (!unseen && !tilt && p.mid) { const ex = x + (flip ? -p.mid[0] : p.mid[0]) * k, ey = y - lift + p.mid[1] * k; if (z.fury > t) shine.push([ex, ey, S * 0.24 * size, "#ff3d2d", 1]); else shine.push([ex, ey, p.lights, k * (flip ? -1 : 1)]); } else if (unseen && sin(t * 1.7 + z.id) > 0.8) shine.push([x, y - S * 0.95, S * 0.1, "#c9a6ff", 0.35]);
    const top = y - S * ((lookOf(z.k).h ?? 1) * Z * 1.12 + 0.35) * size;
    if (z.frozen > 0) { c.fillStyle = "rgba(160,225,255,.45)"; c.strokeStyle = "rgba(230,250,255,.8)"; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x - S * 0.36 * size, y + S * 0.08); c.lineTo(x - S * 0.3 * size, top + S * 0.35); c.lineTo(x + S * 0.04, top + S * 0.05); c.lineTo(x + S * 0.33 * size, top + S * 0.3); c.lineTo(x + S * 0.38 * size, y + S * 0.08); c.closePath(); c.fill(); c.stroke(); } else if (z.chill > 0.25 && rnd() < 0.12) bit(z.x, z.y, 0.8, "#dff6ff", { v: 0.5, up: 0.4, life: 0.5, size: 0.06, fall: 0.6 });
    if (z.burn > 0 && rnd() < 0.5) bit(z.x + (rnd() - 0.5) * 0.4, z.y, 0.3 + rnd() * 0.6, rnd() < 0.5 ? "#ff8a3d" : "#ffd166", { v: 0.4, up: 1.8, life: 0.4, size: 0.1, fall: -2, glow: true });
    if (z.k === "burning") { shine.push([x, y - S * 0.5, S * 1.1, "#ff7a2b", 0.4]); if (rnd() < 0.5) bit(z.x, z.y, 0.7, "#ff8a3d", { v: 0.4, up: 2, life: 0.5, size: 0.11, fall: -2, glow: true }); }
    if (z.mark > t) { const m = S * 0.1, my = top - S * 0.02; c.fillStyle = "#ffcf8a"; c.beginPath(); c.moveTo(x, my + m * 1.3); c.lineTo(x - m, my); c.lineTo(x + m, my); c.fill(); }
    if (z.k === "choir" && z.sing) { shine.push([x, y - S * 0.8, S * 2, "#9df0ff", 0.45]); }
    if (["butcher", "conductor"].includes(z.k) && z.stun > 0) mark(c, "stopwatch", x, top, S * 0.5);
    if (z.k === "wick") { shine.push([x, top + S * 0.25, S * (z.hitAt > t - 0.25 ? 0.9 : 0.35), "#ffb13d", 0.8]); if (rnd() < 0.3) bit(z.x, z.y, 1.1, "#ffd166", { v: 1, up: 1.4, life: 0.3, glow: true, size: 0.04 }); }
    if (W.event?.k === "statues" && !f.boss && !f.fixed && went < 0.004) { c.fillStyle = "rgba(190,190,215,.28)"; c.beginPath(); c.ellipse(x, y - S * 0.45 * size, S * 0.3 * size, S * 0.55 * size, 0, 0, TAU); c.fill(); }
    if (z.hunted) mark(c, "hunt", x, top - S * 0.1, S * 0.45);
    if (z.holds >= 0 || z.k === "grabber") { const P = W.crew.find((q) => q.held && (q.held === z.id || q.held === true) && hypot(q.x - z.x, q.y - z.y) < 7.5); if (P && (z.holds >= 0 || W.online)) { c.strokeStyle = "#c9566a"; c.lineWidth = S * 0.11; c.lineCap = "round"; c.beginPath(); c.moveTo(x, y - S * 0.85); c.quadraticCurveTo((x + X(P.x)) / 2, (y + Y(P.y)) / 2 - S * (0.5 + 0.15 * sin(t * 12)), X(P.x), Y(P.y) - S * 0.45); c.stroke(); } }
    if (!f.boss && f.hp >= 70 && z.hp < z.max * 0.98 && !unseen) bar(x, top - S * 0.08, S * 0.6 * size, z.hp / z.max, z.tr ? aura ?? "#ff6b6b" : "#ff6b6b");
    void dt;
  }
  function person(P, i, t, dt, o, shine, beam) {
    const x = X(P.x), y = Y(P.y), look = roleLook(P.role, P.hat), colour = ROLE_COLOUR[P.role], ghostly = P.good?.ghost > t;
    let s = steps.get("c" + i);
    if (!s) steps.set("c" + i, (s = { p: 0, x: P.x, y: P.y, fell: P.down ? t - 9 : null, rose: -9, died: P.dead ? -9 : null, side: cos(P.a) < 0 ? -1 : 1, shot: -9, crawl: 0, trail: 0 }));
    if (P.dead) s.died ??= t; else s.died = null;
    if (P.down || P.dead) s.fell ??= t; else if (s.fell !== null) { s.fell = null; s.rose = t; }
    const went = hypot(P.x - s.x, P.y - s.y); s.p = (s.p + min(0.2, went * 0.62)) % 1; s.x = P.x; s.y = P.y; s.seen = t;
    if (P.dead) { c.globalAlpha = max(0, min(1, (2.2 - (t - s.died)) / 0.8)); c.save(); c.translate(x, y); fallen(c, S, look, { t, since: 0.45 + (t - s.died), side: s.side, still: true }); c.restore(); c.globalAlpha = 1; return; } // lies still, then fades
    c.strokeStyle = colour; c.globalAlpha = o.me.includes(i) ? 0.9 : 0.45; c.lineWidth = S * 0.05; c.beginPath(); c.ellipse(x, y, S * 0.4, S * 0.25, 0, 0, TAU); c.stroke();
    c.globalAlpha = ghostly ? 0.35 : 1;
    c.fillStyle = "rgba(0,0,0,.4)"; c.beginPath(); c.ellipse(x + S * 0.04, y + S * 0.03, S * 0.33, S * 0.17, 0, 0, TAU); c.fill();
    const rolling = P.roll > 0 || P.rolling, a = P.a;
    if (P.down) {
      const turn = cos(a) < -0.15 ? -1 : cos(a) > 0.15 ? 1 : s.side < 0 ? -1 : 1; // rolls over when aiming the other way
      s.side += (turn - s.side) * min(1, dt * 11);
      if (P.firing) s.shot = t;
      if (went > 0.002) s.crept = t;
      s.crawl += min(0.2, went * 1.3); s.trail += went;
      if (s.trail > 0.35) { s.trail = 0; ink(P.x, P.y, 0.13); }
      const since = t - s.fell, aim = since > 1 && t - s.shot < 1.2 ? a : null;
      c.save(); c.translate(x, y); const hand = fallen(c, S, look, { t: t + i * 1.7, since, rise: P.up, left: P.down / 25, crawl: s.crawl, moving: t - (s.crept ?? -9) < 0.15, side: s.side, aim }); if (aim !== null) { c.translate(hand[0] - (P.firing ? cos(a) * rnd() * S * 0.04 : 0), hand[1]); weapon(c, S, "pistol", a); } c.restore();
      if (since < 0.5) return; // the ring comes once they lie there
      c.lineWidth = S * 0.09; c.strokeStyle = "rgba(10,8,16,.7)"; c.beginPath(); c.arc(x, y - S * 0.95, S * 0.27, 0, TAU); c.stroke(); c.strokeStyle = P.up > 0 ? "#7ddf8f" : "#ff5a68"; c.beginPath(); c.arc(x, y - S * 0.95, S * 0.27, -PI / 2, -PI / 2 + TAU * (P.up > 0 ? P.up : P.down / 25)); c.stroke(); mark(c, "medkit", x, y - S * 0.95, S * 0.26 * (1 + 0.1 * sin(t * 8)));
      return;
    }
    if (t - s.rose < 0.38 && !rolling) { c.save(); c.translate(x, y); fallen(c, S, look, { t, since: 9, rose: t - s.rose, side: cos(a) < 0 ? -1 : 1, aim: a }); c.restore(); c.globalAlpha = 1; return; }
    const gun = P.gun, g = WEAPONS[gun], north = sin(a) < -0.25, hold = () => { const swing = g.kind === "melee" && P.firing ? sin(t * (g.bat ? 15 : 40)) * (g.bat ? 1.1 : 0.12) : 0, kick = P.firing && g.kind === "gun" ? rnd() * S * 0.05 : 0; c.save(); c.translate(x + cos(a) * (S * 0.2 - kick), y - S * 0.5 + sin(a) * (S * 0.15 - kick)); weapon(c, S, gun, a + swing); c.restore(); };
    if (rolling) { c.save(); c.translate(x, y - S * 0.3); c.rotate(((t * 22) % TAU) * (cos(P.rollA ?? a) < 0 ? -1 : 1)); c.scale(0.86, 0.86); c.translate(0, S * 0.42); figure(c, S, look, a, 0.1, { moving: false }); c.restore(); } else { if (north) hold(); c.save(); c.translate(x, y); figure(c, S, look, a, s.p, { moving: went > 0.002, aim: true }); c.restore(); if (!north) hold(); }
    c.globalAlpha = 1;
    if ((P.hurtNow || P.hurtAt > t - 0.15) && o.me.includes(i)) shine.push([x, y - S * 0.5, S, "#ff3d4d", 0.5]);
    if (P.bubble > 0) { c.strokeStyle = "rgba(150,225,255,.75)"; c.fillStyle = "rgba(120,200,255,.13)"; c.lineWidth = S * 0.04; c.beginPath(); c.ellipse(x, y - S * 0.45, S * 0.52, S * 0.7, 0, 0, TAU); c.fill(); c.stroke(); }
    if (P.good?.rage > t) shine.push([x, y - S * 0.5, S * 1.1, "#ff5a3d", 0.35]);
    if (P.good?.storm > t) shine.push([x, y - S * 0.5, S * 1.2, "#a9d17f", 0.35]);
    if (P.good?.roar > t) shine.push([x, y - S * 0.5, S * 1.4, "#ff7ad0", 0.35]);
    if (P.good?.wings > t && rnd() < 0.3) bit(P.x, P.y, 0.1, "#8ff5e6", { v: 0.3, up: 0.6, life: 0.4, glow: true, fall: 0 });
    if (P.carry) mark(c, "battery", x, y - S * 1.5, S * 0.5);
    if (P.mending > t - 0.3) { mark(c, "build", x + S * 0.4, y - S * 1.1 + sin(t * 18) * S * 0.08, S * 0.4); if (rnd() < 0.3) bit(P.x + cos(a) * 0.7, P.y + sin(a) * 0.7, 0.5, "#ffd166", { v: 2, life: 0.25, glow: true, size: 0.04 }); }
    const blades = P.perks?.blades ?? 0;
    for (let n = 0; n < blades; n++) { const q = (P.spin ?? 0) + (n * TAU) / blades, bx = X(P.x + cos(q) * 1.5), by = Y(P.y + sin(q) * 1.5) - S * 0.35; c.save(); c.translate(bx, by); c.rotate(q * 3); c.fillStyle = "#dfe7f2"; c.beginPath(); for (let m = 0; m < 4; m++) { c.rotate(PI / 2); c.moveTo(0, 0); c.lineTo(S * 0.24, -S * 0.05); c.lineTo(S * 0.1, S * 0.07); } c.fill(); c.restore(); }
    if (P.relics?.includes("drone")) { const dx = x - S * 0.55, dy = y - S * 1.45 + sin(t * 3) * S * 0.06; c.fillStyle = "#2a3040"; c.fillRect(dx - S * 0.13, dy, S * 0.26, S * 0.1); c.fillStyle = "#8d99ad"; for (const q of [-1, 1]) c.fillRect(dx + q * S * 0.17 - S * 0.1, dy - S * 0.05, S * 0.2, S * 0.03); shine.push([dx, dy + S * 0.05, S * 0.2, "#5fe0d0", 0.8]); }
    if (P.relics?.includes("lantern")) shine.push([x, y - S * 0.6, S * 2.4, "#ffd08a", 0.16]);
    if (P.firing && g.kind === "spray") beam.push(() => { const blue = gun === "furnace", hot = gun === "flamer", far = min(g.range, cast(W, P.x, P.y, a, g.range)); for (let n = 0; n < 11; n++) { const d = ((n / 11 + t * 3.2) % 1) * far, q = a + sin(n * 7 + t * 9) * 0.16 * (0.3 + d / far), r = S * (0.14 + 0.5 * (d / g.range)); c.globalAlpha = 0.55 * (1 - (d / g.range) * 0.7); c.drawImage(glow(blue ? (n % 3 ? "#5b9dff" : "#ffb45c") : hot ? (n % 3 ? "#ff7a2b" : "#ffd166") : n % 3 ? "#8fdcff" : "#ffffff"), X(P.x + cos(q) * (d + 0.5)) - r, Y(P.y + sin(q) * (d + 0.5)) - S * 0.4 - r, r * 2, r * 2); } c.globalAlpha = 1; });
    if (P.lost) mark(c, "leash", x, y - S * 1.6, S * 0.45);
    void dt;
  }
  function dog(D, t, shine) {
    const x = X(D.x), y = Y(D.y);
    let s = steps.get("dog");
    if (!s) steps.set("dog", (s = { p: 0, x: D.x, y: D.y }));
    const went = hypot(D.x - s.x, D.y - s.y); s.p = (s.p + min(0.2, went * 0.7)) % 1; s.x = D.x; s.y = D.y; s.seen = t;
    c.strokeStyle = "#ffd166"; c.globalAlpha = 0.5; c.lineWidth = S * 0.045; c.beginPath(); c.ellipse(x, y, S * 0.36, S * 0.22, 0, 0, TAU); c.stroke(); c.globalAlpha = 1;
    c.fillStyle = "rgba(0,0,0,.4)"; c.beginPath(); c.ellipse(x, y + S * 0.02, S * 0.34, S * 0.15, 0, 0, TAU); c.fill();
    c.save(); c.translate(x, y - (D.bite > t - 0.2 ? S * 0.14 : 0)); const eyes = figure(c, S * 1.1, DOG, D.a, s.p, { moving: went > 0.003 }); c.restore();
    for (const [i, j] of eyes) shine.push([x + i, y + j, S * 0.11, DOG.eyes, 0.9]);
  }
  function shot(q, t, shine) {
    const x = X(q.x), y = Y(q.y) - S * 0.45, a = q.a ?? atan2(q.vy, q.vx), arc = q.lob || ["grenade", "molotov", "hole", "pinata"].includes(q.k) ? sin(min(1, (q.t ?? t - q.born) / (WEAPONS[q.k]?.fuse ?? 0.7)) * PI) * S * 0.9 : 0;
    c.save(); c.translate(x, y - arc); c.scale(1, 0.9);
    const dot = (r, col) => { c.fillStyle = col; c.beginPath(); c.arc(0, 0, r * S, 0, TAU); c.fill(); };
    switch (q.k) {
      case "rocket": case "swarm": c.rotate(a); c.fillStyle = "#b83a3a"; c.fillRect(-S * 0.2, -S * 0.06, S * 0.36, S * 0.12); c.fillStyle = "#e7d4b0"; c.fillRect(S * 0.16, -S * 0.04, S * 0.08, S * 0.08); shine.push([x - cos(a) * S * 0.3, y - sin(a) * S * 0.3, S * 0.6, "#ffb45c", 0.9]); bit(q.x, q.y, 0.5, "#57525f", { v: 0.4, up: 0.3, life: 0.6, size: 0.12, grow: 0.25, soft: true, fall: -0.3 }); break;
      case "crossbow": case "ballista": c.rotate(a); if (q.k === "ballista") { c.scale(1.7, 1.9); shine.push([x, y, S * 0.5, "#ff8a4d", 0.7]); } c.fillStyle = "#dfe7ef"; c.fillRect(-S * 0.26, -S * 0.02, S * 0.52, S * 0.045); c.fillStyle = "#ff9a5c"; c.fillRect(-S * 0.28, -S * 0.05, S * 0.1, S * 0.1); break;
      case "needle": c.rotate(a); c.fillStyle = "#e8edf5"; c.fillRect(-S * 0.2, -S * 0.02, S * 0.4, S * 0.04); c.fillStyle = "#ff5f8a"; c.fillRect(-S * 0.3, -S * 0.012, S * 0.12, S * 0.024); shine.push([x, y, S * 0.24, "#ff5f8a", 0.7]); break;
      case "pinata": c.rotate(t * 9); for (const [i, col] of ["#ff7ad0", "#ffd166", "#5fe0d0"].entries()) { c.fillStyle = col; c.fillRect(-S * 0.13, S * (-0.13 + i * 0.09), S * 0.26, S * 0.09); } break;
      case "saw": case "buzzkill": c.rotate(t * 30); c.fillStyle = "#d5dde6"; c.beginPath(); for (let i = 0; i < 16; i++) { const r = S * (i % 2 ? 0.2 : 0.27); c.lineTo(cos((i * TAU) / 16) * r, sin((i * TAU) / 16) * r); } c.fill(); dot(0.07, "#3a4150"); break;
      case "flare": dot(0.08, "#ffe9a8"); shine.push([x, y, S * 1.2, "#ff8a4d", 1]); bit(q.x, q.y, 0.5, "#ffb45c", { v: 0.6, life: 0.4, glow: true, size: 0.05 }); break;
      case "acid": case "spit": dot(0.13, "#9dff57"); shine.push([x, y, S * 0.5, "#9dff57", 0.6]); break;
      case "rock": dot(0.16, "#8b7358"); break;
      case "slug": c.rotate(a); c.fillStyle = "#ff8a6b"; c.fillRect(-S * 0.14, -S * 0.025, S * 0.28, S * 0.05); shine.push([x, y, S * 0.3, "#ff5a4d", 0.8]); break;
      case "hole": dot(0.14, "#120c22"); shine.push([x, y - arc, S * 0.5, "#9b6bff", 0.8]); break;
      case "molotov": c.rotate(t * 12); c.fillStyle = "#c08a4a"; c.fillRect(-S * 0.06, -S * 0.12, S * 0.12, S * 0.24); shine.push([x, y - arc, S * 0.45, "#ffb13d", 0.9]); break;
      default: dot(0.1, "#59703f"); if (sin(t * 30) > 0) shine.push([x, y - arc, S * 0.2, "#ff4d4d", 0.9]);
    }
    c.restore();
  }
  function item(it, t, shine) {
    const x = X(it.x), y = Y(it.y), bob = sin(t * 3 + it.id) * S * 0.05;
    if (it.k === "scrap") { const n = it.n > 3 ? 3 : 1; for (let i = 0; i < n; i++) { c.fillStyle = i % 2 ? "#8d99ad" : "#cfd8e6"; c.save(); c.translate(x + (i - (n - 1) / 2) * S * 0.14, y); c.rotate(it.id + i); c.fillRect(-S * 0.07, -S * 0.05, S * 0.14, S * 0.09); c.restore(); } shine.push([x, y, S * 0.24, "#9fb4d6", 0.28]); return; }
    if (it.k === "crate") { c.save(); c.translate(x, y); if (it.guest === "dog") figure(c, S * 1.1, DOG, 1.2, 0, { moving: false }); else if (it.guest) { figure(c, S, roleLook("scout"), 1.4, 0, { moving: false }); } else crate(c, S, "#4f6b86"); c.restore(); mark(c, it.guest === "dog" ? "stray" : it.guest ? "survivor" : "airdrop", x, y - S * (1.35 + 0.1 * sin(t * 4)), S * 0.5); shine.push([x, y - S * 0.5, S * 1.3, it.guest ? "#7ddf8f" : "#ffd166", 0.35]); if (it.open > 0) { c.strokeStyle = "#ffd166"; c.lineWidth = S * 0.09; c.beginPath(); c.arc(x, y - S * 1.35, S * 0.38, -PI / 2, -PI / 2 + TAU * it.open); c.stroke(); } return; }
    const col = MARKS[it.k]?.[1] ?? "#ffffff";
    shine.push([x, y - S * 0.2 + bob, S * 0.75, col, 0.35]);
    c.fillStyle = "rgba(15,14,26,.85)"; c.strokeStyle = col; c.lineWidth = S * 0.05; c.beginPath(); c.roundRect(x - S * 0.25, y - S * 0.45 + bob, S * 0.5, S * 0.5, S * 0.12); c.fill(); c.stroke();
    mark(c, it.k, x, y - S * 0.2 + bob, S * 0.34);
    if (it.to - t < 4 && sin(t * 12) > 0.3) { c.fillStyle = "rgba(15,14,26,.6)"; c.fillRect(x - S * 0.26, y - S * 0.46 + bob, S * 0.52, S * 0.52); }
  }
  function zoneOnGround(q, t, dt, shine) {
    const x = X(q.x), y = Y(q.y), left = q.to - t, fade = max(0, min(1, left * 1.5)), ell = (r, fill, a = 1) => { c.globalAlpha = a * fade; c.fillStyle = fill; c.beginPath(); c.ellipse(x, y, r * S, r * S * K, 0, 0, TAU); c.fill(); c.globalAlpha = 1; }, edge = (colour, width = 0.06, dash) => { c.globalAlpha = fade; c.strokeStyle = colour; c.lineWidth = S * width; if (dash) c.setLineDash([S * 0.3, S * 0.2]); c.beginPath(); c.ellipse(x, y, q.r * S, q.r * S * K, 0, 0, TAU); c.stroke(); c.setLineDash([]); c.globalAlpha = 1; };
    if (q.k === "fire") { ell(q.r, q.foe ? "#5c1f12" : "#3d1c10", 0.5); for (let i = 0; i < 3; i++) if (rnd() < dt * 40) { const a = rnd() * TAU, d = Math.sqrt(rnd()) * q.r; bit(q.x + cos(a) * d, q.y + sin(a) * d, 0.05, rnd() < 0.6 ? "#ff7a2b" : "#ffd166", { v: 0.2, up: 2.2, life: 0.55, size: 0.14, fall: -2.4, glow: true }); } shine.push([x, y, S * q.r * 1.5, "#ff7a2b", 0.35 * fade]); }
    if (q.k === "acid") { ell(q.r, "#3f7a1f", 0.6); ell(q.r * 0.7, q.foe ? "#8fe04a" : "#b7ff5c", 0.4); if (q.foe) edge("rgba(255,110,90,.8)", 0.05); if (rnd() < dt * 14) bit(q.x + (rnd() - 0.5) * q.r, q.y + (rnd() - 0.5) * q.r, 0, "#c6ff6b", { v: 0.1, up: 1, life: 0.5, size: 0.05, fall: 1, glow: true }); shine.push([x, y, S * q.r, "#9dff57", 0.16 * fade]); }
    if (q.k === "flare") { shine.push([x, y - S * 0.1, S * 1.2, "#ff6b3d", 0.8 * fade]); if (rnd() < dt * 30) bit(q.x, q.y, 0.1, "#ffb45c", { v: 1.2, up: 2.6, life: 0.5, glow: true, size: 0.05 }); c.fillStyle = "#e2622e"; c.fillRect(x - S * 0.12, y - S * 0.05, S * 0.24, S * 0.08); }
    if (q.k === "hole") { ell(1.1, "#05030c", 0.95); for (let i = 0; i < 4; i++) { c.globalAlpha = 0.6; c.strokeStyle = i % 2 ? "#9b6bff" : "#5f8bff"; c.lineWidth = S * 0.06; c.beginPath(); c.ellipse(x, y, S * (0.9 + i * 0.6), S * K * (0.9 + i * 0.6), 0, t * 7 + i, t * 7 + i + 2.2); c.stroke(); } c.globalAlpha = 1; shine.push([x, y, S * 2.4, "#7a4dff", 0.4]); }
    if (q.k === "heal") { ell(q.r, "#1f7a4a", 0.25); edge("#7ddf8f"); if (rnd() < dt * 14) bit(q.x + (rnd() - 0.5) * q.r * 1.6, q.y + (rnd() - 0.5) * q.r * 1.4, 0, "#9dffb5", { v: 0.1, up: 1.6, life: 0.9, size: 0.06, fall: -0.5, glow: true }); }
    if (q.k === "tar") { ell(q.r, "#08060d", 0.85); ell(q.r * 0.6, "#2b2040", 0.5); if (rnd() < dt * 2) bit(q.x + (rnd() - 0.5) * q.r, q.y + (rnd() - 0.5) * q.r, 0, "#1a1424", { v: 0.1, up: 0.6, life: 0.6, size: 0.1, fall: 0.5 }); }
    if (q.k === "ride") { const n = 14; ell(q.r, "#ffcf3d", 0.1); for (let i = 0; i < n; i++) { const a = t * 3.4 + (i * TAU) / n, px = x + cos(a) * q.r * S * 0.95, py = y + sin(a) * q.r * S * K * 0.95; shine.push([px, py - S * 0.4, S * 0.34, ["#ffcf3d", "#ff4fa3", "#5fe0d0"][i % 3], 0.9 * fade]); } edge("#ffcf3d", 0.06); }
    if (q.k === "laneh" || q.k === "lanev") { // a tram is coming, and then it comes
      const since = t - q.at - 1.6, flat = q.k === "laneh", long = flat ? W.map.w : W.map.h, wide2 = S * 2.3 * (flat ? K : 1);
      if (since < 0) { c.globalAlpha = 0.24 + 0.2 * sin(t * 16); c.fillStyle = "#ffcf4d"; flat ? c.fillRect(X(0), y - wide2 / 2, W.map.w * S, wide2) : c.fillRect(x - wide2 / 2, Y(0), wide2, W.map.h * S * K); c.globalAlpha = 0.9; c.setLineDash([S * 0.5, S * 0.4]); c.lineDashOffset = -t * S * 6; c.strokeStyle = "#ffe9a8"; c.lineWidth = S * 0.06; for (const e of [-0.5, 0.5]) { c.beginPath(); flat ? (c.moveTo(X(0), y + wide2 * e), c.lineTo(X(long), y + wide2 * e)) : (c.moveTo(x + wide2 * e, Y(0)), c.lineTo(x + wide2 * e, Y(long))); c.stroke(); } c.setLineDash([]); c.globalAlpha = 1; } else {
        const head = since * 34, from = head - 11, a = X(flat ? from : q.x), b = Y(flat ? q.y : from);
        c.globalAlpha = 0.72; c.fillStyle = "#8fb4ff"; flat ? c.fillRect(a, b - wide2 / 2 - S * 0.9, S * 11, wide2 + S * 0.9) : c.fillRect(a - wide2 / 2, b - S * 0.9, wide2, S * 11 * K + S * 0.9); c.fillStyle = "#1f2f52"; flat ? c.fillRect(a, b + wide2 * 0.12, S * 11, wide2 * 0.38) : c.fillRect(a - wide2 / 2, b + S * 11 * K - S * 0.7, wide2, S * 0.7);
        c.fillStyle = "#fff3c4"; for (let i = 0; i < 6; i++) flat ? c.fillRect(a + S * (0.4 + i * 1.8), b - S * 0.5, S * 1.1, S * 0.4) : c.fillRect(a - wide2 * 0.36, b + S * K * (0.2 + i * 1.7) - S * 0.5, wide2 * 0.72, S * 0.4); c.globalAlpha = 1;
        shine.push([X(flat ? head : q.x), Y(flat ? q.y : head), S * 4, "#cfe0ff", 0.9]); if (head > 0 && head < long) shake = max(shake, 0.14);
      }
    }
    if (q.k === "gas") { ell(q.r, "#7fae3f", 0.16 + 0.05 * sin(t * 2)); edge("#c6e05a", 0.05, true); if (rnd() < dt * 20) bit(q.x + (rnd() - 0.5) * q.r * 1.6, q.y + (rnd() - 0.5) * q.r * 1.6, 0.2, "#9fbf5a", { v: 0.4, up: 0.5, life: 1.4, size: 0.5, grow: 0.3, soft: true, fall: -0.2, a: 0.12 }); }
    if (q.k === "radio" || q.k === "beacon") { const col = q.k === "radio" ? "#5fe0d0" : "#ffd166", p = q.k === "beacon" && W.job ? W.job.n / W.job.of : 0; ell(q.r, col, 0.1); edge(col, 0.07, true); if (p) { c.strokeStyle = col; c.lineWidth = S * 0.16; c.beginPath(); c.ellipse(x, y, q.r * S, q.r * S * K, 0, -PI / 2, -PI / 2 + TAU * p); c.stroke(); } const pulse = (t * 0.7) % 1; c.globalAlpha = 1 - pulse; c.strokeStyle = col; c.lineWidth = S * 0.05; c.beginPath(); c.ellipse(x, y, q.r * S * pulse, q.r * S * K * pulse, 0, 0, TAU); c.stroke(); c.globalAlpha = 1; mark(c, q.k === "radio" ? "radio" : "hold", x, y - S * 0.6, S * 0.7); shine.push([x, y - S * 0.5, S * 2, col, 0.25]); }
  }
  function train(t, shine) {
    const T = W.train, y = Y(T.y - 1), D = S * K;
    if (!T.on) { if (sin(t * 14) > 0) { c.fillStyle = "rgba(255,70,70,.28)"; c.fillRect(X(0), y, W.map.w * S, D * 2); } return; }
    for (let i = 0; i < 3; i++) { const x = X(T.x - 5 * (i + 1) + 0.2), w = S * 4.8, H = S * 1.35; c.fillStyle = "#2b3350"; c.fillRect(x, y + D * 1.9 - H, w, H); c.fillStyle = "#8a93b5"; c.fillRect(x, y - H + D * 0.15, w, D * 1.75); c.fillStyle = "#ffe9a8"; for (let j = 0; j < 4; j++) c.fillRect(x + S * (0.3 + j * 1.15), y + D * 1.9 - H * 0.72, S * 0.8, H * 0.34); c.fillStyle = "#ffb03d"; c.fillRect(x, y + D * 1.9 - H * 0.24, w, H * 0.08); }
    shine.push([X(T.x), y + D, S * 5, "#fff3c4", 0.9]);
    shake = max(shake, 0.16);
  }
  function lamp(q, t, shine) {
    const x = X(q.x + 0.5), y = Y(q.y + 0.5), on = lampsOn(W) && !(W.out?.[`${q.x + 0.5},${q.y + 0.5}`] > t), blink = on && hash(q.x, floor(t * 9)) > 0.04;
    c.strokeStyle = "#3a3f4d"; c.lineWidth = S * 0.08; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - S * 1.35); c.lineTo(x + S * 0.24, y - S * 1.45); c.stroke();
    c.fillStyle = blink ? "#fff3c4" : "#565a66"; c.beginPath(); c.ellipse(x + S * 0.26, y - S * 1.42, S * 0.15, S * 0.08, 0, 0, TAU); c.fill();
    if (blink) shine.push([x + S * 0.26, y - S * 1.4, S * 0.6, "#ffd9a0", 0.85]);
  }
  function sign(s, t, shine) { // neon on a wall, in shapes instead of words
    const on = W.gen.hp > 0 && W.event?.k !== "blackout" && hash(s.x, floor(t * 7)) > 0.05, col = look.neon[s.n % 2], x = X(s.x) + S * 0.1, y = Y(s.y + 1) - WALL * S * Z * 0.92, w = s.w * S - S * 0.2, h = WALL * S * Z * 0.55;
    c.fillStyle = "rgba(10,8,18,.85)"; c.fillRect(x, y, w, h);
    c.strokeStyle = on ? col : "#4a4456"; c.lineWidth = max(1, S * 0.045); c.strokeRect(x + S * 0.05, y + S * 0.05, w - S * 0.1, h - S * 0.1);
    const n = max(2, round(w / (S * 0.36)));
    c.beginPath(); for (let i = 0; i < n; i++) { const p = x + S * 0.17 + (i * (w - S * 0.3)) / n, k = floor(hash(s.x + i, s.y) * 5), a = S * 0.17, b = h * 0.48, q = y + h * 0.26; if (k === 0) { c.moveTo(p, q + b); c.lineTo(p, q); c.lineTo(p + a, q + b); c.lineTo(p + a, q); } else if (k === 1) c.ellipse(p + a / 2, q + b / 2, a / 2, b / 2, 0, 0, TAU); else if (k === 2) { c.moveTo(p + a, q); c.lineTo(p, q); c.lineTo(p, q + b); c.lineTo(p + a, q + b); c.moveTo(p, q + b / 2); c.lineTo(p + a * 0.8, q + b / 2); } else if (k === 3) { c.moveTo(p, q); c.lineTo(p + a / 2, q + b / 2); c.lineTo(p + a, q); c.moveTo(p + a / 2, q + b / 2); c.lineTo(p + a / 2, q + b); } else { c.moveTo(p, q); c.lineTo(p, q + b); c.lineTo(p + a, q + b); } } c.stroke();
    if (on) shine.push([x + w / 2, y + h / 2, w * 0.75, col, 0.4]);
  }
  function ghost(q) { // what is about to be built
    const x = X(q.x + 0.5), y = Y(q.y + 0.5), col = q.ok ? "125,223,143" : "255,90,90";
    c.fillStyle = `rgba(${col},.3)`; c.fillRect(X(q.x), Y(q.y), S, S * K); c.strokeStyle = `rgba(${col},.95)`; c.lineWidth = 2; c.strokeRect(X(q.x), Y(q.y), S, S * K);
    if (BUILDS[q.k].range) { c.setLineDash([S * 0.2, S * 0.15]); c.beginPath(); c.ellipse(x, y, BUILDS[q.k].range * S, BUILDS[q.k].range * S * K, 0, 0, TAU); c.stroke(); c.setLineDash([]); }
    c.save(); c.globalAlpha = 0.75; c.translate(x, y); build(c, S, q.k, {}); c.restore();
  }

  // --- The dark, with a hole for each light ------------------------------------------------------------------------------------------------------
  function dark(t, mine) {
    const q = 0.25, e = W.event?.k, rules = [...(W.twist ?? []), ...(W.rules ?? [])], gloomy = rules.includes("dark") || rules.includes("nopower");
    let [r, g, b] = look.night, k = e === "blackout" || gloomy ? 0.5 : 1;
    if (W.over === "won") k = 2.4; else if (W.phase === "break") k = 1.25;
    if (e === "redmoon") { r = 120; g = 30; b = 46; }
    if (W.mode === "night" && W.hour >= 9) { r += 26 * (W.hour - 8); g += 12 * (W.hour - 8); }
    l.globalCompositeOperation = "source-over"; l.setTransform(1, 0, 0, 1, 0, 0);
    l.fillStyle = `rgb(${min(255, r * k)},${min(255, g * k)},${min(255, b * k)})`; l.fillRect(0, 0, dim.width, dim.height);
    l.globalCompositeOperation = "lighter";
    const light = (x, y, rad, colour, a = 1) => { const px = X(x) * q, py = Y(y) * q, rx = rad * S * q; if (px < -rx || py < -rx || px > dim.width + rx || py > dim.height + rx) return; l.globalAlpha = a; l.drawImage(glow(colour), px - rx, py - rx * K, rx * 2, rx * 2 * K); };
    if (lampsOn(W)) { for (const [x, y] of W.d.lamps) if (!(W.out?.[`${x},${y}`] > t) && hash(floor(x), floor(t * 9)) > 0.04) light(x + 0.2, y, 5.2, "#ffc98a", 0.95); light(...W.map.core, 6.5, "#ffbf73", 0.9); } else light(...W.map.core, 2.2, "#ff5a4d", 0.5 + 0.3 * sin(t * 5));
    for (const s of signs) if (W.gen.hp > 0 && e !== "blackout") light(s.x + s.w / 2, s.y + 1.7, 3.2, look.neon[s.n % 2], 0.5);
    for (const z of W.builds) { if (z.k === "flood" && (W.online ? !z.dark : working(W, z))) light(z.x, z.y, 8.6, "#fff6da", 1); else if (BUILDS[z.k].power) light(z.x, z.y, 1.8, "#8fd0ff", 0.4); if (z.burn > 0) light(z.x, z.y, 2.6, "#ff8a3d", 0.7); }
    for (const z of W.zones) { const f = max(0, min(1, (z.to - t) * 1.5)); if (z.k === "fire") light(z.x, z.y, z.r * 2.6 + 0.4 * sin(t * 13 + z.id), "#ff8a3d", 0.95 * f); if (z.k === "flare") light(z.x, z.y, z.r * 1.5 + 0.2 * sin(t * 17), "#ff9a6b", f); if (z.k === "acid") light(z.x, z.y, z.r * 1.8, "#8fe04a", 0.4 * f); if (z.k === "hole") light(z.x, z.y, 5, "#7a4dff", 0.8); if (z.k === "ride") light(z.x, z.y, 7, "#ffcf7a", 0.9 * f); if (z.k.startsWith("lane")) for (let i = 0; i < 9; i++) { const long = z.k === "laneh" ? W.map.w : W.map.h; light(z.k === "laneh" ? (i / 8) * long : z.x, z.k === "laneh" ? z.y : (i / 8) * long, 4.4, "#ffcf4d", 0.5); } if (["radio", "beacon", "heal"].includes(z.k)) light(z.x, z.y, z.r * 1.7, z.k === "heal" ? "#7ddf8f" : z.k === "radio" ? "#5fe0d0" : "#ffd166", 0.6); }
    for (const s of W.d.spots) if (s.k !== "pump") light(s.x, s.y + 0.5, s.k === "ride" ? 3.6 : 2.3, s.k === "vend" ? "#8fd0ff" : s.k === "ride" ? "#ffb0d8" : "#dff6ff", s.k === "ride" ? 0.8 : 0.6);
    for (const f of flashes) light(f.x, f.y, f.r, f.colour, max(0, 1 - f.t / f.life));
    for (const z of W.foes) if (z.k === "burning" || z.burn > 0) light(z.x, z.y, 2.2, "#ff8a3d", 0.55); else if (z.tr === "golden") light(z.x, z.y, 1.8, "#ffd166", 0.5); else if (z.k === "choir" && z.sing) light(z.x, z.y, 4, "#9df0ff", 0.8);
    for (const it of W.items) if (it.k !== "scrap") light(it.x, it.y, 1.6, MARKS[it.k]?.[1] ?? "#ffffff", 0.45);
    for (const s of W.shots) if (["rocket", "flare", "molotov", "swarm", "ballista"].includes(s.k)) light(s.x, s.y, 3, "#ffb45c", 0.8);
    if (W.train?.on) light(W.train.x + 3, W.train.y, 9, "#fff3c4", 1);
    // Torches, which stop at walls
    for (const P of W.crew) {
      if (P.dead) continue;
      light(P.x, P.y, P.relics?.includes("lantern") ? 5.5 : 2.4, "#ffe2b8", P.down ? 0.35 : 0.62);
      if (P.down || P.good?.ghost > t) continue;
      const px = X(P.x) * q, py = Y(P.y) * q, far = e === "fog" ? 5.5 : 9, half = 0.52, n = (mine.includes(P) ? 30 : 14) >> (rough ? 1 : 0), grad = l.createRadialGradient(px, py, 0, px, py, far * S * q);
      grad.addColorStop(0, "rgba(255,240,205,.92)"); grad.addColorStop(0.45, "rgba(255,236,196,.6)"); grad.addColorStop(0.8, "rgba(255,230,185,.2)"); grad.addColorStop(1, "rgba(255,230,185,0)");
      for (const [wide2, a] of [[half, 0.62], [half * 0.66, 0.5]]) { l.globalAlpha = a; l.fillStyle = grad; l.beginPath(); l.moveTo(px, py); for (let i = 0; i <= n; i++) { const ang = P.a - wide2 + (2 * wide2 * i) / n, d = min(far, cast(W, P.x, P.y, ang, far) + 0.55); l.lineTo(X(P.x + cos(ang) * d) * q, Y(P.y + sin(ang) * d) * q); } l.closePath(); l.fill(); }
      if (P.firing && WEAPONS[P.gun].kind === "spray" && WEAPONS[P.gun].burn) light(P.x + cos(P.a) * 2.4, P.y + sin(P.a) * 2.4, 4.4, "#ff8a3d", 0.9);
    }
    l.globalAlpha = 1;
    c.globalCompositeOperation = "multiply";
    c.drawImage(dim, 0, 0, wide, high);
    c.globalCompositeOperation = "source-over";
  }
  function particles(dt, glowing) {
    for (let i = bits.length; i--;) {
      const p = bits[i];
      if (!!p.glow !== glowing) continue;
      p.t += dt;
      if (p.t >= p.life) { bits.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vz -= p.fall * dt;
      if (p.z < 0) { p.z = 0; p.vz *= -0.3; p.vx *= 0.5; p.vy *= 0.5; }
      const a = 1 - p.t / p.life, r = (p.size + p.grow * (p.t / p.life)) * S, x = X(p.x), y = Y(p.y) - p.z * S * Z;
      if (p.soft) { c.globalAlpha = (p.a ?? 0.45) * a; c.fillStyle = p.colour; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); } else if (p.glow) { c.globalAlpha = a; c.drawImage(glow(p.colour), x - r * 1.6, y - r * 1.6, r * 3.2, r * 3.2); } else { c.globalAlpha = min(1, a * 2); c.fillStyle = p.colour; c.fillRect(x - r / 2, y - r / 2, r, r); }
    }
    c.globalAlpha = 1;
    if (steps.size > 400) for (const [k, s] of steps) if (s.seen < W.t - 4) steps.delete(k);
  }
  function weather(t, dt) {
    const e = W.event?.k;
    if (e === "fog") { const g = c.createRadialGradient(wide / 2, high / 2, high * 0.16, wide / 2, high / 2, max(wide, high) * 0.56); g.addColorStop(0, "rgba(120,130,150,.05)"); g.addColorStop(0.55, "rgba(112,122,146,.5)"); g.addColorStop(1, "rgba(104,114,140,.88)"); c.fillStyle = g; c.fillRect(0, 0, wide, high); }
    if (e === "rain") { c.strokeStyle = "rgba(170,210,255,.32)"; c.lineWidth = max(1, dpr); c.beginPath(); for (let i = 0; i < (calm ? 30 : 90); i++) { const x = rnd() * wide, y = rnd() * high; c.moveTo(x, y); c.lineTo(x - S * 0.12, y + S * 0.6); } c.stroke(); if (rnd() < dt * 50) { const x = cam.x + (rnd() - 0.5) * 18, y = cam.y + (rnd() - 0.5) * 12; rings.push({ x, y, r: 0.3, t: 0, life: 0.3, colour: "#8fb8e0" }); } }
    if (e === "redmoon") { c.fillStyle = "rgba(160,20,40,.07)"; c.fillRect(0, 0, wide, high); }
    if (e === "statues") { c.fillStyle = "rgba(120,110,190,.1)"; c.fillRect(0, 0, wide, high); }
    if (e === "airy" && rnd() < dt * 30) bit(cam.x + (rnd() - 0.5) * 18, cam.y + (rnd() - 0.5) * 12, 0.1, "#bfe9ff", { v: 0.2, up: 1.6, life: 1.6, size: 0.05, fall: -0.6, glow: true });
    const v = c.createRadialGradient(wide / 2, high / 2, min(wide, high) * 0.45, wide / 2, high / 2, hypot(wide, high) * 0.55); v.addColorStop(0, "rgba(0,0,0,0)"); v.addColorStop(1, "rgba(4,3,12,.55)"); c.fillStyle = v; c.fillRect(0, 0, wide, high);
  }

  // --- Names, and pointers to what is off the screen ------------------------------------------------------------------------------------------------------
  function label(text, x, y, colour, size = 0.3) { c.font = `600 ${round(max(10 * dpr, S * size))}px system-ui, "Segoe UI", "Microsoft JhengHei", sans-serif`; c.textAlign = "center"; c.lineWidth = 3 * dpr; c.strokeStyle = "rgba(8,7,16,.85)"; c.lineJoin = "round"; c.strokeText(text, x, y); c.fillStyle = colour; c.fillText(text, x, y); }
  function names(o, t, dt) {
    W.crew.forEach((P, i) => { if (P.dead || (o.me.includes(i) && o.me.length < 2)) return; const x = X(P.x), y = Y(P.y) - S * 1.25; label(o.called(P), x, y, ROLE_COLOUR[P.role]); if (!P.down && P.hp < P.max * 0.99) bar(x, y + S * 0.06, S * 0.7, P.hp / P.max, P.hp < P.max * 0.35 ? "#ff5a68" : "#7ddf8f"); });
    for (const q of talks) { q.t += dt; const P = W.crew[q.p]; if (!P) continue; const words = o.say(q.k), x = X(P.x), y = Y(P.y) - S * 1.75 - min(1, q.t * 6) * S * 0.1; c.font = `600 ${round(max(12 * dpr, S * 0.3))}px system-ui, "Microsoft JhengHei", sans-serif`; const w = c.measureText(words).width + S * 0.5; c.fillStyle = "rgba(14,13,26,.9)"; c.strokeStyle = ROLE_COLOUR[P.role]; c.lineWidth = 2 * dpr; c.beginPath(); c.roundRect(x - w / 2, y - S * 0.35, w, S * 0.5, S * 0.14); c.fill(); c.stroke(); c.fillStyle = "#f2f4fa"; c.textAlign = "center"; c.fillText(words, x, y); }
    clear(talks);
  }
  function markers(o, t, dt) {
    const point = (x, y, k, colour, size = 0.5, always = false) => {
      const px = X(x), py = Y(y) - S * 0.4, m = S * 0.75, inside = px > m * 0.5 && px < wide - m * 0.5 && py > m && py < high - m * 0.5;
      if (inside) { if (always) { c.globalAlpha = 0.8; mark(c, k, px, py - S * (0.9 + 0.1 * sin(t * 5)), S * size); c.globalAlpha = 1; } return; }
      const a = atan2(py - high / 2, px - wide / 2), rx = wide / 2 - m, ry = high / 2 - m * 1.15, r = min(rx / max(0.001, abs(cos(a))), ry / max(0.001, abs(sin(a)))), ex = wide / 2 + cos(a) * r, ey = high / 2 + sin(a) * r;
      c.save(); c.translate(ex, ey); c.fillStyle = "rgba(12,11,22,.8)"; c.strokeStyle = colour; c.lineWidth = 2 * dpr; c.beginPath(); c.arc(0, 0, S * 0.36, 0, TAU); c.fill(); c.stroke(); c.rotate(a); c.fillStyle = colour; c.beginPath(); c.moveTo(S * 0.62, 0); c.lineTo(S * 0.42, -S * 0.15); c.lineTo(S * 0.42, S * 0.15); c.fill(); c.restore();
      mark(c, k, ex, ey, S * 0.4);
    };
    W.crew.forEach((P, i) => { if (!P.dead && !o.me.includes(i)) point(P.x, P.y, P.down ? "help" : P.role, P.down ? (sin(t * 9) > 0 ? "#ff5a68" : "#ffffff") : ROLE_COLOUR[P.role]); });
    if (W.phase === "wave") {
      for (const it of W.items) if (it.k === "crate" || it.k === "battery") point(it.x, it.y, it.k === "battery" ? "battery" : it.guest === "dog" ? "stray" : it.guest ? "survivor" : "airdrop", "#ffd166");
      if (W.job?.k === "hold") point(W.job.x, W.job.y, "hold", "#ffd166");
      if (W.event?.k === "radio") point(W.event.x, W.event.y, "radio", "#5fe0d0");
      for (const z of W.foes) if (FOES[z.k].boss || z.hunted || FOES[z.k].fixed) { if (!z.under && !(z.dim ?? (z.hid && !z.lit))) point(z.x, z.y, z.k === "nest" ? "nests" : z.k === "spool" ? "spool" : z.hunted ? "hunt" : "boss", "#ff6b6b"); }
      if (W.left <= 6 && W.foes.length <= 8 && !W.road) for (const z of W.foes) if (!z.still && !(z.dim ?? (z.hid && !z.lit)) && !FOES[z.k].boss) point(z.x, z.y, "horde", "#ff6b6b");
      if (W.crew.some((P, i) => o.me.includes(i) && P.carry)) point(...W.map.core, "battery", "#7ddf8f", 0.6, true);
      if (W.gen.hp <= 0 && !(W.rules ?? []).includes("nopower")) point(...W.map.core, "blackout", "#a99bff", 0.6, true);
    }
    for (const q of hints) { q.t += dt; if (sin(q.t * 11) > -0.3) point(q.x, q.y, "horde", "#ff5a4d", 0.7, true); }
    clear(hints);
    if (W.call && W.call.to > t && W.call.k !== "help") point(W.call.x, W.call.y, W.call.k, "#5fe0d0", 0.5, true);
  }
  function cross(p, P) {
    const x = X(p.x), y = Y(p.y), g = WEAPONS[P.gun], r = S * (0.16 + (g.spread ?? 0) * 0.5);
    c.strokeStyle = "rgba(10,8,18,.8)"; c.lineWidth = 4 * dpr; const lineAt = () => { c.beginPath(); for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { c.moveTo(x + i * r, y + j * r); c.lineTo(x + i * (r + S * 0.16), y + j * (r + S * 0.16)); } c.stroke(); }; lineAt(); c.strokeStyle = "#ffffff"; c.lineWidth = 2 * dpr; lineAt();
  }

  // A small map in a corner
  function mini(e) {
    const { w, h, rows } = W.map, k = e.width / w, m = e.getContext("2d");
    if (e.height !== round(h * k)) e.height = round(h * k);
    m.fillStyle = "#12111f"; m.fillRect(0, 0, e.width, e.height);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const ch = rows[y][x]; if (ch === "#") m.fillStyle = "#6c6b86"; else if (ch === "%") m.fillStyle = "#05060d"; else if (ch === "+") m.fillStyle = "#7a2b3a"; else if (ch === "~") m.fillStyle = "#274a6b"; else if (ch === "o") m.fillStyle = "#47465c"; else continue; m.fillRect(x * k, y * k, k + 0.5, k + 0.5); }
    const spot = (x, y, r, col) => { m.fillStyle = col; m.beginPath(); m.arc(x * k, y * k, r, 0, TAU); m.fill(); };
    for (const b of W.builds) { m.fillStyle = "#8fb0d8"; m.fillRect((b.x - 0.4) * k, (b.y - 0.4) * k, k * 0.8, k * 0.8); }
    for (const z of W.foes) if (!z.under && !z.still && !(z.dim ?? (z.hid && !z.lit))) spot(z.x, z.y, FOES[z.k].boss ? k * 1.1 : k * 0.42, FOES[z.k].boss ? "#ff3d3d" : "#ff7a6b");
    for (const it of W.items) if (it.k !== "scrap") spot(it.x, it.y, k * 0.6, MARKS[it.k]?.[1] ?? "#fff");
    spot(...W.map.core, k * 1.1, W.gen.hp > 0 ? "#ffd166" : "#7a3030");
    if (W.pet) spot(W.pet.x, W.pet.y, k * 0.6, "#ffd166");
    for (const P of W.crew) if (!P.dead) { spot(P.x, P.y, k * 1, "#0b0a14"); spot(P.x, P.y, k * 0.8, P.down ? "#ff3d4d" : ROLE_COLOUR[P.role]); }
  }
  new ResizeObserver(resize).observe(canvas);
  resize();
  return {
    setWorld, draw, happened, mini, resize,
    at: (px, py) => ({ x: (px * dpr - wide / 2) / S + cam.x, y: (py * dpr - high / 2) / (S * K) + cam.y }), // a place on the screen, in tiles
    where: (x, y) => ({ x: X(x) / dpr, y: Y(y) / dpr }),
    get size() { return S / dpr; }, get rough() { return rough; },
  };
}
export { costOf, standing };
