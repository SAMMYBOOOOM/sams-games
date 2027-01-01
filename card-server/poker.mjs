// Rooms for Big 2 and Dou Dizhu. The host starts when everyone is there, and computer players take the
// seats that are left. They also play for anyone who leaves or is away for a while.
import * as bigBrain from "../site/poker/big2/computer.js";
import * as big2 from "../site/poker/big2/rules.js";
import * as ddzBrain from "../site/poker/doudizhu/computer.js";
import * as doudizhu from "../site/poker/doudizhu/rules.js";
import { RuleError, shuffled } from "./game.mjs";
import { Rooms } from "./rooms.mjs";

export const GAMES = { big2: { rules: big2, brain: bigBrain }, doudizhu: { rules: doudizhu, brain: ddzBrain } };
const TIMES = { turn: 30000, away: 15000, computer: 1100, grace: 700 }; // milliseconds
const fail = (code) => { throw new RuleError(code); };
const kindOf = (m) => (typeof m.kind === "string" && Object.hasOwn(GAMES, m.kind) ? m.kind : fail("bad_message"));

export class PokerRooms extends Rooms {
  constructor({ times = {}, ...options } = {}) {
    super(options);
    this.times = { ...TIMES, ...times };
    this.waits = new Map(); // room code -> timer
  }
  seatsIn(room) { return GAMES[room.kind].rules.SEATS; }
  settings(m) { return { kind: kindOf(m), timer: m.timer === true }; }
  listed(room) { return { kind: room.kind, timer: room.timer }; }
  handle(conn, m) {
    if (!conn.room && m.t === "join") { // the code may belong to the other game
      const { code, kind } = this.find(m.code);
      if (kind !== kindOf(m)) return conn.send({ t: "goto", kind, code });
    }
    super.handle(conn, m);
  }
  // A match has places round the table: each is a seat number, or -1 for a computer player.
  shown(room, at) {
    const g = room.match, base = { kind: room.kind, timer: room.timer, size: this.seatsIn(room), now: this.now(), game: null };
    if (!g) return base;
    const people = g.places.map((i) => (i < 0 ? { bot: true } : { name: room.seats[i].name, online: this.sockets.has(room.seats[i]), gone: !!room.seats[i].gone }));
    return { ...base, game: { ...GAMES[room.kind].rules.view(g.state, g.places.indexOf(at)), round: g.round, score: g.score, deadline: g.deadline, limit: this.times.turn, people } };
  }
  command(conn, m) {
    const { room, seat } = conn, at = room.seats.indexOf(seat), g = room.match, { rules } = GAMES[room.kind];
    const hostOnly = () => { if (room.host !== seat.token) fail("host_only"); };
    if (m.t === "leave") return this.unseat(room, seat, "left");
    if (m.t === "start") {
      hostOnly();
      if (g) fail("already_started");
      if (room.seats.length < 2) fail("player_count");
      const places = shuffled([...room.seats.keys(), ...Array(rules.SEATS - room.seats.length).fill(-1)]);
      room.match = { places, round: 0, score: places.map(() => 0) };
      this.deal(room);
    } else if (!g) fail("wrong_phase");
    else if (m.t === "place") {
      const place = g.places.indexOf(at);
      if (g.state.winner !== null) fail("wrong_phase");
      if (g.state.turn !== place) fail("not_your_turn");
      if (!rules.play(g.state, place, m)) fail("bad_target");
      this.played(room);
    } else if (m.t === "next") {
      if (g.state.winner === null) return; // two players pressed it
      this.deal(room);
    } else if (m.t === "lobby") {
      hostOnly();
      if (g.state.winner === null) fail("wrong_phase");
      room.seats = room.seats.filter((s) => !s.gone);
      room.match = null;
    } else fail("bad_message");
    this.update(room);
  }
  deal(room) {
    const g = room.match;
    g.round++;
    g.state = GAMES[room.kind].rules.newRound();
    this.played(room);
  }
  played(room) {
    const g = room.match;
    if (g.state.winner !== null) g.state.points.forEach((n, p) => { g.score[p] += n; });
    g.since = this.now();
    g.deadline = room.timer && g.state.winner === null ? this.now() + this.times.turn : null;
  }
  removed() {} // the computer carries on for them
  update(room) {
    super.update(room);
    this.wait(room);
  }
  // Plays for a computer's seat, or for someone who is away or out of time, when it is time to.
  wait(room) {
    clearTimeout(this.waits.get(room.code));
    this.waits.delete(room.code);
    const g = room.match;
    if (!g || g.state.winner !== null || this.rooms.get(room.code) !== room || !room.seats.some((s) => this.sockets.has(s))) return;
    const seat = room.seats[g.places[g.state.turn]], now = this.now(), { computer, away, grace } = this.times;
    let at = Infinity;
    if (!seat || seat.gone) at = now + computer;
    else {
      if (g.deadline) at = g.deadline + grace;
      if (!this.sockets.has(seat)) at = Math.min(at, Math.max(g.since + computer, (seat.awaySince ?? now) + away));
    }
    if (at === Infinity) return;
    this.waits.set(room.code, setTimeout(() => {
      this.waits.delete(room.code);
      if (this.rooms.get(room.code) !== room || room.match !== g || g.state.winner !== null) return;
      try { this.stand(room); } catch (e) { console.error("A computer player failed:", e); }
    }, Math.max(0, at - now)).unref());
  }
  stand(room) {
    const g = room.match, { rules, brain } = GAMES[room.kind], { turn } = g.state, view = rules.view(g.state, turn);
    if (!rules.play(g.state, turn, brain.choose(view, "medium"))) throw new Error("not allowed");
    this.played(room);
    this.update(room);
  }
}
