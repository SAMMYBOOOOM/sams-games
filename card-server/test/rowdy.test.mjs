// The rules of Rowdy Blocks: pieces, rows, stones, every power and event, and that a page working out its
// own moves ends up with the same position as the server.
import assert from "node:assert/strict";
import { test } from "node:test";
import { BOSSES, KITS, LEVELS, choose, drive } from "../../site/arcade/rowdy/computer.js";
import * as R from "../../site/arcade/rowdy/rules.js";

const { H, TOP, W } = R, START = 1_000_000;
const settings = (more = {}) => ({ ...R.styled("battle"), events: false, ...more });
// A match in play, with the time at which its powers are all ready.
function begin(powers = [[], []], options = settings(), more = {}) {
  const M = R.newMatch(options, powers.map((list) => ({ powers: list })), START, { seed: 5, ...more }), now = M.starts;
  R.tick(M, now);
  for (const P of M.players) for (const s of P.pow) s.ready = now;
  return { M, now };
}
const fill = (P, lines) => { P.g = Array.from({ length: H }, () => Array(W).fill(0)); lines.forEach((line, i) => [...line].forEach((c, x) => { if (c !== ".") P.g[H - lines.length + i][x] = c === "s" ? R.STONE * 8 : 8; })); };
const look = (P) => P.g.map((row) => row.map((v) => (v ? "#" : ".")).join("")).filter((row) => row.includes("#"));
const give = (P, kind) => { P.cur = kind; };
const put = (M, p, x, r, now, more = {}) => { const P = M.players[p]; return R.input(M, p, { a: "put", x, y: R.fallen(P.g, P.cur, x, R.spawn(P.cur).y, r), r, ...R.notes(P, now), ...more }, now); };
const use = (M, p, i, now, more = {}) => R.input(M, p, { a: "use", i, ...R.notes(M.players[p], now), ...more }, now);
const squares = (P) => P.g.flat().filter(Boolean).length;

test("every piece turns in place and comes back to how it was", () => {
  const g = Array.from({ length: H }, () => Array(W).fill(0));
  for (const kind of [...R.FOURS, ...R.SMALL, ...R.BIG, ...R.ODD, "I5", "D1"]) {
    const size = R.cellsOf(kind, 0).length;
    let s = { x: 3, y: 8, r: 0 };
    for (let i = 0; i < 4; i++) { assert.equal(new Set(R.cellsOf(kind, i).map(String)).size, size); s = R.turned(g, kind, s.x, s.y, s.r, 1) ?? s; }
    assert.deepEqual(s, { x: 3, y: 8, r: 0 }, kind);
    const at = R.spawn(kind);
    assert.ok(R.fits(g, kind, at.x, at.y, 0) && R.cellsOf(kind, 0).every(([, y]) => y + at.y < TOP), `${kind} starts above the board`);
  }
});

test("everyone gets the same pieces, and each bag has all seven fours", () => {
  const { M } = begin([[], [], []]);
  assert.deepEqual(M.players[0].q, M.players[2].q);
  const P = M.players[0], got = [];
  for (let i = 0; i < 27; i++) { got.push(P.cur); P.g = P.g.map(() => Array(W).fill(0)); assert.ok(put(M, 0, 3, 0, START + 9000)); }
  for (let b = 0; b < 3; b++) assert.deepEqual(got.slice(b * 9, b * 9 + 9).filter((k) => R.FOURS.includes(k)).sort(), [...R.FOURS].sort());
});

test("rows clear, score, and send stones that arrive after a warning", () => {
  const { M, now } = begin(), [A, B] = M.players;
  fill(A, Array(4).fill("########."));
  give(A, "I4");
  const did = put(M, 0, 6, 1, now);
  assert.deepEqual(did.rows, [16, 17, 18, 19]);
  assert.equal(did.empty, true);
  assert.equal(A.rows, 4);
  assert.equal(R.stonesWaiting(B), 9); // four rows send 4, and an empty board 5
  assert.equal(put(M, 1, 0, 0, now + 100).came.length, 0);
  const before = B.pieces;
  put(M, 1, 3, 0, now + R.WARNING);
  assert.equal(R.stonesWaiting(B), 5, "no more than four come at once");
  assert.equal(B.pieces, before + 1);
  assert.equal(B.g[H - 1].filter((v) => R.colourAt(v) === R.STONE).length, W - 1);
});

test("clearing rows cancels stones first, and holds the rest back", () => {
  const { M, now } = begin(), [A, B] = M.players;
  B.wait = [{ id: 1, k: "stone", n: 5, from: 0, s: 4, due: now }];
  B.ids = 1;
  fill(B, ["........#", ...Array(4).fill("########.")]);
  B.g[H - 5][8] = 0;
  B.g[H - 5][0] = 8;
  give(B, "I4");
  const did = put(M, 1, 6, 1, now);
  assert.equal(did.send, 0);
  assert.equal(R.stonesWaiting(B), 1);
  assert.equal(R.stonesWaiting(A), 0);
  assert.deepEqual(did.came, []);
});

test("a squeeze sends more", () => {
  const { M, now } = begin(), [A, B] = M.players;
  fill(A, ["##.......", "#...#####", "##.######"]);
  give(A, "T4");
  const spot = R.spots(A).find((s) => s.y === H - 3 && s.x === 1 && s.r === 2);
  assert.ok(spot, "the piece can turn into the gap");
  const did = R.input(M, 0, { a: "put", ...spot, ...R.notes(A, now) }, now);
  assert.equal(did.squeeze, true);
  assert.equal(did.rows.length, 2);
  assert.equal(R.stonesWaiting(B), 1 + 2);
});

test("moves that can't be made are refused", () => {
  const { M, now } = begin(), A = M.players[0];
  give(A, "O4");
  for (const m of [{ x: 0, y: 5, r: 0 }, { x: 40, y: 18, r: 0 }, { x: 0.5, y: 18, r: 0 }, { x: "0", y: 18, r: 0 }, { x: 0, y: 18, r: 7 }, { x: 0, y: -9, r: 0 }, {}]) assert.equal(R.input(M, 0, { a: "put", ...m }, now), null);
  fill(A, ["###......", "..#......", "###......"]);
  give(A, "D1");
  assert.equal(R.input(M, 0, { a: "put", x: 0, y: H - 2, r: 0 }, now), null, "a closed hole can't be reached");
  assert.equal(R.input(M, 0, { a: "use", i: 0 }, now), null);
  assert.equal(R.input(M, 0, { a: "nonsense" }, now), null);
  assert.equal(R.input(M, 0, null, now), null);
  assert.equal(R.input(M, 7, { a: "put" }, now), null);
});

test("the pocket swaps once for each piece", () => {
  const { M, now } = begin(), A = M.players[0], first = A.cur, second = A.q[0];
  assert.ok(R.input(M, 0, { a: "pocket" }, now));
  assert.deepEqual([A.pocket, A.cur], [first, second]);
  assert.equal(R.input(M, 0, { a: "pocket" }, now), null);
  put(M, 0, 3, 0, now);
  const third = A.cur;
  assert.ok(R.input(M, 0, { a: "pocket" }, now));
  assert.deepEqual([A.pocket, A.cur], [third, first]);
});

test("powers come back with time, and sooner with rows, but never in under half the time", () => {
  const { M, now } = begin([["fog", "quake"], []]), A = M.players[0];
  assert.ok(use(M, 0, 0, now));
  assert.equal(use(M, 0, 0, now + 1000), null, "not ready");
  assert.equal(A.pow[0].ready, now + R.POWERS.fog.cool * 1000);
  const clear = (t) => { fill(A, ["########."]); give(A, "I4"); return put(M, 0, 6, 1, t); };
  clear(now + 10);
  assert.equal(A.pow[0].ready, now + R.POWERS.fog.cool * 1000 - R.ROW_SAVES);
  for (let i = 0; i < 20; i++) clear(now + 20 + i);
  assert.equal(A.pow[0].ready, now + R.POWERS.fog.cool * 500);
});

test("loadouts keep to the budget", () => {
  assert.deepEqual(R.loadout(["swap", "quake", "fog"]), ["swap", "quake"]);
  assert.deepEqual(R.loadout(["fog", "fog", "rush", "dizzy", "wish", "box"]), ["fog", "rush", "dizzy", "wish"]);
  assert.deepEqual(R.loadout("fog"), []);
  assert.deepEqual(R.loadout([1, null, "constructor", "toString"]), []);
  assert.deepEqual(R.loadout(["fog", "bomb"], true), ["bomb"]);
  for (let i = 0; i < 300; i++) { const l = R.anyLoadout(); assert.ok(l.length >= R.FEWEST && l.length <= R.MOST && R.weigh(l) <= R.BUDGET); }
  for (const list of [...Object.values(KITS), ...BOSSES.map((b) => b.powers).filter(Boolean)]) assert.deepEqual(R.loadout(list), list);
});

// --- Each power ---------------------------------------------------------------------------------------------
const PILE = ["#..#.....", "##.###.##", "#.#######", "###.#####", "#####.###"];
// Uses a power on a player with a pile, lets it arrive, and gives back both.
function cast(k, pile = PILE) {
  const { M, now } = begin([[k], []]), [A, B] = M.players;
  fill(A, pile);
  fill(B, pile);
  const did = use(M, 0, 0, now);
  assert.ok(did, k);
  const then = now + R.WARNING + 5;
  R.tick(M, then);
  return { M, A, B, did, now: then, land: () => { give(B, "I2"); return put(M, 1, 4, 1, then); } };
}
test("attacks", () => {
  for (const k of ["fog", "rush", "dizzy", "jam"]) { const { B, now } = cast(k); assert.ok(R.has(B, k, now), k); }
  let c = cast("hail");
  let was = squares(c.B);
  c.land();
  assert.ok(squares(c.B) >= was + 2 + 8, "two stones on every second column");
  c = cast("odd");
  c.land();
  assert.ok(R.ODD.includes(c.B.cur) && R.ODD.includes(c.B.q[0]) && R.ODD.includes(c.B.q[1]));
  c = cast("quake");
  c.land();
  assert.equal(c.B.g.slice(-2).flat().filter((v) => R.colourAt(v) === R.STONE).length, 2 * (W - 1));
  c = cast("bugs");
  was = squares(c.B);
  c.land();
  assert.equal(squares(c.B), was + 2 - 7);
  c = cast("stuck");
  c.land();
  assert.equal(c.B.still, true);
  assert.equal(put(c.M, 1, 3, 1, c.now), null, "it can't be turned");
  for (let i = 0; i < 3; i++) { assert.equal(c.B.still, true); give(c.B, "D1"); assert.ok(put(c.M, 1, 8 - i, 0, c.now)); }
  assert.equal(c.B.still, false);
});
test("swap changes the two piles over", () => {
  const { M, now } = begin([["swap"], []]), [A, B] = M.players;
  fill(A, ["#........", "#........", "#........"]);
  fill(B, ["........#"]);
  use(M, 0, 0, now);
  give(B, "D1");
  put(M, 1, 7, 0, now + R.WARNING);
  assert.deepEqual(look(B), ["#........", "#........", "#........"]);
  give(A, "D1");
  put(M, 0, 4, 0, now + R.WARNING + 50);
  assert.deepEqual(look(A), [".......##"]);
});
test("defences", () => {
  const coming = (B, now) => { B.wait = [{ id: 1, k: "stone", n: 6, from: 0, s: 1, due: now }, { id: 2, k: "quake", n: 1, from: 0, s: 1, due: now }]; B.ids = 2; };
  let { M, now } = begin([["fog"], ["sponge"]]), B = M.players[1];
  coming(B, now);
  use(M, 1, 0, now);
  assert.equal(R.stonesWaiting(B), 6 - R.SPONGE);
  ({ M, now } = begin([["fog"], ["shield"]]));
  B = M.players[1];
  coming(B, now);
  use(M, 1, 0, now);
  assert.equal(B.wait.length, 0);
  use(M, 0, 0, now + 100);
  assert.equal(B.wait.length, 0, "and nothing new gets in");
  ({ M, now } = begin([["fog"], ["bounce"]]));
  B = M.players[1];
  coming(B, now);
  use(M, 1, 0, now);
  assert.equal(B.wait.length, 0);
  assert.deepEqual(M.players[0].wait.map((op) => op.k), ["stone", "quake"]);
  ({ M, now } = begin([["fog"], ["bounce"]]));
  use(M, 1, 0, now);
  use(M, 0, 0, now + 100);
  assert.deepEqual([M.players[0].wait[0].k, M.players[1].wait.length], ["fog", 0], "the next attack turns back");
  ({ M, now } = begin([["fog"], ["coffee"]]));
  B = M.players[1];
  B.fx.fog = now + 5000;
  B.stuck = 2;
  use(M, 1, 0, now);
  assert.ok(!R.has(B, "fog", now) && !B.stuck);
  use(M, 0, 0, now + 100);
  assert.equal(B.wait.length, 0);
});
test("the parachute opens by itself, once", () => {
  const { M, now } = begin([["chute"], []]), A = M.players[0];
  assert.equal(use(M, 0, 0, now), null, "it can't be used by hand");
  const tall = Array(H - TOP).fill("###.#.##.");
  fill(A, tall);
  give(A, "O4");
  const did = put(M, 0, 3, 0, now);
  assert.ok(did.chute && A.alive);
  assert.equal(R.heightOf(A.g), 8);
  fill(A, tall);
  give(A, "O4");
  assert.equal(put(M, 0, 3, 0, now + 1000).out, true);
  assert.equal(M.phase, "rest");
  assert.deepEqual([M.over, M.wins], [1, [0, 1]]);
});
test("help", () => {
  let c = cast("wish");
  assert.equal(c.A.q[0], "I4");
  c = cast("tiny");
  assert.ok(c.A.q.slice(0, 3).every((k) => R.SMALL.includes(k)));
  c = cast("sweep");
  assert.deepEqual(look(c.A), PILE.slice(0, 2));
  c = cast("cata");
  assert.deepEqual(look(c.A), PILE.slice(0, 3));
  c.land();
  assert.equal(c.B.g.slice(-2).flat().filter((v) => R.colourAt(v) === R.STONE).length, 2 * (W - 1));
  c = cast("bomb");
  assert.equal(c.A.cur, "bomb");
  let was = squares(c.A);
  const did = put(c.M, 0, 4, 0, c.now);
  assert.equal(squares(c.A), was - did.blast.length);
  assert.ok(did.blast.length > 8);
  c = cast("drill");
  put(c.M, 0, 1, 0, c.now);
  assert.deepEqual(look(c.A).map((row) => row[1]).join(""), "..." + "##", "down to the gap in its column, and no further");
  c = cast("settle", ["####.####", "####.####"]);
  assert.deepEqual(look(c.A), ["####.####", "####.####"], "a gap with no roof stays");
  c = cast("settle", ["####.####", "####.####", ".########"]);
  assert.deepEqual([c.A.rows, look(c.A)], [1, [".###.####", "####.####"]]);
  c = cast("settle", ["########.", "#.......#"]);
  assert.equal(squares(c.A), 10);
  assert.deepEqual(look(c.A), ["#....###.", "#####...#"]);
  c = cast("loud");
  fill(c.A, Array(2).fill("########."));
  give(c.A, "I4");
  put(c.M, 0, 6, 1, c.now);
  assert.equal(R.stonesWaiting(c.B), 2);
});
test("Hot Potato is passed on after two rows, gets smaller, and bursts", () => {
  const { M, now } = begin([["potato"], []]), B = M.players[1];
  use(M, 0, 0, now);
  assert.deepEqual([M.potatoes[0].p, M.potatoes[0].n], [1, 5]);
  const row = (n) => { fill(B, Array(n).fill("########.")); B.g[H - n - 1][0] = 8; give(B, "I4"); put(M, 1, 6, 1, now + 1000); };
  row(1);
  assert.equal(M.potatoes[0].p, 1);
  row(1);
  assert.deepEqual([M.potatoes[0].p, M.potatoes[0].n], [0, 3]);
  const stones = R.stonesWaiting(M.players[0]);
  R.tick(M, M.potatoes[0].at);
  assert.equal(M.potatoes.length, 0);
  assert.equal(R.stonesWaiting(M.players[0]), stones + 3);
});
test("Copycat and Mystery Box", () => {
  let { M, now } = begin([["copy"], ["sweep"]]);
  assert.equal(use(M, 0, 0, now, { as: "sweep" }), null, "nobody has used that");
  use(M, 1, 0, now);
  assert.equal(use(M, 0, 0, now, { as: "swap" }), null);
  assert.deepEqual(R.copies(M, 0), ["sweep"]);
  fill(M.players[0], PILE);
  assert.equal(use(M, 0, 0, now, { as: "sweep" }).k, "sweep");
  assert.equal(look(M.players[0]).length, 2);
  const seen = new Set();
  for (let i = 0; i < 200; i++) { ({ M, now } = begin([["box"], []], settings(), { seed: i })); seen.add(use(M, 0, 0, now).k); }
  assert.ok(seen.size > 15 && !seen.has("box") && !seen.has("copy") && !seen.has("chute"));
});
test("every event does something, and the same to everyone", () => {
  for (const k of R.EVENTS) {
    const { M, now } = begin([["fog"], ["fog"]], settings({ events: true }));
    for (const P of M.players) { fill(P, PILE); give(P, "I2"); P.pow[0].ready = Infinity; }
    M.event = { k, at: now, to: now + 20000, on: false };
    R.tick(M, now);
    if (k === "potato") { assert.equal(M.potatoes.length, 1); continue; }
    if (k === "bounty") { const P = M.players[1]; fill(P, Array(3).fill("########.")); give(P, "I4"); put(M, 1, 6, 1, now); R.tick(M, now + 1); assert.equal(P.pow[0].ready, now + 1 > P.pow[0].ready ? now : now + 1); assert.equal(M.event, null); continue; }
    const was = JSON.stringify([M.players[0].g, M.players[0].q, {}]);
    for (const p of [0, 1]) put(M, p, 4, 1, now);
    const [a, b] = M.players;
    assert.deepEqual([a.g, a.q, a.cur, a.fx], [b.g, b.q, b.cur, b.fx], k);
    assert.ok(k in R.LASTS ? R.has(a, k, now + 1) : JSON.stringify([a.g, a.q, {}]) !== was, k);
  }
});

// --- Whole matches -------------------------------------------------------------------------------------------
function playOut(players, options, more = {}, minutes = 20) {
  let now = START;
  const M = R.newMatch(options, players, now, more), rounds = [];
  while (M.phase !== "done" && now < START + minutes * 60000) {
    now += 50;
    R.tick(M, now);
    for (const p of players.keys()) drive(M, p, now);
    if (rounds.length < M.round && ["rest", "done"].includes(M.phase)) rounds.push({ over: M.over, secs: (now - M.starts) / 1000 });
    if (M.phase === "rest") M.nextAt = now;
  }
  return { M, rounds };
}
const bots = (n, level = "medium") => Array.from({ length: n }, (_, i) => ({ bot: level, powers: Object.values(KITS)[i] }));
test("matches of every kind come to an end", () => {
  for (const style of Object.keys(R.STYLES)) for (const n of [2, 3, 6]) {
    const o = R.styled(style), { M, rounds } = playOut(bots(n), o, {}, 60);
    assert.equal(M.phase, "done", `${style} ${n}`);
    assert.ok(Math.max(...M.wins) === M.options.wins && rounds.every((r) => r.secs < 400), `${style} ${n}`);
  }
  for (const goal of ["endless", "race", "timed"]) {
    const { M, rounds } = playOut([{ bot: goal === "endless" ? "easy" : "hard", powers: ["bomb"] }], { goal }, {}, 60);
    assert.equal(M.phase, "done", goal);
    if (goal === "timed") assert.ok(Math.abs(rounds[0].secs - 120) < 1);
    if (goal === "race") assert.ok(M.players[0].rows >= R.RACE || !M.players[0].alive);
  }
});
test("teams, the tug of war and the twins", () => {
  assert.deepEqual(R.newMatch(settings({ teams: true }), bots(4), 0).side, [0, 1, 0, 1]);
  assert.deepEqual(R.newMatch(settings({ teams: true }), bots(3), 0).side, [0, 1, 2]);
  assert.deepEqual(R.newMatch(settings({ goal: "rope" }), bots(6), 0).side, [0, 1, 0, 1, 0, 1]);
  assert.equal(R.newMatch(settings({ goal: "rope" }), bots(3), 0).options.goal, "last");
  const M = R.newMatch(settings(), bots(3), 0, { twist: "twins" });
  assert.deepEqual([M.side, R.foes(M, 0), R.foes(M, 2)], [[0, 1, 1], [1, 2], [0]]);
});
test("every boss's match can be played to the end", () => {
  for (const b of BOSSES) {
    const kit = b.powers ?? ["fog", "bomb"], boss = { bot: b.level, powers: kit };
    const { M } = playOut([{ bot: "hard", powers: ["bomb", "shield"] }, boss, ...(b.twist === "twins" ? [boss] : [])], { ...R.styled("battle"), pieces: b.twist === "giant" ? "giant" : "mixed" }, { twist: b.twist ?? null });
    assert.equal(M.phase, "done", b.id);
  }
});
test("a better computer wins, and none of them makes a move that isn't allowed", () => {
  let won = 0;
  for (let i = 0; i < 20; i++) won += playOut([{ bot: "hard", powers: [] }, { bot: "easy", powers: [] }], settings({ wins: 1 })).M.over === 0 ? 1 : 0;
  assert.ok(won >= 17, `${won} of 20`);
  const P = begin().M.players[0];
  for (const level of Object.keys(LEVELS)) assert.ok(choose(P, level));
});

// --- Online: a page that runs ahead of the server ---------------------------------------------------------------
test("a page with a slow connection works out the same position as the server", () => {
  let checked = 0, resent = 0;
  for (let round = 0; round < 24; round++) {
    const chance = R.random(round, 77), lag = () => 40 + chance() * 260, kit = (i) => ({ powers: Object.values(KITS)[(round + i) % 9], bot: i ? "medium" : null });
    let now = START, n = 0;
    const M = R.newMatch({ ...R.styled("battle"), wins: 1 }, [kit(0), kit(4)], now, { online: true, seed: round }), copy = (x) => JSON.parse(JSON.stringify(x));
    const C = copy(R.view(M, 0)); // what the page has
    C.players[0] = C.me;
    const up = [], down = [];
    let lastUp = 0, lastDown = 0;
    const robot = {};
    while (M.phase !== "rest" && M.phase !== "done" && now < START + 400000) {
      now += 20;
      R.tick(M, now);
      drive(M, 1, now);
      const P = M.players[0];
      if (P.log.length) { lastDown = Math.max(lastDown, now + lag()); down.push({ at: lastDown, log: copy(P.log), last: copy(M.players[1].last), alive: M.players[1].alive, g: copy(M.players[1].g) }); P.log = []; }
      while (down[0]?.at <= now) { const d = down.shift(); for (const op of d.log) R.hear(C.players[0], op); C.players[1] = { ...C.players[1], last: d.last }; }
      C.phase = now >= C.starts ? "play" : "count";
      const mine = C.players[0];
      if (C.phase === "play" && mine.alive) {
        R.pass(mine, now);
        if (robot.n !== mine.pieces || robot.cur !== mine.cur) Object.assign(robot, { n: mine.pieces, cur: mine.cur, at: now + 500 + chance() * 700 });
        let m = null;
        const i = mine.pow.findIndex((s) => s.ready <= now && !R.POWERS[s.k].passive);
        if (i >= 0 && mine.cur !== "bomb" && mine.cur !== "drill" && chance() < 0.02 && !R.has(mine, "jam", now)) { const as = R.copies({ ...C, players: [mine, { ...C.players[1], alive: true }] }, 0)[0]; m = { a: "use", i, as, ...R.notes(mine, now) }; }
        else if (now >= robot.at) { const s = choose(mine, "medium", 0.1, chance); if (s) m = { a: "put", x: s.x, y: s.y, r: s.r, ...R.notes(mine, now) }; }
        if (m) {
          const did = R.apply(mine, m, R.context({ ...C, players: [mine, C.players[1]] }, 0, now));
          if (did) { lastUp = Math.max(lastUp, now + lag()); up.push({ at: lastUp, m: { ...m, n: ++n }, sum: R.sum(mine) }); }
        }
      }
      while (up[0]?.at <= now) {
        const { m, sum } = up.shift();
        if (M.phase !== "play") break;
        const did = R.input(M, 0, m, now, 2500);
        checked++;
        if (!did || R.sum(P) !== sum) { // the server's position is used, as the page would be told
          resent++;
          C.players[0] = { ...copy(P), log: [] };
          up.length = down.length = 0;
          robot.n = -1;
        }
      }
    }
  }
  assert.ok(checked > 1000, `${checked} moves`);
  assert.ok(resent / checked < 0.01, `${resent} of ${checked} moves had to be put right`);
});
test("what is sent holds no more than it should", () => {
  const { M } = begin([["fog"], ["bomb"]], settings({ events: true })), v = R.view(M, 0);
  const text = JSON.stringify(v);
  for (const word of ["deck", "eventAt", "pressAt"]) assert.ok(!text.includes(`"${word}"`), word);
  assert.ok(!("q" in v.players[1]) && !("pocket" in v.players[1]) && v.me.q.length >= R.NEXT);
  assert.equal(R.view(M, -1).me, null);
  for (const P of M.players) { fill(P, PILE); assert.deepEqual(R.unpack(R.pack(P.g)), P.g); }
});
