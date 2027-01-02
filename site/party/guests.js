// The guests: things from around the house that came alive. Each is one or two simple shapes, dot eyes, and a way of
// moving of its own. Bodies squash, lean and wobble on springs, so they feel soft without much to draw.
//   GUESTS and ALLIES: how each is built, where its joints are, and how it moves
import { Bone, Group, Mesh, Skeleton, SkinnedMesh, Sphere, Vector3 } from "./three.js";
import { Clay, clay, paint, smooth } from "./kit.js";

// spin turns everything about the middle of the body, and body squashes it towards the floor
const NAMES = ["root", "spin", "body", "eyes", "mouth", "armL", "armR", "footL", "footR", "x1", "x2", "x3"];
const J = Object.fromEntries(NAMES.map((n, i) => [n, i]));
const PARENT = { spin: "root", body: "spin", eyes: "body", mouth: "body", armL: "body", armR: "body", footL: "root", footR: "root", x1: "body", x2: "x1", x3: "x2" };
const TAU = Math.PI * 2, BOTH = [1, -1], INK = "#2b2030", WHITE = "#fffdf6", keep = (v, a, b) => Math.min(b, Math.max(a, v));
const side = (s, n) => J[n + (s > 0 ? "L" : "R")];

// --- Parts they share ------------------------------------------------------------------------------------------------------
// at: the middle of the face. wide: how far apart the eyes are. size: of an eye
function face(k, [x, y, z], { wide = 0.15, size = 1, round = 0, blush = null, brow = 0, mouth = true, ink = INK } = {}) {
  for (const s of BOTH) {
    const back = round * wide * wide; // on a round body the eyes sit a little further back
    k.ball(J.eyes, [x + wide * s, y, z - back], [0.056 * size, 0.082 * size, 0.032], paint(ink, { r: 0.35 }), { seg: [14, 10] });
    k.ball(J.eyes, [x + wide * s + 0.018 * size, y + 0.032 * size, z - back + 0.027], 0.018 * size, paint(WHITE, { g: 0.6 }), { seg: [8, 6] });
    if (blush) k.ball(J.body, [x + (wide + 0.13) * s, y - 0.105, z - round * (wide + 0.13) ** 2 - 0.004], [0.058, 0.032, 0.014], paint(blush), { seg: [10, 6] });
    if (brow) k.limb(J.eyes, [[x + (wide - 0.06) * s, y + 0.135 - brow * 0.05, z - back + 0.012], [x + (wide + 0.06) * s, y + 0.135 + brow * 0.05, z - back * 1.6]], [0.016, 0.016], paint(ink), { seg: 6, fine: 1 });
  }
  if (mouth) { const grin = (v) => { v.y = (v.y > 0 ? v.y * 0.12 : v.y) + 0.34 * v.x * v.x; }; k.ball(J.mouth, [x, y - 0.1, z + 0.004], [0.078, 0.085, 0.024], paint("#7a1f35"), { seg: [18, 10], warp: grin }); k.ball(J.mouth, [x, y - 0.15, z + 0.014], [0.042, 0.03, 0.016], paint("#ff8fa0"), { seg: [10, 7] }); }
}
function arms(k, [x, y], look, mitt = look, r = 0.045) { for (const s of BOTH) { k.limb(side(s, "arm"), [[x * s, y, 0], [(x + 0.13) * s, y - 0.1, 0.02], [(x + 0.2) * s, y - 0.24, 0.05]], [r, r, r], paint(look), { seg: 8, fine: 4 }); k.ball(side(s, "arm"), [(x + 0.215) * s, y - 0.3, 0.06], [0.085, 0.09, 0.08], paint(mitt), { seg: [12, 9] }); } }
const feet = (k, x, look, z = 0.04) => { for (const s of BOTH) k.ball(side(s, "foot"), [x * s, 0.075, z], [0.125, 0.085, 0.17], paint(look), { seg: [14, 9], warp: (v) => { if (v.y < -0.5) v.y = -0.85; } }); };

const BUILD = {
  banana(k) {
    const peel = paint("#ffd42e", { c2: "#f2b81c" }), flesh = paint("#fff4cf"), line = (y) => [0.1 * Math.cos(y * 2.1) - 0.06, y, 0];
    k.limb(J.body, [line(0.12), line(0.4), line(0.72), line(0.98)], [0.2, 0.31, 0.335, 0.3], peel, { seg: 20, fine: 6 });
    k.limb(J.body, [line(0.8), line(1.1), line(1.4), line(1.62)], [0.29, 0.275, 0.21, 0.07], flesh, { seg: 20, fine: 6 });
    for (let i = 0; i < 4; i++) { const a = i * (TAU / 4) + 0.785, [cx] = line(0.95), out = (v) => 0.3 + 0.3 * Math.sin(v * 2.3), down = (v) => 0.99 + 0.17 * Math.sin(v * 2.6) - 0.44 * v * v; k.sheet(0, (u, v) => { const w = (u - 0.5) * 0.44 * (1 - v ** 2.6) ** 0.8, R = out(v); return [cx + Math.sin(a) * R + Math.cos(a) * w, down(v), Math.cos(a) * R - Math.sin(a) * w]; }, peel, { seg: [6, 12], thick: 0.03, bind: (_u, v) => [J.body, Math.sin(a) > 0 ? J.x1 : J.x2, smooth(0.1, 0.7, v)], shade: (_u, _v, p) => null }); }
    face(k, [line(1.24)[0], 1.27, 0.245], { wide: 0.105, round: 1.4 }); arms(k, [0.27, 0.62], "#f2b81c", "#ffd42e"); feet(k, 0.15, "#8a5a24");
  },
  ice(k) {
    k.box(J.body, [0, 0.5, 0], [0.98, 0.96, 0.9], paint("#a9e6ff", { c2: "#63bdf2", r: 0.08 }), { bevel: 0.15 }); k.box(J.body, [0, 0.52, 0.405], [0.72, 0.68, 0.1], paint("#c9f1ff", { c2: "#8fd6fa", r: 0.08 }), { bevel: 0.045 });
    k.limb(J.body, [[-0.34, 0.66, 0.458], [-0.34, 0.8, 0.458], [-0.2, 0.84, 0.458]], [0.024, 0.026, 0.022], paint("#ffffff", { g: 0.35 }), { seg: 7 }); for (const [x, y, r] of [[0.28, 0.3, 0.034], [0.33, 0.4, 0.02]]) k.ball(J.body, [x, y, 0.458], [r, r, 0.012], paint("#ffffff", { g: 0.3 }), { seg: [9, 6] });
    face(k, [0, 0.58, 0.462], { wide: 0.17, size: 1.1 });
    k.ball(J.x1, [0.06, 0.97, 0], [0.4, 0.28, 0.38], paint("#e8475a", { c2: "#d63a50" }), { rot: [0, 0, -0.12], seg: [22, 12], warp: (v) => { if (v.y < 0) v.y *= 0.1; } }); k.ring(J.x1, [0.06, 0.98, 0], 0.39, 0.075, paint(WHITE), { rot: [Math.PI / 2, 0.12, 0], seg: [24, 9] }); k.ball(J.x1, [0.1, 1.29, 0], 0.105, paint(WHITE), { seg: [12, 9] });
  },
  toast(k) {
    const d = "M-0.4 0.14L0.4 0.14Q0.47 0.14 0.47 0.22L0.46 0.8Q0.6 0.9 0.56 1.08Q0.5 1.28 0.24 1.29L-0.24 1.29Q-0.5 1.28 -0.56 1.08Q-0.6 0.9 -0.46 0.8L-0.47 0.22Q-0.47 0.14 -0.4 0.14Z";
    k.slab(J.body, [0, 0, 0], d, 0.34, paint("#c07a34", { c2: "#a8642a" }), { bevel: 0.07 }); for (const z of [0.155, -0.155]) k.at([0, 0.085, z], [0, 0, 0], [0.86, 0.88, 1], () => k.slab(J.body, [0, 0, 0], d, 0.06, paint("#f7d79c"), { bevel: 0.02 }));
    face(k, [0, 0.82, 0.192], { wide: 0.17, size: 1.1, brow: -0.5 }); arms(k, [0.46, 0.55], "#c07a34"); feet(k, 0.2, "#8a5126");
    k.box(J.x1, [0.14, 1.33, 0.02], [0.32, 0.13, 0.28], paint("#ffe86a", { r: 0.25 }), { rot: [0, 0.3, -0.1], bevel: 0.035 }); k.limb(J.body, [[0.12, 1.3, 0.14], [0.11, 1.24, 0.19], [0.11, 1.12, 0.195]], [0.06, 0.05, 0.042], paint("#ffe86a", { r: 0.25 }), { seg: 9 });
  },
  egg(k) {
    k.ball(J.body, [0, 0.68, 0], [0.46, 0.6, 0.46], paint("#fff3e2", { c2: "#f3dcc2", r: 0.45 }), { seg: [28, 20], warp: (v) => { const w = 1 - 0.16 * v.y; v.x *= w; v.z *= w; } });
    face(k, [0, 0.76, 0.452], { wide: 0.15, round: 1.5, blush: "#ffb3a0" }); arms(k, [0.43, 0.6], "#f3dcc2"); feet(k, 0.17, "#e2574c");
    for (const s of BOTH) k.slab(J.body, [0, 0.43, 0.445], s > 0 ? "M0 0L0.14 0.085Q0.16 0 0.14 -0.085Z" : "M0 0L-0.14 0.085Q-0.16 0 -0.14 -0.085Z", 0.07, paint("#e2574c"), { bevel: 0.025 }); k.ball(J.body, [0, 0.43, 0.46], [0.045, 0.045, 0.045], paint("#b93a36"), { seg: [10, 7] });
  },
  cactus(k) {
    k.lathe(J.body, [0, 0, 0], [[0, 0.44], [0.33, 0.44], [0.41, 0.5], [0.44, 0.48], [0.44, 0.36], [0.38, 0.34], [0.29, 0.02], [0.25, 0], [0, 0]], paint("#e07a4a", { c2: "#c9602f" }), { seg: 26, crease: 0.9 }); k.lathe(J.body, [0, 0, 0], [[0, 0.46], [0.36, 0.45], [0.34, 0.4], [0, 0.4]], paint("#6b4028"), { seg: 20, crease: 0.9 });
    const green = paint("#57bb62", { c2: "#3d9c52" }); k.limb(J.body, [[0, 0.44, 0], [0, 0.85, 0], [0, 1.24, 0]], [0.27, 0.315, 0.27], green, { seg: 32, fine: 6, ridge: [8, 0.05] });
    for (const s of BOTH) k.limb(side(s, "arm"), [[0.24 * s, 0.82, 0], [0.47 * s, 0.84, 0.01], [0.52 * s, 1.04 + 0.08 * s, 0.01]], [0.105, 0.115, 0.1], green, { seg: 12, fine: 6 });
    face(k, [0, 0.98, 0.318], { wide: 0.12, round: 1.5, blush: "#8ad37f", brow: 0.6 }); for (const [x, y, z] of [[-0.2, 1.3, 0.16], [0.2, 0.66, 0.22], [-0.22, 0.68, 0.2], [0.17, 1.36, 0.12]]) k.cone(J.body, [x, y, z], 0.018, 0.085, paint("#fff3c8"), { rot: [1.2, Math.atan2(x, z), 0], seg: 5 });
    for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; k.ball(J.x1, [Math.sin(a) * 0.095, 1.52, Math.cos(a) * 0.095], [0.075, 0.045, 0.075], paint("#ff7fb0"), { seg: [10, 7] }); } k.ball(J.x1, [0, 1.545, 0], 0.052, paint("#ffd94a"), { seg: [10, 7] });
  },
  sock(k) {
    const bands = (_, v) => { const t = v.z > 0.14 ? 1.1 + v.z : v.y; return t > 1.5 ? "#ff6b5e" : t < 0.2 || (t > 0.34 && t < 0.48) || (t > 0.62 && t < 0.76) ? "#2bb5ad" : null; };
    k.limb([J.body, J.x1, J.x2, J.x2], [[0, 0.1, 0], [0, 0.45, -0.03], [0, 0.85, -0.05], [0, 1.14, 0.04], [0, 1.08, 0.4]], [0.27, 0.235, 0.24, 0.275, 0.2], paint("#fff1da"), { seg: 22, fine: 11, shade: bands }); k.ring(J.body, [0, 0.07, 0], 0.255, 0.065, paint("#2bb5ad"), { rot: [Math.PI / 2, 0, 0], seg: [22, 9] });
    for (const s of BOTH) { k.ball(J.eyes, [0.14 * s, 1.44, 0.14], [0.135, 0.145, 0.115], paint(WHITE, { r: 0.4 }), { seg: [16, 12] }); k.ball(J.eyes, [0.13 * s, 1.45, 0.24], [0.062, 0.075, 0.03], paint(INK, { r: 0.35 }), { seg: [12, 9] }); k.ball(J.eyes, [0.15 * s, 1.48, 0.268], 0.02, paint(WHITE, { g: 0.6 }), { seg: [8, 6] }); } k.ball(J.mouth, [0, 0.8, 0.185], [0.1, 0.09, 0.03], paint("#7a1f35"), { seg: [18, 10], warp: (v) => { v.y = (v.y > 0 ? v.y * 0.12 : v.y) + 0.34 * v.x * v.x; } });
  },
  boba(k) {
    k.lathe(J.body, [0, 0, 0], [[0, 1.06], [0.47, 1.06], [0.47, 1.02], [0.36, 0.14], [0.33, 0.1], [0, 0.1]], paint("#e5b588", { c2: "#c98f5e", r: 0.2 }), { seg: 30, crease: 0.9 }); k.lathe(J.body, [0, 0, 0], [[0, 1.16], [0.46, 1.16], [0.52, 1.13], [0.52, 1.05], [0.47, 1.03]], paint(WHITE, { r: 0.3 }), { seg: 30, crease: 0.8 });
    for (let ring = 0; ring < 2; ring++) for (let i = 0; i < 11; i++) { const a = (i / 11) * TAU + ring * 0.28, R = 0.352 + ring * 0.018; k.ball(J.body, [Math.sin(a) * R, 0.19 + ring * 0.13, Math.cos(a) * R], [0.066, 0.066, 0.045], paint("#3a2018", { r: 0.25 }), { rot: [0, a, 0], seg: [10, 7] }); }
    k.rod(J.x1, [0.1, 1.1, -0.05], [0.24, 1.72, -0.1], 0.072, paint("#ff7fa8"), { seg: 12, cut: true }); face(k, [0, 0.74, 0.436], { wide: 0.15, round: 1.2, blush: "#ff9d8a" }); arms(k, [0.42, 0.62], "#c98f5e"); feet(k, 0.17, "#7a4a30");
  },
  bao(k) {
    k.lathe(J.body, [0, 0, 0], [[0, 0.1], [0.42, 0.08], [0.6, 0.22], [0.64, 0.4], [0.55, 0.62], [0.36, 0.78], [0.19, 0.86], [0.13, 0.94], [0.18, 1.0], [0, 0.97]], paint("#fff6e8", { c2: "#f1dcc0" }), { seg: 60, fold: [13, 0.11, 1.9], crease: 0 });
    face(k, [0, 0.44, 0.63], { wide: 0.17, round: 1.0, blush: "#ffb9a8" }); arms(k, [0.58, 0.44], "#f1dcc0", "#fff6e8"); feet(k, 0.24, "#f1dcc0", 0.1);
  },
  roll(k) {
    k.lathe(J.body, [0, 0, 0], [[0.17, 1.1], [0.43, 1.1], [0.49, 1.05], [0.49, 0.09], [0.43, 0.03], [0.17, 0.03]], paint("#fffaf0", { c2: "#ece3d4" }), { seg: 34, crease: 0.7 }); k.lathe(J.body, [0, 0, 0], [[0.175, 1.085], [0.175, 0.5], [0, 0.5]], paint("#b98a5a", { c2: "#7a5230" }), { seg: 20 }); k.ring(J.body, [0, 1.1, 0], 0.19, 0.03, paint("#c99a68"), { rot: [Math.PI / 2, 0, 0], seg: [22, 7] });
    k.sheet(0, (u, v) => [-0.35 - 0.16 * Math.sin(v * 2.6) - v * 0.1, 0.98 - v * 0.96, -0.36 + (u - 0.5) * 0.5 * 0.7 - v * 0.05], paint("#fffaf0"), { seg: [3, 14], thick: 0.02, bind: (_u, v) => (v < 0.5 ? [J.body, J.x1, v * 2] : [J.x1, J.x2, v * 2 - 1]), shade: (_u, v) => (Math.abs((v * 3) % 1 - 0.96) < 0.04 ? "#d8cbb4" : null) });
    face(k, [0, 0.66, 0.492], { wide: 0.155, round: 1.1, brow: 0.4 }); arms(k, [0.47, 0.56], "#ece3d4", "#fffaf0"); feet(k, 0.18, "#7ab8e8");
  },
  balloon(k) {
    k.ball(J.body, [0, 0.95, 0], [0.5, 0.58, 0.5], paint("#ff5a5f", { c2: "#e03a4c", r: 0.12 }), { seg: [28, 20], warp: (v) => { if (v.y < 0) { const w = 1 - 0.3 * v.y * v.y; v.x *= w; v.z *= w; } } }); k.cone(J.body, [0, 0.28, 0], 0.1, 0.12, paint("#e03a4c"), { seg: 10 });
    k.ball(J.body, [-0.2, 1.24, 0.34], [0.085, 0.12, 0.035], paint("#ffffff", { g: 0.45 }), { rot: [-0.5, -0.5, 0.5], seg: [12, 8] }); face(k, [0.02, 0.98, 0.492], { wide: 0.16, round: 1.3, size: 1.1, blush: "#ff9a94" });
    k.limb([J.body, J.x1, J.x2, J.x3], [[0, 0.3, 0], [0.02, 0.16, 0], [-0.03, 0, 0], [0.03, -0.18, 0], [0, -0.36, 0]], [0.016, 0.016, 0.016, 0.016, 0.014], paint("#fff6e4"), { seg: 6, fine: 5 });
  },
  duck(k) {
    const yellow = paint("#ffd533", { c2: "#f4b21e", r: 0.3 }), beak = paint("#ff8a2b", { r: 0.35 });
    k.ball(J.body, [0, 0.42, -0.04], [0.46, 0.33, 0.52], yellow, { seg: [26, 16], warp: (v) => { if (v.z < -0.35) v.y += (-0.35 - v.z) * 0.9; if (v.y < -0.8) v.y = -0.8; } }); k.ball(J.body, [0, 0.95, 0.12], [0.36, 0.34, 0.35], yellow, { seg: [24, 16] });
    k.ball(J.mouth, [0, 0.855, 0.47], [0.15, 0.04, 0.14], paint("#d9641a"), { seg: [14, 8] }); k.ball(J.body, [0, 0.905, 0.48], [0.175, 0.05, 0.17], beak, { seg: [16, 9], warp: (v) => { v.y += 0.35 * v.z; } });
    face(k, [0, 1.02, 0.455], { wide: 0.165, round: 2.2, mouth: false }); for (const s of BOTH) k.ball(side(s, "arm"), [0.45 * s, 0.46, -0.06], [0.085, 0.18, 0.27], paint("#f4b21e", { r: 0.3 }), { rot: [0.35, 0, 0.15 * s], seg: [14, 10] });
    for (const s of BOTH) k.ball(side(s, "foot"), [0.17 * s, 0.04, 0.12], [0.13, 0.045, 0.19], beak, { seg: [12, 7] }); k.limb(J.x1, [[0, 1.26, 0.1], [0.02, 1.38, 0.06], [0, 1.42, -0.04]], [0.05, 0.045, 0.014], yellow, { seg: 8 });
  },
  pudding(k) {
    k.lathe(J.root, [0, 0, 0], [[0, 0.05], [0.56, 0.05], [0.72, 0.11], [0.74, 0.08], [0.56, 0], [0, 0]], paint(WHITE, { r: 0.25 }), { seg: 30, crease: 0.9 });
    k.lathe(J.body, [0, 0, 0], [[0, 0.88], [0.34, 0.88], [0.42, 0.84], [0.47, 0.72], [0.585, 0.14], [0.57, 0.06], [0, 0.05]], paint("#ffe08a", { c2: "#f7c65a", r: 0.25 }), { seg: 34 });
    k.lathe(J.body, [0, 0, 0], [[0, 0.9], [0.35, 0.9], [0.435, 0.855], [0.475, 0.75], [0.49, 0.7]], paint("#a8541e", { r: 0.12 }), { seg: 44, warp: (v) => { if (v.y < 0.8) v.y -= 0.075 * (1 + Math.sin(Math.atan2(v.x, v.z) * 5 + 0.6)); } });
    face(k, [0, 0.45, 0.53], { wide: 0.16, round: 1.0, blush: "#ffb060" }); k.ball(J.x1, [0, 0.99, 0], [0.19, 0.12, 0.19], paint(WHITE), { seg: [16, 9] }); k.ball(J.x1, [0, 1.15, 0], 0.115, paint("#e0304a", { r: 0.1 }), { seg: [14, 10] }); k.limb(J.x1, [[0, 1.24, 0], [0.04, 1.36, 0], [0.12, 1.42, 0]], [0.014, 0.014, 0.016], paint("#4f8a3a"), { seg: 6 });
  },
  // --- The allies -------------------------------------------------------------------------------------------------------------
  happy(k) { // Sam's own Schnauzer: a beard, bushy eyebrows and folded ears
    const grey = paint("#a6a4b2"), dark = paint("#7d7b8a"), white = paint("#fdfaf3", { c2: "#ece5d8" });
    k.limb(J.body, [[0, 0.33, 0.14], [0, 0.33, -0.22]], [0.19, 0.18], grey, { seg: 16, fine: 2 }); for (const s of BOTH) { k.rod(side(s, "foot"), [0.11 * s, 0.25, 0.14], [0.11 * s, 0.08, 0.15], 0.075, white, { seg: 12 }); k.rod(side(-s, "foot"), [0.11 * s, 0.25, -0.24], [0.11 * s, 0.08, -0.24], 0.075, white, { seg: 12 }); }
    k.limb(J.armL, [[0, 0.42, -0.36], [0, 0.56, -0.44]], [0.055, 0.04], grey, { seg: 10 }); k.ring(J.body, [0, 0.47, 0.17], 0.15, 0.04, paint("#e2475a"), { rot: [1.2, 0, 0], seg: [20, 8] });
    k.ball(J.x1, [0, 0.77, 0.2], [0.27, 0.25, 0.25], grey, { seg: [22, 16] }); k.ball(J.x1, [0, 0.67, 0.38], [0.17, 0.125, 0.17], white, { seg: [18, 12] }); k.ball(J.x1, [0, 0.55, 0.41], [0.16, 0.15, 0.12], white, { seg: [18, 12], warp: (v) => { if (v.y < 0) v.x *= 1 + 0.35 * v.y; } });
    k.ball(J.x1, [0, 0.745, 0.54], [0.06, 0.045, 0.04], paint(INK, { r: 0.2 }), { seg: [12, 9] }); face(k, [0, 0.82, 0.43], { wide: 0.115, size: 0.8, round: 2, mouth: false }); for (const s of BOTH) { k.ball(J.x1, [0.115 * s, 0.925, 0.415], [0.085, 0.04, 0.06], white, { rot: [0.3, 0, -0.3 * s], seg: [12, 8] }); k.limb(s > 0 ? J.x2 : J.x3, [[0.17 * s, 0.94, 0.16], [0.22 * s, 1.08, 0.18], [0.27 * s, 0.97, 0.29]], [0.09, 0.075, 0.035], dark, { seg: 10, flat: [0.6, 1] }); }
  },
  malou(k) { // a friend's Papillon: ears like a butterfly
    const white = paint("#fffaf1", { c2: "#efe4d4" }), brown = paint("#c9773c"), pale = paint("#f0bb92");
    k.limb(J.body, [[0, 0.32, 0.13], [0, 0.32, -0.2]], [0.17, 0.155], white, { seg: 16, fine: 2, shade: (_, v) => (v.y > 0.38 && v.z < 0.03 ? "#c9773c" : null) }); for (const s of BOTH) { k.rod(side(s, "foot"), [0.1 * s, 0.25, 0.13], [0.1 * s, 0.07, 0.14], 0.055, white, { seg: 10 }); k.rod(side(-s, "foot"), [0.1 * s, 0.25, -0.2], [0.1 * s, 0.07, -0.2], 0.055, white, { seg: 10 }); }
    k.limb(J.armL, [[0, 0.4, -0.3], [0, 0.66, -0.44], [0, 0.74, -0.24]], [0.05, 0.1, 0.06], white, { seg: 12 });
    k.ball(J.x1, [0, 0.73, 0.18], [0.24, 0.22, 0.225], white, { seg: [26, 18], shade: (_, v) => (Math.abs(v.x) > 0.055 + Math.max(0, 0.74 - v.y) * 0.9 ? "#c9773c" : null) }); k.ball(J.x1, [0, 0.66, 0.39], [0.1, 0.08, 0.1], white, { seg: [14, 10] }); k.ball(J.x1, [0, 0.695, 0.485], [0.043, 0.034, 0.03], paint(INK, { r: 0.2 }), { seg: [10, 8] }); k.ball(J.x1, [0, 0.6, 0.455], [0.035, 0.045, 0.02], paint("#ff8fa0"), { seg: [10, 7] });
    face(k, [0, 0.77, 0.385], { wide: 0.11, size: 0.85, round: 2.2, mouth: false }); for (const s of BOTH) { const q = s > 0 ? J.x2 : J.x3; k.ball(q, [0.29 * s, 1.0, 0.13], [0.2, 0.23, 0.055], brown, { rot: [0, 0, -0.55 * s], seg: [18, 12] }); k.ball(q, [0.285 * s, 0.985, 0.165], [0.125, 0.155, 0.04], pale, { rot: [0, 0, -0.55 * s], seg: [14, 10] }); }
  },
  wick(k) { // a candle
    k.lathe(J.body, [0, 0, 0], [[0, 0.7], [0.15, 0.7], [0.21, 0.66], [0.22, 0.1], [0, 0.08]], paint("#fff3da", { c2: "#f2d9ac" }), { seg: 22 }); k.lathe(J.body, [0, 0, 0], [[0, 0.1], [0.34, 0.13], [0.36, 0.09], [0.26, 0.02], [0, 0.02]], paint("#f0b53e"), { seg: 24, crease: 0.9 }); k.limb(J.body, [[0.14, 0.655, 0.13], [0.165, 0.57, 0.14], [0.168, 0.5, 0.142]], [0.045, 0.04, 0.05], paint("#fff3da"), { seg: 9 });
    face(k, [0, 0.45, 0.225], { wide: 0.085, size: 0.75, round: 2.4, blush: "#ffc9a0" }); k.rod(J.x1, [0, 0.69, 0], [0, 0.78, 0], 0.014, paint(INK), { seg: 6 }); k.lathe(J.x1, [0, 0.76, 0], [[0, 0.3], [0.05, 0.17], [0.09, 0.07], [0.06, 0.01], [0, 0]], paint("#ffb52e", { g: 1.4 }), { seg: 14 });
  },
  cherry(k) { // two cherries who agree on everything
    for (const s of BOTH) { k.ball(J.body, [0.2 * s, 0.24, 0.02 * s], 0.225, paint("#e5304a", { c2: "#b81f3c", r: 0.1 }), { seg: [18, 13] }); k.limb([J.body, J.x1], [[0.2 * s, 0.44, 0], [0.13 * s, 0.68, 0], [0, 0.88, 0]], [0.02, 0.018, 0.02], paint("#5c9a3e"), { seg: 7 }); for (const q of BOTH) { k.ball(J.eyes, [0.2 * s + 0.065 * q, 0.28, 0.22], [0.034, 0.048, 0.02], paint(INK), { seg: [9, 7] }); k.ball(J.eyes, [0.2 * s + 0.065 * q + 0.01, 0.3, 0.237], 0.011, paint(WHITE, { g: 0.6 }), { seg: [6, 5] }); } }
    k.ball(J.x1, [0.13, 0.9, 0], [0.17, 0.03, 0.085], paint("#7cc04f"), { rot: [0, 0, 0.3], seg: [14, 8] });
  },
  sushi(k) { // a nap in a blanket of salmon
    k.ball(J.body, [0, 0.24, 0], [0.33, 0.22, 0.42], paint("#fffdf5", { c2: "#efe9da" }), { seg: [20, 13], warp: (v) => { if (v.y < -0.7) v.y = -0.7; } }); k.ball(J.body, [0, 0.38, 0], [0.37, 0.17, 0.5], paint("#ff8a5c", { r: 0.3 }), { seg: [26, 14], warp: (v) => { if (v.y < 0) { v.y *= 0.5; } }, shade: (_, v) => (Math.abs(((v.z + v.x * 0.5) * 5.5) % 1) < 0.16 && v.y > 0.4 ? "#ffd0b5" : null) }); k.ball(J.body, [0, 0.3, -0.06], [0.4, 0.275, 0.15], paint("#2f4a3a"), { seg: [26, 14], warp: (v) => { const r = Math.hypot(v.x, v.y); if (r > 0.01) { const q = Math.min(1, r * 1.5) / r; v.x *= q; v.y *= q; } if (v.y < -0.75) v.y = -0.75; } });
    face(k, [0, 0.29, 0.415], { wide: 0.12, size: 0.8, round: 1.5, blush: "#ffc0b0" });
  },
  pot(k) { // a teapot
    const c = paint("#6fb7f0", { c2: "#4a93d6", r: 0.25 }); k.lathe(0, [0, 0, 0], [[0.13, 0.56], [0.2, 0.55], [0.31, 0.42], [0.33, 0.28], [0.24, 0.07], [0, 0.05]], c, { seg: 24 }); k.lathe(J.x1, [0, 0, 0], [[0, 0.69], [0.05, 0.68], [0.06, 0.63], [0.04, 0.6], [0.17, 0.57], [0.19, 0.54], [0, 0.54]], paint(WHITE, { r: 0.3 }), { seg: 20 });
    k.limb(J.body, [[0.28, 0.26, 0], [0.43, 0.34, 0], [0.48, 0.5, 0]], [0.075, 0.055, 0.045], c, { seg: 10 }); k.ring(J.body, [-0.34, 0.32, 0], 0.13, 0.038, c, { seg: [18, 8] }); face(k, [0, 0.33, 0.32], { wide: 0.1, size: 0.8, round: 2, blush: "#ffb3c0" }); feet(k, 0.13, "#4a93d6");
  },
  crab(k) {
    const c = paint("#ff6b57", { c2: "#e24d43" }); k.ball(J.body, [0, 0.26, 0], [0.35, 0.2, 0.26], c, { seg: [22, 13] }); for (const s of BOTH) { k.rod(J.eyes, [0.1 * s, 0.4, 0.1], [0.11 * s, 0.55, 0.13], 0.025, c); k.ball(J.eyes, [0.11 * s, 0.59, 0.14], [0.065, 0.075, 0.06], paint(WHITE), { seg: [12, 9] }); k.ball(J.eyes, [0.105 * s, 0.6, 0.19], [0.032, 0.042, 0.02], paint(INK), { seg: [9, 7] }); k.limb(side(s, "arm"), [[0.3 * s, 0.28, 0.06], [0.45 * s, 0.34, 0.12], [0.45 * s, 0.46, 0.16]], [0.045, 0.05, 0.05], c, { seg: 8 }); for (const q of BOTH) k.ball(side(s, "arm"), [(0.45 + 0.055 * q) * s, 0.57, 0.17], [0.05, 0.1, 0.05], c, { rot: [0, 0, -0.35 * q * s], seg: [10, 7] }); for (let i = 0; i < 3; i++) k.limb(side(i % 2 ? s : -s, "foot"), [[0.26 * s, 0.2, -0.14 + i * 0.13], [0.4 * s, 0.16, -0.17 + i * 0.15], [0.43 * s, 0.02, -0.18 + i * 0.16]], [0.035, 0.032, 0.02], c, { seg: 7, fine: 2 }); }
    k.ball(J.mouth, [0, 0.27, 0.25], [0.07, 0.07, 0.02], paint("#7a1f35"), { seg: [14, 9], warp: (v) => { v.y = (v.y > 0 ? v.y * 0.12 : v.y) + 0.34 * v.x * v.x; } });
  },
  clock(k) { // an alarm clock
    const c = paint("#ff9f4a", { c2: "#f07f2c", r: 0.3 }); k.lathe(J.body, [0, 0.36, 0], [[0, 0.13], [0.24, 0.13], [0.31, 0.09], [0.31, -0.1], [0.24, -0.14], [0, -0.14]], c, { rot: [Math.PI / 2, 0, 0], seg: 28, crease: 0.9 }); k.lathe(J.body, [0, 0.36, 0], [[0, 0.142], [0.235, 0.142], [0.235, 0.12]], paint(WHITE), { rot: [Math.PI / 2, 0, 0], seg: 26, crease: 0.9 }); for (const s of BOTH) { k.ball(J.x1, [0.17 * s, 0.69, 0], [0.115, 0.085, 0.1], paint("#ffcf4a", { r: 0.2 }), { rot: [0, 0, -0.5 * s], seg: [14, 9], warp: (v) => { if (v.y < 0) v.y *= 0.15; } }); k.rod(side(s, "foot"), [0.15 * s, 0.14, 0], [0.22 * s, 0.03, 0], 0.045, c); } k.rod(J.x1, [0, 0.66, 0], [0, 0.77, 0], 0.022, c); k.ball(J.x1, [0, 0.79, 0], 0.045, c, { seg: [10, 7] }); face(k, [0, 0.38, 0.15], { wide: 0.085, size: 0.75, blush: "#ffc9a0" });
  },
  spoon(k) {
    const c = paint("#cfd8ea", { c2: "#a9b6d0", r: 0.15 }); k.ball(J.body, [0, 0.74, 0], [0.22, 0.27, 0.09], c, { seg: [22, 14] }); k.limb(J.body, [[0, 0.5, 0], [0, 0.3, 0], [0, 0.1, 0]], [0.055, 0.045, 0.06], c, { seg: 10 }); k.ball(J.body, [0, 0.07, 0], [0.13, 0.06, 0.12], c, { seg: [14, 8] }); face(k, [0, 0.77, 0.085], { wide: 0.085, size: 0.8, round: 1, blush: "#ffb3c0" }); for (const s of BOTH) { k.limb(side(s, "arm"), [[0.05 * s, 0.42, 0], [0.16 * s, 0.38, 0.02], [0.2 * s, 0.28, 0.05]], [0.026, 0.026, 0.032], c, { seg: 7 }); }
  },
  button(k) {
    const c = paint("#b07be8", { c2: "#8f5acb", r: 0.35 }); k.lathe(J.body, [0, 0.4, 0], [[0, 0.07], [0.24, 0.07], [0.27, 0.11], [0.34, 0.1], [0.36, 0.03], [0.34, -0.06], [0, -0.07]], c, { rot: [Math.PI / 2, 0, 0], seg: 30 }); for (const x of BOTH) k.ball(J.body, [0.07 * x, 0.55, 0.065], [0.035, 0.035, 0.012], paint("#5a3590"), { seg: [10, 6] }); k.limb(J.body, [[-0.07, 0.55, 0.075], [0, 0.56, 0.09], [0.07, 0.55, 0.075]], [0.014, 0.014, 0.014], paint("#ffd94a"), { seg: 6 }); face(k, [0, 0.4, 0.08], { wide: 0.1, size: 0.78 }); arms(k, [0.32, 0.38], "#8f5acb", "#b07be8", 0.028); feet(k, 0.13, "#8f5acb");
  },
  key(k) {
    const c = paint("#ffcf3a", { c2: "#f0ac1c", r: 0.2 }); k.ring(J.body, [0, 0.72, 0], 0.17, 0.07, c, { seg: [26, 10] }); k.ball(J.body, [0, 0.72, 0], [0.16, 0.16, 0.05], paint("#fff3c8"), { seg: [18, 11] }); k.rod(J.body, [0, 0.52, 0], [0, 0.1, 0], 0.052, c, { seg: 12 }); for (const [y, x] of [[0.16, 0.17], [0.3, 0.13]]) k.box(J.body, [x * 0.55, y, 0], [x, 0.075, 0.07], c, { bevel: 0.02 }); k.ball(J.body, [0, 0.06, 0], [0.1, 0.06, 0.1], c, { seg: [12, 7] }); face(k, [0, 0.74, 0.05], { wide: 0.07, size: 0.68 });
  },
  bee(k) {
    k.ball(J.body, [0, 0.4, -0.02], [0.25, 0.23, 0.32], paint("#ffd433"), { seg: [26, 18], shade: (_, v) => (Math.abs(((v.z + 0.06) * 5.2) % 1) > 0.56 && v.z < 0.12 ? "#3a2a3a" : null) }); k.cone(J.body, [0, 0.4, -0.33], 0.05, 0.12, paint("#3a2a3a"), { rot: [-Math.PI / 2, 0, 0], seg: 8 }); face(k, [0, 0.44, 0.275], { wide: 0.1, size: 0.8, round: 2.4, blush: "#ffae6a" }); for (const s of BOTH) { k.limb(J.body, [[0.06 * s, 0.6, 0.14], [0.11 * s, 0.73, 0.2]], [0.012, 0.012], paint("#3a2a3a"), { seg: 6 }); k.ball(J.body, [0.115 * s, 0.75, 0.21], 0.035, paint("#3a2a3a"), { seg: [9, 7] }); k.ball(side(s, "arm"), [0.27 * s, 0.66, -0.05], [0.2, 0.03, 0.12], paint("#e6f6ff", { r: 0.1 }), { rot: [0, 0.2 * s, 0.45 * s], seg: [14, 8] }); }
  },
  piggy(k) { // a money box
    const c = paint("#ff9dbb", { c2: "#f47fa4", r: 0.25 }); k.ball(J.body, [0, 0.36, 0], [0.3, 0.26, 0.34], c, { seg: [24, 16] }); k.box(J.body, [0, 0.61, -0.02], [0.16, 0.03, 0.035], paint("#8a3355")); k.lathe(J.body, [0, 0.35, 0.3], [[0, 0.1], [0.1, 0.1], [0.12, 0.06], [0.12, 0]], c, { rot: [Math.PI / 2, 0, 0], seg: 16 }); for (const s of BOTH) { k.ball(J.body, [0.04 * s, 0.35, 0.405], [0.018, 0.028, 0.01], paint("#8a3355"), { seg: [8, 6] }); k.limb(J.body, [[0.16 * s, 0.56, 0.12], [0.21 * s, 0.68, 0.16]], [0.07, 0.025], c, { seg: 8, flat: [1, 0.5] }); k.rod(side(s, "foot"), [0.15 * s, 0.2, 0.15], [0.15 * s, 0.05, 0.16], 0.065, c, { seg: 10 }); k.rod(side(-s, "foot"), [0.15 * s, 0.2, -0.17], [0.15 * s, 0.05, -0.17], 0.065, c, { seg: 10 }); } face(k, [0, 0.45, 0.305], { wide: 0.12, size: 0.72, round: 2.6, mouth: false }); k.ring(J.armL, [0, 0.42, -0.36], 0.05, 0.016, c, { rot: [0, 0.6, 0], seg: [14, 6] });
  },
  star(k) { // from the top of the tree
    const pts = Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * TAU, r = i % 2 ? 0.21 : 0.4; return [Math.sin(a) * r, 0.44 + Math.cos(a) * r]; }); k.slab(J.body, [0, 0, 0], pts, 0.2, paint("#ffd433", { c2: "#ffb81c", r: 0.25, g: 0.12 }), { bevel: 0.07 }); face(k, [0, 0.45, 0.105], { wide: 0.085, size: 0.8, blush: "#ff9f5a" });
  },
  marble(k) {
    k.ball(J.body, [0, 0.33, 0], 0.32, paint("#58c7e8", { c2: "#3a8fd6", r: 0.04 }), { seg: [26, 18], shade: (_, v) => (Math.sin(Math.atan2(v.x, v.z) * 2 + v.y * 9) > 0.72 ? "#ffffff" : Math.sin(Math.atan2(v.x, v.z) * 2 + v.y * 9) < -0.8 ? "#ff8fc0" : null) }); k.ball(J.body, [-0.13, 0.49, 0.235], [0.05, 0.06, 0.03], paint(WHITE, { g: 0.5 }), { rot: [-0.5, -0.5, 0.5], seg: [10, 7] }); face(k, [0, 0.35, 0.315], { wide: 0.1, size: 0.8, round: 1.7 });
  },
  host(k) { // who owns the house: a top hat with a moustache
    const c = paint("#4b3f66", { c2: "#372d50", r: 0.35 }); k.lathe(J.body, [0, 0, 0], [[0, 1.42], [0.42, 1.44], [0.47, 1.38], [0.4, 0.7], [0.43, 0.3], [0, 0.28]], c, { seg: 30, crease: 0.9 }); k.lathe(J.body, [0, 0, 0], [[0.42, 0.34], [0.7, 0.3], [0.76, 0.24], [0.7, 0.18], [0, 0.18]], c, { seg: 34, warp: (v) => { v.y += 0.16 * v.x * v.x; } }); k.lathe(J.body, [0, 0, 0], [[0.425, 0.56], [0.44, 0.55], [0.45, 0.36], [0.43, 0.34]], paint("#e5304a"), { seg: 30 });
    face(k, [0, 1.02, 0.42], { wide: 0.14, size: 1.15, round: 1, brow: 1, mouth: false }); for (const s of BOTH) k.limb(J.mouth, [[0, 0.8, 0.44], [0.16 * s, 0.77, 0.47], [0.3 * s, 0.82, 0.41], [0.36 * s, 0.93, 0.36]], [0.04, 0.062, 0.045, 0.015], paint("#2b2030"), { seg: 9 }); k.ring(J.eyes, [0.14, 1.02, 0.44], 0.115, 0.014, paint("#ffcf4a", { r: 0.2 }), { seg: [22, 6] }); feet(k, 0.2, "#2b2030");
  },
  lemon(k) { // small, and sour about it
    k.ball(J.body, [0, 0.32, 0], [0.3, 0.27, 0.27], paint("#ffe14a", { c2: "#f3c52a" }), { seg: [22, 15], warp: (v) => { v.x += 0.22 * Math.sign(v.x) * Math.max(0, Math.abs(v.x) - 0.82) * 4; } }); face(k, [0, 0.35, 0.262], { wide: 0.095, size: 0.85, round: 1.6, brow: -1.4 }); k.ball(J.x1, [0.07, 0.6, 0], [0.12, 0.025, 0.07], paint("#6cbf4f"), { rot: [0, 0, 0.4], seg: [12, 7] }); feet(k, 0.12, "#f3c52a");
  },
};

// --- How each is put together and moves ---------------------------------------------------------------------------------------
// move: hop, flip, roll, slide, inch, waddle, twirl, float. soft: how much it wobbles, 0 stiff to 1 jelly.
// high: how high it jumps. pace: seconds for one tile
const at = (mid, eyes, mouth, arm, foot, x1, x2 = x1, x3 = x2, parent = {}) => ({ root: [0, 0, 0], spin: [0, mid, 0], body: [0, 0, 0], eyes, mouth, armL: arm, armR: [-arm[0], arm[1], arm[2]], footL: foot, footR: [-foot[0], foot[1], foot[2]], x1, x2, x3, parent });
const DOG = { eyes: "x1", mouth: "x1", x2: "x1", x3: "x1" };
export const GUESTS = {
  banana: { move: "hop", soft: 0.5, high: 0.62, pace: 0.4, twist: 0.5, joints: at(0.8, [-0.08, 1.27, 0.2], [-0.08, 1.155, 0.25], [0.27, 0.62, 0], [0.15, 0.1, 0], [0.25, 1.02, 0], [-0.3, 1.02, 0], [0, 1, 0], { x2: "body" }) },
  ice: { move: "slide", foot: 0.44, soft: 0.05, high: 0.6, pace: 0.3, joints: at(0.5, [0, 0.58, 0.45], [0, 0.465, 0.46], [0.4, 0.5, 0], [0.2, 0, 0], [0.05, 0.95, 0]) },
  toast: { move: "flip", soft: 0.2, high: 1.05, pace: 0.46, joints: at(0.72, [0, 0.82, 0.19], [0, 0.705, 0.19], [0.46, 0.55, 0], [0.2, 0.1, 0], [0.14, 1.27, 0]) },
  egg: { move: "roll", soft: 0.25, high: 0.16, pace: 0.34, joints: at(0.62, [0, 0.76, 0.44], [0, 0.645, 0.45], [0.43, 0.6, 0], [0.17, 0.1, 0], [0, 1.2, 0]) },
  cactus: { move: "hop", foot: 0.24, soft: 0.12, high: 0.5, pace: 0.36, tilt: 0.24, joints: at(0.6, [0, 0.98, 0.31], [0, 0.865, 0.32], [0.24, 0.82, 0], [0.2, 0, 0], [0, 1.46, 0]) },
  sock: { move: "inch", soft: 0.6, high: 0, pace: 0.44, joints: at(0.6, [0, 1.44, 0.14], [0, 0.8, 0.18], [0.2, 0.6, 0], [0.2, 0, 0], [0, 0.45, -0.03], [0, 0.9, -0.05]) },
  boba: { move: "waddle", soft: 0.35, high: 0.1, pace: 0.36, joints: at(0.6, [0, 0.74, 0.43], [0, 0.625, 0.43], [0.42, 0.62, 0], [0.17, 0.1, 0], [0.1, 1.12, -0.05]) },
  bao: { move: "hop", foot: 0.3, soft: 0.85, high: 0.5, pace: 0.42, joints: at(0.45, [0, 0.44, 0.61], [0, 0.325, 0.63], [0.58, 0.44, 0], [0.24, 0.1, 0.1], [0, 0.9, 0]) },
  roll: { move: "twirl", soft: 0.2, high: 0.12, pace: 0.32, joints: at(0.55, [0, 0.66, 0.48], [0, 0.545, 0.49], [0.47, 0.56, 0], [0.18, 0.1, 0], [-0.36, 0.95, -0.36], [-0.5, 0.5, -0.38]) },
  balloon: { move: "float", soft: 0.5, high: 0, pace: 0.38, hover: 0.42, joints: at(0.9, [0.02, 0.98, 0.48], [0.02, 0.865, 0.49], [0.4, 0.9, 0], [0.2, 0, 0], [0, 0.3, 0], [0, 0.0, 0], [0, -0.18, 0]) },
  duck: { move: "waddle", soft: 0.3, high: 0.08, pace: 0.34, joints: at(0.5, [0, 1.02, 0.42], [0, 0.875, 0.36], [0.42, 0.6, -0.02], [0.17, 0.12, 0.02], [0, 1.25, 0.1]) },
  pudding: { move: "hop", foot: 0.3, soft: 1, high: 0.42, pace: 0.42, joints: at(0.45, [0, 0.45, 0.52], [0, 0.335, 0.54], [0.4, 0.5, 0], [0.2, 0, 0], [0, 0.9, 0]) },
};
export const HOST = { move: "hop", soft: 0.4, high: 0.7, pace: 0.34, tilt: 0.2, joints: at(0.7, [0, 1.02, 0.42], [0, 0.8, 0.44], [0.5, 0.6, 0], [0.2, 0.1, 0], [0, 1.4, 0]) };
export const ALLIES = {
  happy: { move: "trot", soft: 0.3, high: 0.1, pace: 0.34, wag: 14, joints: at(0.33, [0, 0.82, 0.4], [0, 0.6, 0.4], [0, 0.44, -0.36], [0.11, 0.26, 0.0], [0, 0.56, 0.14], [0.17, 0.95, 0.16], [-0.17, 0.95, 0.16], DOG) },
  malou: { move: "trot", soft: 0.35, high: 0.14, pace: 0.34, wag: 17, size: 0.92, joints: at(0.33, [0, 0.77, 0.36], [0, 0.6, 0.4], [0, 0.42, -0.3], [0.1, 0.26, 0.0], [0, 0.54, 0.12], [0.16, 0.85, 0.13], [-0.16, 0.85, 0.13], DOG) },
  wick: { move: "hop", soft: 0.4, high: 0.35, pace: 0.34, joints: at(0.35, [0, 0.45, 0.22], [0, 0.35, 0.22], [0.2, 0.4, 0], [0.1, 0, 0], [0, 0.74, 0]) },
  cherry: { move: "hop", soft: 0.7, high: 0.4, pace: 0.34, twist: 0.6, joints: at(0.3, [0, 0.28, 0.2], [0, 0.1, 0], [0.2, 0.3, 0], [0.1, 0, 0], [0, 0.6, 0]) },
  sushi: { move: "hop", foot: 0.25, soft: 0.9, high: 0.3, pace: 0.36, joints: at(0.3, [0, 0.29, 0.4], [0, 0.19, 0.4], [0.2, 0.3, 0], [0.1, 0, 0], [0, 0.4, 0]) },
  pot: { move: "waddle", soft: 0.3, high: 0.1, pace: 0.34, joints: at(0.3, [0, 0.33, 0.3], [0, 0.23, 0.32], [0.3, 0.3, 0], [0.13, 0.08, 0], [0, 0.56, 0]) },
  crab: { move: "trot", soft: 0.3, high: 0.1, pace: 0.34, joints: at(0.25, [0, 0.42, 0.1], [0, 0.27, 0.25], [0.3, 0.28, 0.06], [0.28, 0.18, 0], [0, 0.4, 0]) },
  clock: { move: "hop", soft: 0.3, high: 0.35, pace: 0.32, foot: 0.15, joints: at(0.36, [0, 0.38, 0.14], [0, 0.28, 0.15], [0.3, 0.36, 0], [0.16, 0.14, 0], [0, 0.62, 0]) },
  spoon: { move: "hop", soft: 0.35, high: 0.4, pace: 0.32, tilt: 0.2, joints: at(0.4, [0, 0.77, 0.08], [0, 0.67, 0.09], [0.05, 0.42, 0], [0.1, 0, 0], [0, 0.9, 0]) },
  button: { move: "waddle", soft: 0.25, high: 0.1, pace: 0.32, joints: at(0.4, [0, 0.4, 0.08], [0, 0.3, 0.085], [0.32, 0.38, 0], [0.13, 0.08, 0], [0, 0.7, 0]) },
  key: { move: "hop", soft: 0.2, high: 0.4, pace: 0.32, twist: 0.6, joints: at(0.4, [0, 0.74, 0.05], [0, 0.64, 0.05], [0.1, 0.4, 0], [0.1, 0, 0], [0, 0.9, 0]) },
  bee: { move: "float", soft: 0.5, high: 0, pace: 0.32, hover: 0.5, flutter: 1, joints: at(0.4, [0, 0.44, 0.26], [0, 0.34, 0.28], [0.1, 0.58, -0.04], [0.1, 0, 0], [0, 0.7, 0]) },
  piggy: { move: "trot", soft: 0.4, high: 0.1, pace: 0.34, wag: 9, joints: at(0.36, [0, 0.45, 0.3], [0, 0.3, 0.3], [0, 0.42, -0.34], [0.15, 0.2, 0], [0, 0.6, 0]) },
  star: { move: "twirl", soft: 0.3, high: 0.12, pace: 0.32, joints: at(0.44, [0, 0.45, 0.1], [0, 0.35, 0.11], [0.2, 0.4, 0], [0.1, 0, 0], [0, 0.8, 0]) },
  marble: { move: "roll", soft: 0.1, high: 0.1, pace: 0.34, joints: at(0.33, [0, 0.35, 0.3], [0, 0.25, 0.31], [0.2, 0.3, 0], [0.1, 0, 0], [0, 0.6, 0]) },
  lemon: { move: "roll", soft: 0.3, high: 0.2, pace: 0.34, joints: at(0.32, [0, 0.35, 0.25], [0, 0.24, 0.26], [0.2, 0.3, 0], [0.12, 0.08, 0], [0.03, 0.57, 0]) },
};

let water; const drop = () => (water ??= (() => { const k = new Clay(1); k.ball(0, [0, 0, 0], [0.036, 0.05, 0.03], paint("#6cc6ff", { r: 0.05, g: 0.25 }), { seg: [12, 10], warp: (v) => { if (v.y > 0) { const w = 1 - 0.75 * v.y; v.x *= w; v.z *= w; v.y *= 1.35; } } }); return k.geometry(); })());
const made = new Map();
function model(kind) { // each is modelled once
  if (!made.has(kind)) { const k = new Clay(1); BUILD[kind](k); k.hollow(0.06, 0.45); made.set(kind, k.geometry({ skinned: true })); }
  return made.get(kind);
}
// Something on a spring: pulls itself to where it should be, and goes a little too far
export class Spring { constructor(v = 0, stiff = 200, slow = 12) { Object.assign(this, { v, d: 0, stiff, slow }); } to(goal, dt) { const n = Math.max(1, Math.ceil(dt / 0.012)), h = dt / n; for (let i = 0; i < n; i++) { this.d += ((goal - this.v) * this.stiff - this.d * this.slow) * h; this.v += this.d * h; } return this.v; } }

export class Guest {
  constructor(kind) {
    const about = GUESTS[kind] ?? ALLIES[kind] ?? HOST, home = about.joints, bones = NAMES.map((n) => Object.assign(new Bone(), { name: n })), parent = (n) => home.parent?.[n] ?? PARENT[n], soft = about.soft;
    NAMES.forEach((n, i) => { const p = parent(n), from = p ? home[p] : [0, 0, 0]; bones[i].position.set(home[n][0] - from[0], home[n][1] - from[1], home[n][2] - from[2]); if (p) bones[J[p]].add(bones[i]); });
    const mesh = new SkinnedMesh(model(kind), clay({ rim: "#ffffff", rimMuch: 0.14 })); mesh.add(bones[0]); mesh.updateMatrixWorld(true); mesh.bind(new Skeleton(bones)); mesh.boundingSphere = new Sphere(new Vector3(0, 0.8, 0), 2.2); mesh.scale.setScalar(about.size ?? 1);
    Object.assign(this, { kind, about, bones, home, mesh, group: new Group(), act: "idle", since: 0, t: Math.random() * 20, blink: 1 + Math.random() * 3, fidget: 2 + Math.random() * 5, spun: 0, foot: 0,
      tall: new Spring(1, 330 - soft * 130, 24 - soft * 17), pitch: new Spring(0, 150, 13 - soft * 5), tip: new Spring(0, 150, 12 - soft * 5), turn: new Spring(0, 120, 15), loose: new Spring(0, 95, 6), loose2: new Spring(0, 70, 5), arms: new Spring(0, 130, 11), mouth: new Spring(0.25, 200, 18), eyeY: bones[J.eyes].position.y });
    this.group.add(mesh); this.tick(0);
  }
  play(act) { if (act !== this.act) { this.act = act; this.since = 0; } }
  land(hard = 1) { this.tall.d -= (1.6 + this.about.soft * 2.6) * hard; this.arms.d += 3 * hard; this.loose.d += 5 * hard; if (this.about.twist) this.tip.d += (Math.random() - 0.5) * 3; }
  // Moving about freely, not from tile to tile, as allies do. Gives how high off the ground it is now
  roam(dt, speed, push) {
    const { move, pace, high } = this.about, hops = move === "hop" || move === "flip"; let how = {}, up = 0; this.going = speed > 0.6 || (this.going && speed > 0.25);
    if (hops) { if (this.going || this.step > 0) { const was = this.step ?? 0; this.step = was + dt / (pace + 0.08); if (this.step >= 1) { this.land(0.8); this.odd = (this.odd ?? 0) + 1; this.step = this.going ? this.step - 1 : 0; } const q = this.step; if (q > 0) { how = q < 0.16 ? { kind: "crouch", u: q / 0.16, n: this.odd } : { kind: "air", u: (q - 0.16) / 0.84, n: this.odd }; if (q >= 0.16) up = 4 * high * how.u * (1 - how.u); } } }
    else if (this.going) { this.step = ((this.step ?? 0) + dt / pace) % 1; how = { kind: "go", u: this.step, speed }; }
    this.tick(dt, { ...how, speed, push }); return up;
  }
  // kind, u, n: which part of a step this is. kind: crouch, air or go. u: how far through it, 0 to 1. n: which step
  //    speed: over the floor. push: [sideways, forwards], how hard it is being sped up
  tick(dt, { kind = null, u = 0, n = 0, speed = 0, push = [0, 0] } = {}) {
    this.t += dt; this.since += dt;
    const { about, act, since, t } = this, { move, soft } = about, B = (k) => this.bones[J[k]], home = this.home, s = Math.sin, go = kind !== null;
    let tall = 1 + 0.018 * s(t * 2.3), pitch = 0, tip = 0, lift = about.hover ? about.hover + 0.07 * s(t * 1.8) : 0, arms = 0.06 * s(t * 2.3), mouth = 0.5, spin = [0, 0, 0], yaw = 0, step = [0, 0], tuck = 1, shake = 0, wide = 1, sad = 0;
    pitch -= keep(push[1], -14, 14) * 0.016; tip += keep(push[0], -14, 14) * 0.016;
    if (go) {
      const swing = s(u * Math.PI), odd = n % 2 ? 1 : -1;
      if (move === "hop" || move === "flip") { if (kind === "crouch") { tall = 1 - (0.2 + soft * 0.14) * u; arms = -0.5 * u; } else { tall = 1 + (0.1 + soft * 0.1) * Math.cos(u * Math.PI) * (u < 0.5 ? 1 : 0.3) + 0.04; arms = 1.5 * swing; tip += (about.tilt ?? 0) * odd * swing; yaw = (about.twist ?? 0) * odd * swing; pitch += 0.2 * Math.cos(u * Math.PI); mouth = 0.95; if (move === "flip") { spin[0] = TAU * smooth(0.06, 0.94, u); if (u > 0.06 && u < 0.86) tuck = 0; } } }
      if (move === "slide") { pitch += -0.1; yaw = 0; arms = 1; if (kind === "air") tall = 1.08; }
      if (move === "roll") { this.spun += (speed * dt) / 0.55; spin[0] = this.spun; tuck = 0; }
      if (move === "twirl") { this.spun += speed * dt * 2.2; spin[1] = this.spun; arms = 1.2; tuck = 0; }
      if (move === "inch") { const out = s(u * Math.PI); pitch = 0.62 * out; tall = 1 + 0.26 * s(u * Math.PI * 0.9) - 0.24 * smooth(0.7, 1, u); this.reach = out; }
      if (move === "float") { pitch += 0.26; tall = 1 + 0.03 * s(t * 9); }
      if (move === "waddle" || move === "trot") { this.foot += dt * (move === "trot" ? 17 : 15) * keep(speed / 5, 0.6, 1.2); const q = this.foot; step = [Math.max(0, s(q)), Math.max(0, -s(q))]; tip += (move === "trot" ? 0.04 : 0.2) * s(q); lift += (move === "trot" ? 0.07 : 0.05) * Math.abs(s(q)); pitch += 0.1; arms = 0.5 + 0.3 * s(q * 2); tall = 1 + 0.05 * s(q * 2); }
    } else if (move === "roll" || move === "twirl") { const left = this.spun % TAU, home2 = left > Math.PI ? TAU : 0; this.spun = left + (home2 - left) * Math.min(1, dt * 9); if (Math.abs(home2 - this.spun) < 0.01) this.spun = 0; spin[move === "roll" ? 0 : 1] = this.spun; }
    // What else they can be doing
    if (act === "idle" && !go && !this.quiet) {
      this.fidget -= dt; const f = this.fidget; if (f < -0.9) this.fidget = 3 + Math.random() * 6; else if (f < 0) { const q = -f / 0.9, w = this.whim ??= ["look", "bob", "shake"][Math.floor(Math.random() * 3)]; if (w === "look") yaw = 0.6 * s(q * TAU); else if (w === "bob") { tall += 0.13 * s(q * TAU * 2); lift += 0.12 * Math.max(0, s(q * TAU * 2)); } else shake = 0.13 * s(q * 40) * (1 - q); } else this.whim = null;
    } else if (act === "crouch") { tall = 0.68; arms = -0.5; mouth = 0.15; }
    else if (act === "jump") { const q = Math.min(1, since / 0.42); lift += 0.85 * s(q * Math.PI); tall = 1 + 0.2 * Math.cos(q * Math.PI); arms = 2.3; mouth = 1; if (q === 1) { this.land(1); this.play("idle"); } }
    else if (act === "cheer") { const q = (since * 2.1) % 1, n2 = Math.floor(since * 2.1); lift += 0.5 * s(q * Math.PI); tall = q < 0.12 ? 0.82 : 1.06; arms = 2.4 + 0.3 * s(since * 20); mouth = 1.1; if (n2 % 2) spin[1] += TAU * smooth(0.1, 0.9, q); if (q < (this.was ?? 0)) this.land(0.7); this.was = q; }
    else if (act === "sad") { // the head hangs, the arms go limp, a long sigh, a slow shake of the head, and a tear
      const q = smooth(0.1, 0.9, since), c = (since % 2.8) / 2.8, sigh = smooth(0, 0.2, c) * (1 - smooth(0.24, 0.72, c)), sniff = c > 0.78 && c < 0.94 ? Math.abs(s((c - 0.78) * 39)) : 0; sad = q;
      tall = 1 - 0.05 * q + (0.085 * sigh + 0.03 * sniff) * q; pitch += (0.36 - 0.2 * sigh) * q; arms = (-0.34 + 0.16 * sigh) * q; mouth = 0.62; yaw += 0.26 * s(since * 1.9) * q * smooth(0.6, 1.4, since); tip += 0.05 * s(since * 0.95) * q; if (about.hover) lift -= about.hover * 0.55 * q;
    }
    else if (act === "hurt") { const q = Math.max(0, 1 - since * 1.4); shake = 0.3 * q * s(since * 34); lift += 0.4 * s(Math.min(1, since / 0.4) * Math.PI); mouth = 1.1; arms = 1.9 * q; if (since > 0.8) this.play("idle"); }
    const y = this.tall.to(tall, dt), fat = 1 / Math.sqrt(Math.max(0.3, y));
    B("root").rotation.y = this.turn.to(yaw, dt); this.pitch.to(pitch, dt); this.tip.to(tip, dt);
    B("root").position.y = lift + (about.foot ?? 0.1) * (Math.abs(s(this.pitch.v)) + Math.abs(s(this.tip.v))); // leaning goes over the edge of the foot, not into the floor
    B("spin").rotation.set(spin[0], spin[1], spin[2]); B("body").scale.set(fat * wide, Math.max(0.3, y), fat * wide); B("body").rotation.set(this.pitch.v, 0, this.tip.v + shake);
    // Blinking, and the mouth
    this.blink -= dt; if (this.blink < -0.13) this.blink = 1.5 + Math.random() * 3.5; const shut = act === "cheer" ? 0.55 : 1 - 0.34 * sad; B("eyes").scale.set(1, this.blink < 0 ? 0.08 : shut, 1); B("eyes").position.y = this.eyeY - 0.03 * sad; B("mouth").scale.set(1 - 0.25 * sad, Math.max(0.1, this.mouth.to(mouth, dt)), 1); B("mouth").rotation.z = sad > 0.3 ? Math.PI : 0;
    if (sad > 0.5) { if (!this.tear) { this.tear = new Mesh(drop(), clay({ rim: "#ffffff", rimMuch: 0.4 })); B("body").add(this.tear); } const c = ((since - 0.9) % 2.1) / 2.1, [ex, ey, ez] = home.eyes; this.tear.visible = c > 0; const fall = c < 0.55 ? 0.22 * smooth(0.1, 0.55, c) : 0.22 + 2.6 * (c - 0.55) ** 2; this.tear.position.set(ex + (Math.floor((since - 0.9) / 2.1) % 2 ? -0.14 : 0.14), ey - 0.07 - fall, ez + 0.05 + fall * 0.12); this.tear.scale.setScalar(Math.max(0.01, 1.25 * smooth(0, 0.3, c) * (1 - smooth(0.82, 1, c)))); } else if (this.tear) this.tear.visible = false;
    // Arms, feet and loose bits that lag behind
    const a = this.arms.to(arms, dt), l = this.loose.to(push[1] * 0.02 + (this.pitch.v * -0.8) + this.tall.d * 0.02, dt), l2 = this.loose2.to(l * 1.3, dt), sideways = this.tip.v * -0.9;
    if (about.wag) { B("armL").rotation.set(0.9 * sad, 0.5 * s(t * about.wag) * (1 - sad), 0); B("x1").rotation.set(-this.pitch.v * 0.7 + 0.04 * s(t * 1.7) + l * 0.3, 0.25 * s(t * 0.7) * (go ? 0 : 1), 0.06 * s(t * 1.1) + sideways * 0.4); B("x2").rotation.set(l * 0.9, 0, -Math.abs(l) * 0.5 + 0.04 * s(t * 3) - 0.55 * sad); B("x3").rotation.set(l * 0.9, 0, Math.abs(l) * 0.5 - 0.04 * s(t * 3) + 0.55 * sad); if (sad) B("x1").rotation.x += 0.3 * sad; }
    else {
      const buzz = about.flutter ? 0.5 * s(t * 55) : 0; B("armL").rotation.set(0, 0, a + buzz); B("armR").rotation.set(0, 0, -a - buzz);
      if (move === "inch") { const r = go ? this.reach : 0; B("x1").rotation.set(0.35 * r + l * 0.5, 0.12 * s(t * 0.9) * (1 - r), 0); B("x2").rotation.set(-0.75 * r + 0.07 * s(t * 1.9) + l * 0.6, 0.35 * s(t * 0.6) * (1 - r), 0.1 * s(t * 1.3)); }
      else if (about.hover) { B("x1").rotation.set(l * 0.8 - 0.5 * (go ? 1 : 0), 0, 0.2 * s(t * 2.1)); B("x2").rotation.set(l2 * 0.8, 0, 0.35 * s(t * 2.1 - 0.9)); B("x3").rotation.set(l2, 0, 0.4 * s(t * 2.1 - 1.8)); }
      else { B("x1").rotation.set(l, 0, sideways + 0.03 * s(t * 2)); B("x2").rotation.set(l2, 0, (home.parent?.x2 ? 1 : 0.6) * sideways); B("x3").rotation.set(l2, 0, 0); if (this.kind === "banana") { const f = 0.25 * (1 - y) * 2 + 0.12 * l; B("x1").rotation.set(0, 0, f); B("x2").rotation.set(0, 0, -f); } }
    }
    for (const [i, q] of [[0, "footL"], [1, "footR"]]) { const b = B(q), up = kind === "air" ? 0.5 * s(u * Math.PI) : step[i]; b.position.set(home[q][0], home[q][1] + (about.wag ? 0 : up * 0.13), home[q][2] + (about.wag ? 0 : up * 0.1)); b.rotation.x = about.wag ? (go ? 0.75 * s(this.foot + i * Math.PI) : 0) : up * 0.5; b.scale.setScalar(Math.max(0.01, (this.tuck = (this.tuck ?? 1) + (tuck - (this.tuck ?? 1)) * Math.min(1, dt * 18)))); }
  }
}
