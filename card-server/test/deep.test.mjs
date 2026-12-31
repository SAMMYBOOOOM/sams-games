import assert from "node:assert/strict";
import { test } from "node:test";
import { CARDS, deal, mustPlay, newMatch, play, removePlayer, startRound, viewFor } from "../deep.mjs";
import { RuleError } from "../game.mjs";

// hands[0] is to move and already holds two cards. The end of the deck is drawn first.
function table(hands, deck = [1, 1, 1, 1, 1, 1], piles = []) {
  const g = newMatch(hands.length);
  hands.forEach((h, i) => Object.assign(g.players[i], { hand: [...h], out: false, safe: false, shield: false, told: false, played: [...(piles[i] ?? [])] }));
  return Object.assign(g, { deck: [...deck], aside: 2, turn: 0, starter: 0, phase: "play", log: [], result: null, caseTaken: false });
}
const refuses = (code, fn) => assert.throws(fn, (e) => e instanceof RuleError && e.message === code);
const has = (g, t) => g.log.some((e) => e.t === t);

test("25 cards with the braincase, dealt correctly", () => {
  assert.equal(CARDS.length + 1, 25);
  assert.equal(CARDS.filter((c) => c < 10).length, 16);
  for (let n = 2; n <= 6; n++) {
    const g = newMatch(n);
    assert.equal(g.open.length, n === 2 ? 5 : 0);
    assert.equal(g.deck.length, 24 - 1 - g.open.length - n - 1);
  }
});
test("insane effects need an insanity card from an earlier turn, and only insanity cards have them", () => {
  refuses("bad_message", () => play(table([[14, 2], [3], [3]]), 0, { card: 14, mad: true }));
  refuses("bad_message", () => play(table([[4, 2], [3], [3]], undefined, [[12]]), 0, { card: 4, mad: true }));
  const g = table([[14, 2], [3], [3]], undefined, [[12]]);
  assert.ok(viewFor(g, 0).options[14].mad && !viewFor(g, 0).options[2].mad);
  play(g, 0, { card: 14, mad: true });
  assert.ok(g.players[0].shield && !g.players[0].safe);
});
test("1 and 11: guess a number; insane, a 1 is out at once", () => {
  let g = table([[1, 4], [12], [3]]);
  refuses("bad_guess", () => play(g, 0, { card: 1, target: 1, guess: 1 }));
  play(g, 0, { card: 1, target: 1, guess: 2 });
  assert.ok(g.players[1].out);
  g = table([[11, 4], [11], [3]]);
  play(g, 0, { card: 11, target: 1, guess: 5 });
  assert.ok(!g.players[1].out && has(g, "mad"));
  g = table([[11, 4], [1], [3]], undefined, [[12]]);
  play(g, 0, { card: 11, target: 1, guess: 5, mad: true });
  assert.ok(g.players[1].out && has(g, "one"));
  g = table([[1, 4], [10], [3]]);
  play(g, 0, { card: 1, target: 1, guess: 0 });
  assert.ok(g.players[1].out);
});
test("12: look, draw and play again", () => {
  const g = table([[12, 4], [5], [3]], [1, 1, 1, 1, 6], [[13]]);
  play(g, 0, { card: 12, target: 1, mad: true });
  assert.deepEqual([g.turn, g.phase, ...g.players[0].hand], [0, "play", 4, 6]);
  assert.ok(viewFor(g, 0).log.some((e) => e.t === "saw") && !viewFor(g, 1).log.some((e) => e.t === "saw"));
  play(g, 0, { card: 4 });
  assert.equal(g.turn, 1);
  assert.deepEqual(g.players[0].hand, [6]);
});
test("13: compares by number, or puts out anyone who isn't insane", () => {
  let g = table([[13, 14], [4], [3]]);
  play(g, 0, { card: 13, target: 1 });
  assert.ok(has(g, "tie") && !g.players[1].out);
  g = table([[13, 1], [8], [3]], undefined, [[12]]);
  play(g, 0, { card: 13, target: 1, mad: true });
  assert.ok(g.players[1].out);
  g = table([[13, 1], [8], [3]], undefined, [[12], [], [11]]);
  play(g, 0, { card: 13, target: 2, mad: true });
  assert.ok(!g.players[2].out && has(g, "spared"));
});
test("14: nothing but leaving or a failed 18 puts a shielded player out, checks included", () => {
  const shielded = (hands, deck, piles) => { const g = table(hands, deck, piles); g.players[0].shield = true; return g; };
  let g = shielded([[8, 4], [3], [3]], undefined, [[14]]);
  play(g, 0, { card: 8 });
  assert.ok(!g.players[0].out && has(g, "held"));
  g = shielded([[4, 3], [1, 2], [3]], [1, 1, 1, 1, 16, 1], [[14]]);
  Object.assign(g, { turn: 1 });
  play(g, 1, { card: 1, target: 0, guess: 4 });
  assert.ok(!g.players[0].out);
  play(g, 2, { card: 1, target: 1, guess: 3 }); // now player 0 is checked, and reveals a 16
  assert.ok(g.log.find((e) => e.t === "check").ok);
  assert.ok(!g.players[0].out && g.turn === 0);
  assert.deepEqual(g.players[0].played, [14, 16]);
  g = shielded([[18, 4], [3], [3]], undefined, [[14]]);
  play(g, 0, { card: 18, mad: true });
  assert.ok(g.players[0].out);
});
test("5 and 15: a forced discard has no effect except 8 and 18; insane, it takes the card and leaves the braincase", () => {
  let g = table([[5, 4], [14], [3]], [1, 1, 1, 1, 6]);
  play(g, 0, { card: 5, target: 1 });
  assert.ok(!g.players[1].safe && g.players[1].played.includes(14));
  assert.ok(has(g, "mad") && g.log.find((e) => e.t === "check").p === 1); // now insane, so checked at once
  g = table([[15, 4], [18], [3]]);
  play(g, 0, { card: 15, target: 1 });
  assert.ok(g.players[1].out);
  g = table([[15, 4], [2], [3]], undefined, [[12]]);
  refuses("bad_target", () => play(g, 0, { card: 15, target: 0, mad: true }));
  play(g, 0, { card: 15, target: 1, mad: true });
  assert.deepEqual([g.turn, g.players[1].hand, g.players[0].hand], [0, [10], [4, 2]]);
  play(g, 0, { card: 2, target: 1 });
  assert.equal(g.turn, 1);
  play(g, 1, { card: 10 });
  assert.ok(g.players[1].out);
  g = table([[5, 4], [2], [3]]);
  g.players[1].safe = g.players[2].safe = true;
  refuses("bad_target", () => play(g, 0, { card: 5, target: 1 }));
  play(g, 0, { card: 5, target: 0 });
});
test("16: deals the others' cards out again, leaving out anyone protected", () => {
  const g = table([[16, 4], [2], [3], [5]], undefined, [[12]]);
  g.players[3].safe = true;
  play(g, 0, { card: 16, mad: true });
  assert.equal(g.phase, "deal");
  assert.deepEqual(viewFor(g, 0).pool, [[1, 2], [2, 3]]);
  assert.equal(viewFor(g, 1).pool, null);
  assert.ok(!viewFor(g, 1).log.some((e) => e.t === "pool"));
  refuses("not_in_hand", () => deal(g, 0, { cards: [3, 5] }));
  refuses("not_your_turn", () => deal(g, 1, { cards: [3, 2] }));
  deal(g, 0, { cards: [3, 2] });
  assert.equal(g.players[1].hand[0], 3);
  assert.deepEqual(g.players[2].hand, [2]);
  assert.equal(viewFor(g, 3).log.filter((e) => e.t === "given").length, 0);
});
test("7 and 17: must be played beside a card above 4, unless insane, when 17 wins the round", () => {
  let g = table([[7, 15], [2], [3]]);
  refuses("must_play_8", () => play(g, 0, { card: 15, target: 1 }));
  assert.ok(viewFor(g, 0).options[15].blocked);
  assert.deepEqual(mustPlay({ hand: [7, 17], played: [] }), [7, 17]);
  assert.deepEqual(mustPlay({ hand: [7, 4], played: [] }), []);
  g = table([[1, 4], [17], [3]], [1, 1, 1, 5, 2], [[], [12]]);
  play(g, 0, { card: 4 });
  assert.deepEqual(g.result.winners, [1]);
  assert.ok(g.result.mad && has(g, "shine") && g.players[1].mad === 1);
});
test("8 and 18: out, unless 18 is played insane with two insanity cards already out", () => {
  let g = table([[8, 4], [2], [3]]);
  play(g, 0, { card: 8 });
  assert.ok(g.players[0].out);
  g = table([[18, 4], [2], [3]], undefined, [[12]]);
  play(g, 0, { card: 18, mad: true });
  assert.ok(g.players[0].out && g.phase === "play");
  g = table([[18, 4], [2], [3]], undefined, [[12, 11]]);
  play(g, 0, { card: 18, mad: true });
  assert.equal(g.phase, "matchEnd");
  assert.deepEqual(g.result.champions, [0]);
});
test("the check: one card for each insanity card, stopping at the first bad one", () => {
  let g = table([[4, 2], [3], [6]], [1, 1, 1, 1, 12, 2], [[], [11, 13]]);
  play(g, 0, { card: 4 });
  assert.deepEqual(g.log.find((e) => e.t === "check"), { t: "check", p: 1, cards: [2, 12], need: 2, ok: false, id: g.log.find((e) => e.t === "check").id });
  assert.ok(g.players[1].out && g.turn === 2);
  g = table([[4, 2], [3], [6]], [1, 1, 1, 8], [[], [11]]);
  play(g, 0, { card: 4 });
  assert.ok(g.players[1].out);
  g = table([[4, 2], [3], [6]], [1], [[], [11, 13]]);
  play(g, 0, { card: 4 });
  assert.ok(has(g, "short"));
  assert.deepEqual(g.result.winners, [2]);
});
test("equal highest cards cancel out, and nobody may win", () => {
  let g = table([[4, 6], [16], [3]], []);
  play(g, 0, { card: 4 });
  assert.deepEqual(g.result.winners, [2]);
  g = table([[4, 6], [16]], []);
  play(g, 0, { card: 4 });
  assert.deepEqual(g.result.winners, []);
  startRound(g);
  assert.equal(g.turn, 0);
});
test("two sane or three insane wins, and the winner starts the next round", () => {
  let g = table([[4, 6], [5], [3]], []);
  g.players[0].sane = 1;
  play(g, 0, { card: 4 });
  assert.equal(g.phase, "matchEnd");
  g = table([[4, 6], [2], [3]], [], [[], [], [12]]);
  g.players[2].mad = 1;
  g.players[2].hand = [7];
  play(g, 0, { card: 4 });
  assert.ok(g.phase === "roundEnd" && g.players[2].mad === 2);
  startRound(g);
  assert.equal(g.turn, 2);
  // Out goes the last opponent, by a first insanity card: an insane win.
  g = table([[13, 6], [2]]);
  play(g, 0, { card: 13, target: 1 });
  assert.equal(g.players[0].mad, 1);
});
test("no hidden card reaches the wrong player, nothing gets stuck, and no card is lost", () => {
  const pick = (a) => a[Math.floor(Math.random() * a.length)], seen = new Set();
  for (let match = 0; match < 900; match++) {
    const g = newMatch(2 + (match % 5));
    for (let step = 0; g.phase !== "matchEnd"; step++) {
      assert.ok(step < 3000, "match never ends");
      if (g.phase === "roundEnd") { startRound(g); continue; }
      for (let seat = 0; seat < g.players.length; seat++) {
        const known = (i) => i === seat || (g.phase === "deal" && seat === g.turn && !g.players[i].safe);
        const before = JSON.stringify(viewFor(g, seat)), h = structuredClone(g);
        const hidden = [...h.deck, h.aside, ...h.players.flatMap((p, i) => (known(i) ? [] : p.hand))].sort(() => Math.random() - 0.5);
        h.deck = h.deck.map(() => hidden.pop());
        h.aside = hidden.pop();
        h.players.forEach((p, i) => { if (!known(i)) p.hand = p.hand.map(() => hidden.pop()); });
        assert.equal(JSON.stringify(viewFor(h, seat)), before);
      }
      const seat = g.turn, view = viewFor(g, seat);
      if (g.phase === "deal") deal(g, seat, { cards: view.pool.map(([, c]) => c).sort(() => Math.random() - 0.5) });
      else {
        assert.equal(g.players[seat].hand.length, 2);
        const card = +pick(Object.keys(view.options).filter((c) => !view.options[c].blocked)), mad = !!view.options[card].mad && Math.random() < 0.8;
        play(g, seat, { card, mad, target: pick(view.options[card][mad ? "mad" : "sane"].targets), guess: pick([0, 2, 3, 4, 5, 6, 7, 8]) });
      }
      g.log.forEach((e) => seen.add(e.t));
      if (Math.random() < 0.003) removePlayer(g, pick(g.players.keys().toArray()));
      const total = g.deck.length + (g.aside === null ? 0 : 1) + g.open.length + g.players.reduce((n, p) => n + p.hand.length + p.played.length, 0);
      assert.equal(total, 24 + (g.caseTaken ? 1 : 0));
    }
  }
  for (const t of ["check", "short", "mad", "held", "one", "spared", "drew", "took", "pool", "dealt", "given", "shine", "rise"]) assert.ok(seen.has(t), t + " never happened");
});
