// Sea Battle, a fan version of Battleship, and its two variations. Used by the page, the computer player
// and the room server.
//
// Each player hides five ships on 10 by 10 squares. Sinking the whole other fleet wins. Ships may touch.
//   sea      one shot a turn
//   salvo    one shot for each ship you still have
//   powers   one shot a turn, or the power of a ship that is still afloat (POWERS below)
// Options: silent, nobody is told when a ship sinks; and in salvo hidden, only how many shots hit is told.
//
// What a player may not know is taken out by view(). The server sends only that, and the page and the
// computer player look only at that, even when this device holds the whole game.
export const SIZE = 10, SPOTS = 100, SHIPS = [5, 4, 3, 3, 2]; // carrier, battleship, destroyer, submarine, patrol boat
// ship: who has it. uses: in each round. free: you still fire afterwards.
export const POWERS = { shield: { ship: 0, uses: 2, free: true }, double: { ship: 1, uses: 2 }, cross: { ship: 2, uses: 1 }, sonar: { ship: 3, uses: 2 }, repair: { ship: 4, uses: 1, free: true } };
export const moveTime = 30000; // online, with the clock on

const whole = (n) => Number.isInteger(n) && n >= 0 && n < SPOTS;
// The squares of a ship: which one, its top or left square, and whether it points down.
export function cellsOf(i, { at, down }) {
  const len = SHIPS[i], end = down ? Math.floor(at / SIZE) + len : (at % SIZE) + len;
  return end > SIZE ? null : Array.from({ length: len }, (_, k) => at + k * (down ? SIZE : 1));
}
export const around = (c) => [-1, 0, 1].flatMap((y) => [-1, 0, 1].map((x) => [Math.floor(c / SIZE) + y, (c % SIZE) + x])).filter(([r, k]) => r >= 0 && r < SIZE && k >= 0 && k < SIZE).map(([r, k]) => r * SIZE + k); // 3 by 3
export const crossOf = (c) => around(c).filter((x) => x % SIZE === c % SIZE || Math.floor(x / SIZE) === Math.floor(c / SIZE));
export function fits(ships) {
  const all = ships.map((x, i) => cellsOf(i, x));
  return all.every(Boolean) && new Set(all.flat()).size === SHIPS.reduce((a, b) => a + b);
}
export function shuffleFleet(random = Math.random) {
  const ships = [], used = new Set();
  for (let i = 0; i < SHIPS.length; ) {
    const ship = { at: Math.floor(random() * SPOTS), down: random() < 0.5 }, cells = cellsOf(i, ship);
    if (!cells || cells.some((c) => used.has(c))) continue;
    cells.forEach((c) => used.add(c));
    ships.push(ship);
    i++;
  }
  return ships;
}

// --- Who knows what ----------------------------------------------------------------------------------
// shots[p] are p's own: { cell, hit, n } with the number of their turn. turns[p] has { shots, hits } for each.
const told = (s, p, shot) => { const t = s.turns[p][shot.n]; return !s.options.hidden ? shot.hit : t.hits === 0 ? false : t.hits === t.shots ? true : null; };
// Looking at what has already been through here changes nothing.
export function view(s, p) {
  if (s.winner !== null) return s;
  const q = 1 - p, { silent, hidden } = s.options, mine = (list, other) => (p ? [other, list] : [list, other]);
  let { last } = s;
  if (last && last.by === p) last = { ...last, ...(silent && last.sunk && { sunk: [] }), ...(last.shots && { shots: last.shots.map((x) => (x.blocked ? x : { ...x, hit: told(s, p, x) })) }) };
  else if (last?.t === "shield") last = { by: last.by, t: "shield" };
  return { ...s, last,
    fleets: mine(s.fleets[p], s.fleets[q] && s.fleets[q].map((ship, i) => (ship && !silent && !hidden && s.sunk[q].includes(i) ? ship : null))),
    shots: mine(s.shots[p].map((x) => ({ ...x, hit: told(s, p, x) })), s.shots[q]),
    sunk: mine(s.sunk[p], silent ? null : s.sunk[q]),
    shield: mine(s.shield[p], s.shield[q] === null ? null : true) };
}
export const hitsOn = (s, p) => s.shots[1 - p].filter((x) => x.hit).map((x) => x.cell);
const afloat = (s, p) => SHIPS.length - s.sunk[p].length;
// These four take what the player p can see.
export const unfired = (s, p) => { const gone = new Set(s.shots[p].map((x) => x.cell)); return Array.from({ length: SPOTS }, (_, c) => c).filter((c) => !gone.has(c)); };
export const shotsFor = (s, p, power) => Math.min(power === "double" ? 2 : s.variant === "salvo" ? afloat(s, p) : 1, SPOTS - s.shots[p].length);
export const mendable = (s, p) => hitsOn(s, p).filter((c) => s.fleets[p].some((ship, i) => !s.sunk[p].includes(i) && cellsOf(i, ship).includes(c)));
export const ready = (s, p, power) => s.variant === "powers" && Object.hasOwn(POWERS, power) && s.uses[p][power] > 0 && !s.sunk[p].includes(POWERS[power].ship) && (power !== "shield" || s.shield[p] === null) && (power !== "repair" || mendable(s, p).length > 0);

// While ships are being placed both players can act, in any order.
export const canAct = (s, p) => s.winner === null && (s.phase === "place" ? !s.ready[p] : s.turn === p);
export const actor = (s) => (s.phase === "place" && s.ready[s.first] ? 1 - s.first : s.turn); // on one device, one at a time
export const untimed = (s) => s.phase === "place" || !s.fired; // the clock starts after the first shot

// --- Playing --------------------------------------------------------------------------------------------
export function make(variant) {
  const clean = (o) => ({ silent: o?.silent === true, hidden: variant === "salvo" && o?.hidden === true });
  const newRound = (starter, options) => ({ variant, options: clean(options), phase: "place", ready: [false, false], fleets: [null, null], shots: [[], []], turns: [[], []], sunk: [[], []], scans: [[], []], shield: [null, null],
    uses: [0, 1].map(() => Object.fromEntries(Object.entries(POWERS).map(([k, x]) => [k, x.uses]))), last: null, count: 0, fired: 0, first: starter, turn: starter, winner: null });

  function place(s, p, ships) {
    if (!Array.isArray(ships) || ships.length !== SHIPS.length || !ships.every((x) => x && whole(x.at) && typeof x.down === "boolean")) return false;
    const fleet = ships.map(({ at, down }) => ({ at, down }));
    if (!fits(fleet)) return false;
    s.fleets[p] = fleet;
    s.ready[p] = true;
    s.count++;
    if (s.ready[1 - p]) Object.assign(s, { phase: "fire", turn: s.first });
    return true;
  }
  function play(s, m, p = actor(s)) {
    if (!canAct(s, p)) return false;
    if (s.phase === "place") return place(s, p, m.ships);
    const q = 1 - p, { power, cells } = m;
    if (power !== undefined && (typeof power !== "string" || !ready(s, p, power))) return false;
    if (!Array.isArray(cells) || !cells.length || cells.length > SHIPS.length || !cells.every(whole) || new Set(cells).size !== cells.length) return false;
    const [cell] = cells, free = new Set(unfired(s, p));
    let aimed = cells;
    if (["shield", "repair", "sonar", "cross"].includes(power) && cells.length > 1) return false;
    if (power === "repair" && !mendable(s, p).includes(cell)) return false;
    if (power === "cross") aimed = crossOf(cell).filter((c) => free.has(c));
    else if (!power || power === "double") { if (cells.length !== shotsFor(s, p, power) || !cells.every((c) => free.has(c))) return false; }
    if (!aimed.length) return false;

    s.count++;
    if (power) s.uses[p][power]--;
    if (power === "shield") { s.shield[p] = cell; s.last = { by: p, t: "shield", cell }; return true; }
    if (power === "repair") { s.shots[q] = s.shots[q].filter((x) => x.cell !== cell); s.last = { by: p, t: "repair", cell }; return true; }
    s.fired++;
    if (power === "sonar") {
      const ships = new Set(s.fleets[q].flatMap((ship, i) => cellsOf(i, ship))), n = around(cell).filter((c) => ships.has(c)).length;
      s.scans[p].push({ cell, n });
      s.last = { by: p, t: "sonar", cell, n };
    } else {
      const safe = new Set(s.shield[q] === null ? [] : around(s.shield[q])), owner = new Map(s.fleets[q].flatMap((ship, i) => cellsOf(i, ship).map((c) => [c, i]))), n = s.turns[p].length;
      const shots = aimed.map((c) => (safe.has(c) ? { cell: c, blocked: true } : { cell: c, hit: owner.has(c), n })), landed = shots.filter((x) => !x.blocked);
      s.shots[p].push(...landed.map((x) => ({ ...x })));
      const hits = landed.filter((x) => x.hit).length, struck = new Set(hitsOn(s, q)), sunk = SHIPS.map((_, i) => i).filter((i) => !s.sunk[q].includes(i) && cellsOf(i, s.fleets[q][i]).every((c) => struck.has(c)));
      s.turns[p].push({ shots: landed.length, hits });
      s.sunk[q].push(...sunk);
      s.last = { by: p, t: "fire", power: power ?? null, shots, hits, sunk };
      if (s.sunk[q].length === SHIPS.length) { s.winner = p; return true; }
    }
    s.shield[q] = null; // it lasted for this turn
    s.turn = q;
    return true;
  }
  return { newRound, play, clean };
}
export const { newRound, play, clean } = make("sea");
