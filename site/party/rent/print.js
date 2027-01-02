// What is printed on the board. Everything stands upright for the player, whichever side it is on.
import { dice } from "../kit.js";
import { sheet } from "../paper.js";
import { DEEP, GROUPS } from "./board.js";
import { blend } from "./themes.js";

let INK = "#4a3a5a"; // light at night
const TAU = Math.PI * 2, FONT = 'system-ui,"Segoe UI","Noto Sans",sans-serif';
const P = (g, d, fill, line = INK, w = 5) => { const p = new Path2D(d); if (fill) { g.fillStyle = fill; g.fill(p); } if (line) { g.strokeStyle = line; g.lineWidth = w; g.lineJoin = g.lineCap = "round"; g.stroke(p); } }, dot = (g, x, y, r, fill, line = INK, w = 5) => { g.beginPath(); g.arc(x, y, r, 0, TAU); if (fill) { g.fillStyle = fill; g.fill(); } if (line) { g.strokeStyle = line; g.lineWidth = w; g.stroke(); } };
// Each in a square of 100 about its middle
export const SIGNS = {
  bell: (g) => { P(g, "M-26 20Q-19 12 -19 -5Q-19 -28 0 -30Q19 -28 19 -5Q19 12 26 20Z", "#ffd23c"); dot(g, 0, 29, 7, "#ee4b52"); dot(g, 0, -33, 5, "#ffd23c"); P(g, "M-34 -14Q-40 -4 -34 6M34 -14Q40 -4 34 6", null); },
  post: (g) => { P(g, "M-34 -20H34V24H-34Z", "#fffaf0"); P(g, "M-34 -20L0 8L34 -20", null); dot(g, 0, 5, 8, "#ee4b52", null); },
  vacuum: (g) => { dot(g, 0, 0, 33, "#fffaf0"); dot(g, 0, -4, 13, "#50577a", null); dot(g, 0, -4, 5, "#41d6a0", null); P(g, "M-22 23Q0 36 22 23", null, INK, 8); for (const x of [-36, 36]) P(g, `M${x} 12L${x * 1.2} 20M${x} 18L${x * 1.1} 28`, null, INK, 4); },
  train: (g) => { P(g, "M-32 20V-8H2V-28H30V20Z", "#ee4b52"); P(g, "M8 -20H23V-6H8Z", "#8fdcff"); P(g, "M-26 -8V-26H-12V-8Z", "#ffd23c"); for (const x of [-20, 2, 22]) dot(g, x, 24, 9, "#50577a"); },
  trolley: (g) => { P(g, "M-30 -18H30M-30 10H30M-26 -30V24M26 -30V24", null, INK, 6); P(g, "M-14 -20V-36H8V-20Z", "#5ec4ee"); P(g, "M-16 8L-10 -6H14L18 8Z", "#ff9a3d"); dot(g, -26, 31, 7, "#fffaf0"); dot(g, 26, 31, 7, "#fffaf0"); },
  skate: (g) => { P(g, "M-40 -12Q-34 4 -22 4H22Q34 4 40 -12", null, INK, 14); P(g, "M-40 -12Q-34 4 -22 4H22Q34 4 40 -12", null, "#41b866", 7); dot(g, -19, 19, 9, "#ffd23c"); dot(g, 19, 19, 9, "#ffd23c"); },
  sail: (g) => { P(g, "M-4 -36V12H-30Z", "#ff9a3d"); P(g, "M4 -30V12H28Z", "#fffaf0"); P(g, "M-36 18H36L24 34H-24Z", "#4a68e0"); },
  ferry: (g) => { P(g, "M-22 -6V-22H18V-6Z", "#fffaf0"); P(g, "M2 -22V-38H14V-22Z", "#ee4b52"); P(g, "M-38 -4H38L28 22H-28Z", "#5ec4ee"); P(g, "M-38 32Q-26 24 -13 32T13 32T38 32", null, INK, 5); },
  surf: (g) => { g.save(); g.rotate(0.5); g.beginPath(); g.ellipse(0, 0, 15, 40, 0, 0, TAU); g.fillStyle = "#ffd23c"; g.fill(); g.strokeStyle = INK; g.lineWidth = 5; g.stroke(); P(g, "M0 -34V34", null, "#ee4b52", 6); g.restore(); },
  banana: (g) => { P(g, "M-36 -14Q-20 20 20 12Q34 8 38 -10Q40 24 10 30Q-30 34 -36 -14Z", "#ffd23c"); for (const x of [-10, 8]) dot(g, x, 0, 8, "#ee4b52"); },
  sled: (g) => { P(g, "M-34 2H30V-8H-34Z", "#ee4b52"); P(g, "M-22 2V20M18 2V20", null); P(g, "M-36 22H26Q42 20 38 4", null, INK, 6); },
  cable: (g) => { P(g, "M-40 -26L40 -36M0 -31V-14", null); P(g, "M-28 -14H28V26H-28Z", "#ee4b52"); P(g, "M-20 -6H-3V8H-20ZM3 -6H20V8H3Z", "#8fdcff", INK, 4); },
  plough: (g) => { P(g, "M-34 18V-6H-14V-28H10V18Z", "#ff9a3d"); P(g, "M-6 -20H4V-6H-6Z", "#8fdcff", INK, 4); P(g, "M20 -14Q34 4 38 26H20Z", "#cfdbe8"); dot(g, -20, 24, 10, "#50577a"); dot(g, 4, 24, 10, "#50577a"); },
  skates: (g) => { P(g, "M-20 -32H2V-4Q24 -2 26 14H-20Z", "#5ec4ee"); P(g, "M-14 16V26M18 16V26M-28 28H24Q34 28 34 20", null); },
  van: (g) => { P(g, "M-38 20V-24H12V20Z", "#f277b4"); P(g, "M12 -12H26L38 4V20H12Z", "#fffaf0"); dot(g, -13, -4, 9, "#fffaf0"); dot(g, -22, 24, 10, "#50577a"); dot(g, 22, 24, 10, "#50577a"); },
  bike: (g) => { dot(g, -23, 14, 15, null); dot(g, 23, 14, 15, null); P(g, "M-23 14L-8 -14H14L23 14M-8 -14L2 14H-23M2 14L14 -14V-26H24", null, "#ee4b52", 6); P(g, "M-18 -18H0", null, INK, 7); },
  rocket: (g) => { P(g, "M-14 14L-26 30V6ZM14 14L26 30V6Z", "#ee4b52"); P(g, "M0 -40Q20 -18 14 20H-14Q-20 -18 0 -40Z", "#fffaf0"); dot(g, 0, -8, 7, "#5ec4ee"); P(g, "M-7 24L0 40L7 24Z", "#ffb52e", null); },
  buggy: (g) => { P(g, "M-34 8H34V-4H8L0 -22H-20V-4H-34Z", "#ffd23c"); P(g, "M26 -4V-32M18 -34H34", null); for (const x of [-24, 0, 24]) dot(g, x, 18, 10, "#50577a"); },
  saucer: (g) => { g.beginPath(); g.ellipse(0, -8, 18, 18, 0, Math.PI, 0); g.fillStyle = "#8fdcff"; g.fill(); g.strokeStyle = INK; g.lineWidth = 5; g.stroke(); g.beginPath(); g.ellipse(0, 2, 38, 13, 0, 0, TAU); g.fillStyle = "#9a5cf0"; g.fill(); g.stroke(); for (const x of [-20, 0, 20]) dot(g, x, 4, 4, "#ffd23c", null); P(g, "M-12 20L-18 36M12 20L18 36", null); },
  satellite: (g) => { g.save(); g.rotate(-0.5); P(g, "M-44 -11H-18V11H-44ZM18 -11H44V11H18Z", "#4a68e0"); P(g, "M-14 -14H14V14H-14Z", "#ffd23c"); P(g, "M0 14V26M-10 30Q0 20 10 30", null); g.restore(); },
  light: (g) => { P(g, "M-12 16Q-12 6 -20 -3A25 25 0 1 1 20 -3Q12 6 12 16Z", "#ffe45e"); P(g, "M-11 24H11M-7 32H7", null, INK, 6); },
  tap: (g) => { P(g, "M-34 -14H6Q26 -14 26 8H10Q10 2 4 2H-34Z", "#cfdbe8"); P(g, "M-12 -14V-28M-26 -30H2", null, INK, 7); P(g, "M18 16Q28 30 18 34Q8 30 18 16Z", "#5ec4ee", INK, 4); },
  power: (g) => { P(g, "M8 -38L-22 6H-2L-10 38L24 -10H3Z", "#ffd23c"); },
  gas: (g) => { P(g, "M0 -38Q26 -8 22 12Q18 34 0 34Q-18 34 -22 12Q-24 -2 -10 -14Q-8 -4 -2 -6Q-6 -24 0 -38Z", "#5ec4ee"); P(g, "M0 2Q12 14 8 22Q5 29 0 29Q-5 29 -8 22Q-10 12 0 2Z", "#fffaf0", null); },
  bus: (g) => { P(g, "M-34 -26H34V20H-34Z", "#ffd23c"); P(g, "M-26 -17H-7V0H-26ZM-2 -17H15V0H-2ZM20 -17H28V14H20Z", "#8fdcff", INK, 4); dot(g, -18, 23, 9, "#50577a"); dot(g, 18, 23, 9, "#50577a"); },
  gift: (g) => { P(g, "M-28 -8H28V30H-28Z", "#f277b4"); P(g, "M-33 -18H33V-6H-33Z", "#ff9ccb"); P(g, "M0 -18V30", null, "#ffd23c", 9); P(g, "M0 -19Q-26 -40 -22 -22Q-16 -14 0 -19Q26 -40 22 -22Q16 -14 0 -19Z", "#ffd23c"); },
  hammer: (g) => { g.save(); g.rotate(-0.7); P(g, "M-6 -8H6V36H-6Z", "#c98a4b"); P(g, "M-26 -30H26V-8H-26Z", "#a9714b"); g.restore(); P(g, "M8 34H38", null, INK, 8); },
  sneak: (g) => { P(g, "M-26 -32H26V32H-26Z", "#50577a"); P(g, "M-15 -4Q0 -14 15 -4Q13 10 4 8Q0 3 -4 8Q-13 10 -15 -4Z", "#fffaf0", INK, 4); dot(g, -7, 0, 2.6, INK, null); dot(g, 7, 0, 2.6, INK, null); },
  drop: (g) => { P(g, "M-20 -34H20V-12H-20Z", "#ff9a3d"); P(g, "M0 -6V26M-12 15L0 28L12 15", null, INK, 7); },
  rival: (g) => { P(g, "M-32 30V2H-6V30ZM6 30V-8H32V30Z", "#8fdcff"); g.save(); g.translate(19, -24); g.rotate(0.5); P(g, "M-14 -9H14V7H-14Z", "#ee4b52"); g.restore(); P(g, "M0 -34L6 -24", null, INK, 5); },
  step: (g) => { P(g, "M-12 -30Q4 -36 8 -16L12 6Q14 24 -2 24Q-16 24 -14 8Z", "#ffd23c"); },
  broken: (g) => { P(g, "M-22 -30H22L16 30H-16Z", "#bfe9ff"); P(g, "M-22 -30L-4 -8L-12 4L6 30", null, INK, 4); P(g, "M30 20L38 8L40 24Z", "#bfe9ff", INK, 4); },
};
// Writes words in a box as large as they fit, in at most two lines
function write(g, words, x, y, w, h, size, colour = INK) {
  const parts = words.includes(" ") ? words.split(" ") : [words]; let best = null;
  for (let cut = parts.length; cut >= 1; cut--) { const lines = [parts.slice(0, cut).join(" "), parts.slice(cut).join(" ")].filter(Boolean); g.font = `800 100px ${FONT}`; const s = Math.min(size, (w / Math.max(...lines.map((l) => g.measureText(l).width))) * 100, h / lines.length / 1.05); if (!best || s > best.s + 0.5) best = { s, lines }; }
  g.font = `800 ${best.s}px ${FONT}`; g.fillStyle = colour; g.textAlign = "center"; g.textBaseline = "middle"; best.lines.forEach((l, i) => g.fillText(l, x, y + (i - (best.lines.length - 1) / 2) * best.s * 1.05));
}
const price = (g, n, x, y, s) => { g.font = `800 ${s}px ${FONT}`; const w = g.measureText(n).width, r = s * 0.4, left = x - (w + r * 2.4) / 2; dot(g, left + r, y, r, "#ffcf3a", "#b87d16", s * 0.09); for (const a of [-1, 1]) for (const b of [-1, 1]) dot(g, left + r + a * r * 0.3, y + b * r * 0.3, r * 0.14, "#b87d16", null); g.fillStyle = INK; g.textAlign = "left"; g.textBaseline = "middle"; g.fillText(n, left + r * 2.4, y + s * 0.04); };
const BACK = { start: "#c9f0cf", jail: "#ffdcb0", nap: "#e2d4ff", caught: "#ffc9cb", ride: "#dfe6f2", works: "#fff3c4", bell: "#eadcff", post: "#fff0c9", bill: "#dfe3ea", gift: "#ffd9ea", bus: "#fff3c4", hammer: "#f3dcc4", sneak: "#d5d4e8", drop: "#ffdcb0", rival: "#d3ecfb" };

// Small marks over the middle: flowers, ripples, flakes, sprinkles or craters
function strew(theme, g, X, k, R, tone) {
  const r = dice(11), at = (v) => X((r() * 2 - 1) * v); g.lineCap = "round"; const marks = { house: 60, seaside: 70, snow: 60, sweets: 150, moon: 46 }[theme];
  for (let i = 0; i < marks; i++) { const x = at(R), y = at(R), s = (0.6 + r() * 0.8) * k; g.save(); g.translate(x, y);
    if (theme === "house") { if (i % 4) { g.strokeStyle = tone("#70b97a"); g.lineWidth = 0.05 * k; g.beginPath(); for (const d of [-0.1, 0, 0.1]) { g.moveTo(d * 0.5 * s, 0); g.lineTo(d * s, -0.16 * s); } g.stroke(); } else { for (let a = 0; a < 5; a++) dot(g, Math.cos(a * 1.257) * 0.09 * s, Math.sin(a * 1.257) * 0.09 * s, 0.06 * s, tone(i % 8 ? "#fffaf0" : "#ffb3cf"), null); dot(g, 0, 0, 0.05 * s, tone("#ffd23c"), null); } }
    else if (theme === "seaside") { if (i % 7) { g.strokeStyle = tone("#dcb56c"); g.lineWidth = 0.05 * k; g.beginPath(); g.moveTo(-0.35 * s, 0); g.quadraticCurveTo(-0.17 * s, -0.12 * s, 0, 0); g.quadraticCurveTo(0.17 * s, 0.12 * s, 0.35 * s, 0); g.stroke(); } else { g.rotate(r() * 6); for (let a = 0; a < 5; a++) { g.rotate(TAU / 5); g.fillStyle = tone("#f08a5c"); g.beginPath(); g.moveTo(-0.07 * s, 0); g.lineTo(0, -0.24 * s); g.lineTo(0.07 * s, 0); g.fill(); } } }
    else if (theme === "snow") { g.strokeStyle = tone("#ffffff"); g.lineWidth = 0.035 * k; for (let a = 0; a < 3; a++) { g.rotate(Math.PI / 3); g.beginPath(); g.moveTo(0, -0.14 * s); g.lineTo(0, 0.14 * s); g.stroke(); } }
    else if (theme === "sweets") { g.rotate(r() * 6); g.strokeStyle = tone(["#ee4b52", "#ffd23c", "#5ec4ee", "#fffaf0", "#7fd48a"][i % 5]); g.lineWidth = 0.07 * k; g.beginPath(); g.moveTo(-0.07 * k, 0); g.lineTo(0.07 * k, 0); g.stroke(); }
    else crater(g, 0.1 * k + r() * r() * 0.5 * k, tone);
    g.restore(); }
}
const crater = (g, r, tone) => { g.beginPath(); g.ellipse(0, 0, r, r * 0.9, 0, 0, TAU); g.fillStyle = tone("#cccbda"); g.fill(); g.beginPath(); g.ellipse(r * 0.06, r * 0.08, r * 0.84, r * 0.74, 0, 0, TAU); g.fillStyle = tone("#85849a"); g.fill(); g.beginPath(); g.ellipse(r * 0.12, r * 0.18, r * 0.66, r * 0.54, 0, 0, TAU); g.fillStyle = tone("#9a99ae"); g.fill(); };
// What the board lies on: floorboards, the sea, snow, kitchen tiles or the moon
export const floor = (theme, { table }, { cell: [shade, much] }, H) => sheet(1024, 1024, (g, M) => {
  const k = M / (H * 3.6), r = dice(5), tone = (c) => blend(c, shade, much * 0.6); g.fillStyle = tone(table[0]); g.fillRect(0, 0, M, M); g.lineCap = "round";
  if (theme === "house") for (let i = 0; i < 17; i++) { const h = M / 17; g.fillStyle = tone(["#d39a62", "#cb9058", "#daa26b"][i % 3]); g.fillRect(0, i * h, M, h); g.fillStyle = tone("#b07845"); g.fillRect(0, i * h, M, 2.5); for (let x = ((i * 377) % 300) - 100; x < M; x += 330) g.fillRect(x, i * h, 2.5, h); }
  if (theme === "sweets") { const n = 20, h = M / n; for (let x = 0; x < n; x++) for (let y = 0; y < n; y++) { g.fillStyle = tone((x + y) % 2 ? "#fff3ea" : "#f6bfae"); g.fillRect(x * h, y * h, h + 1, h + 1); } }
  if (theme === "seaside") { for (const [w, c] of [[2.9, "#8fdbe8"], [2.1, "#ffffff"], [1.8, "#f0d298"]]) { g.fillStyle = tone(c); g.beginPath(); for (let a = 0; a <= 80; a++) { const q = (a / 80) * TAU, s = Math.max(Math.abs(Math.cos(q)), Math.abs(Math.sin(q))), d = ((H / s) * 0.86 + H * 0.16 + w - 1.2 + 0.22 * Math.sin(q * 11)) * k; g.lineTo(M / 2 + Math.cos(q) * d, M / 2 + Math.sin(q) * d); } g.fill(); } g.strokeStyle = tone("#a5e4ee"); g.lineWidth = 0.1 * k; for (let i = 0; i < 90; i++) { const a = r() * TAU, d = (14 + r() * 3.5) * k, x = M / 2 + Math.cos(a) * d, y = M / 2 + Math.sin(a) * d, s = 0.5 * k; g.beginPath(); g.moveTo(x - s, y); g.quadraticCurveTo(x - s / 2, y - s / 2, x, y); g.quadraticCurveTo(x + s / 2, y - s / 2, x + s, y); g.stroke(); } }
  if (theme === "snow") { for (let i = 0; i < 40; i++) { g.fillStyle = tone(i % 2 ? "#d3e2f1" : "#b6cce4"); g.beginPath(); g.ellipse(r() * M, r() * M, (1 + r() * 2.5) * k, (0.4 + r() * 0.8) * k, 0, 0, TAU); g.fill(); } for (const [x, y, a] of [[-12, 3, 0.3], [11.6, 7, -0.5]]) for (let i = 0; i < 9; i++) dot(g, M / 2 + (x + Math.sin(a) * i * 0.8 + (i % 2 ? 0.25 : -0.25)) * k, M / 2 + (y - Math.cos(a) * i * 0.8) * k, 0.17 * k, tone("#9db8d6"), null); }
  if (theme === "moon") for (let i = 0; i < 60; i++) { g.save(); g.translate(r() * M, r() * M); crater(g, (0.25 + r() * r() * 1.5) * k, tone); g.restore(); }
});
export const heaven = (mid, edge) => sheet(1024, 640, (g, w, h) => { const q = g.createRadialGradient(w / 2, h / 2, 40, w / 2, h / 2, w * 0.62), r = dice(3); q.addColorStop(0, mid); q.addColorStop(1, edge); g.fillStyle = q; g.fillRect(0, 0, w, h); for (let i = 0; i < 260; i++) { g.globalAlpha = 0.35 + r() * 0.65; dot(g, r() * w, r() * h, 0.5 + r() * r() * 1.7, i % 9 ? "#ffffff" : "#ffe08a", null); } });

// text(space): { name, more }
export const ground = (board, text, { lawn, tray, rides }, { cell: [shade, much], ink, lit }, theme) => { INK = ink; const M = matchMedia("(pointer: coarse)").matches ? 2048 : 2560, k = M / (2 * board.half); return sheet(M, M, (g) => {
  const X = (v) => (v + board.half) * k, inner = board.half - DEEP; const tone = (c) => blend(c, shade, much), grass = (c) => blend(c, shade, much * 0.55); g.fillStyle = grass(lawn[0]); g.fillRect(0, 0, M, M); g.fillStyle = grass(lawn[1]); g.beginPath(); g.roundRect(X(-inner + 0.5), X(-inner + 0.5), (2 * inner - 1) * k, (2 * inner - 1) * k, 1.1 * k); g.fill();
  strew(theme, g, X, k, inner - 0.7, grass); g.fillStyle = grass(tray[0]); g.beginPath(); g.ellipse(X(0), X(2.0), 2.9 * k, 1.75 * k, 0, 0, TAU); g.fill(); g.strokeStyle = grass(tray[1]); g.lineWidth = 0.13 * k; g.beginPath(); g.ellipse(X(0), X(2.0), 2.65 * k, 1.5 * k, 0, 0, TAU); g.stroke(); g.fillStyle = grass(tray[0]); g.fillRect(X(-0.35), X(-inner * 0.3), 0.7 * k, 2.3 * k);
  if (lit) for (const x of [-1.25, 1.25]) { const r = g.createRadialGradient(X(x), X(0.25), 0, X(x), X(0.25), 1.7 * k); r.addColorStop(0, "rgba(255,214,120,.5)"); r.addColorStop(1, "rgba(255,214,120,0)"); g.fillStyle = r; g.fillRect(X(x - 1.7), X(-1.45), 3.4 * k, 3.4 * k); } // under the lamps
  for (const s of board.spaces) {
    const x = X(s.x - s.w / 2), y = X(s.z - s.d / 2), w = s.w * k, h = s.d * k, [ox, oz] = s.out, t = text(s), c = s.group && GROUPS[s.group], band = 0.58 * k; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = tone(c ? blend(c, "#ffffff", 0.74) : BACK[s.kind]); g.fillRect(x, y, w, h);
    let [l, u, r, d] = [x, y, x + w, y + h]; if (c) { g.fillStyle = c; if (ox < 0) { g.fillRect(r - band, u, band, h); r -= band; } else if (ox > 0) { g.fillRect(l, u, band, h); l += band; } else if (oz < 0) { g.fillRect(l, d - band, w, band); d -= band; } else { g.fillRect(l, u, w, band); u += band; } }
    if (s.price && !["bill", "brand"].includes(s.kind)) { const e = 0.2 * k; if (ox < 0) l += e; else if (ox > 0) r -= e; else if (oz < 0) u += e; else d -= e; } // room for the strip of whoever owns it
    const mx = (l + r) / 2, W = (r - l) - 0.2 * k, sign = (id, sx, sy, size) => { g.save(); g.translate(sx, sy); g.scale((size * k) / 100, (size * k) / 100); SIGNS[id](g); g.restore(); }, ride = ["vacuum", "train", "trolley", "skate"].indexOf(s.id), id = ride >= 0 ? rides[ride] : SIGNS[s.id] ? s.id : null, floors = s.kind === "brand" && ((cx, cy) => { for (let i = 0; i < s.tall; i++) { g.fillStyle = c; g.beginPath(); g.roundRect(cx - 0.32 * k, cy - (i - (s.tall - 1) / 2) * 0.2 * k - 0.08 * k, 0.64 * k, 0.16 * k, 0.05 * k); g.fill(); } });
    if (s.corner) { if (s.kind === "jail") { write(g, t.name, x + 1.5 * k, u + 0.27 * k, W * 0.8, 0.42 * k, 0.34 * k); } else write(g, t.name, mx, s.kind === "nap" ? d - 0.55 * k : d - 0.5 * k, W, 0.85 * k, 0.5 * k); if (s.kind === "start") { if (t.pay) price(g, t.pay, mx, u + 0.72 * k, 0.5 * k); g.fillStyle = "#41b866"; g.beginPath(); g.moveTo(mx, u + 1.02 * k); g.lineTo(mx + 0.34 * k, u + 1.4 * k); g.lineTo(mx - 0.34 * k, u + 1.4 * k); g.fill(); } }
    else if (ox) { // wide: the picture beside the words
      if (floors) floors(l + 0.5 * k, (u + d) / 2);
      const q = id || floors ? 0.52 * k : 0; if (id) sign(id, l + 0.55 * k, (u + d) / 2, 0.85); write(g, t.name, mx + q, s.price ? u + 0.52 * k : (u + d) / 2, W - q * 2, (s.price ? 0.72 : 1) * k, 0.36 * k); if (s.price) price(g, s.price, mx + q, d - 0.34 * k, 0.36 * k);
    } else { write(g, t.name, mx, u + 0.46 * k, W, 0.66 * k, 0.33 * k); if (id) sign(id, mx, (u + d) / 2 + 0.1 * k, 1.0); else if (floors) floors(mx, (u + d) / 2 + 0.15 * k); if (s.price) price(g, s.price, mx, d - 0.3 * k, 0.36 * k); }
    g.restore(); g.strokeStyle = much ? "#8a84b8" : "#ffffff"; g.lineWidth = 0.055 * k; g.strokeRect(x, y, w, h);
  }
}); };

// The same signs on a canvas of their own, for the panels of the page
const pictures = new Map();
export function signPicture(id, size = 96) { if (!pictures.has(id)) { const c = document.createElement("canvas"); c.width = c.height = size; const g = c.getContext("2d"), was = INK; INK = "#4a3a5a"; g.translate(size / 2, size / 2); g.scale(size / 104, size / 104); SIGNS[id]?.(g); INK = was; pictures.set(id, c.toDataURL()); } return pictures.get(id); }
