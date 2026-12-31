import assert from "node:assert/strict";
import { test } from "node:test";
import { COPIES, keep, newMatch, play, removePlayer, RuleError, startRound, viewFor } from "../game.mjs";

// A round set up by hand. hands[0] is to move and already holds two cards.
function table(hands, deck = [1, 1, 1, 1], extra = {}) {
  const g = newMatch(hands.length);
  hands.forEach((h, i) => Object.assign(g.players[i], { hand: [...h], out: false, safe: false, played: [], points: 0 }));
  return Object.assign(g, { deck: [...deck], aside: 2, turn: 0, phase: "play", log: [], result: null }, extra);
}
const refuses = (code, fn) => assert.throws(fn, (e) => e instanceof RuleError && e.message === code);

test("the deck has 21 cards and is dealt correctly", () => {
  assert.equal(COPIES.reduce((a, b) => a + b), 21);
  for (let n = 2; n <= 6; n++) {
    const g = newMatch(n);
    assert.equal(g.open.length, n === 2 ? 3 : 0);
    assert.equal(g.deck.length, 21 - 1 - g.open.length - n - 1);
    const all = [...g.deck, g.aside, ...g.open, ...g.players.flatMap((p) => p.hand)].sort((a, b) => a - b);
    assert.deepEqual(all, COPIES.flatMap((c, i) => Array(c).fill(i)));
  }
  assert.throws(() => newMatch(1));
  assert.throws(() => newMatch(7));
});
test("only the player to move may play, and only cards they hold", () => {
  const g = table([[4, 2], [3], [3]]);
  refuses("not_your_turn", () => play(g, 1, { card: 3, target: 0 }));
  refuses("not_in_hand", () => play(g, 0, { card: 9 }));
  refuses("not_in_hand", () => play(g, 0, { card: "4" }));
  refuses("wrong_phase", () => keep(g, 0, { card: 4, under: [2] }));
});
test("1: a right guess knocks out, a wrong one does nothing, and 1 cannot be guessed", () => {
  let g = table([[1, 4], [3], [2]]);
  refuses("bad_guess", () => play(g, 0, { card: 1, target: 1, guess: 1 }));
  refuses("bad_target", () => play(g, 0, { card: 1, target: 0, guess: 3 }));
  play(g, 0, { card: 1, target: 1, guess: 3 });
  assert.ok(g.players[1].out);
  assert.deepEqual(g.players[1].played, [3]);
  assert.equal(g.turn, 2);
  g = table([[1, 4], [3], [2]]);
  play(g, 0, { card: 1, target: 1, guess: 5 });
  assert.ok(!g.players[1].out);
  assert.equal(g.turn, 1);
});
test("2: only the player who played it sees the card", () => {
  const g = table([[2, 4], [8], [3]]);
  play(g, 0, { card: 2, target: 1 });
  assert.equal(viewFor(g, 0).log.find((e) => e.t === "saw").card, 8);
  assert.ok(!viewFor(g, 1).log.some((e) => e.t === "saw"));
  assert.ok(!viewFor(g, 2).log.some((e) => e.t === "saw"));
});
test("3: the lower card is out, a tie does nothing, and bystanders do not see the winner's card", () => {
  let g = table([[3, 6], [4], [2]]);
  play(g, 0, { card: 3, target: 1 });
  assert.ok(g.players[1].out && !g.players[0].out);
  assert.ok(!viewFor(g, 2).log.some((e) => e.t === "compared"));
  g = table([[3, 2], [4], [2]]);
  play(g, 0, { card: 3, target: 1 });
  assert.ok(g.players[0].out);
  g = table([[3, 4], [4], [2]]);
  play(g, 0, { card: 3, target: 1 });
  assert.ok(!g.players[0].out && !g.players[1].out);
});
test("4: protects until that player's next turn", () => {
  const g = table([[4, 6], [1], [2]], [0, 0, 0, 0, 0]);
  play(g, 0, { card: 4 });
  refuses("bad_target", () => play(g, 1, { card: 1, target: 0, guess: 6 }));
  play(g, 1, { card: 1, target: 2, guess: 9 });
  play(g, 2, { card: 0 });
  assert.equal(g.players[0].safe, false);
});
test("a targeted card has no effect when everyone else is safe, but 5 then hits its player", () => {
  let g = table([[1, 6], [3], [2]]);
  g.players[1].safe = g.players[2].safe = true;
  play(g, 0, { card: 1 });
  assert.equal(g.turn, 1);
  g = table([[5, 6], [3], [2]]);
  g.players[1].safe = g.players[2].safe = true;
  refuses("bad_target", () => play(g, 0, { card: 5, target: 1 }));
  play(g, 0, { card: 5, target: 0 });
  assert.deepEqual(g.players[0].played, [5, 6]);
});
test("5: discards and redraws, takes the spare card when the deck is empty, and beats 9", () => {
  let g = table([[5, 4], [6], [2]], [0, 0, 7]);
  play(g, 0, { card: 5, target: 1 });
  assert.deepEqual(g.players[1].played, [6]);
  assert.ok(g.players[1].hand.includes(7));
  g = table([[5, 4], [6], [3]], []);
  play(g, 0, { card: 5, target: 1 });
  assert.equal(g.players[1].hand[0], 2);
  g = table([[5, 4], [9], [2]]);
  play(g, 0, { card: 5, target: 1 });
  assert.ok(g.players[1].out);
});
test("6: draws two, keeps one, puts the others at the bottom in order", () => {
  let g = table([[6, 4], [3], [2]], [1, 1, 8, 9]);
  play(g, 0, { card: 6 });
  assert.equal(g.phase, "keep");
  assert.deepEqual([...g.players[0].hand].sort(), [4, 8, 9]);
  assert.equal(viewFor(g, 1).players[0].cards, 3);
  refuses("not_your_turn", () => keep(g, 1, { card: 9, under: [4, 8] }));
  refuses("not_in_hand", () => keep(g, 0, { card: 9, under: [4, 4] }));
  refuses("not_in_hand", () => keep(g, 0, { card: 9, under: [4] }));
  keep(g, 0, { card: 9, under: [4, 8] });
  assert.deepEqual(g.players[0].hand, [9]);
  assert.deepEqual(g.deck.slice(0, 2), [8, 4]);
  assert.equal(g.turn, 1);
  g = table([[6, 4], [3], [2]], [8]);
  play(g, 0, { card: 6 });
  assert.equal(g.players[0].hand.length, 2);
  g = table([[6, 4], [3], [2]], []);
  play(g, 0, { card: 6 });
  assert.equal(g.phase, "roundEnd");
});
test("7: swaps hands, and only the two players learn what moved", () => {
  const g = table([[7, 2], [6], [3]]);
  play(g, 0, { card: 7, target: 1 });
  assert.deepEqual(g.players[0].hand, [6]);
  assert.ok(g.players[1].hand.includes(2));
  assert.ok(!viewFor(g, 2).log.some((e) => e.t === "swapped"));
  assert.equal(viewFor(g, 1).log.filter((e) => e.t === "swapped").length, 1);
});
test("8: must be played with a 5 or a 7, and not otherwise", () => {
  for (const other of [5, 7]) {
    const g = table([[8, other], [6], [3]]);
    refuses("must_play_8", () => play(g, 0, { card: other, target: 1 }));
    play(g, 0, { card: 8 });
    assert.deepEqual(g.players[0].played, [8]);
  }
  const g = table([[8, 4], [6], [3]]);
  play(g, 0, { card: 4 });
  assert.deepEqual(g.players[0].hand, [8]);
});
test("9: playing it puts you out", () => {
  const g = table([[9, 4], [6], [3]]);
  play(g, 0, { card: 9 });
  assert.ok(g.players[0].out);
});
test("the highest card wins when the deck runs out, and ties share the point", () => {
  let g = table([[4, 2], [6], [3]], []);
  play(g, 0, { card: 4 });
  assert.deepEqual(g.result.winners, [1]);
  assert.deepEqual(g.players.map((p) => p.points), [0, 1, 0]);
  g = table([[4, 6], [6], [3]], []);
  play(g, 0, { card: 4 });
  assert.deepEqual(g.result.winners, [0, 1]);
});
test("0: a bonus point only for a single surviving player who played it", () => {
  let g = table([[0, 6], [5], [3]], []);
  play(g, 0, { card: 0 });
  assert.equal(g.players[0].points, 2);
  g = table([[0, 6], [5], [3]], []);
  g.players[1].played = [0];
  play(g, 0, { card: 0 });
  assert.equal(g.players[0].points, 1);
  assert.equal(g.result.bonus, null);
});
test("reaching the goal ends the match", () => {
  const g = table([[4, 6], [5], [3]], []);
  g.players[0].points = g.goal - 1;
  play(g, 0, { card: 4 });
  assert.equal(g.phase, "matchEnd");
  assert.deepEqual(g.result.champions, [0]);
});
test("a leaving player is skipped, and the match ends when one is left", () => {
  const g = table([[4, 6], [5], [3]]);
  removePlayer(g, 0);
  assert.equal(g.turn, 1);
  removePlayer(g, 2);
  assert.equal(g.phase, "matchEnd");
  assert.deepEqual(g.result.champions, [1]);
  const h = table([[4, 6], [5], [3]], []);
  play(h, 0, { card: 4 });
  removePlayer(h, h.starter);
  startRound(h);
  assert.ok(!h.players[h.turn].gone);
  assert.equal(h.open.length, 3);
});

test("each round starts with the next player along, whoever won", () => {
  const g = newMatch(4), first = g.starter, starts = [];
  for (let i = 0; i < 6; i++) {
    starts.push((g.turn - first + 4) % 4);
    g.phase = "roundEnd";
    startRound(g);
  }
  assert.deepEqual(starts, [0, 1, 2, 3, 0, 1]);
  g.players[(g.turn + 1) % 4].gone = true;
  const skip = (g.turn + 2) % 4;
  startRound(g);
  assert.equal(g.turn, skip);
});

// Plays thousands of random matches. At every step, scrambling everything a seat cannot see must
// leave that seat's view unchanged. If any hidden card leaked, some view would differ.
test("no hidden card ever reaches the wrong player, and every match finishes", () => {
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  for (let match = 0; match < 600; match++) {
    const g = newMatch(2 + (match % 5));
    for (let step = 0; g.phase !== "matchEnd"; step++) {
      assert.ok(step < 2000, "match never ends");
      if (g.phase === "roundEnd") { startRound(g); continue; }
      for (let seat = 0; seat < g.players.length; seat++) {
        const before = JSON.stringify(viewFor(g, seat));
        const h = structuredClone(g);
        const hidden = [...h.deck, h.aside, ...h.players.flatMap((p, i) => (i === seat ? [] : p.hand))].sort(() => Math.random() - 0.5);
        h.deck = h.deck.map(() => hidden.pop());
        h.aside = hidden.pop();
        h.players.forEach((p, i) => { if (i !== seat) p.hand = p.hand.map(() => hidden.pop()); });
        assert.equal(JSON.stringify(viewFor(h, seat)), before);
      }
      const seat = g.turn, hand = g.players[seat].hand;
      if (g.phase === "keep") {
        const [card, ...under] = [...hand].sort(() => Math.random() - 0.5);
        keep(g, seat, { card, under });
      } else {
        const options = viewFor(g, seat).options;
        const card = +pick(Object.keys(options).filter((c) => !options[c].blocked));
        play(g, seat, { card, target: pick(options[card].targets), guess: pick([0, 2, 3, 4, 5, 6, 7, 8, 9]) });
      }
      if (Math.random() < 0.002) removePlayer(g, pick(g.players.keys().toArray()));
      const total = g.deck.length + (g.aside === null ? 0 : 1) + g.open.length + g.players.reduce((n, p) => n + p.hand.length + p.played.length, 0);
      assert.equal(total, 21);
    }
  }
});
