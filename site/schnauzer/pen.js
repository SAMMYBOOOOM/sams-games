// Draws shapes and remembers them, without needing a page: the browser paints the list on a canvas, and the
// server uses the same list to know what is where. Every filled shape is one flat colour, so the game can tell
// which colour a Schnauzer sits on and whether anything covers it.

// The same numbers in every browser and on the server, as it only uses whole numbers.
export const rng = (seed) => { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
export const seedOf = (text) => { let h = 2166136261; for (const c of text) h = Math.imul(h ^ c.codePointAt(0), 16777619); return h >>> 0; };

// --- Colours, in OKLab, where equal steps look equal ------------------------------------------------------------
const kept = new Map();
export function lab(hex) {
  let v = kept.get(hex);
  if (v) return v;
  const full = hex.length === 4 ? "#" + [...hex.slice(1)].map((c) => c + c).join("") : hex, [r, g, b] = [1, 3, 5].map((i) => { const c = parseInt(full.slice(i, i + 2), 16) / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  v = [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
  if (kept.size > 20000) kept.clear();
  kept.set(hex, v);
  return v;
}
export function hex([L, a, b]) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return "#" + [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s]
    .map((c) => { const v = c <= 0.0031308 ? 12.92 * c : 1.055 * Math.max(0, c) ** (1 / 2.4) - 0.055; return Math.round(Math.min(1, Math.max(0, v)) * 255).toString(16).padStart(2, "0"); }).join("");
}
export const shade = (c, by) => { const [L, a, b] = lab(c); return hex([Math.min(0.985, Math.max(0.08, L + by)), a, b]); };
export const mix = (c, to, by) => { const p = lab(c), q = lab(to); return hex(p.map((v, i) => v + (q[i] - v) * by)); };
export const apart = (c, d) => { const p = lab(c), q = lab(d); return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); };
// The outline of a Schnauzer on this colour: a little darker, or lighter on something dark.
export const tint = (c, by) => { const [L, a, b] = lab(c), dark = L - by < 0.2; return hex([dark ? L + by * 1.1 : L - by, a * 1.12, b * 1.12]); };

// --- Paths --------------------------------------------------------------------------------------------------------
const NEED = { M: 2, L: 2, H: 1, V: 1, Q: 4, T: 2, C: 6, Z: 0 };
// A path as lists of points, one list for each part. Understands M L H V Q T C Z and the same in small letters.
export function flatten(d, m = [1, 0, 0, 1, 0, 0]) {
  const out = [], put = (x, y) => cur.push(m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]);
  let cur = null, x = 0, y = 0, sx = 0, sy = 0, bend = null; // bend: the last curve's handle, which T mirrors
  for (const [, letter, rest] of d.matchAll(/([a-zA-Z])([^a-zA-Z]*)/g)) {
    const n = (rest.match(/-?(?:\d+\.?\d*|\.\d+)/g) ?? []).map(Number), C = letter.toUpperCase(), rel = letter !== C, need = NEED[C];
    if (need === undefined) throw new Error("path: " + letter);
    if (C === "Z") { x = sx; y = sy; continue; }
    for (let i = 0; i + need <= n.length; i += need) {
      const ox = rel ? x : 0, oy = rel ? y : 0;
      if (C === "M" && i === 0) { x = sx = ox + n[0]; y = sy = oy + n[1]; out.push((cur = [])); put(x, y); }
      else if (C === "M" || C === "L") { x = ox + n[i]; y = oy + n[i + 1]; put(x, y); }
      else if (C === "H") { x = ox + n[i]; put(x, y); }
      else if (C === "V") { y = oy + n[i]; put(x, y); }
      else if (C === "Q" || C === "T") {
        const [a, b, c, e] = C === "Q" ? [ox + n[i], oy + n[i + 1], ox + n[i + 2], oy + n[i + 3]] : [bend ? 2 * x - bend[0] : x, bend ? 2 * y - bend[1] : y, ox + n[i], oy + n[i + 1]];
        for (let k = 1; k <= 6; k++) { const t = k / 6, u = 1 - t; put(u * u * x + 2 * u * t * a + t * t * c, u * u * y + 2 * u * t * b + t * t * e); }
        x = c; y = e; bend = [a, b];
        continue;
      } else {
        const [a, b, c, e, f, g] = [ox + n[i], oy + n[i + 1], ox + n[i + 2], oy + n[i + 3], ox + n[i + 4], oy + n[i + 5]];
        for (let k = 1; k <= 8; k++) { const t = k / 8, u = 1 - t; put(u * u * u * x + 3 * u * u * t * a + 3 * u * t * t * c + t * t * t * f, u * u * u * y + 3 * u * u * t * b + 3 * u * t * t * e + t * t * t * g); }
        x = f; y = g;
      }
      bend = null;
    }
  }
  return out;
}
export function inside(parts, x, y) {
  let odd = false;
  for (const p of parts) for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if (p[i + 1] > y !== p[j + 1] > y && x < ((p[j] - p[i]) * (y - p[i + 1])) / (p[j + 1] - p[i + 1]) + p[i]) odd = !odd;
  return odd;
}
export const ovalPath = (x, y, a, b = a) => { const k = 0.5523, r = (n) => Math.round(n * 100) / 100; return `M${r(x - a)} ${r(y)}C${r(x - a)} ${r(y - b * k)} ${r(x - a * k)} ${r(y - b)} ${r(x)} ${r(y - b)}C${r(x + a * k)} ${r(y - b)} ${r(x + a)} ${r(y - b * k)} ${r(x + a)} ${r(y)}C${r(x + a)} ${r(y + b * k)} ${r(x + a * k)} ${r(y + b)} ${r(x)} ${r(y + b)}C${r(x - a * k)} ${r(y + b)} ${r(x - a)} ${r(y + b * k)} ${r(x - a)} ${r(y)}Z`; };
export const turnBy = (deg) => { const r = (deg * Math.PI) / 180, c = Math.cos(r), s = Math.sin(r); return [c, s, -s, c, 0, 0]; };
export const times = (a, b) => [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]];

export class Pen {
  // colours: lists by name. mood: { to, by }, mixed into everything that isn't lit.
  constructor(seed, { colours = {}, ink = "#4a2f2a", mood = null, things = {} } = {}) {
    Object.assign(this, { rnd: rng(seed), colours, ink, mood, things, shapes: [], m: [1, 0, 0, 1, 0, 0], lit: false, over: false, flat: false, thing: 0 });
    for (const k of ["num", "int", "pick", "chance", "path", "line", "poly", "rect", "oval", "dot", "put", "sh", "c", "at", "glow", "cut", "ground"]) this[k] = this[k].bind(this);
  }
  num(a, b) { return a + this.rnd() * (b - a); }
  int(a, b) { return a + Math.floor(this.rnd() * (b - a + 1)); }
  pick(list) { return list[Math.floor(this.rnd() * list.length)]; }
  chance(p) { return this.rnd() < p; }
  c(name) { return this.pick(this.colours[name] ?? [name]); } // a colour from this picture's own set
  sh(c, by) { return shade(c, by); }
  dye(c) { return this.mood && !this.lit ? mix(c, this.mood.to, this.mood.by) : c; }
  add(d, fill, line, w) {
    const m = [...this.m], parts = flatten(d, m), box = [Infinity, Infinity, -Infinity, -Infinity];
    for (const p of parts) for (let i = 0; i < p.length; i += 2) { box[0] = Math.min(box[0], p[i]); box[1] = Math.min(box[1], p[i + 1]); box[2] = Math.max(box[2], p[i]); box[3] = Math.max(box[3], p[i + 1]); }
    this.shapes.push({ d, m, fill: fill && this.dye(fill), line: line && this.dye(line), w, parts, box, over: this.over, thing: this.thing, ...(this.flat && { flat: true }), ...(this.seam && { seam: true }) });
    this.seam = false;
  }
  path(d, fill, w = 3, line = this.ink) { this.add(d, fill, w ? line : null, w); }
  line(d, line = this.ink, w = 2.4) { this.add(d, null, line, w); }
  poly(n, fill, w, line) { let d = ""; for (let i = 0; i < n.length; i += 2) d += `${i ? "L" : "M"}${n[i]} ${n[i + 1]}`; this.path(d + "Z", fill, w, line); }
  rect(x, y, w, h, fill, r = 0, lw = 3, line) { r = Math.min(r, w / 2, h / 2); this.path(r ? `M${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${y + h - r}Q${x + w} ${y + h} ${x + w - r} ${y + h}H${x + r}Q${x} ${y + h} ${x} ${y + h - r}V${y + r}Q${x} ${y} ${x + r} ${y}Z` : `M${x} ${y}H${x + w}V${y + h}H${x}Z`, fill, lw, line); }
  oval(x, y, a, b, fill, w, line) { this.path(ovalPath(x, y, a, b), fill, w, line); }
  dot(x, y, r, fill = this.ink) { this.path(ovalPath(x, y, r), fill, 0); }
  // Draws f moved to x, y, and back again after
  at(x, y, scale, f, { turn = 0, flip = false } = {}) {
    const old = this.m;
    this.m = times(times(old, [1, 0, 0, 1, x, y]), times(turn ? turnBy(turn) : [1, 0, 0, 1, 0, 0], [flip ? -scale : scale, 0, 0, scale, 0, 0]));
    f(this);
    this.m = old;
  }
  put(name, x, y, scale = 1, how) { this.at(x, y, scale, this.things[name].draw, how); }
  // Everything drawn after this is nearer, and a Schnauzer can be between it and what came before.
  cut() { this.thing++; this.seam = true; }
  // Walls and floors: nobody can be behind those
  ground(f) { this.thing++; this.flat = true; f(); this.flat = false; this.thing++; }
  glow(f) { const old = this.lit; this.lit = true; f(); this.lit = old; } // lamps and lit windows keep their colour at night
}
