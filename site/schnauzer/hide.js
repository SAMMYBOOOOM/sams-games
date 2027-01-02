// Where a Schnauzer can hide. It needs to know what is on top at any point of a picture, and which colour it has.
//   map(scene)            for asking that quickly
//   hide(scene, ...)      hides a number of them, for the computer and for the pictures of the night
//   check(scene, dog)     whether a place a player chose is fair: never impossible to see
//   behind(scene, dog)    what he could be behind at his place, such as a curtain or a tree
// A hidden one is as in dogs.js, and h: how hard it is, 0 to 1
import { FREE, VARIETY, onPicture, placed, points, within } from "./dogs.js";
import { apart, inside, lab, rng, shade, tint } from "./pen.js";
import { BLACK, H, W, WHITE, paint } from "./scenes.js";

export const LEVELS = { easy: { n: 10, size: [112, 156], by: 0.17, tucks: 0.2 }, normal: { n: 15, size: [82, 128], by: 0.13, tucks: 0.36 }, hard: { n: 20, size: [60, 98], by: 0.1, tucks: 0.5 } }; // tucks: how many of them are partly behind something
export const BOOK = { easy: 15, normal: 22, hard: 30 }; // in the colouring book there are more, as they stay once found
const CELL = 100, ACROSS = Math.ceil(W / CELL), DOWN = Math.ceil(H / CELL);

export function map(scene) {
  if (scene.top) return scene;
  const cells = Array.from({ length: ACROSS * DOWN }, () => []), marks = Array.from({ length: ACROSS * DOWN }, () => 0), { shapes } = scene;
  for (let i = shapes.length - 1; i >= 0; i--) {
    const s = shapes[i];
    if (s.over) continue;
    const [a, b, c, d] = [Math.max(0, Math.floor(s.box[0] / CELL)), Math.max(0, Math.floor(s.box[1] / CELL)), Math.min(ACROSS - 1, Math.floor(s.box[2] / CELL)), Math.min(DOWN - 1, Math.floor(s.box[3] / CELL))];
    if (s.fill) for (let y = b; y <= d; y++) for (let x = a; x <= c; x++) cells[y * ACROSS + x].push(i);
    else if (s.line) for (const p of s.parts) for (let k = 0; k < p.length; k += 2) { const x = Math.floor(p[k] / CELL), y = Math.floor(p[k + 1] / CELL); if (x >= 0 && y >= 0 && x < ACROSS && y < DOWN) marks[y * ACROSS + x]++; }
  }
  // The number of the shape on top, or -1. "below" leaves out that shape and everything in front of it.
  scene.top = (x, y, below = Infinity) => {
    if (x < 0 || y < 0 || x >= W || y >= H) return -1;
    for (const i of cells[Math.floor(y / CELL) * ACROSS + Math.floor(x / CELL)]) { const s = shapes[i]; if (i < below && x >= s.box[0] && x <= s.box[2] && y >= s.box[1] && y <= s.box[3] && inside(s.parts, x, y)) return i; }
    return -1;
  };
  scene.start = new Map(); // the first shape of every thing. Whoever is behind it is drawn before that one.
  shapes.forEach((s, i) => { if (!scene.start.has(s.thing)) scene.start.set(s.thing, i); });
  scene.seams = shapes.flatMap((s, i) => (s.seam && s.fill ? [i] : [])); // curtains, blankets and such, made to be behind
  scene.busy = (x, y) => marks[Math.min(DOWN - 1, Math.max(0, Math.floor(y / CELL))) * ACROSS + Math.min(ACROSS - 1, Math.max(0, Math.floor(x / CELL)))];
  return scene;
}
// At least this much of him always shows (Sam's rule). Less than LEAST doesn't count as being behind something.
export const MOST = 0.4, LEAST = 0.1;
// From the nearest thing to the furthest: { u: where it begins, covered: how much of him would be behind it and all that is nearer }
export function behind(scene, d) {
  const tops = points(d, "area").map(([x, y]) => scene.top(x, y)), out = [], { shapes } = map(scene);
  for (let rest = [...new Set(tops)].sort((a, b) => b - a); rest.length && rest[0] >= 0; ) {
    const s = shapes[rest[0]], u = scene.start.get(s.thing);
    if (s.flat || u < 1) break; // nobody is behind a wall or the floor
    const covered = tops.filter((t) => t >= u).length / tops.length;
    if (covered >= LEAST && covered - (out.at(-1)?.covered ?? 0) >= 0.06) out.push({ u, covered }); else if (out.length) Object.assign(out.at(-1), { u, covered });
    rest = rest.filter((i) => i < u);
  }
  return out;
}
// Small, faint and among many lines is hard.
export const hardness = (scene, d, by, covered = 0) => { const small = 1 - Math.min(1, Math.max(0, (d.z - 50) / 110)), faint = 1 - Math.min(1, Math.max(0, (by - 0.07) / 0.12)), busy = Math.min(1, scene.busy(d.x, d.y) / 60), side = Math.min(1, Math.abs(d.x - W / 2) / (W / 2)) * 0.5 + Math.min(1, Math.abs(d.y - H * 0.55) / (H * 0.55)) * 0.5; return Math.round(Math.min(1, small * 0.42 + faint * 0.24 + busy * 0.16 + side * 0.1 + (d.k === "peek" ? 0.06 : 0) + covered * 0.45) * 100) / 100; };
const INNER = [[0, 0], [-14, 6], [16, -8], [8, 14], [-6, -6]]; // a few points inside, as well as the outline
const around = (d) => { const m = placed(d); return [...onPicture(d), ...INNER.map(([x, y]) => [m[0] * (x + 50) + m[2] * (y + 48) + m[4], m[1] * (x + 50) + m[3] * (y + 48) + m[5]])]; };

// Peeking over the top edge of something: the edge has to be level and clear, with nothing in front of it.
function peek(scene, rnd, z, by, v) {
  const { shapes, top } = scene, book = scene.style === "book";
  for (let t = 0; t < 60; t++) {
    const i = Math.floor(rnd() * shapes.length), s = shapes[i];
    if (!s.fill || s.over || s.box[2] - s.box[0] < z * 1.1 || s.box[3] - s.box[1] < z * 0.5 || s.box[2] - s.box[0] > 1400) continue;
    const x = s.box[0] + z * 0.5 + rnd() * (s.box[2] - s.box[0] - z), edge = (at) => { for (let y = Math.max(40, s.box[1] - 4); y < s.box[3] - z * 0.3; y += 3) if (inside(s.parts, at, y)) return y; return null; };
    const y = edge(x), l = edge(x - z * 0.34), r = edge(x + z * 0.34);
    if (y === null || l === null || r === null || y < z * 0.9 || Math.abs(l - r) > z * 0.16 || Math.abs((l + r) / 2 - y) > z * 0.07) continue;
    const turn = Math.round((Math.atan2(r - l, z * 0.68) * 180) / Math.PI), d = { k: "peek", v, x: Math.round(x), y: Math.round(y - z * 0.2), z, t: turn, f: 0 };
    if (!onPicture(d).every(([a, b]) => { const k = top(a, b); return k === i || (k >= 0 && (book || b < y) && k < i); })) continue; // nothing in front of it
    if (![-0.34, 0, 0.34].every((k) => [0.06, 0.2].every((e) => top(x + z * k, y + z * e) === i))) continue; // and room for the beard and the paws
    const back = shapes[top(x, y - z * 0.3)].fill;
    if (!book && apart(back, s.fill) < 0.03) continue; // or it would only be a floating face
    return { ...d, i: book ? BLACK : tint(s.fill, by + 0.07), b: s.fill, on: i };
  }
  return null;
}
// Partly behind something: his face shows, and the rest of what shows lies on one colour.
function tuck(scene, rnd, z, by, k, v) {
  const { shapes, top } = scene, book = scene.style === "book";
  for (let t = 0; t < 26; t++) {
    const seam = scene.seams.length && rnd() < 0.4, i = seam ? scene.seams[Math.floor(rnd() * scene.seams.length)] : Math.floor(rnd() * shapes.length), s = shapes[i], wide = s.box[2] - s.box[0], high = s.box[3] - s.box[1];
    if (!s.fill || s.over || s.flat || wide < z * 0.55 || high < z * 0.55 || (wide > 1500 && high > 700)) continue;
    const p = s.parts[0], j = Math.floor((rnd() * p.length) / 2) * 2, from = [(s.box[0] + s.box[2]) / 2, (s.box[1] + s.box[3]) / 2], a = Math.atan2(p[j + 1] - from[1], p[j] - from[0]) + (rnd() - 0.5) * 1.6, far = z * (0.02 + rnd() * 0.3), x = Math.round(p[j] + Math.cos(a) * far), y = Math.round(p[j + 1] + Math.sin(a) * far);
    if (x < z * 0.62 || y < z * 0.62 || x > W - z * 0.62 || y > H - z * 0.62) continue;
    const d = { k, v, x, y, z, t: Math.round((rnd() - 0.5) * 30), f: rnd() < 0.5 ? 1 : 0 }, c = behind(scene, d).filter((o) => o.covered >= 0.14 && o.covered <= MOST - 0.02).at(-1);
    if (!c || points(d, "face").filter(([a, b]) => top(a, b) < c.u && top(a, b) >= 0).length < 5) continue;
    const on = onPicture(d).map(([a, b]) => top(a, b)).filter((o) => o < c.u);
    if (on.includes(-1)) continue;
    const count = new Map(); for (const o of on) count.set(shapes[o].fill, (count.get(shapes[o].fill) ?? 0) + 1);
    const [main, n] = [...count].sort((a, b) => b[1] - a[1])[0];
    if (book) { if (on.length < 12) continue; return { ...d, i: BLACK, b: WHITE, u: c.u, on: on[0], c: c.covered }; }
    const ink = tint(main, by);
    if (n < on.length * 0.9 || lab(main)[0] > 0.988 || on.filter((o) => apart(shapes[o].fill, ink) < 0.05).length > on.length * 0.06) continue;
    return { ...d, i: ink, b: main, u: c.u, on: on.find((o) => shapes[o].fill === main), c: c.covered };
  }
  return null;
}
// n of them, and some spare places for those that run away. near: others that are already there.
export function hide(scene, rnd, { n = 15, size = [82, 128], by = 0.13, near = [], peeks = 0.2, solid = 0.14, tucks = 0 } = {}) {
  map(scene);
  const { shapes, top } = scene, book = scene.style === "book", out = [], used = new Map(), columns = [], poses = [], grounds = Math.ceil(n * 0.2);
  let wide = 0;
  const next = (bag, all) => { if (!bag.length) { bag.push(...all); for (let i = bag.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [bag[i], bag[j]] = [bag[j], bag[i]]; } } return bag.pop(); };
  const clear = (d, gap) => [...out, ...near].every((o) => Math.hypot(o.x - d.x, o.y - d.y) > gap);
  for (let c = 0; c < n; c++) {
    if (book) peeks = 0.34;
    const col = next(columns, Array.from({ length: Math.max(1, n) }, (_, i) => i)), k = next(poses, FREE), v = Math.floor(rnd() * VARIETY), want = rnd() < peeks;
    let found = null;
    if (rnd() < tucks) for (let t = 0; t < 14 && !found; t++) { const d = tuck(scene, rnd, Math.round(size[0] + rnd() * (size[1] - size[0])), by, k, v); if (d && clear(d, t < 9 ? 230 : 150) && !out.some((o) => o.u === d.u)) found = d; }
    for (let t = 0; t < 420 && !found; t++) {
      const loose = t > 260, z = Math.round(size[0] + rnd() * (size[1] - size[0]) * (loose ? 0.5 : 1)), gap = t < 200 ? 230 : 130;
      if (want && t < 8) { const d = peek(scene, rnd, z, by, v); if (d && clear(d, gap)) found = d; continue; }
      const x = loose ? rnd() * W : ((col + rnd()) * W) / n, y = 50 + rnd() * (H - 100), i = top(x, y);
      if (i < 0) continue;
      const s = shapes[i], floor = s.box[2] - s.box[0] > 1500;
      if (x < z * 0.6 || x > W - z * 0.6 || y < z * 0.6 || y > H - z * 0.6 || (used.get(i) ?? 0) >= (floor ? 4 : 1) || (floor && wide >= grounds && !loose) || (!book && lab(s.fill)[0] > 0.988)) continue;
      const turn = Math.round((rnd() - 0.5) * 34), d = { k, v, x: Math.round(x), y: Math.round(y), z, t: turn, f: rnd() < 0.5 ? 1 : 0 };
      if (!clear(d, gap)) continue;
      const on = around(d).map(([a, b]) => top(a, b));
      if (book) { // it stands in front of things, so it may cross their lines, as long as some of it is beside something
        if (on.includes(-1) || on.filter((j) => j === i).length < on.length * 0.4 || (!loose && scene.busy(x, y) < 6)) continue;
        found = { ...d, i: BLACK, b: WHITE, on: i };
        if (floor) wide++;
        continue;
      }
      if (!on.every((j) => j === i || (j >= 0 && shapes[j].fill === s.fill))) continue;
      found = { ...d, i: tint(s.fill, by), b: rnd() < solid ? shade(s.fill, lab(s.fill)[0] > 0.45 ? -0.035 : 0.035) : s.fill, on: i };
      if (floor) wide++;
    }
    if (!found) continue;
    used.set(found.on, (used.get(found.on) ?? 0) + 1);
    const { on, c: covered = 0, ...d } = found;
    d.h = hardness(scene, d, by, covered);
    if (!d.f) delete d.f;
    if (!d.t) delete d.t;
    out.push(d);
  }
  return out;
}

// Players hide theirs anywhere they like, if enough of it can be seen. Returns the finished one, or why not.
export const FAINT = 0.088, PLAIN = 0.13;
// deep: behind how many things he should be. With fewer there, he is behind them all.
export function check(scene, d, { faint = false, near = [], deep = 0 } = {}) {
  map(scene);
  const { shapes, top } = scene, z = d.z, dog = { k: d.k, v: d.v ?? 0, x: Math.round(d.x), y: Math.round(d.y), z, ...(d.t && { t: d.t }), ...(d.f && { f: 1 }) };
  if (d.x < z * 0.5 || d.x > W - z * 0.5 || d.y < z * 0.5 || d.y > H - z * 0.5) return { why: "edge" };
  if (near.some((o) => Math.hypot(o.x - d.x, o.y - d.y) < (o.z + z) * 0.42)) return { why: "near" };
  let covered = 0;
  if (deep) {
    const all = behind(scene, dog), some = all.filter((o) => o.covered <= MOST), c = some[Math.min(deep, some.length) - 1];
    if (!c) return { why: all.length ? "buried" : "front", seen: 1 - (all[0]?.covered ?? 0) };
    dog.u = c.u; covered = c.covered;
  }
  const shown = ([x, y]) => top(x, y) < (dog.u ?? Infinity), fill = ([x, y]) => shapes[Math.max(0, top(x, y))].fill, line = onPicture(dog).filter(shown).map(fill), under = around(dog).filter(shown).map(fill), count = new Map();
  for (const c of under) count.set(c, (count.get(c) ?? 0) + 1);
  const main = [...count].sort((a, b) => b[1] - a[1])[0][0], by = faint ? FAINT : PLAIN; // the colour that most of it lies on
  dog.i = tint(main, by);
  dog.b = main;
  const seen = line.filter((c) => apart(c, dog.i) >= 0.055).length / line.length;
  if (seen < 0.72 || count.get(main) / under.length < 0.45) return { why: "busy", seen };
  dog.h = Math.min(1, hardness(scene, dog, by, covered) + (1 - seen) * 0.3);
  return { dog, seen, covered };
}

// Whether a tap is on one. slack: how far beside it still counts, in the picture's own units
export function touches(d, x, y, slack = 0) {
  const dx = x - d.x, dy = y - d.y, far = Math.hypot(dx, dy);
  if (far > d.z * 0.72 + slack) return false;
  if (far < d.z * 0.3 + slack * 0.6) return true;
  return onPicture(d).some(([a, b]) => Math.hypot(a - x, b - y) < d.z * 0.13 + slack) || within(d, x, y);
}
export function hit(dogs, x, y, slack, open = () => true) { let best = -1, near = Infinity; dogs.forEach((d, i) => { const far = Math.hypot(d.x - x, d.y - y); if (open(i) && far < near && touches(d, x, y, slack)) { best = i; near = far; } }); return best; }

// A whole picture to play: the place, and who is hidden in it
export function picture(place, seed, level = "normal", { style = "colour", ...more } = {}) {
  const scene = map(paint({ place, seed, style })), l = LEVELS[level], dogs = hide(scene, rng(seed ^ 0x2b7e), { ...l, ...(style === "book" && { n: BOOK[level] }), ...more });
  return { scene, pic: { place, seed, level, ...(style !== "colour" && { style }), dogs } };
}
// For playing together: more of them, large and small, some spare places to run to, and decoys for a trick
export function party(scene, seed) {
  const r = rng(seed ^ 0x77a1), set = { size: [64, 136], by: 0.125, tucks: 0.36 }, dogs = hide(scene, r, { ...set, n: 32 }), spare = hide(scene, r, { ...set, n: 6, near: dogs, peeks: 0 }), decoys = hide(scene, r, { ...set, size: [84, 116], n: 4, near: [...dogs, ...spare], peeks: 0, tucks: 0 }).map((d) => ({ ...d, k: "malou" }));
  return { dogs, spare, decoys };
}
// Some of those dogs for one game: the easiest of them to see, or the hardest. n: the number of players
export function deal(pic, { mode, n, level }, rnd) {
  const many = mode === "together" ? { easy: 14, normal: 20, hard: 28 }[level] : n > 3 ? 26 : 20, order = [...pic.dogs].sort((a, b) => a.h - b.h), from = Math.max(0, { easy: 0, normal: (order.length - many) >> 1, hard: order.length - many }[level]), dogs = order.slice(from, from + many);
  for (let i = dogs.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [dogs[i], dogs[j]] = [dogs[j], dogs[i]]; }
  return { ...pic, dogs };
}
export { H, W };
