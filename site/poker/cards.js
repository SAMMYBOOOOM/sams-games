// A pack of cards, and the turn-taking Big 2 and Dou Dizhu share. Used by the pages and the room server.
//
// A card is a number. 0 to 51 go from the threes up to the twos, which are high in both games, with the
// suits in order inside each rank: diamonds, clubs, hearts, spades. 52 and 53 are the two jokers.
export const rankOf = (c) => (c < 52 ? c >> 2 : c - 39), suitOf = (c) => c & 3; // ranks: 0 is a three, 11 an ace, 12 a two, 13 and 14 the jokers
export const inOrder = (cards) => [...cards].sort((a, b) => a - b);

export function shuffled(size) {
  const pack = Array.from({ length: size }, (_, i) => i), dice = crypto.getRandomValues(new Uint32Array(size));
  for (let i = size - 1; i > 0; i--) { const j = dice[i] % (i + 1); [pack[i], pack[j]] = [pack[j], pack[i]]; }
  return pack;
}
// What both games keep: hands; turn; table, the play to beat, or null; acts, what each player did last
// in this trick; gone, every card played; winner. They start with this.
export const newTrick = (hands, turn) => ({ hands, turn, table: null, passes: 0, acts: hands.map(() => null), gone: [], clear: false, winner: null });
// Plays cards (or null to pass) for whoever's turn it is, without asking whether they may.
export function lay(s, cards, kind) {
  const me = s.turn, n = s.hands.length;
  if (s.clear) { s.acts = s.acts.map(() => null); s.clear = false; }
  if (cards) {
    s.hands[me] = s.hands[me].filter((c) => !cards.includes(c));
    s.table = { by: me, cards, kind };
    s.passes = 0;
    s.acts[me] = cards;
    for (const c of cards) s.gone.push(c);
    if (!s.hands[me].length) { s.winner = me; return; }
    s.turn = (me + 1) % n;
  } else {
    s.acts[me] = "pass";
    s.turn = (me + 1) % n;
    if (++s.passes === n - 1) { s.table = null; s.passes = 0; s.clear = true; } // everyone else passed: a new trick
  }
}
// Whether these are different cards from this hand.
export const holds = (hand, cards) => Array.isArray(cards) && cards.length > 0 && cards.length <= hand.length && new Set(cards).size === cards.length && cards.every((c) => hand.includes(c));
// What one player can see. Nobody is ever sent more than this.
export function viewOf(s, at) {
  const { hands, ...rest } = s;
  return { ...rest, you: at, hand: inOrder(hands[at]), counts: hands.map((h) => h.length), ...(s.winner !== null ? { hands } : {}) };
}
export function byRank(hand) {
  const ranks = Array.from({ length: 15 }, () => []);
  for (const c of hand) ranks[rankOf(c)].push(c);
  return ranks;
}
