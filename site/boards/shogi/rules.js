// Shogi, or Japanese chess: the rules. Used by the page, the computer player and the room server.
//
// The board is 9 rows of 9 squares, numbered from the top left. Side 0 starts at the bottom and moves
// first. Captured pieces change sides and can be dropped back on the board.
//   - Not allowed: two unpromoted pawns of yours in a column, a piece where it could never move again,
//     and dropping a pawn to give checkmate.
//   - The same position four times is a draw, unless one side gave check with every move in between.
//     Then that side loses.
//   - A king that reaches the far side can win on points (the 27-point rule), and 500 moves is a draw.
import { end, fingerprint, playerOf, repeated, sideToMove } from "../xiangqi/rules.js";
export { playerOf, sideToMove };

export const moveTime = 60000; // online, with the clock on
export const ROWS = 9, SPOTS = 81, SIDE = 16, UP = 8; // a piece is its type, plus UP when promoted, plus SIDE for side 1
export const P = 1, L = 2, N = 3, S = 4, B = 5, R = 6, G = 7, K = 8; // pawn, lance, knight, silver, bishop, rook, gold, king
export const LONGEST = 500, REPEATS = 4;
export const sideOf = (p) => p >> 4, typeOf = (p) => p & 15;
export const plain = (type) => (type > UP ? type - UP : type);

// Directions go round from straight ahead. Each piece has the ones it steps in and the ones it slides in.
const AROUND = [[-1, 0], [-1, 1], [0, 1], [1, 1], [1, 0], [1, -1], [0, -1], [-1, -1]];
const mask = (...d) => d.reduce((m, n) => m | 1 << n, 0);
const GOLD = mask(0, 1, 7, 2, 6, 4), CROSS = mask(0, 2, 4, 6), SLANT = mask(1, 3, 5, 7);
export const STEPS = { [P]: mask(0), [L]: 0, [N]: 0, [S]: mask(0, 1, 7, 3, 5), [B]: 0, [R]: 0, [G]: GOLD, [K]: 255,
  [P + UP]: GOLD, [L + UP]: GOLD, [N + UP]: GOLD, [S + UP]: GOLD, [B + UP]: CROSS, [R + UP]: SLANT };
export const SLIDES = { [L]: mask(0), [B]: SLANT, [R]: CROSS, [B + UP]: SLANT, [R + UP]: CROSS };
const STEP = Array.from({ length: 16 }, (_, t) => STEPS[t] ?? 0), SLIDE = Array.from({ length: 16 }, (_, t) => SLIDES[t] ?? 0);
const RAYS = Array.from({ length: SPOTS }, (_, i) => AROUND.map(([y, x]) => {
  const ray = [];
  for (let r = Math.floor(i / 9) + y, c = (i % 9) + x; r >= 0 && r < 9 && c >= 0 && c < 9; r += y, c += x) ray.push(r * 9 + c);
  return ray;
}));
// A knight of each side: where it can go from a square.
const JUMPS = [-2, 2].map((y) => Array.from({ length: SPOTS }, (_, i) => [-1, 1].flatMap((x) => {
  const r = Math.floor(i / 9) + y, c = (i % 9) + x;
  return r >= 0 && r < 9 && c >= 0 && c < 9 ? [r * 9 + c] : [];
})));
const ahead = (side, i) => (side ? 8 - Math.floor(i / 9) : Math.floor(i / 9)); // rows left in front of it
const stranded = (type, left) => (type === N ? left < 2 : (type === P || type === L) && left < 1);

// A move as a number: from (or DROP plus the type of a captured piece), to, and whether it promotes.
export const DROP = 81;
export const pack = ({ from, drop, to, promote }) => (drop ? DROP + drop : from) | to << 7 | (promote ? 1 << 14 : 0);
export const unpack = (m) => { const from = m & 127, to = m >> 7 & 127; return from > 80 ? { drop: from - DROP, to } : { from, to, promote: m >> 14 === 1 }; };

// Every move of a side, before asking whether its king would be left in check. "only" limits it to one
// square, or to drops of one type. "keen" leaves out refusing to promote where that is almost never right.
export function reach(b, hand, side, out, { capturesOnly = false, only = -1, keen = false } = {}) {
  const spin = side ? 4 : 0;
  const add = (from, to, type) => {
    const p = b[to];
    if (p ? p >> 4 === side : capturesOnly) return;
    const may = type < G && (ahead(side, from) < 3 || ahead(side, to) < 3);
    if (may) out.push(from | to << 7 | 1 << 14);
    if (!may || !(stranded(type, ahead(side, to)) || (keen && (type === P || type === B || type === R)))) out.push(from | to << 7);
  };
  if (only < DROP) for (let i = only < 0 ? 0 : only, last = only < 0 ? 80 : only; i <= last; i++) {
    const p = b[i];
    if (!p || p >> 4 !== side) continue;
    const type = p & 15, step = STEP[type], slide = SLIDE[type];
    if (type === N) { for (const to of JUMPS[side][i]) add(i, to, type); continue; }
    for (let d = 0; d < 8; d++) {
      const ray = RAYS[i][(d + spin) % 8];
      if (slide >> d & 1) for (let n = 0; n < ray.length; n++) { add(i, ray[n], type); if (b[ray[n]]) break; }
      else if (step >> d & 1 && ray.length) add(i, ray[0], type);
    }
  }
  if (capturesOnly || (only >= 0 && only < DROP)) return out;
  for (let type = P; type <= G; type++) {
    if (!hand[type] || (only > DROP && only !== DROP + type)) continue;
    for (let c = 0; c < 9; c++) {
      if (type === P) { let has = false; for (let i = c; i < 81; i += 9) if (b[i] === P + side * SIDE) has = true; if (has) continue; }
      for (let i = c; i < 81; i += 9) if (!b[i] && !stranded(type, ahead(side, i))) out.push(DROP + type | i << 7);
    }
  }
  return out;
}
// Whether the king of "side", at k, could be taken now.
export function inCheck(b, side, k = b.indexOf(K + side * SIDE)) {
  const them = 1 - side;
  for (let d = 0; d < 8; d++) {
    const ray = RAYS[k][d];
    let n = 0;
    while (n < ray.length && !b[ray[n]]) n++;
    if (n === ray.length || b[ray[n]] >> 4 !== them) continue;
    const type = b[ray[n]] & 15, way = them ? d : (d + 4) % 8; // the direction that piece would move in, as it sees it
    if (SLIDE[type] >> way & 1 || (n === 0 && STEP[type] >> way & 1)) return true;
  }
  for (const from of JUMPS[side][k]) if (b[from] === N + them * SIDE) return true;
  return false;
}
export function put(b, hand, side, m) { // returns what undoing needs
  const from = m & 127, to = m >> 7 & 127, taken = b[to];
  if (from > 80) {
    hand[from - DROP]--;
    b[to] = from - DROP + side * SIDE;
  } else {
    b[to] = b[from] + (m >> 14 ? UP : 0);
    b[from] = 0;
    if (taken) hand[plain(taken & 15)]++;
  }
  return taken;
}
export function takeBack(b, hand, side, m, taken) {
  const from = m & 127, to = m >> 7 & 127;
  if (from > 80) hand[from - DROP]++;
  else {
    b[from] = b[to] - (m >> 14 ? UP : 0);
    if (taken) hand[plain(taken & 15)]--;
  }
  b[to] = taken;
}
// The moves a side may really make, packed as numbers.
export function legal(b, hands, side, only = -1) {
  const king = b.indexOf(K + (1 - side) * SIDE), front = king + (side ? -9 : 9); // where a pawn would give check
  return reach(b, hands[side], side, [], { only }).filter((m) => {
    const taken = put(b, hands[side], side, m);
    const safe = !inCheck(b, side) && !((m & 127) === DROP + P && m >> 7 === front && !escapes(b, hands, 1 - side));
    takeBack(b, hands[side], side, m, taken);
    return safe;
  });
}
const escapes = (b, hands, side) => reach(b, hands[side], side, []).some((m) => {
  const taken = put(b, hands[side], side, m), safe = !inCheck(b, side);
  takeBack(b, hands[side], side, m, taken);
  return safe;
});

// --- A game -----------------------------------------------------------------------------------------------
const BACK = [L, N, S, G, K, G, S, N, L];
function setUp() {
  const b = Array(SPOTS).fill(0);
  BACK.forEach((t, c) => { b[c] = t + SIDE; b[72 + c] = t; b[18 + c] = P + SIDE; b[54 + c] = P; });
  b[10] = R + SIDE; b[16] = B + SIDE; b[64] = B; b[70] = R;
  return b;
}
const identify = (s) => fingerprint(s.board.join() + "/" + s.hands.join() + sideToMove(s));
// hands[side][type] is how many captured pieces of that type the side holds.
export function newRound(starter) {
  const s = { board: setUp(), hands: [Array(8).fill(0), Array(8).fill(0)], first: starter, turn: starter, winner: null, ended: null, check: false, last: null, count: 0 };
  return { ...s, seen: [[identify(s), false]] };
}
export const movesFrom = (s, from) => (s.winner === null ? legal(s.board, s.hands, sideToMove(s), from).map(unpack) : []);
export const dropsOf = (s, type) => movesFrom(s, DROP + type);
const whole = (n, low, high) => Number.isInteger(n) && n >= low && n <= high;
export function canPlay(s, { from, drop, to, promote }) {
  if (s.winner !== null || !whole(to, 0, 80) || !(drop === undefined ? whole(from, 0, 80) : from === undefined && whole(drop, P, G) && !promote)) return false;
  return legal(s.board, s.hands, sideToMove(s), drop ? DROP + drop : from).includes(pack({ from, drop, to, promote: promote === true }));
}
// The 27-point rule: with your king in the last three rows and not in check, and ten other pieces of
// yours there, count 5 for each rook and bishop and 1 for the rest, there and in hand. Whoever moved
// first needs 28 points, and the other player 27.
export function canDeclare(s) {
  const side = sideToMove(s), { board, hands } = s;
  if (s.winner !== null || ahead(side, board.indexOf(K + side * SIDE)) > 2 || s.check) return false;
  const worth = (type) => (plain(type) === B || plain(type) === R ? 5 : 1);
  const there = board.flatMap((p, i) => (p && p >> 4 === side && (p & 15) !== K && ahead(side, i) < 3 ? [worth(p & 15)] : []));
  const points = there.reduce((a, n) => a + n, 0) + hands[side].reduce((a, n, type) => a + n * worth(type), 0);
  return there.length >= 10 && points >= (side ? 27 : 28);
}
export function play(s, m) {
  if (s.winner !== null) return false;
  const me = s.turn, side = sideToMove(s);
  if (m.resign === true) return end(s, 1 - me, "resign");
  if (m.declare === true) return canDeclare(s) && end(s, me, "declare");
  if (!canPlay(s, m)) return false;
  const taken = put(s.board, s.hands[side], side, pack(m));
  s.last = { from: m.drop ? null : m.from, drop: m.drop ?? null, to: m.to, taken };
  s.count++;
  s.turn = 1 - me;
  s.check = inCheck(s.board, 1 - side);
  s.seen.push([identify(s), s.check]);
  if (!legal(s.board, s.hands, 1 - side).length) return end(s, me, s.check ? "mate" : "stuck");
  const again = repeated(s.seen, REPEATS);
  if (again) return again === "repeat" ? end(s, -1, "repeat") : end(s, again === "mover" ? 1 - me : me, "chase");
  if (s.count >= LONGEST) return end(s, -1, "long");
  return true;
}
