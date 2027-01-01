// The Big 2 computer player: how good a hand and a play look. ../think.js does the rest.
import { decide, handOut, ideas } from "../think.js";
import * as rules from "./rules.js";

// The cost of getting rid of a hand: about one for each play it takes, less for plays that are likely to win
// the trick, since those bring the lead back.
const SINGLE = (c) => (c >= 48 ? [0.45, 0.35, 0.2, 0][c - 48] : c >= 44 ? 0.75 : c >= 40 ? 0.9 : 1 + (28 - c) * 0.004);
const PAIR = (r) => (r === 12 ? 0.25 : r === 11 ? 0.65 : r > 8 ? 0.85 : 1 + (6 - r) * 0.015), THREE = (r) => (r > 9 ? 0.4 : 0.75);
const known = new Map();
function loose(hand) {
  let cost = 0;
  for (let i = 0; i < hand.length;) {
    let j = i + 1;
    while (j < hand.length && hand[j] >> 2 === hand[i] >> 2) j++;
    const r = hand[i] >> 2, n = j - i;
    cost += n === 1 ? SINGLE(hand[i]) : n === 2 ? Math.min(PAIR(r), SINGLE(hand[i]) + SINGLE(hand[i + 1])) : n === 3 ? THREE(r) : THREE(r) + SINGLE(hand[i + 3]);
    i = j;
  }
  return cost;
}
const FIVE = { straight: 0.85, flush: 0.7, full: 0.5, four: 0.1, straightflush: 0 };
function cost(hand) {
  if (!hand.length) return 0;
  const key = hand.join();
  let best = known.get(key);
  if (best !== undefined) return best;
  best = loose(hand);
  if (hand.length > 4) for (const five of rules.fives(hand)) {
    const left = hand.filter((c) => !five.includes(c));
    best = Math.min(best, FIVE[rules.kindOf(five).type] + (left.length > 4 ? loose(left) : cost(left)));
  }
  if (known.size > 60000) known.clear();
  known.set(key, best);
  return best;
}
function rate(s, seat, hand, cards) {
  const next = s.hands[(seat + 1) % 4].length, least = Math.min(...s.hands.map((h, p) => (p === seat ? 13 : h.length)));
  if (!cards) return -cost(hand) + (least > 5 ? 0.3 : least > 2 ? 0.1 : -0.15);
  if (cards.length === hand.length) return 100;
  const left = hand.filter((c) => !cards.includes(c));
  let value = -cost(left);
  if (!s.table) value += cards.length * 0.06 - cards.at(-1) * 0.004;
  if (next === 1 && cards.length === 1) value += cards[0] * 0.05 - (s.table ? 1 : 3); // don't let them go out
  return value;
}
const game = { ...rules, size: 52, rate, deal: handOut };
export const choose = (view, level, ms) => { const cards = decide(game, view, level, ms); return cards ? { cards } : { pass: true }; };
// Plays to suggest, best first.
export const hints = (view) => ideas(game, { ...view, hands: view.counts.map((length) => ({ length })) }, view.you, view.hand).filter((x) => x.cards).map((x) => x.cards);
