// What only some ways to play need on the board: billboard towers, the landlord (a giant duck), its golden egg, a wave that
// goes over one side, and the mark that shows a space.
import { Color, Group, InstancedMesh, Mesh, MeshBasicMaterial, Object3D, PlaneGeometry, Vector3 } from "../three.js";
import { Clay, clay, paint, smooth } from "../kit.js";
import { Guest, Spring } from "../guests.js";
import { COLOURS, crownMesh } from "../stage.js";
import { DEEP, GROUPS } from "./board.js";

const V = (x, y, z) => new Vector3(x, y, z), TAU = Math.PI * 2, ease = (t) => t * t * (3 - 2 * t), keep = (v, a, b) => Math.min(b, Math.max(a, v));
// --- Towers of billboards --------------------------------------------------------------------------------------------------------
export class Towers {
  constructor(T, n, goal) {
    Object.assign(this, { T, n, goal, lists: Array.from({ length: n }, () => []) }); this.high = Math.min(0.36, 4.6 / goal); const k = new Clay(0.9); k.box(0, [0, 0.5, 0], [1, 0.92, 1], paint("#ffffff", { r: 0.4 }), { bevel: 0.06 });
    this.mesh = new InstancedMesh(k.geometry(), clay({ rimMuch: 0.12 }), n * 30); this.mesh.frustumCulled = false; this.mesh.castShadow = this.mesh.receiveShadow = true; T.scene.add(this.mesh); this.o = new Object3D(); this.col = new Color(); this.moving = new Map();
    const I = T.board.half - DEEP, row = n > 4 ? Math.ceil(n / 2) : n; this.spots = Array.from({ length: n }, (_, p) => { const r = Math.floor(p / row), m = Math.min(row, n - r * row); return [((p % row) - (m - 1) / 2) * Math.min(2.5, (I * 1.8) / row), n > 4 ? (r ? 1.1 : -1.9) : -0.9]; });
    const b = new Clay(1); this.spots.forEach(([x, z], p) => { const c = COLOURS[p], y = goal * this.high + 0.24; b.lathe(0, [x, 0, z], [[0, 0.2], [0.78, 0.2], [0.86, 0.12], [0.9, 0]], paint(c), { seg: 26, crease: 0.9 }); b.rod(0, [x - 0.86, 0, z - 0.1], [x - 0.86, y + 0.55, z - 0.1], 0.045, paint("#fffaf0"), { seg: 7 }); b.slab(0, [x - 0.86, y, z - 0.1], [[0, 0], [0.62, 0.22], [0, 0.45]], 0.06, paint(c), { bevel: 0.015 }); }); this.base = new Mesh(b.geometry(), clay({ rimMuch: 0.12 })); this.base.castShadow = true; T.scene.add(this.base); this.draw();
  }
  top(p) { const [x, z] = this.spots[p]; return V(x, 0.2 + this.lists[p].reduce((a, b) => a + b.tall, 0) * this.high, z); }
  set(lists) { this.lists = lists.map((l) => l.map((b) => ({ ...b }))); this.draw(); }
  colour(b) { return b.i === null ? "#fffaf0" : GROUPS[this.T.board.spaces[b.i].group]; }
  draw() { let n = 0; const { o, mesh } = this; this.lists.forEach((l, p) => { let y = 0.2; const [x, z] = this.spots[p]; l.forEach((b, j) => { const m = this.moving.get(b) ?? [0, 0, 0], tall = b.tall * this.high; o.position.set(x + m[0], y + m[1], z); o.rotation.set(0, Math.sin(j * 5.3) * 0.07, m[2]); o.scale.set(1.22, tall, 1.0); o.updateMatrix(); mesh.setMatrixAt(n, o.matrix); mesh.setColorAt(n++, this.col.set(this.colour(b))); y += tall; }); }); mesh.count = n; mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true; this.T.dirty(); }
  put(p, b) { const q = { ...b }; this.lists[p].push(q); return new Promise((done) => this.T.job(0.55, (t) => { const f = Math.min(1, t / 0.7); this.moving.set(q, [0, 3.4 * (1 - f * f) + (t > 0.7 ? 0.18 * Math.sin(((t - 0.7) / 0.3) * Math.PI) : 0), 0]); if (t === 1) this.moving.delete(q); this.draw(); if (t === 1) done(); })); }
  drop(p) { const q = this.lists[p].at(-1); if (!q) return Promise.resolve(); return new Promise((done) => this.T.job(0.6, (t) => { this.moving.set(q, [t * 2.1, 0.5 * Math.sin(t * Math.PI) - 1.2 * t * t, -t * 1.6]); if (t === 1) { this.moving.delete(q); this.lists[p].splice(this.lists[p].indexOf(q), 1); } this.draw(); if (t === 1) done(); })); }
}
// --- The landlord ----------------------------------------------------------------------------------------------------------------
export class Duck {
  constructor(T, at) {
    Object.assign(this, { T, at, grow: 1, size: new Spring(0.2, 60, 9), face: 0, up: 0, rides: null, tiny: false }); this.fig = new Guest("duck"); T.scene.add(this.fig.group); this.pos = T.middle(at, 1.15); this.to = this.pos.clone(); const k = new Clay(0.9); k.lathe(0, [0, 0, 0], [[0, 0.5], [0.3, 0.5], [0.32, 0.06], [0.56, 0.02], [0.56, -0.05], [0, -0.05]], paint("#4b3f66"), { seg: 22, crease: 0.9 }); k.lathe(0, [0, 0.07, 0], [[0.335, 0.1], [0.335, 0], [0.3, 0]], paint("#ee4b52"), { seg: 22 });
    this.hat = new Mesh(k.geometry(), clay({ rimMuch: 0.14 })); this.hat.castShadow = true; this.fig.mesh.geometry.computeBoundingBox(); this.tall = this.fig.mesh.geometry.boundingBox.max.y; this.hat.position.y = this.tall - 0.1; this.hat.scale.setScalar(0.62); this.fig.bones.find((b) => b.name === "body").add(this.hat); // a landlord's hat
  }
  get big() { return Math.max(0.05, this.size.v) * 1.75; }
  set(at, grow, rider) { this.at = at; this.grow = grow; this.to = this.T.middle(at, 1.15); this.pos.copy(this.to); this.rider(rider); }
  rider(kind) { if (this.rides?.kind === kind) return; if (this.rides) { this.T.scene.remove(this.rides.fig.group); this.rides = null; } if (kind) { const fig = new Guest(kind); this.T.scene.add(fig.group); this.rides = { kind, fig }; } this.hat.visible = !kind; }
  async walk(way, step) { // heavy hops. The board shakes at each
    const { T } = this; for (const i of way) { const from = this.pos.clone(), end = T.middle(i, 1.15), high = 1.1; this.face = Math.atan2(end.x - from.x, end.z - from.z); await new Promise((done) => T.job(0.42, (t) => { const u = smooth(0.12, 1, t); this.pos.lerpVectors(from, end, u); this.up = 4 * high * u * (1 - u); if (t === 1) done(); })); this.at = i; this.fig.land(1.5); if (!this.tiny) T.shake(0.16); step?.(i); } this.face = 0;
  }
  async swallow(g) { const { T } = this, from = g.pos.clone(), high = this.big * this.tall; g.flying = true; g.fig.play("hurt"); this.face = Math.atan2(from.x - this.pos.x, from.z - this.pos.z); this.fig.play("jump"); await new Promise((done) => T.job(0.6, (t) => { const u = ease(t); g.pos.set(from.x + (this.pos.x - from.x) * u, from.y + high * 0.62 * u, from.z + (this.pos.z - from.z) * u); g.up = Math.sin(t * Math.PI) * 1.2; if (t === 1) done(); })); g.fig.group.visible = false; for (const a of g.allies) a.fig.group.visible = false; g.gone = true; g.up = 0; g.pos.y = -30; this.size.d += 3; this.fig.play("cheer"); await T.wait(0.55); this.fig.play("idle"); this.face = 0; }
  async spit(g, to) { const { T } = this; g.pos.set(this.pos.x, this.big * this.tall * 0.6, this.pos.z); g.gone = false; g.fig.group.visible = true; for (const a of g.allies) { a.fig.group.visible = true; a.pos.copy(g.pos); } this.size.d -= 2.5; this.fig.play("hurt"); await T.fly(g, `${to}`); }
  tick(dt) {
    const s = this.size.to(this.tiny ? 0.32 : this.grow, dt), { fig } = this; this.lively = Math.abs(s - (this.tiny ? 0.32 : this.grow)) > 0.01; const want = this.face || Math.atan2(this.T.eye.x - this.pos.x, this.T.eye.z - this.pos.z) * 0.8; let d = want - (this.now ?? 0); d = Math.atan2(Math.sin(d), Math.cos(d)); this.now = (this.now ?? 0) + d * (1 - Math.exp(-dt * 9)); void s;
    fig.group.position.set(this.pos.x, this.pos.y + this.up, this.pos.z); fig.group.rotation.y = this.now; fig.group.scale.setScalar(this.big); fig.tick(dt); if (this.rides) { const r = this.rides.fig; r.group.position.set(this.pos.x, this.pos.y + this.up + this.big * this.tall * 0.93, this.pos.z); r.group.rotation.y = this.now; r.group.scale.setScalar(0.34 + 0.38 * Math.min(1, this.size.v)); r.tick(dt); }
  }
}
// --- The golden egg, and a crown over whoever is the richest ------------------------------------------------------------------------
export class Egg {
  constructor(T) { const k = new Clay(0.9); k.ball(0, [0, 0.46, 0], [0.36, 0.47, 0.36], paint("#ffcf3a", { r: 0.12, g: 0.12 }), { seg: [22, 16], warp: (v) => { if (v.y > 0.46) { const q = 1 - (v.y - 0.46) * 0.35; v.x *= q; v.z *= q; } } }); k.lathe(0, [0, 0, 0], [[0.3, 0.16], [0.46, 0.12], [0.44, 0.02], [0, 0]], paint("#c98a4b"), { seg: 20 }); this.mesh = new Mesh(k.geometry(), clay({ rimMuch: 0.4 })); this.mesh.castShadow = true; this.T = T; this.on = new Spring(0, 200, 11); this.at = null; T.scene.add(this.mesh); this.crown = crownMesh(); this.crown.scale.setScalar(0.55); T.scene.add(this.crown); this.top = null; }
  set(at) { if (at !== null) { this.at = at; this.mesh.position.copy(this.T.middle(at, 0.95)); this.on.v = Math.min(this.on.v, 0.3); } this.want = at === null ? 0 : 1; }
  tick(dt) { const v = Math.max(0, this.on.to(this.want ?? 0, dt)); this.mesh.visible = v > 0.02; this.mesh.scale.setScalar(v * 1.15); this.mesh.rotation.z = 0.06 * Math.sin(this.T.t * 3); const g = this.T.guests[this.top]; this.crown.visible = !!g && !g.gone; if (g) { this.crown.position.set(g.pos.x, g.pos.y + g.up + g.tall * g.size + 0.5 + 0.05 * Math.sin(this.T.t * 2.4), g.pos.z); this.crown.rotation.y = this.T.t; } }
}
// --- Something rolls over one side of the board ------------------------------------------------------------------------------------
const LOOK = { house: ["#b9b2c4", "#8f88a0"], seaside: ["#5ec4ee", "#dff6ff"], snow: ["#ffffff", "#d3e6f6"], sweets: ["#ffe6b8", "#f8bdd2"], moon: ["#7ef0d8", "#b58cff"] };
export class Wave {
  constructor(T) { this.T = T; const k = new Clay(1); k.ball(0, [0, 0, 0], 0.62, paint("#ffffff", { r: 0.3 }), { seg: [16, 11] }); this.mesh = new InstancedMesh(k.geometry(), clay({ rimMuch: 0.25 }), 40); this.mesh.frustumCulled = false; this.mesh.visible = false; T.scene.add(this.mesh); this.o = new Object3D(); }
  go(side, theme) { // from outside, over the spaces, and away
    const { T, mesh, o } = this, H = T.board.half, c = LOOK[theme], [ox, oz] = [[-1, 0], [0, -1], [1, 0], [0, 1]][side]; for (let i = 0; i < 40; i++) mesh.setColorAt(i, new Color(c[i % 2])); mesh.instanceColor.needsUpdate = true; mesh.visible = true;
    return new Promise((done) => T.job(1.5, (t) => { for (let i = 0; i < 40; i++) { const late = (i % 4) * 0.07 + 0.05 * Math.sin(i * 7.1), q = keep((t - late) / (1 - 0.3), 0, 1), along = -H + ((Math.floor(i / 4) + 0.5) / 10) * 2 * H, far = H + 2.4 - q * 6.2; o.position.set(ox ? ox * far : along, 0.35 + 1.5 * Math.sin(q * Math.PI) + 0.25 * Math.sin(i * 3 + q * 9), oz ? oz * far : along); o.scale.setScalar(Math.max(0.001, Math.sin(Math.min(1, q * 1.02) * Math.PI) * (1.1 + 0.4 * Math.sin(i * 5)))); o.rotation.set(q * 7, i, 0); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); } mesh.instanceMatrix.needsUpdate = true; if (t === 1) { mesh.visible = false; done(); } }));
  }
}
// --- Marks on spaces -----------------------------------------------------------------------------------------------------------------
export class Lid { // list: [space, colour]. They lie on the board and breathe a little
  constructor(T) { this.T = T; this.group = new Group(); T.scene.add(this.group); this.on = []; this.key = ""; }
  set(list = []) { const key = JSON.stringify(list); if (key === this.key) return; this.key = key; for (const m of this.group.children) { m.geometry.dispose(); m.material.dispose(); } this.group.clear(); for (const [i, c] of list) { const s = this.T.board.spaces[i], m = new Mesh(new PlaneGeometry(s.w - 0.08, s.d - 0.08).rotateX(-Math.PI / 2), new MeshBasicMaterial({ color: c, transparent: true, opacity: 0.4, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); m.position.set(s.x, 0.02, s.z); this.group.add(m); } this.lively = list.length > 0; }
  tick() { if (!this.lively) return; const o = 0.34 + 0.16 * Math.sin(this.T.t * 4); for (const m of this.group.children) m.material.opacity = o; }
}
