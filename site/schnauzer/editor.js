// Hiding your own in hide and seek: choose one, drag it somewhere, and change it with the buttons. The page checks
// each place the same way as the rules do, so a red ring means it won't be accepted there.
import { h } from "/assets/client.js";
import { KINDS, VARIETY, outline } from "./dogs.js";
import { check, hide, touches } from "./hide.js";
import { COST, DOGS, FOG, MAX, SIZES, TREATS, cost, settle } from "./rules.js";

const roll = () => Math.floor(Math.random() * VARIETY);
export class Editor {
  // change(): after anything that should be drawn again. save(plan, done)
  constructor({ stage, scene, T, W, change, save, mine }) {
    Object.assign(this, { stage, scene, T, W, change, save, at: null, sent: null });
    this.plan = { dogs: [], decoys: [], mist: [] };
    if (mine) { this.plan.dogs = mine.dogs.map(({ k, v, x, y, z, t, f, r }) => ({ k, v, x, y, s: Math.max(0, SIZES.indexOf(z)), t: t ?? 0, f: f ?? 0, r: !!r, e: false })); this.plan.decoys = mine.decoys.map(({ v, x, y, t, f }) => ({ v, x, y, t: t ?? 0, f: f ?? 0 })); this.plan.mist = mine.mist; }
  }
  get left() { return TREATS - cost(this.plan); }
  get item() { return this.at && this.plan[this.at[0]][this.at[1]]; }
  // What is wrong, and with which one
  get wrong() { const r = settle(this.scene, this.plan, { whole: false }); return r.why ? r : null; }
  full(d, decoy) { return decoy ? { k: "malou", v: d.v ?? 0, x: d.x, y: d.y, z: 100, t: d.t, f: d.f } : { k: d.k, v: d.v, x: d.x, y: d.y, z: SIZES[d.s], t: d.t, f: d.f }; }
  draw() {
    const out = [], before = [];
    for (const kind of ["dogs", "decoys"]) this.plan[kind].forEach((d, i) => {
      const o = this.full(d, kind === "decoys"), r = check(this.scene, o, { faint: d.e, near: before }), on = this.at?.[0] === kind && this.at[1] === i;
      before.push(o);
      out.push({ ...o, ...(r.dog ?? { i: "#e5484d", b: "#ffe3e3" }), ...((on || !r.dog) && { mark: r.dog ? "#16d9f2" : "#e5484d", dash: !r.dog }) });
    });
    this.stage.dogs = out;
    if (this.fogs !== JSON.stringify(this.plan.mist)) { this.fogs = JSON.stringify(this.plan.mist); this.stage.mist(this.plan.mist); }
    this.stage.rings = this.at?.[0] === "mist" ? [{ x: this.item[0], y: this.item[1], r: FOG, at: performance.now() }] : [];
    this.stage.redraw();
  }
  find(x, y, slack) {
    for (const kind of ["decoys", "dogs"]) { const i = this.plan[kind].findLastIndex((d) => touches(this.full(d, kind === "decoys"), x, y, slack)); if (i >= 0) return [kind, i]; }
    const i = this.plan.mist.findIndex((q) => Math.hypot(q[0] - x, q[1] - y) < FOG * 0.7);
    return i >= 0 ? ["mist", i] : null;
  }
  tap(x, y, slack) { this.at = this.find(x, y, slack); this.change(); }
  grab(x, y, slack) { const at = this.find(x, y, slack); if (!at) return null; const d = this.plan[at[0]][at[1]], [a, b] = at[0] === "mist" ? d : [d.x, d.y]; return { at, dx: a - x, dy: b - y }; }
  drag(it, x, y, done) {
    if (x !== null) { const d = this.plan[it.at[0]]?.[it.at[1]]; if (!d) return; const a = Math.round(Math.min(2560, Math.max(40, x + it.dx))), b = Math.round(Math.min(1560, Math.max(40, y + it.dy))); if (it.at[0] === "mist") this.plan.mist[it.at[1]] = [a, b]; else { d.x = a; d.y = b; } }
    const other = this.at?.[0] !== it.at[0] || this.at[1] !== it.at[1];
    this.at = it.at;
    done || other ? this.changed() : this.draw();
  }
  changed() { this.change(); clearTimeout(this.soon); this.soon = setTimeout(() => this.save(this.plan, false), 700); } // kept, in case time runs out
  // A free spot near the middle of what is on the screen
  spot(make) { const [cx, cy] = this.stage.middle(); let first = null; for (let n = 0; n < 60; n++) { const a = n * 2.4, r = 16 * Math.sqrt(n) * 3, x = Math.round(Math.min(2500, Math.max(100, cx + Math.cos(a) * r))), y = Math.round(Math.min(1500, Math.max(100, cy + Math.sin(a) * r))), ok = check(this.scene, this.full(make(x, y), !make(x, y).k), { near: this.plan.dogs.map((d) => this.full(d)) }).dog; if (ok) return make(x, y); first ??= make(x, y); } return first; }
  add(k) {
    if (k === "mist") { const [x, y] = this.stage.middle(); this.plan.mist.push([Math.round(x), Math.round(y)]); this.at = ["mist", this.plan.mist.length - 1]; }
    else if (k === "malou") { const v = this.plan.decoys.length % 3; this.plan.decoys.push(this.spot((x, y) => ({ v, x, y, t: 0, f: 0 }))); this.at = ["decoys", this.plan.decoys.length - 1]; }
    else { const v = roll(); this.plan.dogs.push(this.spot((x, y) => ({ k, v, x, y, s: 0, t: 0, f: 0, e: false, r: false }))); this.at = ["dogs", this.plan.dogs.length - 1]; }
    this.changed();
  }
  fill() {
    for (let k = 0; k < 12 && this.plan.dogs.length < DOGS; k++) { const near = this.plan.dogs.map((d) => this.full(d)), found = hide(this.scene, Math.random, { n: DOGS - near.length, size: [SIZES[0], SIZES[0]], near, solid: 0, peeks: 0 }); for (const d of found) if (check(this.scene, d, { near: this.plan.dogs.map((o) => this.full(o)) }).dog) this.plan.dogs.push({ k: d.k, v: d.v, x: d.x, y: d.y, s: 0, t: d.t ?? 0, f: d.f ?? 0, e: false, r: false }); }
    this.at = null; this.changed();
  }
  ready() { const w = this.plan.dogs.length < DOGS ? { why: "count" } : this.wrong; if (w) { this.told = w.why; if (w.at !== undefined) { this.at = ["dogs", w.at]; this.stage.go(this.item.x, this.item.y); } return this.change(); } clearTimeout(this.soon); this.sent = true; this.at = null; this.save(this.plan, true); this.change(); }
  refused(why) { this.sent = null; this.told = why; this.change(); }
  stop() { clearTimeout(this.soon); }

  bar(clock) {
    const { T, W, plan } = this, d = this.item, kind = this.at?.[0], b = (id, text, go, { on, label, off, price } = {}) => h("button", { id, class: on ? "on" : "", "aria-pressed": on === undefined ? null : String(on), "aria-label": label ?? null, title: label ?? null, disabled: off, onclick: go }, text, price ? h("small", {}, `🦴${price}`) : null);
    const set = (x) => () => { Object.assign(d, x); this.changed(); }, w = this.wrong, said = this.told ?? w?.why;
    this.told = null;
    const head = h("div", { class: "edithead" }, h("strong", {}, `🐾 ${plan.dogs.length}/${DOGS}`), h("span", { class: "treats", title: T("treats") }, `🦴 ${this.left}`), clock, h("button", { id: "ready", class: plan.dogs.length === DOGS && !w ? "main" : "", onclick: () => this.ready() }, T("done")));
    const note = h("p", { class: said ? "why" : "muted", role: "status" }, said ? W.whys[said] : d ? T("dragIt") : plan.dogs.length < DOGS ? T("addOne") : T("dragIt"));
    if (d) {
      const spare = (n) => this.left < n;
      return [head, note, h("div", { class: "tools" },
        kind === "dogs" && [0, 1, 2].map((s) => b("size" + s, T(["big", "mid", "small"][s]), set({ s }), { on: d.s === s, label: `${T("size")}: ${T(["big", "mid", "small"][s])}`, off: d.s !== s && spare(COST.size[s] - COST.size[d.s]), price: COST.size[s] })),
        kind !== "mist" && [b("turnl", "↺", set({ t: ((d.t + 180 - 15 + 360) % 360) - 180 }), { label: T("turnL") }), b("turnr", "↻", set({ t: ((d.t + 180 + 15) % 360) - 180 }), { label: T("turnR") }), b("flip", "⇋", set({ f: d.f ? 0 : 1 }), { label: T("flip") })],
        kind !== "mist" && b("look", "🎲", set({ v: kind === "dogs" ? roll() : (d.v + 1) % 3 }), { label: T("look") }),
        kind === "dogs" && [b("faint", T("faint"), set({ e: !d.e }), { on: d.e, off: !d.e && spare(COST.faint), price: COST.faint }), b("runs", T("runs"), set({ r: !d.r }), { on: d.r, off: !d.r && (spare(COST.runs) || plan.dogs.filter((o) => o.r).length >= MAX.runs), price: COST.runs })],
        b("remove", "🗑", () => { plan[kind].splice(this.at[1], 1); this.at = null; this.changed(); }, { label: T("remove") }), b("okay", T("okay"), () => { this.at = null; this.change(); }))];
    }
    const pose = (k, text, off, price) => h("button", { class: "pose", "data-add": k, "aria-label": text, title: text, disabled: off, onclick: () => this.add(k) }, h("span", { svg: k === "mist" ? "☁️" : `<svg viewBox="-4 -12 108 108">${outline(k, k === "malou" ? 0 : 3)}</svg>` }), price ? h("small", {}, `🦴${price}`) : null);
    return [head, note, h("div", { class: "tools poses" }, plan.dogs.length < DOGS && [h("button", { id: "fill", onclick: () => this.fill() }, T("fillIn")), KINDS.map((k) => pose(k, W.things[k]))],
      pose("malou", T("malou"), plan.decoys.length >= MAX.malou || this.left < COST.malou, COST.malou), pose("mist", T("mist"), plan.mist.length >= MAX.mist || this.left < COST.mist, COST.mist))];
  }
}
