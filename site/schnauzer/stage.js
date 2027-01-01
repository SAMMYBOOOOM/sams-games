// The picture on the screen: sliding, pinching and tapping it, the Schnauzers on top, and everything that moves.
// A tap only counts if one finger went down and up again on the same spot. Sliding, pinching, a second finger, a
// finger that stops the picture, or a touch the phone took back are never taps, so they can't cost a heart.
import { HAPPY, build, placed } from "./dogs.js";
import { H, W } from "./scenes.js";

const still = matchMedia("(prefers-reduced-motion: reduce)"), paths = new Map(), FOG = 175;
const path = (d) => { let p = paths.get(d); if (!p) paths.set(d, (p = new Path2D(d))); return p; };
const ease = (t) => 1 - (1 - t) ** 3;

// Paints a picture on any canvas. view: what to multiply by, as for setTransform. part: [x0, y0, x1, y1] to paint only that.
export function drawScene(ctx, scene, [a, e, f], part = null) {
  ctx.lineJoin = ctx.lineCap = "round";
  for (const s of scene.shapes) {
    if (part && (s.box[2] < part[0] - 9 || s.box[0] > part[2] + 9 || s.box[3] < part[1] - 9 || s.box[1] > part[3] + 9)) continue;
    const m = s.m, p = path(s.d);
    ctx.setTransform(a * m[0], a * m[1], a * m[2], a * m[3], a * m[4] + e, a * m[5] + f);
    if (s.fill) { ctx.fillStyle = s.fill; ctx.fill(p); }
    if (s.line) { ctx.strokeStyle = s.line; ctx.lineWidth = s.w / Math.hypot(m[0], m[1]); ctx.stroke(p); }
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}
export function drawDog(ctx, d, [a, e, f], { colour = false, grow = 1, alpha = 1, tilt = 0, w = 2.9 } = {}) {
  const m = placed({ ...d, z: d.z * grow, t: (d.t ?? 0) + tilt }), o = build(d.k, d.v), ink = colour ? HAPPY.ink : d.i, thick = (w * 100) / (d.z * grow);
  const within = (q, f2) => { if (!q) { ctx.lineWidth = thick; return f2(); } ctx.save(); ctx.transform(...q); ctx.lineWidth = thick / Math.hypot(q[0], q[1]); f2(); ctx.restore(); };
  ctx.save();
  ctx.globalAlpha = alpha; ctx.lineJoin = ctx.lineCap = "round";
  ctx.setTransform(a * m[0], a * m[1], a * m[2], a * m[3], a * m[4] + e, a * m[5] + f);
  ctx.strokeStyle = ink;
  for (const p of o.parts) within(p.m, () => {
    ctx.fillStyle = colour ? HAPPY[p.c] : d.b ?? "#ffffff"; ctx.fill(path(p.d));
    if (colour && p.over) { ctx.save(); ctx.clip(path(p.d)); for (const q of p.over) { ctx.save(); if (q.on) ctx.clip(path(q.on)); ctx.fillStyle = HAPPY[q.c]; ctx.fill(path(q.d)); ctx.restore(); } ctx.restore(); }
    ctx.stroke(path(p.d));
  });
  for (const l of o.lines) within(l.m, () => ctx.stroke(path(l.d)));
  ctx.fillStyle = ink;
  for (const l of o.dots) within(l.m, () => ctx.fill(path(l.d)));
  ctx.restore();
}

export class Stage {
  // tap(x, y, slack, sure): sure is false for a clumsy tap, which may find one but never counts as wrong.
  // grab(x, y): may return something to drag instead of the picture, and dragged(it, x, y, done) moves it.
  constructor(canvas, { tap, grab = () => null, dragged = () => {} }) {
    Object.assign(this, { canvas, ctx: canvas.getContext("2d"), tap, grab, dragged, scene: null, base: null, sharp: null, x: 0, y: 0, s: 1, w: 0, h: 0, dpr: 1, dogs: [], rings: [], fx: {}, bits: [], words: [], patches: [], fingers: new Map(), glide: null, going: null, last: [0, 0], wake: performance.now(), dirty: true, running: false });
    const on = (t, f, o) => canvas.addEventListener(t, f, o);
    on("pointerdown", (e) => this.down(e)); on("pointermove", (e) => this.move(e)); on("pointerup", (e) => this.up(e)); on("pointercancel", (e) => this.up(e, true)); on("lostpointercapture", (e) => this.fingers.has(e.pointerId) && this.up(e, true));
    on("wheel", (e) => { e.preventDefault(); const [x, y] = this.at(e); if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) { this.x += e.deltaX / this.s; this.settle(); } else this.zoom(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0016)), x, y); }, { passive: false });
    on("contextmenu", (e) => e.preventDefault());
    this.woke = () => { this.wake = performance.now(); this.redraw(); };
    window.addEventListener("focus", this.woke); document.addEventListener("visibilitychange", this.woke);
    this.watch = new ResizeObserver(() => this.size()); this.watch.observe(canvas.parentElement);
  }
  stop() { this.watch.disconnect(); window.removeEventListener("focus", this.woke); document.removeEventListener("visibilitychange", this.woke); this.running = false; this.gone = true; clearTimeout(this.sharpen); }
  show(scene) { this.scene = scene; this.base = this.sharp = null; this.dogs = []; this.rings = []; this.bits = []; this.words = []; this.patches = []; this.fx = {}; this.glide = this.going = null; this.size(true); }
  size(first = false) {
    const r = this.canvas.parentElement, w = r.clientWidth, h = r.clientHeight;
    if (!w || !h || !this.scene || (!first && w === this.w && h === this.h)) return;
    const mid = [this.x + this.w / 2 / this.s, this.y + this.h / 2 / this.s], was = this.least;
    Object.assign(this, { w, h, dpr: Math.min(devicePixelRatio || 1, 3) });
    this.canvas.width = Math.round(w * this.dpr); this.canvas.height = Math.round(h * this.dpr);
    const cover = Math.max(w / W, h / H), whole = Math.min(w / W, h / H);
    this.least = w > 900 ? whole : cover; this.most = Math.max(cover * 5, 2);
    if (first) { this.s = cover; this.x = W / 2 - w / 2 / cover; this.y = (H - h / cover) / 2; } else { this.s = Math.max(this.least, this.s * (this.least / (was || this.least))); this.x = mid[0] - w / 2 / this.s; this.y = mid[1] - h / 2 / this.s; }
    this.settle();
    // The whole picture once, large enough for the widest view. Zooming in paints that part again, sharp.
    const scale = Math.min(cover * this.dpr, Math.sqrt(9e6 / (W * H)));
    if (!this.base || Math.abs(this.baseScale - scale) > 0.02) { this.base = document.createElement("canvas"); this.base.width = Math.round(W * scale); this.base.height = Math.round(H * scale); this.baseScale = scale; drawScene(this.base.getContext("2d"), this.scene, [scale, 0, 0]); }
    this.sharp = null;
    this.redraw();
  }
  settle() {
    const fit = (v, view, all) => (view >= all ? (all - view) / 2 : Math.min(all - view, Math.max(0, v)));
    this.x = fit(this.x, this.w / this.s, W); this.y = fit(this.y, this.h / this.s, H); this.redraw();
    clearTimeout(this.sharpen);
    if (this.s * this.dpr > this.baseScale * 1.12) this.sharpen = setTimeout(() => { // once it is still
      if (this.gone || this.fingers.size || this.glide) return;
      const c = this.sharpCanvas ??= document.createElement("canvas"), k = this.s * this.dpr;
      c.width = this.canvas.width; c.height = this.canvas.height;
      drawScene(c.getContext("2d"), this.scene, [k, -this.x * k, -this.y * k], [this.x, this.y, this.x + this.w / this.s, this.y + this.h / this.s]);
      this.sharp = { x: this.x, y: this.y, w: this.w / this.s, h: this.h / this.s }; this.redraw();
    }, 130);
  }
  zoom(by, cx = this.w / 2, cy = this.h / 2) { const s = Math.min(this.most, Math.max(this.least, this.s * by)); this.x += cx / this.s - cx / s; this.y += cy / this.s - cy / s; this.s = s; this.going = null; this.settle(); }
  // Slides to a spot, as for a hint
  go(x, y) { const to = [Math.min(W - this.w / this.s, Math.max(0, x - this.w / 2 / this.s)), Math.min(H - this.h / this.s, Math.max(0, y - this.h / 2 / this.s))]; this.glide = null; if (still.matches) { [this.x, this.y] = to; return this.settle(); } this.going = { from: [this.x, this.y], to, at: performance.now(), ms: 520 }; this.redraw(); }
  middle() { return [this.x + this.w / 2 / this.s, this.y + this.h / 2 / this.s]; }

  // --- Fingers and the mouse -----------------------------------------------------------------------------------------------
  at(e) { const r = this.canvas.getBoundingClientRect(), x = e.clientX - r.left; return [this.fx.mirror ? this.w - x : x, e.clientY - r.top]; }
  world([x, y]) { return [this.x + x / this.s, this.y + y / this.s]; }
  down(e) {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    e.preventDefault?.();
    try { this.canvas.setPointerCapture(e.pointerId); } catch {}
    const p = this.at(e), fresh = !this.fingers.size;
    if (fresh) { this.many = false; this.caught = !!this.glide || !!this.going; } else this.many = true;
    this.glide = this.going = null;
    this.fingers.set(e.pointerId, { p, start: p, t: e.timeStamp, moved: 0, trail: [[e.timeStamp, ...p]] });
    this.last = p;
    this.held = fresh ? this.wipes(p) ? "wipe" : this.grab(...this.world(p), 14 / this.s) : this.held;
    if (!fresh && this.held && this.held !== "wipe") { this.dragged(this.held, null, null, true); this.held = null; }
    this.rub(p);
    this.redraw();
  }
  move(e) {
    const f = this.fingers.get(e.pointerId), p = this.at(e);
    if (!f) { if (e.pointerType === "mouse") { this.last = p; this.rub(p); if (this.fx.dark) this.redraw(); } return; }
    const [ox, oy] = f.p;
    f.p = p; f.moved = Math.max(f.moved, Math.hypot(p[0] - f.start[0], p[1] - f.start[1]));
    f.trail.push([e.timeStamp, ...p]); if (f.trail.length > 6) f.trail.shift();
    this.last = p;
    if (this.fingers.size === 1) {
      const far = e.pointerType === "mouse" ? 5 : 9;
      if (f.moved > far) {
        if (this.held === "wipe") this.rub(p, 34);
        else if (this.held) this.dragged(this.held, ...this.world(p), false);
        else if (!this.many || f.free) { const k = f.sliding ? [p[0] - ox, p[1] - oy] : [0, 0]; f.sliding = true; this.x -= k[0] / this.s; this.y -= k[1] / this.s; this.settle(); }
      }
      this.rub(p);
    } else if (this.fingers.size === 2) { // pinching: what is between the fingers stays there
      const [a, b] = [...this.fingers.values()], now = [(a.p[0] + b.p[0]) / 2, (a.p[1] + b.p[1]) / 2], wide = Math.max(20, Math.hypot(a.p[0] - b.p[0], a.p[1] - b.p[1]));
      if (this.pinch) { this.zoom(wide / this.pinch.wide, ...now); this.x -= (now[0] - this.pinch.now[0]) / this.s; this.y -= (now[1] - this.pinch.now[1]) / this.s; this.settle(); }
      this.pinch = { now, wide };
    }
    this.redraw();
  }
  up(e, lost = false) {
    const f = this.fingers.get(e.pointerId);
    if (!f) return;
    this.fingers.delete(e.pointerId);
    this.pinch = null;
    if (this.many) this.pinched = performance.now();
    if (this.fingers.size) { for (const o of this.fingers.values()) { o.sliding = false; o.free = true; } return; } // the finger that stays may go on sliding
    const held = this.held, ms = e.timeStamp - f.t;
    this.held = null;
    if (held && held !== "wipe" && f.moved > 9) return this.dragged(held, ...(lost ? [null, null] : this.world(f.p)), true);
    if (lost || this.many || this.caught || f.moved > 9 || ms > 700 || performance.now() - this.wake < 350) { // not a tap
      const [t0, x0, y0] = f.trail[0], dt = e.timeStamp - t0;
      if (!lost && f.sliding && !this.many && dt > 0 && dt < 160 && !still.matches) { const v = [(f.p[0] - x0) / dt, (f.p[1] - y0) / dt]; if (Math.hypot(...v) > 0.25) this.glide = { v, at: performance.now() }; }
      this.settle();
      return;
    }
    if (this.clean(f.p)) return; // it wiped something off instead
    const [x, y] = this.world(f.start), touch = e.pointerType !== "mouse";
    this.tap(x, y, Math.min(46, (touch ? 13 : 7) / this.s), f.moved < 5 && ms < 380 && !(touch && performance.now() - (this.pinched ?? 0) < 400));
  }

  // --- Mist, mud and other tricks ---------------------------------------------------------------------------------------------
  // fog: over the whole screen until it is rubbed off. mud: prints on the glass. dark, mirror. fx: { name: until }
  trick(name, until, seed = 1) {
    this.fx[name] = until;
    if (name === "mist") { const c = this.fog = document.createElement("canvas"); c.width = Math.ceil(this.w / 4); c.height = Math.ceil(this.h / 4); this.cloud(c.getContext("2d"), c.width, c.height, 1); }
    if (name === "mud") this.prints = Array.from({ length: 8 }, (_, i) => ({ x: (((i * 0.37 + seed * 0.13) % 1) * 0.8 + 0.1) * this.w, y: (((i * 0.61 + seed * 0.29) % 1) * 0.8 + 0.1) * this.h, t: (i * 47 + seed * 13) % 360, left: 1 }));
    if (name === "mirror") this.canvas.classList.add("mirror");
    this.redraw();
    setTimeout(() => this.redraw(), until - Date.now() - (this.ahead ?? 0) + 40); // nothing else may move when it is over
  }
  calm(name) { delete this.fx[name]; if (name === "mirror") this.canvas.classList.remove("mirror"); this.redraw(); }
  cloud(c, w, h, alpha) { c.fillStyle = `rgba(236,240,246,${alpha * 0.97})`; c.fillRect(0, 0, w, h); for (let i = 0; i < 22; i++) { const x = ((i * 0.37) % 1) * w, y = ((i * 0.61) % 1) * h, r = Math.min(w, h) * (0.2 + (i % 4) * 0.05), g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, i % 2 ? "rgba(255,255,255,.5)" : "rgba(190,200,216,.34)"); g.addColorStop(1, "rgba(255,255,255,0)"); c.fillStyle = g; c.fillRect(0, 0, w, h); } }
  rub([x, y], reach = 62) {
    if (this.fx.mist && this.fog) { const c = this.fog.getContext("2d"), r = reach / 4, g = c.createRadialGradient(x / 4, y / 4, 0, x / 4, y / 4, r); g.addColorStop(0, "rgba(0,0,0,.95)"); g.addColorStop(0.6, "rgba(0,0,0,.7)"); g.addColorStop(1, "rgba(0,0,0,0)"); c.globalCompositeOperation = "destination-out"; c.fillStyle = g; c.fillRect(x / 4 - r, y / 4 - r, r * 2, r * 2); c.globalCompositeOperation = "source-over"; this.redraw(); }
    if (this.fx.mud) for (const q of this.prints) if (this.fingers.size && q.left > 0 && Math.hypot(q.x - x, q.y - y) < 46) { q.left -= 0.14; this.redraw(); }
    for (const q of this.patches) { const [a, b] = this.world([x, y]); if (this.fingers.size && Math.hypot(a - q.x, b - q.y) < FOG + 40) { const c = q.c.getContext("2d"), r = (40 / this.s / FOG) * 32, u = ((a - q.x) / FOG) * 32 + 40, v = ((b - q.y) / FOG) * 32 + 40, g = c.createRadialGradient(u, v, 0, u, v, r); g.addColorStop(0, "rgba(0,0,0,.9)"); g.addColorStop(1, "rgba(0,0,0,0)"); c.globalCompositeOperation = "destination-out"; c.fillStyle = g; c.fillRect(u - r, v - r, r * 2, r * 2); q.rubbed += r; this.redraw(); } }
  }
  wipes(p) { const [x, y] = this.world(p); return this.patches.some((q) => q.rubbed < 620 && Math.hypot(x - q.x, y - q.y) < FOG * 0.9); } // rubbing a patch of mist doesn't slide the picture
  clean([x, y]) { if (!this.fx.mud) return false; const q = this.prints.find((o) => o.left > 0.1 && Math.hypot(o.x - x, o.y - y) < 44); if (q) { q.left = 0; this.redraw(); } return !!q; }
  mist(list) { this.patches = list.map(([x, y]) => { const c = document.createElement("canvas"), g = (c.width = c.height = 80, c.getContext("2d")); for (let i = 0; i < 9; i++) { const a = (i / 8) * 6.283, r = i === 8 ? 0 : 17, f = g.createRadialGradient(40 + Math.cos(a) * r, 40 + Math.sin(a) * r, 0, 40 + Math.cos(a) * r, 40 + Math.sin(a) * r, 21); f.addColorStop(0, "rgba(240,244,250,.95)"); f.addColorStop(0.55, "rgba(240,244,250,.8)"); f.addColorStop(1, "rgba(240,244,250,0)"); g.fillStyle = f; g.fillRect(0, 0, 80, 80); } return { x, y, c, rubbed: 0 }; }); this.redraw(); }

  // --- What moves ----------------------------------------------------------------------------------------------------------------
  pop(d, word, colour) { // the one that was found jumps, and bits of paper fly
    const now = performance.now();
    if (word) this.words.push({ x: d.x + d.z * 0.2, y: d.y - d.z * 0.4, text: word, at: now, c: colour ?? ["#f0544f", "#e86fb4", "#3f8fe0", "#3fae6a", "#f08a2c", "#8f6be0"][Math.floor(Math.random() * 6)], t: -0.16 - Math.random() * 0.2 });
    if (!still.matches) for (let i = 0; i < 26; i++) { const a = Math.random() * 6.283, v = 0.08 + Math.random() * 0.34; this.bits.push({ x: d.x, y: d.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 0.16, at: now, c: ["#f9c846", "#f0544f", "#3fae6a", "#3f8fe0", "#e86fb4", "#f08a2c"][i % 6], r: 5 + Math.random() * 7, k: i % 3, t: a }); }
    this.redraw();
  }
  cross(x, y) { this.words.push({ x, y, text: "✕", at: performance.now(), c: "#e5484d", t: 0, small: true }); this.redraw(); }
  redraw() { this.dirty = true; if (!this.running && !this.gone) { this.running = true; requestAnimationFrame((t) => this.frame(t)); } }
  frame() {
    if (this.gone) return;
    const now = performance.now();
    let alive = false;
    if (this.going) { const g = this.going, t = Math.min(1, (now - g.at) / g.ms), k = ease(t); this.x = g.from[0] + (g.to[0] - g.from[0]) * k; this.y = g.from[1] + (g.to[1] - g.from[1]) * k; if (t >= 1) { this.going = null; this.settle(); } alive = true; }
    if (this.glide) { const g = this.glide, dt = Math.min(40, now - g.at); g.at = now; this.x -= (g.v[0] * dt) / this.s; this.y -= (g.v[1] * dt) / this.s; const k = Math.exp(-dt / 210); g.v = g.v.map((v) => v * k); this.settle(); if (Math.hypot(...g.v) < 0.04) this.glide = null; alive = true; }
    this.paint(now);
    alive ||= this.bits.length > 0 || this.words.length > 0 || this.rings.length > 0 || !!this.fx.dark || !!this.fx.mist || this.dogs.some((d) => d.wag || d.born || d.done);
    if (alive || this.glide || this.going) requestAnimationFrame((t) => this.frame(t)); else this.running = false;
  }
  paint(now) {
    const { ctx, dpr, s } = this, k = s * dpr, v = [k, -this.x * k, -this.y * k];
    this.dirty = false;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; // or the last frame's would show through
    ctx.fillStyle = "#1b1e26"; ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    if (!this.base) return;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(this.base, v[1], v[2], W * k, H * k);
    if (this.sharp) { const q = this.sharp; ctx.drawImage(this.sharpCanvas, (q.x - this.x) * k, (q.y - this.y) * k, q.w * k, q.h * k); }
    const seen = [this.x - 90, this.y - 90, this.x + this.w / s + 90, this.y + this.h / s + 90];
    for (const d of this.dogs) {
      if (d.x < seen[0] || d.y < seen[1] || d.x > seen[2] || d.y > seen[3]) { if (d.done && now - d.done > 420) { if (d.stays) d.colour = true; else d.hide = true; d.done = 0; } if (d.born && now - d.born > 500) d.born = 0; continue; }
      if (d.hide) continue;
      if (d.done) { const t = (now - d.done) / 380; if (t < 1 && !still.matches) { drawDog(ctx, d, v, { colour: d.stays, grow: 1 + 0.28 * Math.sin(t * Math.PI), alpha: d.stays ? 1 : 1 - t * t }); continue; } if (d.stays) { d.done = 0; d.colour = true; } else { d.hide = true; continue; } }
      if (d.born) { const t = Math.min(1, (now - d.born) / 420); if (now < d.born) continue; drawDog(ctx, d, v, { colour: d.colour, grow: still.matches ? 1 : 0.4 + 0.6 * ease(t) + 0.16 * Math.sin(t * Math.PI), alpha: t }); if (t >= 1) d.born = 0; continue; }
      const wag = d.wag && now < d.wag && !still.matches;
      if (d.wag && now >= d.wag) d.wag = 0;
      drawDog(ctx, d, v, { colour: d.colour, tilt: wag ? Math.sin(now / 70) * 9 : 0, grow: wag ? 1.05 : 1, alpha: d.alpha ?? 1 });
      if (d.mark) { ctx.setTransform(k, 0, 0, k, v[1], v[2]); ctx.strokeStyle = d.mark; ctx.lineWidth = 7; ctx.setLineDash(d.dash ? [16, 12] : []); ctx.beginPath(); ctx.arc(d.x, d.y, d.z * 0.72, 0, 7); ctx.stroke(); ctx.setLineDash([]); }
    }
    ctx.setTransform(k, 0, 0, k, v[1], v[2]);
    for (const q of this.patches) ctx.drawImage(q.c, q.x - FOG * 1.25, q.y - FOG * 1.25, FOG * 2.5, FOG * 2.5);
    for (const r of this.rings) {
      if (r.until && now > r.until) continue;
      const big = r.r ?? 105, t = ((now - r.at) / 1100) % 1;
      ctx.strokeStyle = "#16d9f2"; ctx.lineWidth = 9; ctx.globalAlpha = 1; ctx.beginPath(); ctx.arc(r.x, r.y, big, 0, 7); ctx.stroke(); ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 3; ctx.stroke();
      if (!still.matches) { ctx.globalAlpha = (1 - t) * 0.5; ctx.fillStyle = "#7deefc"; ctx.beginPath(); ctx.arc(r.x, r.y, big * (1 + t * 0.7), 0, 7); ctx.arc(r.x, r.y, big, 7, 0, true); ctx.fill(); }
      ctx.globalAlpha = 1;
    }
    this.rings = this.rings.filter((r) => !r.until || now <= r.until);
    for (const b of this.bits) { const t = now - b.at, x = b.x + (b.vx * t) / (1 + t / 700), y = b.y + (b.vy * t) / (1 + t / 700) + 0.00026 * t * t; ctx.globalAlpha = Math.max(0, 1 - t / 950); ctx.fillStyle = b.c; ctx.save(); ctx.translate(x, y); ctx.rotate(b.t + t / 160); if (b.k) ctx.fillRect(-b.r, -b.r * 0.4, b.r * 2, b.r * 0.8); else { ctx.beginPath(); ctx.arc(0, 0, b.r * 0.7, 0, 7); ctx.fill(); } ctx.restore(); }
    this.bits = this.bits.filter((b) => now - b.at < 950);
    ctx.globalAlpha = 1;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    for (const o of this.words) { // the same size however far it is zoomed
      const t = now - o.at, up = ease(Math.min(1, t / 900)) * 42, x = (o.x - this.x) * k, y = Math.max(20 * dpr, (o.y - this.y) * k - up * dpr * (o.small ? 0.3 : 1)), size = (o.small ? 26 : 23) * dpr * (t < 140 ? 0.5 + t / 280 : 1);
      ctx.save(); ctx.globalAlpha = Math.min(1, Math.max(0, (1000 - t) / 300)); ctx.translate(x, y); if (this.fx.mirror) ctx.scale(-1, 1); ctx.rotate(o.t); ctx.font = `900 ${size}px system-ui, "Noto Sans TC", "Noto Sans JP", sans-serif`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.lineJoin = "round"; ctx.lineWidth = size * 0.26; ctx.strokeStyle = "#ffffff"; ctx.strokeText(o.text, 0, 0); ctx.fillStyle = o.c; ctx.fillText(o.text, 0, 0); ctx.restore();
    }
    this.words = this.words.filter((o) => now - o.at < 1000);
    this.arrows(now);
    this.glass(now);
  }
  arrows(now) { // where to look for something marked that is off the screen
    const { ctx, dpr } = this, marks = [...this.rings, ...this.dogs.filter((d) => d.wag > now && !d.hide)];
    for (const m of marks) {
      const x = (m.x - this.x) * this.s, y = (m.y - this.y) * this.s;
      if (x > -20 && y > -20 && x < this.w + 20 && y < this.h + 20) continue;
      const px = Math.min(this.w - 26, Math.max(26, x)), py = Math.min(this.h - 26, Math.max(26, y)), a = Math.atan2(y - py, x - px), b = still.matches ? 0 : Math.sin(now / 180) * 4;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.translate(px + Math.cos(a) * b, py + Math.sin(a) * b); ctx.rotate(a); ctx.beginPath(); ctx.moveTo(17, 0); ctx.lineTo(-9, -14); ctx.lineTo(-4, 0); ctx.lineTo(-9, 14); ctx.closePath(); ctx.lineJoin = "round"; ctx.lineWidth = 5; ctx.strokeStyle = "#ffffff"; ctx.stroke(); ctx.fillStyle = "#12b5cc"; ctx.fill();
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }
  glass(now) { // what lies over the whole screen
    const { ctx, dpr, w, h } = this, time = Date.now() + (this.ahead ?? 0);
    for (const k of Object.keys(this.fx)) if (time > this.fx[k]) this.calm(k);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (this.fx.mist && this.fog) { const c = this.fog.getContext("2d"); if (now - (this.grew ?? 0) > 90) { this.grew = now; c.globalAlpha = 0.016; this.cloud(c, this.fog.width, this.fog.height, 1); c.globalAlpha = 1; } ctx.globalAlpha = Math.min(1, (this.fx.mist - time) / 700); ctx.drawImage(this.fog, 0, 0, w, h); ctx.globalAlpha = 1; }
    if (this.fx.mud) for (const q of this.prints) if (q.left > 0) { ctx.save(); ctx.globalAlpha = Math.min(1, q.left + 0.15) * 0.97; ctx.translate(q.x, q.y); ctx.rotate((q.t * Math.PI) / 180); ctx.fillStyle = "#5d4030"; for (const [x, y, a, b] of [[0, 14, 25, 20], [-25, -11, 10, 14], [-9, -25, 10, 14], [10, -25, 10, 14], [26, -11, 10, 14]]) { ctx.beginPath(); ctx.ellipse(x, y, a, b, 0, 0, 7); ctx.fill(); } ctx.restore(); }
    if (this.fx.dark) { const [x, y] = this.last[0] || this.last[1] ? this.last : [w / 2, h / 2], r = Math.min(w, h) * 0.24, g = ctx.createRadialGradient(x, y, r * 0.55, x, y, r); g.addColorStop(0, "rgba(6,8,16,0)"); g.addColorStop(1, "rgba(6,8,16,.985)"); ctx.globalAlpha = Math.min(1, (this.fx.dark - time) / 500); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h); ctx.globalAlpha = 1; }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }
}
