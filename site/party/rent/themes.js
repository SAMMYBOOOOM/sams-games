// How the board can look: five places, each by day, in the evening and at night. A place says its colours, what stands in
// the middle, and what stands round it. The streets and the eight big things of the house are the same everywhere.
import { glow, paint } from "../kit.js";
import { CREAM, tree } from "../places.js";

const TAU = Math.PI * 2;
export const roof = (k, [x, y, z], w, h, d, look, over = 0.06) => k.slab(0, [x, y, z], [[-w / 2 - over, 0], [w / 2 + over, 0], [0, h]], d + over * 2, look, { bevel: 0.03 });
const rgb = (c) => { const n = parseInt(c.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
export const blend = (a, b, t) => { const p = rgb(a), q = rgb(b); return `#${p.map((v, i) => Math.round(v + (q[i] - v) * t).toString(16).padStart(2, "0")).join("")}`; };

// key, fill: the lamp and the even light. sky: what the sky is mixed with. cell: what the spaces are mixed with. lit: how much windows shine
export const LIGHTS = {
  day: { key: ["#fff2dc", 1.75], fill: ["#ffffff", "#e8c4aa", 1.72], sky: ["#7fa3c4", 0.12], cell: ["#ffffff", 0], ink: "#4a3a5a", lit: 0 },
  evening: { key: ["#ffcb9c", 1.45], fill: ["#dccfff", "#b98a98", 1.15], sky: ["#5d4f8c", 0.68], cell: ["#ffffff", 0], ink: "#33264a", lit: 0.75 },
  night: { key: ["#c4ceff", 1.25], fill: ["#bdbcf4", "#6a5a96", 1.15], sky: ["#17152e", 0.9], cell: ["#262347", 0.8], ink: "#f4efff", lit: 1.1 },
};
const window2 = (k, x, y, z, lit, s = 0.56) => { k.box(0, [x, y, z], [s, s, 0.09], paint("#fffaf0"), { bevel: 0.03 }); k.box(0, [x, y, z + 0.04], [s * 0.75, s * 0.75, 0.07], lit ? glow("#ffd873", lit * 0.8) : paint("#8fdcff", { r: 0.1 }), { bevel: 0.01 }); };

function dollhouse(k, lit) {
  const wall = paint("#ffb3c4", { c2: "#f59ab0" }), white = paint("#fffaf0"), top = paint("#5a7be8", { c2: "#4a68d0" });
  k.box(0, [0, 0.08, 0.15], [4.3, 0.16, 2.9], paint("#fff1da"), { bevel: 0.05 }); k.box(0, [-0.35, 1.25, 0], [3, 2.2, 2], wall, { bevel: 0.05 }); roof(k, [-0.35, 2.33, 0], 3, 1.25, 2, top, 0.2);
  k.box(0, [1.55, 0.95, 0.1], [1.1, 1.6, 1.7], paint("#ffe08a", { c2: "#ffcf5e" }), { bevel: 0.05 }); roof(k, [1.55, 1.73, 0.1], 1.1, 0.7, 1.7, top, 0.14);
  k.box(0, [-1.2, 3.1, -0.3], [0.4, 1.1, 0.4], paint("#e0685a"), { bevel: 0.04 }); k.box(0, [-1.2, 3.68, -0.3], [0.52, 0.14, 0.52], white, { bevel: 0.03 });
  k.slab(0, [-0.35, 0.16, 1.03], "M-0.33 0L0.33 0L0.33 0.75Q0.33 1.1 0 1.1Q-0.33 1.1 -0.33 0.75Z", 0.12, paint("#5cbf8a"), { bevel: 0.03 }); k.ball(0, [-0.14, 0.6, 1.11], 0.05, paint("#ffcf4a", { r: 0.2 }), { seg: [8, 6] });
  for (const [a, b] of [[-1.3, 0.85], [0.6, 0.85], [-1.3, 1.8], [-0.35, 1.8], [0.6, 1.8]]) window2(k, a, b, 1.01, lit); window2(k, 1.55, 1.05, 0.96, lit);
}
function castle(k, lit) { // of sand
  const sand = paint("#f0c070", { c2: "#dba552" }), pale = paint("#f7d08a"); k.ball(0, [0, 0, 0], [2.5, 0.35, 1.8], sand, { seg: [30, 8] }); k.box(0, [0, 0.85, 0], [2.5, 1.5, 1.5], sand, { bevel: 0.1 });
  const tower = (x, z, h, r, c) => { k.lathe(0, [x, 0, z], [[r * 0.8, h], [r * 1.14, h], [r * 1.14, h - 0.3], [r, h - 0.36], [r * 1.12, 0]], pale, { seg: 20, crease: 0.9 }); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; k.box(0, [x + Math.sin(a) * r, h + 0.1, z + Math.cos(a) * r], [0.2, 0.24, 0.16], pale, { rot: [0, a, 0], bevel: 0.03 }); } k.rod(0, [x, h - 0.1, z], [x, h + 0.95, z], 0.035, paint("#fffaf0"), { seg: 6 }); k.slab(0, [x, h + 0.55, z], [[0, 0], [0.55, 0.19], [0, 0.38]], 0.05, paint(c), { bevel: 0.01 }); };
  tower(-1.35, 0.6, 1.9, 0.5, "#ee4b52"); tower(1.35, 0.6, 1.9, 0.5, "#4a68e0"); tower(0, -0.35, 2.7, 0.62, "#ffd23c");
  k.slab(0, [0, 0.15, 0.76], "M-0.36 0L0.36 0L0.36 0.6Q0.36 1 0 1Q-0.36 1 -0.36 0.6Z", 0.1, paint("#9a6436"), { bevel: 0.02 }); for (const x of [-0.75, 0.75]) k.ball(0, [x, 1.1, 0.77], [0.2, 0.2, 0.06], lit ? glow("#ffd873", lit * 0.8) : paint("#fff3e0"), { seg: [12, 8] }); // shells
}
function igloo(k, lit) {
  const ice = paint("#eef7ff", { c2: "#c4dcf2", r: 0.3 }), blue = paint("#a9cdec"); k.ball(0, [0, 0, -0.1], [2.0, 2.05, 1.7], ice, { seg: [30, 18], warp: (v) => { if (v.y < 0) v.y = 0; } });
  for (const y of [0.55, 1.1, 1.6]) { const r = Math.sqrt(1 - (y / 2.05) ** 2); k.ring(0, [0, y, -0.1], 1, 0.022, blue, { rot: [Math.PI / 2, 0, 0], seg: [36, 5], warp: (v) => { v.x *= r * 2.01; v.y *= r * 1.71; } }); }
  k.limb(0, [[0, 0.1, 1.2], [0, 0.1, 2.1]], [0.85, 0.85], ice, { seg: 20, fine: 1, cut: true, flat: [1, 1] }); k.ball(0, [0, 0.38, 2.1], [0.52, 0.56, 0.06], lit ? glow("#ffc766", lit * 0.7) : paint("#4a6a94"), { seg: [18, 10] });
  const [x, z] = [2.55, 0.7]; for (const [y, r] of [[0.45, 0.52], [1.15, 0.38], [1.68, 0.27]]) k.ball(0, [x, y, z], r, paint("#fbfdff"), { seg: [18, 12] }); k.cone(0, [x, 1.68, z + 0.24], 0.07, 0.34, paint("#ff8a2e"), { rot: [Math.PI / 2, 0, 0], seg: 8 }); for (const s of [-1, 1]) { k.ball(0, [x + s * 0.1, 1.78, z + 0.24], 0.035, paint("#33264a"), { seg: [8, 6] }); k.rod(0, [x + s * 0.3, 1.2, z], [x + s * 0.8, 1.5, z], 0.04, paint("#8a5a3a"), { seg: 6 }); } k.ring(0, [x, 1.44, z], 0.25, 0.08, paint("#ee4b52"), { rot: [Math.PI / 2, 0, 0], seg: [18, 7] }); k.lathe(0, [x, 1.88, z], [[0, 0.4], [0.22, 0.4], [0.22, 0.04], [0.36, 0.02], [0.36, -0.03], [0, -0.03]], paint("#33405e"), { seg: 18, crease: 0.9 });
}
function cakehouse(k, lit) {
  const cream = paint("#fff6ea"); k.lathe(0, [0, 0, 0], [[0, 0.14], [2.3, 0.14], [2.4, 0.07], [2.2, 0], [0, 0]], paint("#9fd8ee", { r: 0.3 }), { seg: 40, crease: 0.9 }); const tier = (y, r, h, c, c2) => { k.lathe(0, [0, y, 0], [[r, h - 0.1], [r, 0], [0, 0]], paint(c, { c2 }), { seg: 36, crease: 0.9 }); k.lathe(0, [0, y, 0], [[0, h + 0.03], [r * 0.9, h + 0.03], [r + 0.05, h - 0.07], [r + 0.04, h - 0.25]], cream, { seg: 48, warp: (v) => { if (v.y < h - 0.2) v.y -= 0.12 * (1 + Math.sin(Math.atan2(v.x, v.z) * 9)); } }); };
  tier(0.14, 1.8, 1.25, "#ff9ab8", "#f47fa2"); tier(1.38, 1.15, 0.95, "#a98be8", "#9676da"); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + 0.2; k.ball(0, [Math.sin(a) * 1.5, 1.52, Math.cos(a) * 1.5], 0.14, paint(["#ee4b52", "#ffd23c", "#41b866", "#4a68e0"][i % 4], { r: 0.15 }), { seg: [12, 8] }); }
  k.ball(0, [0, 2.6, 0], 0.3, paint("#ee2f48", { r: 0.08 }), { seg: [16, 11] }); k.limb(0, [[0, 2.85, 0], [0.06, 3.1, 0], [0.24, 3.2, 0]], [0.03, 0.03, 0.035], paint("#4f8a3a"), { seg: 6 }); k.slab(0, [0, 0.14, 1.79], "M-0.3 0L0.3 0L0.3 0.55Q0.3 0.88 0 0.88Q-0.3 0.88 -0.3 0.55Z", 0.12, paint("#8a5230"), { bevel: 0.03 }); window2(k, 0, 1.78, 1.12, lit, 0.44);
}
function rocket(k, lit) {
  const red = paint("#ee4b52", { c2: "#d43a46", r: 0.3 }), white = paint("#f4f2ff", { c2: "#dcd8f2", r: 0.3 }); k.lathe(0, [0, 0, 0], [[0, 0.16], [1.5, 0.16], [1.7, 0], [0, 0]], paint("#7a78a8"), { seg: 32, crease: 0.9 }); k.lathe(0, [0, 0, 0], [[0.62, 0.85], [0.5, 0.55], [0.62, 0.3], [0, 0.3]], paint("#50577a"), { seg: 22, crease: 0.9 });
  k.lathe(0, [0, 0, 0], [[0.5, 2.75], [0.8, 2.2], [0.9, 1.5], [0.78, 0.95], [0.6, 0.72], [0, 0.72]], white, { seg: 28 }); k.lathe(0, [0, 0, 0], [[0, 3.6], [0.12, 3.42], [0.36, 3.02], [0.52, 2.72], [0, 2.72]], red, { seg: 26 });
  for (let i = 0; i < 3; i++) k.at([0, 0, 0], [0, (i / 3) * TAU + Math.PI / 2 + 0.52, 0], 1, () => k.slab(0, [0, 0, 0], [[0.7, 1.5], [1.35, 0.75], [1.4, 0.16], [1.1, 0.35], [0.68, 0.85]], 0.16, red, { bevel: 0.05 })); k.ring(0, [0, 1.95, 0.8], 0.3, 0.07, paint("#ffcf4a", { r: 0.2 }), { seg: [22, 8], rot: [-0.2, 0, 0] }); k.ball(0, [0, 1.95, 0.78], [0.28, 0.28, 0.08], lit ? glow("#ffe08a", lit * 0.8) : paint("#8fdcff", { r: 0.05 }), { seg: [16, 9], rot: [-0.2, 0, 0] });
}
const SPOTS = [[-3.1, -5.1, 0.8], [-3.9, -3.9, 0.62], [3.2, -5.2, 0.78], [3.9, -4.1, 0.6]];
const palm = (k, x, z, s, i) => k.at([x, 0, z], [0, i * 1.7, 0], s, () => { k.limb(0, [[0, 0, 0], [0.1, 0.9, 0], [0.35, 1.8, 0]], [0.17, 0.13, 0.1], paint("#b57a45"), { seg: 10 }); for (let q = 0; q < 6; q++) { const a = (q / 6) * TAU; k.limb(0, [[0.35, 1.8, 0], [0.35 + Math.cos(a) * 0.5, 2.0, Math.sin(a) * 0.5], [0.35 + Math.cos(a) * 1.0, 1.55, Math.sin(a) * 1.0]], [0.06, 0.2, 0.03], paint(q % 2 ? "#41b866" : "#57c87a"), { seg: 8, flat: [1, 0.35] }); } for (const a of [0.5, 2.5]) k.ball(0, [0.35 + Math.cos(a) * 0.15, 1.66, Math.sin(a) * 0.15], 0.11, paint("#8a5a3a"), { seg: [10, 7] }); });
const lolly = (k, x, z, s, i) => { k.rod(0, [x, 0, z], [x, 1.5 * s, z], 0.05 * s, paint("#fffaf0"), { seg: 8 }); const c = ["#ee4b52", "#5ec4ee", "#ffd23c", "#41b866"][i % 4]; k.ball(0, [x, 1.75 * s, z], [0.58 * s, 0.58 * s, 0.17 * s], paint(c, { r: 0.15 }), { seg: [26, 14] }); k.ring(0, [x, 1.75 * s, z + 0.13 * s], 0.3 * s, 0.06 * s, paint("#fffaf0", { r: 0.2 }), { seg: [22, 7] }); k.ball(0, [x, 1.75 * s, z + 0.15 * s], 0.08 * s, paint("#fffaf0"), { seg: [10, 7] }); };
const rock = (k, x, z, s, i) => { k.ring(0, [x, 0.02, z], 0.75 * s, 0.16 * s, paint("#a3a2b6"), { rot: [Math.PI / 2, 0, 0], seg: [26, 8], wide: 0.7 }); k.lathe(0, [x, 0, z], [[0, 0.02], [0.7 * s, 0.02], [0.7 * s, 0]], paint("#7d7c92"), { seg: 22 }); if (i % 2) { k.cone(0, [x, 0, z], 0.2 * s, 1.5 * s, paint("#7ef0d8", { r: 0.05, g: 0.25 }), { seg: 6 }); k.cone(0, [x + 0.24 * s, 0, z + 0.1], 0.14 * s, 0.85 * s, paint("#b58cff", { r: 0.05, g: 0.25 }), { seg: 6, rot: [0, 0, -0.3] }); } };

// lawn: [edge, middle]. tray: where the dice fall, and its ring. poles: the gate at the start, and the lamps. rides: their pictures.
// folk: who watches, and what is on their head
export const THEMES = {
  house: { sky: ["#f6e3c8", "#dcb894"], table: ["#d39a62", "#b87d48"], rim: ["#f0a554", "#dc8636"], lawn: ["#83c98b", "#95d497"], tray: ["#f6e8cc", "#eecb82"], poles: ["#ee4b52", "#4a68e0", "#50577a"], middle: dollhouse, size: 0.9, round: (k, x, z, s, i) => tree(k, x, 0, z, s, i % 3 ? "#70c26e" : "#4fae5c"), rides: ["vacuum", "train", "trolley", "skate"], folk: [["clock"], ["key"], ["button"], ["piggy"]] },
  seaside: { sky: ["#c2ecf4", "#74c4da"], table: ["#58bdd6", "#3a9dba"], rim: ["#e9785a", "#cf5d42"], lawn: ["#ecca88", "#f3d9a2"], tray: ["#8fd8e6", "#fff3da"], poles: ["#fffaf0", "#fffaf0", "#ee4b52"], middle: castle, size: 0.95, round: palm, rides: ["sail", "ferry", "surf", "banana"], folk: [["crab", "straw"], ["piggy", "straw"], ["star"], ["lemon", "straw"]] },
  snow: { sky: ["#cfe0f2", "#8fb0d6"], table: ["#c3d6ea", "#8fabcb"], rim: ["#5a79b4", "#486499"], lawn: ["#c9dcee", "#dbe8f5"], tray: ["#a9d2ec", "#f4faff"], poles: ["#ee4b52", "#ee4b52", "#fffaf0"], middle: igloo, size: 0.9, round: (k, x, z, s, i) => tree(k, x, 0, z, s, i % 2 ? "#d4e8f2" : "#5da58a"), rides: ["sled", "cable", "plough", "skates"], folk: [["wick", "bobble"], ["pot", "bobble"], ["button", "bobble"], ["clock", "bobble"]] },
  sweets: { sky: ["#ffe6d2", "#f2b6a6"], table: ["#fbe6da", "#d9a890"], rim: ["#8a5230", "#6f3f22"], lawn: ["#f2aac4", "#f8bdd2"], tray: ["#fff1dc", "#c8865a"], poles: ["#ee6a8a", "#ee6a8a", "#fffaf0"], middle: cakehouse, size: 0.88, round: lolly, rides: ["van", "train", "trolley", "bike"], folk: [["spoon", "chef"], ["pot", "chef"], ["lemon"], ["cherry"]] },
  moon: { sky: ["#3a3568", "#15122e"], table: ["#9796aa", "#6b6a80"], rim: ["#e8b33e", "#c9922a"], lawn: ["#a7a6b8", "#b8b7c8"], tray: ["#8d8ca2", "#f0eefc"], poles: ["#dfe7f2", "#dfe7f2", "#7ef0d8"], middle: rocket, size: 0.9, round: rock, rides: ["rocket", "buggy", "saucer", "satellite"], folk: [["marble", "aerial"], ["star", "aerial"], ["crab", "aerial"], ["bee", "aerial"]], stars: true },
};
export function scenery(k, theme, light, I, bare = false) { const t = THEMES[theme], pole = theme === "house" ? "#50577a" : t.poles[0], { lit } = LIGHTS[light], q = I / 6.75; if (bare) return; k.at([0, 0, -I * 0.34], null, t.size * Math.min(1, q + 0.12), () => t.middle(k, lit)); SPOTS.forEach(([x, z, s], i) => t.round(k, x * q, z * q, s, i)); for (const s of [-1, 1]) { const x = s * 1.25, z = 0.2; k.rod(0, [x, 0, z], [x, 1.15, z], 0.055, paint(pole), { seg: 8 }); k.ball(0, [x, 1.3, z], 0.2, lit ? glow("#ffe08a", lit) : paint(CREAM, { r: 0.2 }), { seg: [14, 10] }); k.lathe(0, [x, 1.42, z], [[0, 0.16], [0.2, 0.02], [0.2, -0.02]], paint(pole), { seg: 14, crease: 0.8 }); } }
