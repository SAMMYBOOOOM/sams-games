// The page Sam looks at before the rules are written. Not part of the site.
import { CLASSIC, layout } from "/party/rent/board.js";
import { names } from "/party/rent/names.js";
import { Town } from "/party/rent/town.js";
const $ = (id) => document.getElementById(id), board = layout(CLASSIC), T = new Town(document.querySelector("canvas"), board, (s, place) => ({ name: names("en", place)[s.id] })), rnd = (n) => Math.floor(Math.random() * n), N = CLASSIC.length, say = (t) => { $("ms").textContent = t; };
const size = () => { const h = innerHeight, small = innerWidth < 700; T.panels([small ? 70 : 8, 0, small ? 120 : 64, 0]); T.resize(innerWidth, h); }; addEventListener("resize", size); size();
const G = ["banana", "duck", "toast", "cactus"].map((k, i) => T.seat(k, i, `${[3, 14, 24, 37][i]}`, i === 0 ? "happy" : i === 2 ? "malou" : null));
T.subject = G[0]; T.look("far", true);
[[1, 0, 2], [3, 0, 3], [6, 1, 1], [8, 1, 0], [9, 1, 0], [11, 2, 0], [13, 2, 0], [5, 0, 0], [16, 3, 4], [18, 3, 3], [19, 3, 5], [21, 1, 0], [25, 2, 0], [26, 0, 5], [27, 0, 4], [29, 0, 4], [34, 2, 1], [32, 2, 2], [31, 2, 1], [37, 3, 0], [12, 1, 0]].forEach(([i, p, l]) => { T.own(i, p); if (l) T.raise(i, l); });
let turn = 0, busy = false, auto = true, near = false, cost = 0; const wait = (s) => T.wait(s);
async function go(what) {
  if (busy) return; busy = true; const g = G[turn], view = (w = g) => { T.subject = w; if (near) T.look("near", false, w); };
  view();
  if (what === "roll") {
    if (T.jailed.has(g)) await T.free(g); g.fig.play("idle"); const a = 1 + rnd(6), b = 1 + rnd(6); await T.throwDice(g, [a, b]); await wait(0.35); const way = Array.from({ length: a + b }, (_, i) => `${(+g.at + i + 1) % N}`); await T.walk(g, way, (id) => { if (id === "0") T.pay(null, g, 5); });
    const s = board.spaces[g.at]; if (s.kind === "caught") await T.jail(g); else if (s.price && s.kind !== "bill" && T.owner[g.at] == null) { await T.pay(g, null, 5); T.own(+g.at, turn); g.fig.play("cheer"); T.crowd("cheer"); await wait(1.1); g.fig.play("idle"); } else if (T.owner[g.at] != null && T.owner[g.at] !== turn) await rent(g, G[T.owner[g.at]]); await wait(0.4);
  } else if (what === "rent") await rent(g, G[(turn + 1) % 4]);
  else if (what === "build") { const mine = Object.keys(T.owner).map(Number).filter((i) => T.owner[i] === turn && board.spaces[i].group); if (mine.length) { const i = mine.sort((p, q) => (T.built[p] ?? 0) - (T.built[q] ?? 0))[0], was = T.built[i] ?? 0; T.raise(i, was >= 5 ? 0 : was + 1); g.fig.play("cheer"); await wait(1.3); g.fig.play("idle"); } }
  else if (what === "jail") { if (!T.jailed.has(g)) await T.jail(g); await wait(1); }
  turn = (turn + 1) % 4; busy = false;
}
async function rent(a, b) { const all = T.pay(a, b, 9); await wait(0.5); b.fig.play("cheer"); await all; a.fig.play("sad"); await wait(1.9); a.fig.play("idle"); b.fig.play("idle"); }
for (const id of ["theme", "light"]) $(id).onchange = () => T.dress({ theme: $("theme").value, light: $("light").value }), cost = T.gauge();
for (const id of ["roll", "rent", "build", "jail"]) $(id).onclick = () => { auto = false; $("auto").classList.remove("on"); go(id); };
$("auto").onclick = () => { auto = !auto; $("auto").classList.toggle("on", auto); };
$("near").onclick = () => { near = !near; $("near").classList.toggle("on", near); T.look(near ? "near" : "far", false, T.subject); };
const c = T.canvas, F = new Map(); c.onpointerdown = (e) => { c.setPointerCapture(e.pointerId); F.set(e.pointerId, [e.clientX, e.clientY]); T.held = true; }; c.onpointerup = c.onpointercancel = (e) => { F.delete(e.pointerId); T.held = F.size > 0; };
c.onpointermove = (e) => { const was = F.get(e.pointerId); if (!was) return; const now = [e.clientX, e.clientY]; if (F.size === 1) { T.yaw -= (now[0] - was[0]) * 0.006; T.tilt = Math.min(0.5, Math.max(-0.5, T.tilt + (now[1] - was[1]) * 0.004)); } else { const o = [...F].find(([id]) => id !== e.pointerId)[1], far = (p) => Math.hypot(p[0] - o[0], p[1] - o[1]); T.zoom = Math.min(3, Math.max(0.7, (T.zoom * far(now)) / (far(was) || 1))); } F.set(e.pointerId, now); };
c.onwheel = (e) => { e.preventDefault(); T.zoom = Math.min(3, Math.max(0.7, T.zoom * Math.exp(-e.deltaY * 0.001))); };
Object.assign(window, { T, G, go, board, stopAuto: () => { auto = false; } });
setTimeout(() => { cost = T.gauge(); let n = T.drawn; setInterval(() => { say(`One picture: ${cost.toFixed(1)} ms · ${Math.round((T.drawn - n) / 2)} a second`); n = T.drawn; }, 2000); }, 900);
T.run(() => { if (auto && !busy) go(Math.random() < 0.82 ? "roll" : "build"); });
