// Sculpting in code. Everything in The House Always Moves is modelled here: nothing is downloaded. A Clay collects
// parts (balls, limbs, turned shapes, cut-out slabs, cloth), each in a paint, into one mesh, so a whole guest costs
// the graphics chip a single drawing. The paint says more than a colour: how rough, how metallic, and whether it glows.
// Corners and folds are darkened once, at the end, so that no shadows have to be worked out for them later.
import { BufferAttribute, BufferGeometry, Color, Euler, Matrix4, MeshLambertMaterial, ShapeUtils, Vector2, Vector3 } from "./three.js";

// c: colour, c2: colour at the foot of the part, r: rough (0 shines), m: metal, g: glow
export const paint = (c, o = {}) => ({ c, r: 0.7, m: 0, g: 0, ...o });
export const cloth = (c, o) => paint(c, { r: 0.86, ...o });
export const fur = (c, o) => paint(c, { r: 0.92, ...o });
export const stone = (c, o) => paint(c, { r: 0.9, ...o });
export const wood = (c, o) => paint(c, { r: 0.5, ...o });
export const leather = (c, o) => paint(c, { r: 0.5, ...o });
export const metal = (c, o) => paint(c, { r: 0.4, m: 0.7, ...o });
export const glow = (c, g = 2.2, o) => paint(c, { r: 0.5, g, ...o });

const V = (x, y, z) => new Vector3(x, y, z);
const mix = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const TAU = Math.PI * 2;

// A small random number generator, so that everything looks the same every time
export function dice(seed) { let s = (seed * 2654435761) >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }

// "M0 0L10 0Q..." to points
function outline(d, fine = 8) {
  const out = [], n = d.match(/[MLQCZ]|-?\d*\.?\d+/gi);
  let i = 0, at = [0, 0], cmd = "M";
  const num = () => Number(n[i++]), go = (p) => { out.push(p); at = p; };
  while (i < n.length) {
    if (/[a-z]/i.test(n[i])) cmd = n[i++].toUpperCase();
    if (cmd === "Z") continue;
    if (cmd === "M" || cmd === "L") go([num(), num()]);
    else if (cmd === "Q") { const a = at, b = [num(), num()], c = [num(), num()]; for (let k = 1; k <= fine; k++) { const t = k / fine, u = 1 - t; go([u * u * a[0] + 2 * u * t * b[0] + t * t * c[0], u * u * a[1] + 2 * u * t * b[1] + t * t * c[1]]); } }
    else { const a = at, b = [num(), num()], c = [num(), num()], e = [num(), num()]; for (let k = 1; k <= fine; k++) { const t = k / fine, u = 1 - t; go([0, 1].map((q) => u ** 3 * a[q] + 3 * u * u * t * b[q] + 3 * u * t * t * c[q] + t ** 3 * e[q])); } }
  }
  const [f, l] = [out[0], out[out.length - 1]];
  if (out.length > 2 && Math.hypot(f[0] - l[0], f[1] - l[1]) < 1e-4) out.pop();
  return out.filter((p, k) => !k || Math.hypot(p[0] - out[k - 1][0], p[1] - out[k - 1][1]) > 1e-5);
}

export class Clay {
  // detail: how finely round things are divided. Less is quicker to draw
  // least: parts smaller than this are left out, except on heads and where something glows
  constructor(detail = 0.66, least = 0, keep = []) { Object.assign(this, { detail, least, keep }); this.p = []; this.n = []; this.c = []; this.s = []; this.b = []; this.w = []; this.i = []; this.m = new Matrix4(); this.kept = []; }
  get size() { return this.p.length / 3; }
  cut(seg, least) { return seg.map((s, i) => (s <= least[i] ? s : Math.max(least[i], Math.round(s * this.detail)))); }

  // Everything made inside f is moved, turned and scaled. s: a number or [x, y, z]; [-1, 1, 1] mirrors it
  at(pos, rot, s, f) {
    this.kept.push(this.m);
    const k = Array.isArray(s) ? s : [s, s, s];
    this.m = this.m.clone().multiply(new Matrix4().makeRotationFromEuler(new Euler(...(rot ?? [0, 0, 0]))).setPosition(...pos).scale(V(...k)));
    f();
    this.m = this.kept.pop();
  }

  // --- Putting points and triangles in -------------------------------------------------------------------------
  // joint: a number, or a function of the point's index (or ring) and place that gives [joint, joint, how much of the second]
  add(pts, tris, look, joint, { rot, pos, warp, crease = 0, shade } = {}) {
    if (warp) for (const v of pts) warp(v);
    if (rot) { const e = new Euler(...rot); for (const v of pts) v.applyEuler(e); }
    if (pos) for (const v of pts) v.add(V(...pos));
    for (const v of pts) v.applyMatrix4(this.m);
    if (this.least && !look.g && !this.keep.includes(typeof joint === "number" ? joint : joint(0, pts[0])[0])) { const a = [0, 1, 2].map((q) => { let lo = Infinity, hi = -Infinity; for (const v of pts) { const c = v.getComponent(q); if (c < lo) lo = c; if (c > hi) hi = c; } return hi - lo; }); if (Math.max(...a) < this.least) return this; }
    // Which way is out: a closed shape has a positive volume
    const mid = V(0, 0, 0), a = V(0, 0, 0), b = V(0, 0, 0), c = V(0, 0, 0);
    for (const v of pts) mid.add(v);
    mid.divideScalar(pts.length);
    let volume = 0;
    for (let t = 0; t < tris.length; t += 3) volume += a.copy(pts[tris[t]]).sub(mid).dot(b.copy(pts[tris[t + 1]]).sub(mid).cross(c.copy(pts[tris[t + 2]]).sub(mid)));
    if (volume < 0) for (let t = 0; t < tris.length; t += 3) { const q = tris[t + 1]; tris[t + 1] = tris[t + 2]; tris[t + 2] = q; }
    // Normals, smooth or with hard edges where faces meet at more than "crease"
    const faces = tris.length / 3, fn = new Array(faces);
    for (let t = 0; t < faces; t++) { const [i, j, k] = [tris[t * 3], tris[t * 3 + 1], tris[t * 3 + 2]]; fn[t] = b.copy(pts[j]).sub(pts[i]).cross(c.copy(pts[k]).sub(pts[i])).clone(); }
    const base = this.size, from = []; // from: which point each corner came from
    if (!crease) {
      const sum = pts.map(() => V(0, 0, 0));
      for (let t = 0; t < tris.length; t++) sum[tris[t]].add(fn[Math.floor(t / 3)]);
      pts.forEach((v, i) => { const q = sum[i].normalize(); this.p.push(v.x, v.y, v.z); this.n.push(q.x, q.y, q.z); from.push(i); });
      for (const t of tris) this.i.push(base + t);
    } else {
      const limit = Math.cos(crease), unit = fn.map((f) => f.clone().normalize()), round = pts.map(() => []), made = new Map();
      for (let t = 0; t < tris.length; t++) round[tris[t]].push(Math.floor(t / 3));
      for (let t = 0; t < tris.length; t++) {
        const i = tris[t], f = Math.floor(t / 3), q = V(0, 0, 0);
        if (fn[f].lengthSq() < 1e-16) { q.set(0, 1, 0); } else for (const g of round[i]) if (unit[g].dot(unit[f]) > limit) q.add(fn[g]);
        q.normalize();
        const key = `${i},${Math.round(q.x * 50)},${Math.round(q.y * 50)},${Math.round(q.z * 50)}`;
        let at = made.get(key);
        if (at === undefined) { at = base + from.length; made.set(key, at); this.p.push(pts[i].x, pts[i].y, pts[i].z); this.n.push(q.x, q.y, q.z); from.push(i); }
        this.i.push(at);
      }
    }
    // Colour: brighter on top and darker below, as a painter would
    let low = Infinity, high = -Infinity;
    for (const v of pts) { low = Math.min(low, v.y); high = Math.max(high, v.y); }
    const one = new Color(look.c), two = look.c2 ? new Color(look.c2) : null, col = new Color();
    for (let q = 0; q < from.length; q++) {
      const i = from[q], v = pts[i], up = this.n[(base + q) * 3 + 1];
      col.copy(one);
      if (two) col.lerp(two, 1 - smooth(0, 1, (v.y - low) / (high - low || 1)));
      if (shade) { const other = shade(i, v); if (other) col.set(other); }
      const k = look.g ? 1 : mix(0.82, 1.04, up * 0.5 + 0.5);
      this.c.push(col.r * k, col.g * k, col.b * k);
      this.s.push(look.r, look.m, look.g);
      const j = typeof joint === "function" ? joint(i, v) : [joint ?? 0, 0, 0];
      this.b.push(j[0], j[1], 0, 0);
      this.w.push(1 - j[2], j[2], 0, 0);
    }
    return this;
  }

  // Rings of points joined into a skin. A ring of one point closes an end.
  rings(list, look, joint, o = {}) {
    const pts = [], start = [], tris = [], ringOf = [];
    list.forEach((r, k) => { start.push(pts.length); for (const v of r) { pts.push(v); ringOf.push(k); } });
    for (let k = 0; k + 1 < list.length; k++) {
      const a = list[k], b = list[k + 1], A = start[k], B = start[k + 1];
      if (a.length === 1 && b.length === 1) continue;
      const n = Math.max(a.length, b.length), open = o.open ? n - 1 : n;
      for (let i = 0; i < open; i++) {
        const j = (i + 1) % n;
        if (a.length === 1) tris.push(A, B + j, B + i);
        else if (b.length === 1) tris.push(A + i, A + j, B);
        else tris.push(A + i, A + j, B + j, A + i, B + j, B + i);
      }
    }
    return this.add(pts, tris, look, typeof joint === "function" ? (i, v) => joint(ringOf[i], v) : joint, o);
  }

  // --- Shapes ------------------------------------------------------------------------------------------------------
  // A ball, which warp(v) can push into a head, a shoe or a cushion while it is still round (radius 1)
  ball(j, pos, r, look, o = {}) {
    const [rx, ry, rz] = Array.isArray(r) ? r : [r, r, r], [w, h] = this.cut(o.seg ?? [18, 12], [6, 4]), list = [];
    for (let y = 0; y <= h; y++) {
      const a = (y / h) * Math.PI, ring = [];
      if (y === 0 || y === h) ring.push(V(0, Math.cos(a), 0));
      else for (let x = 0; x < w; x++) { const b = (x / w) * TAU; ring.push(V(Math.sin(a) * Math.sin(b), Math.cos(a), Math.sin(a) * Math.cos(b))); }
      list.push(ring);
    }
    return this.rings(list, look, j, { ...o, pos, warp: (v) => { o.warp?.(v); v.set(v.x * rx, v.y * ry, v.z * rz); } });
  }
  // A limb along points, with a thickness at each. j: one joint, or one for each stretch between two points
  limb(j, pts, radii, look, o = {}) {
    const path = pts.map((p) => V(...p)), n = this.cut([o.fine ?? 5], [1])[0] * (pts.length - 1), seg = this.cut([o.seg ?? 10], [4])[0], [fx, fz] = o.flat ?? [1, 1], list = [], where = [];
    const q = (k) => path[Math.min(path.length - 1, Math.max(0, k))];
    const on = (t) => { const i = Math.min(pts.length - 2, Math.floor(t)), u = t - i, [a, b, c, d] = [q(i - 1), q(i), q(i + 1), q(i + 2)], f = (x, y, z, w) => 0.5 * (2 * y + (z - x) * u + (2 * x - 5 * y + 4 * z - w) * u * u + (3 * y - x - 3 * z + w) * u * u * u); return V(f(a.x, b.x, c.x, d.x), f(a.y, b.y, c.y, d.y), f(a.z, b.z, c.z, d.z)); };
    const thick = (t) => { const i = Math.min(radii.length - 2, Math.floor(t)), u = t - i; return mix(radii[i], radii[i + 1], u * u * (3 - 2 * u) * 0.5 + u * 0.5); };
    const side = V(...(o.side ?? [1, 0, 0])), dir = V(0, 0, 0);
    const steps = [];
    for (let k = 0; k <= n; k++) steps.push((k / n) * (pts.length - 1));
    const ring = (at, d, r) => { side.addScaledVector(d, -side.dot(d)); if (side.lengthSq() < 1e-6) side.set(0, 0, 1).addScaledVector(d, -d.z); side.normalize(); const up = d.clone().cross(side), out = []; for (let i = 0; i < seg; i++) { const a = (i / seg) * TAU, wave = o.ridge ? 1 + o.ridge[1] * Math.cos(a * o.ridge[0]) : 1; out.push(at.clone().addScaledVector(side, Math.cos(a) * r * fx * wave).addScaledVector(up, Math.sin(a) * r * fz * wave)); } return out; };
    steps.forEach((t, k) => {
      const at = on(t), before = on(Math.max(0, t - 0.02)), after = on(Math.min(pts.length - 1, t + 0.02)), r = thick(t);
      dir.copy(after).sub(before).normalize();
      const cap = (sign) => { if (o.cut) { list.push([at.clone()]); where.push(t); return; } const order = sign < 0 ? [[1, 0], [0.8, 0.6], [0.42, 0.9]] : [[0.42, 0.9], [0.8, 0.6], [1, 0]]; for (const [out, wide] of order) { const c = at.clone().addScaledVector(dir, sign * out * r * (o.blunt ?? 0.9)); list.push(wide ? ring(c, dir, r * wide) : [c]); where.push(t); } };
      if (k === 0) cap(-1);
      list.push(ring(at, dir, r));
      where.push(t);
      if (k === steps.length - 1) cap(1);
    });
    const bind = !Array.isArray(j) ? j : (k) => { const t = where[k], i = Math.min(j.length - 1, Math.floor(t)), u = t - i; if (i > 0 && u < 0.3) return [j[i], j[i - 1], 0.5 * (1 - u / 0.3)]; if (i < j.length - 1 && u > 0.7) return [j[i], j[i + 1], 0.5 * ((u - 0.7) / 0.3)]; return [j[i], 0, 0]; };
    return this.rings(list, look, bind, o);
  }
  // Turned on a lathe: profile is [[radius, height], ...] from top to bottom. fold: [how many, how deep at the foot]
  lathe(j, pos, profile, look, o = {}) {
    const seg = Math.max(this.cut([o.seg ?? 20], [6])[0], (o.fold?.[0] ?? 0) * 4), [ox, oz] = o.oval ?? [1, 1], list = [], n = profile.length;
    profile.forEach(([r, y], k) => {
      if (r < 1e-4) return list.push([V(0, y, 0)]);
      const ring = [], deep = o.fold ? o.fold[1] * (k / (n - 1)) ** (o.fold[2] ?? 1.4) : 0;
      for (let i = 0; i < seg; i++) { const a = (i / seg) * TAU, w = 1 + deep * (Math.cos(a * (o.fold?.[0] ?? 0) + (o.fold?.[3] ?? 0)) + 0.35 * Math.cos(a * (o.fold?.[0] ?? 0) * 2 + 1.3)); ring.push(V(Math.sin(a) * r * w * ox, y, Math.cos(a) * r * w * oz)); }
      list.push(ring);
    });
    return this.rings(list, look, j, { ...o, pos });
  }
  // A shape cut from a board: "M0 0L..." with y up, its thickness and a rounded edge. bend(v) curves it
  slab(j, pos, d, depth, look, o = {}) {
    let pts = typeof d === "string" ? outline(d, o.fine) : d.map((p) => [...p]);
    if (ShapeUtils.area(pts.map(([x, y]) => new Vector2(x, y))) < 0) pts = pts.reverse();
    const n = pts.length, bevel = Math.min(o.bevel ?? depth * 0.35, depth / 2), flat = pts.map(([x, y]) => new Vector2(x, y)), list = [], tris = [];
    const inward = flat.map((p, i) => { const a = flat[(i + n - 1) % n], b = flat[(i + 1) % n], e1 = p.clone().sub(a).normalize(), e2 = b.clone().sub(p).normalize(), m = new Vector2(-(e1.y + e2.y), e1.x + e2.x); const len = m.length() || 1; m.divideScalar(len); return m.multiplyScalar(Math.min(1.6, 1 / Math.max(0.5, m.x * -e1.y + m.y * e1.x))); });
    const layer = (z, k) => flat.forEach((p, i) => list.push(V(p.x + inward[i].x * k, p.y + inward[i].y * k, z)));
    layer(depth / 2, bevel); layer(depth / 2 - bevel, 0); layer(-depth / 2 + bevel, 0); layer(-depth / 2, bevel);
    for (const t of ShapeUtils.triangulateShape(flat, [])) { tris.push(t[0], t[1], t[2]); tris.push(3 * n + t[0], 3 * n + t[2], 3 * n + t[1]); }
    for (let r = 0; r < 3; r++) for (let i = 0; i < n; i++) { const k = (i + 1) % n, a = r * n + i, b = r * n + k, c = a + n, e = b + n; tris.push(a, c, b, b, c, e); }
    return this.add(list, tris, look, j, { crease: 0.7, ...o, pos, warp: o.bend ?? o.warp });
  }
  box(j, pos, [x, y, z], look, o = {}) { const a = x / 2, b = y / 2; return this.slab(j, pos, [[-a, -b], [a, -b], [a, b], [-a, b]], z, look, { bevel: Math.min(x, y, z) * 0.12, ...o }); }
  // Cloth or a wing: f(u, v) gives a point, with u across and v down. bind(u, v) gives the joints
  sheet(j, f, look, o = {}) {
    const [nu, nv] = o.seg ?? [10, 10], th = o.thick ?? 0.012, front = [], tris = [], N = (nu + 1) * (nv + 1), uv = [];
    for (let v = 0; v <= nv; v++) for (let u = 0; u <= nu; u++) { front.push(V(...f(u / nu, v / nv))); uv.push([u / nu, v / nv]); }
    const at = (u, v) => front[Math.min(nv, Math.max(0, v)) * (nu + 1) + Math.min(nu, Math.max(0, u))], back = [];
    for (let v = 0; v <= nv; v++) for (let u = 0; u <= nu; u++) { const q = at(u + 1, v).clone().sub(at(u - 1, v)).cross(at(u, v + 1).clone().sub(at(u, v - 1))).normalize(); back.push(at(u, v).clone().addScaledVector(q, th)); }
    for (let v = 0; v < nv; v++) for (let u = 0; u < nu; u++) { const a = v * (nu + 1) + u, b = a + 1, c = a + nu + 1, e = c + 1; tris.push(a, b, c, b, e, c, N + a, N + c, N + b, N + b, N + c, N + e); }
    const edge = []; for (let u = 0; u < nu; u++) edge.push([u, u + 1], [nv * (nu + 1) + u + 1, nv * (nu + 1) + u]); for (let v = 0; v < nv; v++) edge.push([(v + 1) * (nu + 1), v * (nu + 1)], [v * (nu + 1) + nu, (v + 1) * (nu + 1) + nu]);
    for (const [a, b] of edge) tris.push(a, N + a, b, b, N + a, N + b);
    return this.add([...front, ...back], tris, look, o.bind ? (i, p) => o.bind(...uv[i % N], p) : j, { crease: 1.1, ...o, shade: o.shade && ((i, p) => o.shade(...uv[i % N], p)) });
  }
  ring(j, pos, R, r, look, o = {}) {
    const [n, m] = this.cut([o.seg?.[0] ?? 22, o.seg?.[1] ?? 8], [4, 4]), arc = o.arc ?? TAU, whole = arc > TAU - 0.01, list = [];
    for (let i = 0; i <= n; i++) { const a = (i / n) * arc + (o.from ?? 0), ring = []; for (let k = 0; k < m; k++) { const b = (k / m) * TAU, q = R + Math.cos(b) * r; ring.push(V(Math.cos(a) * q, Math.sin(a) * q, Math.sin(b) * r * (o.wide ?? 1))); } list.push(ring); }
    if (!whole) { const c = (a) => [V(Math.cos(a) * R, Math.sin(a) * R, 0)]; list.unshift(c(o.from ?? 0)); list.push(c(arc + (o.from ?? 0))); }
    return this.rings(list, look, j, { ...o, pos });
  }
  cone(j, pos, r, h, look, o = {}) { return this.lathe(j, pos, [[0, h], [r * 0.5, h / 2], [r, 0], [0, 0]], look, { seg: 10, crease: 0.9, ...o }); }
  rod(j, a, b, r, look, o = {}) { return this.limb(j, [a, b], Array.isArray(r) ? r : [r, r], look, { fine: 1, seg: 8, ...o }); }

  // --- Finishing ---------------------------------------------------------------------------------------------------
  // Darkens what is hidden away: fills a grid with the shape, blurs it, and looks outwards from every point.
  hollow(cell = 0.05, much = 1) {
    const P = this.p, low = [Infinity, Infinity, Infinity], high = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < P.length; i++) { const k = i % 3; if (P[i] < low[k]) low[k] = P[i]; if (P[i] > high[k]) high[k] = P[i]; }
    const d = [0, 1, 2].map((k) => Math.ceil((high[k] - low[k]) / cell) + 7), [X, Y, Z] = d, grid = new Float32Array(X * Y * Z), cellOf = (x, y, z) => { const a = Math.round((x - low[0]) / cell) + 3, b = Math.round((y - low[1]) / cell) + 3, c = Math.round((z - low[2]) / cell) + 3; return a < 0 || b < 0 || c < 0 || a >= X || b >= Y || c >= Z ? -1 : a + X * (b + Y * c); };
    for (let t = 0; t < this.i.length; t += 3) { // every triangle marks where it goes
      const [a, b, c] = [this.i[t] * 3, this.i[t + 1] * 3, this.i[t + 2] * 3], long = Math.max(Math.hypot(P[a] - P[b], P[a + 1] - P[b + 1], P[a + 2] - P[b + 2]), Math.hypot(P[a] - P[c], P[a + 1] - P[c + 1], P[a + 2] - P[c + 2])), n = Math.min(40, Math.max(1, Math.ceil((long / cell) * 1.2)));
      for (let i = 0; i <= n; i++) for (let k = 0; k <= n - i; k++) { const u = i / n, v = k / n, w = 1 - u - v, q = cellOf(P[a] * w + P[b] * u + P[c] * v, P[a + 1] * w + P[b + 1] * u + P[c + 1] * v, P[a + 2] * w + P[b + 2] * u + P[c + 2] * v); if (q >= 0) grid[q] = 1; }
    }
    const blur = (step, n) => { const tmp = new Float32Array(grid.length); for (let i = 0; i < grid.length; i++) { const k = Math.floor(i / step) % n; tmp[i] = (grid[i] * 2 + (k > 0 ? grid[i - step] : 0) + (k < n - 1 ? grid[i + step] : 0)) / 4; } grid.set(tmp); };
    blur(1, X); blur(X, Y); blur(X * Y, Z);
    for (let i = 0; i < P.length; i += 3) {
      if (this.s[i + 2]) continue; // what glows isn't shaded
      let shut = 0;
      for (const [far, weight] of [[1.6, 0.9], [2.8, 0.8], [4.4, 0.6], [6.5, 0.45]]) { const q = cellOf(P[i] + this.n[i] * far * cell, P[i + 1] + this.n[i + 1] * far * cell + 0.3 * cell, P[i + 2] + this.n[i + 2] * far * cell); if (q >= 0) shut += Math.max(0, grid[q] - (far < 2 ? 0.18 : 0.04)) * weight; }
      const k = Math.max(0.3, Math.exp(-shut * 1.5 * much));
      this.c[i] *= k; this.c[i + 1] *= mix(k, 1, 0.04); this.c[i + 2] *= mix(k, 1, 0.1); // shadows a little blue
    }
    return this;
  }
  geometry({ skinned = false } = {}) {
    const g = new BufferGeometry(), put = (name, list, n) => g.setAttribute(name, new BufferAttribute(new Float32Array(list), n));
    put("position", this.p, 3); put("normal", this.n, 3); put("color", this.c, 3); put("surf", this.s, 3);
    if (skinned) { g.setAttribute("skinIndex", new BufferAttribute(new Uint16Array(this.b), 4)); put("skinWeight", this.w, 4); }
    g.setIndex(new BufferAttribute(new (this.size > 65535 ? Uint32Array : Uint16Array)(this.i), 1));
    g.computeBoundingSphere();
    return g;
  }
}

// --- The paint ------------------------------------------------------------------------------------------------------
// Flat and light to draw: no reflections, only a soft shine painted on. rim: the light that catches the edges
export function clay({ rim = "#8fb4ff", rimMuch = 0.55, ...o } = {}) {
  const m = new MeshLambertMaterial({ vertexColors: true, ...o }), u = { rim: { value: new Color(rim) }, rimMuch: { value: rimMuch }, flash: { value: new Color(0, 0, 0) } };
  m.userData.u = u; // flash: a colour over all of it, for a moment
  m.customProgramCacheKey = () => "clay";
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute vec3 surf; varying vec3 vSurf;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvSurf = surf;");
    const put = (at, code) => { s.fragmentShader = s.fragmentShader.replace(`#include <${at}>`, code.replace("@", `#include <${at}>`)); };
    put("common", "@\nvarying vec3 vSurf; uniform float rimMuch; uniform vec3 rim, flash;");
    put("emissivemap_fragment", "@\ntotalEmissiveRadiance += diffuseColor.rgb * vSurf.z + flash;");
    put("opaque_fragment", `{ vec3 look = normalize(vViewPosition), r = reflect(-look, normal); float edge = 1.0 - clamp(dot(normal, look), 0.0, 1.0); edge *= edge * edge;
      float up = smoothstep(-0.4, 0.95, r.y - r.x * 0.2), hot = max(dot(r, vec3(-0.45, 0.72, 0.53)), 0.0), gloss = 1.0 - vSurf.x; hot *= hot; hot *= hot; hot *= hot;
      outgoingLight = outgoingLight * (1.0 - vSurf.y * 0.62) + diffuseColor.rgb * vSurf.y * (mix(vec3(0.18, 0.14, 0.16), vec3(1.15, 1.0, 0.85), up * up) + vec3(1.5, 1.25, 0.9) * hot) + vec3(1.0, 0.9, 0.75) * hot * gloss * gloss * 0.55 * (1.0 - vSurf.y);
      outgoingLight += rim * edge * rimMuch * (0.25 + 0.75 * clamp(normal.y * 0.6 + 0.5, 0.0, 1.0)) * (0.35 + diffuseColor.rgb); }
      @`);
  };
  return m;
}
