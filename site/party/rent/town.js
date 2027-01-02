// The board in 3D: a tiny town inside a house. Walking, the camera and the guests are those of The House Always Moves (../stage.js).
import { Color, Group, InstancedMesh, Mesh, MeshLambertMaterial, Object3D, Vector3 } from "../three.js";
import { Clay, clay, paint, smooth } from "../kit.js";
import { Guest, Spring } from "../guests.js";
import { CREAM, flat, oblong, round, solid } from "../places.js";
import { Duck, Egg, Lid, Towers, Wave } from "./actors.js";
import { HATS, PIECES, THINGS } from "./things.js";
import { COLOURS, Table, dieMesh } from "../stage.js";
import { DEEP, GROUPS, WIDE } from "./board.js";
import { backdrop } from "../paper.js";
import { floor, ground, heaven } from "./print.js";
import { LIGHTS, THEMES, blend, roof, scenery } from "./themes.js";

const V = (x, y, z) => new Vector3(x, y, z), TAU = Math.PI * 2, ease = (t) => t * t * (3 - 2 * t), keep = (v, a, b) => Math.min(b, Math.max(a, v));
const BAND = 0.58; // how deep the coloured strip for huts is

// --- What stands on the board ---------------------------------------------------------------------------------------------------
function cards(k, x, z, turn, c, n = 7) { k.at([x, 0, z], [0, turn, 0], 1, () => { for (let i = 0; i < n; i++) k.at([0, 0.05 + i * 0.055, 0], [0, Math.sin(i * 7.3) * 0.05, 0], 1, () => k.box(0, [0, 0, 0], [1.15, 0.045, 1.6], paint(i === n - 1 ? c : CREAM), { bevel: 0.012 })); }); }

export const PLATE = { at: 0.45, r: 0.84 }; // the cake cover: how far from the middle of its corner, and its size
export function build(board, text, { theme = "house", light = "day", use = "" } = {}) { // use: "towers" or "duck" need the room inside the board
  const look = THEMES[theme], dark = LIGHTS[light];
  const group = new Group(), k = new Clay(0.8), H = board.half, I = H - DEEP, at = (i) => board.spaces[i], n = board.spaces.length / 4, slab = (w, r, y, h, c) => k.at([0, y, 0], [-Math.PI / 2, 0, 0], 1, () => k.slab(0, [0, 0, 0], oblong(w, w, r), h, c, { bevel: h * 0.25 }));
  slab(2 * H + 0.7, 0.9, -0.21, 0.4, paint(look.rim[0], { c2: look.rim[1] })); k.lathe(0, [0, -0.42, 0], [[H * 1.8, 0], [H * 1.85, -0.12], [H * 1.78, -0.5], [0, -0.5]], paint(blend(look.table[0], dark.cell[0], dark.cell[1] * 0.5), { c2: look.table[1] }), { seg: 80, crease: 0.8 });
  scenery(k, theme, light, I, use === "towers"); if (!use) cards(k, -I * 0.62, 0.35, 0.3, "#b18cf0"), cards(k, I * 0.62, 0.35, -0.3, "#ffd23c");
  // The things: inside along the left, right and front, and behind the board at the back, where they hide nothing
  const mids = {}; for (const s of board.spaces) if (s.group) (mids[s.group] ??= []).push(s);
  for (const [g, l] of Object.entries(mids)) { if (use && l[0].side !== 1) continue; const x = l.reduce((a, s) => a + s.x, 0) / l.length, z = l.reduce((a, s) => a + s.z, 0) / l.length, { side } = l[0], [ox, oz] = l[0].out, far = side === 1 ? 2.35 : -2.15, size = side === 1 ? 1.15 : 0.78; k.at([x + ox * far, side === 1 ? -0.42 : 0, z + oz * far], [0, [0.35, 0, -0.35, 0][side], 0], size, () => THINGS[theme][g](k)); }
  // The corners. Start: two pencils and a banner
  const S = at(0), J = at(n), N = at(2 * n), C = at(3 * n); for (const [s, c] of [[-1, look.poles[0]], [1, look.poles[1]]]) { const x = S.x + s * 1.18, z = S.z - 1.18; k.rod(0, [x, 0, z], [x, 1.5, z], 0.11, paint(c), { seg: 6, crease: 0.5 }); if (theme === "house") k.cone(0, [x, 1.53, z], 0.115, 0.3, paint("#ffe3b8"), { seg: 8 }); else k.ball(0, [x, 1.6, z], 0.2, paint(look.poles[2], { r: 0.2 }), { seg: [14, 10] }); k.slab(0, [x, 1.0, z + 0.02], [[0, 0], [s * -0.62, 0.21], [0, 0.42]], 0.06, paint("#ffd23c"), { bevel: 0.015 }); }
  k.lathe(0, [J.x + PLATE.at, 0, J.z + PLATE.at], [[0, 0.07], [0.86, 0.07], [0.91, 0.1], [0.89, 0.03], [0.7, 0]], paint("#dfe7f2", { r: 0.2 }), { seg: 36, crease: 0.9 }); // the plate of the cake cover
  k.box(0, [N.x + 0.8, 0.13, N.z - 0.98], [1.0, 0.25, 0.6], paint("#b18cf0"), { bevel: 0.1 }); k.box(0, [N.x + 0.8, 0.35, N.z - 1.03], [0.8, 0.2, 0.45], paint("#fffaf0"), { bevel: 0.1 }); // pillows for a nap
  k.lathe(0, [C.x + 0.85, 0, C.z - 0.85], [[0.3, 0.3], [0.34, 0.24], [0.36, 0]], paint("#50577a"), { seg: 20, crease: 0.9 }); k.lathe(0, [C.x + 0.85, 0.3, C.z - 0.85], [[0, 0.5], [0.16, 0.46], [0.25, 0.3], [0.26, 0]], paint("#ff4a50", { g: 0.35, r: 0.1 }), { seg: 20 });
  group.add(solid(k)); const top = flat(oblong(2 * H, 2 * H, 0.55), [2 * H, 2 * H], ground(board, (s) => text(s, theme), look, dark, theme)); top.position.y = 0.004; group.add(top); const under = flat(round(H * 1.8, 80), [H * 3.6, H * 3.6], floor(theme, look, dark, H)); under.position.y = -0.415; group.add(under);
  // What stands behind: beside the board on a wide screen, and above it on a tall one. Some watch the game
  const back = ["left", "right", "sky"].map((side) => { const q = new Clay(0.8), make = THINGS[theme][side]; if (!make) return null; q.at([side === "left" ? 0.3 : side === "right" ? -8 : 0, 0, side === "sky" ? 0 : 3.5], null, 1, () => make(q)); const m = solid(q), g = new Group(); g.add(m); group.add(g); return g; });
  const folk = look.folk.map(([kind, hat], i) => { const fig = new Guest(kind); fig.mesh.geometry.computeBoundingBox(); if (hat) { const q = new Clay(1); HATS[hat](q); const m = new Mesh(q.geometry(), clay({ rimMuch: 0.14 })); m.position.y = fig.mesh.geometry.boundingBox.max.y - 0.1; m.scale.setScalar(0.72); m.rotation.x = -0.3; m.position.z = -0.08; fig.bones.find((b) => b.name === "body").add(m); } fig.t += i * 3; fig.group.scale.setScalar(1.7); return { fig, hat, face: 0 }; });
  back[0].scale.setScalar(theme === "snow" ? 0.72 : 1); const spread = (wide) => { const put = (g, x, z, turn) => { if (g) { g.position.set(x, -0.42, z); g.rotation.y = turn; } }; put(back[0], ...(wide ? [-H - 4.1, -4.6, 0.45] : [-4.6, -H - 4.2, 0.1])); put(back[1], ...(wide ? [H + 3.9, -4.2, -0.45] : [5.4, -H - 3.9, -0.1])); put(back[2], wide ? 0 : 0, -H, 0); folk.forEach(({ fig }, i) => { const [x, z] = (wide ? [[-H - 2.7, 1.2], [-H - 3.4, 4.2], [H + 2.7, 1.2], [H + 3.4, 4.2]] : [[-0.9, -H - 2.2], [0.8, -H - 2.7], [6.6, -H - 1.7], [8.4, -H - 2.2]])[i]; fig.group.position.set(x, -0.41, z); }); };
  // The cake cover. It hangs over jail and comes down on whoever lands there
  const c = new Clay(1), glass = new Group(), dome = [[0, 1.9], [0.36, 1.85], [0.66, 1.62], [0.8, 1.2], [0.84, 0.6], [0.84, 0.04]]; c.lathe(0, [0, 0, 0], dome, paint("#d8f2ff", { r: 0.02 }), { seg: 34 }); const shell = new Mesh(c.geometry(), clay({ transparent: true, opacity: 0.3, depthWrite: false, rim: "#ffffff", rimMuch: 1.5 }));
  const q = new Clay(1); q.ball(0, [0, 2.03, 0], 0.15, paint("#ffcf4a", { r: 0.15 }), { seg: [14, 10] }); q.ring(0, [0, 0.05, 0], 0.84, 0.045, paint("#ffcf4a", { r: 0.2 }), { rot: [Math.PI / 2, 0, 0], seg: [40, 7] }); glass.add(new Mesh(q.geometry(), clay({ rimMuch: 0.2 })), shell); shell.renderOrder = 3; glass.position.set(J.x + PLATE.at, 0.06, J.z + PLATE.at); group.add(glass);
  return { theme, group, glass, folk, spread, home: [J.x + PLATE.at, J.z + PLATE.at], radius: PLATE.r, pose() {}, sky: look.sky.map((c) => blend(c, ...dark.sky)), stars: look.stars };
}
// --- Pieces that there are many of, each kind in one drawing -----------------------------------------------------------------------
function hut() { const k = new Clay(0.9); k.box(0, [0, 0.13, 0], [0.27, 0.26, 0.34], paint("#fffaf0"), { bevel: 0.025 }); roof(k, [0, 0.25, 0], 0.27, 0.2, 0.34, paint("#7a55c7", { c2: "#6544ad" }), 0.04); k.box(0, [0, 0.085, 0.172], [0.09, 0.15, 0.02], paint("#a8633a"), { bevel: 0.005 }); return k.geometry(); }
function manor() { const k = new Clay(0.9), w = paint("#ffb3c4", { c2: "#f59ab0" }), b = paint("#8fdcff", { r: 0.1 }); k.box(0, [0, 0.36, 0], [0.74, 0.72, 0.44], w, { bevel: 0.03 }); roof(k, [0, 0.7, 0], 0.74, 0.38, 0.44, paint("#ee4b52", { c2: "#d43a46" }), 0.07); k.box(0, [0, 0.13, 0.225], [0.15, 0.26, 0.03], paint("#a8633a"), { bevel: 0.008 }); for (const x of [-0.23, 0.23]) for (const y of [0.22, 0.52]) k.box(0, [x, y, 0.225], [0.15, 0.15, 0.03], b, { bevel: 0.008 }); k.box(0, [0, 0.52, 0.225], [0.15, 0.15, 0.03], b, { bevel: 0.008 }); return k.geometry(); }
function strip() { const k = new Clay(1); k.box(0, [0, 0.07, 0], [1, 0.14, 0.2], paint("#ffffff", { r: 0.3 }), { bevel: 0.04 }); return k.geometry(); }
function coin() { const k = new Clay(1), g = paint("#ffcf3a", { r: 0.15 }), d = paint("#c98a1e"); k.lathe(0, [0, 0, 0], [[0, 0.03], [0.14, 0.03], [0.17, 0.05], [0.2, 0.045], [0.21, 0], [0.2, -0.045], [0.17, -0.05], [0.14, -0.03], [0, -0.03]], g, { seg: 22, crease: 0.9 }); for (const x of [-1, 1]) for (const z of [-1, 1]) k.ball(0, [x * 0.05, 0, z * 0.05], [0.026, 0.036, 0.026], d, { seg: [8, 6] }); return k.geometry(); } // money is buttons

class Many { // colour: each has its own. Only what is set is drawn
  constructor(scene, shape, most) { this.mesh = new InstancedMesh(shape, clay({ rimMuch: 0.12 }), most); this.mesh.frustumCulled = false; this.mesh.castShadow = this.mesh.receiveShadow = true; this.o = new Object3D(); this.o.scale.setScalar(0); this.o.updateMatrix(); for (let i = 0; i < most; i++) { this.mesh.setMatrixAt(i, this.o.matrix); this.mesh.setColorAt(i, new Color("#ffffff")); } scene.add(this.mesh); }
  set(i, x, y, z, { turn = 0, size = 1, tall = 1, wide = 1, colour = null, tip = 0 } = {}) { const { o, mesh } = this; o.position.set(x, y, z); o.rotation.set(tip, turn, 0); o.scale.set(size * wide, size * tall, size); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); mesh.instanceMatrix.needsUpdate = true; if (colour) { mesh.setColorAt(i, new Color(colour)); mesh.instanceColor.needsUpdate = true; } }
}
const TOP = { 1: [-Math.PI / 2, 0, 0], 6: [Math.PI / 2, 0, 0], 2: [0, 0, Math.PI / 2], 5: [0, 0, -Math.PI / 2], 3: [0, 0, 0], 4: [Math.PI, 0, 0] }; // how a die lies with this number up

export class Town extends Table {
  constructor(canvas, board, text, look = {}) {
    super(canvas, { board, build: (b) => build(b, text, look) }); this.text = text; this.use = look.use ?? ""; this.shine(look.light ?? "day"); const s = board.spaces.length; Object.assign(this, { huts: new Many(this.scene, hut(), s * 4), manors: new Many(this.scene, manor(), s), strips: new Many(this.scene, strip(), s), coins: new Many(this.scene, coin(), 40), owner: {}, built: {}, lid: new Spring(1, 42, 12.5), lidTo: 1, jailed: new Set(), plan: new Map(), came: 0, coinAt: 0 });
    this.gather(); const end = this.feet.done.bind(this.feet); this.feet.done = () => { for (const { fig } of this.place.folk) this.feet.put(fig.group.position, 0.15, 1.9); end(); }; // those who watch stand on the floor too
    this.coins.mesh.castShadow = false; this.dice = [0, 1].map((i) => { const g = new Group(), m = dieMesh(["#ee4b52", "#4a68e0"][i]); g.add(m); m.scale.setScalar(0.95); g.visible = false; this.scene.add(g); return { g, m }; }); this.marker = new Lid(this); this.acting = [this.marker];
  }
  lay() { this.ids = Object.keys(this.board.nodes); this.kinds = {}; }
  put() {} tap() {} show() {} warn() {}
  // --- Who stands where --------------------------------------------------------------------------------------------------------
  // Everyone on a space gets a place of their own, pets too. If somebody is about to come past, they all step to one
  // side, and whoever walks takes the other. Places are [along the row, away from the middle of the board]
  at(s, along, out) { const [ox, oz] = s.out; return V(s.x + ox * out + Math.abs(oz) * along, 0.02, s.z + oz * out + Math.abs(ox) * along); }
  spotOf(id) { const s = this.board.spaces[id]; return s ? V(s.x, 0, s.z) : V(0, 0, 0); }
  nearJail(s) { const n = this.board.spaces.length / 4; return s.i === n - 1 || s.i === n + 1; } // there the way goes round the outside, or it would cross the glass
  cells(m, x0, x1, y0, y1, most = 0.82) { let best = null; const W = x1 - x0, D = y1 - y0; for (let c = 1; c <= m; c++) { const r = Math.ceil(m / c), cell = Math.min(W / c, D / r); if (!best || cell > best.cell + 0.001) best = { c, r, cell }; } const { c, r, cell } = best, sway = c === 1 && m > 1 ? Math.min(0.24, (W - cell) / 2) : 0; return { size: Math.min(most, cell / 0.84), list: Array.from({ length: m }, (_, i) => { const row = Math.floor(i / c), here = Math.min(c, m - row * c); return [(x0 + x1) / 2 + ((i % c) - (here - 1) / 2) * (W / c) + (row % 2 ? sway : -sway), (y0 + y1) / 2 + (row - (r - 1) / 2) * (D / r)]; }) }; }
  places(s, m, pass) { // where m of them stand
    if (s.kind === "jail") { const a = Math.min(m, Math.max(3, Math.ceil(m / 2))), up = this.cells(a, -1.3, -0.66, -0.55, 1.3, 0.5), side = m > a ? this.cells(m - a, -0.55, 1.3, -1.3, -0.66, 0.5) : { size: 0.5, list: [] }; return { size: Math.min(up.size, side.size), list: [...up.list.reverse(), ...side.list].map(([x, z]) => V(s.x + x, 0.02, s.z + z)) }; }
    if (s.corner) { const box = { start: pass ? [-1.25, 0.05, 0.1, 1.2] : [-1.2, 1.2, -0.6, 1.2], nap: pass ? [-0.05, 1.3, -0.6, 0.25] : [-1.2, 1.2, -0.5, 1.2] }[s.kind] ?? [-0.2, 1.25, -0.2, 1.25], q = this.cells(m, ...box); return { size: q.size, list: q.list.map(([x, z]) => V(s.x + x, 0.02, s.z + z)) }; }
    const q = this.cells(m, -0.72, 0.72, ...(!pass ? [-0.72, 1.22] : this.nearJail(s) ? [-0.72, 0.2] : [0.36, 1.3])); return { size: q.size, list: q.list.map(([a, o]) => this.at(s, a, o)) };
  }
  lane(s, busy) { if (s.corner) { const [x, z] = { start: [0.5, -0.45], jail: [-1.0, -1.0], nap: busy ? [-0.75, 0.75] : [-0.2, 0.2], caught: [-0.5, -0.5] }[s.kind]; return V(s.x + x, 0.02, s.z + z); } return this.nearJail(s) ? this.at(s, 0, 0.85) : this.at(s, 0, busy ? -0.36 : 0.1); }
  inside(m) { const [x, z] = this.place.home, p = (a, r) => V(x + Math.sin(a) * r, 0.1, z + Math.cos(a) * r); if (m === 1) return { size: 0.74, list: [p(0, 0)] }; if (m === 2) return { size: 0.6, list: [p(-1.3, 0.24), p(1.3, 0.44)] }; if (m <= 6) return { size: 0.44, list: Array.from({ length: m }, (_, i) => p((i / m) * TAU - 1.3, 0.46)) }; return { size: 0.27, list: Array.from({ length: m }, (_, i) => (i < 11 ? p((i / Math.min(m, 11)) * TAU, 0.6) : p(i * 1.26, 0.28))) }; }
  arrange() {
    const turn = (g) => (g.go && g.go.i > 0 ? Infinity : g.came ?? 0) || 0; // whoever came last stands last
    const P = this.plan, spots = new Map(); P.clear(); const put = (key, g) => { if (!spots.has(key)) spots.set(key, []); spots.get(key).push(g); };
    for (const g of [...this.guests].sort((a, b) => (turn(a) === turn(b) ? 0 : turn(a) - turn(b)))) { const w = g.go; if (this.jailed.has(g)) put("in", g); else if (!w) put(g.at, g); else { if (w.i === 0 && w.from !== undefined) put(w.from, g); else if (w.ids.length - w.i <= 2) put(w.ids.at(-1), g); } }
    for (const [key, all] of spots) {
      const bodies = all.flatMap((g) => [g, ...g.allies]), s = this.board.spaces[key], pass = s && this.guests.some((g) => { const k = g.go ? g.go.ids.indexOf(key) : -1; if (k >= 0 && k < g.go.ids.length - 1 && k - g.go.i >= -1 && k - g.go.i <= 2) return true; const late = g.go ?? g.lately; return late && g.at !== key && late.ids.includes(key) && g.allies.some((a) => Math.hypot(a.pos.x - s.x, a.pos.z - s.z) < 1.9); });
      const { size, list } = key === "in" ? this.inside(bodies.length) : this.places(s, bodies.length, pass); bodies.forEach((b, i) => P.set(b, list[i])); for (const g of all) if (!g.go) g.sizeTo = size; else if (g.go.ids.at(-1) === key) g.go.end = size;
    }
  }
  spotFor(g) { this.arrange(); return (this.plan.get(g) ?? this.spotOf(g.at)).clone(); }
  beside(g, i = 0) { return (this.plan.get(g.allies[i]) ?? V(g.pos.x + 0.6, g.pos.y, g.pos.z + 0.1)).clone(); }
  walk(g, ids, step) { // round whoever stands there. Over them, where there is no room
    const S = this.board.spaces, from = g.at, others = (id) => this.guests.filter((q) => q !== g && q.at === id && !q.go && !this.jailed.has(q)), first = others(from).length > 0; const end = super.walk(g, ids, step), w = g.go, pts = [w.pts[0]], list = [], lift = [], add = (id, p, up = 0) => { pts.push(p); list.push(id); lift.push(up); };
    const J = S.find((s) => s.kind === "jail"), tip = this.lane(J), crowd = others(`${J.i}`).length; if (S[from] === J && g.pos.x < J.x - 0.6 && g.pos.z > J.z - 0.7) add(null, tip.clone(), crowd ? 0.7 : 0);
    const n = S.length / 4; if (S[from].i === n - 1) add(null, this.lane(S[from]), first ? 1 : 0); // round the glass
    ids.forEach((id, i) => {
      const s = S[id], near = others(id), up = (list.length === 0 && first) || (s === J && crowd) || (i && S[ids[i - 1]] === J && crowd) ? 1 : 0; if (i < ids.length - 1) return add(id, this.lane(s, near.length > 0), up);
      const m = near.reduce((n, q) => n + 1 + q.allies.length, 0), place = this.places(s, m + 1 + g.allies.length, false).list[m]; if (s === J && place.x > s.x - 0.6) add(null, tip.clone(), 0.7); if (s.i === n + 1 && ids.length > 1) add(null, this.lane(s), up); add(id, place, s === J && crowd ? 0.7 : m ? Math.max(up, 0.7) : up);
    });
    const far = [0]; for (let i = 1; i < pts.length; i++) far.push(far[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z)); Object.assign(w, { pts, ids: list, far, lift, from, small: g.size, end: null }); return end;
  }
  arrive(g, id, hard) { if (id !== null) super.arrive(g, id, hard); }
  finish(g) { g.came = ++this.came; g.lately = { ids: g.go.ids, left: 0.9 }; super.finish(g); } // their pets are still on the way
  follow(g, a, k, dt, under) { if (g.gone) return; // whoever is carried through the air takes their pets along
    if (!g.flying) { // where somebody is in the way, a pet jumps over them
      a.off = null; const x = a.pos.x, z = a.pos.z; let over = 0; super.follow(g, a, k, dt, (p, up, size) => { a.runs = (a.runs ?? 0) + ((dt && Math.hypot(a.pos.x - x, a.pos.z - z) / dt > 0.8 ? 1 : 0) - (a.runs ?? 0)) * (1 - Math.exp(-dt * 10));
        const jump = (q, wide, tall) => { const need = wide + 0.27 * g.size, d = Math.hypot(q.x - a.pos.x, q.z - a.pos.z); over = Math.max(over, (tall + 0.1) * (1 - smooth(need * 1.25, need * 2.6, d))); };
        if (a.runs > 0.02) for (const o of this.guests) if (o !== g && !o.flying) { jump(o.pos, 0.38 * o.size, o.tall * o.size); for (const b of o.allies) jump(b.pos, 0.26 * o.size, 0.62 * o.size); }
        over *= a.runs; under(p, up + over, size); }); a.fig.group.position.y += over; return;
    }
    a.off ??= a.pos.clone().sub(g.pos).setY(0); const goal = this.beside(g, k).sub(g.to ?? g.pos).setY(0); a.off.lerp(goal, 1 - Math.exp(-dt * 7)); a.pos.copy(g.pos).add(a.off); a.face = g.face; const up = a.fig.roam(dt, 0); a.fig.group.position.set(a.pos.x, a.pos.y + up + g.up, a.pos.z); a.fig.group.rotation.y = a.face; a.fig.group.scale.setScalar(0.8 * g.size); under(a.pos, g.up, 0.95 * g.size);
  }
  // --- The look ------------------------------------------------------------------------------------------------------------------
  gather() { const { folk, sky, stars } = this.place; for (const { fig } of folk) this.scene.add(fig.group); this.scene.background.dispose(); this.scene.background = stars ? heaven(...sky) : backdrop(...sky); this.place.spread((this.w ?? 2) / (this.h ?? 1) > 1.1); [this.huts, this.manors].forEach((m, i) => { m.mesh.geometry.dispose(); const make = PIECES[this.place.theme]?.[i], k = new Clay(0.9); make?.(k); m.mesh.geometry = make ? k.geometry() : [hut, manor][i](); }); }
  resize(w, h, ratio) { super.resize(w, h, ratio); this.place.spread?.(w / h > 1.1); this.dirty(); }
  crowd(act) { this.place.folk.forEach(({ fig }, i) => this.job(0.1, (t) => { if (t === 1) fig.play(act); }, i * 0.12)); if (act !== "idle") this.job(0.1, (t) => { if (t === 1) for (const { fig } of this.place.folk) fig.play("idle"); }, 1.8); }
  watch(dt) { const to = (this.subject ?? this.guests[0])?.pos; for (const f of this.place.folk) { const p = f.fig.group.position; if (to) { let d = Math.atan2(to.x - p.x, to.z - p.z + 5) - f.face; d = Math.atan2(Math.sin(d), Math.cos(d)); f.face += d * (1 - Math.exp(-dt * 3)); } f.fig.group.rotation.y = f.face; f.fig.tick(dt); } }
  shine(light) { const { key, fill } = LIGHTS[light], l = this.light; l.key.color.set(key[0]); l.key.intensity = key[1]; l.fill.color.set(fill[0]); l.fill.groundColor.set(fill[1]); l.fill.intensity = fill[2]; }
  dress(look) { look = { ...look, use: this.use }; // another place or another time of day, in the middle of a game too
    const was = this.place; was.group.traverse((m) => { m.geometry?.dispose(); m.material?.map?.dispose(); m.material?.dispose(); }); this.scene.remove(was.group); this.scene.background.dispose(); for (const { fig } of was.folk) { this.scene.remove(fig.group); fig.group.traverse((m) => { if (m !== fig.mesh && m.geometry) { m.geometry.dispose(); m.material.dispose(); } }); fig.mesh.material.dispose(); fig.mesh.skeleton.dispose(); } this.place = build(this.board, this.text, look); this.scene.add(this.place.group); this.shine(look.light); this.gather(); this.dirty();
  }
  dirty() { this.light.key.shadow.needsUpdate = true; }
  // --- Only in some ways to play ------------------------------------------------------------------------------------------------
  add(kind, ...more) { const a = new { Duck, Egg, Towers, Wave }[kind](this, ...more); this.acting.push(a); return a; }
  middle(i, far) { const s = this.board.spaces[i], q = s.corner ? far / Math.hypot(s.x, s.z) : 0; return s.corner ? V(s.x * (1 - q * 1.25), 0.02, s.z * (1 - q * 1.25)) : this.at(s, 0, -far); } // on a space, but further in
  pick(x, y) { // the space at this point of the screen, or null
    const c = this.camera, a = V((x / this.w) * 2 - 1, 1 - (y / this.h) * 2, 0.5).unproject(c).sub(c.position), t = -c.position.y / a.y; if (!(t > 0)) return null; const px = c.position.x + a.x * t, pz = c.position.z + a.z * t, s = this.board.spaces.find((q) => Math.abs(px - q.x) <= q.w / 2 && Math.abs(pz - q.z) <= q.d / 2); return s ? s.i : null;
  }
  shake(much = 0.25) { this.job(0.35, (t) => { this.place.group.position.y = -much * Math.sin(t * 9) * (1 - t); this.dirty(); }); }
  get busy() { return super.busy || this.acting.some((a) => a.lively); }
  // --- What happens ---------------------------------------------------------------------------------------------------------
  throwDice(g, list) { // thrown from where they stand into the middle. They tumble, bounce, and lie with the right number up
    this.faceMiddle(g); g.fig.play("jump"); const from = V(g.pos.x, 1.5, g.pos.z);
    return Promise.all(list.map((n, i) => new Promise((done) => {
      const { g: d, m } = this.dice[i], end = V((i ? 0.85 : -0.85) + (Math.random() - 0.5) * 0.5, 0.35, 2.0 + (Math.random() - 0.5) * 1.1), way = end.clone().sub(from).setY(0), axis = V(way.z, 0, -way.x).normalize(), turns = TAU * 2 + Math.random() * 0.5, yaw = (Math.random() - 0.5) * 0.9; m.rotation.set(...TOP[n]);
      this.job(1.25, (t) => { const q = 1 - (1 - t) ** 2.1, hop = t < 0.45 ? 1.15 * (1 - t / 0.45) + 3.2 * (t / 0.45) * (1 - t / 0.45) : t < 0.74 ? 2.6 * ((t - 0.45) / 0.29) * (1 - (t - 0.45) / 0.29) * 0.9 : t < 0.9 ? 0.5 * ((t - 0.74) / 0.16) * (1 - (t - 0.74) / 0.16) : 0; d.visible = true; d.position.lerpVectors(from, end, q); d.position.y = 0.35 + hop; d.setRotationFromAxisAngle(axis, turns * (q - 1)); d.rotateY(yaw * q); if (t === 1) done(); }, 0.25 + i * 0.08);
    })));
  }
  faceMiddle(g) { g.faceTo = Math.atan2(-g.pos.x, -g.pos.z); }
  own(i, player) { this.owner[i] = player; const s = this.board.spaces[i], [ox, oz] = s.out, x = s.x + ox * (DEEP / 2 - 0.13), z = s.z + oz * (DEEP / 2 - 0.13), spring = new Spring(0, 260, 13); if (player == null) { this.strips.set(i, x, 0, z, { size: 0 }); return this.dirty(); } this.job(0.9, (t) => { this.strips.set(i, x, 0, z, { turn: ox ? Math.PI / 2 : 0, wide: WIDE - 0.1, tall: Math.max(0.01, t === 1 ? 1 : spring.to(1, 1 / 45)), colour: COLOURS[player] }); this.dirty(); }); }
  raise(i, level) { // huts, and at 5 one dollhouse in their place
    const was = this.built[i] ?? 0, s = this.board.spaces[i], [ox, oz] = s.out, q = DEEP / 2 - BAND / 2, x = s.x - ox * q, z = s.z - oz * q, place = (j) => { const a = ox ? V(x, 0, z + 0.03 + (j - 1.5) * 0.345) : V(x + (j - 1.5) * 0.345, 0, z + 0.02); return a; }; this.built[i] = level;
    const drop = (many, id, p, size = 1, late = 0) => { const y = new Spring(1, 200, 12); this.job(0.9, (t) => { const fall = keep(t / 0.35, 0, 1), sq = t > 0.35 ? y.to(1, 1 / 50) : 1; if (fall === 1 && !y.hit) { y.hit = true; y.d = -7; } many.set(id, p.x, 2.4 * (1 - fall * fall), p.z, { size, turn: many === this.huts && ox ? Math.PI / 2 : 0, tall: t === 1 ? 1 : sq, wide: 1 / Math.sqrt(Math.max(0.3, sq)) }); this.dirty(); }, late); };
    for (let j = 0; j < 4; j++) { const on = level < 5 && j < level; if (on && (j >= was || was === 5)) drop(this.huts, i * 4 + j, place(j), 1, (j - (was === 5 ? 0 : was)) * 0.12); else if (!on) this.huts.set(i * 4 + j, 0, 0, 0, { size: 0 }); }
    if (level === 5 && was !== 5) drop(this.manors, i, V(x, 0, z), ox ? 0.95 : 1.05); else if (level < 5) this.manors.set(i, 0, 0, 0, { size: 0 }); this.dirty();
  }
  pay(a, b, n = 8) { // buttons fly over, one after another. a or b can be null: the bank
    const bank = V(0, 1.2, -1.6), head = (g) => (g ? V(g.pos.x, g.pos.y + g.tall * g.size * 0.6, g.pos.z) : bank); return Promise.all(Array.from({ length: n }, (_, i) => new Promise((done) => { const id = this.coinAt++ % 40, from = head(a), to = head(b), off = (Math.random() - 0.5) * 0.7; this.job(0.75, (t) => { const q = ease(t); this.coins.set(id, from.x + (to.x - from.x) * q + off * Math.sin(t * Math.PI), from.y + (to.y - from.y) * q + 2.4 * Math.sin(t * Math.PI), from.z + (to.z - from.z) * q, { turn: t * 9 + i, tip: t * 11 + i, size: t === 1 ? 0 : 1.25 * Math.min(1, 6 * t, 6 * (1 - t) + 0.3) }); if (t === 1) { if (b) b.fig.tall.d += 1.1; done(); } }, i * 0.075); }))); }
  // The cake cover: 0 down, 1 on the table behind the board. It goes up, over and down again, so that nobody has to go through the glass
  async jail(g) { const J = `${this.board.spaces.length / 4}`; g.fig.play("hurt"); this.lidTo = 1; await this.wait(this.lid.v < 0.9 ? 0.8 : 0.35); this.jailed.add(g); g.came = ++this.came; await this.fly(g, J); await this.wait(0.3); this.lidTo = 0; await this.wait(0.8); this.crowd("cheer"); g.fig.play("sad"); await this.wait(0.5); }
  async free(g) { this.lidTo = 1; await this.wait(0.75); this.jailed.delete(g); g.came = ++this.came; g.fig.play("cheer"); this.settle(); await this.wait(0.6); if (this.jailed.size) { this.lidTo = 0; await this.wait(0.6); } }
  tick(dt) {
    this.arrange(); for (const g of this.guests) { const w = g.go; if (g.lately && (g.lately.left -= dt) < 0) g.lately = null; if (w) g.sizeTo = w.i === 0 && w.lift[0] ? Math.min(w.small, 0.82) : w.i >= w.ids.length - 1 ? w.end ?? 0.82 : 0.82; else if (!g.flying) g.to = (this.plan.get(g) ?? g.pos).clone(); } super.tick(dt); for (const a of this.acting) a.tick?.(dt * this.quick); this.watch(dt * this.quick);
    const v = Math.max(0, this.lid.to(this.lidTo, dt)), away = smooth(0.3, 0.75, v), { glass, home } = this.place; glass.position.set(home[0] - 0.3 * away, 0.06 + 2.3 * smooth(0, 0.3, v) - 2.74 * smooth(0.72, 1, v), home[1] - 2.75 * away); glass.rotation.x = -0.25 * Math.sin(Math.PI * smooth(0.2, 0.9, v));
  }
}
export { GROUPS };
