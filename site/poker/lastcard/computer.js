// The Last Card computer player. It is given only its own view, never another hand.
import * as rules from "./rules.js";

const { colourOf, drawsOf, faceOf, isWild } = rules;
const HABITS = { // how often each level says "Last card!", catches others, and jumps in
  easy: { call: 0.7, catch: 0.12, jump: 0.35 }, medium: { call: 0.9, catch: 0.3, jump: 0.7 }, hard: { call: 1, catch: 0.6, jump: 1 },
};
const count = (hand, colour) => hand.filter((c) => colourOf(c) === colour).length;
const rivals = (g) => rules.alive(g).filter((p) => !rules.sameSide(g, p, g.you));

function colourFor(g, left, hard) {
  const next = rules.after(g, g.you), worry = hard && !rules.sameSide(g, next, g.you) && g.counts[next] < 4;
  return [0, 1, 2, 3].map((k) => [count(left, k) + (worry && g.lacks[next] === k ? 2 : 0) + Math.random() * 0.1, k]).sort((a, b) => b[0] - a[0])[0][1];
}
// What matters when choosing a card. Hard's numbers were found by playing many thousands of rounds.
export const WEIGHTS = {
  medium: { colour: 0.6, worth: 0.04, keep: 5, wild: 1.5, draw: 0.8, drawClose: 2, skip: 0.5, skipClose: 1.6, back: 0, throws: 2, hands: 1.3, lacks: 0, lacksClose: 0, stay: -4.5 },
  hard: { colour: 0.35, worth: 0, keep: 8, wild: 1.5, draw: 0, drawClose: 2, skip: 0.5, skipClose: 1.6, back: 0.2, throws: 2, hands: 2.5, lacks: 0.6, lacksClose: 1, stay: -4.5 },
};
WEIGHTS.easy = WEIGHTS.medium;
// How good it looks to play this card. Higher is better.
function rate(g, c, w) {
  const face = faceOf(c), left = g.hand.filter((x) => x !== c && !(face === rules.ALL && colourOf(x) === colourOf(c)));
  if (!left.length) return 100;
  const next = rules.after(g, g.you), foe = !rules.sameSide(g, next, g.you), close = foe ? Math.max(0, 4 - g.counts[next]) : 0, least = Math.min(...rivals(g).map((p) => g.counts[p]));
  const colour = isWild(c) ? Math.max(...[0, 1, 2, 3].map((k) => count(left, k))) : count(left, colourOf(c));
  let value = colour * w.colour + rules.worth(c) * w.worth;
  if (isWild(c)) value -= left.length > 2 && least > 2 ? w.keep : w.wild; // worth keeping
  if (drawsOf(c)) value += foe ? w.draw + close * w.drawClose : -2;
  else if ([rules.SKIP, rules.SKIP_ALL].includes(face) || (face === rules.REVERSE && rules.alive(g).length === 2)) value += foe ? w.skip + close * w.skipClose : -1;
  else if (face === rules.REVERSE) value += Math.max(-3, Math.min(3, g.counts[rules.after(g, g.you, -g.dir)] - g.counts[next])) * w.back * (1 + close);
  if (face === rules.ALL) value += (g.hand.length - left.length - 1) * w.throws;
  if (rules.bluffs(g, g.hand, c)) value -= 8;
  if (rules.needsPlayer(g, g.hand, c)) value += Math.min(left.length - least, 12) * w.hands;
  else if (face === 0 && g.options.seven) value += (left.length - g.counts[rules.after(g, g.you, -g.dir)]) * w.hands;
  else if (face === rules.SHUFFLE) value += (left.length - (g.counts.reduce((a, b) => a + b) - 1) / rules.alive(g).length) * w.hands;
  if (foe && g.lacks[next] !== null && !isWild(c) && colourOf(c) === g.lacks[next]) value += w.lacks + close * w.lacksClose;
  return value;
}
function playing(g, c, level) {
  const left = g.hand.filter((x) => x !== c), foes = rivals(g).sort((a, b) => g.counts[a] - g.counts[b]);
  return { act: "play", card: c, ...(isWild(c) && { colour: colourFor(g, left, level === "hard") }), ...(rules.needsPlayer(g, g.hand, c) && { to: foes[0] }), call: Math.random() < HABITS[level].call };
}
// What to do now, or null for nothing. The player whose turn it is always does something.
export function choose(g) {
  const { level } = g.options, habit = HABITS[level], w = WEIGHTS[level], chance = (x) => Math.random() < x;
  if (g.phase !== "play" || g.out[g.you]) return null;
  if (g.risk === g.you && chance(habit.call / 2)) return { act: "call" };
  if (g.risk !== null && !rules.sameSide(g, g.risk, g.you) && chance(habit.catch)) return { act: "catch" };
  if (g.turn !== g.you) {
    const [same] = rules.jumps(g, g.hand);
    return same !== undefined && chance(habit.jump) && (level === "easy" || rate(g, same, w) > 0) ? playing(g, same, level) : null;
  }
  const list = rules.legal(g, g.hand);
  if (g.pending) {
    if (list.length) return playing(g, list.sort((a, b) => drawsOf(a) - drawsOf(b))[0], level); // pass it on, as cheaply as possible
    const many = g.counts[g.pending.by];
    return rules.mayChallenge(g) && chance(level === "easy" ? 0.15 : many > 9 ? 0.6 : many > 5 ? 0.3 : 0.05) ? { act: "challenge" } : { act: "draw" };
  }
  const draw = g.drawn !== null ? { act: "keep" } : { act: "draw" }, stay = g.drawn !== null ? !g.options.must || rules.bluffs(g, g.hand, g.drawn) : rules.mayDraw(g, g.hand);
  if (!list.length) return draw;
  if (level === "easy" && chance(0.9)) {
    const fair = list.filter((c) => !rules.bluffs(g, g.hand, c));
    if (fair.length) return playing(g, fair[Math.floor(Math.random() * fair.length)], level);
  }
  const [best] = list.map((c) => [rate(g, c, w), c]).sort((a, b) => b[0] - a[0]);
  return stay && best[0] < w.stay ? draw : playing(g, best[1], level);
}
