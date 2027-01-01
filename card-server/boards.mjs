// Rooms for the board games: two seats, and the game starts as soon as both are taken.
import { randomInt } from "node:crypto";
import * as banqi from "../site/boards/banqi/rules.js";
import * as chess from "../site/boards/chess/rules.js";
import * as endless from "../site/boards/endless/rules.js";
import * as matryoshka from "../site/boards/matryoshka/rules.js";
import * as shogi from "../site/boards/shogi/rules.js";
import * as ultimate from "../site/boards/ultimate/rules.js";
import * as xiangqi from "../site/boards/xiangqi/rules.js";
import { RuleError } from "./game.mjs";
import { Rooms } from "./rooms.mjs";

export const MOVE_TIME = 15000; // with the clock on, running out loses the round. A game's own moveTime comes first
const GRACE = 700;              // for a move that is still on its way
// Each game has newRound(starter) and play(state, move). A state has turn and winner: null while it
// is being played, then 0, 1, or -1 for a draw.
export const GAMES = { endless, matryoshka, ultimate, xiangqi, shogi, chess, banqi };
const REVIEWED = ["chess", "xiangqi", "shogi"]; // saved when they end, and reviewed at night
export const SHORTEST = 10; // moves. Anything shorter isn't worth a review
const rulesOf = (room) => GAMES[room.kind ?? "endless"]; // rooms saved before there were more games have no kind
const fail = (code) => { throw new RuleError(code); };

const kindOf = (m) => (m.kind === undefined ? "endless" : typeof m.kind === "string" && Object.hasOwn(GAMES, m.kind) ? m.kind : fail("bad_message"));

export class BoardRooms extends Rooms {
  constructor({ moveTime = null, archive = null, ...options } = {}) {
    super(options);
    this.archive = archive;
    this.moveTime = moveTime; // for tests: the same for every game
    this.clocks = new Map(); // room code -> timer
    for (const room of this.rooms.values()) if (room.match?.deadline) this.startClock(room); // after a restart
  }
  timeFor(room) { return this.moveTime ?? rulesOf(room).moveTime ?? MOVE_TIME; }
  get maxSeats() { return 2; }
  settings(m) { return { kind: kindOf(m), timer: m.timer === true }; }
  listed(room) { return { kind: room.kind ?? "endless", timer: room.timer }; }
  // Someone with the code may have opened another game's page. Send them to the right one.
  handle(conn, m) {
    if (!conn.room && m.t === "join") {
      const { code, kind = "endless" } = this.find(m.code);
      if (kind !== kindOf(m)) return conn.send({ t: "goto", kind, code });
    }
    super.handle(conn, m);
  }
  arrived(room) {
    if (room.seats.length < 2) return;
    room.match = { round: 1, starter: randomInt(2), score: [0, 0], late: false, deadline: null };
    this.begin(room);
  }
  begin(room) {
    const g = room.match;
    Object.assign(g, rulesOf(room).newRound(g.starter), { late: false });
    if (!REVIEWED.includes(room.kind)) return;
    room.games = (room.games ?? 0) + 1; // over the life of the room, so a game's code is never used twice
    g.review = `${room.code}-${room.games}`;
    g.moves = [];
  }
  // Saves a game that has ended, for the night's reviews.
  keep(room) {
    const g = room.match;
    if (!this.archive || !g?.moves || g.moves.length < SHORTEST) return;
    try {
      this.archive.add({ id: g.review, kind: room.kind, names: room.seats.map((s) => s.name), starter: g.starter, moves: g.moves, winner: g.winner, ended: g.late ? "late" : g.ended ?? "left", when: this.now() });
    } catch (e) { console.error("Could not save a game:", e.message); } // must not stop the room
    g.moves = null;
  }
  taken(code) { return super.taken(code) || !!this.archive?.has(code); }
  shown(room) {
    const { starter, seen, secret, moves, ...game } = room.match ?? {};
    // "now" lets the page work out how far its clock is from this one. Sending only the time left
    // would be wrong whenever a message is read late, as when a phone has been asleep.
    return { kind: room.kind ?? "endless", timer: room.timer, now: this.now(), game: room.match && { ...game, limit: this.timeFor(room) } };
  }

  command(conn, m) {
    const { room, seat } = conn, at = room.seats.indexOf(seat), g = room.match;
    if (m.t === "leave") return this.unseat(room, seat, "left");
    if (!g) fail("wrong_phase");
    if (m.t === "place") {
      if (g.winner !== null) fail("wrong_phase");
      if (g.turn !== at) fail("not_your_turn");
      if (!rulesOf(room).play(g, m)) fail("bad_target");
      if (g.moves && !m.resign && !m.declare) g.moves.push(rulesOf(room).pack(m));
      if (g.winner === null) this.startClock(room); // so the first move of a round is never timed
      else this.finish(room, g.winner); // not always whoever moved
    } else if (m.t === "next") {
      if (g.winner === null) return; // both players pressed it
      g.round++;
      g.starter = 1 - g.starter;
      this.begin(room);
    } else fail("bad_message");
    this.update(room);
  }
  finish(room, winner) {
    this.stopClock(room);
    room.match.winner = winner;
    if (winner >= 0) room.match.score[winner]++;
    this.keep(room);
  }
  startClock(room) {
    this.stopClock(room);
    if (!room.timer) return;
    room.match.deadline = this.now() + this.timeFor(room);
    this.clocks.set(room.code, setTimeout(() => {
      if (this.rooms.get(room.code) !== room || !room.match || room.match.winner !== null) return;
      room.match.late = true;
      this.finish(room, 1 - room.match.turn);
      this.update(room);
    }, this.timeFor(room) + GRACE).unref());
  }
  stopClock(room) {
    clearTimeout(this.clocks.get(room.code));
    this.clocks.delete(room.code);
    if (room.match) room.match.deadline = null;
  }

  // Whoever is left keeps the room and its code, and waits for someone to join.
  unseat(room, seat, why) {
    this.stopClock(room);
    if (room.match?.winner === null) this.keep(room);
    room.match = null;
    super.unseat(room, seat, why);
  }
}
