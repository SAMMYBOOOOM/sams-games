// Dou Dizhu, or Fight the Landlord: the rules as on https://www.pagat.com/climbing/doudizhu.html. Used
// by the page, the computer player and the room server.
//
// Three players, 17 cards each and three left over. The highest bidder is the landlord, takes those
// three, and plays alone against the other two. Suits don't matter.
import { byRank, holds, inOrder, lay, newTrick, rankOf, shuffled, viewOf } from "../cards.js";

export const SEATS = 3, TWO = 12, SMALL = 13, BIG = 14; // ranks

// What some cards can count as: a list of { type, n, rank }, empty for nothing. n is the number of
// cards, and in the same type and n the higher rank wins.
export function kindsOf(cards) {
  const n = cards.length, count = Array(15).fill(0), out = [];
  for (const c of cards) count[rankOf(c)]++;
  const has = (k) => count.flatMap((x, r) => (x === k ? [r] : [])), ones = has(1), twos = has(2), threes = has(3), fours = has(4);
  const add = (type, rank) => out.push({ type, n, rank });
  const run = (list) => list.at(-1) < TWO && list.at(-1) - list[0] === list.length - 1;
  const jokers = count[SMALL] && count[BIG];
  if (n === 1) add("single", ones[0]);
  if (n === 2 && jokers) add("rocket", BIG);
  if (n === 2 && twos.length) add("pair", twos[0]);
  if (n === 3 && threes.length) add("three", threes[0]);
  if (n === 4 && fours.length) add("bomb", fours[0]);
  if (n === 4 && threes.length) add("threeone", threes[0]);
  if (n === 5 && threes.length && twos.length) add("threetwo", threes[0]);
  if (n >= 5 && ones.length === n && run(ones)) add("run", ones.at(-1));
  if (n >= 6 && twos.length * 2 === n && run(twos)) add("pairs", twos.at(-1));
  if (n === 6 && fours.length && ones.length === 2 && !jokers) add("fourtwo", fours[0]);
  if (n === 8 && fours.length === 1 && twos.length === 2) add("fourpairs", fours[0]);
  // Two or more triplets in a row, alone or each with a card or a pair
  for (const [type, each] of [["plane", 3], ["planeones", 4], ["planetwos", 5]]) {
    const k = n / each;
    if (!Number.isInteger(k) || k < 2) continue;
    for (let i = threes.length - k; i >= 0; i--) {
      const body = threes.slice(i, i + k);
      if (!run(body)) continue;
      if (type === "planeones" && jokers) continue;
      if (type === "planetwos" && twos.length !== k) continue;
      add(type, body.at(-1));
      break;
    }
  }
  return out;
}
function wins(a, b) {
  if (a.type === "rocket") return true;
  if (b.type === "rocket") return false;
  if (a.type === "bomb" && b.type !== "bomb") return true;
  return a.type === b.type && a.n === b.n && a.rank > b.rank;
}
// The way of reading these cards that beats the table, or null.
export const against = (kinds, table) => (table ? kinds.find((k) => wins(k, table)) : kinds[0]) ?? null;

export function newRound() {
  const pack = shuffled(54), hands = [0, 1, 2].map((p) => inOrder(pack.slice(p * 17, p * 17 + 17)));
  const first = crypto.getRandomValues(new Uint32Array(1))[0] % 3;
  return { ...newTrick(hands, first), phase: "bid", bids: [null, null, null], bid: 0, landlord: null, bottom: inOrder(pack.slice(51)), bombs: 0, tricks: [0, 0, 0], points: null, spring: false, again: 0 };
}
export function bidding(s, bid) {
  const me = s.turn;
  s.bids[me] = bid;
  if (bid) { s.bid = bid; s.landlord = me; s.passes = 0; } else s.passes++;
  s.turn = (me + 1) % 3;
  if (s.passes === 3) return Object.assign(s, newRound(), { again: s.again + 1 }); // nobody wanted it: new cards
  if (s.bid === 3 || (s.bid && s.passes === 2)) {
    s.phase = "play";
    s.passes = 0;
    s.turn = s.landlord;
    s.hands[s.landlord] = inOrder([...s.hands[s.landlord], ...s.bottom]);
  }
}
export function wrong(s, cards) {
  const kinds = kindsOf(cards);
  if (!kinds.length) return "what";
  if (against(kinds, s.table?.kind)) return null;
  return kinds.some((k) => k.type === s.table.kind.type && k.n === s.table.kind.n) ? "low" : "size";
}
export function apply(s, cards) {
  const me = s.turn, kind = cards && against(kindsOf(cards), s.table?.kind);
  if (cards) { s.tricks[me]++; if (kind.type === "bomb" || kind.type === "rocket") s.bombs++; }
  lay(s, cards, kind);
  if (s.winner === null) return;
  const won = s.winner === s.landlord, others = [0, 1, 2].filter((p) => p !== s.landlord);
  s.spring = won ? others.every((p) => !s.tricks[p]) : s.tricks[s.landlord] === 1;
  const unit = worth(s) * (won ? 1 : -1);
  s.points = [0, 1, 2].map((p) => (p === s.landlord ? unit * 2 : -unit));
}
export const worth = (s) => s.bid * 2 ** (s.bombs + (s.spring ? 1 : 0));
export function play(s, at, m) {
  if (s.winner !== null || s.turn !== at) return false;
  if (s.phase === "bid") {
    if (![0, 1, 2, 3].includes(m.bid) || (m.bid && m.bid <= s.bid)) return false;
    bidding(s, m.bid);
    return true;
  }
  if (m.pass === true) { if (!s.table) return false; } else if (!holds(s.hands[at], m.cards) || wrong(s, m.cards)) return false;
  apply(s, m.pass === true ? null : inOrder(m.cards));
  return true;
}
// The three cards left over are shown to everyone once there is a landlord.
export function view(s, at) {
  const v = viewOf(s, at);
  if (s.phase === "bid") v.bottom = null;
  return v;
}

// --- What a hand can play ---------------------------------------------------------------------------------
// Attached cards are the ones least missed: single cards first, low ones first, and never both jokers.
function spare(ranks, without, k, pairs) {
  const out = [], free = ranks.map((l, r) => [l, r]).filter(([l, r]) => l.length >= (pairs ? 2 : 1) && !without.includes(r));
  free.sort(([a, x], [b, y]) => (a.length === 4) - (b.length === 4) || (x >= TWO) - (y >= TWO) || a.length - b.length || x - y);
  let joker = false;
  for (const [l, r] of free) {
    if (r >= SMALL) { if (joker) continue; joker = true; }
    out.push(l.slice(0, pairs ? 2 : 1));
    if (out.length === k) return out.flat();
  }
  if (pairs) return null;
  for (const [l, r] of free) for (const c of l.slice(1)) { if (r < SMALL && out.length < k) out.push([c]); }
  return out.length === k ? out.flat() : null;
}
export function plays(hand, table = null) {
  const ranks = byRank(hand), out = [], size = (k) => ranks.map((l) => l.length >= k), want = (type) => !table || table.type === type;
  const each = (type, k) => { if (want(type)) ranks.forEach((l) => { if (l.length >= k) out.push(l.slice(0, k)); }); };
  each("single", 1);
  each("pair", 2);
  each("three", 3);
  const runs = (type, k, least, then) => {
    const ok = size(k);
    for (let i = 0; i < TWO; i++) for (let j = i; j < TWO && ok[j]; j++) {
      if (j - i + 1 < least) continue;
      then(Array.from({ length: j - i + 1 }, (_, x) => i + x), ranks.slice(i, j + 1).flatMap((l) => l.slice(0, k)));
    }
  };
  if (want("run")) runs("run", 1, 5, (_, c) => out.push(c));
  if (want("pairs")) runs("pairs", 2, 3, (_, c) => out.push(c));
  const attach = (type, body, c, k, pairs) => { if (!want(type)) return; const more = spare(ranks, body, k, pairs); if (more) out.push([...c, ...more]); };
  ranks.forEach((l, r) => { if (l.length > 2) { attach("threeone", [r], l.slice(0, 3), 1, false); attach("threetwo", [r], l.slice(0, 3), 1, true); } });
  if (!table || table.type.startsWith("plane")) runs("plane", 3, 2, (body, c) => {
    if (want("plane")) out.push(c);
    attach("planeones", body, c, body.length, false);
    attach("planetwos", body, c, body.length, true);
  });
  ranks.forEach((l, r) => {
    if (l.length < 4) return;
    out.push(l);
    const others = ranks.flatMap((x, q) => (q !== r && x.length ? [[x, q]] : [])).sort(([a, x], [b, y]) => (x >= TWO) - (y >= TWO) || a.length - b.length || x - y).filter(([, q], i, all) => q !== BIG || !all.some(([, z]) => z === SMALL));
    if (want("fourtwo") && others.length > 1) out.push([...l, others[0][0][0], others[1][0][0]]);
    attach("fourpairs", [r], l, 2, true);
  });
  if (ranks[SMALL].length && ranks[BIG].length) out.push([52, 53]);
  return out;
}
export function legal(s, hand) {
  const table = s.table?.kind ?? null;
  return plays(hand, table).filter((c) => against(kindsOf(c), table));
}
