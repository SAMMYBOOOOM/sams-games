// The boards: where the tiles are and which lead to which. No page code: the page, the computers and the server all
// use this. Places are [x, height, z] in metres, with z towards the player.
//   nodes: { id: { at, next, on } }   on: the moving part it rides on
//   states: how many ways the moving part can stand. ways(state): which tiles each one leads to then
//   place(at, on, v): where something on a moving part is. v is the state, and anything between while it moves
//   every: the part moves by itself after this many rounds. line, more: the ways to draw
export const turned = (x, z, a) => [x * Math.cos(a) + z * Math.sin(a), -x * Math.sin(a) + z * Math.cos(a)];
const TAU = Math.PI * 2, round2 = (v) => Math.round(v * 1000) / 1000;
// A rounded oblong, evenly divided, from the middle of the front and round by the left. i can lie between two tiles
function oblong(X, Z, R, each) {
  const a = X - R, b = Z - R, bend = (Math.PI / 2) * R, all = a + bend + b;
  const quarter = (t) => { const d = t * all; if (d <= a) return [-d, Z]; if (d >= a + bend) return [-X, b - (d - a - bend)]; const q = (d - a) / R; return [-a - R * Math.sin(q), b + R * Math.cos(q)]; };
  return (i) => { const q = ((Math.floor(i / each) % 4) + 4) % 4, t = (i % each) / each, [x, z] = quarter(q % 2 ? 1 - t : t), f = q % 2 ? -z : z; return q < 2 ? [round2(x), round2(f)] : [round2(-x), round2(-f)]; };
}
function maker() { const n = {}; return { n, put: (id, x, y, z, next = [], more = {}) => { n[id] = { at: [x, y, z], next, ...more }; return id; } }; }
const copy = (n) => Object.fromEntries(Object.entries(n).map(([k, v]) => [k, [...v.next]]));
const smoothly = (f, count, y = 0) => Array.from({ length: count * 6 }, (_, i) => { const [x, z] = f(i / 6); return [x, y, z]; });

// --- The Dinner Table: a tray in the middle that turns. It is entered from one side and left by two others, and the
// fourth has a cake on it. At the back is a way over stacked books -----------------------------------------------------
function table() {
  const { n, put } = maker(), f = oblong(8.6, 6.2, 3.2, 7), ON = 0.34;
  for (let i = 0; i < 28; i++) { const [x, z] = f(i); put(`g${i}`, x, 0, z, [`g${(i + 1) % 28}`]); }
  put("s1", 0, 0, 4.35); put("n1", 0, 0, -4.35); put("e1", 6.5, 0, 0); put("e2", 4.4, 0, 0); put("w1", -6.5, 0, 0); put("w2", -4.4, 0, 0);
  put("in", 0, ON, 2.35, ["mid"], { on: "tray" }); put("mid", 0, ON, 0, ["outA", "outB"], { on: "tray" }); put("outA", -2.35, ON, 0, [], { on: "tray" }); put("outB", 0, ON, -2.35, [], { on: "tray" });
  [[-7.3, 0.5, -7.6], [-5.3, 1, -8.5], [-3.2, 1.5, -8.5], [-1.07, 1.5, -8.5], [1.07, 1.5, -8.5], [3.2, 1.5, -8.5], [5.3, 1, -8.5], [7.3, 0.5, -7.6]].forEach(([x, y, z], i) => put(`b${i + 1}`, x, y, z, [i < 7 ? `b${i + 2}` : "g18"]));
  n.g10.next.push("b1");
  const sides = [["g0", "s1"], ["g21", "e1", "e2"], ["g14", "n1"], ["g7", "w1", "w2"]]; // each from the ring inwards, in the order the tray turns
  return {
    nodes: n, line: smoothly(f, 28), start: "g0", size: [21.4, 18.4], centre: [0, -0.95], states: 4, every: 3, high: ON, tray: 3.3, sides, part: "tray",
    shops: ["g4", "g24"], crowns: ["g6", "g12", "g16", "g20", "g26", "b3", "b6", "w1", "e1"],
    ways(state = 0) {
      const w = copy(n), s = state % 4; sides.forEach((list, i) => { if (i === s) list.forEach((id, q) => w[id].push(list[q + 1] ?? "in")); else for (let q = 1; q < list.length; q++) w[list[q]].push(list[q - 1]); });
      for (const [out, by] of [["outB", 2], ["outA", 3]]) w[out] = [sides[(s + by) % 4].at(-1)];
      return w;
    },
    place(p, on, v) { if (!on) return p; const [x, z] = turned(p[0], p[2], (v * Math.PI) / 2); return [x, p[1], z]; },
  };
}
// --- The Bath: when it is empty the plughole is a short cut, and when it is full sponges carry you to a boat -----------
const FLOOR = -1.5, FULL = -0.35; // how high the sponges lie. The rim is at 0
function bath() {
  const { n, put } = maker(), f = oblong(8, 5, 3, 6);
  for (let i = 0; i < 24; i++) { const [x, z] = f(i); put(`g${i}`, x, 0, z, [`g${(i + 1) % 24}`]); }
  for (let i = 0; i < 6; i++) put(`f${i + 1}`, -4.85 + i * 1.94, 0, 0, [i < 5 ? `f${i + 2}` : "g18"], { on: "water" });
  n.g6.next.push("f1");
  put("i1", 1.1, 0.25, -2.25, ["i2"], { on: "water" }); put("i2", -1.1, 0.25, -2.25, ["g12"], { on: "water" }); // the boat
  [[-4.6, 7.9], [-2.5, 8.3], [-0.4, 8.3], [1.7, 7.9]].forEach(([x, z], i) => put(`m${i + 1}`, x, -2.4, z, [i < 3 ? `m${i + 2}` : "g22"])); // the mat, where the plughole comes out
  [-4.2, -2.1, 0, 2.1, 4.2].forEach((x, i) => put(`h${i + 1}`, x, 1.5, -7.5, [i < 4 ? `h${i + 2}` : "g16"])); // the shelf
  n.g8.next.push("h1");
  return {
    nodes: n, line: smoothly(f, 24), start: "g0", size: [19, 19.4], centre: [0, 0.1], states: 2, every: 2, part: "water", floor: FLOOR, full: FULL,
    shops: ["g3", "g20"], crowns: ["g5", "g10", "g14", "g17", "g22", "h3", "f5", "m2", "g1"],
    ways(state = 0) { const w = copy(n); if (state % 2) w.f4.push("i1"); else w.f3.push("m1"); return w; },
    shutWhen: (id, state) => (/^i/.test(id) ? state % 2 === 0 : /^m1$/.test(id) ? state % 2 === 1 : false),
    place(p, on, v) { if (!on) return p; const t = v % 2, up = t <= 1 ? t : 2 - t; return [p[0], p[1] + FLOOR + (FULL - FLOOR) * up, p[2]]; },
  };
}
// --- The Clock: the hands are bridges. The long one leads in to the middle, and the short one leads out ------------------
function clock() {
  const { n, put } = maker(), R = 7.7, f = (i) => { const a = (i / 24) * TAU; return [round2(-Math.sin(a) * R), round2(Math.cos(a) * R)]; };
  for (let i = 0; i < 24; i++) { const [x, z] = f(i); put(`g${i}`, x, 0, z, [`g${(i + 1) % 24}`]); }
  [5.75, 3.85, 1.95].forEach((r, i) => put(`l${i + 1}`, 0, 0.3, r, [i < 2 ? `l${i + 2}` : "mid"], { on: "long" }));
  put("mid", 0, 0.5, 0, ["k1"]); [1.95, 3.85, 5.75].forEach((r, i) => put(`k${i + 1}`, 0, 0.62, r, i < 2 ? [`k${i + 2}`] : [], { on: "short" }));
  const bell = (from, to, name, a0) => { for (let i = 0; i < 5; i++) { const a = ((a0 + i * 11.6) / 360) * TAU, y = [0.55, 1.1, 1.5, 1.1, 0.55][i]; put(`${name}${i + 1}`, round2(-Math.sin(a) * 10.2), y, round2(Math.cos(a) * 10.2), [i < 4 ? `${name}${i + 2}` : to]); } n[from].next.push(`${name}1`); };
  bell("g8", "g12", "a", 127); bell("g12", "g16", "b", 187);
  const long = (s) => 5 * s, short = (s) => 5 * s + [9, 12, 15][s % 3], angle = (on, v) => { const s = Math.floor(v), t = v - s, q = on === "long" ? long : short; return -((q(s) + (q(s + 1) - q(s)) * t) / 24) * TAU; };
  return {
    nodes: n, line: smoothly(f, 24), start: "g0", size: [19.4, 21.2], centre: [0, -1.6], states: 24, every: 1, part: "hands", angle,
    shops: ["g3", "mid"], crowns: ["g5", "g10", "g14", "g18", "g21", "a3", "b3", "g23", "g7"],
    ways(state = 0) { const w = copy(n); w[`g${long(state) % 24}`].push("l1"); w.k3 = [`g${short(state) % 24}`]; return w; },
    place(p, on, v) { if (!on) return p; const [x, z] = turned(p[0], p[2], angle(on, v)); return [x, p[1], z]; },
  };
}
// --- The Toy Train: it goes one station further every round with everyone on it, and only it goes to the castle -----------
function train() {
  const { n, put } = maker(), f = oblong(9.4, 7, 3.6, 7), T = oblong(6.5, 4.15, 3.1, 1), long = 4 * (3.4 + 1.05 + (Math.PI / 2) * 3.1), on = (d) => T((((d / long) % 1) + 1) * 4);
  for (let i = 0; i < 28; i++) { const [x, z] = f(i); put(`g${i}`, x, 0, z, [`g${(i + 1) % 28}`]); }
  for (let i = 0; i < 4; i++) put(`t${i + 1}`, i * 1.95, 0.55, 0, i < 3 ? [`t${i + 2}`] : [], { on: "train" }); // at[0]: how far behind the front it is
  [[2.9, 0.4, 0.9], [1, 0.9, 0.9], [-0.9, 1.4, 0.3], [-2.8, 1.4, -0.4]].forEach(([x, y, z], i) => put(`c${i + 1}`, x, y, z, [i < 3 ? `c${i + 2}` : "v1"])); // the castle
  put("v1", -4.7, 1.5, -1.6, ["v2"]); put("v2", -6.1, 1.5, -3.1, ["v3"]); put("v3", -6.3, 0.8, -5.0, ["g11"]); // the bridge over the rails
  const stops = ["g0", "g7", "g14", "g21"];
  return {
    nodes: n, line: smoothly(f, 28), start: "g0", size: [21.4, 16.6], centre: [0, 0], states: 4, every: 1, part: "train", rails: Array.from({ length: 96 }, (_, i) => T(i / 24)), long, along: on, stops,
    shops: ["g4", "c2"], crowns: ["g6", "g11", "g16", "g19", "g25", "c4", "g2", "g23"],
    ways(state = 0) { const w = copy(n), s = state % 4; w[stops[s]].push("t1"); w.t4 = ["c1", `g${(s * 7 + 27) % 28}`]; return w; },
    place(p, part, v) { if (!part) return p; const [x, z] = on((v / 4) * long + 2.9 - p[0]); return [x, p[1], z]; },
  };
}
// --- The Toy Theatre: three sets on a stage that turns. Whoever is on a set that goes out leaves by the back door -------------
function theatre() {
  const { n, put } = maker(), f = oblong(9.6, 7.1, 3.8, 7), ON = 0.55, M = -0.2;
  for (let i = 0; i < 28; i++) { const [x, z] = f(i); put(`g${i}`, x, 0, z, [`g${(i + 1) % 28}`]); }
  const sets = ["p", "q", "r"];
  sets.forEach((s, k) => { const spot = (id, deg, r, next) => { const a = (deg / 360) * TAU, [x, z] = turned(Math.sin(a) * r, Math.cos(a) * r, (-k * TAU) / 3); put(s + id, round2(x), ON, round2(z), next, { on: "stage" }); }; spot(1, -46, 3.75, [s + 2]); spot(2, -15.5, 3.75, [s + 3, s + 5]); spot(3, 15.5, 3.75, [s + 4]); spot(4, 46, 3.75, []); spot(5, 0, 1.75, [s + 3]); });
  put("up", -4.1, 0.25, 4.45, []); put("down", 4.1, 0.25, 4.45, ["g25"]); put("door", 0, 0.25, -5.25, ["g14"]); n.g3.next.push("up");
  return {
    nodes: n, line: smoothly(f, 28), start: "g0", size: [22, 17.2], centre: [0, 0], states: 3, every: 2, part: "stage", high: ON, tray: 4.75, middle: [0, M], sets,
    shops: ["g6", "g21"], crowns: ["g9", "g12", "g17", "g19", "g24", "p5", "q5", "r5", "g1"],
    ways(state = 0) { const w = copy(n), now = sets[state % 3]; w.up = [now + 1]; for (const s of sets) if (s === now) w[s + 4] = ["down"]; else for (const i of [1, 2, 3, 4, 5]) w[s + i] = ["door"]; return w; },
    shutWhen: (id, state) => /^[pqr]/.test(id) && id[0] !== sets[state % 3],
    place(p, on, v) { if (!on) return p; const [x, z] = turned(p[0], p[2], (v * TAU) / 3); return [x, p[1], z + M]; },
  };
}
export const BOARDS = { table: table(), bath: bath(), clock: clock(), train: train(), theatre: theatre() };

// What a tile can be. The first eight can be anywhere, and swap when the house moves. n: how many in every 30
export const TILES = {
  gold: { n: 9, colour: "#2f8ff0" }, toll: { n: 4, colour: "#f04a50" }, gift: { n: 4, colour: "#2fbf71" }, event: { n: 5, colour: "#9a5cf0" }, bell: { n: 2, colour: "#ff9f2e" },
  moon: { n: 2, colour: "#4a50b8" }, thirteen: { n: 2, colour: "#4a4060" }, duel: { n: 2, colour: "#e8662f" },
  shop: { n: 0, colour: "#14b3b8" }, start: { n: 0, colour: "#ffcf4a" }, part: { n: 0, colour: "#b98a5a" },
};
export const SWAPS = Object.keys(TILES).filter((k) => TILES[k].n);
// What every tile is at the start. less: kinds left out
export function layTiles(board, rnd, less = []) {
  const out = {}, free = [], bag = [], kinds = SWAPS.filter((k) => !less.includes(k)), total = kinds.reduce((a, k) => a + TILES[k].n, 0);
  for (const [id, node] of Object.entries(board.nodes)) { if (id === board.start) out[id] = "start"; else if (board.shops.includes(id)) out[id] = "shop"; else if (node.on && board.part !== "water") out[id] = "part"; else free.push(id); }
  for (const k of kinds) for (let i = 0; i < Math.round((TILES[k].n * free.length) / total); i++) bag.push(k);
  while (bag.length < free.length) bag.push("gold");
  for (let i = bag.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [bag[i], bag[j]] = [bag[j], bag[i]]; }
  free.forEach((id, i) => { out[id] = bag[i]; });
  return out;
}
