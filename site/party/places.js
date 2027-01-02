// What the boards stand on: a table seen by someone very small. Each gives what stands still, and what moves.
// Everything that stands still is one mesh. Where the tiles are is in boards.js.
import { BufferAttribute, BufferGeometry, Group, Mesh, MeshLambertMaterial, Vector3 } from "./three.js";
import { Clay, clay, paint } from "./kit.js";
import { groundOf, trayTop } from "./paper.js";

export const CREAM = "#fff7e6";
const TAU = Math.PI * 2;
export const oblong = (w, d, r, n = 8) => [[1, 1], [-1, 1], [-1, -1], [1, -1]].flatMap(([sx, sz], c) => Array.from({ length: n + 1 }, (_, i) => { const a = (c + i / n) * (Math.PI / 2); return [sx * (w / 2 - r) + Math.cos(a) * r, sz * (d / 2 - r) + Math.sin(a) * r]; }));
// A flat shape with a picture over it. pts: its edge, [x, z]. size: how much the picture covers
export function flat(pts, [W, D], map) {
  const pos = [0, 0, 0], uv = [0.5, 0.5], nor = [0, 1, 0], idx = [], n = pts.length;
  pts.forEach(([x, z], i) => { pos.push(x, 0, z); uv.push(0.5 + x / W, 0.5 - z / D); nor.push(0, 1, 0); idx.push(0, ((i + 1) % n) + 1, i + 1); });
  const g = new BufferGeometry(); for (const [name, list, k] of [["position", pos, 3], ["normal", nor, 3], ["uv", uv, 2]]) g.setAttribute(name, new BufferAttribute(new Float32Array(list), k)); g.setIndex(idx);
  const m = new Mesh(g, new MeshLambertMaterial({ map })); m.receiveShadow = true; return m;
}
// --- What is on the table: big, round and plain ------------------------------------------------------------------------------
function pancakes(k, x, z) {
  const cake = paint("#f0b25a", { c2: "#d98f3c" }); k.lathe(0, [x, 0, z], [[0, 0.12], [1.5, 0.14], [1.85, 0.24], [1.9, 0.18], [1.4, 0.02], [0, 0.02]], paint(CREAM, { r: 0.4 }), { seg: 36, crease: 0.9 });
  [[0.02, 0.01], [-0.05, 0.04], [0.06, -0.03], [-0.02, 0.02]].forEach(([dx, dz], i) => k.ball(0, [x + dx, 0.3 + i * 0.27, z + dz], [1.32 - i * 0.03, 0.17, 1.32 - i * 0.03], cake, { seg: [32, 10], warp: (v) => { const r = Math.hypot(v.x, v.z); if (r > 0.01) { const s = Math.min(1, r * 1.25) / r; v.x *= s; v.z *= s; } } }));
  k.ball(0, [x, 1.28, z], [0.95, 0.06, 0.9], paint("#a8541e", { r: 0.15 }), { seg: [28, 8], warp: (v) => { const a = Math.atan2(v.x, v.z), w = 1 + 0.16 * Math.sin(a * 5); v.x *= w; v.z *= w; } }); for (const a of [0.4, 2.2, 4.4]) k.limb(0, [[x + Math.sin(a) * 1.02, 1.27, z + Math.cos(a) * 1.02], [x + Math.sin(a) * 1.33, 1.1, z + Math.cos(a) * 1.33], [x + Math.sin(a) * 1.36, 0.72, z + Math.cos(a) * 1.36]], [0.11, 0.1, 0.13], paint("#a8541e", { r: 0.15 }), { seg: 10 });
  k.box(0, [x, 1.43, z], [0.56, 0.24, 0.52], paint("#ffe86a", { r: 0.3 }), { rot: [0, 0.5, 0], bevel: 0.06 });
}
function teacup(k, x, z) {
  const china = paint("#ff7d8c", { c2: "#ef6175", r: 0.25 }); k.lathe(0, [x, 0, z], [[0, 0.1], [1.2, 0.12], [1.7, 0.26], [1.74, 0.2], [1.2, 0.02], [0, 0.02]], paint(CREAM, { r: 0.35 }), { seg: 34, crease: 0.9 });
  k.lathe(0, [x, 0, z], [[0.98, 1.24], [1.08, 1.3], [1.14, 1.24], [1.06, 0.72], [0.74, 0.26], [0.55, 0.12], [0, 0.12]], china, { seg: 34 }); k.lathe(0, [x, 0, z], [[0, 1.12], [1.07, 1.12], [1.04, 1.0], [0, 1.0]], paint("#b5713a", { r: 0.15 }), { seg: 28, crease: 0.9 }); k.ring(0, [x + 1.2, 0.78, z], 0.34, 0.1, china, { seg: [22, 10] });
}
function shaker(k, x, z, colour, cap, s = 1) { k.at([x, 0, z], [0, 0, 0], s, () => { k.lathe(0, [0, 0, 0], [[0, 1.66], [0.3, 1.62], [0.46, 1.42], [0.48, 1.24]], paint(cap, { r: 0.35 }), { seg: 24, crease: 1.1 }); k.lathe(0, [0, 0, 0], [[0.46, 1.25], [0.5, 1.1], [0.64, 0.16], [0.6, 0.02], [0, 0.02]], paint(colour, { r: 0.4 }), { seg: 24 }); for (const [dx, dz] of [[0, 0.02], [0.15, 0.08], [-0.15, 0.08]]) k.ball(0, [dx, 1.64 - Math.abs(dx) * 0.14, dz + 0.1], [0.04, 0.02, 0.04], paint("#4a4060"), { seg: [8, 5] }); }); }
function jam(k, x, z) {
  k.lathe(0, [x, 0, z], [[0.85, 1.3], [1.06, 1.14], [1.08, 0.2], [0.98, 0.04], [0, 0.02]], paint("#e5304a", { c2: "#b81f3c", r: 0.1 }), { seg: 30 }); k.lathe(0, [x, 0, z], [[0, 1.68], [0.92, 1.68], [1.0, 1.6], [1.0, 1.3], [0.86, 1.28]], paint("#fff1da"), { seg: 30, crease: 0.8 }); k.lathe(0, [x, 0, z], [[1.085, 0.92], [1.1, 0.9], [1.1, 0.42], [1.085, 0.4]], paint(CREAM), { seg: 30 });
  k.ball(0, [x, 0.66, z + 1.09], [0.19, 0.2, 0.05], paint("#e5304a"), { seg: [14, 9], warp: (v) => { v.x *= 1 + 0.3 * v.y; } }); k.ball(0, [x, 0.86, z + 1.1], [0.13, 0.05, 0.05], paint("#4fae5c"), { seg: [10, 6] });
}
function candle(k, x, z) { k.lathe(0, [x, 0, z], [[0, 0.16], [0.7, 0.2], [0.78, 0.12], [0.6, 0.02], [0, 0.02]], paint("#ffcf4a", { r: 0.35 }), { seg: 24, crease: 0.9 }); k.lathe(0, [x, 0, z], [[0, 1.5], [0.3, 1.5], [0.36, 1.42], [0.37, 0.16]], paint(CREAM), { seg: 20 }); k.rod(0, [x, 1.5, z], [x, 1.64, z], 0.025, paint("#4a4060"), { seg: 6 }); k.lathe(0, [x, 1.6, z], [[0, 0.5], [0.08, 0.28], [0.15, 0.12], [0.1, 0.02], [0, 0]], paint("#ffb52e", { g: 0.9 }), { seg: 14 }); }
function books(k, tiles) {
  const C = ["#f0606a", "#4a8fe8", "#ffc23e", "#57bb7a", "#a87be0"]; let q = 0;
  for (const [i, [x, y, z]] of tiles.entries()) for (let h = 0; h < Math.round(y / 0.5); h++) { const turn = [0.5, 0, 0.03, -0.04, 0.04, -0.03, 0, -0.5][i] + (h % 2 ? 0.05 : -0.03) * (i % 2 ? 1 : -1); k.at([x, h * 0.5, z], [0, turn, 0], 1, () => { const c = paint(C[(q++ * 2 + i) % 5], { r: 0.6 }); k.box(0, [0, 0.25, 0.05], [1.9, 0.36, 1.84], paint(CREAM), { bevel: 0.02 }); for (const up of [0.055, 0.445]) k.box(0, [0, up, 0], [2.06, 0.11, 2.04], c, { bevel: 0.035 }); k.box(0, [0, 0.25, -0.97], [2.06, 0.5, 0.11], c, { bevel: 0.035 }); }); }
}
function cake(k) { k.lathe(0, [2.05, 0, 0], [[0, 1.02], [0.66, 1.02], [0.78, 0.95], [0.8, 0.8]], paint(CREAM), { seg: 56, warp: (v) => { if (v.y < 0.9) v.y -= 0.09 * (1 + Math.sin(Math.atan2(v.x, v.z) * 7)); } }); k.lathe(0, [2.05, 0, 0], [[0.77, 0.92], [0.77, 0.04], [0, 0.02]], paint("#ff9ab5", { c2: "#f57f9f" }), { seg: 30 }); k.ball(0, [2.05, 1.18, 0], 0.19, paint("#e5304a", { r: 0.1 }), { seg: [14, 10] }); k.limb(0, [[2.05, 1.34, 0], [2.1, 1.5, 0], [2.22, 1.56, 0]], [0.02, 0.02, 0.024], paint("#4f8a3a"), { seg: 6 }); }

// --- The Dinner Table ---------------------------------------------------------------------------------------------------------
function table(board) {
  const group = new Group(), [W, D] = board.size, [cx, cz] = board.centre, k = new Clay(0.8), r = board.tray, edge = oblong(W, D, 2.2);
  k.at([cx, -0.44, cz], [-Math.PI / 2, 0, 0], 1, () => k.slab(0, [0, 0, 0], oblong(W + 0.7, D + 0.7, 2.5), 0.84, paint("#c98049", { r: 0.55 }), { bevel: 0.16 })); // the wood shows round the cloth
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.lathe(0, [cx + sx * (W / 2 - 1.9), 0, cz + sz * (D / 2 - 1.9)], [[0.9, -0.8], [0.62, -5.4], [0, -5.5]], paint("#a8633a"), { seg: 14 });
  pancakes(k, -5.1, 3.05); teacup(k, 5.1, 3.05); shaker(k, -5.75, -3.0, "#7fb6f5", "#eef4ff"); shaker(k, -4.3, -3.35, "#ff9f6b", "#fff1da", 0.9); jam(k, 5.1, -3.05);
  candle(k, -9.35, -8.6); k.lathe(0, [9.35, 0, -8.6], [[0, 0.62], [0.5, 0.64], [0.6, 0.6], [0.44, 0.02], [0, 0.02]], paint("#ff9f6b"), { seg: 20, crease: 0.9 }); for (let i = 0; i < 6; i++) { const a = i * 1.05; k.ball(0, [9.35 + Math.sin(a) * 0.36, 0.95 + (i % 2) * 0.22, -8.6 + Math.cos(a) * 0.36], [0.28, 0.42, 0.28], paint("#57bb62", { c2: "#3d9c52" }), { rot: [Math.cos(a) * 0.55, 0, -Math.sin(a) * 0.55], seg: [12, 9] }); }
  books(k, Array.from({ length: 8 }, (_, i) => board.nodes[`b${i + 1}`].at));
  const still = new Mesh(k.hollow(0.2, 0.55).geometry(), clay({ rimMuch: 0.12 })); still.castShadow = still.receiveShadow = true; group.add(still);
  const cloth = flat(edge, [W, D], groundOf(board, [["g0", "s1", [0, 0, 0]], ["g14", "n1", [0, 0, 0]], ["g7", "w1", "w2", [0, 0, 0]], ["g21", "e1", "e2", [0, 0, 0]], ["g10", "b1"], ["b8", "g18"]])); cloth.position.set(cx, 0.004, cz); group.add(cloth);
  // The tray turns about its middle
  const tray = new Group(), t = new Clay(0.8), H = board.high; t.lathe(0, [0, 0, 0], [[r - 0.1, H - 0.012], [r, H - 0.07], [r, 0.14], [r - 0.12, 0.08], [0, 0.08]], paint("#c9803e", { r: 0.5 }), { seg: 60 }); t.at([0, H, 0], [0, 0, 0], 1, () => cake(t));
  const wood = new Mesh(t.hollow(0.12, 0.5).geometry(), clay({ rimMuch: 0.12 })); wood.castShadow = wood.receiveShadow = true;
  const top = flat(Array.from({ length: 56 }, (_, i) => { const a = (i / 56) * TAU; return [Math.cos(a) * (r - 0.08), Math.sin(a) * (r - 0.08)]; }), [2 * r, 2 * r], trayTop(r)); top.position.y = H; tray.add(wood, top); group.add(tray);
  return { group, pose(v) { tray.rotation.y = (v * Math.PI) / 2; }, sky: ["#ffe9c9", "#f6b98d"] };
}
// --- Helpers for the others -----------------------------------------------------------------------------------------------------
export const solid = (k, look, clayed = {}) => { const m = new Mesh(k.hollow(look?.cell ?? 0.2, 0.5).geometry(), clay({ rimMuch: 0.12, ...clayed })); m.castShadow = m.receiveShadow = true; return m; };
export const round = (r, n = 56) => Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU; return [Math.cos(a) * r, Math.sin(a) * r]; });
const post = (k, [x, y, z], base, colour, r = 0.86) => k.lathe(0, [x, base, z], [[r - 0.06, y - base - 0.005], [r, y - base - 0.07], [r * 0.94, 0]], paint(colour), { seg: 22, crease: 0.9 }); // what a raised tile stands on
// Flat, with a hole in it
function band(outer, inner, [W, D], map) { const pos = [], uv = [], nor = [], idx = [], n = outer.length; for (const l of [outer, inner]) for (const [x, z] of l) { pos.push(x, 0, z); uv.push(0.5 + x / W, 0.5 - z / D); nor.push(0, 1, 0); } for (let i = 0; i < n; i++) { const j = (i + 1) % n; idx.push(i, n + i, j, j, n + i, n + j); } const g = new BufferGeometry(); for (const [name, list, k] of [["position", pos, 3], ["normal", nor, 3], ["uv", uv, 2]]) g.setAttribute(name, new BufferAttribute(new Float32Array(list), k)); g.setIndex(idx); const a = new Vector3(...pos.slice(0, 3)), b = new Vector3(...pos.slice(n * 3, n * 3 + 3)), c = new Vector3(...pos.slice(3, 6)); if (b.sub(a).cross(c.sub(a)).y < 0) g.setIndex(idx.flatMap((_, i) => (i % 3 ? [] : [idx[i], idx[i + 2], idx[i + 1]]))); const m = new Mesh(g, new MeshLambertMaterial({ map })); m.receiveShadow = true; return m; }
export function tree(k, x, y, z, s = 1, c = "#57bb62") { k.rod(0, [x, y, z], [x, y + 0.5 * s, z], 0.13 * s, paint("#a8633a"), { seg: 8 }); for (const [h, r] of [[0.35, 0.62], [0.8, 0.5], [1.2, 0.36]]) k.cone(0, [x, y + h * s, z], r * s, 0.75 * s, paint(c, { c2: "#3d9c52" }), { seg: 14 }); }

// --- The Bath -------------------------------------------------------------------------------------------------------------------
function bath(board) {
  const group = new Group(), k = new Clay(0.8), FL = board.floor, out = oblong(19, 13, 4), inn = oblong(13.3, 7.3, 2.1), ring = (l, y) => l.map(([x, z]) => new Vector3(x, y, z)), smaller = (l, q) => l.map(([x, z]) => [x * q, z * q]);
  k.rings([[new Vector3(0, -2.3, 0)], ring(smaller(out, 0.8), -2.3), ring(out, -0.5), ring(out, -0.12), ring(smaller(out, 0.985), -0.01), ring(smaller(inn, 1.03), -0.01), ring(inn, -0.12), ring(smaller(inn, 0.93), FL - 0.3), [new Vector3(0, FL - 0.34, 0)]], paint("#f4fbff", { c2: "#cfe6f0", r: 0.25 }), 0, { crease: 0.7 });
  k.at([0, -2.62, 0], [-Math.PI / 2, 0, 0], 1, () => k.slab(0, [0, 0, 0], oblong(23, 21, 3), 0.3, paint("#8fd0dc"), { bevel: 0.1 })); // the floor
  k.at([-1.45, -2.44, 8.1], [-Math.PI / 2, 0, 0], 1, () => k.slab(0, [0, 0, 0], oblong(9, 2.5, 0.9), 0.1, paint("#ff9db5"), { bevel: 0.04 })); // the mat
  for (const [x, , z] of ["m1", "m2", "m3", "m4"].map((id) => board.nodes[id].at)) k.lathe(0, [x, -2.42, z], [[0.9, 0.02], [0.94, 0]], paint("#ffd3de"), { seg: 20 });
  const shelf = ["h1", "h2", "h3", "h4", "h5"].map((id) => board.nodes[id].at); k.box(0, [0, 1.36, -7.5], [11, 0.26, 2.3], paint("#e2a05c"), { bevel: 0.08 }); for (const x of [-4.9, 4.9]) k.box(0, [x, -0.5, -7.8], [0.5, 3.7, 1.2], paint("#c9803e"), { bevel: 0.08 });
  for (const [x, c, h] of [[-3.15, "#a87be0", 1.5], [-1.05, "#57bb7a", 1.15], [1.05, "#ff8a5c", 1.35], [3.15, "#4a8fe8", 1.6]]) { k.lathe(0, [x, 1.49, -8.25], [[0.13, h + 0.34], [0.16, h + 0.1], [0.3, h], [0.36, h * 0.85], [0.36, 0.06], [0.3, 0]], paint(c, { r: 0.25 }), { seg: 18 }); k.lathe(0, [x, 1.49, -8.25], [[0, h + 0.44], [0.15, h + 0.42], [0.16, h + 0.22]], paint(CREAM), { seg: 14, crease: 0.8 }); }
  // Taps at the end, and the plughole
  for (const z of [-1.3, 1.3]) { k.rod(0, [9.15, 0, z], [9.15, 0.5, z], 0.14, paint("#dfe7f2", { r: 0.15 }), { seg: 12 }); k.ball(0, [9.15, 0.66, z], [0.36, 0.17, 0.36], paint(z < 0 ? "#f04a50" : "#2f8ff0", { r: 0.3 }), { seg: [16, 9] }); } k.limb(0, [[9.15, 0, 0], [9.15, 1.15, 0], [8.5, 1.4, 0], [8, 1.0, 0]], [0.2, 0.2, 0.19, 0.17], paint("#dfe7f2", { r: 0.15 }), { seg: 14 });
  k.ring(0, [-0.97, FL - 0.3, 1.9], 0.62, 0.1, paint("#dfe7f2", { r: 0.15 }), { rot: [Math.PI / 2, 0, 0], seg: [26, 8] }); k.lathe(0, [-0.97, FL - 0.32, 1.9], [[0, 0.05], [0.6, 0.05], [0.6, 0]], paint("#2b3a4a"), { seg: 22, crease: 0.8 }); void shelf;
  group.add(solid(k)); const rim = band(out, smaller(inn, 1.02), board.size, groundOf(board, [["g8", "h1"], ["h5", "g16"]].slice(0, 0), { cloth: "#f4fbff", way: "#fff3da", side: "#8ccbe0", bare: true })); rim.position.set(0, 0.006, 0); group.add(rim);
  const part = new Group(), q = new Clay(0.8), W = flat(smaller(inn, 0.975), [13, 7], null); W.material = new MeshLambertMaterial({ color: "#63cdf0", transparent: true, opacity: 0.8 }); W.position.y = -0.14;
  ["f1", "f2", "f3", "f4", "f5", "f6"].forEach((id, i) => { const [x, , z] = board.nodes[id].at; q.box(0, [x, -0.16, z], [1.84, 0.34, 1.9], paint(["#ffd94a", "#ff9db5", "#8fe0a0"][i % 3]), { bevel: 0.1 }); }); // sponges
  const [bx, by, bz] = [0, 0.25, -2.25]; q.ball(0, [bx, by - 0.02, bz], [2.25, 0.62, 0.98], paint("#ff7d6b", { r: 0.3 }), { seg: [30, 12], warp: (v) => { if (v.y > 0) v.y *= 0.02; } }); q.ring(0, [bx, by, bz], 1, 0.07, paint(CREAM), { rot: [Math.PI / 2, 0, 0], seg: [34, 7], warp: (v) => { v.x *= 2.2; v.y *= 0.96; } });
  for (const [x, z, r] of [[-5.3, -2.4, 0.5], [-4.6, -2.7, 0.34], [-4.9, -1.9, 0.28], [5.2, 2.3, 0.46], [4.6, 2.6, 0.3], [4.4, -2.5, 0.4], [-3.6, 2.6, 0.38]]) q.ball(0, [x, -0.02, z], r, paint("#ffffff", { r: 0.05 }), { seg: [14, 10] });
  part.add(solid(q), W); group.add(part);
  return { group, pose(v) { const t = v % 2, up = t <= 1 ? t : 2 - t; part.position.y = FL + (board.full - FL) * up; W.visible = up > 0.06; }, sky: ["#e9fbff", "#a9dcec"] };
}
// --- The Clock --------------------------------------------------------------------------------------------------------------------
function clock(board) {
  const group = new Group(), k = new Clay(0.8); k.lathe(0, [0, 0, 0], [[9.0, -0.02], [9.35, 0.14], [9.6, 0.02], [9.6, -0.7], [9.2, -0.9], [0, -0.9]], paint("#ffb03a", { c2: "#e98a24", r: 0.3 }), { seg: 76 });
  for (const s of [-1, 1]) k.limb(0, [[s * 5.4, -0.6, 6.8], [s * 7.2, -1.9, 9.1]], [0.5, 0.34], paint("#e98a24"), { seg: 14 });
  for (const [n, c] of [["a", "#ff6b6b"], ["b", "#4a8fe8"]]) for (let i = 1; i <= 5; i++) post(k, board.nodes[`${n}${i}`].at, -0.9, i % 2 ? c : "#fff1da", 0.98);
  k.limb(0, [[0, -0.3, -9.2], [0, 1.6, -11], [0, 2.1, -11.2]], [0.16, 0.16, 0.16], paint("#e98a24"), { seg: 10 }); k.ball(0, [0, 2.3, -11.2], [0.55, 0.5, 0.5], paint("#ffcf4a", { r: 0.2 }), { seg: [18, 12] }); k.lathe(0, [0, 0, 0], [[0.94, 0.49], [1, 0.42], [1.04, 0]], paint("#f04a50"), { seg: 30, crease: 0.9 });
  group.add(solid(k)); const face = flat(round(9.05, 72), board.size, groundOf({ ...board, centre: [0, 0] }, [], { cloth: "#fff8ea", bare: true, side: "#f1c27a", way: "#ffe7bd", arrow: "#e98a24", draw: (g, at, q) => { g.fillStyle = "#4a3a5a"; g.font = `900 ${1.25 * q}px system-ui, sans-serif`; g.textAlign = "center"; g.textBaseline = "middle"; for (let i = 1; i <= 12; i++) { const a = (i / 12) * TAU, [x, y] = at([Math.sin(a) * 5.9, 0, -Math.cos(a) * 5.9]); g.fillText(i, x, y + 0.08 * q); } } })); face.position.y = 0.006; group.add(face);
  const hands = ["long", "short"].map((on) => { const q = new Clay(0.8), l = on === "long" ? [0.3, 6.75, "#4a8fe8"] : [0.62, 6.75, "#57bb7a"]; q.at([0, l[0] - 0.13, 0], [Math.PI / 2, 0, 0], 1, () => q.slab(0, [0, 0, 0], `M-0.95 0.9L-0.95 ${l[1] - 0.35}Q-0.9 ${l[1]} 0 ${l[1] + 0.35}Q0.9 ${l[1]} 0.95 ${l[1] - 0.35}L0.95 0.9Z`, 0.22, paint(l[2], { r: 0.4 }), { bevel: 0.06 })); const m = solid(q, { cell: 0.15 }), g = new Group(); g.add(m); group.add(g); return [on, g]; });
  return { group, pose(v) { for (const [on, g] of hands) g.rotation.y = board.angle(on, v); }, sky: ["#fff2d8", "#f2c0a8"] };
}
// --- The Toy Train ------------------------------------------------------------------------------------------------------------------
function train(board) {
  const group = new Group(), k = new Clay(0.8), [W, D] = board.size, B = ["#f0606a", "#4a8fe8", "#ffc23e", "#57bb7a", "#a87be0"];
  k.at([0, -0.16, 0], [-Math.PI / 2, 0, 0], 1, () => k.slab(0, [0, 0, 0], oblong(W, D, 2.4), 0.3, paint("#e98a5c"), { bevel: 0.1 })); k.at([0, -0.5, 0], [-Math.PI / 2, 0, 0], 1, () => k.slab(0, [0, 0, 0], oblong(W + 4, D + 4, 3), 0.4, paint("#d9a066"), { bevel: 0.1 }));
  // A castle of blocks
  ["c1", "c2", "c3", "c4", "v1", "v2", "v3"].forEach((id, i) => { const [x, y, z] = board.nodes[id].at; if (id === "v2") { for (const s of [-1, 1]) k.box(0, [x + s * 0.85 * 0.7, y / 2 - 0.1, z - s * 0.85 * 0.7], [0.4, y - 0.2, 0.4], paint(B[3]), { bevel: 0.05 }); k.box(0, [x, y - 0.12, z], [1.8, 0.22, 1.8], paint(B[2]), { rot: [0, 0.75, 0], bevel: 0.05 }); } else k.box(0, [x, y / 2, z], [1.86, y - 0.01, 1.86], paint(B[i % 5]), { bevel: 0.07 }); });
  for (const [x, z, h, c] of [[3.9, -1.5, 1.6, 0], [-3.0, 1.9, 2.1, 1], [0.1, -1.7, 2.3, 4]]) { k.box(0, [x, h / 2, z], [1.15, h, 1.15], paint(B[c]), { bevel: 0.07 }); k.cone(0, [x, h, z], 0.86, 1.0, paint(B[(c + 2) % 5]), { seg: 4, rot: [0, Math.PI / 4, 0] }); }
  tree(k, -9.3, 0, -7.2, 0.9); tree(k, 9.4, 0, -7.1, 1.05); tree(k, 9.7, 0, 7.0, 0.8, "#7cc86a"); k.box(0, [-9.5, 0.45, 7.1], [0.9, 0.9, 0.9], paint(B[2]), { rot: [0, 0.4, 0], bevel: 0.08 });
  group.add(solid(k)); const rug = flat(oblong(W - 0.5, D - 0.5, 2.2), board.size, groundOf(board, [], { cloth: "#7cc86a", edge: "#a5df93", side: "#5ba64e", draw: (g, at, q) => { const p = board.rails.map(([x, z]) => at([x, 0, z])); for (const [w, c, d] of [[1.5, "#b98a5a", [0.22 * q, 0.34 * q]], [1.0, "#7cc86a", []], [1.0, "#8d97ad", []], [0.78, "#7cc86a", []]]) { g.setLineDash(d); g.lineWidth = w * q; g.strokeStyle = c; g.beginPath(); p.forEach((a, i) => (i ? g.lineTo(...a) : g.moveTo(...a))); g.closePath(); g.stroke(); } g.setLineDash([0.22 * q, 0.34 * q]); g.lineWidth = 1.3 * q; g.globalAlpha = 0.55; g.strokeStyle = "#b98a5a"; g.stroke(); g.globalAlpha = 1; g.setLineDash([]); } })); rug.position.y = 0.006; group.add(rug);
  const cars = Array.from({ length: 5 }, (_, i) => { const q = new Clay(0.8), c = i ? B[i % 5] : "#f04a50"; for (const x of [-0.52, 0.52]) for (const z of [-0.5, 0.5]) q.lathe(0, [x, 0.2, z], [[0, 0.08], [0.2, 0.08], [0.2, -0.08], [0, -0.08]], paint("#4a4060"), { rot: [0, 0, Math.PI / 2], seg: 14, crease: 0.9 }); q.box(0, [0, 0.38, 0], [1.5, 0.32, 1.78], paint(c), { bevel: 0.08 });
    if (!i) { q.limb(0, [[0, 0.82, -0.2], [0, 0.82, 0.78]], [0.38, 0.38], paint("#f04a50"), { seg: 18, cut: true, fine: 1 }); q.ball(0, [0, 0.82, 0.8], [0.37, 0.37, 0.1], paint("#ffcf4a"), { seg: [18, 9] }); q.box(0, [0, 1.05, -0.5], [1.1, 1.05, 0.72], paint("#4a8fe8"), { bevel: 0.08 }); q.box(0, [0, 1.64, -0.5], [1.3, 0.14, 0.95], paint("#ffcf4a"), { bevel: 0.05 }); q.lathe(0, [0, 1.1, 0.5], [[0.22, 0.5], [0.24, 0.42], [0.13, 0.3], [0.13, 0]], paint("#4a4060"), { seg: 14, crease: 0.9 }); for (const s of BOTHS) { q.ball(0, [0.15 * s, 0.9, 0.9], [0.06, 0.085, 0.03], paint("#2b2030", { r: 0.3 }), { seg: [10, 8] }); } }
    const m = solid(q, { cell: 0.12 }); group.add(m); return m; });
  return { group, pose(v) { cars.forEach((m, i) => { const d = (v / 4) * board.long + 2.9 - (i - 1) * 1.95 + (i ? 0 : 0), [x, z] = board.along(d), [a, b] = board.along(d + 0.25); m.position.set(x, 0, z); m.rotation.y = Math.atan2(a - x, b - z); }); }, sky: ["#fff0cf", "#f4c98e"] };
}
const BOTHS = [-1, 1];
// --- The Toy Theatre ------------------------------------------------------------------------------------------------------------------
function theatre(board) {
  const group = new Group(), k = new Clay(0.8), [W, D] = board.size, ON = board.high, r = board.tray, [mx, mz] = board.middle; k.at([0, -0.5, 0], [-Math.PI / 2, 0, 0], 1, () => k.slab(0, [0, 0, 0], oblong(W + 0.6, D + 0.6, 1.2), 0.98, paint("#a8503a"), { bevel: 0.12 }));
  for (const id of ["up", "down", "door"]) { const [x, y, z] = board.nodes[id].at; k.box(0, [x, y / 2, z], [1.8, y, 1.7], paint("#ffcf4a"), { bevel: 0.05 }); }
  // Curtains at the sides, and a beam along the back
  for (const s of BOTHS) { k.sheet(0, (u, v) => [s * (W / 2 - 0.25 - 1.5 * u * (1 - 0.35 * Math.sin(v * 3))), 4.4 * (1 - v), -D / 2 + 0.35 + 0.16 * Math.sin(u * 22)], paint("#e0304a", { c2: "#b81f3c" }), { seg: [22, 8], thick: 0.06 }); k.rod(0, [s * (W / 2 - 0.15), 0, -D / 2 + 0.2], [s * (W / 2 - 0.15), 4.8, -D / 2 + 0.2], 0.16, paint("#ffcf4a", { r: 0.3 }), { seg: 12 }); }
  k.sheet(0, (u, v) => [(u - 0.5) * (W - 0.4), 4.85 - v * (0.95 + 0.28 * Math.abs(Math.sin(u * 15.7))), -D / 2 + 0.25 + 0.1 * Math.sin(u * 60)], paint("#e0304a"), { seg: [60, 3], thick: 0.06 }); k.rod(0, [-W / 2 + 0.1, 4.85, -D / 2 + 0.2], [W / 2 - 0.1, 4.85, -D / 2 + 0.2], 0.17, paint("#ffcf4a", { r: 0.3 }), { seg: 12 });
  for (let i = 0; i < 9; i++) k.ball(0, [(i - 4) * 2.3, 0.06, D / 2 - 0.35], [0.3, 0.22, 0.24], paint("#fff3b8", { g: 0.35 }), { seg: [12, 8] });
  group.add(solid(k)); const floor = flat(oblong(W, D, 1.1), board.size, groundOf(board, [["g3", "up"], ["down", "g25"], ["door", "g14"]], { cloth: "#d9855a", edge: "#eaa57c", side: "#b8643e", way: "#fff0d2" })); floor.position.y = 0.006; group.add(floor);
  const stage = new Group(), q = new Clay(0.8), C = ["#6cc66a", "#58b8f0", "#c9b6e8"]; q.lathe(0, [0, 0, 0], [[r - 0.08, ON - 0.012], [r, ON - 0.06], [r, 0.02], [0, 0.02]], paint("#c9803e"), { seg: 60 });
  for (let i = 0; i < 3; i++) q.at([0, ON, 0], [0, (-i * TAU) / 3, 0], 1, () => { // each set, with a wall on its left
    q.at([0, 0, 0], [0, (-61 / 360) * TAU, 0], 1, () => q.box(0, [0, 1.1, r / 2], [0.16, 2.2, r - 0.25], paint(["#3d9c52", "#2f86c8", "#9a86c8"][i]), { bevel: 0.04 }));
    if (i === 0) { for (const [a, d, s] of [[-32, 2.2, 0.75], [33, 2.1, 0.9], [-49, 2.0, 0.6], [51, 2.4, 0.6]]) { const t = (a / 360) * TAU; tree(q, Math.sin(t) * d, 0, Math.cos(t) * d, s, "#4fb35c"); } } else if (i === 1) { for (const [a, d] of [[-36, 2.1], [36, 2.0], [50, 2.5]]) { const t = (a / 360) * TAU; q.ball(0, [Math.sin(t) * d, 0.05, Math.cos(t) * d], [0.62, 0.5, 0.3], paint("#eaf8ff", { c2: "#7fd0f5" }), { seg: [18, 10] }); } q.ball(0, [-1.45, 0.35, 1.35], [0.34, 0.5, 0.2], paint("#ffd94a"), { seg: [14, 9] }); } else for (const [a, d, h] of [[-36, 2.1, 1.5], [36, 2.1, 1.5], [0, 0.55, 1.9]]) { const t = (a / 360) * TAU, x = Math.sin(t) * d, z = Math.cos(t) * d; q.lathe(0, [x, 0, z], [[0.36, h], [0.44, h], [0.44, h - 0.3], [0.34, h - 0.35], [0.36, 0]], paint("#f1e9ff", { c2: "#b9a8dc" }), { seg: 16, crease: 0.8 }); q.cone(0, [x, h - 0.02, z], 0.45, 0.75, paint("#f0606a"), { seg: 16 }); } });
  const ground = flat(round(r - 0.1, 60), [2 * r, 2 * r], null); ground.material = new MeshLambertMaterial({ vertexColors: true }); { const pos = ground.geometry.attributes.position, col = new Float32Array(pos.count * 3), rgb = C.map((c) => [1, 3, 5].map((i) => (parseInt(c.slice(i, i + 2), 16) / 255) ** 2.2)); const g0 = ground.geometry.toNonIndexed(), p0 = g0.attributes.position, c0 = new Float32Array(p0.count * 3); for (let i = 0; i < p0.count; i += 3) { const x = (p0.getX(i + 1) + p0.getX(i + 2)) / 2, z = (p0.getZ(i + 1) + p0.getZ(i + 2)) / 2; const a = ((Math.atan2(x, z) / TAU) * 3 + 3.5) % 3, set = rgb[(3 - Math.floor(a)) % 3]; for (let j = 0; j < 3; j++) c0.set(set, (i + j) * 3); } void col; g0.setAttribute("color", new BufferAttribute(c0, 3)); ground.geometry = g0; }
  ground.position.y = ON; stage.add(solid(q, { cell: 0.14 }), ground); stage.position.set(mx, 0, mz); group.add(stage);
  return { group, pose(v) { stage.rotation.y = (v * TAU) / 3; }, sky: ["#ffe3d0", "#d98a86"] };
}
export const PLACES = { table, bath, clock, train, theatre };
