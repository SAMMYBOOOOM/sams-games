// How the computers play the board: which die, which item, which way, what to buy. They only use what view() in rules.js
// gives a player, plus how the board is laid out. skill goes from 0 to 1, as in minis.js.
import { BOARDS } from "./boards.js";
import { ALLIES, DICE, ITEMS, PLAIN } from "./data.js";
import { canPay, costs, exits, far, price, rivals } from "./rules.js";

const sum = (l) => l.reduce((a, b) => a + b, 0), avg = (die) => sum(die.map((f) => (typeof f === "object" ? f.c * 0.25 : f))) / die.length;
const WORTH = { gold: 3, toll: -3, gift: 3, event: 1.5, bell: 5, moon: 6, thirteen: -5, duel: 1, shop: 2, start: 5, part: 0.5 };
// How good it is to come to a tile with so many steps left
function look(S, p, at, left, how, deep = 0, goal) { let s = 0; if (S.crowns.includes(at) && canPay(S, p, price(S, p))) s += 40 - deep; if (S.buried === at) s += 30; if (S.traps?.[at] && S.traps[at].by !== p) s -= 3; if (!left) return s + (WORTH[S.tiles[at]] ?? 0) * (S.rounds - S.round < 3 && ["gold", "toll"].includes(S.tiles[at]) ? 2 : 1); const out = exits(S, at, { ...how, prev: how.prev }); return s + Math.max(...out.slice(0, 3).map((x) => (deep > 9 ? 0 : look(S, p, x, left - 1, { ...how, prev: at }, deep + 1, goal)))); }
const wantsCrown = (S, p) => S.players[p].coins >= price(S, p) * 0.45 || S.round < 3;
function steer(S, p, options, left, how, skill) { // the way at a fork
  const score = options.map((to) => look(S, p, to, Math.min(left - 1, 7), { ...how, prev: S.players[p].at }) * 0.5 - (wantsCrown(S, p) ? far(S, to, S.crowns, how.free ? { free: true } : {}) * 1.1 : 0)); return options[score.indexOf(Math.max(...score))];
}
function chooseDie(S, p, skill, rnd, left = null) {
  const w = S.players[p], plus = sum(w.allies.map((a) => ALLIES[a].plus ?? 1)), d = far(S, w.at, S.crowns), how = { free: S.mode === "teams", back: S.event === "backwards" };
  const value = (die) => sum(die.map((f) => { const n = (typeof f === "object" ? 0 : f) + plus; let s = typeof f === "object" ? f.c : 0; if (S.crowns.length && n >= d && canPay(S, p, price(S, p))) s += 30; else s += n * (wantsCrown(S, p) ? 0.9 : 0.35); let at = w.at, k = n; while (k-- > 0) { const o = exits(S, at, how); at = o[0]; } return s + (WORTH[S.tiles[at]] ?? 0) * 0.8; })) / die.length;
  const a = value(S.seen ? [S.seen] : PLAIN), b = value(DICE[w.guest]); return rnd() < 0.25 * (1 - skill) ? (rnd() < 0.5 ? "plain" : "own") : a >= b ? "plain" : "own";
}
function chooseItem(S, p, skill, rnd) {
  const w = S.players[p], foes = rivals(S, p), d = far(S, w.at, S.crowns), rich = canPay(S, p, price(S, p)), last = S.rounds - S.round, lead = [...foes].sort((a, b) => S.players[b].crowns - S.players[a].crowns || S.players[b].coins - S.players[a].coins)[0], list = [];
  w.items.forEach((item, i) => {
    const o = { item: i, to: null, n: null }, put = (s, more = {}) => list.push([s * (0.6 + rnd() * 0.8 * (1.2 - skill)) + (last < w.items.length ? 2 : 0), { ...o, ...more }]), plenty = foes.filter((q) => S.players[q].coins > 4).sort((a, b) => S.players[b].coins - S.players[a].coins)[0];
    if (item === "double") put(rich && d > 4 && d < 15 ? 7 : 3); else if (item === "triple") put(rich && d > 7 && d < 22 ? 9 : 3); else if (item === "pick") put(rich && d >= 1 && d <= 9 ? 11 : 1, { n: rich ? Math.min(6, Math.max(1, d)) : 6 });
    else if (item === "careful") { const best = [1, 2, 3].map((n) => { let at = w.at; for (let k = 0; k < n + w.allies.length; k++) at = exits(S, at)[0]; return [(WORTH[S.tiles[at]] ?? 0) + (rich && n + w.allies.length >= d ? 12 : 0), n]; }).sort((a, b) => b[0] - a[0])[0]; put(best[0] - 2, { n: best[1] }); } else if (item === "spring") put(rich && d > 3 && d < 13 ? 6 : 2.5);
    else if (item === "back") { const b = far(S, w.at, S.crowns, { back: true }); put(rich && b < 7 && b < d - 4 ? 9 : 0); } else if (item === "ticket") put(d < 8 && canPay(S, p, Math.ceil(price(S, p) / 2)) ? 9 : 0.5); else if (item === "cloche") put(rich ? 20 : 1); else if (item === "swap" || item === "cab") { const q = foes.concat(item === "cab" ? [] : []).map((q) => [far(S, S.players[q].at, S.crowns), q]).sort((a, b) => a[0] - b[0])[0]; if (q) put(rich && q[0] < d - 5 ? 10 : 0, { to: q[1] }); }
    else if (["glove", "syrup"].includes(item) && foes.length) put(item === "glove" ? (plenty !== undefined ? 6 : 0) : 3, { to: item === "glove" ? plenty ?? lead : lead }); else if (item === "magnet") { const q = foes.find((q) => S.players[q].items.length); if (q !== undefined) put(4, { to: q }); } else if (item === "biscuit") { const q = foes.find((q) => S.players[q].allies.length); if (q !== undefined) put(7, { to: q }); } else if (item === "soup" && foes.length) { const q = plenty ?? lead; put(S.players[q].coins - w.coins > 8 ? 9 : -1, { to: q }); }
    else if (item === "rope" && foes.length) { const q = foes.map((q) => [far(S, S.players[q].at, S.crowns), q]).sort((a, b) => a[0] - b[0])[0]; put(q[0] < 7 && d > 9 ? 5 : 0.5, { to: q[1] }); } else if (item === "kite") put(!rich && foes.some((q) => canPay(S, q, price(S, q)) && far(S, S.players[q].at, S.crowns) < 7) ? 5 : 0.3); else if (item === "popper") put(1 + 2.5 * foes.filter((q) => Math.min(far(S, w.at, [S.players[q].at]), far(S, S.players[q].at, [w.at])) <= 4).length);
    else if (item === "butter" || item === "trap") { if (!S.traps[w.at]) put(2.5); } else put({ cookie: 5, letter: 6, lid: 2, spoon: 3, crank: 0.8, shake: 0.5 }[item] ?? 1);
  });
  const best = list.filter(([, o]) => ITEMS[w.items[o.item]].need !== "guest" || o.to !== null).sort((a, b) => b[0] - a[0])[0]; return best && best[0] > 1.5 && rnd() < 0.55 + 0.45 * skill ? best[1] : { item: null };
}
// What to answer. S is the view of this player, with S.ask
export function decide(S, p, skill = 0.5, rnd = Math.random) {
  const a = S.ask, w = S.players[p], id = a.id, any = (l) => l[Math.floor(rnd() * l.length)], foes = rivals(S, p); switch (a.kind) {
    case "choose": return { id, die: chooseDie(S, p, skill, rnd), ...chooseItem(S, p, skill, rnd) };
    case "fork": return { id, to: rnd() < 0.3 * (1 - skill) ? any(a.options) : steer(S, p, a.options, a.left, { free: S.mode === "teams", back: S.walk?.back }, skill) };
    case "shop": { const spare = w.coins - (far(S, w.at, S.crowns) < 12 ? price(S, p) : 0), best = a.stock.map((t, i) => [t.ally ? 7 : { cloche: 9, pick: 6, double: 5, triple: 6, spring: 4, letter: 6, biscuit: 5, glove: 5, ticket: 5, swap: 4 }[t.item] ?? 1.5, i, t]).filter(([, , t]) => costs(S, p, t) <= w.coins && (t.ally ? !S.players.some((q) => q.allies.includes(t.ally)) : w.items.length < 3)).filter(([s, , t]) => costs(S, p, t) <= Math.max(spare, w.coins * 0.35 * (1 - skill) + 2)).sort((x, y) => y[0] - x[0])[0]; return { id, buy: best && best[0] > 2 && rnd() < 0.85 ? best[1] : null }; }
    case "rival": return { id, to: skill > 0.4 ? [...a.options].sort((x, y) => S.players[y].coins - S.players[x].coins)[0] : any(a.options) };
    case "vote": { const list = S.players.map((_, i) => i).filter((i) => i !== p).sort((x, y) => S.players[x].crowns - S.players[y].crowns || S.players[x].coins - S.players[y].coins); return { id, to: rnd() < 0.6 ? list[0] : any(list) }; }
    case "bet": return { id, to: rnd() < 0.5 ? p : Math.floor(rnd() * S.players.length) };
    case "bid": { const top = a.prize.crown ? price(S, p) * (1 + 0.5 * rnd()) : a.prize.ally ? 8 : 5; return { id, n: Math.min(w.coins, Math.round(top * (0.5 + rnd() * 0.6))) }; }
    case "pick": return { id, n: a.options.map((k, i) => [ITEMS[k].price ?? 6, i]).sort((x, y) => y[0] - x[0])[0][1] };
    case "number": return { id, n: 1 + Math.floor(rnd() * 6) };
    case "square": { const d = S.side, gain = (n) => { let g = 0; for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [1, -1], [-1, 0], [0, -1], [-1, -1], [-1, 1]]) { let k = 0, x = (n % d) + dx, y = Math.floor(n / d) + dy; while (x >= 0 && y >= 0 && x < d && y < d) { const o = S.grid[y * d + x]; if (o < 0) break; if (o === p) { g += k; break; } k++; x += dx; y += dy; } } const x = n % d, y = Math.floor(n / d), edge = (x === 0 || x === d - 1 ? 1 : 0) + (y === 0 || y === d - 1 ? 1 : 0); return g * 2 + edge * (0.5 + skill) + rnd(); }; return { id, n: S.grid.flatMap((o, i) => (o < 0 ? [[gain(i), i]] : [])).sort((x, y) => y[0] - x[0])[0][1] }; }
    default: return { id };
  }
}
export { BOARDS, avg };
