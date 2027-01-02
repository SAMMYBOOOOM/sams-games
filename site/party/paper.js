// Flat pictures drawn in code: the tablecloth, the tray, and what is on each tile.
import { CanvasTexture, LinearMipmapLinearFilter, RepeatWrapping, SRGBColorSpace } from "./three.js";
import { TILES } from "./boards.js";

const TAU = Math.PI * 2;
export function sheet(w, h, draw, { repeat = null, colour = true } = {}) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  const g = c.getContext("2d"); draw(g, w, h);
  const t = new CanvasTexture(c);
  Object.assign(t, { colorSpace: colour ? SRGBColorSpace : "", anisotropy: 8, minFilter: LinearMipmapLinearFilter });
  if (repeat) { t.wrapS = t.wrapT = RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}
// Behind everything: a soft colour, a little lighter in the middle
export const backdrop = (mid = "#ffe9c9", edge = "#f6b98d") => sheet(256, 256, (g) => { const r = g.createRadialGradient(128, 118, 20, 128, 128, 190); r.addColorStop(0, mid); r.addColorStop(1, edge); g.fillStyle = r; g.fillRect(0, 0, 256, 256); });
const line = (g, pts, width, colour, shut = false) => { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); if (shut) g.closePath(); g.lineWidth = width; g.strokeStyle = colour; g.lineJoin = g.lineCap = "round"; g.stroke(); };
// The ground of a board, with the way round on it, and arrows that show which way to go.
// more: other ways to draw, each a list of tiles. bare: no frame. draw(g, at, k): anything else, under the ways
export const groundOf = (board, more = [], { cloth = "#35b9ac", edge = "#7ddccf", way = "#fff3da", side = "#269a90", arrow = "#f3bd6b", bare = false, draw = null, arrows = true } = {}) => { const [W, D] = board.size, k = 1200 / W; return sheet(1200, Math.round(D * k), (g, w, h) => {
  const at = ([x, , z]) => [w / 2 + (x - board.centre[0]) * k, h / 2 + (z - board.centre[1]) * k], n = board.nodes, ring = Object.keys(n).filter((id) => /^g\d/.test(id)).map((id) => at(n[id].at));
  g.fillStyle = cloth; g.fillRect(0, 0, w, h); if (!bare) { const q = 0.42 * k; g.strokeStyle = edge; g.lineWidth = 0.13 * k; g.beginPath(); g.roundRect(q, q, w - 2 * q, h - 2 * q, 1.5 * k); g.stroke(); } draw?.(g, at, k);
  const lines = more.map((l) => l.map((id) => at(typeof id === "string" ? n[id].at : id))); for (const [wide, c] of [[1.98, side], [1.72, way]]) { line(g, board.line.map(at), wide * k, c, true); for (const l of lines) line(g, l, wide * k, c); }
  if (arrows) { g.fillStyle = arrow; ring.forEach((a, i) => { const b = ring[(i + 1) % ring.length]; g.save(); g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); g.rotate(Math.atan2(b[1] - a[1], b[0] - a[0])); g.beginPath(); g.moveTo(0.12 * k, 0); g.lineTo(-0.1 * k, -0.2 * k); g.lineTo(-0.1 * k, 0.2 * k); g.fill(); g.restore(); }); }
}); };
// The top of the tray: where it is entered, and the two ways off it
export const trayTop = (r, { wood = "#e2a05c", ring = "#c9803e", way = "#fff3da", arrow = "#f3bd6b" } = {}) => sheet(512, 512, (g) => {
  const k = 256 / r, at = (x, z) => [256 + x * k, 256 + z * k]; g.fillStyle = wood; g.fillRect(0, 0, 512, 512); g.strokeStyle = ring; g.lineWidth = 0.1 * k; g.beginPath(); g.arc(256, 256, (r - 0.28) * k, 0, TAU); g.stroke();
  for (const [wide, c] of [[1.98, ring], [1.72, way]]) { line(g, [at(0, r + 1), at(0, -r - 1)], wide * k, c); line(g, [at(0, 0), at(-r - 1, 0)], wide * k, c); }
  g.fillStyle = arrow; for (const [x, z, a] of [[0, 1.17, -Math.PI / 2], [0, -1.17, -Math.PI / 2], [-1.17, 0, Math.PI]]) { g.save(); g.translate(...at(x, z)); g.rotate(a); g.beginPath(); g.moveTo(0.12 * k, 0); g.lineTo(-0.1 * k, -0.2 * k); g.lineTo(-0.1 * k, 0.2 * k); g.fill(); g.restore(); }
});

// --- What is on the tiles ---------------------------------------------------------------------------------------------------
const P = (g, d, fill, line = null, w = 5) => { const p = new Path2D(d); if (fill) { g.fillStyle = fill; g.fill(p); } if (line) { g.strokeStyle = line; g.lineWidth = w; g.lineJoin = g.lineCap = "round"; g.stroke(p); } };
const IVORY = "#fdf3da", DEEP = "rgba(18,12,24,.85)", GOLD = "#f2c14e";
// Each in a square of 100 about its middle
export const SIGNS = {
  gold: (g) => { g.fillStyle = DEEP; for (const [x, y] of [[-11, 13], [13, 7], [0, -11]]) { g.beginPath(); g.ellipse(x, y + 4, 21, 18, 0, 0, TAU); g.fill(); g.fillStyle = "#c98a1e"; g.beginPath(); g.ellipse(x, y + 2, 19, 16, 0, 0, TAU); g.fill(); g.fillStyle = GOLD; g.beginPath(); g.ellipse(x, y - 1, 19, 16, 0, 0, TAU); g.fill(); g.strokeStyle = "#fff0b8"; g.lineWidth = 2.5; g.beginPath(); g.ellipse(x, y - 1, 13, 10.5, 0, 0, TAU); g.stroke(); P(g, `M${x - 3.5} ${y - 7}h7v4l-2 2.500v3l3 4h-9l3 -4v-3l-2 -2.500z`, "#a86c12"); g.fillStyle = DEEP; } },
  toll: (g) => { P(g, "M-24 -12Q-30 24 0 28Q30 24 24 -12Q12 -4 0 -4Q-12 -4 -24 -12Z", "#5a1220", DEEP, 5); P(g, "M-24 -12Q-12 -24 0 -24Q12 -24 24 -12Q12 -3 0 -3Q-12 -3 -24 -12Z", "#a03040", DEEP, 4); P(g, "M-15 10L15 10", null, IVORY, 9); for (const [x, y] of [[-26, -26], [25, -28], [4, -36]]) { g.fillStyle = GOLD; g.beginPath(); g.ellipse(x, y, 7, 7, 0, 0, TAU); g.fill(); g.strokeStyle = DEEP; g.lineWidth = 2; g.stroke(); } },
  gift: (g) => { P(g, "M-25 -6H25V27H-25Z", IVORY, DEEP, 4); P(g, "M-29 -16H29V-3H-29Z", "#fffaf0", DEEP, 4); P(g, "M-5 -16H5V27H-5Z", "#d2333f"); P(g, "M0 -17C-10 -38 -32 -32 -22 -19ZM0 -17C10 -38 32 -32 22 -19Z", "#d2333f", DEEP, 4); },
  event: (g) => { P(g, "M-38 0Q0 -34 38 0Q0 34 -38 0Z", IVORY, DEEP, 5); g.fillStyle = "#6a2fc0"; g.beginPath(); g.arc(0, 0, 15, 0, TAU); g.fill(); P(g, "M-3 -8a6 6 0 1 1 6 0l3.500 14h-13z".replace("a6 6 0 1 1 6 0", "A6 6 0 1 1 3 -8"), "#14091f"); for (const a of [-0.9, -0.45, 0, 0.45, 0.9]) { g.save(); g.rotate(a); P(g, "M0 -25L0 -36", null, IVORY, 5); g.restore(); } },
  bell: (g) => { P(g, "M-26 18Q-18 12 -18 -4Q-18 -26 0 -28Q18 -26 18 -4Q18 12 26 18Z", GOLD, DEEP, 5); P(g, "M-29 18H29", null, DEEP, 9); P(g, "M-27 18H27", null, "#fff0b8", 5); g.fillStyle = DEEP; g.beginPath(); g.arc(0, 27, 7, 0, TAU); g.fill(); g.beginPath(); g.arc(0, -31, 5, 0, TAU); g.fill(); P(g, "M-9 6Q-10 -12 -2 -18", null, "#fff6d8", 5); },
  moon: (g) => { P(g, "M10 -32A32 32 0 1 0 30 14A26 26 0 0 1 10 -32Z", IVORY, DEEP, 5); for (const [x, y, r] of [[20, -14, 9], [30, 2, 5], [6, -2, 5]]) { g.save(); g.translate(x, y); P(g, `M0 ${-r}Q${r * 0.2} ${-r * 0.2} ${r} 0Q${r * 0.2} ${r * 0.2} 0 ${r}Q${-r * 0.2} ${r * 0.2} ${-r} 0Q${-r * 0.2} ${-r * 0.2} 0 ${-r}Z`, "#fff6d8"); g.restore(); } },
  thirteen: (g) => { P(g, "M-25 -4Q-25 -32 0 -32Q25 -32 25 -4Q25 9 15 13V25H-15V13Q-25 9 -25 -4Z", "#e9e1f2", "#0c0812", 4); g.fillStyle = "#1a0f22"; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(s * 10.5, -5, 7.5, 9, s * 0.2, 0, TAU); g.fill(); } P(g, "M0 4L4 12H-4Z", "#1a0f22"); for (const x of [-7, 0, 7]) P(g, `M${x} 17V25`, null, "#1a0f22", 3); g.fillStyle = "#ff5a4a"; for (const s of [-1, 1]) { g.beginPath(); g.arc(s * 10.5, -4, 2.8, 0, TAU); g.fill(); } },
  duel: (g) => { for (const s of [1, -1]) { g.save(); g.scale(s, 1); g.rotate(0.76); P(g, "M-4.500 14V-32L0 -41L4.500 -32V14Z", "#eef2fa", DEEP, 3.5); P(g, "M-14 15H14", null, DEEP, 10); P(g, "M-13 15H13", null, GOLD, 6); P(g, "M0 18V31", null, "#5a2a1a", 8); g.fillStyle = GOLD; g.beginPath(); g.arc(0, 34, 5, 0, TAU); g.fill(); g.restore(); } },
  shop: (g) => { P(g, "M-24 -8H24L28 29H-28Z", IVORY, DEEP, 5); P(g, "M-12 -4V-14Q-12 -30 0 -30Q12 -30 12 -14V-4", null, DEEP, 9); P(g, "M-12 -4V-14Q-12 -30 0 -30Q12 -30 12 -14V-4", null, GOLD, 5); P(g, "M0 -1L5 7.500L14.500 9L7.500 16L9 25.500L0 21L-9 25.500L-7.500 16L-14.500 9L-5 7.500Z", "#1f8f9a"); },
  start: (g) => { P(g, "M0 -34A17 17 0 0 1 8 -2L16 32H-16L-8 -2A17 17 0 0 1 0 -34Z", DEEP); P(g, "M0 -28A11 11 0 0 1 5 -6L11 26H-11L-5 -6A11 11 0 0 1 0 -28Z", "#fff0b8"); },
  part: (g) => { for (const turn of [0, Math.PI]) { g.save(); g.rotate(turn); g.strokeStyle = DEEP; g.lineWidth = 15; g.lineCap = "round"; g.beginPath(); g.arc(0, 0, 23, 0.5, 2.5); g.stroke(); P(g, "M-31 2L-7 7L-25 25Z", DEEP, DEEP, 7); g.strokeStyle = IVORY; g.lineWidth = 8; g.beginPath(); g.arc(0, 0, 23, 0.5, 2.5); g.stroke(); P(g, "M-31 2L-7 7L-25 25Z", IVORY, IVORY, 1); g.restore(); } },
};
SIGNS.hidden = (g) => { g.font = "900 64px system-ui, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = IVORY; g.fillText("?", 0, 4); };
export const ORDER = [...Object.keys(TILES), "hidden"];
export const tileSheet = () => sheet(1024, 1024, (g) => {
  ORDER.forEach((k, i) => {
    const x = (i % 4) * 256 + 128, y = Math.floor(i / 4) * 256 + 128, c = TILES[k]?.colour ?? "#5b5470";
    g.save(); g.translate(x, y); g.fillStyle = c; g.fillRect(-128, -128, 256, 256);
    g.scale(2.25, 2.25); SIGNS[k](g); g.restore();
  });
});
