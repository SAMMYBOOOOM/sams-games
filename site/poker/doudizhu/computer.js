// The Dou Dizhu computer player: how good a hand, a bid and a play look. ../think.js does the rest.
import { rankOf } from "../cards.js";
import { decide, handOut, ideas } from "../think.js";
import * as rules from "./rules.js";

// The cost of getting rid of a hand: about one for each play it takes, less for plays that are likely to win
// the trick, since those bring the lead back. Worked out from how many there are of each rank.
const SINGLE = [1.05, 1.04, 1.03, 1.02, 1.01, 1, 1, 0.98, 0.95, 0.9, 0.85, 0.7, 0.4, 0.15, 0], BOMB = -0.5, ROCKET = -0.6;
const PAIR = [1.03, 1.02, 1.01, 1, 1, 1, 1, 0.95, 0.9, 0.85, 0.75, 0.55, 0.15], THREE = PAIR.map((x) => x - 0.15);
const known = new Map();
function loose(n) {
  let sum = 0, threes = 0;
  const small = [];
  for (let r = 0; r < 13; r++) {
    if (n[r] === 1) small.push(SINGLE[r]);
    else if (n[r] === 2) small.push(PAIR[r]);
    else if (n[r] === 3) { sum += THREE[r]; threes++; }
    else if (n[r] === 4) sum += BOMB;
  }
  if (n[13] && n[14]) sum += ROCKET;
  else if (n[13]) small.push(SINGLE[13]);
  else if (n[14]) small.push(SINGLE[14]);
  small.sort((a, b) => b - a); // the worst go along with the triplets
  for (let i = threes; i < small.length; i++) sum += small[i];
  return sum;
}
function costOf(n, from = 0) {
  let key = from;
  for (const x of n) key = key * 5 + x;
  let best = known.get(key);
  if (best !== undefined) return best;
  best = loose(n);
  // Take out a run, a run of pairs, or a run of triplets, and see whether what is left is easier.
  for (const [k, least, price] of [[1, 5, 0.9], [2, 3, 0.8], [3, 2, 0.5]]) for (let i = from; i <= 12 - least; i++) {
    let j = i;
    while (j < 12 && n[j] >= k) j++;
    for (let end = i + least; end <= j; end++) {
      for (let r = i; r < end; r++) n[r] -= k;
      // A run of triplets takes as many single cards along: count that as cheaper.
      best = Math.min(best, (k === 3 ? price - 0.6 * (end - i) : price) + costOf(n, k === 1 ? i : 0));
      for (let r = i; r < end; r++) n[r] += k;
    }
  }
  if (known.size > 200000) known.clear();
  known.set(key, best);
  return best;
}
const counts = (hand) => { const n = Array(15).fill(0); for (const c of hand) n[rankOf(c)]++; return n; };
const cost = (hand) => costOf(counts(hand));

function rate(s, seat, hand, cards) {
  const boss = s.landlord, mate = seat === boss ? null : 3 - seat - boss, next = (seat + 1) % 3;
  const foes = seat === boss ? [0, 1, 2].filter((p) => p !== seat) : [boss], least = Math.min(...foes.map((p) => s.hands[p].length));
  const friendly = s.table && s.table.by === mate;
  if (!cards) return -cost(hand) + (friendly ? 0.9 : least > 7 ? 0.25 : least > 3 ? 0.05 : -0.3);
  if (cards.length === hand.length) return 100;
  const n = counts(hand), type = rules.kindsOf(cards)[0].type, rank = rankOf(cards[0]);
  for (const c of cards) n[rankOf(c)]--;
  let value = -costOf(n);
  if (type === "bomb" || type === "rocket") value -= least > 5 && hand.length > 8 ? 0.9 : 0.2; // keep it for when it matters
  if (friendly && (rank > 8 || cards.length > 2)) value -= 1;
  if (!s.table) value += cards.length * 0.04 - rank * 0.03;
  // Someone about to go out: keep them from it, or help if it is the partner.
  if (foes.some((p) => s.hands[p].length === cards.length && cards.length < 3)) value += rank * 0.12 - (s.table ? 1 : 2.4);
  if (next === mate && s.hands[mate].length === cards.length && cards.length < 3 && !s.table) value += 1.5 - rank * 0.1;
  return value;
}
// How much a landlord's hand is worth, counting on a little help from the three hidden cards.
export function strength(hand) {
  const n = counts(hand);
  return n[14] * 2 + n[13] * 1.5 + n[12] * 1.1 + n[11] * 0.35 + n.filter((x) => x === 4).length * 1.6 + (7.2 - cost(hand)) * 0.9;
}
function bid(view, level) {
  const s = strength(view.hand) + (level === "easy" ? Math.random() * 3 - 1.5 : 0), want = s > 5.2 ? 3 : s > 4.2 ? 2 : s > 3.4 ? 1 : 0;
  return { bid: want > view.bid ? want : 0 };
}
const game = { ...rules, size: 54, rate, deal: (view, unseen) => handOut(view, unseen, view.you === view.landlord ? [] : view.bottom.filter((c) => unseen.includes(c))) };
export function choose(view, level, ms) {
  if (view.phase === "bid") return bid(view, level);
  const cards = decide(game, view, level, ms);
  return cards ? { cards } : { pass: true };
}
// Plays to suggest, best first.
export const hints = (view) => ideas(game, { ...view, hands: view.counts.map((length) => ({ length })) }, view.you, view.hand).filter((x) => x.cards).map((x) => x.cards);
