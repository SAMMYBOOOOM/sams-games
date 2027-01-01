// Makes the places in Hold Till Dawn. The same place and seed always give the same map. Every night the server
// makes many, lets computers play them, and keeps the best (card-server/forge.mjs).
//   rows    one letter for each tile (TILE below)
//   things  what stands there: [kind, x, y, width, height, number]. The number picks a colour or a word
//   gates   where enemies come in: [x, y]
//   core    the middle of the generator
import { PLACES } from "./data.js";

// floor and its two patterns, a wall, something low you can shoot over, a drop, water, rails, and a gate only enemies use
export const TILE = { ".": 0, ",": 0, "_": 0, "#": 1, o: 2, "%": 3, "~": 4, "=": 5, "+": 6 };
export function random(seed, state = (seed ^ 0x9e3779b9) >>> 0) { // the same seed gives the same numbers
  return () => { state = (state + 0x6d2b79f5) >>> 0; let t = Math.imul(state ^ (state >>> 15), 1 | state); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export const NAMES = [14, 6]; // how many first words there are, and last words for each place

const SIZES = { station: [46, 32], hospital: [46, 34], subway: [54, 28], mall: [48, 36], harbour: [50, 32], roofs: [48, 34], funfair: [50, 34], graveyard: [48, 34] };

export function makeMap(place, seed) {
  const R = random(seed), [w, h] = SIZES[place].map((n) => n + 2 * Math.floor(R() * 3) - 2), g = Array.from({ length: h }, () => Array(w).fill(".")), things = [], gates = [];
  const int = (a, b) => a + Math.floor(R() * (b - a + 1)), pick = (list) => list[Math.floor(R() * list.length)], chance = (p) => R() < p;
  const cx = w >> 1, cy = h >> 1, at = (x, y) => g[y]?.[x];
  const fill = (x, y, a, b, c) => { for (let j = y; j < y + b; j++) for (let i = x; i < x + a; i++) if (g[j]?.[i] !== undefined) g[j][i] = c; };
  // The yard round the generator stays clear.
  const yard = (x, y, a = 1, b = 1, by = 0) => x < cx + 6 + by && x + a > cx - 6 - by && y < cy + 4 + by && y + b > cy - 4 - by;
  const free = (x, y, a, b, gap = 1) => { if (yard(x, y, a, b)) return false; for (let j = y - gap; j < y + b + gap; j++) for (let i = x - gap; i < x + a + gap; i++) if (!(at(i, j) in { ".": 1, ",": 1, _: 1 })) return false; return x > 1 && y > 1 && x + a < w - 1 && y + b < h - 1; };
  const thing = (k, x, y, a = 1, b = 1, n = int(0, 7)) => things.push([k, x, y, a, b, n]);
  const low = (k, x, y, a, b, n) => { fill(x, y, a, b, "o"); thing(k, x, y, a, b, n); };
  const tall = (k, x, y, a, b, n) => { fill(x, y, a, b, "#"); thing(k, x, y, a, b, n); };
  // Tries to put something down a number of times.
  const scatter = (n, sizes, put, gap = 1) => { for (let i = 0, tries = 0; i < n && tries < n * 14; tries++) { const [a, b] = pick(sizes), x = int(2, w - a - 3), y = int(2, h - b - 3); if (free(x, y, a, b, gap)) { put(x, y, a, b); i++; } } };
  // A room with walls and some doorways
  const roomAt = (x, y, a, b, doors = 2, wide = 2) => {
    for (let i = x; i < x + a; i++) g[y][i] = g[y + b - 1][i] = "#";
    for (let j = y; j < y + b; j++) g[j][x] = g[j][x + a - 1] = "#";
    fill(x + 1, y + 1, a - 2, b - 2, "_");
    const sides = [0, 1, 2, 3].sort(() => R() - 0.5);
    for (const s of sides.slice(0, doors)) {
      if (s < 2) { const d = int(x + 1, x + a - 1 - wide); fill(d, s ? y + b - 1 : y, wide, 1, "_"); } else { const d = int(y + 1, y + b - 1 - wide); fill(s === 2 ? x : x + a - 1, d, 1, wide, "_"); }
    }
  };
  const border = (c = "#") => { for (let x = 0; x < w; x++) g[0][x] = g[h - 1][x] = c; for (let y = 0; y < h; y++) g[y][0] = g[y][w - 1] = c; };
  const gate = (side, along) => { // three tiles wide, with a clear way in
    const across = side < 2, n = across ? w : h, d = Math.max(3, Math.min(n - 4, Math.round(along * n)));
    const cell = (i, deep) => (side === 0 ? [d + i, deep] : side === 1 ? [d + i, h - 1 - deep] : side === 2 ? [deep, d + i] : [w - 1 - deep, d + i]);
    for (let i = -1; i <= 1; i++) { const [x, y] = cell(i, 0); g[y][x] = "+"; for (let deep = 1; deep < 4; deep++) { const [a, b] = cell(i, deep); if ("#o%".includes(g[b][a])) { g[b][a] = g[b][a] === "%" ? "_" : "."; } } }
    gates.push(cell(0, 0));
  };
  const gatesAround = (n) => { const spots = [[0, 0.2], [0, 0.8], [1, 0.2], [1, 0.8], [2, 0.3], [2, 0.75], [3, 0.3], [3, 0.75], [0, 0.5], [1, 0.5]].sort(() => R() - 0.5), sides = new Set(); const first = spots.filter(([s]) => !sides.has(s) && sides.add(s)); for (const [s, a] of [...first, ...spots.filter((x) => !first.includes(x))].slice(0, n)) gate(s, a + (R() - 0.5) * 0.14); };

  ({
    station() { // a forecourt with pumps, a shop, a car wash and parked cars
      const roadY = chance(0.5) ? 1 : h - 7;
      fill(1, roadY, w - 2, 6, ",");
      for (let x = 2; x < w - 3; x += 4) fill(x, roadY + 3, 2, 1, "_");
      const left = chance(0.5), sx = left ? int(4, 6) : w - int(15, 17), sy = roadY === 1 ? h - int(10, 11) : int(3, 4);
      roomAt(sx, sy, 11, 7, 3);
      for (let i = 0; i < 3; i++) low("shelf", sx + 2 + i * 3, sy + 2, 1, 3);
      thing("sign", sx + 3, sy + 6, 3, 1);
      const wash = left ? w - 13 : 5; // the car wash: two long walls
      fill(wash, sy, 8, 1, "#"); fill(wash, sy + 5, 8, 1, "#"); thing("sign", wash + 2, sy + 5, 3, 1); fill(wash + 1, sy + 2, 6, 2, "~");
      for (const [x, y] of [[cx - 9, cy - 3], [cx - 9, cy + 2], [cx + 8, cy - 3], [cx + 8, cy + 2]]) if (free(x, y, 1, 1, 0)) low("pump", x, y, 1, 1);
      scatter(int(7, 10), [[2, 1], [1, 2], [2, 1]], (x, y, a, b) => low("car", x, y, a, b));
      scatter(int(4, 7), [[1, 1], [2, 1], [1, 1]], (x, y, a, b) => low("crate", x, y, a, b));
      scatter(int(2, 3), [[4, 2], [3, 3], [2, 4]], (x, y, a, b) => tall("block", x, y, a, b), 2);
      scatter(2, [[1, 1]], (x, y) => low("vend", x, y, 1, 1));
      scatter(int(1, 3), [[3, 2], [2, 2]], (x, y, a, b) => fill(x, y, a, b, "~"));
    },
    hospital() { // wards on both sides of wide corridors
      const cols = [2, 12, w - 20, w - 10].map((x) => x + int(-1, 0)), rows = [2, h - 9];
      for (const y of rows) for (const x of cols) { if (chance(0.12)) continue; const a = int(7, 8), b = 7; if (yard(x, y, a, b)) continue; roomAt(x, y, a, b, int(2, 3)); for (let i = 0; i < 2; i++) if (at(x + 2 + i * 3, y + 2) === "_") low("bed", x + 2 + i * 3, y + 2, 1, 2); if (chance(0.45)) low("cabinet", x + a - 2, y + b - 2, 1, 1); thing("sign", x + 2, y + b - 1, 2, 1); }
      for (const x of [3, w - 10]) { const y = cy - 3 + int(-1, 1); roomAt(x, y, 7, 7, 3); low("bed", x + 3, y + 2, 1, 2); if (chance(0.6)) low("cabinet", x + 1, y + 5, 1, 1); }
      fill(cx - 5, cy - 3, 11, 7, ",");
      scatter(int(4, 6), [[1, 1]], (x, y) => tall("pillar", x, y, 1, 1), 2);
      scatter(int(6, 9), [[2, 1], [1, 2]], (x, y, a, b) => low("bench", x, y, a, b));
      scatter(3, [[1, 1]], (x, y) => low("cabinet", x, y, 1, 1));
      scatter(int(1, 2), [[3, 2], [2, 3]], (x, y, a, b) => fill(x, y, a, b, "~"));
    },
    subway() { // two lines of track, and platforms with pillars
      const up = int(4, 5), down = h - 7 + int(0, 1);
      fill(1, 1, w - 2, h - 2, ",");
      for (const y of [up, down]) { fill(0, y, w, 2, "="); for (const x of [0, w - 1]) { fill(x, y - 1, 1, 3, "+"); gates.push([x, y]); } }
      for (let x = 5; x < w - 5; x += 6) for (const y of [up + 4, down - 3]) if (!yard(x, y, 1, 1, 1)) tall("pillar", x, y, 1, 1);
      for (const [x, y] of [[int(6, 10), cy - 1], [w - int(10, 14), cy - 1]]) { roomAt(x, y - 1, 6, 4, 2); thing("sign", x + 1, y + 2, 3, 1); low("vend", x + 1, y, 1, 1); }
      scatter(int(8, 11), [[2, 1], [3, 1]], (x, y, a, b) => low("bench", x, y, a, b));
      scatter(int(3, 5), [[3, 1], [2, 2], [4, 1]], (x, y, a, b) => tall("block", x, y, a, b), 2);
      scatter(int(3, 5), [[1, 1]], (x, y) => low("crate", x, y, 1, 1));
      scatter(2, [[2, 2]], (x, y, a, b) => fill(x, y, a, b, "~"));
      scatter(2, [[1, 1]], (x, y) => low("vend", x, y, 1, 1));
    },
    mall() { // shops all round a hall with fountains
      fill(1, 1, w - 2, h - 2, ",");
      for (const y of [2, h - 8]) for (let x = 3 + int(0, 2); x < w - 9; x += int(9, 11)) { const a = int(6, 7); if (yard(x, y, a, 6)) continue; roomAt(x, y, a, 6, 1, 2); const front = y === 2 ? y + 5 : y; fill(x + 2, front, a - 4, 1, "_"); thing("sign", x + 1, y + 5, a - 3, 1); if (chance(0.7)) low("shelf", x + 2, y + 2, 1, 2); if (chance(0.5)) low("shelf", x + a - 3, y + 2, 1, 2); }
      for (const x of [3, w - 9]) { const y = cy - 3 + int(-1, 1); roomAt(x, y, 6, 6, 2); thing("sign", x + 1, y + 5, 3, 1); low("vend", x + 1, y + 1, 1, 1); }
      for (const [x, y] of [[cx - 11, cy - 2], [cx + 8, cy - 2]]) if (free(x, y, 3, 3, 0)) { fill(x, y, 3, 3, "~"); low("planter", x + 1, y + 1, 1, 1); }
      scatter(int(6, 9), [[2, 2], [2, 1], [1, 2]], (x, y, a, b) => low("planter", x, y, a, b));
      scatter(int(4, 6), [[1, 1]], (x, y) => tall("pillar", x, y, 1, 1), 2);
      scatter(3, [[1, 1]], (x, y) => low("vend", x, y, 1, 1));
      scatter(int(3, 5), [[2, 1], [1, 2]], (x, y, a, b) => low("bench", x, y, a, b));
    },
    harbour() { // stacks of containers, with the sea along one side and a dock cut into the quay
      const south = chance(0.5), deep = int(3, 4);
      fill(0, south ? h - deep : 0, w, deep, "%");
      for (let i = 0, x = int(6, 9); i < 2; i++, x = w - int(12, 15)) { const a = int(3, 5), b = int(4, 6), y = south ? h - deep - b : deep; if (!yard(x, y, a, b, 1)) { fill(x, y, a, b, "%"); fill(x, y + (b >> 1), a, 2, "_"); } }
      for (let y = south ? 3 : deep + 3, n = 0; y < (south ? h - deep - 3 : h - 4); y += 4, n++) for (let x = 3 + (n % 2) * 3 + int(0, 2); x < w - 7; x += int(6, 8)) { const a = int(3, 4), b = chance(0.3) ? 2 : 1; if (free(x, y, a, b, 1)) tall("container", x, y, a, b); }
      scatter(int(3, 5), [[1, 3], [1, 4]], (x, y, a, b) => tall("container", x, y, a, b));
      scatter(int(8, 12), [[1, 1], [2, 1], [1, 2]], (x, y, a, b) => low("crate", x, y, a, b));
      scatter(int(2, 4), [[3, 2], [4, 2], [2, 3]], (x, y, a, b) => fill(x, y, a, b, "~"));
      scatter(2, [[1, 1]], (x, y) => low("pump", x, y, 1, 1));
      scatter(1, [[1, 1]], (x, y) => low("vend", x, y, 1, 1));
    },
    roofs() { // flat roofs with gaps between them, and planks across
      const xs = [1, int(12, 14), w - int(14, 16), w - 1], ys = [1, int(10, 11), h - int(11, 12), h - 1];
      fill(0, 0, w, h, "%");
      for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) { const mid = i === 1 && j === 1, a = mid ? 0 : int(0, 1), b = mid ? 0 : int(0, 1); fill(xs[i] + a, ys[j] + b, xs[i + 1] - xs[i] - 2 - a, ys[j + 1] - ys[j] - 2 - b, (i + j) % 2 ? "," : "."); }
      for (let j = 0; j < 3; j++) for (let i = 0; i < 2; i++) for (let n = 0; n < (j === 1 ? 2 : 1); n++) { const y = int(ys[j] + 2, ys[j + 1] - 6); fill(xs[i + 1] - 3, y, 5, 2, "_"); }
      for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) for (let n = 0; n < (i === 1 ? 2 : 1); n++) { const x = int(xs[i] + 2, xs[i + 1] - 6); fill(x, ys[j + 1] - 3, 2, 5, "_"); }
      scatter(int(4, 6), [[3, 2], [2, 2]], (x, y, a, b) => { tall("hut", x, y, a, b); thing("sign", x, y + b - 1, a, 1); });
      scatter(int(8, 12), [[1, 1], [2, 1], [1, 2]], (x, y, a, b) => low("vent", x, y, a, b));
      scatter(int(2, 3), [[1, 1]], (x, y) => low("vend", x, y, 1, 1));
      scatter(int(1, 2), [[3, 2], [2, 2]], (x, y, a, b) => fill(x, y, a, b, "~"));
    },
    funfair() { // rows of stalls, two rides, and a duck pond
      fill(1, 1, w - 2, h - 2, "."); fill(1, cy - 1, w - 2, 3, ","); fill(cx - 1, 1, 3, h - 2, ",");
      const far = int(10, 12);
      for (const [x, y] of [[cx - far - 2, cy - int(1, 2)], [cx + far, cy - int(1, 2)]]) if (free(x, y, 3, 3, 0)) low("ride", x, y, 3, 3);
      for (const y of [3, h - 6]) for (let x = 3 + int(0, 2); x < w - 6; x += int(6, 7)) { const a = int(3, 4); if (free(x, y, a, 2, 1) && !chance(0.15)) { tall("stall", x, y, a, 2); thing("sign", x, y + 1, a, 1); } }
      scatter(int(4, 6), [[3, 2], [2, 2]], (x, y, a, b) => { tall("stall", x, y, a, b); thing("sign", x, y + b - 1, a, 1); }, 2);
      scatter(int(2, 3), [[5, 3], [4, 3], [3, 3]], (x, y, a, b) => fill(x, y, a, b, "~"));
      scatter(int(5, 7), [[3, 1], [1, 3], [4, 1]], (x, y, a, b) => low("rail", x, y, a, b));
      scatter(int(6, 9), [[1, 1], [2, 1]], (x, y, a, b) => low("crate", x, y, a, b));
      scatter(int(3, 4), [[1, 1]], (x, y) => low("vend", x, y, 1, 1));
      scatter(int(3, 5), [[2, 1], [1, 2]], (x, y, a, b) => low("bench", x, y, a, b));
    },
    graveyard() { // rows of graves, hedges, crypts and a chapel
      fill(1, 1, w - 2, h - 2, "."); fill(1, cy - 1, w - 2, 2, ","); fill(cx - 1, 1, 2, h - 2, ",");
      const left = chance(0.5), top = chance(0.5), sx = left ? 3 : w - 14, sy = top ? 3 : h - 11;
      roomAt(sx, sy, 11, 8, 3); for (const x of [sx + 2, sx + 6]) for (const y of [sy + 2, sy + 4]) low("bench", x, y, 3, 1);
      for (const [x0, y0] of [[left ? w - 16 : 4, 4], [left ? w - 16 : 4, h - 10], [left ? 4 : w - 16, top ? h - 10 : 4]]) { const n = int(4, 5); for (let j = 0; j < 2; j++) for (let i = 0; i < n; i++) { const x = x0 + i * 2 + (j % 2), y = y0 + j * 3; if (!chance(0.14) && free(x, y, 1, 1, 0) && ".,_".includes(at(x, y + 1))) low("grave", x, y, 1, 1); } }
      scatter(int(4, 6), [[3, 2], [2, 2]], (x, y, a, b) => tall("crypt", x, y, a, b), 2);
      scatter(int(8, 11), [[4, 1], [1, 4], [5, 1], [1, 3]], (x, y, a, b) => tall("hedge", x, y, a, b));
      scatter(int(9, 13), [[1, 1]], (x, y) => tall("tree", x, y, 1, 1), 2);
      scatter(int(4, 6), [[1, 1]], (x, y) => low("grave", x, y, 1, 1));
      scatter(int(2, 3), [[3, 2], [4, 3]], (x, y, a, b) => fill(x, y, a, b, "~"));
      scatter(1, [[1, 1]], (x, y) => low("cabinet", x, y, 1, 1));
      scatter(int(2, 4), [[1, 1], [2, 1]], (x, y, a, b) => low("crate", x, y, a, b));
    },
  })[place]();

  const rails = g.map((row) => row.map((c) => c === "+"));
  border(place === "roofs" ? "%" : "#");
  if (place === "harbour") for (let x = 0; x < w; x++) for (const y of [0, h - 1]) if (at(x, y === 0 ? 1 : h - 2) === "%") g[y][x] = "%";
  rails.forEach((row, y) => row.forEach((was, x) => { if (was) g[y][x] = "+"; }));
  gatesAround(place === "subway" ? 4 : int(6, 8));
  // The generator, in its yard
  for (let y = cy - 4; y < cy + 4; y++) for (let x = cx - 6; x < cx + 6; x++) if ("#o%=".includes(g[y][x])) g[y][x] = ".";
  for (let i = things.length; i--;) { const [k, x, y, a, b] = things[i]; if (yard(x, y, a, b) || (k !== "sign" && [x, x + a - 1].some((i) => [y, y + b - 1].some((j) => !"#o".includes(at(i, j)))))) { if (k !== "sign" && !yard(x, y, a, b)) fill(x, y, a, b, "."); things.splice(i, 1); } }
  fill(cx - 1, cy - 1, 2, 2, "o");

  // Every gate must lead to the generator. If one doesn't, a way is cleared.
  const reach = () => { const seen = g.map((r) => r.map(() => false)), list = [[cx + 2, cy]]; seen[cy][cx + 2] = true; while (list.length) { const [x, y] = list.pop(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const i = x + a, j = y + b, c = at(i, j); if (c && !"#o%".includes(c) && !seen[j][i]) { seen[j][i] = true; list.push([i, j]); } } } return seen; };
  let seen = reach();
  for (const [gx, gy] of gates) {
    for (let x = gx, y = gy, n = 0; !seen[gy][gx] && n < 99; n++) {
      if (Math.abs(x - cx) / w > Math.abs(y - cy) / h) x += Math.sign(cx - x); else y += Math.sign(cy - y);
      for (let j = -1; j <= 0; j++) for (let i = -1; i <= 0; i++) { const c = at(x + i, y + j); if (c && "#o%".includes(c) && x + i > 0 && y + j > 0 && x + i < w - 1 && y + j < h - 1 && !yard(x + i, y + j, 1, 1, -4)) g[y + j][x + i] = c === "%" ? "_" : "."; }
      if (n % 3 === 2) seen = reach();
    }
    seen = reach();
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!seen[y][x] && !"#o%".includes(g[y][x])) g[y][x] = place === "roofs" || (place === "harbour" && g[y][x] === "%") ? "%" : "#";
  // Anything whose ground was cleared away is gone, and lamps go where there is room.
  const kept = things.filter(([k, x, y, a, b]) => { if (k === "sign") return at(x, y) === "#" && at(x + a - 1, y) === "#" && y + 1 < h && at(x, y + 1) !== "#"; for (let j = y; j < y + b; j++) for (let i = x; i < x + a; i++) if (!"#o".includes(at(i, j))) return false; return true; });
  const held = new Set(kept.filter(([k]) => k !== "sign").flatMap(([, x, y, a, b]) => Array.from({ length: a * b }, (_, i) => `${x + (i % a)},${y + Math.floor(i / a)}`)));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (at(x, y) === "o" && !held.has(`${x},${y}`) && !(x >= cx - 1 && x < cx + 1 && y >= cy - 1 && y < cy + 1)) kept.push(["crate", x, y, 1, 1, (x * 7 + y) % 8]);
  for (const [x, y] of [[cx - 5, cy - 3], [cx + 4, cy - 3], [cx - 5, cy + 2], [cx + 4, cy + 2]]) kept.push(["lamp", x, y, 1, 1, 0]);
  for (let y = 4; y < h - 3; y += 6) for (let x = 4 + ((y / 6) % 2) * 4; x < w - 3; x += 9) { const spot = [[x, y], [x + 1, y], [x, y + 1], [x - 1, y], [x, y - 1]].find(([i, j]) => at(i, j) && !"#o%=+".includes(at(i, j)) && !yard(i, j, 1, 1, 1)); if (spot && chance(0.72)) kept.push(["lamp", ...spot, 1, 1, int(0, 3)]); }
  return { place, seed, w, h, rows: g.map((r) => r.join("")), things: kept, gates, core: [cx, cy], name: [int(0, NAMES[0] - 1), int(0, NAMES[1] - 1)] };
}

// Measures a map: how open it is, how far the gates are, and whether the ways in are spread out. null: no good.
export function survey(m) {
  const code = m.rows.map((r) => [...r].map((c) => TILE[c])), dist = code.map((r) => r.map(() => Infinity)), [cx, cy] = m.core;
  let list = [[cx + 1, cy]], open = 0, water = 0;
  dist[cy][cx + 1] = 0;
  while (list.length) { const next = []; for (const [x, y] of list) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const c = code[y + b]?.[x + a]; if (c !== undefined && c !== 1 && c !== 2 && c !== 3 && dist[y + b][x + a] === Infinity) { dist[y + b][x + a] = dist[y][x] + 1; next.push([x + a, y + b]); } } list = next; }
  for (const r of code) for (const c of r) { if (c === 0 || c === 4 || c === 5) open++; if (c === 4) water++; }
  const far = m.gates.map(([x, y]) => dist[y][x]), sides = new Set(m.gates.map(([x, y]) => (x === 0 ? "w" : x === m.w - 1 ? "e" : y === 0 ? "n" : "s")));
  const share = open / (m.w * m.h);
  if (far.some((d) => d === Infinity || d < 9) || sides.size < 2 || share < 0.4 || share > 0.9 || m.gates.length < 4) return null;
  return { open: share, water: water / open, near: Math.min(...far), far: Math.max(...far), sides: sides.size };
}
// A map that passed: tries the next seeds until one does.
export function goodMap(place, seed) { for (let i = 0; i < 40; i++) { const m = makeMap(place, (seed + i * 7919) >>> 0); if (survey(m)) return m; } return makeMap(place, seed); }
export const anyPlace = (R) => PLACES[Math.floor(R() * PLACES.length)];

// --- Today's challenge and this week's -----------------------------------------------------------------------------------
// The nightly file says which they are. Without one, such as on a PC, they come from the date and the starter maps.
export const dayOf = (when) => `${when.getFullYear()}-${String(when.getMonth() + 1).padStart(2, "0")}-${String(when.getDate()).padStart(2, "0")}`;
export function weekOf(day) { const d = new Date(day + "T12:00:00Z"), n = (d.getUTCDay() + 6) % 7; d.setUTCDate(d.getUTCDate() - n); return d.toISOString().slice(0, 10); } // the Monday it began
export const seedOf = (day) => Number(day.replaceAll("-", ""));
export function calendar(pack, weekRules, when = new Date()) {
  if (pack?.daily && pack.weekly) return pack;
  const maps = pack?.maps ?? [], day = dayOf(when), week = weekOf(day), map = (seed) => maps[seed % maps.length] ?? goodMap(PLACES[seed % PLACES.length], seed);
  return { ...pack, maps, daily: { id: day, seed: seedOf(day), map: map(seedOf(day)) }, weekly: { id: week, seed: seedOf(week) + 7, map: map(seedOf(week) + 3), rules: weekRules(seedOf(week)) } };
}
