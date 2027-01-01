// The rules of Rowdy Blocks, used by the page, the computer players and the room server.
//
// M is a match and P one player in it. Everything a player does is an input, such as
// { a: "put", x, y, r }, and apply() works out what it does to that player alone. Nothing in apply() is
// left to chance, so online the page can show the result at once while the server works out the same.
// What others send waits in P.wait and has a number. An input says which of those the page had seen, and
// which were due, so both sides agree even when a message is still on its way.
export const W = 9, H = 20, TOP = 4; // 16 rows on screen, and 4 above them
export const MIN = 2, MAX = 6, NEXT = 5;

// --- The pieces ------------------------------------------------------------------------------------------
const SHAPES = {
  I4: "..../####/..../....", O4: "##/##", T4: ".#./###/...", S4: ".##/##./...", Z4: "##./.##/...", J4: "#../###/...", L4: "..#/###/...",
  D1: "#", I2: "../##", I3: ".../###/...", V3: "#./##",
  P5: ".##/###/...", U5: "#.#/###/...", V5: "#../#../###", T5: ".#./.#./###", I5: "...../...../#####/...../.....", Y5: "..../.#../####/....",
  X5: ".#./###/.#.", W5: "#../##./.##", Z5: "##./.#./.##", F5: ".##/##./.#.",
  bomb: "#", drill: "#",
};
export const FOURS = ["I4", "O4", "T4", "S4", "Z4", "J4", "L4"], SMALL = ["I2", "I3", "V3"], BIG = ["P5", "U5", "V5", "T5", "Y5"], ODD = ["X5", "W5", "Z5", "F5"];
export const STONE = 11, STAR = 12; // colours of squares that aren't from a piece
const COLOURS = { ...Object.fromEntries(FOURS.map((k, i) => [k, i + 1])), ...Object.fromEntries([...SMALL, "D1"].map((k) => [k, 8])), ...Object.fromEntries([...BIG, "I5"].map((k) => [k, 9])), ...Object.fromEntries(ODD.map((k) => [k, 10])), bomb: 13, drill: 14 };
export const colourOf = (kind) => COLOURS[kind];
// Every piece in its four directions, as [x, y] squares.
const TURNS = Object.fromEntries(Object.entries(SHAPES).map(([kind, text]) => {
  let box = text.split("/").map((row) => [...row].map((c) => c === "#"));
  const n = box.length, all = [];
  for (let r = 0; r < 4; r++) {
    all.push(box.flatMap((row, y) => row.flatMap((on, x) => (on ? [[x, y]] : []))));
    box = box.map((row, y) => row.map((_, x) => box[n - 1 - x][y]));
  }
  return [kind, { n, all, low: Math.max(...all[0].map(([, y]) => y)), same: ["O4", "X5", "D1", "bomb", "drill"].includes(kind) }];
}));
export const cellsOf = (kind, r) => TURNS[kind].all[r];
export const spawn = (kind) => ({ x: Math.floor((W - TURNS[kind].n) / 2), y: TOP - 1 - TURNS[kind].low, r: 0 });

export function fits(g, kind, x, y, r) {
  for (const [cx, cy] of TURNS[kind].all[r]) {
    const X = x + cx, Y = y + cy;
    if (X < 0 || X >= W || Y >= H || (Y >= 0 && g[Y][X])) return false;
  }
  return true;
}
// A piece that has no room to turn tries the places around it.
const KICKS = [[0, 0], [-1, 0], [1, 0], [0, 1], [-1, 1], [1, 1], [0, -1], [-1, -1], [1, -1], [-2, 0], [2, 0], [0, -2]];
export function turned(g, kind, x, y, r, way) {
  if (TURNS[kind].same) return null;
  const to = (r + way + 4) % 4;
  for (const [kx, ky] of KICKS) if (fits(g, kind, x + kx * way, y + ky, to)) return { x: x + kx * way, y: y + ky, r: to };
  return null;
}
export const fallen = (g, kind, x, y, r) => { while (fits(g, kind, x, y + 1, r)) y++; return y; };

// The squares that a bomb or a drill takes away. A drill goes down to the lowest gap in its column.
export function blast(kind, x, y, filled) {
  const list = [];
  if (kind === "drill") {
    let gap = H - 1;
    while (gap > y && filled(x, gap)) gap--;
    for (let Y = y + 1; Y < (gap > y ? gap : H); Y++) if (filled(x, Y)) list.push([x, Y]);
  } else for (let Y = Math.max(0, y - 1); Y <= Math.min(H - 1, y + 3); Y++) for (let X = Math.max(0, x - 2); X <= Math.min(W - 1, x + 2); X++) if (filled(X, Y) && Math.abs(X - x) + Y - y < 5) list.push([X, Y]);
  return list;
}

// Every place where the piece can come to rest, by any moves at all.
export function spots(P) {
  const { g, cur } = P, from = spawn(cur), seen = new Uint8Array((W + 8) * (H + 8) * 4), list = [], todo = [from];
  const fresh = (s) => { const i = ((s.x + 4) * (H + 8) + s.y + 4) * 4 + s.r; return s.y > -4 && !seen[i] && (seen[i] = 1); };
  if (!fits(g, cur, from.x, from.y, from.r)) return [];
  fresh(from);
  while (todo.length) {
    const s = todo.pop();
    for (const dx of [-1, 1]) if (fits(g, cur, s.x + dx, s.y, s.r)) { const t = { x: s.x + dx, y: s.y, r: s.r }; if (fresh(t)) todo.push(t); }
    if (fits(g, cur, s.x, s.y + 1, s.r)) { const t = { x: s.x, y: s.y + 1, r: s.r }; if (fresh(t)) todo.push(t); } else list.push(s);
    if (!P.still) for (const way of [1, -1]) { const t = turned(g, cur, s.x, s.y, s.r, way); if (t && fresh(t)) todo.push(t); }
  }
  return list;
}
function reachable(P, { x, y, r }) {
  const { g, cur } = P, from = spawn(cur);
  // Nearly always it came straight down, which is quick to check.
  let open = !P.still || r === 0;
  for (let Y = from.y; open && Y <= y; Y++) open = fits(g, cur, x, Y, r);
  return open || spots(P).some((s) => s.x === x && s.y === y && s.r === r);
}

// --- Chance ------------------------------------------------------------------------------------------------
// The same numbers always give the same run of chances.
export function random(...seeds) {
  let a = 0x9e3779b9;
  for (const s of seeds) { a = Math.imul(a ^ s, 0x85ebca6b); a = Math.imul(a ^ (a >>> 13), 0xc2b2ae35); a ^= a >>> 16; }
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const pick = (list, chance) => list[Math.floor(chance() * list.length)];
function shuffle(list, chance) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(chance() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
// Everyone gets the same pieces in the same order. Each bag has all seven fours, a small one and a big one.
function bag(seed, n, set) {
  const chance = random(seed, n, 1);
  if (set === "four") return shuffle(FOURS, chance);
  if (set === "giant") return shuffle([...BIG, "P5", "I5", pick(ODD, chance)], chance);
  return shuffle([...FOURS, pick(SMALL, chance), pick(BIG, chance)], chance);
}

// --- The powers ----------------------------------------------------------------------------------------------
// cost: out of BUDGET. cool: seconds. alone: also useful with nobody else there.
export const BUDGET = 6, FEWEST = 2, MOST = 4, ROW_SAVES = 2000;
export const POWERS = {
  fog: { group: "attack", cost: 1, cool: 24 }, rush: { group: "attack", cost: 1, cool: 24 }, hail: { group: "attack", cost: 2, cool: 30 }, odd: { group: "attack", cost: 2, cool: 38 }, quake: { group: "attack", cost: 3, cool: 50 }, bugs: { group: "attack", cost: 3, cool: 50 },
  dizzy: { group: "trick", cost: 1, cool: 24 }, box: { group: "trick", cost: 1, cool: 36 }, stuck: { group: "trick", cost: 2, cool: 42 }, potato: { group: "trick", cost: 1, cool: 26 }, copy: { group: "trick", cost: 2, cool: 34 }, swap: { group: "trick", cost: 3, cool: 90 },
  sponge: { group: "defend", cost: 1, cool: 16 }, coffee: { group: "defend", cost: 1, cool: 20 }, shield: { group: "defend", cost: 2, cool: 34 }, jam: { group: "defend", cost: 2, cool: 32 }, bounce: { group: "defend", cost: 3, cool: 32 }, chute: { group: "defend", cost: 3, cool: 80, passive: true, alone: true },
  wish: { group: "help", cost: 1, cool: 20, alone: true }, tiny: { group: "help", cost: 1, cool: 32, alone: true }, bomb: { group: "help", cost: 2, cool: 26, alone: true }, drill: { group: "help", cost: 1, cool: 18, alone: true }, settle: { group: "help", cost: 3, cool: 62, alone: true }, loud: { group: "help", cost: 2, cool: 28 }, sweep: { group: "help", cost: 3, cool: 36, alone: true }, cata: { group: "help", cost: 3, cool: 42 },
};
export const GROUPS = ["attack", "trick", "defend", "help"];
const SENT = ["fog", "rush", "hail", "odd", "quake", "bugs", "dizzy", "stuck", "swap", "jam"]; // powers that go to someone else and wait there first
const TRICKS = ["fog", "rush", "dizzy", "stuck", "odd", "jam"]; // what coffee protects against
export const LASTS = { fog: 7000, rush: 6000, dizzy: 7000, jam: 14000, dark: 10000, flip: 9000, wind: 10000, gold: 15000 };
export const BAD = ["fog", "rush", "dizzy", "jam", "dark", "flip", "wind"];
const GUARD = 5000, BOUNCE = 8000, CALM = 6000, SOAK = 10000, LOUD = 10000;
export const WARNING = 1300; // before something sent arrives
export const SPONGE = 4;

// Keeps only what is allowed: no more than MOST, each once, and within BUDGET.
export function loadout(list, alone = false) {
  const kept = [];
  let left = BUDGET;
  for (const k of Array.isArray(list) ? list : []) {
    if (typeof k !== "string" || !Object.hasOwn(POWERS, k) || kept.includes(k) || kept.length === MOST || POWERS[k].cost > left || (alone && !POWERS[k].alone)) continue;
    kept.push(k);
    left -= POWERS[k].cost;
  }
  return kept;
}
export const weigh = (list) => list.reduce((n, k) => n + POWERS[k].cost, 0);
export function anyLoadout(chance = Math.random, alone = false) {
  let kept = [];
  while (kept.length < FEWEST) kept = loadout(shuffle(Object.keys(POWERS), chance), alone);
  return kept;
}

// --- The choices for a match ----------------------------------------------------------------------------------
// goal: last (the last one standing), points (most when time is up), rope (a tug of war), and for one
// player endless, race and timed. wins: how many rounds win the match.
export const OPTIONS = {
  goal: ["last", "points", "rope"], powers: [true, false], events: [true, false], pieces: ["mixed", "four", "giant"], wins: [2, 1, 3], minutes: [3, 2, 5], teams: [false, true], help: [false, true], level: ["medium", "easy", "hard", "wild"],
};
export const STYLES = {
  battle: { goal: "last", powers: true, events: true, pieces: "mixed", wins: 2, help: false },
  casual: { goal: "points", powers: true, events: true, pieces: "mixed", wins: 1, minutes: 3, help: true },
  pro: { goal: "last", powers: false, events: false, pieces: "mixed", wins: 3, help: false },
  rope: { goal: "rope", powers: true, events: true, pieces: "mixed", wins: 2, help: false },
};
export function clean(o, base = {}) {
  const from = o && typeof o === "object" ? o : {};
  return Object.fromEntries(Object.entries(OPTIONS).map(([k, list]) => [k, list.includes(from[k]) ? from[k] : list.includes(base[k]) ? base[k] : list[0]]));
}
export const styled = (style, o = {}) => clean({ ...o, ...STYLES[style] });
export const styleOf = (o) => Object.keys(STYLES).find((s) => Object.entries(STYLES[s]).every(([k, v]) => o[k] === v)) ?? null;
export const ROPE = 16; // rows ahead to win a tug of war. It gets less as a round goes on
export const ropeTo = (M, now) => Math.max(3, ROPE - Math.floor(Math.max(0, now - M.starts - 90000) / 9000));
export const RACE = 40; // rows to clear in the race

// --- Starting -------------------------------------------------------------------------------------------------
const emptyRow = () => Array(W).fill(0);
const blank = () => Array.from({ length: H }, emptyRow);

// players: [{ powers, bot }], where bot is a computer's level or nothing. twist: a boss's own rule.
export function newMatch(options, players, now, { seed = Math.floor(Math.random() * 2 ** 31), twist = null, online = false } = {}) {
  const n = players.length, o = { ...clean(options), ...(options.goal in { endless: 1, race: 1, timed: 1 } && { goal: options.goal }) };
  if (n % 2 || n < 2) o.teams = false;
  if (o.goal === "rope" && n !== 2) n % 2 ? (o.goal = "last") : (o.teams = true);
  const M = { options: o, seed, twist, online, round: 0, phase: "count", side: players.map((_, i) => (twist === "twins" ? Math.min(i, 1) : o.teams ? i % 2 : i)), people: players.map((p) => ({ powers: p.powers ?? [], bot: p.bot ?? null })), news: [], newsId: 0 };
  M.wins = Array(Math.max(...M.side) + 1).fill(0);
  newRound(M, now);
  return M;
}
export const alone = (M) => M.side.length === 1;
export function newRound(M, now) {
  M.round++;
  Object.assign(M, { phase: "count", starts: now + (M.round === 1 ? 3600 : 3000), ends: null, over: null, rope: 0, potatoes: [], event: null, deck: [], pressed: 0, news: [], twistAt: 0 });
  const o = M.options, seed = M.seed + M.round * 7919;
  if (o.goal === "points") M.ends = M.starts + o.minutes * 60000;
  if (o.goal === "timed") M.ends = M.starts + 120000;
  M.eventAt = M.starts + 28000;
  M.pressAt = M.starts + 150000; // then stones come up for everyone, so that a round can't last for ever
  M.twistAt = M.starts + 12000;
  M.players = M.people.map(({ powers, bot }) => {
    const P = { g: blank(), q: [], bag: 0, cur: null, pocket: null, swapped: false, still: false, stuck: 0, wait: [], streak: 0, rows: 0, points: 0, sent: 0, pieces: 0, uses: 0, falls: 0, alive: true, outAt: null, fx: {}, guard: 0, bounce: 0, calm: 0, loud: 0, soak: 0, soakTo: 0, last: [], aim: null, hurt: null, ids: 0, log: [], bot: bot && { level: bot },
      pow: (o.powers ? powers : []).map((k) => ({ k, used: M.starts - POWERS[k].cool * 500, ready: M.starts + POWERS[k].cool * 500 })) };
    draw(P, { seed, options: o });
    return P;
  });
}
function draw(P, c) { // the next piece
  while (P.q.length < NEXT + 2) P.q.push(...bag(c.seed, P.bag++, c.options.pieces));
  P.cur = P.q.shift();
  P.swapped = false;
  P.still = P.stuck > 0;
  if (P.stuck) P.stuck--;
  P.pieces++;
}

// --- Squares ---------------------------------------------------------------------------------------------------
// Each square is a colour and the last digit of its piece's number, so that a piece can be drawn whole.
const square = (colour, n) => colour * 8 + (n % 8);
export const colourAt = (v) => v >> 3;
export const pack = (g) => g.map((row) => row.map((v) => String.fromCharCode(v ? 160 + v : 46)).join("")).join("");
export const unpack = (s) => Array.from({ length: H }, (_, y) => Array.from({ length: W }, (_, x) => { const c = s.charCodeAt(y * W + x); return c > 160 ? c - 160 : 0; }));
export const heightOf = (g) => { const y = g.findIndex((row) => row.some(Boolean)); return y < 0 ? 0 : H - y; };
const columnTop = (g, x) => { let y = 0; while (y < H && !g[y][x]) y++; return y; };

// Takes out the full rows and says which they were.
function clear(g) {
  const full = [];
  for (let y = 0; y < H; y++) if (g[y].every(Boolean)) full.push(y);
  for (const y of full) { g.splice(y, 1); g.unshift(emptyRow()); }
  return full;
}
function lower(g, n) { // takes away the n lowest rows
  g.splice(H - n, n);
  while (g.length < H) g.unshift(emptyRow());
}
function raise(g, n, seed) { // stone rows from below, each with a gap
  const chance = random(seed, 3);
  let gap = Math.floor(chance() * W);
  for (let i = 0; i < n; i++) {
    if (i && chance() < 0.3) gap = Math.floor(chance() * W);
    g.shift();
    g.push(Array.from({ length: W }, (_, x) => (x === gap ? 0 : square(STONE, x))));
  }
}
function settle(g) { // the lowest gaps close, by one square, in no more than four columns
  const gaps = [];
  for (let x = 0; x < W; x++) {
    let y = H - 1;
    while (y >= 0 && g[y][x]) y--;
    if (y > columnTop(g, x)) gaps.push([y, x]);
  }
  for (const [low, x] of gaps.sort((a, b) => b[0] - a[0] || a[1] - b[1]).slice(0, 4)) for (let y = low; y >= 0; y--) g[y][x] = y ? g[y - 1][x] : 0;
}
function sky(g, n, colour, seed) { // single squares falling on the pile. They never finish someone off
  const chance = random(seed, 5), cells = [];
  for (const x of shuffle([...Array(W).keys()], chance).slice(0, n)) {
    const y = columnTop(g, x) - 1;
    if (y >= TOP + 2) { g[y][x] = square(colour, x); cells.push([x, y]); }
  }
  return cells;
}

// What arrives from others, or from an event, once the piece in play has landed.
const LAND = {
  quake(P, op) {
    const chance = random(op.s, 7), top = P.g.findIndex((row) => row.some(Boolean));
    if (top >= 0) for (let y = top; y < Math.min(H, top + 6); y++) { const k = Math.floor(chance() * 3) - 1; P.g[y] = P.g[y].map((_, x) => P.g[y][(x + k + W) % W]); }
    raise(P.g, 2, op.s);
  },
  hail(P, op) { // two stones on every second column
    for (let x = op.s % 2; x < W; x += 2) for (let i = 0; i < 2; i++) { const y = columnTop(P.g, x) - 1; if (y >= TOP + 2) P.g[y][x] = square(STONE, x); }
  },
  meteor: (P, op) => sky(P.g, 5, STAR, op.s),
  bugs(P, op) {
    const inside = [];
    for (let y = 1; y < H; y++) for (let x = 0; x < W; x++) if (P.g[y][x] && P.g[y - 1][x]) inside.push([x, y]);
    for (const [x, y] of shuffle(inside, random(op.s, 9)).slice(0, 7)) P.g[y][x] = 0;
  },
  swap(P, op, did) { (did.gave ??= []).push({ to: op.from, g: pack(P.g) }); P.g = unpack(op.g); },
  grid(P, op) { P.g = unpack(op.g); },
  cata: (P, op) => raise(P.g, op.n, op.s),
  odd: (P, op) => change(P, 3, ODD, op.s),
  giant: (P, op) => change(P, 4, [...BIG, ...ODD], op.s),
  tinies: (P, op) => change(P, 6, [...SMALL, "D1"], op.s),
  long: (P, op) => change(P, 3, ["I4"], op.s),
  stuck(P) { P.stuck = 3; },
  clean: (P) => lower(P.g, 2),
};
function change(P, n, kinds, seed) { const chance = random(seed, 11); for (let i = 0; i < n && i < P.q.length; i++) P.q[i] = pick(kinds, chance); }
const ON_TIME = (k) => k in LASTS || k === "charge";

// Things that are there for a while begin when they are due, without waiting for a piece to land.
export function pass(P, now) {
  for (const op of P.wait) if (ON_TIME(op.k) && op.due <= now) {
    if (op.k === "charge") for (const s of P.pow) s.ready = Math.min(s.ready, now);
    else P.fx[op.k] = Math.max(P.fx[op.k] ?? 0, op.due + LASTS[op.k]);
    op.done = true;
  }
  if (P.wait.some((op) => op.done)) P.wait = P.wait.filter((op) => !op.done);
}
export const has = (P, k, now) => (P.fx[k] ?? 0) > now;
// What an input has to say about the things that are waiting.
export const notes = (P, now) => ({ seen: P.ids, ripe: P.wait.reduce((n, op) => (op.due <= now ? Math.max(n, op.id) : n), 0), chute: P.pow.some((s) => s.k === "chute" && s.ready <= now) });
export const stonesWaiting = (P, seen = Infinity) => P.wait.reduce((n, op) => (op.k === "stone" && op.id <= seen ? n + op.n : n), 0);

// --- What an input does to the player who made it ----------------------------------------------------------------
const ROWS = [0, 0, 1, 2, 4, 6], POINTS = [0, 100, 250, 450, 800, 1300];
export function apply(P, m, c) { // c: now, slack, seed, options, level, help
  if (m.a === "put") return put(P, m, c);
  if (m.a === "use") return use(P, m, c);
  if (m.a === "pocket") {
    if (P.swapped || P.cur === "bomb" || P.cur === "drill") return null;
    const kept = P.pocket, { still, stuck } = P;
    P.pocket = P.cur;
    if (kept) P.cur = kept; else { draw(P, c); P.pieces--; }
    Object.assign(P, { swapped: true, still, stuck });
    const did = { a: "pocket", rows: [] };
    if (!open(P)) topped(P, m, c, did);
    return did;
  }
  return null;
}
const open = (P) => { const s = spawn(P.cur); return fits(P.g, P.cur, s.x, s.y, s.r); };

function put(P, m, c) {
  const { x, y, r } = m, kind = P.cur, { g } = P;
  if (![x, y, r].every(Number.isInteger) || r < 0 || r > 3 || y < -4 || !fits(g, kind, x, y, r) || fits(g, kind, x, y + 1, r) || !reachable(P, m)) return null;
  const cells = cellsOf(kind, r).map(([cx, cy]) => [x + cx, y + cy]), did = { a: "put", kind, cells, rows: [] };
  if (kind === "bomb" || kind === "drill") {
    did.blast = blast(kind, x, y, (X, Y) => g[Y][X]);
    for (const [X, Y] of did.blast) g[Y][X] = 0;
  } else {
    // A squeeze: turned into a place so tight that it can't move out again.
    did.squeeze = !fits(g, kind, x - 1, y, r) && !fits(g, kind, x + 1, y, r) && !fits(g, kind, x, y - 1, r);
    for (const [X, Y] of cells) if (Y >= 0) g[Y][X] = square(COLOURS[kind], P.pieces);
    did.before = pack(g);
  }
  const high = !did.blast && cells.every(([, Y]) => Y < TOP);
  cleared(P, m, c, did);
  arrive(P, m, did);
  draw(P, c);
  if ((high && !did.rows.length) || !open(P)) topped(P, m, c, did);
  return did;
}
// Counts the full rows, and what they send.
function cleared(P, m, c, did) {
  did.rows = clear(P.g);
  const n = Math.min(did.rows.length, 5);
  if (!n) { if (did.a === "put") P.streak = 0; return; }
  P.streak++;
  P.rows += did.rows.length;
  did.streak = P.streak;
  did.empty = P.g.every((row) => !row.some(Boolean));
  const points = POINTS[n] + (did.squeeze ? 200 * n : 0) + (P.streak - 1) * 50 + (did.empty ? 1000 : 0);
  did.points = points * (c.options.goal === "endless" ? c.level : 1);
  P.points += did.points;
  recharge(P, did.rows.length, c);
  let send = ROWS[n] + (did.squeeze ? n : 0) + Math.min(4, Math.floor(P.streak / 2)) + (did.empty ? 5 : 0);
  did.made = send;
  for (const op of P.wait) if (send && op.k === "stone" && op.id <= (m.seen ?? Infinity)) { const k = Math.min(send, op.n); op.n -= k; send -= k; }
  P.wait = P.wait.filter((op) => op.k !== "stone" || op.n > 0);
  did.send = send;
}
// Powers come back with time, and sooner with every row, but never in less than half the time.
function recharge(P, rows, c) {
  const gain = rows * ROW_SAVES * (has(P, "gold", c.now) ? 2.5 : 1) * (c.help ? 1.5 : 1);
  for (const s of P.pow) s.ready = Math.max(Math.min(s.ready, s.used + POWERS[s.k].cool * 500), s.ready - gain);
}
function arrive(P, m, did) {
  const ripe = Math.min(m.ripe ?? 0, m.seen ?? Infinity);
  let room = did.rows.length ? 0 : 4; // clearing a row holds the stones back
  did.came = [];
  for (const op of P.wait) {
    if (op.id > ripe || ON_TIME(op.k)) continue;
    if (op.k === "stone") {
      const n = Math.min(room, op.n);
      if (!n) continue;
      raise(P.g, n, op.s + op.n);
      room -= n;
      op.n -= n;
      did.came.push({ k: "stone", n });
    } else {
      LAND[op.k](P, op, did);
      op.n = 0;
      op.done = true;
      did.came.push({ k: op.k });
    }
  }
  P.wait = P.wait.filter((op) => !op.done && (op.k !== "stone" || op.n > 0));
}
// The pile has reached the top.
function topped(P, m, c, did) {
  const s = P.pow.find((x) => x.k === "chute");
  if (s && m.chute && s.ready <= c.now + c.slack) {
    Object.assign(s, { used: c.now, ready: c.now + POWERS.chute.cool * 1000 });
    lower(P.g, 10);
    did.chute = true;
    if (open(P)) return;
  }
  if (["points", "rope"].includes(c.options.goal) || (c.options.goal === "timed")) {
    P.g = blank();
    P.wait = P.wait.filter((op) => op.k !== "stone");
    P.falls++;
    did.lost = Math.min(P.points, 500);
    P.points -= did.lost;
    did.fell = true;
    return;
  }
  P.alive = false;
  P.outAt = c.now;
  did.out = true;
}

function use(P, m, c) {
  const s = P.pow[m.i];
  if (!Number.isInteger(m.i) || !s || POWERS[s.k].passive || s.ready > c.now + c.slack || has(P, "jam", c.now + c.slack)) return null;
  let k = s.k;
  const chance = random(c.seed, P.uses, P.pieces, 13);
  if (k === "copy") { k = m.as; if (typeof k !== "string" || !Object.hasOwn(POWERS, k) || k === "copy" || POWERS[k].passive) return null; }
  if (k === "box") k = pick(Object.keys(POWERS).filter((x) => x !== "box" && x !== "copy" && !POWERS[x].passive), chance);
  Object.assign(s, { used: c.now, ready: c.now + POWERS[s.k].cool * 1000 });
  P.uses++;
  P.last = [k, ...P.last].slice(0, 3);
  const did = { a: "use", k, by: s.k, rows: [] }, seen = m.seen ?? Infinity, drop = (test) => { const gone = P.wait.filter((op) => op.id <= seen && test(op)); P.wait = P.wait.filter((op) => !gone.includes(op)); return gone; };
  if (SENT.includes(k) || k === "potato") did.hit = k;
  if (k === "swap") did.grid = pack(P.g);
  if (k === "cata") { const n = Math.min(2, heightOf(P.g)); if (n) lower(P.g, n); did.hit = "cata"; did.n = 2; }
  if (k === "wish") P.q[0] = "I4";
  if (k === "tiny") change(P, 3, SMALL, Math.floor(chance() * 2 ** 30));
  if (k === "bomb" || k === "drill") P.cur = k;
  if (k === "sweep") lower(P.g, Math.min(3, heightOf(P.g)));
  if (k === "settle") { settle(P.g); did.before = pack(P.g); cleared(P, m, c, did); }
  if (k === "coffee") { for (const f of BAD) delete P.fx[f]; P.stuck = 0; P.still = false; P.calm = c.now + CALM; drop((op) => TRICKS.includes(op.k)); }
  if (k === "loud") P.loud = c.now + LOUD;
  if (k === "sponge") {
    let left = SPONGE;
    for (const op of P.wait) if (op.k === "stone" && op.id <= seen) { const n = Math.min(left, op.n); op.n -= n; left -= n; }
    drop((op) => op.k === "stone" && op.n <= 0);
    Object.assign(P, { soak: left, soakTo: c.now + SOAK });
  }
  if (k === "shield") { P.guard = c.now + GUARD; drop(blockable); }
  if (k === "bounce") {
    did.back = drop(blockable).filter((op) => op.from !== null);
    if (!did.back.length) P.bounce = c.now + BOUNCE;
  }
  return did;
}
const blockable = (op) => op.from !== null && op.k !== "grid";

// --- What it does to everyone else ------------------------------------------------------------------------------------
export const foes = (M, p) => M.players.map((_, i) => i).filter((i) => M.side[i] !== M.side[p] && M.players[i].alive);
export function behind(M, p) { // in a casual game, someone well behind gets some help
  if (!M.options.help || alone(M)) return false;
  const all = M.players.map((P) => P.points);
  return all[p] === Math.min(...all) && Math.max(...all) - all[p] >= 600;
}
export function levelOf(M, p, now) {
  const o = M.options;
  if (o.goal === "endless") return 1 + Math.floor(M.players[p].rows / 10);
  return 1 + Math.floor(Math.max(0, now - M.starts) / 25000) + (M.twist === "fast" ? 6 : 0);
}
// How long a piece takes to fall one row, in milliseconds.
export const pace = (level) => Math.max(45, 850 * 0.86 ** (level - 1));
export const context = (M, p, now, slack = 0) => ({ now, slack, seed: M.seed + M.round * 7919, options: M.options, level: levelOf(M, p, now), help: behind(M, p) });

function news(M, item) { M.news.push({ id: ++M.newsId, ...item }); if (M.news.length > 14) M.news.shift(); }
function give(P, op) { op.id = ++P.ids; if (op.k !== "drop") P.wait.push(op); return op; }
function tell(M, P, op) { give(P, op); if (M.online) P.log.push({ ...op }); }
export const hear = (P, op) => { P.ids = op.id; if (op.k === "drop") P.wait = P.wait.filter((x) => x.id !== op.of); else P.wait.push({ ...op }); }; // on a player's own page, when the server has sent something

function target(M, p, now) {
  const P = M.players[p], list = foes(M, p);
  if (list.includes(P.aim)) return P.aim;
  if (P.hurt && now - P.hurt.at < 9000 && list.includes(P.hurt.by)) return P.hurt.by; // whoever attacked last
  return list.length ? list[Math.floor(Math.random() * list.length)] : null;
}
// Sends something to a player, unless it is blocked or turned back.
function strike(M, from, to, op, now, turnedBack = false) {
  const T = M.players[to];
  if (!T?.alive) return;
  const say = (how) => news(M, { k: op.k, n: op.n, from, to, how });
  if (from !== null) {
    if (T.guard > now) return say("blocked");
    if (T.bounce > now && !turnedBack) { T.bounce = 0; say("bounced"); return strike(M, to, from, op, now, true); }
    if (T.calm > now && TRICKS.includes(op.k)) return say("blocked");
    T.hurt = { by: from, at: now };
  }
  if (op.k === "stone") {
    if (from !== null && behind(M, to)) op.n = Math.max(1, Math.floor((op.n * 2) / 3));
    if (T.soakTo > now && T.soak > 0) { const k = Math.min(T.soak, op.n); T.soak -= k; op.n -= k; if (!op.n) return say("soaked"); }
  }
  tell(M, T, { ...op, from, s: op.s ?? Math.floor(Math.random() * 2 ** 30), due: now + (op.due ?? WARNING) });
  say("sent");
}
function after(M, p, m, did, now) {
  const P = M.players[p], to = target(M, p, now);
  if (did.rows.length) {
    for (const b of M.potatoes) { // two rows pass it on, and it gets smaller each time
      if (b.p !== p || to === null || (b.rows -= did.rows.length) > 0) continue;
      Object.assign(b, { p: to, by: p, since: now, at: Math.max(b.at, now + 7000), rows: 2, n: Math.max(1, b.n - 2) });
      news(M, { k: "potato", from: p, to, how: "sent" });
    }
    const e = M.event;
    if (e?.k === "bounty" && e.at <= now && !e.won && did.rows.length >= 3) { e.won = true; e.by = p; tell(M, P, { k: "charge", from: null, due: now }); news(M, { k: "bounty", from: p, to: p, how: "won" }); }
  }
  if (did.send && !alone(M)) {
    const n = did.send * (P.loud > now ? 2 : 1);
    P.sent += n;
    if (M.options.goal === "rope") M.rope += M.side[p] ? -n : n;
    else if (to !== null) strike(M, p, to, { k: "stone", n }, now);
  }
  if (did.a === "use") {
    news(M, { k: did.k, by: did.by, from: p, to: did.hit ? to : p, how: "used" });
    // Something may have been on its way when the guard went up.
    if (did.k === "shield" || did.k === "bounce") for (const op of P.wait.filter((x) => x.id > (m.seen ?? Infinity) && blockable(x))) { P.wait = P.wait.filter((x) => x !== op); tell(M, P, { k: "drop", of: op.id, from: null }); }
  }
  if (did.hit && to !== null) {
    if (did.hit === "potato") M.potatoes.push({ p: to, by: p, at: now + 10000, since: now, n: 5, rows: 2 });
    else strike(M, p, to, { k: did.hit, n: did.n ?? 1, ...(did.grid && { g: did.grid }) }, now);
  }
  for (const op of did.back ?? []) { news(M, { k: op.k, from: p, to: op.from, how: "bounced" }); strike(M, p, op.from, { k: op.k, n: op.n, ...(op.g && { g: op.g }) }, now, true); }
  for (const x of did.gave ?? []) if (M.players[x.to]?.alive) tell(M, M.players[x.to], { k: "grid", g: x.g, n: 1, from: p, s: 0, due: now });
  if (did.fell && M.options.goal === "rope") M.rope += M.side[p] ? 5 : -5;
  if (did.out || did.fell) news(M, { k: "out", from: p, to: p, how: did.out ? "out" : "fell" });
}
// Returns what happened, or null if it isn't allowed. slack: milliseconds to allow for a slow connection.
export function input(M, p, m, now, slack = 0) {
  const P = M.players[p];
  if (!P || !m || typeof m !== "object") return null;
  if (m.a === "aim") { P.aim = Number.isInteger(m.to) && foes(M, p).includes(m.to) ? m.to : null; return { a: "aim", rows: [] }; }
  if (M.phase !== "play" || !P.alive) return null;
  if (m.a === "use" && P.pow[m.i]?.k === "copy" && !foes(M, p).some((i) => M.players[i].last.includes(m.as))) return null;
  pass(P, now);
  const did = apply(P, m, context(M, p, now, slack));
  if (!did) return null;
  after(M, p, m, did, now);
  check(M, now);
  return did;
}
export const copies = (M, p) => foes(M, p).map((i) => M.players[i].last[0]).filter((k) => k && !POWERS[k].passive); // what Copycat could be now

// --- Events, and the end -------------------------------------------------------------------------------------------------
export const EVENTS = ["meteor", "tinies", "giant", "long", "dark", "gold", "bounty", "clean", "wind", "flip", "potato"];
const EVENT_WARNING = 5000, EVENT_EVERY = 38000;
function happen(M, k, now) {
  const all = M.players.filter((P) => P.alive), s = Math.floor(Math.random() * 2 ** 30);
  if (k === "bounty") return;
  if (k === "potato") { const list = M.players.map((_, i) => i).filter((i) => M.players[i].alive), p = list[Math.floor(Math.random() * list.length)]; M.potatoes.push({ p, by: p, at: now + 14000, since: now, n: 5, rows: 2 }); return; }
  for (const P of all) tell(M, P, { k, n: 1, from: null, s, due: now }); // the same for everyone
}
export function tick(M, now) {
  if (M.phase === "count" && now >= M.starts) M.phase = "play";
  if (M.phase === "rest" && now >= M.nextAt) return newRound(M, now);
  if (M.phase !== "play") return;
  for (const P of M.players) if (P.alive) pass(P, now);
  const rivals = !alone(M);
  if (M.options.events && rivals) {
    if (!M.event && now >= M.eventAt - EVENT_WARNING) {
      if (!M.deck.length) M.deck = shuffle(EVENTS, Math.random);
      M.event = { k: M.deck.pop(), at: M.eventAt, to: M.eventAt + 6000, on: false };
      if (M.event.k in LASTS) M.event.to = M.eventAt + LASTS[M.event.k];
      if (M.event.k === "bounty") M.event.to = M.eventAt + 20000;
    }
    if (M.event && !M.event.on && now >= M.event.at) { M.event.on = true; happen(M, M.event.k, now); }
    if (M.event && (now >= M.event.to || M.event.won)) { M.event = null; M.eventAt = now + EVENT_EVERY; }
  }
  for (const b of M.potatoes) {
    if (!M.players[b.p].alive) { const list = foes(M, b.p); if (list.length) b.p = list[0]; else b.at = 0; }
    if (now >= b.at) { b.done = true; if (b.at) { strike(M, null, b.p, { k: "stone", n: b.n, due: 0 }, now); news(M, { k: "potato", from: b.p, to: b.p, how: "burst" }); } }
  }
  M.potatoes = M.potatoes.filter((b) => !b.done);
  if (M.options.goal === "last" && rivals && now >= M.pressAt) {
    M.pressed++;
    M.pressAt = now + Math.max(4000, 13000 - M.pressed * 1000);
    for (const P of M.players) if (P.alive) tell(M, P, { k: "stone", n: 1 + Math.floor(M.pressed / 7), from: null, s: M.seed + M.pressed, due: now });
  }
  if (M.twist && now >= M.twistAt) {
    const you = M.players[0];
    M.twistAt = now + (M.twist === "stones" ? 11000 : 20000);
    if (M.twist === "stones") tell(M, you, { k: "stone", n: 1, from: null, s: Math.floor(Math.random() * 2 ** 30), due: now + WARNING });
    if (M.twist === "night") tell(M, you, { k: "dark", from: null, due: now });
    if (M.twist === "windy") for (const P of M.players) tell(M, P, { k: "wind", from: null, due: now });
  }
  check(M, now);
}
// over: the side that won the round, or -1 for a draw
function check(M, now) {
  if (M.phase !== "play") return;
  const o = M.options, sides = M.wins.map((_, s) => s), of = (s) => M.players.filter((_, i) => M.side[i] === s);
  let over = null;
  if (alone(M)) {
    const P = M.players[0];
    if (!P.alive) over = -1;
    else if (o.goal === "race" && P.rows >= RACE) over = 0;
    else if (M.ends && now >= M.ends) over = 0;
  } else if (o.goal === "rope") { if (Math.abs(M.rope) >= ropeTo(M, now)) over = M.rope > 0 ? 0 : 1; }
  else if (o.goal === "points") {
    if (now >= M.ends) { const all = sides.map((s) => of(s).reduce((n, P) => n + P.points, 0)), best = Math.max(...all); over = all.filter((n) => n === best).length > 1 ? -1 : all.indexOf(best); }
  } else {
    const left = sides.filter((s) => of(s).some((P) => P.alive));
    if (left.length === 1) over = left[0];
    else if (!left.length) { const last = Math.max(...M.players.map((P) => P.outAt)); over = M.side[M.players.findIndex((P) => P.outAt === last)]; }
  }
  if (over === null) return;
  M.over = over;
  M.endedAt = now;
  if (over >= 0) M.wins[over]++;
  M.phase = alone(M) || M.wins.some((n) => n >= o.wins) ? "done" : "rest";
  M.nextAt = now + 9000;
  M.event = null;
}

// --- Online ----------------------------------------------------------------------------------------------------------------
// What everyone may know about a player.
export const shown = (P) => ({ g: pack(P.g), cur: P.cur, points: P.points, rows: P.rows, sent: P.sent, falls: P.falls, pieces: P.pieces, streak: P.streak, alive: P.alive, fx: P.fx, guard: P.guard, bounce: P.bounce, calm: P.calm, loud: P.loud, last: P.last, pow: P.pow.map(({ k, ready }) => ({ k, ready })), stones: stonesWaiting(P), bot: P.bot && { level: P.bot.level } });
export const publicOf = (M) => ({ phase: M.phase, round: M.round, starts: M.starts, ends: M.ends, endedAt: M.endedAt, nextAt: M.nextAt, over: M.over, wins: M.wins, rope: M.rope, potatoes: M.potatoes, event: M.event, news: M.news });
export const view = (M, p) => ({ ...publicOf(M), options: M.options, seed: M.seed, twist: M.twist, side: M.side, you: p, players: M.players.map(shown), me: p >= 0 ? { ...M.players[p], log: [] } : null });
// A short number for a player's own position. If the page and the server don't agree, the server's is used.
export function sum(P) {
  let a = 17;
  const mix = (n) => { a = (Math.imul(a, 31) + n) | 0; };
  for (const row of P.g) for (const v of row) mix(v);
  for (const k of [P.cur, P.pocket ?? "-", P.q[0], P.q[1]]) for (let i = 0; i < k.length; i++) mix(k.charCodeAt(i));
  mix(P.pieces);
  return a;
}
