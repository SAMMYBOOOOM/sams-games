// The rules of the card game. No networking here: state in, state out.
//
// Cards are numbers. 21 in all:
//   0 x2  Quiet one: the only surviving player to have played one gets a bonus point
//   1 x6  Guess another player's card (not a 1). Right: they are out
//   2 x2  Look at another player's card
//   3 x2  Compare cards with another player. The lower one is out
//   4 x2  Safe from other players until your next turn
//   5 x2  Any player, including you, discards their card and draws a new one
//   6 x2  Draw two cards, keep one of the three, put the others under the deck
//   7 x1  Swap cards with another player
//   8 x1  Must be played if your other card is a 5 or a 7
//   9 x1  If you play or discard it, you are out
import { randomInt } from "node:crypto";

export const COPIES = [2, 6, 2, 2, 2, 2, 2, 1, 1, 1];
export const MIN_PLAYERS = 2, MAX_PLAYERS = 6;
const POINTS_TO_WIN = { 2: 6, 3: 5, 4: 4, 5: 3, 6: 3 };
const TARGETED = [1, 2, 3, 5, 7];
const LOG_LIMIT = 80;

export class RuleError extends Error {} // message is a code the page translates

export function shuffled(cards, random = randomInt) {
  const a = [...cards];
  for (let i = a.length - 1; i > 0; i--) {
    const j = random(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function newMatch(count, random = randomInt) {
  if (count < MIN_PLAYERS || count > MAX_PLAYERS) throw new RuleError("player_count");
  const g = {
    goal: POINTS_TO_WIN[count],
    players: Array.from({ length: count }, () => ({ points: 0, gone: false })),
    round: 0, starter: random(count),
  };
  startRound(g, random);
  return g;
}

export function startRound(g, random = randomInt) {
  g.round++;
  g.log = [];
  g.result = null;
  g.deck = shuffled(COPIES.flatMap((n, card) => Array(n).fill(card)), random);
  g.aside = g.deck.pop();
  const present = g.players.filter((p) => !p.gone).length;
  g.open = present === 2 ? [g.deck.pop(), g.deck.pop(), g.deck.pop()] : [];
  for (const p of g.players) Object.assign(p, { hand: p.gone ? [] : [g.deck.pop()], out: p.gone, safe: false, played: [] });
  // The first round starts with a random player, and each later round with the next one along.
  if (g.round > 1 || g.players[g.starter].gone) g.starter = nextIn(g, g.starter);
  say(g, { t: "round", n: g.round, p: g.starter });
  beginTurn(g, g.starter);
}

// "only" limits an event to the listed seats. Everything else in the log is public.
// The number lets the page tell which events are new, so it can act them out.
export function say(g, event) {
  g.seq = (g.seq ?? 0) + 1;
  g.log.push({ ...event, id: g.seq });
  if (g.log.length > LOG_LIMIT) g.log.shift();
}
export const alive = (g) => g.players.flatMap((p, i) => (p.out ? [] : [i]));
export function nextIn(g, from) {
  const n = g.players.length;
  for (let k = 1; k <= n; k++) if (!g.players[(from + k) % n].out && !g.players[(from + k) % n].gone) return (from + k) % n;
  return from;
}
function beginTurn(g, seat) {
  g.turn = seat;
  g.phase = "play";
  g.players[seat].safe = false;
  g.players[seat].hand.push(g.deck.pop());
}
function endTurn(g) {
  if (alive(g).length <= 1 || g.deck.length === 0) finishRound(g);
  else beginTurn(g, nextIn(g, g.turn));
}
function knockOut(g, seat) {
  const p = g.players[seat];
  p.out = true;
  p.safe = false;
  say(g, { t: "out", p: seat, cards: [...p.hand] });
  p.played.push(...p.hand);
  p.hand = [];
}

export function targetsFor(g, seat, card) {
  if (!TARGETED.includes(card)) return [];
  const others = alive(g).filter((i) => i !== seat && !g.players[i].safe);
  return card === 5 ? [...others, seat] : others;
}
export function mustPlay8(hand) {
  return hand.includes(8) && (hand.includes(5) || hand.includes(7));
}

export function play(g, seat, { card, target, guess } = {}) {
  if (g.phase !== "play") throw new RuleError("wrong_phase");
  if (g.turn !== seat) throw new RuleError("not_your_turn");
  const me = g.players[seat];
  if (!Number.isInteger(card) || !me.hand.includes(card)) throw new RuleError("not_in_hand");
  if (card !== 8 && mustPlay8(me.hand)) throw new RuleError("must_play_8");
  const targets = targetsFor(g, seat, card);
  if (targets.length) {
    if (!targets.includes(target)) throw new RuleError("bad_target");
    if (card === 1 && !(Number.isInteger(guess) && guess >= 0 && guess <= 9 && guess !== 1)) throw new RuleError("bad_guess");
  } else target = undefined;

  me.hand.splice(me.hand.indexOf(card), 1);
  me.played.push(card);
  const event = { t: "play", p: seat, card };
  if (target !== undefined) event.target = target;
  if (target !== undefined && card === 1) event.guess = guess;
  if (TARGETED.includes(card) && target === undefined) event.nobody = true;
  say(g, event);

  const them = g.players[target];
  if (card === 9) knockOut(g, seat);
  else if (card === 4) me.safe = true;
  else if (card === 6) {
    const drawn = Math.min(2, g.deck.length);
    for (let i = 0; i < drawn; i++) me.hand.push(g.deck.pop());
    if (drawn) {
      g.phase = "keep";
      return;
    }
  } else if (them) {
    if (card === 1) {
      if (them.hand[0] === guess) {
        say(g, { t: "right", p: seat, target });
        knockOut(g, target);
      } else say(g, { t: "wrong", p: seat, target });
    } else if (card === 2) say(g, { t: "saw", p: seat, target, card: them.hand[0], only: [seat] });
    else if (card === 3) {
      const mine = me.hand[0], theirs = them.hand[0];
      say(g, { t: "compared", p: seat, target, mine, theirs, only: [seat, target] });
      if (mine === theirs) say(g, { t: "tie", p: seat, target });
      else knockOut(g, mine < theirs ? seat : target);
    } else if (card === 5) {
      if (them.hand[0] === 9) knockOut(g, target);
      else {
        const old = them.hand.pop();
        them.played.push(old);
        say(g, { t: "discard", p: target, card: old });
        them.hand.push(g.deck.length ? g.deck.pop() : takeAside(g));
      }
    } else if (card === 7) {
      [me.hand, them.hand] = [them.hand, me.hand];
      say(g, { t: "swapped", p: seat, target, got: me.hand[0], gave: them.hand[0], only: [seat] });
      say(g, { t: "swapped", p: target, target: seat, got: them.hand[0], gave: me.hand[0], only: [target] });
    }
  }
  endTurn(g);
}
function takeAside(g) {
  const card = g.aside;
  g.aside = null;
  return card;
}

// After playing a 6: keep one card. "under" lists the rest, the last one going to the very bottom.
export function keep(g, seat, { card, under } = {}) {
  if (g.phase !== "keep") throw new RuleError("wrong_phase");
  if (g.turn !== seat) throw new RuleError("not_your_turn");
  const me = g.players[seat];
  const sorted = (a) => [...a].sort((x, y) => x - y).join();
  if (!Array.isArray(under) || sorted([card, ...under]) !== sorted(me.hand)) throw new RuleError("not_in_hand");
  me.hand = [card];
  for (const c of under) g.deck.unshift(c);
  say(g, { t: "kept", p: seat, n: under.length });
  endTurn(g);
}

function finishRound(g) {
  const left = alive(g);
  const best = Math.max(...left.map((i) => g.players[i].hand[0]));
  const winners = left.filter((i) => g.players[i].hand[0] === best);
  for (const i of winners) g.players[i].points++;
  const quiet = left.filter((i) => g.players[i].played.includes(0));
  const bonus = quiet.length === 1 ? quiet[0] : null;
  if (bonus !== null) g.players[bonus].points++;
  g.result = { winners, bonus, hands: g.players.map((p) => (p.out || left.length < 2 ? null : p.hand[0])), byDeck: left.length > 1 };
  const top = Math.max(...g.players.filter((p) => !p.gone).map((p) => p.points));
  const present = g.players.filter((p) => !p.gone).length;
  if (top >= g.goal || present < MIN_PLAYERS) {
    g.phase = "matchEnd";
    g.result.champions = g.players.flatMap((p, i) => (!p.gone && p.points === top ? [i] : []));
  } else g.phase = "roundEnd";
}

// A player left for good. The match carries on without them if at least two remain.
export function removePlayer(g, seat) {
  const p = g.players[seat];
  if (p.gone) return;
  const playing = g.phase === "play" || g.phase === "keep";
  p.gone = true;
  if (playing) {
    if (!p.out) knockOut(g, seat);
    if (alive(g).length <= 1) finishRound(g);
    else if (g.turn === seat) endTurn(g);
  } else if (g.phase === "roundEnd" && g.players.filter((q) => !q.gone).length < MIN_PLAYERS) {
    g.phase = "matchEnd";
    g.result.champions = g.players.flatMap((q, i) => (q.gone ? [] : [i]));
  }
}

// What one seat is allowed to know. Everything sent to a browser comes from here.
export function viewFor(g, seat) {
  const mine = g.players[seat];
  return {
    goal: g.goal, round: g.round, phase: g.phase, turn: g.turn,
    deck: g.deck.length, spare: g.aside !== null, open: g.open, result: g.result,
    hand: mine ? [...mine.hand] : [],
    players: g.players.map((p) => ({ points: p.points, out: p.out, safe: p.safe, gone: p.gone, played: p.played, cards: p.hand.length })),
    log: g.log.filter((e) => !e.only || e.only.includes(seat)).map(({ only, ...e }) => (only ? { ...e, secret: true } : e)),
    options: g.phase === "play" && g.turn === seat
      ? Object.fromEntries([...new Set(mine.hand)].map((c) => [c, { targets: targetsFor(g, seat, c), blocked: c !== 8 && mustPlay8(mine.hand), needsTarget: TARGETED.includes(c) }]))
      : null,
  };
}
