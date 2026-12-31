// Letters from the Deep: the rules of Lovecraft Letter, designed by Seiji Kanai. State in, state out,
// like game.mjs, which holds the first card game and the parts both share.
//
// 25 cards. The last digit is a card's number, and 10 or more means it is an insanity card. Those have
// the normal effect of their number and a second, insane one:
//    1 x5  Guess another player's number (not 1). Right: they are out          11  First, out if they hold a 1
//    2 x2  Look at another player's card                                       12  Then draw a card and play again
//    3 x2  Compare cards with another player. The lower one is out             13  Out if they are not insane
//    4 x2  Nobody can choose you until your next turn                          14  Nothing can put you out this round
//    5 x2  Any player discards their card and draws a new one                  15  Take their card, give them 10, play again
//    6 x1  Swap cards with another player                                      16  Deal out the others' cards again
//    7 x1  Must be played if your other card is above 4                        17  Held with a card above 4: win the round
//    8 x1  If you ever discard it, you are out                                 18  With two insanity cards out already: win the game
//   10     Not in the deck. Given out by 15. Playing it puts you out
//
// An insanity card in front of you makes you insane. Then you may use insane effects, but each turn
// starts with a check: reveal a card for every insanity card you have, and if one of those is an
// insanity card, you are out. Two rounds won sane, or three won insane, win the game.
//
// Where the rulebook leaves room:
//   - Knocking out the last opponent with your first insanity card counts as an insane win.
//   - 8 and 18 discarded because of a 5 put you out. 18 never wins the game that way.
//   - Cards revealed in a check go in front of the player who made it.
//   - If a check uses up the deck, there is nothing to draw, so the round ends.
//   - 16 leaves out players who are protected by a 4.
//   - If everyone left ties, nobody wins the round and the same player starts the next.
import { randomInt } from "node:crypto";
import { alive, MAX_PLAYERS, MIN_PLAYERS, nextIn, RuleError, say, shuffled } from "./game.mjs";

export const CARDS = [1, 1, 1, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 7, 8, 11, 12, 13, 14, 15, 16, 17, 18];
export const CASE = 10;
export const SANE_WINS = 2, INSANE_WINS = 3;
const CHOOSES = { sane: [1, 2, 3, 5, 6], mad: [1, 2, 3, 5] }; // numbers that are aimed at someone
const TWO_SIDED = [11, 12, 13, 14, 15, 16, 18];
const number = (card) => card % 10, strange = (card) => card >= 10;
const madness = (p) => p.played.filter(strange).length;

export function newMatch(count, random = randomInt) {
  if (count < MIN_PLAYERS || count > MAX_PLAYERS) throw new RuleError("player_count");
  const g = { players: Array.from({ length: count }, () => ({ sane: 0, mad: 0, gone: false })), round: 0, starter: random(count) };
  startRound(g, random);
  return g;
}
export function startRound(g, random = randomInt) {
  if (g.result?.winners.length) g.starter = g.result.winners[0];
  g.round++;
  g.log = [];
  g.result = null;
  g.deck = shuffled(CARDS, random);
  g.aside = g.deck.pop();
  g.caseTaken = false;
  g.open = g.players.filter((p) => !p.gone).length === 2 ? g.deck.splice(-5) : [];
  for (const p of g.players) Object.assign(p, { hand: p.gone ? [] : [g.deck.pop()], out: p.gone, safe: false, shield: false, told: false, played: [] });
  if (g.players[g.starter].gone) g.starter = nextIn(g, g.starter);
  say(g, { t: "round", n: g.round, p: g.starter });
  beginTurn(g, g.starter);
}

function beginTurn(g, seat) {
  const p = g.players[seat], reveal = madness(p);
  g.turn = seat;
  g.phase = "play";
  p.safe = false;
  if (reveal) {
    if (reveal > g.deck.length) {
      say(g, { t: "short", p: seat });
      return finishRound(g);
    }
    const cards = [];
    let bad = false;
    while (cards.length < reveal && !bad) {
      cards.push(g.deck.pop());
      bad = (strange(cards.at(-1)) || cards.at(-1) === 8) && !p.shield;
    }
    p.played.push(...cards);
    say(g, { t: "check", p: seat, cards, need: reveal, ok: !bad });
    if (bad) {
      knockOut(g, seat);
      return endTurn(g);
    }
    if (!g.deck.length) return finishRound(g);
  }
  p.hand.push(g.deck.pop());
  shines(g, seat);
}
function endTurn(g) {
  if (alive(g).length <= 1 || !g.deck.length) return finishRound(g);
  g.players.forEach((p, i) => {
    if (p.out || p.told || !madness(p)) return;
    p.told = true;
    say(g, { t: "mad", p: i });
  });
  beginTurn(g, nextIn(g, g.turn));
}
// Returns whether they are out. "sure" is for what nothing protects against.
function knockOut(g, seat, sure = false) {
  const p = g.players[seat];
  if (p.shield && !sure) {
    say(g, { t: "held", p: seat });
    return false;
  }
  p.out = true;
  p.safe = false;
  say(g, { t: "out", p: seat, cards: [...p.hand] });
  p.played.push(...p.hand);
  p.hand = [];
  return true;
}
// The Shining Trapezohedron works from the hand, as soon as its insane holder has a card above 4 with it.
function shines(g, seat) {
  const p = g.players[seat];
  if (!madness(p) || !p.hand.includes(17) || !p.hand.some((c) => c !== 17 && number(c) > 4)) return false;
  say(g, { t: "shine", p: seat, cards: [...p.hand] });
  finishRound(g, seat);
  return true;
}

export function targetsFor(g, seat, card, mad = false) {
  if (!CHOOSES[mad ? "mad" : "sane"].includes(number(card))) return [];
  const others = alive(g).filter((i) => i !== seat && !g.players[i].safe);
  return number(card) === 5 && !mad ? [...others, seat] : others;
}
// The keys in hand that have to be played now, if any.
export function mustPlay(p) {
  return p.hand.length < 2 ? [] : p.hand.filter((c, i) => (c === 7 || (c === 17 && !madness(p))) && number(p.hand[1 - i]) > 4);
}
const canBeMad = (p, card) => TWO_SIDED.includes(card) && madness(p) > 0;

export function play(g, seat, { card, target, guess, mad = false } = {}) {
  if (g.phase !== "play") throw new RuleError("wrong_phase");
  if (g.turn !== seat) throw new RuleError("not_your_turn");
  const me = g.players[seat], n = number(card);
  if (!Number.isInteger(card) || !me.hand.includes(card)) throw new RuleError("not_in_hand");
  const forced = mustPlay(me);
  if (forced.length && !forced.includes(card)) throw new RuleError("must_play_8");
  if (typeof mad !== "boolean" || (mad && !canBeMad(me, card))) throw new RuleError("bad_message");
  const aimed = CHOOSES[mad ? "mad" : "sane"].includes(n), targets = targetsFor(g, seat, card, mad);
  if (targets.length) {
    if (!targets.includes(target)) throw new RuleError("bad_target");
    if (n === 1 && !(Number.isInteger(guess) && guess >= 0 && guess <= 8 && guess !== 1)) throw new RuleError("bad_guess");
  } else target = undefined;

  const before = madness(me);
  me.hand.splice(me.hand.indexOf(card), 1);
  me.played.push(card);
  const event = { t: "play", p: seat, card };
  if (mad) event.mad = true;
  if (target !== undefined) event.target = target;
  if (target !== undefined && n === 1) event.guess = guess;
  if (aimed && target === undefined) event.nobody = true;
  say(g, event);

  const them = g.players[target];
  if (card === CASE) knockOut(g, seat);
  else if (n === 8) {
    if (mad && before >= 2) {
      say(g, { t: "rise", p: seat });
      return finishRound(g, seat, true);
    }
    knockOut(g, seat, mad);
  } else if (n === 4) mad ? (me.shield = true) : (me.safe = true);
  else if (card === 16 && mad) {
    const ps = pool(g);
    if (ps.length) {
      say(g, { t: "pool", p: seat, cards: ps.map((i) => [i, g.players[i].hand[0]]), only: [seat] });
      g.phase = "deal";
      return;
    }
  } else if (them) {
    const theirs = them.hand[0];
    if (n === 1) {
      if (mad && number(theirs) === 1) {
        say(g, { t: "one", p: seat, target });
        knockOut(g, target);
      } else if (number(theirs) === guess) {
        say(g, { t: "right", p: seat, target });
        knockOut(g, target);
      } else say(g, { t: "wrong", p: seat, target });
    } else if (n === 2) {
      say(g, { t: "saw", p: seat, target, card: theirs, only: [seat] });
      if (mad && g.deck.length) {
        me.hand.push(g.deck.pop());
        say(g, { t: "drew", p: seat });
        return void shines(g, seat);
      }
    } else if (n === 3 && mad) {
      if (madness(them)) say(g, { t: "spared", p: seat, target });
      else knockOut(g, target);
    } else if (n === 3) {
      const mine = me.hand[0];
      say(g, { t: "compared", p: seat, target, mine, theirs, only: [seat, target] });
      if (number(mine) === number(theirs)) say(g, { t: "tie", p: seat, target });
      else knockOut(g, number(mine) < number(theirs) ? seat : target);
    } else if (n === 5 && mad) {
      me.hand.push(theirs);
      them.hand = [CASE];
      g.caseTaken = true;
      say(g, { t: "took", p: seat, target });
      return void shines(g, seat);
    } else if (n === 5) {
      if (number(theirs) !== 8 || !knockOut(g, target)) {
        them.hand = [];
        them.played.push(theirs);
        say(g, { t: "discard", p: target, card: theirs });
        if (g.deck.length) them.hand = [g.deck.pop()];
        else if (g.aside !== null) { them.hand = [g.aside]; g.aside = null; }
      }
    } else if (n === 6) {
      [me.hand, them.hand] = [them.hand, me.hand];
      say(g, { t: "swapped", p: seat, target, got: me.hand[0], gave: them.hand[0], only: [seat] });
      say(g, { t: "swapped", p: target, target: seat, got: them.hand[0], gave: me.hand[0], only: [target] });
    }
  }
  endTurn(g);
}

// After an insane 16: the players whose cards are dealt out again, and how.
const pool = (g) => alive(g).filter((i) => i !== g.turn && !g.players[i].safe);
export function deal(g, seat, { cards } = {}) {
  if (g.phase !== "deal") throw new RuleError("wrong_phase");
  if (g.turn !== seat) throw new RuleError("not_your_turn");
  const ps = pool(g), sorted = (a) => [...a].sort((x, y) => x - y).join();
  if (!Array.isArray(cards) || !cards.every(Number.isInteger) || sorted(cards) !== sorted(ps.map((i) => g.players[i].hand[0]))) throw new RuleError("not_in_hand");
  say(g, { t: "dealt", p: seat, ps });
  ps.forEach((i, k) => {
    g.players[i].hand = [cards[k]];
    say(g, { t: "given", p: i, target: seat, card: cards[k], only: [i] });
  });
  endTurn(g);
}

// "winner" is for the ways to win at once. Otherwise the highest number that nobody shares wins.
function finishRound(g, winner = null, whole = false) {
  const left = alive(g), count = (n) => left.filter((i) => number(g.players[i].hand[0]) === n).length;
  if (winner === null) winner = left.length === 1 ? left[0] : left.filter((i) => count(number(g.players[i].hand[0])) === 1).sort((a, b) => number(g.players[b].hand[0]) - number(g.players[a].hand[0]))[0] ?? null;
  const mad = winner !== null && madness(g.players[winner]) > 0;
  if (winner !== null) g.players[winner][mad ? "mad" : "sane"]++;
  g.result = { winners: winner === null ? [] : [winner], mad, bonus: null, hands: g.players.map((p) => (p.out || left.length < 2 || whole ? null : p.hand.at(-1) ?? null)) };
  const present = g.players.flatMap((p, i) => (p.gone ? [] : [i]));
  const won = winner !== null && (whole || g.players[winner].sane >= SANE_WINS || g.players[winner].mad >= INSANE_WINS);
  g.phase = won || present.length < MIN_PLAYERS ? "matchEnd" : "roundEnd";
  if (g.phase === "matchEnd") g.result.champions = won ? [winner] : present;
}

export function removePlayer(g, seat) {
  const p = g.players[seat];
  if (p.gone) return;
  const playing = g.phase === "play" || g.phase === "deal";
  p.gone = true;
  if (playing) {
    if (!p.out) knockOut(g, seat, true);
    if (alive(g).length <= 1) finishRound(g);
    else if (g.turn === seat || (g.phase === "deal" && !pool(g).length)) endTurn(g);
  } else if (g.phase === "roundEnd" && g.players.filter((q) => !q.gone).length < MIN_PLAYERS) {
    g.phase = "matchEnd";
    g.result.champions = g.players.flatMap((q, i) => (q.gone ? [] : [i]));
  }
}

export function viewFor(g, seat) {
  const mine = g.players[seat], myTurn = g.turn === seat;
  const side = (c, mad) => ({ targets: targetsFor(g, seat, c, mad), needsTarget: CHOOSES[mad ? "mad" : "sane"].includes(number(c)) });
  const forced = mine ? mustPlay(mine) : [];
  return {
    kind: "deep", round: g.round, phase: g.phase, turn: g.turn, deck: g.deck.length, spare: g.aside !== null, open: g.open, caseTaken: g.caseTaken, result: g.result,
    hand: mine ? [...mine.hand] : [],
    players: g.players.map((p) => ({ sane: p.sane, mad: p.mad, out: p.out, safe: p.safe, shield: p.shield, insane: madness(p) > 0, gone: p.gone, played: p.played, cards: p.hand.length })),
    log: g.log.filter((e) => !e.only || e.only.includes(seat)).map(({ only, ...e }) => (only ? { ...e, secret: true } : e)),
    pool: g.phase === "deal" && myTurn ? pool(g).map((i) => [i, g.players[i].hand[0]]) : null,
    options: g.phase === "play" && myTurn
      ? Object.fromEntries([...new Set(mine.hand)].map((c) => [c, { sane: side(c, false), mad: canBeMad(mine, c) ? side(c, true) : null, blocked: forced.length > 0 && !forced.includes(c) }]))
      : null,
  };
}
