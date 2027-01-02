// All seven ways to play, which look the same to the page, the computers and the server.
import * as board from "./rules.js";
import * as deal from "./deal.js";
import * as duck from "./duck.js";

export const MODES = ["classic", "big", "sticky", "tower", "deal", "mercy", "duck"], LEVELS = ["easy", "normal", "hard", "champion", "like"];
export const PLACES = ["house", "seaside", "snow", "sweets", "moon"];
const of = (mode) => (mode === "duck" ? duck : mode === "deal" || mode === "mercy" ? deal : board);
export const isCards = (mode) => mode === "deal" || mode === "mercy";
export const sizes = (mode) => (isCards(mode) ? [2, 3, 4, 5] : mode === "tower" ? [2, 3, 4, 5, 6] : [2, 3, 4, 5, 6, 7, 8]), sizeFor = (mode, n) => sizes(mode).find((s) => s >= n) ?? sizes(mode).at(-1);
export const lengths = (mode) => (mode === "duck" ? [6, 10, 14] : ["classic", "big", "sticky"].includes(mode) ? [10, 20, 30, 0] : []); // rounds. 0: until one is left
export const newGame = (o) => of(o.mode).newGame(o), act = (S, p, m) => of(S.mode).act(S, p, m), view = (S, p, since) => of(S.mode).view(S, p, since);
// What people can choose, checked. old: what was chosen before
export function clean(o = {}, old = {}) {
  const pick = (k, list, or) => (list.includes(o[k]) ? o[k] : list.includes(old[k]) ? old[k] : or), yes = (k, or) => (typeof o[k] === "boolean" ? o[k] : typeof old[k] === "boolean" ? old[k] : or), mode = pick("mode", MODES, "classic"), l = lengths(mode);
  return { mode, place: pick("place", [...PLACES, "any"], "any"), light: pick("light", ["auto", "day", "evening", "night"], "auto"), level: pick("level", LEVELS, "normal"), speed: pick("speed", ["normal", "fast"], "normal"), timer: yes("timer", true), rounds: l.length ? pick("rounds", l, l[1]) : 0, jackpot: yes("jackpot", false), auction: yes("auction", true), double: yes("double", false), quick: yes("quick", false), powers: yes("powers", false) };
}
// How long the page takes to act something out, in milliseconds
export function lasts(e) {
  const walk = (n) => 500 + n * 330; switch (e.k) {
    case "roll": return 1700; case "walk": return walk(e.way.length); case "stomp": return 700 + e.way.length * 420; case "card": return 2600; case "jail": return 2600; case "caught": return 2600; case "sold": return 1900; case "over": return 1500; case "round": return 900; case "turn": return 350; case "answer": return 1100; case "broke": return 2600; case "swallow": return 1100; case "spit": return 1100;
    case "pay": return 950; case "stack": case "fall": case "swap": return 1300; case "buy": case "build": return 850; case "dawn": return 2400; case "plans": return 1500; case "fly": case "chairs": return 1200; case "bump": case "egg": case "lay": case "special": case "quake": case "rain": return 1000; case "salary": case "trick": return 650; case "use": return 1500; case "took": case "traded": case "grabbed": case "spread": case "banks": return 1400; case "paid": return 1200; case "nope": case "stopped": return 1300; case "lay": case "bank": return 800; case "draw": return 550; case "begin": return 600; case "clue": return 900; default: return 500;
  }
}
