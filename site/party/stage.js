// The table: one board with its tiles, guests and allies, and the camera over it. It is made to keep devices cool:
//   - everything that stands still is one mesh, and its shadow is only drawn again when a part of the board moves
//   - guests have a soft round shadow, which costs nearly nothing
//   - it says how many pictures a second are worth drawing now. Nothing is drawn while the page is hidden
//   - if the device can't keep up, the picture gets a little coarser by itself
import { CanvasTexture, CircleGeometry, Color, DynamicDrawUsage, Group, InstancedBufferAttribute, InstancedMesh, Mesh, MeshLambertMaterial, Object3D, PerspectiveCamera, PlaneGeometry, SRGBColorSpace, Scene, ShaderMaterial, Sprite, SpriteMaterial, Vector3 } from "./three.js";
import { BOARDS, SWAPS, TILES, layTiles } from "./boards.js";
import { ALLIES, GUESTS, Guest, Spring } from "./guests.js";
import { Clay, clay, dice, paint, smooth } from "./kit.js";
import { Picture, lights } from "./light.js";
import { ORDER, backdrop, tileSheet } from "./paper.js";
import { PLACES } from "./places.js";

export const COLOURS = ["#f04a50", "#2f8ff0", "#2fbf71", "#ffc02e", "#9a5cf0", "#ff7ab0", "#14b3b8", "#ff8a2e"]; // one for each player
const V = (x, y, z) => new Vector3(x, y, z), TAU = Math.PI * 2, ease = (t) => t * t * (3 - 2 * t), keep = (v, a, b) => Math.min(b, Math.max(a, v));
const swing = (t) => { const c = 1.9; return t < 0.5 ? ((2 * t) ** 2 * ((c + 1) * 2 * t - c)) / 2 : ((2 * t - 2) ** 2 * ((c + 1) * (2 * t - 2) + c) + 2) / 2; }; // a little back first, and a little too far
const pop = (t) => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2;
const round = (a) => { a %= TAU; return a > Math.PI ? a - TAU : a < -Math.PI ? a + TAU : a; };
export const phone = () => matchMedia("(pointer: coarse)").matches;

export function crownMesh() {
  const k = new Clay(0.9), gold = paint("#ffc62e", { c2: "#f5a81c", r: 0.2 });
  k.lathe(0, [0, 0, 0], [[0.4, 0.14], [0.45, 0.1], [0.45, -0.12], [0.4, -0.16], [0.34, -0.12], [0.34, 0.1]], gold, { seg: 30 });
  for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU, x = Math.sin(a), z = Math.cos(a); k.cone(0, [x * 0.39, 0.06, z * 0.39], 0.19, 0.5, gold, { rot: [z * 0.16, 0, -x * 0.16], seg: 12 }); k.ball(0, [x * 0.47, 0.57, z * 0.47], 0.095, paint("#ff5a6e", { r: 0.15 }), { seg: [12, 9] }); k.ball(0, [x * 0.445, -0.01, z * 0.445], [0.07, 0.07, 0.05], paint(i % 2 ? "#5cc8ff" : "#fffdf6", { r: 0.15 }), { rot: [0, a, 0], seg: [10, 7] }); }
  return new Mesh(k.geometry(), clay({ rimMuch: 0.25 }));
}
export function dieMesh(colour) {
  const k = new Clay(1), dot = paint("#fffdf6", { r: 0.4 }), q = 0.361, two = [[-1, -1], [1, 1]], four = [...two, [-1, 1], [1, -1]];
  k.box(0, [0, 0, 0], [0.72, 0.72, 0.72], paint(colour, { r: 0.3 }), { bevel: 0.1 });
  for (const [list, f] of [[[[0, 0]], (x, y) => [x, y, q]], [[...four, [-1, 0], [1, 0]], (x, y) => [x, y, -q]], [two, (x, y) => [q, x, y]], [[...four, [0, 0]], (x, y) => [-q, x, y]], [[...two, [0, 0]], (x, y) => [x, q, y]], [four, (x, y) => [x, -q, y]]]) for (const [x, y] of list) { const p = f(x * 0.17, y * 0.17); k.ball(0, p, p.map((v) => (Math.abs(v) === q ? 0.014 : 0.07)), dot, { seg: [12, 6] }); }
  return new Mesh(k.geometry(), clay({ rimMuch: 0.2 }));
}
// Follows something smoothly, without ever jumping or going too far
export class Chase { constructor() { this.v = V(0, 0, 0); } to(at, goal, secs, dt) { if (!dt) return; const w = 2 / secs, x = w * dt, f = 1 / (1 + x + 0.48 * x * x + 0.235 * x ** 3); for (const q of ["x", "y", "z"]) { const d = at[q] - goal[q], m = (this.v[q] + w * d) * dt; this.v[q] = (this.v[q] - w * m) * f; at[q] = goal[q] + (d + m) * f; } } }

// A soft shadow and a ring in the player's colour under everyone, all in one drawing
export class Feet {
  constructor(scene, most) {
    const g = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2); this.rings = new InstancedBufferAttribute(new Float32Array(most * 4), 4); this.rings.setUsage(DynamicDrawUsage); this.darks = new InstancedBufferAttribute(new Float32Array(most), 1); this.darks.setUsage(DynamicDrawUsage); g.setAttribute("ring", this.rings); g.setAttribute("dark", this.darks);
    const m = new ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, vertexShader: "attribute vec4 ring; attribute float dark; varying vec4 c; varying vec2 at; varying float d; void main() { c = ring; d = dark; at = position.xz * 2.0; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }", fragmentShader: "varying vec4 c; varying vec2 at; varying float d; void main() { float r = length(at), far = mix(0.74, 0.5, 1.0 - d), shade = (1.0 - smoothstep(0.12, far, r)) * 0.5 * d, line = smoothstep(0.76, 0.8, r) * (1.0 - smoothstep(0.94, 0.98, r)) * c.a; gl_FragColor = vec4(mix(vec3(0.16, 0.08, 0.14), c.rgb, line), max(shade, line));\n#include <colorspace_fragment>\n}" });
    this.mesh = new InstancedMesh(g, m, most); this.mesh.count = 0; this.mesh.frustumCulled = false; scene.add(this.mesh); Object.assign(this, { most, n: 0, o: new Object3D(), col: new Color() });
  }
  start() { this.n = 0; }
  put(p, high, size, c) { if (this.n >= this.most) return; const { o, n, col } = this, near = 1 / (1 + high * 0.9); o.position.set(p.x, p.y + 0.012, p.z); o.scale.setScalar(size); o.updateMatrix(); this.mesh.setMatrixAt(n, o.matrix); this.darks.setX(n, near); if (c) { col.set(c); this.rings.setXYZW(n, col.r, col.g, col.b, 1); } else this.rings.setXYZW(n, 0, 0, 0, 0); this.n++; }
  done() { this.mesh.count = this.n; for (const q of [this.mesh.instanceMatrix, this.rings, this.darks]) q.needsUpdate = true; }
}
export class Table {
  constructor(canvas, { place = "table", tiles = null, seed = 7, state = 0, board = BOARDS[place], build = PLACES[place] } = {}) { // another game can bring its own board, and how to build it
    this.picture = new Picture(canvas);
    Object.assign(this, { canvas, board, v: 0, t: 0, quick: 1, jobs: [], guests: [], zoom: 1, yaw: 0, tilt: 0, mode: "far", subject: null, rnd: dice(seed), dummy: new Object3D(), press: new Map() });
    const s = (this.scene = new Scene()); this.light = lights(); s.add(this.light); this.v = state;
    this.place = build(this.board); s.add(this.place.group); this.place.pose(state); s.background = backdrop(...this.place.sky);
    const sh = this.light.key.shadow; sh.autoUpdate = false; sh.needsUpdate = true;
    this.lay(tiles ?? (board.crowns ? layTiles(board, this.rnd) : {})); this.feet = new Feet(s, 44);
    this.crowns = []; if (board.crowns) this.crownsTo([board.crowns[5]]); this.marks = new Map();
    this.camera = new PerspectiveCamera(32, 1, 0.5, 140); this.eye = V(0, 20, 26); this.aim = V(0, 0, 0); this.eyeTo = V(0, 20, 26); this.aimTo = V(0, 0, 0); this.chase = [new Chase(), new Chase()];
    this.look("far", true);
  }
  // --- Tiles ------------------------------------------------------------------------------------------------------------------
  lay(kinds) {
    const ids = (this.ids = Object.keys(this.board.nodes)), n = ids.length, k = new Clay(0.9); this.kinds = { ...kinds };
    k.lathe(0, [0, 0, 0], [[0.62, 0.1], [0.68, 0.13], [0.76, 0.11], [0.78, 0.06], [0.7, 0]], paint("#fffaf0", { r: 0.35 }), { seg: 34 }); k.lathe(0, [0, 0, 0], [[0, 0.004], [0.7, 0.004]], paint("#e8d9bd"), { seg: 24 });
    this.rims = new InstancedMesh(k.geometry(), clay({ rimMuch: 0.1 }), n); this.rims.receiveShadow = true;
    const top = new CircleGeometry(0.645, 36).rotateX(-Math.PI / 2).translate(0, 0.104, 0), m = new MeshLambertMaterial({ map: tileSheet() });
    this.cells = new InstancedBufferAttribute(new Float32Array(n * 3), 3); this.cells.setUsage(DynamicDrawUsage); top.setAttribute("cell", this.cells);
    m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute vec3 cell; varying float lit;").replace("#include <uv_vertex>", "#include <uv_vertex>\nvMapUv = uv * 0.25 + cell.xy; lit = cell.z;"); s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying float lit;").replace("#include <opaque_fragment>", "outgoingLight = mix(outgoingLight, vec3(1.0, 0.97, 0.8), lit);\n#include <opaque_fragment>"); };
    this.tops = new InstancedMesh(top, m, n); this.tops.receiveShadow = true;
    for (const q of [this.rims, this.tops]) { q.frustumCulled = false; this.scene.add(q); }
    ids.forEach((id, i) => { this.show(i, this.kinds[id]); this.put(i); });
  }
  show(i, kind, lit = 0) { const c = ORDER.indexOf(kind); this.cells.setXYZ(i, (c % 4) / 4, 1 - (Math.floor(c / 4) + 1) / 4, lit); this.cells.needsUpdate = true; }
  put(i, { flip = 0, up = 0, size = 1 } = {}) { const o = this.dummy; o.position.copy(this.spotOf(this.ids[i])); o.position.y += up + 0.01; o.rotation.set(flip, 0, 0); o.scale.set(size, 1, size); o.updateMatrix(); for (const q of [this.rims, this.tops]) { q.setMatrixAt(i, o.matrix); q.instanceMatrix.needsUpdate = true; } }
  spotOf(id) { const n = this.board.nodes[id]; return V(...this.board.place(n.at, n.on, this.v)); }
  tap(id, hard = 1) { const i = this.ids.indexOf(id), s = this.press.get(i) ?? new Spring(0, 420, 15); s.d -= 1.5 * hard; this.press.set(i, s); } // someone came down on it: it gives a little
  warn(ids) { if (this.warned) for (const id of this.warned) this.cells.setZ(this.ids.indexOf(id), 0); this.warned = ids; this.cells.needsUpdate = true; } // these will change: they shine now and then
  swap(changes) { // { tile: what it becomes }. They turn over one after another, from the front to the back
    this.warn(null); const list = Object.entries(changes).map(([id, kind]) => ({ id, kind, z: this.spotOf(id).z })).sort((a, b) => b.z - a.z);
    return Promise.all(list.map(({ id, kind }, q) => new Promise((done) => { const i = this.ids.indexOf(id); let changed = false; this.job(0.55, (t) => { if (t > 0.42 && !changed) { changed = true; this.kinds[id] = kind; if (!this.dark) this.show(i, kind); } this.put(i, { flip: ease(t) * TAU, up: 4 * t * (1 - t) * 1.0, size: 1 + 0.12 * Math.sin(t * Math.PI) }); if (t === 1) { this.tap(id, 1.3); done(); } }, q * 0.07); })));
  }
  crownsTo(ids) { while (this.crowns.length < ids.length) { const m = crownMesh(); this.scene.add(m); this.crowns.push({ m, at: null, big: new Spring(0, 170, 11) }); } for (const c of this.crowns) if (!ids.includes(c.at)) c.at = null; for (const id of ids) if (!this.crowns.some((c) => c.at === id)) { const c = this.crowns.find((c) => c.at === null); c.at = id; c.big.v = 0; } }
  // --- Who is here -------------------------------------------------------------------------------------------------------------
  seat(kind, player, at = this.board.start, ally = null) {
    const fig = new Guest(kind), g = { fig, player, at, pos: V(0, 0, 0), up: 0, face: 0, faceTo: 0, size: 1, was: V(0, 0, 0), vel: V(0, 0, 0), push: [0, 0], trail: [], slip: null, allies: [] };
    fig.mesh.geometry.computeBoundingBox(); g.tall = fig.mesh.geometry.boundingBox.max.y + (fig.about.hover ?? 0);
    this.scene.add(fig.group); this.guests.push(g); if (ally) this.befriend(g, ally); this.settle(true); return g;
  }
  befriend(g, kind) { const fig = new Guest(kind); this.scene.add(fig.group); g.allies.push({ kind, fig, pos: g.pos.clone().add(V(-0.6, 0, -0.5)), face: 0, vel: V(0, 0, 0), chase: new Chase() }); if (g.allies.length > 2) this.part(g, g.allies[0].kind); }
  part(g, kind) { const a = g.allies.find((q) => q.kind === kind); if (a) { this.scene.remove(a.fig.group); g.allies.splice(g.allies.indexOf(a), 1); } }
  spotFor(g) { // several on one tile stand round it, a little smaller
    const p = this.spotOf(g.at), all = this.guests.filter((q) => q.at === g.at && !q.go), n = all.length, i = all.indexOf(g); p.y += 0.11; g.sizeTo = n > 4 ? 0.62 : n > 2 ? 0.74 : n > 1 ? 0.84 : 1;
    if (n > 1 && i >= 0) { const a = (i / n) * TAU + 0.5, r = n < 3 ? 0.44 : n < 5 ? 0.56 : 0.8; p.x += Math.sin(a) * r; p.z += Math.cos(a) * r; }
    return p;
  }
  invite(at) { const g = this.seat("host", -1, at); g.fig.mesh.scale.setScalar(1.05); this.host = g; return g; } // the Host walks too, in Against the House
  // Picked up and put down somewhere else
  fly(g, to) { const from = g.pos.clone(); g.at = to; g.slip = null; g.flying = true; const end = this.spotFor(g); return new Promise((done) => this.job(0.95, (t) => { const q = ease(t); g.pos.lerpVectors(from, end, q); g.up = Math.sin(t * Math.PI) * 3.4; g.to = end; g.fig.play(t < 1 ? "jump" : "idle"); g.fig.since = Math.min(g.fig.since, 0.25); if (t === 1) { g.up = 0; g.flying = false; g.fig.land(1); this.tap(to, 1.2); this.settle(); done(); } })); }
  mark(key, kind, at) { // something that lies on a tile: butter, a trap, a pot of coins, or a cross on a treasure map
    this.unmark(key); const k = new Clay(0.9); if (kind === "butter") { k.ball(0, [0, 0.16, 0], [0.5, 0.05, 0.42], paint("#ffe86a", { r: 0.1 }), { seg: [18, 7], warp: (v) => { const w = 1 + 0.16 * Math.sin(Math.atan2(v.x, v.z) * 5); v.x *= w; v.z *= w; } }); k.box(0, [0, 0.27, 0], [0.34, 0.18, 0.3], paint("#ffe05a"), { bevel: 0.04 }); } else if (kind === "trap") { k.box(0, [0, 0.17, 0], [0.9, 0.09, 0.56], paint("#d99a56"), { bevel: 0.03 }); k.ring(0, [0.1, 0.22, 0], 0.24, 0.03, paint("#8f9bb3"), { rot: [-1, 0, 0], seg: [18, 6] }); k.cone(0, [-0.22, 0.2, 0], 0.13, 0.17, paint("#ffd94a"), { seg: 8 }); } else if (kind === "pot") { k.lathe(0, [0, 0.1, 0], [[0.28, 0.5], [0.34, 0.46], [0.42, 0.24], [0.3, 0.02], [0, 0]], paint("#8a5a3a"), { seg: 20 }); for (let i = 0; i < 7; i++) k.lathe(0, [Math.sin(i * 2.4) * 0.14, 0.52 + (i % 3) * 0.06, Math.cos(i * 2.4) * 0.14], [[0, 0.05], [0.13, 0.05], [0.13, 0], [0, 0]], paint("#ffc93e", { r: 0.2 }), { rot: [0.3 * Math.sin(i), 0, 0.4 * Math.cos(i)], seg: 12 }); } else for (const r of [0.78, -0.78]) k.box(0, [0, 0.19, 0], [1.1, 0.06, 0.24], paint("#ff3b4f", { g: 0.15 }), { rot: [0, r, 0], bevel: 0.03 });
    const m = new Mesh(k.geometry(), clay({ rimMuch: 0.2 })); this.scene.add(m); this.marks.set(key, { m, at, up: 0 });
  }
  unmark(key) { const q = this.marks.get(key); if (q) { this.scene.remove(q.m); q.m.geometry.dispose(); this.marks.delete(key); } }
  night(on) { this.dark = on; this.ids.forEach((id, i) => this.show(i, on ? "hidden" : this.kinds[id])); }
  on(pos, up = 0) { const v = pos.clone(); v.y += up; v.project(this.camera); return [(v.x * 0.5 + 0.5) * this.w, (0.5 - v.y * 0.5) * this.h]; } // where that is on the screen
  settle(now = false) { for (const g of this.guests) if (!g.go) { g.to = this.spotFor(g); if (now) { g.pos.copy(g.to); g.size = g.sizeTo; g.allies.forEach((a, i) => a.pos.copy(this.beside(g, i))); } } }
  beside(g, i = 0) { const s = (g.pos.x > 0.5 ? 1 : -1) * (i ? -1 : 1); return V(g.pos.x + 1.02 * s * g.size, g.pos.y, g.pos.z + 0.12); }
  // Moves from tile to tile, each in their own way. step(id) is called at each, and the promise ends at the last
  walk(g, ids, step) {
    return new Promise((done) => {
      const pts = [g.pos.clone(), ...ids.map((id) => { const p = this.spotOf(id); p.y += 0.11; return p; })], far = [0]; for (let i = 1; i < pts.length; i++) far.push(far[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z));
      g.go = { ids, pts, far, i: 0, u: 0, d: 0, v: 0, crouch: 0.15, most: 0.15, step, done }; g.slip = null; g.sizeTo = 1; g.trail = [g.pos.clone()]; this.settle();
    });
  }
  arrive(g, id, hard) { g.at = id; this.tap(id, hard); if (g.count) { g.count.n--; if (g.count.n > 0) g.count.show(g.count.n); else g.count.end(); } g.go.step?.(id); }
  finish(g) { const { done } = g.go; g.go = null; this.settle(); done(); }
  stride(g, dt) { // one moment of walking: gives how the body is moving. lift: over somebody, first up and then along
    const w = g.go, { move, pace, high } = g.fig.about, a = w.pts[w.i], b = w.pts[w.i + 1], n = w.i, last = w.pts.length - 2;
    const turn = () => { const d = b.clone().sub(a); if (Math.hypot(d.x, d.z) > 0.05) g.faceTo = Math.atan2(d.x, d.z); };
    if (move === "hop" || move === "flip" || move === "inch") {
      turn(); const crawl = move === "inch", climb = b.y - a.y, long = pace * keep((w.far[w.i + 1] - w.far[w.i]) / 1.9, 0.6, 1.3) + Math.max(0, climb) * 0.08;
      if (!crawl && w.crouch > 0) { w.crouch -= dt; w.u = 0; if (w.crouch > 0) return { kind: "crouch", u: 1 - w.crouch / w.most, n }; }
      w.u = Math.min(1, w.u + dt / long); const u = w.u, over = w.lift?.[w.i] ?? 0, q = crawl ? smooth(0.12, 0.92, u) : over ? smooth(0.22, 0.8, u) : u, r = over ? u : q; g.pos.lerpVectors(a, b, q); const jump = (crawl ? (Math.abs(climb) > 0.15 ? 0.3 : 0) : high) + Math.max(0, climb) * 0.45 + Math.max(0, w.far[w.i + 1] - w.far[w.i] - 3.2) * 0.5 + over; g.up = 4 * jump * r * (1 - r);
      if (u === 1) { g.up = 0; w.i++; w.u = 0; w.crouch = w.most = w.i > last ? 0 : 0.07; if (!crawl) g.fig.land(1); this.arrive(g, w.ids[w.i - 1], crawl ? 0.5 : 1); if (w.i > last) this.finish(g); }
      return { kind: crawl ? "go" : "air", u, n, speed: 4 };
    }
    // The others keep going: they gather speed, take the bends in a curve, and slow down at the end
    const all = w.far.at(-1), top = 1.95 / pace, ice = move === "slide"; w.v = Math.min(w.v + (ice ? 11 : 16) * dt, top, Math.sqrt(2 * (ice ? 20 : 13) * Math.max(0, all - w.d)) + 0.3); w.d = Math.min(all, w.d + w.v * dt);
    while (w.i < last && w.d >= w.far[w.i + 1]) { w.i++; this.arrive(g, w.ids[w.i - 1], 0.45); }
    const i = w.i, P = (k) => w.pts[keep(k, 0, last + 1)], [p0, p1, p2, p3] = [P(i - 1), P(i), P(i + 1), P(i + 2)], over = w.lift?.[i] ?? 0, r = keep((w.d - w.far[i]) / (w.far[i + 1] - w.far[i] || 1), 0, 1), u = over ? smooth(0.22, 0.8, r) : r, c = (x, y, z, q) => 0.5 * (2 * y + (z - x) * u + (2 * x - 5 * y + 4 * z - q) * u * u + (3 * y - x - 3 * z + q) * u ** 3), climb = p2.y - p1.y, leap = Math.max(0, w.far[i + 1] - w.far[i] - 3.2) + 2 * over, hop = Math.abs(climb) > 0.15 || leap > 0;
    const x = c(p0.x, p1.x, p2.x, p3.x), z = c(p0.z, p1.z, p2.z, p3.z), dx = x - g.pos.x, dz = z - g.pos.z; if (Math.hypot(dx, dz) > 0.002) g.faceTo = Math.atan2(dx, dz);
    g.pos.set(x, p1.y + climb * (hop ? smooth(0.15, 0.7, u) : u), z); g.up = hop ? 4 * (0.28 + Math.max(0, climb) * 0.5 + leap * 0.5) * r * (1 - r) : 0; if (hop && !w.air) w.air = true; if (!hop && w.air) { w.air = false; g.fig.land(0.7); }
    if (w.d >= all) { const f = g.faceTo; g.up = 0; if (ice) g.slip = { s: Object.assign(new Spring(0, 70, 8), { d: 3.6 }), x: Math.sin(f), z: Math.cos(f) }; else g.fig.land(0.35); this.arrive(g, w.ids.at(-1), 0.6); this.finish(g); }
    return { kind: hop && ice ? "air" : "go", u, n: i, speed: w.v };
  }
  // --- Dice --------------------------------------------------------------------------------------------------------------------
  // The die drops in and spins, they crouch and jump into it, and the number comes out and stays to count the steps
  roll(g, n) {
    const m = ((this.die ??= {})[g.player] ??= dieMesh(COLOURS[g.player] ?? "#4b3f66")), top = () => g.pos.y + g.tall * g.size + 1.0; let down = false, up = false, hit = false; this.scene.add(m); g.count?.end(true);
    return new Promise((done) => this.job(1.75, (t) => {
      const s = t * 1.75; if (s > 0.62 && !down) { down = true; g.fig.play("crouch"); } if (s > 0.8 && !up) { up = true; g.fig.play("jump"); }
      if (s < 0.98) { m.position.set(g.pos.x, top() + 1.6 * (1 - Math.min(1, pop(Math.min(1, s / 0.34)))) + 0.05 * Math.sin(s * 9), g.pos.z); m.scale.setScalar(Math.max(0.01, Math.min(1, s / 0.2))); m.rotation.set(s * 11, s * 14, s * 6); }
      else { if (!hit) { hit = true; this.number(g, n); } const q = Math.min(1, (s - 0.98) / 0.2); m.position.y = top() + 0.7 * q; m.scale.set(1 + 0.5 * Math.sin(q * 3.1), 1 - 0.4 * Math.sin(q * 3.1), 1 + 0.5 * Math.sin(q * 3.1)).multiplyScalar(Math.max(0.01, 1 - q * q)); if (q === 1) m.visible = false; }
      if (t === 1) { this.scene.remove(m); m.visible = true; done(); }
    }));
  }
  number(g, n) {
    const face = (v) => ((this.digits ??= {})[v] ??= (() => { const c = document.createElement("canvas"); c.width = c.height = 128; const q = c.getContext("2d"); q.font = '900 96px system-ui,"Segoe UI",sans-serif'; q.textAlign = "center"; q.textBaseline = "middle"; q.lineJoin = "round"; q.lineWidth = 22; q.strokeStyle = "#4a2b52"; q.strokeText(v, 64, 68); q.fillStyle = "#ffffff"; q.fillText(v, 64, 68); const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; return t; })());
    const s = new Sprite(new SpriteMaterial({ map: face(n), depthTest: false, transparent: true })), size = new Spring(0.2, 260, 14); this.scene.add(s); s.renderOrder = 5;
    const me = (g.count = { n, show: (v) => { s.material.map = face(v); size.d += 5; }, end: (now) => { me.over = true; if (now) me.gone(); }, gone: () => { this.scene.remove(s); s.material.dispose(); if (g.count === me) g.count = null; }, tick: (dt) => { const v = size.to(me.over ? 0 : 1.15, dt); s.scale.setScalar(Math.max(0.001, v)); s.position.set(g.pos.x, g.pos.y + g.up * 0.5 + g.tall * g.size + 0.62, g.pos.z); if (me.over && v < 0.08) me.gone(); } });
  }
  // --- The moving part ---------------------------------------------------------------------------------------------------------------
  turn(state) { // it goes on to another place, with whoever is on it. How long it takes depends on how far
    const from = this.v, n = this.board.states; let to = Math.floor(from) - (Math.floor(from) % n) + (state % n); if (to <= from) to += n; const on = (id) => this.board.nodes[id].on;
    return new Promise((done) => this.job(1.9, (t) => {
      const riders = this.guests.filter((g) => on(g.at) && !g.go), was = riders.map((g) => this.spotOf(g.at)); this.v = t === 1 ? state % n : from + (to - from) * (n > 4 || this.board.part === "water" || this.board.part === "train" ? ease(t) : swing(t)); this.place.pose(this.v); this.ids.forEach((id, i) => { if (on(id)) this.put(i); });
      riders.forEach((g, i) => { const now = this.spotOf(g.at), a = this.spotOf(g.at).sub(was[i]); g.to = this.spotFor(g); g.pos.copy(g.to); if (this.board.part === "tray" || this.board.part === "stage") { const d = ((to - from) / 1) * 0; g.face += d; } for (const q of g.allies) q.pos.add(a); void now; });
      this.light.key.shadow.needsUpdate = true; if (t === 1) done();
    }));
  }
  job(secs, f, wait = 0) { this.jobs.push({ secs, f, at: -wait }); }
  wait(secs) { return new Promise((done) => this.job(secs, (t) => { if (t === 1) done(); })); }
  // --- The camera ----------------------------------------------------------------------------------------------------------------
  // "far": the whole board. "near": follows someone. Dragging turns it, pinching or the wheel zooms
  look(mode, now = false, who = this.subject) { this.mode = mode; this.subject = who; if (mode === "far") { this.zoom = 1; this.yaw = this.tilt = 0; } this.frame(0, now); }
  frame(dt, now = false) {
    const c = this.camera, wide = c.aspect, far = this.mode === "far" || !this.subject, [W, D] = this.board.size, [cx, cz] = this.board.centre, half = Math.tan((c.fov * Math.PI) / 360), tallScreen = wide < 0.8;
    if (far) { const up = (tallScreen ? 1.05 : 0.92) + this.tilt, e = keep(up, 0.3, 1.4), d = Math.max((W / 2 + 0.5) / (half * wide) + D * 0.3, (D * 0.5 * Math.sin(0.92) + 1.2) / half + 3) / this.zoom, a = this.yaw; this.aimTo.set(cx, 0.4, cz + (tallScreen ? 0 : 0.5)); this.eyeTo.set(this.aimTo.x + Math.sin(a) * Math.cos(e) * d, this.aimTo.y + Math.sin(e) * d, this.aimTo.z + Math.cos(a) * Math.cos(e) * d); }
    else { const g = this.subject, p = g.pos, lead = g.go ? 0.9 : 0, d = (tallScreen ? 14.5 : 12.5) / this.zoom, e = keep(0.72 + this.tilt, 0.2, 1.35), a = this.yaw - p.x * 0.02; this.aimTo.set(p.x * 0.96 + Math.sin(g.faceTo) * lead, p.y + 0.95, p.z - 0.2 + Math.cos(g.faceTo) * lead); this.eyeTo.set(this.aimTo.x + Math.sin(a) * Math.cos(e) * d, this.aimTo.y + Math.sin(e) * d, this.aimTo.z + Math.cos(a) * Math.cos(e) * d); }
    if (now) { this.eye.copy(this.eyeTo); this.aim.copy(this.aimTo); for (const q of this.chase) q.v.set(0, 0, 0); } else { const secs = this.held ? 0.12 : 0.42; this.chase[0].to(this.eye, this.eyeTo, secs, dt); this.chase[1].to(this.aim, this.aimTo, secs, dt); }
    c.position.copy(this.eye); c.lookAt(this.aim);
  }
  resize(w, h, ratio = null) { // no more points than the eye can use at this size, or the device can keep up with
    Object.assign(this, { w, h }); const own = window.devicePixelRatio || 1, want = ratio ?? Math.min(own, 1.6, Math.sqrt(1.7e6 / (w * h))) * (this.coarse ?? 1);
    this.picture.resize(w, h, ratio ?? Math.max(want, Math.min(0.85, own))); this.fit(0, true); this.frame(0, true); this.arena?.resize(w, h);
  }
  // edges: how much of the screen the panels cover: [top, right, bottom, left]. The board moves into the rest
  panels(edges) { this.edgesTo = edges; }
  fit(dt, now = false) {
    const to = (this.edgesTo ??= [0, 0, 0, 0]), e = (this.edges ??= [...to]); let d = 0; to.forEach((v, i) => { const q = now ? 1 : 1 - Math.exp(-dt * 9); d += Math.abs(v - e[i]); e[i] += (v - e[i]) * q; }); if (!now && d < 0.5) { this.moving = false; return; } this.moving = true;
    const [t, r, b, l] = e, w = Math.max(90, this.w - l - r), h = Math.max(90, this.h - t - b), c = this.camera; c.aspect = w / h; c.fov = w < h ? 40 : 32; c.setViewOffset(w, h, -l, -t, this.w, this.h);
  }
  // Times a few pictures at the start and makes them smaller if the graphics chip would be busy for more than about a third of the time
  gauge() {
    const gl = this.picture.renderer.getContext(), px = new Uint8Array(4), took = []; for (let i = 0; i < 9; i++) { const a = performance.now(); this.draw(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); took.push(performance.now() - a); }
    const ms = took.sort((a, b) => a - b)[4], most = 7; if (ms > most) { this.coarse = Math.max(0.6, Math.sqrt(most / ms)); this.resize(this.w, this.h); } return ms;
  }
  get busy() { return this.arena || this.lively || this.moving || this.jobs.length > 0 || this.held || this.guests.some((g) => g.go || g.slip || g.count || g.fig.act !== "idle") || this.eye.distanceToSquared(this.eyeTo) > 0.002; }
  // --- Every picture -----------------------------------------------------------------------------------------------------------------
  tick(dt) {
    dt *= this.quick; this.t += dt; const t = this.t;
    for (const j of [...this.jobs]) { j.at += dt; if (j.at < 0) continue; const q = Math.min(1, j.at / j.secs); if (q === 1) this.jobs.splice(this.jobs.indexOf(j), 1); j.f(q); }
    for (const [i, s] of this.press) { const v = s.to(0, dt); this.put(i, { up: v }); if (Math.abs(v) < 0.002 && Math.abs(s.d) < 0.02) { this.put(i); this.press.delete(i); } }
    this.feet.start(); const under = (...a) => this.feet.put(...a);
    for (const g of this.guests) {
      let how = {}; if (g.go) how = this.stride(g, dt);
      else if (g.to && !g.flying) { const d = g.to.clone().sub(g.pos); g.pos.addScaledVector(d, 1 - Math.exp(-dt * 9)); const { at } = g; if (!this.board.nodes[at].on || !this.jobs.length) g.faceTo = Math.atan2(this.eye.x - g.pos.x, this.eye.z - g.pos.z) * 0.85; }
      let sx = 0, sz = 0; if (g.slip) { const v = g.slip.s.to(0, dt); sx = g.slip.x * v; sz = g.slip.z * v; if (Math.abs(v) < 0.004 && Math.abs(g.slip.s.d) < 0.03) g.slip = null; }
      const x = g.pos.x + sx, z = g.pos.z + sz; if (dt) { const vx = (x - g.was.x) / dt, vz = (z - g.was.z) / dt, ax = keep((vx - g.vel.x) / dt, -30, 30), az = keep((vz - g.vel.z) / dt, -30, 30), s = Math.sin(g.face), c = Math.cos(g.face), smoothly = 1 - Math.exp(-dt * 12), glide = how.kind === "go" || g.slip; g.vel.set(vx, 0, vz); g.push[0] += ((glide ? ax * c - az * s : 0) - g.push[0]) * smoothly; g.push[1] += ((glide ? ax * s + az * c : 0) - g.push[1]) * smoothly; } g.was.set(x, 0, z);
      g.face += round(g.faceTo - g.face) * (1 - Math.exp(-dt * 13)); g.size += ((g.sizeTo ?? 1) - g.size) * (1 - Math.exp(-dt * 8));
      g.fig.group.position.set(x, g.pos.y + g.up, z); g.fig.group.rotation.y = g.face; g.fig.group.scale.setScalar(g.size); g.fig.tick(dt, { ...how, push: g.push }); g.count?.tick(dt);
      under({ x, y: g.pos.y, z }, g.up + (g.fig.about.hover ?? 0) * 0.5 + (g.fig.act === "jump" || g.fig.act === "cheer" ? 0.25 : 0), 1.62 * g.size, COLOURS[g.player] ?? "#4b3f66");
      g.allies.forEach((a, i) => this.follow(g, a, i, dt, under));
    }
    this.feet.done();
    if (this.warned) { for (const id of this.warned) { const i = this.ids.indexOf(id); this.cells.setZ(i, 0.3 * (0.5 + 0.5 * Math.sin(t * 4.2))); } this.cells.needsUpdate = true; }
this.crowns.forEach((q, i) => { const v = q.big.to(q.at ? 1 : 0, dt); q.m.visible = q.at !== null; if (!q.at) return; const c = this.spotOf(q.at); q.m.scale.setScalar(Math.max(0.01, v)); q.m.position.set(c.x, c.y + 0.75 + 0.12 * Math.sin(t * 2.2 + i), c.z); q.m.rotation.set(0.1 * Math.sin(t * 1.3), t * 1.1, 0); });
    for (const q of this.marks.values()) { const c = this.spotOf(q.at); q.m.position.set(c.x, c.y + q.up + 0.05 * Math.sin(t * 2.6), c.z); }
    this.fit(dt); this.frame(dt);
  }
  follow(g, a, k, dt, under) { // an ally keeps a little behind on the same way, and stands beside them when they stop
    let goal; if (g.go) { const tr = g.trail, l = tr.at(-1); if (!k && Math.hypot(g.pos.x - l.x, g.pos.z - l.z) > 0.2) tr.push(g.pos.clone()); goal = tr[Math.max(0, tr.length - 7 - 5 * k)]; if (tr.length > 20) tr.shift(); } else goal = this.beside(g, k);
    const x = a.pos.x, z = a.pos.z; a.chase.to(a.pos, goal, 0.24, dt); const vx = dt ? (a.pos.x - x) / dt : 0, vz = dt ? (a.pos.z - z) / dt : 0, v = Math.hypot(vx, vz); if (v > 0.5) a.faceTo = Math.atan2(vx, vz); else if (!g.go) a.faceTo = g.face; a.face += round((a.faceTo ?? 0) - a.face) * (1 - Math.exp(-dt * 11));
    const up = a.fig.roam(dt, v); a.fig.group.position.set(a.pos.x, a.pos.y + up, a.pos.z); a.fig.group.rotation.y = a.face; a.fig.group.scale.setScalar(0.8 * g.size); under(a.pos, up, 0.95 * g.size);
  }
  draw() { const a = this.arena; if (a) this.picture.render(a.scene, a.camera); else this.picture.render(this.scene, this.camera); }
  // Draws as often as it is worth it: quickly while something moves, slowly while everyone waits. It always waits for the
  // same number of the screen's own refreshes, because uneven gaps look like stumbling
  run(before) {
    let last = null, drawn = null, skipped = 0, slow = 0, gap = 1000 / 60; const gaps = []; this.drawn = 0; this.running = true;
    const go = (now) => {
      if (!this.running) return; requestAnimationFrame(go);
      if (last !== null && now - last > 2 && now - last < 50) { gaps.push(now - last); if (gaps.length === 40) { gap = gaps.sort((a, b) => a - b)[16]; gaps.length = 0; } } last = now;
      const every = Math.max(1, Math.round(1000 / gap / (this.busy ? 50 : 24))); if (++skipped < every) return; skipped = 0;
      const dt = drawn === null ? 0 : keep((now - drawn) / 1000, 0, 0.1); drawn = now; // the first picture can carry an older time than the clock
      before?.(dt); if (this.arena) this.arena.tick(dt); else this.tick(dt); this.draw(); this.drawn++;
      if (this.busy && dt * 1000 > 1.7 * every * gap) { if (++slow > 45 && (this.coarse ?? 1) > 0.6) { slow = 0; this.coarse = (this.coarse ?? 1) * 0.86; this.resize(this.w, this.h); } } else if (slow) slow = Math.max(0, slow - 0.5);
    };
    requestAnimationFrame(go);
  }
  demo({ who } = {}) { // everyone somewhere on the board, to look at
    const kinds = who ? who.split("+") : Object.keys(GUESTS).slice(0, 8), at = ["g1", "g5", "g9", ...Object.keys(this.board.nodes).filter((id) => !id.startsWith("g")).filter((_, i) => i % 4 === 1).slice(0, 2), "g17", "g22", "g23"], allies = Object.keys(ALLIES);
    kinds.forEach((k, i) => this.seat(k, i, at[i % at.length], i < 6 ? allies[i] : null)); this.warn(this.ids.filter((id) => SWAPS.includes(this.kinds[id])).filter((_, i) => i % 4 === 1)); this.subject = this.guests[0];
  }
  stop() { this.running = false; }
}
export { Group, TILES };
