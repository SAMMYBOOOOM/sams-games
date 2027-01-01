// Big 2: the rules as on https://www.pagat.com/climbing/bigtwo.html. Used by the page, the computer
// player and the room server.
//
// Four players, 13 cards each. Threes are lowest and twos highest, and spades are the highest suit,
// then hearts, clubs and diamonds. Whoever has the three of diamonds starts, and must play it.
//   - In straights an ace is high or low, and a two counts only below a three.
//   - Passing doesn't stop a player from playing later in the same trick.
import { byRank, holds, inOrder, lay, newTrick, rankOf, shuffled, suitOf, viewOf } from "../cards.js";

export const SEATS = 4, FIRST = 0; // the three of diamonds
export const TYPES = ["straight", "flush", "full", "four", "straightflush"];

// What some cards make: { type, n, value }, where a higher value wins among plays of n cards. Or null.
export function kindOf(cards) {
  const n = cards.length, c = inOrder(cards), r = c.map(rankOf);
  if (c.at(-1) > 51) return null;
  if (n === 1) return { type: "single", n, value: c[0] };
  if (n === 2) return r[0] === r[1] ? { type: "pair", n, value: c[1] } : null;
  if (n === 3) return r[0] === r[2] ? { type: "triple", n, value: r[0] } : null;
  if (n !== 5) return null;
  const made = (t, value) => ({ type: TYPES[t], n, value: t * 1000 + value });
  const flush = c.every((x) => suitOf(x) === suitOf(c[0])), top = straightTop(c, r);
  if (top !== null) return made(flush ? 4 : 0, top);
  if (flush) return made(1, suitOf(c[0]) * 16 + r[4]);
  if (r[0] === r[3] || r[1] === r[4]) return made(3, r[2]);
  if ((r[0] === r[2] && r[3] === r[4]) || (r[0] === r[1] && r[2] === r[4])) return made(2, r[2]);
  return null;
}
function straightTop(c, r) {
  for (let i = 1; i < 5; i++) if (r[i] === r[i - 1]) return null;
  if (r[4] - r[0] === 4 && r[4] < 12) return c[4];          // 3-4-5-6-7 up to 10-J-Q-K-A
  if (r[4] === 12 && r[3] === 11 && r[2] === 2 && r[0] === 0) return c[2]; // A-2-3-4-5, topped by the five
  if (r[4] === 12 && r[3] === 3 && r[0] === 0) return c[3]; // 2-3-4-5-6, topped by the six
  return null;
}
export const beats = (kind, table) => !table || (kind.n === table.n && kind.value > table.value);

export function newRound() {
  const pack = shuffled(52), hands = [0, 1, 2, 3].map((p) => inOrder(pack.slice(p * 13, p * 13 + 13)));
  return { ...newTrick(hands, hands.findIndex((h) => h.includes(FIRST))), opening: true, points: null };
}
// Why a play isn't allowed: "what" (not a combination), "first" (no three of diamonds) or "low". Or null.
export function wrong(s, cards) {
  const kind = kindOf(cards);
  if (!kind) return "what";
  if (s.opening && !cards.includes(FIRST)) return "first";
  return beats(kind, s.table?.kind) ? null : s.table.kind.n === kind.n ? "low" : "size";
}
export const fine = (left) => left * (left === 13 ? 3 : left > 9 ? 2 : 1);
export function apply(s, cards) {
  lay(s, cards, cards && kindOf(cards));
  if (cards) s.opening = false;
  if (s.winner === null) return;
  const lost = s.hands.map((h) => fine(h.length));
  s.points = lost.map((n, p) => (p === s.winner ? lost.reduce((a, b) => a + b) : -n));
}
export function play(s, at, m) {
  if (s.winner !== null || s.turn !== at) return false;
  if (m.pass === true) { if (!s.table) return false; } else if (!holds(s.hands[at], m.cards) || wrong(s, m.cards)) return false;
  apply(s, m.pass === true ? null : inOrder(m.cards));
  return true;
}
export const view = viewOf;

// --- What a hand can play ---------------------------------------------------------------------------------
// Every kind of play is found, but of several that differ only in cards that don't matter, one is enough.
const WINDOWS = [[11, 12, 0, 1, 2], [12, 0, 1, 2, 3], ...Array.from({ length: 8 }, (_, i) => [i, i + 1, i + 2, i + 3, i + 4])];
export function fives(hand) {
  const ranks = byRank(hand), out = [], four = ranks.filter((l) => l.length === 4), pairs = ranks.filter((l) => l.length > 1);
  for (const w of WINDOWS) {
    if (w.some((r) => !ranks[r].length)) continue;
    for (const top of ranks[w[4]]) {
      const low = w.slice(0, 4).map((r) => ranks[r][0]);
      // All one suit is a straight flush, and worth more: make the plain straight with another card if there is one.
      if (low.every((c) => suitOf(c) === suitOf(top))) { const i = w.slice(0, 4).findIndex((r) => ranks[r].length > 1); if (i >= 0) low[i] = ranks[w[i]][1]; }
      out.push([...low, top]);
    }
    for (let suit = 0; suit < 4; suit++) { const run = w.map((r) => ranks[r].find((c) => suitOf(c) === suit)); if (!run.includes(undefined)) out.push(run); }
  }
  for (let suit = 0; suit < 4; suit++) {
    const own = hand.filter((c) => suitOf(c) === suit);
    for (let t = 4; t < own.length; t++) {
      const five = [...own.slice(0, 4), own[t]];
      out.push(five);
      if (kindOf(five).type === "flush" || t === 4) continue;
      // That was a straight flush: leave out one of the low cards instead, for a plain flush.
      const other = [0, 1, 2, 3].map((x) => [...own.slice(0, 5).filter((_, i) => i !== x), own[t]]).find((f) => kindOf(f).type === "flush");
      if (other) out.push(other);
    }
  }
  for (const three of ranks) if (three.length > 2) for (const two of pairs) if (two !== three) out.push([...three.slice(0, 3), ...two.slice(0, 2)]);
  for (const l of four) { const odd = hand.find((c) => !l.includes(c)); if (odd !== undefined) out.push([...l, odd]); }
  return out;
}
export function plays(hand, n = 0) { // n: only plays of that many cards
  const out = [], ranks = byRank(hand);
  if (!n || n === 1) for (const c of hand) out.push([c]);
  if (!n || n === 2) for (const l of ranks) for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) out.push([l[i], l[j]]);
  if (!n || n === 3) for (const l of ranks) if (l.length > 2) out.push(l.slice(0, 3));
  return !n || n === 5 ? out.concat(fives(hand)) : out;
}
export function legal(s, hand) {
  const table = s.table?.kind;
  return plays(hand, table?.n).filter((c) => (!s.opening || c.includes(FIRST)) && (!table || beats(kindOf(c), table)));
}
