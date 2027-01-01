// What the Big 2 and Dou Dizhu computer players share. They are given one player's view, never the
// other hands. "hard" deals the unseen cards out at random many times, plays each of its better ideas
// to the end, and keeps the one that does best on average.
//
// A game gives: legal(state, hand), apply(state, cards or null), rate(state, seat, hand, cards or null),
// how good a play looks without looking ahead, and deal(view, pack), one way the hands could be.
import { shuffled } from "./cards.js";

export function ideas(game, s, seat, hand) {
  const list = game.legal(s, hand).map((cards) => ({ cards, value: game.rate(s, seat, hand, cards) }));
  if (s.table) list.push({ cards: null, value: game.rate(s, seat, hand, null) });
  return list.sort((a, b) => b.value - a.value);
}
const quick = (game, s) => { const hand = s.hands[s.turn]; let best = null, top = -Infinity;
  for (const cards of game.legal(s, hand)) { const v = game.rate(s, s.turn, hand, cards); if (v > top) { top = v; best = cards; } }
  return s.table && game.rate(s, s.turn, hand, null) > top ? null : best; };
// s.hands is filled in only for the player whose view this is.
const known = (view) => ({ ...view, hands: view.counts.map((n, p) => (p === view.you ? view.hand : Array(n).fill(-1))) });

export function decide(game, view, level, ms = 900, random = Math.random) {
  const s = known(view), list = ideas(game, s, view.you, view.hand);
  if (list.length < 2) return list[0]?.cards ?? null;
  if (level === "easy") { // often plays what comes to hand
    const few = list.filter((x) => x.cards).sort((a, b) => a.cards.at(-1) - b.cards.at(-1)).slice(0, 4);
    return random() < 0.45 && few.length ? few[Math.floor(random() * few.length)].cards : list[Math.floor(random() * Math.min(2, list.length))].cards;
  }
  const out = list.find((x) => x.cards?.length === view.hand.length);
  if (out) return out.cards;
  if (level !== "hard") return list[0].cards;
  const top = list.slice(0, 9), pass = list.find((x) => !x.cards);
  if (pass && !top.includes(pass)) top.push(pass);
  const sums = top.map(() => 0), until = Date.now() + ms, size = game.size, seen = new Set([...view.hand, ...view.gone]);
  const unseen = shuffled(size).filter((c) => !seen.has(c));
  let rounds = 0;
  for (; rounds < 400 && Date.now() < until; rounds++) {
    for (let i = unseen.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [unseen[i], unseen[j]] = [unseen[j], unseen[i]]; }
    const hands = game.deal(view, unseen);
    top.forEach((x, i) => {
      const t = { ...s, hands: hands.map((h) => h), acts: [...s.acts], gone: [], tricks: s.tricks && [...s.tricks] };
      game.apply(t, x.cards);
      for (let n = 0; t.winner === null && n < 200; n++) game.apply(t, quick(game, t));
      sums[i] += t.points?.[view.you] ?? 0;
    });
  }
  let best = 0;
  sums.forEach((v, i) => { if (v > sums[best]) best = i; });
  return rounds ? top[best].cards : list[0].cards;
}
// Hands out the unseen cards, as many to each player as they hold.
export function handOut(view, unseen, fixed = []) {
  let at = 0;
  const free = unseen.filter((c) => !fixed.includes(c));
  return view.counts.map((n, p) => {
    if (p === view.you) return view.hand;
    const own = p === view.landlord ? fixed : [];
    const hand = [...own, ...free.slice(at, at + n - own.length)];
    at += n - own.length;
    return hand.sort((a, b) => a - b);
  });
}
