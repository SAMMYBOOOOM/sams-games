// The 2 A.M. Ghost: the rules, the computer players, and that nobody is sent what they may not know.
import assert from "node:assert/strict";
import { test } from "node:test";
import * as brain from "../../site/ghost/computer.js";
import * as rules from "../../site/ghost/rules.js";
import { fakePack } from "./ghost-pack.mjs";

const pack = fakePack();
// Everybody is a computer. watch() sees the game before every move.
function playOut(G, { watch = () => {}, rnd = () => rules.rand(R), limit = 3000 } = {}) {
  for (let step = 0; step < limit; step++) {
    if (G.phase === "done") return G;
    watch(G);
    if (G.phase === "result" && !rules.waiting(G).length) { assert.ok(rules.goOn(G, pack)); continue; }
    let moved = false;
    for (let p = 0; p <= G.n && !moved; p++) {
      const m = brain.choose(rules.view(G, p), pack, rnd);
      if (m) { assert.ok(rules.act(G, p, m, pack), `player ${p}: ${JSON.stringify(m)} in ${G.phase}, event ${G.event}`); moved = true; }
    }
    assert.ok(moved, `nobody could move: ${G.phase}, round ${G.round}, event ${G.event}, waiting for ${rules.waiting(G)}`);
  }
  assert.fail("the game never ended");
}
const R = { seed: 7 };

test("a game of every size, mode and level can be played to the end by computers", () => {
  const seen = new Set();
  for (const mode of rules.MODES) for (const level of rules.LEVELS) for (let n = 1; n <= rules.MOST; n++) for (let go = 0; go < 4; go++) {
    const G = rules.newGame({ n, options: { mode, level }, pack, seed: n * 100 + go });
    assert.equal(G.board[0].length, rules.cardsFor(level, n));
    playOut(G, { watch: (g) => { if (g.event) seen.add(g.event); } });
    assert.ok(G.round <= rules.ROUNDS);
    assert.equal(typeof G.over.won, "boolean");
  }
  assert.deepEqual([...seen].sort(), [...rules.EVENTS].sort(), "every event came up");
});

test("nobody is sent what they may not know", () => {
  let looked = 0;
  // Changing anything a player may not know must not change what they are sent.
  const scrambled = (G, p) => {
    const X = structuredClone(G), i = p - 1, turn = (a) => [...a.slice(1), a[0]];
    X.seed = 999; X.deck = turn(X.deck); X.spare = X.spare.map(turn); X.events = [];
    if (p !== 0) { X.hand = X.hand.map((x) => x + 1000); X.secret = X.secret.map((s) => s.map((c) => c + 1)); X.swaps = 99; X.touched = !X.touched; }
    if (p !== 0 && X.phase === "play" && X.crossed) X.crossed = [7, 8]; // the ghost may know
    if (X.held) for (const list of Object.values(X.held)) for (const d of list) d.pic += 1000;
    if (G.accomplice !== null && p !== 0 && i !== G.accomplice) { // who the accomplice is, and which pictures are theirs
      X.accomplice = [...Array(G.n).keys()].find((j) => j !== i && j !== G.accomplice);
      X.forge = { hand: [1000], left: 9, done: !G.forge.done, held: null };
      const swap = (d) => { d.forged = !d.forged; d.late = !d.late; };
      X.dreams.flat().forEach(swap); X.album.flat().filter(Boolean).forEach((page) => page.dreams.forEach(swap));
      X.accuse = X.accuse.map((x, j) => (x === null || j === i || X.phase !== "accuse" ? x : x === -1 ? 0 : -1));
    }
    if (X.final && X.phase === "vote") { X.final.votes = X.final.votes.map((v, j) => (v === null || j === i ? v : (v + 1) % 3)); if (p) { X.final.culprit = (X.final.culprit + 1) % 3; X.final.pics = X.final.pics.map((x, k) => (k < X.final.sees[i] ? x : 1000)); } }
    return X;
  };
  for (const mode of rules.MODES) for (const n of [1, 3, 5]) for (let go = 0; go < 6; go++) {
    playOut(rules.newGame({ n, options: { mode }, pack, seed: go * 31 + n }), { watch: (G) => {
      for (let p = 0; p <= G.n; p++) {
        if (p === 0 && G.phase === "vote") continue;
        assert.deepEqual(rules.view(scrambled(G, p), p), rules.view(G, p), `player ${p}, ${mode}, ${G.phase}`);
        looked++;
      }
    } });
  }
  assert.ok(looked > 1000);
});

test("only the ghost gets the hand and the answers, and only the accomplice is told so", () => {
  const G = rules.newGame({ n: 4, options: { mode: "accomplice" }, pack, seed: 5 });
  for (let p = 0; p <= 4; p++) {
    const v = rules.view(G, p);
    assert.equal("hand" in v && "secret" in v, p === 0);
    assert.equal("forge" in v, p - 1 === G.accomplice);
    assert.equal(v.accomplice, p === 0 || p - 1 === G.accomplice ? G.accomplice : undefined);
  }
});

test("moves that aren't allowed change nothing", () => {
  const G = rules.newGame({ n: 3, pack, seed: 3 }), [a, b] = G.hand, no = (p, m) => { const was = JSON.stringify(G); assert.equal(rules.act(G, p, m, pack), false, JSON.stringify(m)); assert.equal(JSON.stringify(G), was); };
  no(1, { act: "send", to: 0, pics: [a] }); // not the ghost
  no(0, { act: "send", to: 0, pics: [] });
  no(0, { act: "send", to: 0, pics: [a, a] });
  no(0, { act: "send", to: 0, pics: [G.deck[0]] });
  no(0, { act: "send", to: 5, pics: [a] });
  no(0, { act: "send", to: "__proto__", pics: [a] });
  no(1, { act: "guess", card: G.board[0][0] }); // no dream yet
  no(0, { act: "say", line: "hello" }); // the ghost is silent
  for (const m of [{ act: "constructor" }, { act: "toString" }, {}, { act: "say", words: ["#9:9"] }, { act: "say", words: ["@7"] }, { act: "say", words: ["<b>"] }, { act: "say", line: "nonsense" }, { act: "point", pic: a, x: 0.5, y: 0.5 }]) no(1, m);
  assert.ok(rules.act(G, 0, { act: "send", to: 0, pics: [a], glow: { pic: a, x: 0.2, y: 0.9 } }, pack));
  assert.equal(G.hand.length, rules.HAND);
  assert.deepEqual(G.dreams[0][0].glow, [0.2, 0.9]);
  no(0, { act: "send", to: 0, pics: [b] }); // twice
  assert.ok(rules.act(G, 0, { act: "send", to: 1, pics: [b], glow: { pic: b, x: 0.2, y: 0.9 } }, pack));
  assert.equal(G.dreams[1][0].glow, undefined, "only one glow a round");
  no(1, { act: "ready" }); // nothing chosen
  no(1, { act: "guess", card: 99 });
  assert.ok(rules.act(G, 1, { act: "point", pic: a, x: 0.5, y: 0.5 }, pack));
  assert.ok(rules.act(G, 1, { act: "say", words: ["t1", "or", `#0:${G.board[0][0]}`, "@2"] }, pack));
});

test("a wrong card is crossed out and its dreams stay, and a right one moves on", () => {
  const G = rules.newGame({ n: 2, pack, seed: 11 });
  for (const to of [0, 1]) rules.act(G, 0, { act: "send", to, pics: [G.hand[0]] }, pack);
  const right = G.secret[0][0], wrong = G.board[0].find((c) => c !== G.secret[1][0]);
  rules.act(G, 1, { act: "guess", card: right }); rules.act(G, 2, { act: "guess", card: wrong });
  rules.act(G, 1, { act: "ready" }); rules.act(G, 2, { act: "ready" });
  assert.equal(G.phase, "result");
  assert.deepEqual(G.results.map((r) => r.ok), [true, false]);
  assert.deepEqual(G.stage, [1, 0]);
  assert.equal(G.dreams[0].length, 0);
  assert.equal(G.dreams[1].length, 1);
  rules.goOn(G, pack);
  assert.ok(!rules.candidates(G, 1).includes(wrong));
});

test("hunches: a right one counts, and changing a choice gives them back", () => {
  const G = rules.newGame({ n: 3, pack, seed: 12 });
  for (const to of [0, 1, 2]) rules.act(G, 0, { act: "send", to, pics: [G.hand[0]] }, pack);
  for (const i of [0, 1, 2]) rules.act(G, i + 1, { act: "guess", card: G.secret[i][0] });
  assert.equal(rules.act(G, 1, { act: "hunch", to: 0, yes: true }), false, "not about yourself");
  assert.ok(rules.act(G, 1, { act: "hunch", to: 1, yes: true }) && rules.act(G, 1, { act: "hunch", to: 2, yes: false }));
  assert.equal(G.tokens[0], 1);
  rules.act(G, 3, { act: "guess", card: G.board[0].find((c) => c !== G.secret[2][0]) });
  assert.equal(G.tokens[0], 2);
  assert.ok(rules.act(G, 1, { act: "hunch", to: 2, yes: false }));
  for (const p of [1, 2, 3]) rules.act(G, p, { act: "ready" });
  assert.equal(G.insight[0], 2);
});

test("crossed dreams go to each other, and go back after the round", () => {
  let tried = 0;
  for (let seed = 1; seed < 200 && tried < 5; seed++) {
    const G = rules.newGame({ n: 3, options: { mode: "restless" }, pack, seed });
    G.events = ["crossed"];
    for (const to of [0, 1, 2]) rules.act(G, 0, { act: "send", to, pics: [G.hand[0]] }, pack);
    for (const i of [0, 1, 2]) { rules.act(G, i + 1, { act: "guess", card: G.board[0].find((c) => c !== G.secret[i][0]) }); rules.act(G, i + 1, { act: "ready" }); }
    rules.goOn(G, pack);
    assert.equal(G.event, "crossed");
    const sent = [0, 1, 2].map((to) => { const pic = G.hand[0]; rules.act(G, 0, { act: "send", to, pics: [pic] }, pack); if (to < 2) { assert.ok(rules.view(G, 1).crossing); assert.ok(!G.dreams.flat().some((d) => d.round === 2), "nobody sees theirs early"); } return pic; });
    const now = [0, 1, 2].map((i) => G.dreams[i].at(-1).pic);
    assert.notDeepEqual(now, sent);
    assert.deepEqual([...now].sort(), [...sent].sort());
    for (const i of [0, 1, 2]) { rules.act(G, i + 1, { act: "guess", card: rules.candidates(G, i).find((c) => c !== G.secret[i][0]) }); rules.act(G, i + 1, { act: "ready" }); }
    assert.deepEqual([0, 1, 2].map((i) => G.dreams[i].at(-1).pic), sent);
    tried++;
  }
  assert.equal(tried, 5);
});

test("the daily case is the same for everyone who plays it the same way", () => {
  const run = () => { const S = { seed: 4 }, G = rules.newGame({ n: 1, pack, seed: rules.seedOf("2027-01-02"), daily: true }); return JSON.stringify(playOut(G, { rnd: () => rules.rand(S) })); };
  assert.equal(run(), run());
});

test("a deck shows everything once before the same thing comes back", () => {
  const G = rules.newGame({ n: 3, pack, seed: 21 }), next = [...G.hand, ...[...G.deck].reverse()].slice(0, 90).map((i) => pack.pictures[i].main[0]);
  assert.equal(new Set(next).size, 90);
  const used = pack.pictures.map((_, i) => i).slice(0, 60), H = rules.newGame({ n: 3, pack, seed: 21, used });
  assert.ok([...H.hand, ...[...H.deck].reverse()].slice(0, 60).every((i) => !used.includes(i)), "pictures this room has had come last");
});

test("an accomplice who gets away swaps one last dream and votes twice, and one who is caught does neither", () => {
  for (const found of [false, true]) for (let go = 0; go < 20; go++) {
    const G = rules.newGame({ n: 4, options: { mode: "accomplice" }, pack, seed: 900 + go });
    for (let k = 0; k < 2000 && G.phase !== "accuse" && G.phase !== "done"; k++) { if (G.phase === "result" && !rules.waiting(G).length) { rules.goOn(G, pack); continue; } for (let p = 0; p <= 4; p++) { const m = brain.choose(rules.view(G, p), pack, () => rules.rand(R)); if (m) { rules.act(G, p, m, pack); break; } } }
    if (G.phase === "done") continue;
    const bad = G.accomplice, good = [0, 1, 2, 3].filter((i) => i !== bad);
    for (const i of good) assert.ok(rules.act(G, i + 1, { act: "accuse", who: found ? bad : -1 }, pack));
    assert.ok(rules.act(G, bad + 1, { act: "accuse", who: -1 }, pack));
    assert.equal(G.final.caught, found);
    const pics = G.hand.slice(0, 3);
    assert.ok(rules.act(G, 0, { act: "show", group: 1, pics }, pack));
    assert.equal(G.final.pics.filter((x) => !pics.includes(x)).length, found ? 0 : 1);
    for (const p of [1, 2, 3, 4]) { const v = rules.view(G, p); assert.ok(v.final.false === null && v.final.culprit === null, "nobody is told which is false"); }
    assert.ok(rules.act(G, good[0] + 1, { act: "vote", group: 1 }, pack) && rules.act(G, good[1] + 1, { act: "vote", group: 1 }, pack) && rules.act(G, good[2] + 1, { act: "vote", group: 0 }, pack) && rules.act(G, bad + 1, { act: "vote", group: 0 }, pack));
    assert.equal(G.over.won, found, "two against one, or two against three");
  }
});
test("the computers win a fair share: neither hopeless nor certain", () => {
  const rate = (n, level, mode = "classic") => { let won = 0; for (let go = 0; go < 60; go++) won += playOut(rules.newGame({ n, options: { level, mode }, pack, seed: go * 77 + n })).over.won; return won / 60; };
  const r = Object.fromEntries([[1, "easy"], [1, "normal"], [3, "normal"], [3, "hard"], [6, "normal"]].map(([n, l]) => [`${n} ${l}`, rate(n, l)]));
  console.log("won:", JSON.stringify(r), "accomplice:", rate(4, "normal", "accomplice"));
  assert.ok(Object.values(r).every((x) => x > 0.1));
});
