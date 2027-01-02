// The computer players of the card room, for both card games. They are given viewFor() of their own seat,
// the same as a person's browser, so they can't know more than a person could.
//
// Each possible move gets a guess of how much it changes the chance of winning the round, and the best is played.
//   easy     often plays anything that isn't plainly silly, and forgets what it has seen
//   normal   counts the cards on the table, but remembers and concludes little
//   hard     also remembers every card it has seen, and what wrong guesses and plays say about a hand
import { COPIES } from "./game.mjs";
import { CARDS, CASE } from "./deep.mjs";

export const LEVELS = ["easy", "normal", "hard"];
const number = (c) => c % 10, strange = (c) => c >= 10;
const clamp = (x) => Math.max(0, Math.min(1, x));

// What is known about the other hands: for each seat a list of [card, chance].
export function beliefs(view, me, level = "hard") {
  const deep = view.kind === "deep", left = new Map();
  const add = (c, n) => left.set(c, (left.get(c) ?? 0) + n);
  deep ? CARDS.forEach((c) => add(c, 1)) : COPIES.forEach((n, c) => add(c, n));
  if (deep && view.caseTaken) add(CASE, 1); // it is in play once a 15 has given it to someone
  for (const c of [...view.hand, ...view.open, ...view.players.flatMap((p) => p.played)]) if (left.has(c)) add(c, -1);

  const known = new Map(), not = new Map(), kept = new Map(); // seat: card, numbers it can't be, the last card played from two
  if (level !== "easy") for (const e of view.log) {
    const forget = (p) => { known.delete(p); not.delete(p); kept.delete(p); };
    switch (e.t) {
      case "play": {
        if (e.p === me) { if (e.card === 7 && !deep || e.card === 6 && deep) forget(e.target); break; }
        const had = known.get(e.p);
        forget(e.p);
        if (had !== undefined && had !== e.card && (deep || e.card !== 6)) known.set(e.p, had); // they played the other one
        else kept.set(e.p, e.card);
        if (number(e.card) === (deep ? 6 : 7) && e.target !== undefined) { // the two hands change places
          const a = known.get(e.p), b = known.get(e.target);
          forget(e.p); forget(e.target);
          if (a !== undefined) known.set(e.target, a);
          if (b !== undefined && e.target !== me) known.set(e.p, b);
        }
        if (number(e.card) === 1 && e.target !== undefined && e.target !== me) not.set(e.target, new Set([...(not.get(e.target) ?? []), e.guess])); // if right, they are out anyway
        break;
      }
      case "saw": known.set(e.target, e.card); break;
      case "compared": { const other = e.p === me ? e.target : e.p; known.set(other, e.p === me ? e.theirs : e.mine); break; }
      case "swapped": known.set(e.target, e.gave); break;
      case "discard": forget(e.p); break;
      case "took": forget(e.target); known.set(e.target, CASE); if (e.p !== me) forget(e.p); break;
      case "pool": for (const [p, c] of e.cards) known.set(p, c); break;
      case "dealt": e.ps.forEach(forget); break;
    }
  }
  for (const [p, c] of known) if (p !== me && !view.players[p].out && (level === "hard" || c === CASE) && left.get(c) > 0) add(c, -1); // nobody else can have it
  const hands = new Map();
  view.players.forEach((p, i) => {
    if (i === me || p.out || p.gone || !p.cards) return;
    const sure = known.get(i);
    if (sure !== undefined && (level === "hard" || sure === CASE)) return hands.set(i, [[sure, 1]]);
    const no = level === "hard" ? not.get(i) : null, last = level === "hard" ? kept.get(i) : undefined;
    let list = [...left].filter(([c, n]) => n > 0 && !no?.has(number(c)));
    if (!list.length) list = [...left].filter(([, n]) => n > 0);
    // People mostly play the lower of their two cards, so what is left is more often higher.
    list = list.map(([c, n]) => [c, n * (last !== undefined && number(c) < number(last) ? 0.55 : 1)]);
    const all = list.reduce((s, [, n]) => s + n, 0) || 1;
    hands.set(i, list.map(([c, n]) => [c, n / all]));
  });
  return { hands, left };
}

export function choose(view, me, level = "normal", random = Math.random) {
  const deep = view.kind === "deep", { hands, left } = beliefs(view, me, level);
  const alive = hands.size + 1, mine = view.players[me], chance = (i, f) => (hands.get(i) ?? []).reduce((s, [c, n]) => s + (f(c) ? n : 0), 0);
  const win = 1 / alive, rid = alive > 1 ? 1 / (alive - 1) - win : 0, lose = -win; // what it is worth if one of them goes out, or if I do
  const near = clamp(1 - view.deck / (alive * 2.2)); // how close the end of the deck is, when the highest card wins
  const tops = (c) => [...hands.keys()].reduce((s, i) => s * chance(i, (o) => number(o) < number(c)), 1);
  const worth = (c) => (c === undefined ? 0 : near * (tops(c) - win) * 0.9 + (1 - near) * win * (c === CASE ? -0.6 : (number(c) - 3.5) * 0.035) - (!deep && c === 9 ? 0.02 : 0));
  // Cards that haven't been seen, for what a draw might bring
  const unseen = [...left].filter(([, n]) => n > 0), total = unseen.reduce((s, [, n]) => s + n, 0) || 1;
  const draw = unseen.reduce((s, [c, n]) => s + worth(c) * n, 0) / total;
  const mad = deep ? mine.played.filter(strange).length : 0, risky = unseen.reduce((s, [c, n]) => s + (strange(c) || c === 8 ? n : 0), 0) / total;
  const check = (n) => (mine.shield || view.deck < alive ? 0 : 1 - (1 - risky) ** n);
  const ahead = (i) => { const p = view.players[i]; return (deep ? p.sane / 2 + p.mad / 3 : p.points / view.goal) * 0.02; }; // rather stop whoever is winning

  if (view.phase === "keep") {
    // Keeping a card that can be played next turn is better than two that can't.
    const order = [...view.hand].sort((a, b) => worth(b) - worth(a)), card = level === "easy" && random() < 0.5 ? view.hand[Math.floor(random() * view.hand.length)] : order[0];
    const under = [...view.hand];
    under.splice(under.indexOf(card), 1);
    return { t: "keep", card, under: under.sort((a, b) => a - b) };
  }
  if (view.phase === "deal") { // the lowest card goes to whoever is winning
    const cards = view.pool.map(([, c]) => c), seats = view.pool.map(([p]) => p);
    if (level === "easy") return { t: "deal", cards };
    const low = [...cards].sort((a, b) => number(a) - number(b)), rank = [...seats].sort((a, b) => ahead(b) - ahead(a));
    return { t: "deal", cards: seats.map((p) => low[rank.indexOf(p)]) };
  }

  const moves = [];
  for (const [key, o] of Object.entries(view.options ?? {})) {
    if (o.blocked) continue;
    const card = Number(key), rest = [...view.hand];
    rest.splice(rest.indexOf(card), 1);
    const r = rest[0];
    for (const side of deep ? [false, true] : [false]) {
      const how = deep ? (side ? o.mad : o.sane) : o;
      if (!how) continue;
      const n = number(card), base = worth(r) - (deep && strange(card) ? (check(mad + 1) - check(mad)) * win * 0.9 : 0);
      const out = (i, p) => (view.players[i].shield ? 0 : p * (rid + ahead(i)));
      const put = (score, extra = {}) => moves.push({ score, m: { t: "play", card, ...(deep ? { mad: side } : {}), ...extra } });
      if (!how.targets.length) {
        if (!deep && card === 9 || card === CASE || (n === 8 && deep && !(side && mad >= 2))) put(mine.shield && !(side && n === 8) ? base : lose * 3);
        else if (deep && side && n === 8) put(9); // wins the game
        else if (n === 4) put(base + (side ? 0.16 : 0.07) * win + (worth(r) > 0 ? 0.03 : 0));
        else if (!deep && n === 0) put(base + (view.players.some((p, i) => i !== me && !p.out && p.played.includes(0)) || mine.played.includes(0) ? 0 : 0.05));
        else if (!deep && n === 6) put(Math.max(worth(r), draw) + 0.06);
        else if (deep && side && n === 6) put(base + 0.03);
        else put(base - (!deep && n === 8 ? 0.03 : 0));
        continue;
      }
      for (const i of how.targets) {
        const at = hands.get(i) ?? [];
        if (n === 1) {
          for (let guess = 0; guess <= (deep ? 8 : 9); guess++) if (guess !== 1) put(base + out(i, chance(i, (c) => number(c) === guess || (side && number(c) === 1))), { target: i, guess });
        } else if (n === 2) put(base + (at.length > 1 ? 0.05 : 0) * win + (side ? 0.06 : 0) + ahead(i) * 0.1, { target: i });
        else if (n === 3 && side) put(base + out(i, view.players[i].insane ? 0 : 1), { target: i });
        else if (n === 3) put(base + out(i, chance(i, (c) => number(c) < number(r))) + (mine.shield ? 0 : lose) * chance(i, (c) => number(c) > number(r)), { target: i });
        else if (n === 5 && side) put(base + 0.14 + near * 0.1 + ahead(i), { target: i });
        else if (n === 5) {
          const bad = (c) => (deep ? number(c) === 8 : c === 9);
          if (i === me) put(bad(r) ? lose * 3 : draw + (base - worth(r)) - 0.005, { target: i });
          else put(base + out(i, chance(i, bad)) + near * at.reduce((s, [c, p]) => s + p * (number(c) - 4) * 0.03, 0), { target: i });
        } else put(at.reduce((s, [c, p]) => s + p * worth(c), 0) + (base - worth(r)) - 0.04 * win, { target: i }); // a swap: they will know my card
      }
    }
  }
  const fine = moves.filter((m) => m.score > lose * 2), list = fine.length ? fine : moves;
  if (level === "easy" && random() < 0.55) return list[Math.floor(random() * list.length)].m;
  const fuzz = { easy: 0.12, normal: 0.05, hard: 0.004 }[level];
  let best = null;
  for (const m of list) { const s = m.score + random() * fuzz; if (!best || s > best.s) best = { s, m: m.m }; }
  return best.m;
}
