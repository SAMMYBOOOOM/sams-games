// The look-ahead behind the xiangqi and shogi computer players: alpha-beta search, one move deeper
// each time until it runs out of depth or time. Used only by the page.
//
// A game gives a position with: side (to move), h1 and h2 (two numbers that identify it),
//   moves(list, capturesOnly)  adds its moves, as numbers below 2^15 with the destination in bits 7 to 13
//   make(m) and undo()         make returns false, changing nothing, if it leaves the king in check
//   pass() and unpass()        give up a move, to test how strong a position is
//   check()                    whether the side to move is in check
//   score()                    how good it looks for the side to move, in about hundredths of a pawn
//   gain(m)                    above 0 for a capture or promotion, and more for better ones
//   stuck()                    the value for the side to move of having no move: -1 for a loss, 0 for a draw
//   mayPass()                  optional: false when giving up a move would mislead, as in chess endings
export const WIN = 30000, SURE = 29000; // a score past SURE is a forced win
const FAR = 48;
const BITS = 18, SIZE = 1 << BITS, EXACT = 1, LOW = 2, HIGH = 3;
const OUT = {};

// root is a list of { m, value }: value is set if that move ends the game or should count as level.
// noise makes the choice less exact: moves up to that much worse can be chosen. calm is whether to
// play out captures before judging a position.
export function search(pos, root, { depth: deepest, ms, noise = 0, calm = true }, random = Math.random) {
  const until = Date.now() + ms;
  const keys = new Int32Array(SIZE), best = new Int16Array(SIZE), values = new Int16Array(SIZE), kinds = new Uint8Array(SIZE), depths = new Int8Array(SIZE);
  const history = new Int32Array(1 << 15), killers = new Int32Array(FAR * 4), path1 = new Int32Array(FAR * 4), path2 = new Int32Array(FAR * 4);
  let nodes = 0;
  const clock = () => { if ((++nodes & 511) === 0 && Date.now() > until) throw OUT; };
  const lists = Array.from({ length: FAR * 4 }, () => []), ranks = Array.from({ length: FAR * 4 }, () => []);
  // The moves of this position, with a number for how soon to try each.
  const gather = (ply, capturesOnly, first) => {
    const list = lists[ply], rank = ranks[ply];
    list.length = rank.length = 0;
    pos.moves(list, capturesOnly);
    for (const m of list) {
      const gain = pos.gain(m);
      rank.push(m === first ? 1e9 : gain > 0 ? 1e8 + gain : m === killers[ply * 2] || m === killers[ply * 2 + 1] ? 9e7 : history[m]);
    }
    return list;
  };
  const pick = (ply, n) => { // brings the best of the rest to place n
    const list = lists[ply], rank = ranks[ply];
    let top = n;
    for (let i = n + 1; i < list.length; i++) if (rank[i] > rank[top]) top = i;
    const m = list[top], r = rank[top];
    list[top] = list[n]; rank[top] = rank[n];
    list[n] = m; rank[n] = r;
    return m;
  };
  function captures(alpha, beta, ply, more) {
    clock();
    const now = pos.score();
    if (now >= beta || more === 0 || ply > FAR * 4 - 4) return now;
    if (now > alpha) alpha = now;
    let top = now;
    const list = gather(ply, true, 0);
    for (let n = 0; n < list.length; n++) {
      const m = pick(ply, n);
      if (!pos.make(m)) continue;
      const v = -captures(-beta, -alpha, ply + 1, more - 1);
      pos.undo();
      if (v > top) { top = v; if (v > alpha) alpha = v; if (v >= beta) break; }
    }
    return top;
  }
  function look(depth, alpha, beta, ply, mayPass) {
    clock();
    for (let i = ply - 4; i >= 0; i -= 2) if (path1[i] === pos.h1 && path2[i] === pos.h2) return 0;
    path1[ply] = pos.h1;
    path2[ply] = pos.h2;
    const check = pos.check();
    if (check && ply < FAR) depth++;
    if (depth <= 0 || ply > FAR * 2) return calm ? captures(alpha, beta, ply, 8) : pos.score();
    const slot = pos.h1 & SIZE - 1, known = keys[slot] === pos.h2 && kinds[slot];
    if (known && depths[slot] >= depth) {
      let v = values[slot];
      if (v > SURE) v -= ply; else if (v < -SURE) v += ply;
      if (known === EXACT || (known === LOW && v >= beta) || (known === HIGH && v <= alpha)) return v;
    }
    if (mayPass && !check && pos.mayPass?.() !== false && depth >= 3 && Math.abs(beta) < SURE && pos.score() >= beta) {
      pos.pass();
      const v = -look(depth - 3, -beta, -beta + 1, ply + 1, false);
      pos.unpass();
      if (v >= beta) return v > SURE ? beta : v;
    }
    let top = -Infinity, choice = 0, tried = 0;
    const old = alpha, list = gather(ply, false, known ? best[slot] : 0);
    for (let n = 0; n < list.length; n++) {
      const m = pick(ply, n), quiet = ranks[ply][n] < 9e7;
      if (quiet && !check && depth <= 2 && tried > 10 + depth * 14 && top > -SURE) break; // the rest are unlikely to matter
      if (!pos.make(m)) continue;
      tried++;
      let v;
      if (tried === 1) v = -look(depth - 1, -beta, -alpha, ply + 1, true);
      else {
        const less = quiet && !check && depth >= 3 && tried > 4 ? (tried > 16 && depth > 3 ? 2 : 1) : 0;
        v = -look(depth - 1 - less, -alpha - 1, -alpha, ply + 1, true);
        if (v > alpha && less) v = -look(depth - 1, -alpha - 1, -alpha, ply + 1, true);
        if (v > alpha && v < beta) v = -look(depth - 1, -beta, -alpha, ply + 1, true);
      }
      pos.undo();
      if (v > top) { top = v; choice = m; }
      if (v > alpha) alpha = v;
      if (v >= beta) {
        if (quiet) {
          if (killers[ply * 2] !== m) { killers[ply * 2 + 1] = killers[ply * 2]; killers[ply * 2] = m; }
          history[m] = Math.min(8e7, history[m] + depth * depth);
        }
        break;
      }
    }
    if (!tried) return pos.stuck() * (WIN - ply);
    keys[slot] = pos.h2;
    best[slot] = choice;
    values[slot] = top > SURE ? top + ply : top < -SURE ? top - ply : top;
    kinds[slot] = top >= beta ? LOW : top > old ? EXACT : HIGH;
    depths[slot] = depth;
    return top;
  }

  const order = root.map((r) => ({ ...r, by: random() })).sort((a, b) => a.by - b.by);
  let answer = order[0].m, reached = 0, score = 0;
  path1[0] = pos.h1;
  path2[0] = pos.h2;
  try {
    for (let depth = 1; depth <= deepest; depth++) {
      let top = -Infinity;
      const scores = new Map();
      for (const r of order) {
        let v = r.value;
        if (v === undefined) {
          const floor = Math.max(-WIN * 2, top - noise);
          pos.make(r.m);
          v = top === -Infinity ? -look(depth - 1, -WIN * 2, WIN * 2, 1, true) : -look(depth - 1, -floor - 1, -floor, 1, true);
          if (top !== -Infinity && v > floor) v = -look(depth - 1, -WIN * 2, -floor, 1, true);
          pos.undo();
          if (v <= floor) v = -WIN * 2; // only known to be worse
        }
        scores.set(r, v);
        if (v > top) { top = v; if (!noise) answer = r.m; } // even if time runs out now, this is better
      }
      order.sort((a, b) => scores.get(b) - scores.get(a));
      reached = depth;
      score = top;
      if (noise && top < SURE) {
        let high = -Infinity;
        for (const r of order) {
          const v = scores.get(r) + random() * noise;
          if (scores.get(r) >= top - noise && v > high) { high = v; answer = r.m; }
        }
      } else answer = order[0].m;
      if (Math.abs(top) > SURE || Date.now() > until) break; // decided
    }
  } catch (e) { if (e !== OUT) throw e; }
  return { m: answer, score, depth: reached, nodes };
}

// Random numbers that are the same every time, for identifying positions.
export function stamps(count, seed) {
  let a = seed;
  return Int32Array.from({ length: count }, () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = (t + Math.imul(t ^ t >>> 7, 61 | t)) ^ t;
    return t ^ t >>> 14;
  });
}
// The moves to choose from. Once a position has come up before, a move can end the game by repeating
// it, so those are played out to see who would win. After a check, the other player's answer can also
// be the one that repeats it, and then whoever kept giving check loses.
export function rootMoves(s, rules, moves, times) {
  const seen = new Map();
  for (const [k] of s.seen) seen.set(k, (seen.get(k) ?? 0) + 1);
  if (![...seen.values()].some((n) => n >= times - 1)) return moves.map((m) => ({ m }));
  const after = (from, m) => { const next = structuredClone(from); rules.play(next, m); return next; };
  return moves.map((m) => {
    const next = after(s, rules.unpack(m));
    if (next.winner !== null) return { m, value: next.winner === -1 ? 0 : next.winner === s.turn ? WIN : -WIN };
    const loses = next.check && rules.movesFrom(next, -1).some((reply) => { const end = after(next, reply); return end.ended === "chase" && end.winner !== s.turn; });
    return loses ? { m, value: -WIN } : { m };
  });
}
