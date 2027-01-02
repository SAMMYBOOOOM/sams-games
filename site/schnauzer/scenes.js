// Whole pictures: a place, a time of day, its colours and everything in it, all from one number. The same number
// always gives the same picture, here and on the server. If a change here or in things.js, outside.js or pen.js
// alters any picture, raise VERSION: last night's pictures are then made again instead of being shown wrongly.
import { Pen, lab, rng, shade } from "./pen.js";
import { THINGS, flower } from "./things.js";
import "./outside.js";
import "./more.js";

export const VERSION = 2, W = 2600, H = 1600;
const CLOTH = [
  ["#d6614f", "#e9b44c", "#5f9a92", "#7c6a9c", "#86a95f", "#d98ba0", "#4f7ba0", "#eb8c55"], ["#eaa7a1", "#f3d08b", "#a8cdb9", "#b9b0d8", "#c5d69a", "#f0bcc8", "#9dc0dc", "#f1b58e"], ["#c8553d", "#e3a857", "#588b8b", "#3f6d72", "#8fa663", "#b56576", "#6d597a", "#f0913f"],
  ["#b9476a", "#e2829b", "#7a5ca3", "#4f86a8", "#f2b5a7", "#8ab17d", "#e9c46a", "#46748f"], ["#7b9e57", "#c9a24f", "#a9654a", "#54796d", "#d9c58b", "#8c6b8f", "#cf7d5a", "#4c7391"], ["#ef8f76", "#f5c86b", "#6fb3a8", "#8796c9", "#b0c16c", "#e9a0b8", "#5d93b8", "#d9785f"],
];
const WOOD = [["#a86b43", "#c48a58", "#8f5d40"], ["#d2a06c", "#e0b884", "#b98552"], ["#8a5a3f", "#a5714e", "#74493a"], ["#c9a27e", "#efe3cd", "#a9805e"]];
const LEAF = [["#6f9c5a", "#8fb564", "#5d8a5e"], ["#7fae6a", "#a9c46c", "#5f9a72"], ["#8aa04f", "#b3a84f", "#6c8b50"]], AUTUMN = ["#d98a3f", "#c9603f", "#e0b04a", "#a98a45"];
const BASE = { pine: ["#4f7d5c", "#5c8a68", "#466f5b"], pot: ["#d8795a", "#e0b06a", "#7fa3b5", "#c9a08a"], metal: ["#c99a4b", "#a9b0ba", "#b98a5f"], metal2: ["#8fb0bf", "#d0796a", "#b9bfc6", "#8fb08f"], metal3: ["#4f5b66", "#5f5a68", "#4d6a62"], stone: ["#b3b0ac", "#c6b9a6", "#a3a9b0"], bloom: ["#f08fa0", "#f4d35e", "#fbf3df", "#b48ad0", "#ee7a5a", "#8fb0e0"], fruit: ["#e0533f", "#f2a03c", "#a9c653", "#d9476a"], lamp: ["#f6dfa4", "#f4b98a", "#f0d0c0"], fridge: ["#cfe0dc", "#f0d9c8", "#d9d3ea"], door: ["#7f5a48", "#4f7f7a", "#b4583f", "#5f6f98"], wall: ["#f0dcb8", "#dfe3d0", "#efc9b0", "#cfd9e4", "#ead3dc", "#d9c3a0"], roof: ["#b9584a", "#5f7488", "#8a6a8f", "#5f8a78"], window: ["#bfe0e6", "#fbe9a8"], fence: ["#f4ecd8", "#b98a5f", "#cfd9d0"], cloud: ["#ffffff"], coral: ["#f0806a", "#f4b04e", "#d77ab0", "#8f7fd0", "#6fb8c0"], weed: ["#4f9a7a", "#7aa84e", "#3f8a8a"], whale: ["#5f8fb5", "#7f86b8"], planet: ["#e0955f", "#8fb0d8", "#c98fc0", "#9cc0a0"] };
// What the light does to every colour that isn't lit itself
export const MOODS = { day: null, gold: { to: "#f2a45a", by: 0.17 }, rosy: { to: "#f0a0b4", by: 0.15 }, rain: { to: "#7c94a8", by: 0.24 }, dusk: { to: "#6a5aa0", by: 0.34 }, night: { to: "#1c2850", by: 0.5 } };
const SKY = { day: "#a9d8ea", gold: "#f8cf95", rosy: "#f6c9cf", rain: "#b3c2cc", dusk: "#b79ccf", night: "#3c4a80" };

// Nearer things are larger.
const depth = (y) => 0.7 + ((y - 600) / 1000) * 0.62;
// Puts things down where there is room, then draws them from the back to the front.
class Stage {
  constructor(p) { this.p = p; this.items = []; this.bags = new Map(); }
  next(names) { // each comes once before any comes again
    const key = names.join(); let bag = this.bags.get(key);
    if (!bag?.length) { bag = [...names]; for (let i = bag.length - 1; i > 0; i--) { const j = Math.floor(this.p.rnd() * (i + 1)); [bag[i], bag[j]] = [bag[j], bag[i]]; } this.bags.set(key, bag); }
    return bag.pop();
  }
  put(name, x, y, k = 1, how = {}) { const s = depth(y) * k, t = THINGS[name]; this.items.push({ name, x, y, s, how, box: [x - (t.w * s) / 2, y - t.h * s, x + (t.w * s) / 2, y] }); }
  fits(name, x, y, k, cover, room) {
    const s = depth(y) * k, t = THINGS[name], a = [x - (t.w * s) / 2, y - t.h * s, x + (t.w * s) / 2, y], size = (b) => (b[2] - b[0]) * (b[3] - b[1]);
    return this.items.every(({ box: b }) => {
      const wide = Math.min(a[2], b[2]) - Math.max(a[0], b[0]), high = Math.min(a[3], b[3]) - Math.max(a[1], b[1]);
      if (wide <= -room) return true;
      if (Math.abs(a[3] - b[3]) < 46 * s && wide > -room) return false; // standing in the same place
      return wide <= 0 || high <= 0 || wide * high <= cover * size(a[3] > b[3] ? b : a);
    });
  }
  // n of these, with their feet between y0 and y1
  spread(names, n, y0, y1, { k = 1, cover = 0.34, room = 8, tries = 46, x0 = 20, x1 = W - 20, flip = 0.4 } = {}) {
    const { p } = this;
    for (let i = 0; i < n; i++) {
      const name = this.next(names);
      for (let t = 0; t < tries; t++) { const x = p.num(x0, x1), y = Math.round(p.num(y0, y1)), z = k * p.num(0.92, 1.1), f = p.chance(flip); if (this.fits(name, x, y, z, cover, room)) { this.put(name, Math.round(x), y, z, { flip: f }); break; } }
    }
  }
  // Side by side along a wall
  along(names, y, { k = 1, gap = [10, 90], from = -40, to = W + 40, flip = 0 } = {}) { const { p } = this; for (let x = from + p.num(0, 120); x < to; ) { const name = this.next(names), z = k * p.num(0.95, 1.06), w = THINGS[name].w * depth(y) * z; if (x + w > to + 60) break; this.put(name, Math.round(x + w / 2), y, z, { flip: p.chance(flip) }); x += w + p.num(...gap); } }
  draw() { for (const i of this.items.sort((a, b) => a.y - b.y || a.x - b.x)) { this.p.thing++; this.p.put(i.name, i.x, i.y, i.s, i.how); } this.items = []; }
  // Along the wall or in the sky, from the top edge
  hang(names, y0, y1, { k = 1, gap = [50, 170] } = {}) { const { p } = this; for (let x = p.num(0, 120); x < W; ) { const name = this.next(names), t = THINGS[name], z = k * p.num(0.9, 1.1), w = t.w * z; if (x + w > W + 40) break; p.thing++; p.put(name, Math.round(x + w / 2), Math.round(p.num(y0, y1)), z); x += w + p.num(...gap); } }
}

// --- Walls, floors, skies and ground ---------------------------------------------------------------------------------------
function wall(p, y) {
  const c = p.c("wall"), d = shade(c, -0.05), k = p.int(0, 4); p.thing++; p.flat = true; p.rect(-10, -10, W + 20, y + 10, c, 0, 0);
  if (k === 0) for (let x = 20; x < W; x += 52) p.line(`M${x} 0V${y}`, d, 7);
  if (k === 1) for (let x = 40, i = 0; x < W; x += 74, i++) for (let q = 40 + (i % 2) * 44; q < y; q += 88) p.oval(x, q, 7, 7, d, 0);
  if (k === 2) { for (let q = 46, i = 0; q < y; q += 46, i++) { p.line(`M0 ${q}H${W}`, d, 3); for (let x = (i % 2) * 60; x < W; x += 120) p.line(`M${x} ${q - 46}V${q}`, d, 3); } }
  if (k === 3) for (let x = 60; x < W; x += 120) for (let q = 50; q < y; q += 110) p.line(`M${x} ${q}q14 -22 0 -40q-14 18 0 40M${x + 60} ${q + 55}q14 -22 0 -40q-14 18 0 40`, d, 3);
  if (k === 4) { const low = y - 190, e = p.c("wall"); p.rect(-10, low, W + 20, 200, e, 0, 3); for (let x = 20; x < W; x += 150) p.rect(x, low + 26, 124, 130, shade(e, 0.03), 4, 2.4, shade(e, -0.12)); p.rect(-10, low - 14, W + 20, 18, shade(e, 0.04)); }
  p.rect(-10, y - 30, W + 20, 34, "#f4ead2"); p.flat = false; p.thing++;
}
function floor(p, y, kinds = [0, 1, 2]) {
  const c = p.pick(["#d9a672", "#c98f5e", "#e3bd8c", "#b98660", "#d8b9a0", "#c9a98a"]), d = shade(c, -0.09), k = p.pick(kinds); p.thing++; p.flat = true; p.rect(-10, y, W + 20, H - y + 10, c, 0, 0);
  if (k === 0) for (let q = y, h = 46; q < H; q += h, h += 9) { p.line(`M0 ${q}H${W}`, d, 3); for (let x = p.num(0, 300); x < W; x += p.num(260, 560)) p.line(`M${Math.round(x)} ${q}V${q + h}`, d, 3); for (let i = 0; i < 3; i++) p.line(`M${p.int(0, W - 120)} ${q + h / 2}q30 -6 74 0`, d, 2); }
  if (k === 1) { const e = shade(p.c("wall"), 0.02); p.rect(-10, y, W + 20, H - y + 10, e, 0, 0); for (let q = y, h = 52, i = 0; q < H; q += h, h += 14, i++) for (let x = (i % 2) * 150 - 150; x < W; x += 300) p.rect(x, q, 150, h, c, 0, 0); }
  if (k === 2) { for (let q = y, h = 70, i = 0; q < H; q += h, h += 22, i++) { p.line(`M0 ${q}H${W}`, d, 3); for (let x = i % 2 ? 0 : 110; x < W; x += 220) p.line(`M${x} ${q}V${q + h}`, d, 3); } }
  p.flat = false; p.thing++;
}
function rug(p, x, y, s = 1) {
  const a = p.c("cloth"), b = p.c("cloth"), k = p.int(0, 2), w = 420 * s, h = 150 * s; p.thing++;
  if (k === 0) { p.oval(x, y, w, h, a); p.oval(x, y, w * 0.84, h * 0.82, b); p.oval(x, y, w * 0.68, h * 0.64, shade(a, 0.06)); }
  if (k === 1) { p.poly([x - w * 0.82, y - h, x + w * 0.82, y - h, x + w, y + h, x - w, y + h], a); p.poly([x - w * 0.7, y - h * 0.76, x + w * 0.7, y - h * 0.76, x + w * 0.85, y + h * 0.76, x - w * 0.85, y + h * 0.76], shade(b, 0.05)); for (let i = -6; i <= 6; i++) p.line(`M${x + (i * w * 0.82) / 6} ${y - h}v-16M${x + (i * w) / 6} ${y + h}v18`, shade(a, -0.1), 4); }
  if (k === 2) { p.path(`M${x - w} ${y}Q${x - w} ${y - h} ${x - w * 0.5} ${y - h * 0.86}Q${x} ${y - h * 1.2} ${x + w * 0.5} ${y - h * 0.86}Q${x + w} ${y - h} ${x + w} ${y}Q${x + w} ${y + h} ${x + w * 0.5} ${y + h * 0.9}Q${x} ${y + h * 1.14} ${x - w * 0.5} ${y + h * 0.9}Q${x - w} ${y + h} ${x - w} ${y}Z`, a); p.line(`M${x - w * 0.9} ${y}Q${x - w * 0.9} ${y - h * 0.86} ${x - w * 0.45} ${y - h * 0.74}Q${x} ${y - h} ${x + w * 0.45} ${y - h * 0.74}Q${x + w * 0.9} ${y - h * 0.86} ${x + w * 0.9} ${y}Q${x + w * 0.9} ${y + h * 0.86} ${x + w * 0.45} ${y + h * 0.76}Q${x} ${y + h} ${x - w * 0.45} ${y + h * 0.76}Q${x - w * 0.9} ${y + h * 0.86} ${x - w * 0.9} ${y}Z`, shade(a, 0.14), 6); }
}
function sky(p, y, { clouds = 5, sun = true } = {}) {
  const c = SKY[p.time], lit = p.lit; p.lit = true; p.rect(-10, -10, W + 20, y + 330, c, 0, 0); p.path(`M-10 ${y * 0.56}Q${W * 0.3} ${y * 0.42} ${W * 0.55} ${y * 0.58}Q${W * 0.8} ${y * 0.7} ${W + 10} ${y * 0.52}V${y + 10}H-10Z`, shade(c, 0.035), 0);
  if (p.time === "night") { p.oval(p.int(200, W - 200), 130, 74, 74, "#fbf0c4"); for (let i = 0; i < 40; i++) p.dot(p.int(0, W), p.int(10, y - 60), p.num(2, 4.4), "#f6eecb"); }
  else if (sun && p.time !== "rain") p.oval(p.int(200, W - 200), p.int(110, 170), 72, 72, { day: "#fbe07a", gold: "#f58f4f", rosy: "#fbe3c0", dusk: "#f6b7a0" }[p.time]);
  p.lit = lit;
  for (let i = 0; i < clouds; i++) { p.thing++; p.put("cloud", p.int(0, W), p.int(120, Math.max(160, y - 110)), p.num(0.7, 1.35)); }
}
function ridge(p, y, c, high, step, wobble = 0.6) { let d = `M-10 ${y}`; for (let x = -10; x < W + 10; x += step) { const h = high * p.num(1 - wobble, 1); d += `Q${Math.round(x + step * 0.3)} ${Math.round(y - h)} ${Math.round(x + step * 0.5)} ${Math.round(y - h)}Q${Math.round(x + step * 0.7)} ${Math.round(y - h)} ${x + step} ${Math.round(y - high * 0.3)}`; } p.thing++; p.path(d + `V${y + 12}H-10Z`, c); }
function peaks(p, y, c, high) { let d = `M-10 ${y}`; const top = []; for (let x = -10; x < W; ) { const w = p.int(300, 520), h = high * p.num(0.6, 1); d += `L${x + w / 2} ${Math.round(y - h)}L${x + w} ${Math.round(y - h * 0.25)}`; top.push([x + w / 2, Math.round(y - h), w, h]); x += w; } p.thing++; p.path(d + `L${W + 10} ${y}V${y + 10}H-10Z`, c); for (const [x, t, w, h] of top) { const a = h * 0.26, b = (w / 2) * 0.3; p.path(`M${x} ${t}L${x + b} ${t + a * 0.9}L${x + b * 0.4} ${t + a * 0.62}L${x} ${t + a}L${x - b * 0.5} ${t + a * 0.6}L${x - b * 0.95} ${t + a}Z`, "#f6f9fc", 2.4); } }
function ground(p, y, c, tuft = 26) { p.thing++; p.flat = true; p.rect(-10, y, W + 20, H - y + 10, c, 0, 0); const d = shade(c, -0.07), l = shade(c, 0.05); for (let i = 0; i < 5; i++) { const q = y + 120 + i * 190; p.path(`M-10 ${q}Q${p.int(300, 900)} ${q - p.int(20, 70)} ${W / 2} ${q}Q${p.int(1700, 2300)} ${q + p.int(20, 70)} ${W + 10} ${q}V${q + 90}Q${W / 2} ${q + p.int(60, 120)} -10 ${q + 90}Z`, i % 2 ? l : shade(c, 0.025), 0); } for (let i = 0; i < tuft; i++) { const x = p.int(0, W), q = p.int(y + 30, H - 10); p.line(`M${x} ${q}l-7 -17M${x + 6} ${q}l1 -21M${x + 12} ${q}l8 -16`, d, 3); } p.flat = false; p.thing++; }
function path(p, y, c) { const x = p.int(700, 1800); p.thing++; p.path(`M${x - 60} ${y}Q${x - 190} ${y + 260} ${x - 40} ${y + 480}Q${x + 100} ${y + 760} ${x - 260} ${H + 10}H${x + 330}Q${x + 480} ${y + 740} ${x + 200} ${y + 460}Q${x + 40} ${y + 240} ${x + 70} ${y}Z`, c, 3, shade(c, -0.14)); }
function water(p, y, c, h = H - y + 10) { p.thing++; p.rect(-10, y, W + 20, h, c, 0, 3); for (let i = 0; i < 26; i++) { const x = p.int(0, W - 130), q = p.int(y + 20, y + h - 16), l = p.int(40, 120); p.line(`M${x} ${q}q${l / 2} -14 ${l} 0`, shade(c, p.chance(0.5) ? 0.09 : -0.06), 4); } }
function falling(p, kind) { // rain, snow or petals in front of everything. They never hide anything.
  p.over = true; p.thing++;
  for (let i = 0; i < (kind === "rain" ? 90 : 70); i++) { const x = p.int(0, W), y = p.int(0, H); if (kind === "rain") p.line(`M${x} ${y}l-9 36`, "#dbeaf2", 2.4); else if (kind === "snow") p.oval(x, y, p.num(3, 7), p.num(3, 7), "#ffffff", 0); else p.at(x, y, 1, () => p.path("M0 0Q9 -12 18 0Q9 10 0 0Z", p.leafy, 0), { turn: p.int(0, 180) }); }
  p.over = false;
}
const corners = (p, names, k = 1.7) => { for (const x of [p.int(-30, 90), p.int(W - 90, W + 30)]) if (p.chance(0.75)) { p.thing++; p.put(p.pick(names), x, H + 50, k * p.num(0.9, 1.1), { flip: x > W / 2 }); } };
const KIDS = ["kid", "sitkid"], some = (p, low, high) => p.int(low, high); // a picture has only a few people

// --- The places ------------------------------------------------------------------------------------------------------------
export const PLACES = {
  study: { moods: ["day", "gold", "rain", "dusk", "rosy"], paint(p, s) {
    wall(p, 600); s.hang(["bigwindow", "frame", "shelf", "window", "poster", "garland", "wallclock", "mirror", "bigwindow", "roundwindow"], 40, 90, { gap: [40, 120] }); floor(p, 600); for (const x of [p.int(420, 800), p.int(1500, 2150)]) rug(p, x, p.int(1060, 1260), p.num(0.9, 1.25));
    s.along(["bookshelf", "fireplace", "piano", "grandclock", "cabinet", "door", "bookshelf", "fishtank", "tv", "plant", "screen", "lamp"], 640, { gap: [14, 70] });
    s.spread(["armchair", "sofa", "roundtable", "table", "armchair", "sewing", "rocking"], 6, 900, 1180); s.spread(KIDS, some(p, 0, 2), 940, 1400); s.spread(["rabbit", "teddy", "dogbed"], 3, 940, 1400); s.spread(["lamp", "plant", "box", "standmirror", "case", "yarn", "dogbed", "blocks", "stool", "umbrellas", "guitar", "basket", "teddy", "toytrain", "drum"], 15, 820, 1560, { cover: 0.26 }); s.spread(["stack", "ball", "bone", "mug", "cushion", "clock", "gift"], 12, 860, 1580, { k: 0.95, cover: 0.2 });
  } },
  kitchen: { moods: ["day", "gold", "rosy", "rain"], paint(p, s) {
    wall(p, 600); s.hang(["window", "pans", "shelf", "wallclock", "shelf", "garland", "window", "pans", "frame"], 40, 90, { gap: [30, 100] }); floor(p, 600, [1, 2, 0]); if (p.chance(0.6)) rug(p, p.int(600, 2000), p.int(1100, 1300), 1);
    s.along(["counter", "stove", "fridge", "counter", "cabinet", "stove", "counter", "door"], 640, { gap: [0, 50] }); s.spread(["table", "roundtable", "table", "counter"], 5, 920, 1240); s.spread(KIDS, some(p, 1, 2), 940, 1420); s.spread(["chicken", "hedgehog"], 2, 940, 1420);
    s.spread(["flour", "crate", "basket", "barrel", "stool", "box", "plant", "umbrellas", "dogbed", "linen", "ladder"], 14, 840, 1560, { cover: 0.26 }); s.spread(["cake", "bread", "pot", "kettle", "teapot", "jar", "melon", "pumpkin", "fruit", "bucket", "bone"], 16, 880, 1580, { cover: 0.2 });
  } },
  garden: { open: true, moods: ["day", "gold", "rosy", "rain", "dusk"], paint(p, s) {
    sky(p, 460); ridge(p, 470, p.c("leaf"), 170, 260); ground(p, 460, p.pick(["#a9c978", "#b8cf82", "#9dc07f"])); path(p, 470, p.pick(["#e7d3a6", "#d9c4a4", "#e6c7ab"])); s.along(["house", "fence", "tree", "fence", "house", "tree", "fence", "bush"], 640, { gap: [-10, 30] });
    const pond = p.chance(0.75); if (pond) { p.thing++; const x = p.int(700, 1900); p.path(`M${x - 760} 1440Q${x - 700} 1270 ${x - 240} 1290Q${x + 80} 1200 ${x + 460} 1290Q${x + 820} 1290 ${x + 800} 1450Q${x + 780} 1590 ${x + 300} 1572Q${x - 60} 1630 ${x - 380} 1566Q${x - 800} 1590 ${x - 760} 1440Z`, "#8cc7dc", 9, "#c9bfae"); for (let i = 0; i < 12; i++) { const a = x + p.int(-600, 560), b = p.int(1330, 1540); p.line(`M${a} ${b}q40 -14 90 0`, "#c4e6ef", 4); } s.spread(["pad", "lotus", "duck", "pad", "lotus", "pad", "duck", "frog"], 10, 1350, 1560, { x0: x - 600, x1: x + 640, cover: 0.2 }); }
    s.spread(["tree", "well", "kennel", "table", "hammock", "bench", "cart", "picnic"], 5, 820, 1120); s.spread(KIDS, some(p, 0, 2), 860, 1300); s.spread(["bunny", "hedgehog", "bird", "fox", "frog"], 5, 860, 1300); s.spread(["bush", "flowers", "tulips", "wateringcan", "basket", "rock", "bucket", "bigleaf", "mushroom", "grass", "bird", "pumpkin", "leaves", "grass", "plant"], 22, 800, pond ? 1290 : 1570, { cover: 0.24 }); s.draw(); corners(p, ["bigleaf", "bigleaf", "reeds", "bush"]); if (p.time === "rosy") falling(p, "petals");
  } },
  market: { open: true, moods: ["dusk", "night", "gold", "day", "night", "rain"], paint(p, s) {
    sky(p, 420, { clouds: 3 }); p.ground(() => { p.rect(-10, 560, W + 20, H, p.pick(["#c9b6a0", "#bcb4ac", "#d1bfa5"]), 0, 0); const c = "#a89684"; for (let q = 620, i = 0; q < H; q += 60 + i * 12, i++) { p.line(`M0 ${q}H${W}`, c, 2.6); for (let x = (i % 2) * 90; x < W; x += 180) p.line(`M${x} ${q}v${60 + i * 12}`, c, 2.6); } });
    s.along(["shop", "house", "shop", "shop", "house"], 660, { gap: [-20, 20], k: 1.12 }); s.draw(); s.hang(["lights", "garland", "lights"], 300, 400, { gap: [-10, 60] });
    s.along(["stall", "stall", "cart", "stall", "vending"], 1010, { gap: [90, 240], k: 0.96 }); s.spread(KIDS, some(p, 2, 3), 1040, 1480); s.spread(["bird", "bunny", "duck"], 3, 1040, 1480); s.spread(["lantern", "postbox", "bench", "bicycle", "sign", "phonebox", "vending"], 7, 1060, 1360, { cover: 0.3 }); s.spread(["crate", "barrel", "basket", "plant", "box", "flowers", "gift", "umbrellas", "cone", "melon", "trunk", "pumpkin", "bird", "rack", "bucket", "fruit"], 20, 1060, 1580, { cover: 0.24 });
  } },
  beach: { moods: ["day", "gold", "rosy", "dusk"], paint(p, s) {
    sky(p, 380, { clouds: 6 }); s.hang(["balloon", "kite", "gull", "kite", "gull"], 300, 340, { k: 0.66, gap: [260, 560] }); water(p, 380, p.pick(["#6fbcd2", "#79c6cc", "#6aaed0"]), 300); s.put("boat", p.int(300, 1000), 560, 0.8); s.put("boat", p.int(1300, 2300), 590, 0.7, { flip: true }); if (p.chance(0.7)) s.put("lighthouse", p.pick([180, W - 190]), 640, 0.95); s.draw();
    ground(p, 690, p.pick(["#f0d9a4", "#eed0a0", "#f3dfb4"]), 0); p.thing++; p.path(`M-10 700Q300 640 640 690Q1000 740 1400 680Q1900 630 ${W + 10} 700V660H-10Z`, "#fdfaf0", 3, "#cfe3e4");
    s.spread(["parasol", "parasol", "stall", "palm", "hammock", "parasol", "cart"], 6, 860, 1240, { cover: 0.4 }); s.spread(["deckchair", "deckchair", "sandcastle", "picnic", "surfboard", "sandcastle"], 8, 880, 1480); s.spread(KIDS, some(p, 1, 2), 860, 1480); s.spread(["crab", "gull", "duck"], 4, 860, 1480); s.spread(["bucket", "ball", "starfish", "shell", "grass", "crab", "melon", "basket", "cup", "rock", "shell", "starfish", "gull", "duck", "case"], 26, 800, 1580, { cover: 0.2 }); s.draw(); corners(p, ["bigleaf", "palm"], 1.5);
  } },
  snow: { moods: ["day", "dusk", "night", "rosy"], colours: { snowy: true, leaf: ["#5f8f7a", "#6f9c84"], stone: ["#aab4c0", "#b9bfca"] }, paint(p, s) {
    sky(p, 420); peaks(p, 480, p.pick(["#9fb2cc", "#a9a9cc", "#8fb0c0"]), 330); ground(p, 470, "#e9f0f6", 0); s.along(["house", "pine", "pine", "house", "pine"], 660, { gap: [-20, 50] });
    p.thing++; const x = p.int(700, 1900); p.oval(x, 1260, 560, 150, "#b9dcea", 8, "#fbfdff"); p.line(`M${x - 300} 1220q160 40 330 -10M${x - 60} 1310q190 -40 300 0M${x - 380} 1290q60 20 120 0`, "#dff0f6", 5); s.spread(["penguin", "kid", "penguin"], 4, 1180, 1340, { x0: x - 440, x1: x + 440 });
    s.spread(["snowman", "sled", "kennel", "drift", "snowman", "campfire", "bench", "drift", "stall"], 8, 820, 1500); s.spread(KIDS, some(p, 0, 1), 820, 1540); s.spread(["fox", "penguin", "bunny"], 5, 820, 1540); s.spread(["pine", "gift", "log", "rock", "lantern", "barrel", "gift", "sign", "crate", "fence", "drift", "rock"], 20, 780, 1580, { cover: 0.26 }); s.draw(); if (p.chance(0.7)) falling(p, "snow");
  } },
  station: { moods: ["day", "gold", "rain", "dusk", "night"], paint(p, s) {
    wall(p, 560); s.hang(["window", "poster", "wallclock", "window", "poster", "window", "frame"], 50, 90, { gap: [70, 170] }); p.ground(() => { p.rect(-10, 560, W + 20, 260, "#8d8580", 0, 3); for (let x = 0; x < W; x += 74) p.rect(x, 760, 44, 30, "#a5733c", 2, 2); p.rect(-10, 768, W + 20, 9, "#c3c8d0", 0, 2.4); });
    const x = p.int(560, 2000); p.thing++; p.put("train", x, 776, 1.16, { flip: p.chance(0.5) }); p.thing++; p.put("train", x < 1300 ? x + 1090 : x - 1090, 776, 1.16); floor(p, 820, [2, 1]); p.rect(-10, 812, W + 20, 40, "#f0c64a", 0, 3);
    s.spread(["bench", "bench", "vending", "clockpost", "stall", "cart", "phonebox"], 8, 1000, 1280); s.spread(KIDS, some(p, 2, 3), 940, 1520); s.spread(["bird", "bunny"], 2, 940, 1520); s.spread(["luggage", "case", "case", "box", "sign", "umbrellas", "plant", "postbox", "bicycle", "guitar", "crate", "trunk", "lantern", "rack"], 18, 920, 1570, { cover: 0.26 }); s.spread(["teddy", "stack", "mug", "bird", "gift", "ball", "cup", "cone", "bread"], 12, 920, 1580, { cover: 0.2 });
  } },
  camp: { moods: ["day", "gold", "dusk", "night"], autumn: 0.5, paint(p, s) {
    sky(p, 420); peaks(p, 470, p.pick(["#8fa8a0", "#a3a0b8", "#8fa2b5"]), 260); ridge(p, 500, p.c("pine"), 150, 190); ground(p, 490, p.pick(["#9db86f", "#b3b36a", "#a5ae72"])); path(p, 500, "#d3b98c"); s.along(["pine", "tree", "pine", "pine", "tree"], 640, { gap: [-40, 90] });
    s.spread(["tent", "tent", "car", "campfire", "tent", "hammock", "kennel"], 6, 860, 1180); s.spread(KIDS, some(p, 1, 2), 860, 1480); s.spread(["fox", "hedgehog", "bunny", "bird"], 5, 860, 1480); s.spread(["log", "mushroom", "rock", "bush", "sign", "barrel", "mushroom", "log", "grass", "bicycle", "leaves", "flowers", "grass", "pine"], 21, 820, 1580, { cover: 0.26 }); s.spread(["basket", "kettle", "guitar", "stack", "pot", "melon", "bird", "bucket", "mushroom", "pan", "case", "yarn"], 14, 860, 1580, { cover: 0.2 }); s.draw(); corners(p, ["bush", "bigleaf", "mushroom"]);
  } },
  farm: { open: true, moods: ["day", "gold", "rosy", "rain"], autumn: 0.35, paint(p, s) {
    sky(p, 440); ridge(p, 480, p.pick(["#a9c07a", "#c9b96c", "#96b585"]), 150, 420); ground(p, 470, p.pick(["#b5c777", "#c9c07c", "#a5c080"])); for (let i = 0; i < 7; i++) p.line(`M${i * 400 - 80} 480Q${i * 400 - 20} 560 ${i * 400 - 200} 690`, shade("#b5c777", -0.1), 5); path(p, 480, "#dcc392"); s.along(["barn", "fence", "windmill", "tree", "house", "fence", "hay", "barn"], 650, { gap: [10, 60] });
    s.spread(["tractor", "well", "kennel", "cart", "scarecrow", "washline", "stall", "tractor"], 6, 860, 1220); s.spread(["cow", "sheep", "chicken", "duck", "cow", "sheep", "chicken", "bunny", "fox"], 12, 820, 1520); s.spread(KIDS, some(p, 1, 2), 900, 1480); s.spread(["hay", "fence", "pumpkin", "crate", "barrel", "flowers", "bucket", "wateringcan", "pumpkin", "basket", "tulips", "grass", "rock", "hay", "grass", "flour"], 23, 800, 1580, { cover: 0.24 });
  } },
  toys: { moods: ["day", "rosy", "gold", "dusk"], paint(p, s) {
    wall(p, 580); s.hang(["garland", "shelf", "poster", "window", "bigwindow", "garland", "shelf", "frame", "roundwindow"], 40, 90, { gap: [30, 90] }); floor(p, 580); for (const x of [p.int(400, 900), p.int(1400, 2200)]) rug(p, x, p.int(1060, 1300), p.num(1, 1.3));
    s.along(["dollhouse", "bookshelf", "cabinet", "dollhouse", "door", "fishtank", "bookshelf"], 630, { gap: [20, 80] }); s.spread(["rocking", "dollhouse", "tent", "trunk", "table", "rocking", "screen", "drum", "piano"], 8, 880, 1200); s.spread(KIDS, some(p, 1, 2), 920, 1460); s.spread(["penguin", "rabbit", "teddy"], 3, 920, 1460); s.spread(["teddy", "rabbit", "toytrain", "blocks", "drum", "teddy", "toytrain", "gift", "rocket", "box", "yarn", "guitar", "sled"], 20, 820, 1560, { cover: 0.26 }); s.spread(["ball", "blocks", "duck", "stack", "globe", "cushion", "fish", "gift", "bone", "clock"], 15, 860, 1580, { cover: 0.2 });
  } },
  reef: { moods: ["day", "dusk", "night", "rosy"], ink: "#26405a", paint(p, s) {
    const c = p.pick(["#7cc4d8", "#6fb5d6", "#84c9c6"]); p.rect(-10, -10, W + 20, H + 20, c, 0, 0); for (let i = 0; i < 6; i++) { const x = p.int(-100, W); p.poly([x, -10, x + 130, -10, x - 160, 900, x - 420, 900], shade(c, 0.035), 0); } ridge(p, 700, shade(c, -0.07), 260, 330); ridge(p, 760, shade(c, -0.12), 170, 240); s.hang(["fish", "jellyfish", "fish", "whale", "fish", "submarine", "fish", "jellyfish"], 330, 520, { k: 0.95, gap: [30, 130] });
    ground(p, 740, p.pick(["#ecd7a6", "#e3cfae", "#dfd3b8"]), 0); s.spread(["wreck", "submarine", "octopus", "whale"], 3, 860, 1180); s.spread(["coral", "fancoral", "seaweed", "coral", "seaweed", "fancoral", "rock"], 20, 800, 1540, { cover: 0.3 }); s.spread(["chest", "octopus", "clam", "jellyfish", "crab", "fish", "clam", "starfish", "shell"], 14, 840, 1560, { cover: 0.26 }); s.spread(["fish", "starfish", "shell", "crab", "fish", "barrel", "teapot", "ball"], 18, 820, 1580, { cover: 0.2 }); s.draw(); for (let i = 0; i < 34; i++) { p.over = true; p.oval(p.int(0, W), p.int(0, 1400), p.num(5, 16), p.num(5, 16), null, 3, "#eaf7fb"); p.over = false; } corners(p, ["seaweed", "fancoral", "coral"], 1.9);
  } },
  moon: { moods: ["day", "rosy", "dusk"], ink: "#2c2a48", paint(p, s) {
    const c = p.pick(["#3b3f78", "#4a3f7c", "#2f5078"]), lit = p.lit; p.lit = true; p.rect(-10, -10, W + 20, 760, c, 0, 0); p.path(`M-10 360Q700 180 1300 330Q2000 500 ${W + 10} 260V420Q2000 640 1300 470Q700 330 -10 520Z`, shade(c, 0.06), 0); for (let i = 0; i < 70; i++) p.dot(p.int(0, W), p.int(0, 640), p.num(2, 5), p.pick(["#f6eecb", "#ffffff", "#f6c9cf"])); p.lit = lit; s.hang(["planet", "satellite", "ufo", "planet", "rocket", "planet", "balloon"], 250, 430, { k: 0.95, gap: [70, 220] });
    const g = p.pick(["#cfc6d8", "#d8cbb8", "#b9c6d3"]); ridge(p, 640, shade(g, -0.09), 150, 380); ground(p, 620, g, 0); for (let i = 0; i < 14; i++) { const x = p.int(60, W - 60), y = p.int(700, 1560), r = depth(y) * p.int(50, 120); p.thing++; p.oval(x, y, r, r * 0.3, shade(g, -0.07), 2.6, shade(g, -0.2)); p.oval(x, y + r * 0.05, r * 0.78, r * 0.2, shade(g, -0.12), 0); }
    s.spread(["rocket", "dome", "rover", "dome", "ufo", "rocket"], 7, 800, 1240); s.spread(["astro", "cow", "penguin", "duck", "chicken", "astro"], 6, 820, 1500); s.spread(["moonrock", "alienplant", "flag", "moonrock", "alienplant", "satellite"], 14, 760, 1560, { cover: 0.28 }); s.spread(["box", "case", "ball", "teddy", "mug", "barrel", "gift", "radio", "crate", "mushroom", "starfish", "deckchair"], 15, 800, 1580, { cover: 0.2 });
  } },
  bedroom: { moods: ["day", "gold", "rosy", "dusk", "rain"], paint(p, s) {
    wall(p, 590); s.hang(["bigwindow", "frame", "shelf", "bigwindow", "garland", "poster", "mirror", "window"], 34, 60, { gap: [40, 130] }); floor(p, 590, [0, 1]); for (const x of [p.int(450, 900), p.int(1500, 2150)]) rug(p, x, p.int(1060, 1300), p.num(1, 1.35));
    s.along(["wardrobe", "bookshelf", "cabinet", "door", "wardrobe", "screen", "grandclock", "plant"], 640, { gap: [30, 110] }); s.spread(["bed", "bed", "armchair", "bed", "screen"], 5, 900, 1400, { cover: 0.3 }); s.spread(KIDS, some(p, 0, 1), 940, 1460);
    s.spread(["lamp", "standmirror", "linen", "rack", "trunk", "stool", "plant", "dogbed", "teddy", "rabbit", "box", "case", "guitar", "toytrain"], 15, 840, 1560, { cover: 0.26 }); s.spread(["slippers", "socks", "cushion", "stack", "clock", "slippers", "mug", "ball", "bone", "yarn", "radio"], 16, 860, 1580, { cover: 0.2 });
  } },
  theatre: { moods: ["day", "gold", "rosy", "dusk"], paint(p, s) {
    p.colours = { ...p.colours, drape: p.pick(["#b8413c", "#8a3f5f", "#2f6f6a", "#4a5596"]), seat: p.pick(["#a8434b", "#7c4a78", "#3f6f78"]) };
    const sky2 = p.pick(["#a9d3e2", "#f3c9a0", "#c3b7dc", "#b9dcc8"]); p.ground(() => p.rect(-10, -10, W + 20, 900, sky2, 0, 0)); ridge(p, 880, shade(sky2, -0.06), 330, 420); ridge(p, 890, p.c("leaf"), 190, 300); s.hang(["cloudflat", "moonflat", "spotlight", "cloudflat", "spotlight", "cloudflat"], 120, 190, { k: 1.1, gap: [90, 260] });
    floor(p, 880, [0]); s.along(["treeflat", "castleflat", "treeflat", "waveflat", "castleflat"], 930, { gap: [-20, 90], k: 1.05 }); s.spread(["throne", "harp", "trunk", "rack", "piano", "ladder", "hay", "rocking"], 7, 1010, 1260, { x0: 260, x1: W - 260, cover: 0.3 }); s.spread(KIDS, 2, 1040, 1270, { x0: 300, x1: W - 300 }); s.spread(["bunny", "duck", "penguin", "chicken"], 3, 1020, 1270, { x0: 300, x1: W - 300 }); s.spread(["masks", "drum", "lantern", "crate", "masks", "vase", "stool", "gift", "globe", "ball", "flowers"], 11, 1000, 1280, { x0: 240, x1: W - 240, cover: 0.24 }); s.draw();
    for (const k of [0, 1]) { p.thing++; p.put("drape", k ? W - 190 : 190, 1312, 1.31, { flip: !!k }); } for (let x = 220; x < W + 300; x += 560) { p.thing++; p.put("swags", x, -12, 0.94); }
    p.thing++; p.rect(-10, 1300, W + 20, 66, p.c("wood")); for (let x = 90; x < W; x += 260) { p.glow(() => p.path(`M${x - 34} 1322Q${x} 1290 ${x + 34} 1322Z`, "#fbe9a8")); } p.ground(() => p.rect(-10, 1366, W + 20, H, shade(p.colours.seat, -0.13), 0, 3)); s.along(["seat"], 1530, { gap: [0, 14], k: 0.66 }); s.spread(["fruit", "cake", "teddy", "cup", "gift", "stack"], 3, 1535, 1560, { cover: 0.9, room: -60, k: 0.7 }); s.draw(); s.along(["seat"], 1690, { gap: [0, 18], k: 0.74, from: -150 });
  } },
  laundry: { open: true, moods: ["day", "gold", "rosy", "day"], paint(p, s) {
    sky(p, 430); ridge(p, 460, p.c("leaf"), 130, 300); ground(p, 450, p.pick(["#a9c978", "#b8cf82", "#9fc48f"])); s.along(["house", "fence", "tree", "house", "fence", "shop", "fence"], 640, { gap: [0, 50] });
    for (const [x, y] of [[p.int(480, 640), 900], [p.int(1560, 1760), 860], [p.int(1020, 1240), 1190], [p.int(2060, 2200), 1230], [p.int(200, 340), 1300]]) s.put("washline", x, y, 1); s.spread(KIDS, some(p, 1, 2), 980, 1500, { cover: 0.5 }); s.spread(["washer", "ironing", "kennel", "washer", "bench", "well"], 6, 960, 1420, { cover: 0.4 }); s.spread(["bunny", "duck", "chicken", "bird", "hedgehog"], 4, 860, 1520, { cover: 0.4 });
    s.spread(["linen", "bucket", "basket", "flowers", "grass", "linen", "tulips", "bush", "stool", "crate", "wateringcan"], 17, 820, 1570, { cover: 0.34 }); s.spread(["soap", "socks", "bird", "socks", "mushroom", "ball", "soap", "slippers", "bone"], 15, 860, 1580, { cover: 0.26 }); s.draw(); p.over = true; for (let i = 0; i < 26; i++) p.oval(p.int(0, W), p.int(300, 1500), p.num(7, 22), p.num(7, 22), null, 3, "#f4fbfd"); p.over = false;
  } },
  jungle: { open: true, moods: ["day", "gold", "rain", "dusk", "day"], colours: { leaf: ["#5f9a5a", "#7fb05c", "#4f8a6a", "#9ab85a"] }, paint(p, s) {
    sky(p, 360, { clouds: 3 }); ridge(p, 520, "#a9cdae", 330, 480); ridge(p, 560, "#8cbd92", 250, 360); p.thing++; const x = p.int(600, 2000), c = "#a9dbe8"; p.path(`M${x - 120} 230Q${x} 200 ${x + 120} 230L${x + 150} 690H${x - 150}Z`, c); for (const k of [-70, -24, 30, 76]) p.line(`M${x + k} 250L${x + k * 1.25} 670`, "#dff3f8", 6); ridge(p, 600, "#74ab78", 150, 260); ground(p, 590, p.pick(["#9cbd6a", "#8fb56e", "#b3b86c"]));
    p.thing++; p.path(`M${x - 170} 690Q${x - 60} 640 ${x + 170} 690Q${x + 380} 860 ${x + 60} 1000Q${x - 300} 1150 ${x - 120} ${H + 10}H${x + 420}Q${x + 260} 1180 ${x + 460} 1040Q${x + 760} 850 ${x + 170} 690Z`, c, 6, "#8fa86a"); if (p.chance(0.8)) s.put("temple", x > 1300 ? p.int(420, 700) : p.int(1900, 2200), 800, 1);
    s.along(["banana", "tree", "banana", "bush", "palm"], 740, { gap: [60, 300], k: 0.95 }); s.spread(["elephant", "totem", "hammock", "banana", "elephant", "tent", "tree"], 7, 900, 1300, { cover: 0.3 }); s.spread(["monkey", "parrot", "frog", "monkey", "parrot", "duck"], 7, 840, 1520, { cover: 0.3 }); s.spread(KIDS, some(p, 0, 1), 940, 1460);
    s.spread(["monstera", "fern", "jungleflower", "bigleaf", "fern", "rock", "grass", "log", "monstera", "flowers"], 21, 820, 1580, { cover: 0.3 }); s.spread(["mushroom", "melon", "shell", "case", "fruit", "drum", "basket", "mushroom", "crate", "lotus"], 12, 860, 1580, { cover: 0.2 }); s.draw(); s.hang(["vine", "hangleaf", "vine", "hangleaf", "vine"], -20, 0, { k: 0.95, gap: [60, 420] }); corners(p, ["monstera", "fern", "bigleaf"], 1.8);
  } },
};
export const PLACE_KINDS = Object.keys(PLACES);

// The colouring book: everything white with black lines
export const WHITE = "#fffefa", BLACK = "#2c2b31";
function colouringBook(shapes, ink) {
  const out = [{ d: `M-10 -10H${W + 10}V${H + 10}H-10Z`, m: [1, 0, 0, 1, 0, 0], fill: WHITE, line: null, w: 0, parts: [[-10, -10, W + 10, -10, W + 10, H + 10, -10, H + 10]], box: [-10, -10, W + 10, H + 10], over: false, thing: 0 }];
  for (const [i, s] of shapes.entries()) {
    if (s.over) continue; // no rain or snow
    const wide = s.box[2] - s.box[0], high = s.box[3] - s.box[1];
    if (s.fill && s.line) out.push({ ...s, fill: WHITE, line: BLACK, w: s.w * 0.85 });
    else if (s.fill) { if (wide > 1500) out.push({ ...s, fill: WHITE }); else if (lab(s.fill)[0] < 0.42 && wide < 40) out.push({ ...s, fill: BLACK }); else if (wide > 60) out.push({ ...s, fill: WHITE, line: "#c4c3c8", w: 1.8 }); }
    else if (s.w < 4.5) out.push({ ...s, line: "#5c5b63", w: s.w * 0.75 });
    else if (s.line === ink) out.push({ ...s, line: BLACK });
    else if (shapes[i - 1].d === s.d && shapes[i - 1].w > s.w) out.push({ ...s, line: WHITE }); // the inside of something drawn as a thick line
    else if (wide < 1000 && high < 420) out.push({ ...s, line: BLACK, w: 2.4 });
  }
  return out;
}

export function paint({ place, seed, style = "colour" }) {
  const q = PLACES[place], r = rng(seed ^ 0x51ed), any = (l) => l[Math.floor(r() * l.length)], time = any(q.moods), autumn = r() < (q.autumn ?? 0);
  const colours = { ...BASE, cloth: any(CLOTH), wood: any(WOOD), leaf: autumn ? AUTUMN : any(LEAF), ...q.colours }, p = new Pen(seed, { colours, ink: q.ink ?? any(["#4a2f2a", "#3f3336", "#4f3a2c"]), mood: MOODS[time], things: THINGS });
  p.time = time; p.leafy = "#f6b6c4";
  const stage = new Stage(p);
  q.paint(p, stage);
  stage.draw();
  if (q.open && time === "rain") falling(p, "rain");
  if (style === "book") return { place, seed, style, time: "day", shapes: colouringBook(p.shapes, p.dye(p.ink)), ink: BLACK };
  return { place, seed, style, time, shapes: p.shapes, ink: p.dye(p.ink) };
}
