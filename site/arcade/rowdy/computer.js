// The computer players of Rowdy Blocks, for the page and the room server. They use the same inputs as
// people do. drive() is called often: it lands a piece when the time for it has come.
// Tricks on the eyes and hands, such as Fog, make them slower and clumsier, as they would a person.
import { H, POWERS, TOP, W, anyLoadout, blast, cellsOf, copies, fallen, fits, foes, has, heightOf, input, levelOf, notes, pace, spawn, spots, stonesWaiting } from "./rules.js";

// wait: milliseconds for each piece. slip: how often it puts one in a poor place. deep: also looks at the next piece.
export const LEVELS = {
  easy: { wait: 2300, slip: 0.22, use: 0.25 }, medium: { wait: 1350, slip: 0.08, use: 0.45 },
  hard: { wait: 800, slip: 0.02, use: 0.7, deep: 5 }, wild: { wait: 470, slip: 0, use: 0.9, deep: 7, tuck: true },
};
const FULL = (1 << W) - 1;
const bits = (g) => g.map((row) => row.reduce((n, v, x) => (v ? n | (1 << x) : n), 0));

// How good a pile is, from its rows as bits. Higher is better.
function judge(rows, low) {
  let holes = 0, rowTurns = 0, colTurns = 0, wells = 0, deep = 0, top = 0, above = 0, over = 0;
  for (let y = 0; y < H; y++) {
    const row = rows[y];
    if (!top && row) top = H - y;
    if (top) {
      const walled = (row << 1) | 1 | (1 << (W + 1));
      let t = walled ^ (walled >> 1);
      t &= (1 << (W + 1)) - 1;
      while (t) { rowTurns++; t &= t - 1; }
    }
    let c = row ^ above;
    while (c) { colTurns++; c &= c - 1; }
    let h = over & ~row & FULL;
    while (h) { holes++; h &= h - 1; }
    over |= row;
    above = row;
  }
  for (let x = 0; x < W; x++) {
    let run = 0;
    for (let y = H - top; y < H; y++) {
      const open = !((rows[y] >> x) & 1), left = x === 0 || (rows[y] >> (x - 1)) & 1, right = x === W - 1 || (rows[y] >> (x + 1)) & 1;
      if (open && left && right) { run++; wells += run; deep = Math.max(deep, run); } else if (!open) run = 0;
    }
  }
  const danger = top > 9 ? (top - 9) ** 2 * 1.6 : 0;
  return -7.9 * holes - 3.2 * rowTurns - 9.3 * colTurns - 3.4 * wells + (low && deep >= 3 ? 9 : 0) - danger;
}
const WORTH = [0, -3, 5, 13, 34, 48]; // for rows cleared at once, when there is no hurry
function after(rows, kind, x, y, r) {
  const out = rows.slice();
  if (kind === "bomb" || kind === "drill") {
    for (const [X, Y] of blast(kind, x, y, (a, b) => (rows[b] >> a) & 1)) out[Y] &= ~(1 << X);
    return { rows: out, n: 0, high: y };
  }
  let high = 0;
  for (const [cx, cy] of cellsOf(kind, r)) { if (y + cy >= 0) out[y + cy] |= 1 << (x + cx); high += y + cy; }
  const kept = out.filter((row) => row !== FULL), n = H - kept.length;
  return { rows: n ? [...Array(n).fill(0), ...kept] : out, n, high: high / cellsOf(kind, r).length };
}
function score(was, kind, s, hurry) {
  const a = after(was, kind, s.x, s.y, s.r);
  return { rows: a.rows, value: judge(a.rows, !hurry) + (hurry ? 9 * a.n : WORTH[Math.min(a.n, 5)]) + a.high * 2.2 - 40 };
}
// Places the piece can be dropped straight into.
function drops(g, kind, still) {
  const list = [], turns = still || ["bomb", "drill", "O4", "X5", "D1"].includes(kind) ? 1 : 4, from = spawn(kind);
  for (let r = 0; r < turns; r++) for (let x = -3; x < W; x++) if (fits(g, kind, x, from.y, r)) list.push({ x, y: fallen(g, kind, x, from.y, r), r });
  return list;
}
const fitsBits = (rows, kind, x, y, r) => cellsOf(kind, r).every(([cx, cy]) => { const X = x + cx, Y = y + cy; return X >= 0 && X < W && Y < H && (Y < 0 || !((rows[Y] >> X) & 1)); });
function bestNext(rows, kind, hurry) {
  let best = -Infinity;
  const turns = ["O4", "X5", "D1"].includes(kind) ? 1 : 4, from = spawn(kind).y;
  for (let r = 0; r < turns; r++) for (let x = -3; x < W; x++) {
    if (!fitsBits(rows, kind, x, from, r)) continue;
    let y = from;
    while (fitsBits(rows, kind, x, y + 1, r)) y++;
    best = Math.max(best, score(rows, kind, { x, y, r }, hurry).value);
  }
  return best;
}
// Where to put the piece in play. slip: how likely it is to go somewhere worse.
export function choose(P, level = "medium", slip = LEVELS[level].slip, chance = Math.random) {
  const { deep = 0, tuck } = LEVELS[level], rows = bits(P.g), hurry = heightOf(P.g) + stonesWaiting(P) > 9;
  const list = (tuck || !drops(P.g, P.cur, P.still).length ? spots(P) : drops(P.g, P.cur, P.still)).map((s) => ({ ...s, ...score(rows, P.cur, s, hurry) })).sort((a, b) => b.value - a.value);
  if (!list.length) return null;
  if (chance() < slip) return list[Math.min(list.length - 1, 1 + Math.floor(chance() * 6))];
  if (!deep) return list[0];
  return list.slice(0, deep).map((s) => ({ ...s, value: s.value + bestNext(s.rows, P.q[0], hurry) })).sort((a, b) => b.value - a.value)[0];
}

// --- Powers ------------------------------------------------------------------------------------------------
const holesIn = (g) => { let n = 0; for (let x = 0; x < W; x++) { let roof = false; for (let y = 0; y < H; y++) { if (g[y][x]) roof = true; else if (roof) n++; } } return n; };
function wants(M, p, k, now) {
  const P = M.players[p], list = foes(M, p), mine = heightOf(P.g), them = Math.max(0, ...list.map((i) => heightOf(M.players[i].g))), stones = stonesWaiting(P), coming = P.wait.some((op) => op.from !== null && op.k !== "stone");
  switch (k) {
    case "swap": return mine >= 8 && mine - Math.min(...list.map((i) => heightOf(M.players[i].g))) >= 4;
    case "sponge": return stones >= 3;
    case "shield": return stones >= 4 || coming;
    case "bounce": return stones >= 3 || coming;
    case "coffee": return P.still || P.stuck > 0 || ["fog", "rush", "dizzy", "dark", "flip", "wind"].some((f) => has(P, f, now + 3000));
    case "tiny": return holesIn(P.g) >= 2 || mine >= 7;
    case "bomb": return holesIn(P.g) >= 3 || mine >= 9;
    case "drill": return holesIn(P.g) >= 2 && mine >= 5;
    case "settle": return holesIn(P.g) >= 5 || mine >= 10;
    case "sweep": return mine >= 7;
    case "cata": return mine >= 5;
    case "loud": return P.streak > 0 || mine >= 5;
    case "wish": return mine >= 5;
    case "copy": return copies(M, p).length > 0;
    case "odd": case "stuck": case "quake": case "hail": case "bugs": return them >= 4;
    default: return true;
  }
}
function powers(M, p, now, level) {
  const P = M.players[p];
  P.pow.forEach((s, i) => {
    if (P.cur === "bomb" || P.cur === "drill" || POWERS[s.k].passive || s.ready > now || has(P, "jam", now) || Math.random() > LEVELS[level].use) return;
    if (wants(M, p, s.k, now)) input(M, p, { a: "use", i, as: s.k === "copy" ? copies(M, p)[0] : undefined, ...notes(P, now) }, now);
  });
}
// How long this piece takes, and how likely it is to be misplaced.
function mood(M, P, p, now, level) {
  let { wait, slip } = LEVELS[level];
  const clumsy = (k, slow, more) => { if (has(P, k, now)) { wait *= slow; slip += more; } };
  clumsy("fog", 1.1, 0.14);
  clumsy("dark", 1.15, 0.1);
  clumsy("dizzy", 1.35, 0.12);
  clumsy("flip", 1.35, 0.1);
  clumsy("wind", 1.1, 0.1);
  clumsy("rush", 0.75, 0.16);
  // It falls by itself too, so nobody can take longer than that.
  return { wait: Math.min(wait * (0.8 + Math.random() * 0.4), pace(levelOf(M, p, now)) * (H - TOP) + 500), slip: Math.min(0.6, slip) };
}
// Plays for player p if it is time to. level: for someone who is away, as their own isn't set.
export function drive(M, p, now, level = M.players[p].bot?.level ?? "medium") {
  const P = M.players[p];
  if (M.phase !== "play" || !P.alive) return null;
  const B = (P.robot ??= { n: -1 });
  const plan = () => { const { wait, slip } = mood(M, P, p, now, level); Object.assign(B, { n: P.pieces, cur: P.cur, from: now, at: now + wait, to: choose(P, level, slip) }); };
  if (B.n !== P.pieces || B.cur !== P.cur) {
    powers(M, p, now, level);
    if (P.alive) plan();
    return null;
  }
  if (now < B.at || !B.to) { if (!B.to) plan(); return null; }
  const { x, y, r } = B.to;
  const did = input(M, p, { a: "put", x, y, r, ...notes(P, now) }, now);
  if (!did) plan(); // something changed its pile
  return did;
}

// --- Who they are ---------------------------------------------------------------------------------------------
// Sets of powers that go well together, for computers in ordinary games.
export const KITS = {
  storm: ["hail", "quake", "fog"], tricks: ["dizzy", "stuck", "potato", "fog"], wall: ["shield", "bounce", "sponge"], tidy: ["settle", "bomb", "wish"], thrower: ["cata", "loud", "coffee"], thief: ["swap", "jam", "box"], calm: ["sponge", "sweep", "drill"], chaos: ["odd", "copy", "box", "rush"], careful: ["chute", "shield", "coffee"],
};
export const anyKit = () => { const list = Object.values(KITS); return Math.random() < 0.7 ? list[Math.floor(Math.random() * list.length)] : anyLoadout(); };
// The ladder, from the first to the last. twist is a rule of their own, in tick() of rules.js.
export const BOSSES = [
  { id: "puddle", level: "easy", powers: ["fog", "wish", "sponge"], face: 1 },
  { id: "pebble", level: "easy", powers: ["hail", "sponge", "quake"], twist: "stones", face: 2 },
  { id: "gale", level: "medium", powers: ["dizzy", "rush", "stuck"], twist: "windy", face: 3 },
  { id: "moth", level: "medium", powers: ["fog", "jam", "bugs"], twist: "night", face: 4 },
  { id: "mimi", level: "medium", powers: null, twist: "mimic", face: 5 },
  { id: "twins", level: "medium", powers: ["potato", "hail", "shield"], twist: "twins", face: 6 },
  { id: "gulp", level: "hard", powers: ["odd", "cata", "coffee"], twist: "giant", face: 7 },
  { id: "king", level: "wild", powers: ["quake", "swap"], twist: "fast", face: 8 },
];
