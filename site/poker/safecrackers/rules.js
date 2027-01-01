// Safecrackers: our fan version of The Gang, by John Cooper and Kory Heath. Used by the page, the
// computer players and the room server.
//
// Texas Hold 'Em as a team. Everyone gets two cards, and five are shown in the middle over four rounds.
// In each round everyone takes one chip, with 1 to n stars, for how strong they think their hand is
// beside the others'. There are no turns: any chip can be taken from the middle or from someone else.
// If the last round's chips are in the right order the heist succeeds. Three successes win.
//   - The printed game ends a round as soon as everyone has a chip. Here everyone also says "ready", so
//     there is time to object.
//   - Cards are numbered as in ../cards.js. 52 is the helper's extra jack, which has no suit.
import { inOrder, rankOf, shuffled, suitOf } from "../cards.js";

export const MODES = ["basic", "advanced", "pro", "master"], MIN = 3, MAX = 6, JACK = 52;
// Obstacles and helpers are numbered as in the printed game.
export const SKIP_FIRST = 1, LOCK_LOW = 2, FACES_REDRAW = 3, GUESS_CARD = 4, SKIP_THIRD = 5, LOCK_HIGH = 6, PLAIN_REDRAW = 7, FORGET = 8, GUESS_HAND = 9, THREE_CARDS = 10;
export const SHOW_ONE = 1, TELL_HAND = 2, TELL_FACES = 3, TELL_COUNT = 4, DRAW_ONE = 5, PASS_LEFT = 6, TAKE_JACK = 7, TELL_SUM = 8, MIX = 9, WIN_TIES = 10;
const AT_ONCE = [TELL_FACES, PASS_LEFT, TELL_SUM, MIX]; // the other helpers wait until everyone agrees to use them

// --- Poker hands --------------------------------------------------------------------------------------------
export const valueOf = (c) => (c === JACK ? 9 : (rankOf(c) + 1) % 13); // 0 is a two, 12 an ace
const BASE = 13 ** 5;
function topOfRun(mask) {
  for (let t = 12; t > 3; t--) if ((mask >> (t - 4) & 31) === 31) return t;
  return (mask & 0x100f) === 0x100f ? 3 : -1; // A-2-3-4-5
}
// How good the best five of these cards are: higher is better, and equal means a true tie.
export function score(cards) {
  const count = new Uint8Array(13), suits = [0, 0, 0, 0], held = [0, 0, 0, 0];
  let mask = 0;
  for (const c of cards) {
    const v = valueOf(c);
    count[v]++;
    mask |= 1 << v;
    if (c !== JACK) { suits[suitOf(c)] |= 1 << v; held[suitOf(c)]++; }
  }
  const made = (kind, ...high) => { let v = kind; for (let i = 0; i < 5; i++) v = v * 13 + (high[i] ?? 0); return v; };
  const rest = (n, ...used) => { const out = []; for (let v = 12; v >= 0 && out.length < n; v--) if (count[v] && !used.includes(v)) out.push(v); return out; };
  const suit = held.findIndex((n) => n > 4);
  if (suit >= 0) { const t = topOfRun(suits[suit]); if (t >= 0) return made(t === 12 ? 9 : 8, t); }
  let four = -1, three = -1, pair = -1, low = -1;
  for (let v = 12; v >= 0; v--) {
    if (count[v] > 3) four = Math.max(four, v);
    else if (count[v] === 3 && three < 0) three = v;
    else if (count[v] > 1) { if (pair < 0) pair = v; else if (low < 0) low = v; }
  }
  if (four >= 0) return made(7, four, Math.max(count[four] > 4 ? four : -1, rest(1, four)[0] ?? 0));
  if (three >= 0 && pair >= 0) return made(6, three, pair);
  if (suit >= 0) { const own = []; for (let v = 12; own.length < 5; v--) if (suits[suit] >> v & 1) own.push(v); return made(5, ...own); }
  const run = topOfRun(mask);
  if (run >= 0) return made(4, run);
  if (three >= 0) return made(3, three, ...rest(2, three));
  if (low >= 0) return made(2, pair, low, ...rest(1, pair, low));
  if (pair >= 0) return made(1, pair, ...rest(3, pair));
  return made(0, ...rest(5));
}
export const kindOf = (value) => Math.floor(value / BASE); // 0 high card … 9 royal flush
export function bestFive(cards) {
  let best = null, top = -1;
  const pick = (from, own) => {
    if (own.length === 5) { const v = score(own); if (v > top) { top = v; best = own; } return; }
    for (let i = from; i <= cards.length - (5 - own.length); i++) pick(i + 1, [...own, cards[i]]);
  };
  pick(0, []);
  return best;
}
export const strength = (s, seat, hand) => { const v = score([...hand, ...s.board]); return s.muscle === seat ? (kindOf(v) + 1) * BASE - 1 : v; };

// --- A game and its heists ----------------------------------------------------------------------------------
const mixed = (list) => shuffled(list.length).map((i) => list[i]), oneToTen = () => shuffled(10).map((i) => i + 1);
export const has = (s, obstacle) => s.active.includes(obstacle);
const each = (s, value) => Array(s.n).fill(value);

export function newGame(n, mode = "basic") {
  const s = { n, mode, vaults: 0, alarms: 0, limit: mode === "master" ? 2 : 3, heist: 0, always: null, active: [], helper: null, obstacles: oneToTen(), helpers: oneToTen(), over: null };
  if (mode === "pro" || mode === "master") s.obstacles = s.obstacles.filter((x) => x !== SKIP_FIRST);
  if (mode === "pro") { s.always = s.obstacles.shift(); s.active = [s.always]; }
  if (mode === "master") s.active = s.obstacles.splice(0, 2);
  return begin(s);
}
function begin(s) {
  const deck = shuffled(52), size = has(s, THREE_CARDS) ? 3 : 2;
  Object.assign(s, { heist: s.heist + 1, hands: each(s).map(() => deck.splice(0, size)), deck, board: [], round: 0, phase: "chips", chips: [0, 1, 2, 3].map(() => each(s, 0)), ready: each(s, false), swaps: each(s, 0),
    told: [], seen: null, before: null, pending: null, plan: null, used: false, muscle: null, jack: null, redrawn: null, guess: null, guesses: [], result: null });
  if (AT_ONCE.includes(s.helper)) {
    s.used = true;
    if (s.helper === TELL_FACES) s.hands.forEach((h, by) => s.told.push({ by, kind: "faces", n: h.filter(isFace).length, round: 0 }));
    if (s.helper === TELL_SUM) s.hands.forEach((h, by) => s.told.push({ by, kind: "sum", n: sumOf(h), round: 0 }));
    if (s.helper === PASS_LEFT) s.pending = { kind: "pass", who: s.hands.map((_, i) => i), picks: each(s, null) };
    if (s.helper === MIX) { s.before = s.hands; const all = mixed(s.hands.flat()); s.hands = s.hands.map(() => all.splice(0, size)); }
  }
  if (has(s, SKIP_FIRST)) nextRound(s);
  return s;
}
export const isFace = (c) => { const v = valueOf(c); return v > 8 && v < 12; };
export const sumOf = (hand) => hand.reduce((a, c) => a + (valueOf(c) === 12 ? 11 : Math.min(10, valueOf(c) + 2)), 0);
function nextRound(s) {
  s.round++;
  s.ready = each(s, false);
  s.swaps = each(s, 0);
  s.board.push(...s.deck.splice(0, s.round === 1 ? 3 : 1));
  if (s.round === 1) {
    const star = s.board.some(isFace) ? has(s, FACES_REDRAW) && 1 : has(s, PLAIN_REDRAW) && s.n, who = star ? s.chips[0].indexOf(star) : -1;
    if (who >= 0) { s.hands[who] = s.deck.splice(0, s.hands[who].length); s.redrawn = who; }
  }
  if (s.round === 2 && has(s, SKIP_THIRD)) nextRound(s);
}
// Chips that stay with whoever takes them first.
export const locked = (s, star) => s.round < 3 && ((star === 1 && has(s, LOCK_LOW)) || (star === s.n && has(s, LOCK_HIGH)));
const inChipOrder = (s) => s.chips[3].map((star, seat) => [star, seat]).sort(([a], [b]) => a - b).map(([, seat]) => seat);

function showdown(s) {
  const order = inChipOrder(s), values = s.hands.map((h, i) => strength(s, i, h)), rising = (list) => list.every((p, i) => !i || values[p] >= values[list[i - 1]]);
  const asked = [GUESS_CARD, GUESS_HAND].find((x) => has(s, x) && !s.guesses.some((g) => g.kind === x));
  if (asked && rising(order.slice(0, -1))) {
    s.phase = "guess";
    s.guess = { kind: asked, top: order.at(-1), votes: each(s, null), last: null };
    return;
  }
  const ok = rising(order) && s.guesses.every((g) => g.ok);
  s.phase = "done";
  s.guess = null;
  s.result = { ok, order, kinds: values.map(kindOf), wrong: order.filter((p, i) => i && values[p] < values[order[i - 1]]) };
  if (ok) s.vaults++; else s.alarms++;
  s.over = s.vaults === 3 ? "won" : s.alarms === s.limit ? "lost" : null;
}
export function next(s) {
  if (s.phase !== "done") return false;
  if (s.over) { Object.assign(s, newGame(s.n, s.mode)); return true; }
  if (s.mode === "master") {
    const [low, high] = [...s.active].sort((a, b) => a - b);
    s.active = [high, s.obstacles.shift()];
    s.obstacles.push(low);
  } else if (s.mode !== "basic") {
    for (const x of s.active) if (x !== s.always) s.obstacles.push(x);
    if (s.helper) s.helpers.push(s.helper);
    s.active = s.always ? [s.always] : [];
    s.helper = null;
    if (s.result.ok) s.active.push(s.obstacles.shift()); else s.helper = s.helpers.shift();
  }
  begin(s);
  return true;
}

// --- What players do. Each returns whether it was allowed. ---------------------------------------------------
const whole = (x, below) => Number.isInteger(x) && x >= 0 && x < below;
export function act(s, seat, m) {
  const done = ACTIONS[Object.hasOwn(ACTIONS, m.act) ? m.act : "none"](s, seat, m);
  if (done && s.phase === "chips" && !s.pending && !s.plan && s.ready.every(Boolean)) { if (s.round < 3) nextRound(s); else showdown(s); }
  return done;
}
const ACTIONS = {
  none: () => false,
  take(s, seat, { star, round }) {
    const chips = s.chips[s.round], from = chips.indexOf(star);
    if (s.phase !== "chips" || s.pending || round !== s.round || !whole(star, s.n + 1) || !star || from === seat) return false;
    if ((from >= 0 && locked(s, star)) || (chips[seat] && locked(s, chips[seat]))) return false;
    if (from >= 0) { chips[from] = 0; s.swaps[seat]++; }
    chips[seat] = star;
    s.ready = each(s, false);
    return true;
  },
  drop(s, seat, { round }) {
    const star = s.chips[s.round][seat];
    if (s.phase !== "chips" || s.pending || round !== s.round || !star || locked(s, star)) return false;
    s.chips[s.round][seat] = 0;
    s.ready = each(s, false);
    return true;
  },
  ready(s, seat, { round, on }) {
    if (s.phase !== "chips" || s.pending || round !== s.round || s.chips[s.round].includes(0)) return false;
    s.ready[seat] = on !== false;
    return true;
  },
  // A helper is used once everyone agrees on who and how.
  plan(s, seat, { who, to, value }) {
    if (s.phase !== "chips" || s.pending || s.plan || !s.helper || s.used || !whole(who, s.n)) return false;
    if (s.helper === SHOW_ONE && (!whole(to, s.n) || to === who)) return false;
    if (s.helper === TELL_COUNT && !whole(value, 13)) return false;
    s.plan = { by: seat, who, to: s.helper === SHOW_ONE ? to : null, value: s.helper === TELL_COUNT ? value : null, yes: [seat] };
    return true;
  },
  refuse(s) { if (!s.plan) return false; s.plan = null; return true; },
  agree(s, seat) {
    if (!s.plan || s.plan.yes.includes(seat)) return false;
    s.plan.yes.push(seat);
    if (s.plan.yes.length < s.n) return true;
    const { who, to, value } = s.plan, hand = s.hands[who], tell = (x) => s.told.push({ by: who, round: s.round, ...x });
    Object.assign(s, { plan: null, used: true, ready: each(s, false) });
    if (s.helper === SHOW_ONE) s.pending = { kind: "show", who: [who], to };
    if (s.helper === TELL_HAND) tell({ kind: "hand", n: kindOf(score([...hand, ...s.board])) });
    if (s.helper === TELL_COUNT) tell({ kind: "count", value, n: hand.filter((c) => valueOf(c) === value).length });
    if (s.helper === DRAW_ONE || s.helper === TAKE_JACK) { hand.push(s.helper === TAKE_JACK ? JACK : s.deck.shift()); s.pending = { kind: "discard", who: [who] }; }
    if (s.helper === TAKE_JACK) s.jack = who;
    if (s.helper === WIN_TIES) s.muscle = who;
    return true;
  },
  card(s, seat, { card }) { // the card to show, discard or pass on
    const p = s.pending;
    if (!p?.who.includes(seat) || !s.hands[seat].includes(card) || (p.kind === "discard" && card === JACK)) return false;
    p.who = p.who.filter((x) => x !== seat);
    if (p.kind === "show") s.seen = { from: seat, to: p.to, card };
    if (p.kind === "discard") s.hands[seat] = s.hands[seat].filter((c) => c !== card);
    if (p.kind === "pass") {
      p.picks[seat] = card;
      if (p.who.length) return true;
      s.hands = s.hands.map((h, i) => [...h.filter((c) => c !== p.picks[i]), p.picks[(i + s.n - 1) % s.n]]);
    }
    s.pending = null;
    return true;
  },
  guess(s, seat, { value }) { // everyone but the strongest has to give the same answer
    const g = s.guess;
    if (s.phase !== "guess" || seat === g.top || !whole(value, g.kind === GUESS_CARD ? 13 : 10) || g.votes[seat] === value) return false;
    g.votes[seat] = g.last = value;
    if (!g.votes.every((v, i) => i === g.top || v === value)) return true;
    const hand = s.hands[g.top];
    s.guesses.push({ kind: g.kind, value, top: g.top, ok: g.kind === GUESS_CARD ? hand.some((c) => valueOf(c) === value) : kindOf(strength(s, g.top, hand)) === value });
    showdown(s);
    return true;
  },
  next: (s) => next(s),
};
// What one player can see. Nobody is ever sent more than this.
export function view(s, at) {
  const { hands, deck, obstacles, helpers, before, seen, pending, ...rest } = s, all = s.phase === "done";
  return { ...rest, you: at, hand: inOrder(hands[at]), sizes: hands.map((h) => h.length),
    chips: s.chips.map((row, r) => (has(s, FORGET) && r < s.round ? null : row)),
    before: before && inOrder(before[at]), seen: seen && (at === seen.to || at === seen.from || all ? seen : { from: seen.from, to: seen.to }),
    pending: pending && { kind: pending.kind, who: pending.who, to: pending.to },
    hands: all ? hands : s.phase === "guess" ? hands.map((h, i) => (i === s.guess.top ? null : h)) : null };
}
