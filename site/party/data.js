// What there is in The House Always Moves, in numbers. The words are in words.js, and what each thing does is in rules.js.

// Every guest has a die of their own besides the plain one. A face is a number of steps, or coins: { c: 3 }.
// All are worth about as much as the plain die, but some are safer and some are wilder: see scripts/balance-party.mjs
export const PLAIN = [1, 2, 3, 4, 5, 6];
const c = (n) => ({ c: n });
export const DICE = {
  banana: [1, 1, 1, 6, 6, 7], ice: [3, 3, 3, 4, 4, 4], toast: [c(3), 1, 3, 5, 5, 6], egg: [2, 2, 3, 4, 5, 5],
  cactus: [c(-2), 2, 4, 5, 6, 6], sock: [1, 2, 3, 3, 5, 7], boba: [c(2), c(3), 4, 5, 5, 6], bao: [2, 3, 3, 4, 4, 5],
  roll: [1, 1, 3, 4, 5, 6], balloon: [0, 1, 4, 4, 5, 8], duck: [2, 3, 3, 3, 5, 6], pudding: [c(-3), c(4), 5, 5, 6, 6],
};
export const GUESTS = Object.keys(DICE);

// Friends who come along. Each can only be with one player at a time, and everyone has room for two.
// All of them add 1 to every roll, unless it says otherwise.
export const ALLIES = {
  happy: { rare: 1 },          // sniffs out the buried crown, and digs it up in passing
  malou: {},                   // hears trouble coming: you lose half as much on bad tiles
  wick: {},                    // shows what the plain die will roll next
  cherry: { plus: 2 },         // there are two of them, so they add 2
  sushi: {},                   // a roll of 1 or 2 earns 4 coins
  lemon: {},                   // whoever takes something from you loses 4 coins
  pot: {},                     // everything in shops costs 3 less
  crab: {},                    // pinches a coin from everyone you pass
  clock: {},                   // rolls under 3 count as 3
  spoon: {},                   // 2 coins for every gold tile you pass
  button: {},                  // 2 coins at the start of each round
  key: {},                     // crowns cost 3 less
  bee: {},                     // nobody can steal from you
  piggy: {},                   // a coin for every 8 you have at the start of each round, up to 4
  star: {},                    // 3 more coins when you win a minigame
  marble: { plus: 0 },         // adds nothing at first, and 1 more every two rounds
};

// price: null is never sold. w: how often it turns up. need: what has to be chosen with it. late: likelier for whoever is behind
export const ITEMS = {
  double: { price: 5, w: 10 }, triple: { price: 9, w: 4, late: 1 }, pick: { price: 7, w: 6, need: "number" }, careful: { price: 2, w: 7, need: "small" }, spring: { price: 5, w: 8 },
  back: { price: 3, w: 4 }, syrup: { price: 3, w: 6, need: "guest" }, swap: { price: 7, w: 5, need: "guest", late: 1 }, cab: { price: 5, w: 5, need: "guest" }, cloche: { price: 14, w: 2, late: 1 },
  glove: { price: 5, w: 6, need: "guest" }, magnet: { price: 4, w: 5, need: "guest" }, butter: { price: 2, w: 6 }, trap: { price: 3, w: 6 }, biscuit: { price: 6, w: 4, need: "guest" },
  lid: { price: 3, w: 6 }, crank: { price: 2, w: 5 }, shake: { price: 3, w: 4 }, kite: { price: 5, w: 5 }, cookie: { price: null, w: 6 }, spoon: { price: 3, w: 5 },
  letter: { price: 7, w: 5 }, popper: { price: 4, w: 5 }, soup: { price: 10, w: 2, need: "guest", late: 1 }, ticket: { price: 4, w: 5 }, rope: { price: 4, w: 5, need: "guest" },
};
export const MEAN = ["glove", "magnet", "biscuit", "syrup", "soup", "butter", "trap", "popper"]; // not when everyone is on the same side
export const POCKET = 3; // how many a player can carry

// What the house can do at the start of a round. ask: everyone has to answer first. alone: only when several play against each other
export const EVENTS = {
  dark: { w: 3 }, auction: { w: 3, ask: "bid" }, musical: { w: 4 }, rain: { w: 4 }, tax: { w: 2, alone: 1 }, sale: { w: 4 }, twins: { w: 3 }, shuffle: { w: 3 }, ice: { w: 3 }, hurry: { w: 3 },
  syrup: { w: 2 }, parcels: { w: 4 }, friends: { w: 2 }, treasure: { w: 3 }, backwards: { w: 2 }, feast: { w: 3 }, mice: { w: 3 }, hand: { w: 3 }, toast: { w: 3, ask: "vote", alone: 1 }, bet: { w: 3, ask: "bet", alone: 1 },
  pass: { w: 2 }, boss: { w: 3 }, duel: { w: 3, alone: 1 }, lucky: { w: 3, ask: "number" }, market: { w: 3 },
};
// Good luck and bad luck
export const MOON = ["coins", "item", "ally", "near", "ticket", "double", "bloom"];
export const THIRTEEN = ["coins", "item", "home", "gift", "ally", "sticky", "all"];

// Crowns at the end for what was done most of. Which ones might be given is shown from the start.
export const BONUS = ["mini", "walker", "gold", "unlucky", "items", "friends", "events", "duels", "shopper"];

export const CROWN = 20, START = 10, SAFE = { casual: { luck: 1, every: 2, bonus: 2 }, competitive: { luck: 0, every: 4, bonus: 1 } };
export const ROUNDS = [6, 9, 12, 16];
// Prizes for a minigame by place, for two players up to eight
export const PRIZES = { 2: [8, 3], 3: [9, 5, 2], 4: [10, 6, 4, 2], 5: [10, 7, 5, 3, 2], 6: [10, 8, 6, 4, 3, 2], 7: [10, 8, 6, 5, 4, 3, 2], 8: [10, 8, 7, 6, 5, 4, 3, 2] };
