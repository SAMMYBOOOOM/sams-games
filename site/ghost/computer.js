// The computer players of The 2 A.M. Ghost. Each is given only its own view (rules.js) and the night's list
// of what is in each picture, which everyone can see for themselves. What a picture says about a card is how
// many ideas they share, and rare ideas count for more.
import { STAGES, candidates as from, shown } from "./rules.js";

const known = new WeakMap(); // pack -> how much each idea is worth
function worth(pack) {
  if (known.has(pack)) return known.get(pack);
  const all = [...pack.pictures, ...pack.cases.flat()], count = {};
  for (const x of all) for (const t of Object.keys(x.tags)) count[t] = (count[t] ?? 0) + 1;
  const w = Object.fromEntries(Object.entries(count).map(([t, n]) => [t, Math.log((all.length + 1) / n)]));
  known.set(pack, w);
  return w;
}
// The ideas two things share, strongest first: [[idea, strength], ...]
export function shared(pack, a, b) {
  const w = worth(pack), out = [];
  for (const [t, x] of Object.entries(a.tags)) if (b.tags[t]) out.push([t, x * b.tags[t] * w[t]]);
  return out.sort((x, y) => y[1] - x[1]);
}
export const link = (pack, pic, card) => shared(pack, pack.pictures[pic], card).reduce((n, [, x]) => n + x, 0);
const chances = (scores, sharp) => { const most = Math.max(...scores), e = scores.map((s) => Math.exp((s - most) * sharp)), sum = e.reduce((a, b) => a + b, 0); return e.map((x) => x / sum); };
const SHARP = 0.9; // how far a stronger link counts as proof
const pick = (list, rnd) => list[Math.floor(rnd() * list.length)];

// How likely each card left to investigator i is, going by the dreams they have been sent.
export function reading(v, pack, i, extra = []) {
  const cards = from(v, i), pics = [...(v.dreams[i] ?? []).map((d) => d.pic), ...extra];
  return { cards, chance: chances(cards.map((c) => pics.reduce((n, x) => n + link(pack, x, pack.cases[v.stage[i]][c]), 0)), SHARP) };
}

// The move a computer makes now, or null. rnd() is a number from 0 to 1.
export function choose(v, pack, rnd = Math.random) {
  const i = v.you - 1;
  if (v.phase === "play") return v.you === 0 ? haunt(v, pack, rnd) : i >= 0 ? investigate(v, pack, i, rnd) : null;
  if (v.phase === "result") return v.went.includes(v.you) ? null : { act: "go" };
  if (v.phase === "accuse") return v.accused[i] === null ? { act: "accuse", who: suspect(v, pack, i, rnd) } : null;
  if (v.phase === "final") return v.you === 0 ? unmask(v, pack) : null;
  if (v.phase === "vote" && v.final.votes[i] === null) return { act: "vote", group: ballot(v, pack, i, rnd) };
  return null;
}

// --- The ghost ----------------------------------------------------------------------------------------------------
function haunt(v, pack, rnd) {
  const to = v.stage.map((s, i) => i).filter((i) => v.stage[i] < STAGES && !v.sent[i]);
  if (!to.length) return null;
  const plans = to.map((i) => plan(v, pack, i)).sort((a, b) => b.chance - a.chance), best = plans[0]; // whoever its hand suits best goes first
  const weak = best.chance < Math.min(0.6, 2 / best.cards);
  if (weak && v.swaps > 0) { // nothing fits, so change the pictures that help least
    const need = (x) => Math.max(...to.map((i) => link(pack, x, target(v, pack, i)))), old = [...v.hand].sort((a, b) => need(a) - need(b));
    return { act: "swap", pics: old.slice(0, 4) };
  }
  const glow = !v.touched && rnd() < 0.6 ? centre(pack, best.pics[0]) : null;
  return { act: "send", to: best.i, pics: best.pics, ...(glow && { glow }) };
}
const target = (v, pack, i) => pack.cases[v.stage[i]][v.secret[i][v.stage[i]]];
function centre(pack, pic) { const at = pack.pictures[pic].at; return at ? { pic, x: at[0], y: at[1] } : null; }
// The one to three pictures that best tell this investigator's card from the others.
function plan(v, pack, i) {
  const right = v.secret[i][v.stage[i]], pics = [];
  let chance = 0;
  while (pics.length < 3) {
    let best = null;
    for (const x of v.hand) {
      if (pics.includes(x)) continue;
      const r = reading(v, pack, i, [...pics, x]), c = r.chance[r.cards.indexOf(right)];
      if (!best || c > best.c) best = { x, c };
    }
    if (!best || (pics.length && best.c < chance + 0.05)) break;
    pics.push(best.x);
    chance = best.c;
  }
  return { i, pics, chance, cards: from(v, i).length };
}
function unmask(v, pack) {
  let best = null;
  const score = (x, g) => Math.max(...g.map((c, s) => link(pack, x, pack.cases[s][c]))); // nobody knows which of the three a picture means
  v.final.groups.forEach((g, at) => {
    const edge = v.hand.map((x) => [x, score(x, g) - Math.max(...v.final.groups.filter((o) => o !== g).map((o) => score(x, o)))]).sort((a, b) => b[1] - a[1]).slice(0, 3), sum = edge.reduce((n, [, e]) => n + e, 0) + 2 * edge[2][1]; // each has to work on its own
    if (!best || sum > best.sum) best = { at, sum, pics: edge.map(([x]) => x) };
  });
  return { act: "show", group: best.at, pics: best.pics };
}

// --- An investigator -------------------------------------------------------------------------------------------------
const wobble = (rnd, much) => (rnd() + rnd() - 1) * much; // they don't all see the same thing
const SLIPS = { easy: 0.5, normal: 0.9, hard: 1.3 };
function investigate(v, pack, i, rnd) {
  if (v.accomplice === i && !v.forge.done && v.forge.left && v.forge.hand.length && rnd() < 0.75) { const f = mislead(v, pack, i, rnd); if (f) return f; }
  if (v.stage[i] < STAGES && shown(v, i) && !v.ready[i]) {
    if (!v.guess[i].length || (v.event === "candles" && v.guess[i].length < 2 && from(v, i).length > 1)) {
      const r = reading(v, pack, i), order = r.cards.map((c, k) => [c, Math.log(r.chance[k] + 1e-6) + wobble(rnd, 2 * (SLIPS[v.level] ?? 1))]).filter(([c]) => !v.guess[i].includes(c)).sort((a, b) => b[1] - a[1]);
      return { act: "guess", card: order[0][0] };
    }
    return hunch(v, pack, i, rnd) ?? { act: "ready" };
  }
  return v.stage[i] >= STAGES ? hunch(v, pack, i, rnd) : null;
}
function hunch(v, pack, i, rnd) {
  if (!v.tokens[i]) return null;
  for (const to of v.stage.keys()) {
    if (to === i || v.stage[to] >= STAGES || !v.guess[to].length || to in v.hunch[i]) continue;
    const r = reading(v, pack, to), c = v.guess[to].reduce((n, x) => n + (r.chance[r.cards.indexOf(x)] ?? 0), 0);
    if (c > 0.6) return { act: "hunch", to, yes: true };
    if (c < 0.12) return { act: "hunch", to, yes: false };
  }
  return null;
}
// The accomplice's picture should point at a card, and away from the one their victim is leaning to. Whoever
// has the clearest dreams is worth misleading the most.
function mislead(v, pack, i, rnd) {
  const to = v.stage.map((_, j) => j).filter((j) => j !== i && v.stage[j] < STAGES && shown(v, j));
  if (!to.length) return null;
  const plans = to.map((who) => {
    const now = reading(v, pack, who), most = Math.max(...now.chance), top = now.cards[now.chance.indexOf(most)];
    const [pic, left] = v.forge.hand.map((x) => { const r = reading(v, pack, who, [x]); return [x, r.chance[r.cards.indexOf(top)]]; }).sort((a, b) => a[1] - b[1])[0];
    return { act: "forge", to: who, pic, worth: most - left + wobble(rnd, 0.3) };
  }).sort((a, b) => b.worth - a.worth);
  const { worth: _, ...best } = plans[0];
  return best;
}
function ballot(v, pack, i, rnd) {
  const score = v.final.groups.map((g) => v.final.pics.reduce((n, x) => n + Math.max(...g.map((c, s) => link(pack, x, pack.cases[s][c]))), 0) + wobble(rnd, 1));
  return score.indexOf(v.accomplice === i ? Math.min(...score) : Math.max(...score));
}
// Whoever chose badly when the pictures were clear looks suspicious. Often a computer isn't sure: -1.
function suspect(v, pack, i, rnd) {
  const others = v.stage.map((_, j) => j).filter((j) => j !== i);
  if (v.accomplice === i) return pick([-1, ...others], rnd);
  const odd = others.map((j) => v.album[j].reduce((n, page) => n + (page ? page.tries.filter((t) => !t.ok).length : 0), 0) + wobble(rnd, 1.5)), most = Math.max(...odd);
  return most > 1.5 && rnd() < 0.7 ? others[odd.indexOf(most)] : -1;
}

// Something for a computer to say about another investigator's dreams: the idea it sees, and the card it means.
export function remark(v, pack, to, rnd = Math.random) {
  const s = v.stage[to];
  if (s >= STAGES || !shown(v, to) || !v.dreams[to].length) return null;
  const r = reading(v, pack, to), order = r.cards.map((c, k) => [c, Math.log(r.chance[k] + 1e-6) + wobble(rnd, 1.6)]).sort((a, b) => b[1] - a[1]), card = order[0]?.[0];
  if (card === undefined) return null;
  const found = v.dreams[to].map((d) => shared(pack, pack.pictures[d.pic], pack.cases[s][card])[0]).filter(Boolean).sort((a, b) => b[1] - a[1])[0];
  return found ? { act: "say", words: [found[0], `#${s}:${card}`] } : null;
}
