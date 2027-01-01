// Chess clocks: a total time for each player, with seconds added after every move. Used by the page
// and by the room server.
//
// A time is { base, inc } in seconds. A game being timed has clocks (milliseconds for each player, as
// they were when this turn began) and deadline (when the player to move runs out, or null).
export const PRESETS = { bullet: [[60, 0], [120, 1]], blitz: [[180, 0], [180, 2], [300, 0], [300, 3]], rapid: [[600, 0], [600, 5], [900, 10]], classical: [[1800, 0], [1800, 20]] };
export const LEAST = 30, MOST = 3 * 3600, MOST_ADDED = 60;
const whole = (n, least, most) => Number.isInteger(n) && n >= least && n <= most;
// What a page asked for, or null if that isn't a time.
export const readTime = (t) => (t && whole(t.base, LEAST, MOST) && whole(t.inc, 0, MOST_ADDED) ? { base: t.base, inc: t.inc } : null);

export const fullClocks = (time) => (time ? [time.base * 1000, time.base * 1000] : null);
// The player's turn is over. "added" is whether they get their extra seconds.
export function stop(g, time, player, now, added) {
  if (g.clocks && g.deadline) g.clocks[player] = Math.max(0, g.deadline - now) + (added ? time.inc * 1000 : 0);
  g.deadline = null;
}
// Who wins when the player to move runs out of time. A game's rules can say that the other side
// couldn't win anyway, and then it is a draw.
export const winnerOnTime = (g, rules) => (rules.canWin && !rules.canWin(g, 1 - g.turn) ? -1 : 1 - g.turn);
