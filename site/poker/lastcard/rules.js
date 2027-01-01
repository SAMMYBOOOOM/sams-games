// Last Card: a fan version of UNO, with the usual house rules as options. Used by the page, the computer
// player and the room server.
//
// A card is a number: its kind, plus 100 for each further copy. Kinds 0 to 79 are 20 for each colour (red,
// yellow, green, blue), with the number 0 to 9 or one of the faces below. From 80 they are wild.
import { shuffled } from "../cards.js";

export const MIN = 2, MAX = 10, TURNS = true; // TURNS: people can be given a time limit
export const SKIP = 10, REVERSE = 11, TWO = 12, SKIP_ALL = 13, ALL = 14, WILD = 80, FOUR = 81, SHUFFLE = 82, SWAP = 83, SIX = 84, TEN = 85;
export const LONG = 150; // turns for each player, after which the lowest hand wins: some mixes of rules could go on for ever
export const MERCY = 25; // with the mercy rule, this many cards and you are out
const DRAWS = { [TWO]: 2, [FOUR]: 4, [SIX]: 6, [TEN]: 10 };

export const kindOf = (c) => c % 100, isWild = (c) => kindOf(c) >= WILD;
export const colourOf = (c) => (isWild(c) ? null : Math.floor(kindOf(c) / 20)), faceOf = (c) => (isWild(c) ? kindOf(c) : kindOf(c) % 20);
export const drawsOf = (c) => DRAWS[faceOf(c)] ?? 0;
export const worth = (c) => (isWild(c) ? 50 : faceOf(c) < 10 ? faceOf(c) : 20);
const total = (hand) => hand.reduce((n, c) => n + worth(c), 0);
export const sorted = (hand) => [...hand].sort((a, b) => kindOf(a) - kindOf(b) || a - b);

// Every choice, with the usual one first.
export const OPTIONS = {
  level: ["medium", "easy", "hard"], goal: ["one", "200", "500", "low"], deck: ["classic", "extra", "merciless"], hand: [7, 5, 10], stack: ["no", "same", "any"], call: [2, 4, 0],
  challenge: [true, false], jump: [false, true], seven: [false, true], until: [false, true], must: [false, true], plain: [false, true], mercy: [false, true], teams: [false, true],
};
const DEFAULTS = Object.fromEntries(Object.entries(OPTIONS).map(([k, list]) => [k, list[0]]));
export const clean = (wanted, from = DEFAULTS) => Object.fromEntries(Object.entries(OPTIONS).map(([k, list]) => [k, list.includes(wanted?.[k]) ? wanted[k] : from[k]]));
// Ready-made sets of rules. They leave the level, the scoring and the partners alone.
const APART = ["level", "goal", "teams"];
export const PRESETS = { classic: {}, quick: { hand: 5, until: true, must: true }, party: { deck: "extra", stack: "any", jump: true, seven: true, until: true }, merciless: { deck: "merciless", stack: "any", challenge: false, seven: true, until: true, must: true, mercy: true } };
export const preset = (name, o) => ({ ...clean(PRESETS[name]), ...Object.fromEntries(APART.map((k) => [k, o[k]])) });
export const presetOf = (o) => Object.keys(PRESETS).find((name) => Object.entries(preset(name, o)).every(([k, v]) => o[k] === v)) ?? null;

export function pack(deck, copies = 1) {
  const count = {}, out = [], add = (kind, n) => { for (let i = 0; i < n * copies; i++) out.push(kind + 100 * (count[kind] = (count[kind] ?? -1) + 1)); };
  for (let colour = 0; colour < 4; colour++) {
    add(colour * 20, 1);
    for (let face = 1; face <= TWO; face++) add(colour * 20 + face, 2);
    if (deck !== "classic") for (const face of [SKIP_ALL, ALL]) add(colour * 20 + face, deck === "extra" ? 1 : 2);
  }
  for (const kind of [WILD, FOUR, ...(deck === "merciless" ? [SIX, TEN] : [])]) add(kind, 4);
  if (deck === "extra") for (const kind of [SHUFFLE, SWAP]) add(kind, 2);
  return out;
}
const mixed = (cards) => shuffled(cards.length).map((i) => cards[i]);

// --- A game ------------------------------------------------------------------------------------------------
// risk: who has one card, hasn't said so, and can be caught. pending: cards the next player must take.
// did: what last happened to each player. news: the last thing worth telling everyone.
// fx: what the last action set off, in order, for the page to act out. Its id goes up with every action.
export function newGame(n, options) {
  const s = { n, options: clean(options), round: 0, moves: 0, first: shuffled(n)[0], score: Array(n).fill(0), over: null, fx: { id: 0, list: [] } };
  deal(s);
  return s;
}
function deal(s) {
  const { n, options } = s, cards = mixed(pack(options.deck, n * options.hand > 70 ? 2 : 1)), blank = (v) => Array(n).fill(v);
  s.round++;
  s.began = ++s.moves;
  if (s.round > 1) s.first = (s.first + 1) % n;
  const hands = Array.from({ length: n }, () => cards.splice(0, options.hand)), at = cards.findIndex((c) => !isWild(c) && faceOf(c) < 10), [top] = cards.splice(at, 1); // always starts from a number
  Object.assign(s, { phase: "play", hands, deck: cards, pile: [top], top, colour: colourOf(top), by: null, dir: 1, turn: s.first, pending: null, drawn: null, risk: null, said: blank(false), out: blank(false), owed: blank(0), lacks: blank(null), did: blank(null), news: null, stuck: 0, winner: null, points: null });
}
const teams = (s) => s.options.teams && s.n === 4;
export const sameSide = (s, a, b) => a === b || (teams(s) && a % 2 === b % 2);
export const alive = (s) => s.out.map((_, p) => p).filter((p) => !s.out[p]);
export function after(s, p, dir = s.dir) {
  do p = (p + dir + s.n) % s.n; while (s.out[p]);
  return p;
}

// --- What may be played ------------------------------------------------------------------------------------
const fits = (s, c) => isWild(c) || colourOf(c) === s.colour || (!isWild(s.top) && faceOf(c) === faceOf(s.top));
const empties = (hand, c) => hand.length === 1 || (faceOf(c) === ALL && hand.every((x) => colourOf(x) === colourOf(c)));
const mayEnd = (s, hand, c) => !s.options.plain || !empties(hand, c) || (!isWild(c) && faceOf(c) < 10);
const stacks = (s, c) => drawsOf(c) > 0 && (s.options.stack === "any" || (s.options.stack === "same" && faceOf(c) === faceOf(s.top)));
export const bluffs = (s, hand, c) => kindOf(c) === FOUR && s.options.challenge && !s.pending && hand.some((x) => colourOf(x) === s.colour);
// For whoever's turn it is
export const legal = (s, hand) => hand.filter((c) => (s.drawn === null || c === s.drawn) && (s.pending ? stacks(s, c) : fits(s, c)) && mayEnd(s, hand, c));
// For everyone else: exactly the same card
export const jumps = (s, hand) => (s.options.jump && !s.pending && s.phase === "play" ? hand.filter((c) => !isWild(c) && kindOf(c) === kindOf(s.top) && mayEnd(s, hand, c)) : []);
export const mayDraw = (s, hand) => !!s.pending || !s.options.must || !legal(s, hand).some((c) => !bluffs(s, hand, c));
export const mayChallenge = (s) => !!s.pending?.open;
export const needsPlayer = (s, hand, c) => (faceOf(c) === SWAP || (s.options.seven && faceOf(c) === 7)) && !empties(hand, c);

// --- Playing ------------------------------------------------------------------------------------------------
const show = (s, t, more = {}) => { s.fx.list.push({ t, ...more }); };
const tell = (s, t, p, more = {}) => { s.news = { t, p, at: s.moves, ...more }; };
function give(s, p, n) { // returns how many there were to give
  let got = 0;
  for (; got < n; got++) {
    if (!s.deck.length) s.deck = mixed(s.pile.splice(0, s.pile.length - 1));
    if (!s.deck.length) break;
    s.hands[p].push(s.deck.pop());
    if (s.options.mercy && s.hands[p].length >= MERCY) { got++; drop(s, p); break; }
  }
  s.said[p] = false;
  return got;
}
function drop(s, p) { // the mercy rule
  s.out[p] = true;
  s.owed[p] = total(s.hands[p]);
  s.deck = mixed([...s.deck, ...s.hands[p]]);
  s.hands[p] = [];
  s.did[p] = null;
  tell(s, "out", p);
  show(s, "out", { p });
  const left = alive(s);
  if (left.every((x) => sameSide(s, x, left[0]))) finish(s, left[0]);
}
function goTo(s, p) {
  if (s.phase !== "play") return;
  s.turn = p;
  s.drawn = null;
  s.did[p] = null;
}
function take(s, p, n) { // takes cards and misses the turn
  const from = s.fx.list.length, got = give(s, p, n);
  s.fx.list.splice(from, 0, { t: "take", to: p, n: got }); // before they drop out
  if (!s.out[p]) s.did[p] = { t: "took", n: got };
  s.pending = null;
  goTo(s, after(s, p));
}
function finish(s, w) {
  const { goal } = s.options, hands = s.hands.map((h, p) => total(h) + s.owed[p]), wins = (p) => sameSide(s, p, w);
  const side = hands.map((_, p) => hands.reduce((n, v, q) => n + (sameSide(s, p, q) ? v : 0), 0)), lost = hands.reduce((n, v, p) => n + (wins(p) ? 0 : v), 0);
  Object.assign(s, { phase: "done", winner: w, pending: null, drawn: null, risk: null });
  s.points = hands.map((_, p) => (goal === "low" ? (wins(p) ? 0 : side[p]) : wins(p) ? (goal === "one" ? 1 : lost) : 0));
  s.score = s.score.map((n, p) => n + s.points[p]);
  const limit = goal === "one" ? Infinity : goal === "low" ? 200 : +goal;
  if (Math.max(...s.score) < limit) return;
  const best = goal === "low" ? Math.min(...s.score) : Math.max(...s.score);
  s.over = s.score.flatMap((n, p) => (n === best ? [p] : []));
}
const lowest = (s) => alive(s).sort((a, b) => total(s.hands[a]) - total(s.hands[b]))[0];
const turned = (s) => { s.moves++; s.risk = null; if (s.news && s.moves - s.news.at > 3) s.news = null; };

function play(s, p, m) {
  const hand = s.hands[p], c = m.card;
  if (!hand.includes(c) || !(s.turn === p ? legal(s, hand) : jumps(s, hand)).includes(c)) return false;
  if (isWild(c) && !(Number.isInteger(m.colour) && m.colour >= 0 && m.colour < 4)) return false;
  const others = alive(s).filter((x) => x !== p), to = needsPlayer(s, hand, c) ? (others.length === 1 ? others[0] : m.to) : null, face = faceOf(c);
  if (to !== null && !others.includes(to)) return false;
  const open = kindOf(c) === FOUR && s.options.challenge && !s.pending, bluff = bluffs(s, hand, c), jumped = s.turn !== p, was = s.colour;
  turned(s);
  goTo(s, p);
  if (jumped) { tell(s, "jumped", p); show(s, "jump", { p }); }
  const gone = face === ALL ? hand.filter((x) => x !== c && colourOf(x) === colourOf(c)) : [];
  s.hands[p] = hand.filter((x) => x !== c && !gone.includes(x));
  s.pile.push(...gone, c);
  Object.assign(s, { top: c, by: p, colour: isWild(c) ? m.colour : colourOf(c), stuck: 0 });
  if (gone.length) { tell(s, "threw", p, { n: gone.length }); show(s, "threw", { p, n: gone.length }); }
  const draws = drawsOf(c);
  if (draws) s.pending = { n: (s.pending?.n ?? 0) + draws, by: p, open, bluff, was };
  const next = after(s, p);
  if (draws) show(s, "plus", { n: s.pending.n, to: next, ...(isWild(c) && { colour: m.colour }) });
  else if (isWild(c)) show(s, "colour", { colour: m.colour });
  if (!s.hands[p].length) { // the next player still takes their cards, and they count
    if (draws) give(s, next, s.pending.n);
    if (s.phase === "play") finish(s, p);
    return true;
  }
  let moved = false;
  if (to !== null) {
    [s.hands[p], s.hands[to]] = [s.hands[to], s.hands[p]];
    moved = true;
    tell(s, "swapped", p, { to });
    show(s, "swap", { p, to });
  } else if (face === 0 && s.options.seven) {
    const order = alive(s), old = order.map((x) => s.hands[x]);
    order.forEach((x, i) => { s.hands[after(s, x)] = old[i]; });
    moved = true;
    tell(s, "rotated", p);
    show(s, "rotate", { dir: s.dir });
  } else if (face === SHUFFLE) {
    const cards = mixed(s.hands.flat()), order = alive(s);
    for (const x of order) s.hands[x] = [];
    for (let x = next; cards.length; x = after(s, x)) s.hands[x].push(cards.pop());
    moved = true;
    tell(s, "shuffled", p);
    show(s, "shuffle");
  }
  if (moved) { s.said = s.hands.map((h) => h.length === 1); s.lacks.fill(null); s.did.fill(null); }
  else if (s.hands[p].length === 1) { s.said[p] = m.call === true || !s.options.call; if (!s.said[p]) s.risk = p; else if (m.call === true) show(s, "call", { p }); }
  else s.said[p] = false;

  if (draws) {
    goTo(s, next);
    if (s.options.stack === "no" && !open) take(s, next, s.pending.n); // nothing to decide
  } else if (face === SKIP_ALL) { for (const x of others) s.did[x] = { t: "skipped" }; show(s, "skip", { to: others }); } else {
    if (face === REVERSE) s.dir = -s.dir;
    if (face === SKIP || (face === REVERSE && others.length === 1)) { s.did[next] = { t: "skipped" }; show(s, "skip", { to: [next] }); goTo(s, after(s, next)); } else { if (face === REVERSE) show(s, "reverse", { dir: s.dir }); goTo(s, after(s, p)); }
  }
  return true;
}
function draw(s, p) {
  const hand = s.hands[p];
  if (s.turn !== p || s.drawn !== null || !mayDraw(s, hand)) return false;
  turned(s);
  if (s.pending) { take(s, p, s.pending.n); return true; }
  s.lacks[p] = s.colour;
  let n = 0, last = null;
  do {
    if (!give(s, p, 1)) break;
    n++;
    last = s.hands[p].at(-1);
  } while (s.options.until && !s.out[p] && !(fits(s, last) && mayEnd(s, s.hands[p], last)));
  if (n) show(s, "drew", { to: p, n });
  if (s.phase !== "play") return true;
  if (!n && ++s.stuck >= alive(s).length) { // every card is in someone's hand and nobody can go on
    finish(s, lowest(s));
    return true;
  }
  if (!s.out[p]) {
    s.did[p] = { t: "drew", n };
    if (n && fits(s, last) && mayEnd(s, s.hands[p], last)) { s.drawn = last; return true; }
  }
  goTo(s, after(s, p));
  return true;
}
function challenge(s, p) {
  if (s.turn !== p || !mayChallenge(s)) return false;
  const { n, by, bluff } = s.pending;
  turned(s);
  tell(s, bluff ? "bluff" : "honest", p, { to: by, n: bluff ? n : n + 2 });
  show(s, bluff ? "bluff" : "honest", { p: by });
  if (!bluff) { take(s, p, n + 2); return true; }
  s.pending = null;
  const from = s.fx.list.length, got = give(s, by, n);
  s.fx.list.splice(from, 0, { t: "take", to: by, n: got });
  if (!s.out[by]) s.did[by] = { t: "took", n: got };
  return true; // and the challenger plays as usual
}
export function act(s, p, m) {
  const was = s.fx;
  s.fx = { id: (was?.id ?? 0) + 1, list: [] }; // games saved before there were effects have none
  if (perform(s, p, m)) return true;
  s.fx = was;
  return false;
}
function perform(s, p, m) {
  if (m.act === "next") {
    if (s.phase !== "done") return false;
    if (s.over) Object.assign(s, { over: null, round: 0, score: s.score.map(() => 0), first: s.winner });
    deal(s);
    return true;
  }
  if (s.phase !== "play" || s.out[p]) return false;
  if (m.act === "play" || m.act === "draw") {
    if (!(m.act === "play" ? play(s, p, m) : draw(s, p))) return false;
    if (s.phase === "play" && s.moves - s.began >= LONG * s.n) { finish(s, lowest(s)); tell(s, "long", p); }
    return true;
  }
  if (m.act === "challenge") return challenge(s, p);
  if (m.act === "keep") {
    if (s.turn !== p || s.drawn === null || (s.options.must && !bluffs(s, s.hands[p], s.drawn))) return false;
    turned(s);
    goTo(s, after(s, p));
    return true;
  }
  if (m.act === "call") {
    if (s.risk !== p) return false;
    s.risk = null;
    s.said[p] = true;
    show(s, "call", { p });
    return true;
  }
  if (m.act === "catch") {
    const who = s.risk;
    if (who === null || sameSide(s, who, p)) return false;
    s.risk = null;
    show(s, "caught", { p: who });
    const from = s.fx.list.length, got = give(s, who, s.options.call);
    s.fx.list.splice(from, 0, { t: "take", to: who, n: got });
    s.did[who] = { t: "took", n: got };
    tell(s, "caught", p, { to: who, n: s.options.call });
    return true;
  }
  return false;
}
// What one player can see. Nobody is ever sent more than this.
export function view(s, at) {
  const { hands, deck, pile, drawn, pending, ...rest } = s;
  return { ...rest, you: at, hand: sorted(hands[at]), counts: hands.map((h) => h.length), deckSize: deck.length, pileSize: pile.length, drawn: s.turn === at ? drawn : null, pending: pending && { n: pending.n, by: pending.by, open: pending.open, was: pending.was },
    ...(s.phase === "done" ? { hands: hands.map(sorted) } : {}) };
}
// --- For the page and the server ---------------------------------------------------------------------------
export const waiting = (s) => (s.phase === "play" ? [s.turn] : []); // who the time limit is for
export const moment = (s) => `${s.round}.${s.moves}`;               // it starts again when this changes
// How long each effect lasts, in milliseconds, at normal speed. Cards that fly follow each other.
const LASTS = { skip: 1000, reverse: 1000, colour: 900, plus: 950, swap: 1000, rotate: 1000, shuffle: 1300, call: 900, caught: 900, bluff: 1100, honest: 1100, jump: 700, out: 900, threw: 400, take: 400 };
export const MOST = 10, LEAD = 250, EACH = 110; // cards drawn in one flight; while the played card lands; between two flying cards
const flight = (n) => Math.min(n, MOST) * EACH;
export const lasts = (x) => (x.t === "drew" ? (x.n > 1 ? flight(x.n) : 0) : LASTS[x.t] + (x.t === "take" || x.t === "threw" ? flight(x.n) : 0));
export const fxTime = (s) => { const ms = (s.fx?.list ?? []).reduce((n, x) => n + lasts(x), 0); return ms && ms + LEAD; };
// Computers are slower than usual, above all while someone can be caught, and let the effects finish.
// speed: 1, or less for quicker effects, or 0 for none.
export const pace = (s, speed = 1) => Math.max(s.risk !== null ? 3.6 : 1.7, (fxTime(s) * speed + 650) / 650);
export const beat = (s) => s.fx?.id; // the computers' wait starts again when this changes
