// The Safecrackers computer teammates. They are given one player's view, never the other hands, and read
// the others' chips as a person would: someone who took a high chip probably has good cards.
import { GUESS_CARD, JACK, isFace, kindOf, locked, score, sumOf, valueOf } from "./rules.js";

const POOL = 130, ENDINGS = 16;
// Roughly how good cards are before anything is in the middle.
function opening(hand) {
  let best = 0;
  for (let i = 0; i < hand.length; i++) for (let j = i + 1; j < hand.length; j++) {
    const [a, b] = [valueOf(hand[i]), valueOf(hand[j])].sort((x, y) => y - x), gap = a - b;
    best = Math.max(best, a === b ? 17 + a * 1.6 : a + b * 0.55 + (hand[i] % 4 === hand[j] % 4 ? 1.3 : 0) + (gap < 5 ? (5 - gap) * 0.25 : 0));
  }
  return best;
}
const pick = (from, n, random) => { const a = [...from]; for (let i = 0; i < n; i++) { const j = i + Math.floor(random() * (a.length - i)); [a[i], a[j]] = [a[j], a[i]]; } return a.slice(0, n); };
// Where each of these numbers stands among the others: 0 lowest, 1 highest.
function places(list) {
  const sorted = [...list].sort((a, b) => a - b), at = new Map();
  sorted.forEach((v, i) => { const old = at.get(v); if (old) old[1] = i; else at.set(v, [i, i]); });
  return list.map((v) => { const [a, b] = at.get(v); return (a + b) / 2 / Math.max(1, list.length - 1); });
}
// How likely this player is to beat each of the others, and the hands each of them may have.
function read(view, random) {
  const { you, n, board, round, hand } = view, known = new Set([...hand, ...board, ...(view.before ?? []), ...(view.hands?.flat().filter((c) => c !== null) ?? [])]), free = [];
  if (view.seen?.card !== undefined) known.add(view.seen.card);
  for (let c = 0; c < 52; c++) if (!known.has(c)) free.push(c);
  const beat = Array(n).fill(0), hands = Array(n).fill(null);
  const pools = new Map();
  const poolOf = (size, jack) => {
    const key = size + (jack ? "j" : "");
    if (pools.has(key)) return pools.get(key);
    const list = Array.from({ length: POOL }, () => [...(jack ? [JACK] : []), ...pick(free, size - (jack ? 1 : 0), random)]), stands = [];
    stands[0] = places(list.map(opening));
    let wins = null;
    for (let r = 1; r <= round; r++) {
      const shown = board.slice(0, r + 2), sum = Array(POOL).fill(0), ends = shown.length === 5 ? 1 : ENDINGS;
      for (let e = 0; e < ends; e++) { const full = [...shown, ...pick(free, 5 - shown.length, random)]; places(list.map((h) => score([...h, ...full]))).forEach((p, i) => { sum[i] += p / ends; }); }
      stands[r] = sum;
    }
    pools.set(key, { list, stands, get wins() { return (wins ??= chances(view, list, free, random)); } });
    return pools.get(key);
  };
  for (let j = 0; j < n; j++) {
    if (j === you) continue;
    const { list, stands, wins } = poolOf(view.sizes[j], view.jack === j);
    const weights = list.map((h, i) => {
      let w = 1e-9, off = 0;
      for (let r = 0; r <= round; r++) {
        const star = view.chips[r]?.[j];
        if (!star || (r === 0 && view.redrawn === j)) continue;
        const wide = r === round ? 0.3 : r === 0 ? 0.34 : 0.24;
        off += ((stands[r][i] - (star - 0.5) / n) / wide) ** 2 / 2;
      }
      for (const t of view.told) {
        if (t.by !== j || (t.round === 0 && view.redrawn === j)) continue;
        const real = t.kind === "faces" ? h.filter(isFace).length : t.kind === "sum" ? sumOf(h) : t.kind === "count" ? h.filter((c) => valueOf(c) === t.value).length : kindOf(score([...h, ...board.slice(0, t.round ? t.round + 2 : 0)]));
        if (real !== t.n) off += 4;
      }
      w += Math.exp(-off);
      return w;
    });
    const all = weights.reduce((a, b) => a + b);
    let p = 0;
    weights.forEach((w, i) => { p += w * (view.muscle === null ? wins.any[i] : view.muscle === you ? wins.mine[i] : view.muscle === j ? wins.theirs[i] : wins.any[i]); });
    beat[j] = p / all;
    hands[j] = { list, weights, all };
  }
  return { beat, hands, place: beat.reduce((a, b) => a + b, 0) + 1 };
}
// Against each of these hands, how often this player's ends up better. Ties count as half.
function chances(view, list, free, random) {
  const { board, hand } = view, ends = board.length === 5 ? 1 : ENDINGS * 2, out = { any: Array(list.length).fill(0), mine: Array(list.length).fill(0), theirs: Array(list.length).fill(0) };
  for (let e = 0; e < ends; e++) {
    const full = [...board, ...pick(free, 5 - board.length, random)], own = score([...hand, ...full]), kind = kindOf(own);
    list.forEach((h, i) => {
      const v = score([...h, ...full]), k = kindOf(v);
      out.any[i] += (own > v ? 1 : own === v ? 0.5 : 0) / ends;
      out.mine[i] += (kind >= k ? 1 : 0) / ends;
      out.theirs[i] += (kind > k ? 1 : 0) / ends;
    });
  }
  return out;
}
const best = (list, rate) => list.reduce((a, b) => (rate(b) > rate(a) ? b : a));

// What this player does now, or null to wait.
export function choose(view, random = Math.random) {
  const { you, n, round, phase, pending, hand } = view;
  if (phase === "guess") {
    const g = view.guess;
    if (you === g.top) return null;
    if (g.last !== null) return g.votes[you] === g.last ? null : { act: "guess", value: g.last }; // go along with the others
    const { list, weights } = read(view, random).hands[g.top], votes = Array(13).fill(0);
    list.forEach((h, i) => { for (const v of g.kind === GUESS_CARD ? new Set(h.map(valueOf)) : [kindOf(score([...h, ...view.board]))]) votes[v] += weights[i]; });
    return { act: "guess", value: votes.indexOf(Math.max(...votes)) };
  }
  if (phase !== "chips") return null;
  if (pending) {
    if (!pending.who.includes(you)) return null;
    const own = hand.filter((c) => c !== JACK), without = (c) => { const rest = hand.filter((x) => x !== c); return view.board.length ? score([...rest, ...view.board]) : opening(rest); };
    return { act: "card", card: pending.kind === "show" ? best(own, valueOf) : best(own, pending.kind === "pass" ? (c) => -valueOf(c) : without) };
  }
  if (view.plan) return view.plan.yes.includes(you) ? null : { act: "agree" };
  const chips = view.chips[round], mine = chips[you], everyone = !chips.includes(0);
  if (mine && locked(view, mine)) return everyone && !view.ready[you] ? { act: "ready", round } : null;
  if (everyone && view.ready[you]) return null;
  const { beat, place } = read(view, random), sure = round === 3 ? 0.62 : 0.7, may = view.swaps[you] < (round === 3 ? 3 : 2);
  const take = (star) => ({ act: "take", star, round });
  if (!mine) {
    const free = Array.from({ length: n }, (_, i) => i + 1).filter((s) => !chips.includes(s)), near = best(free, (s) => -Math.abs(s - place)), want = Math.max(1, Math.min(n, Math.round(place))), holder = chips.indexOf(want);
    if (want !== near && holder >= 0 && may && !locked(view, want) && (want > near ? beat[holder] > sure : beat[holder] < 1 - sure)) return take(want);
    return take(near);
  }
  // Someone with a higher chip and probably a weaker hand, or the other way round
  if (may) {
    const wrong = chips.map((star, j) => ({ star, by: j === you || !star || locked(view, star) ? 0 : star > mine ? beat[j] : 1 - beat[j] })).filter((x) => x.by > sure);
    if (wrong.length) return take(best(wrong, (x) => x.by).star);
  }
  return everyone ? { act: "ready", round } : null;
}
