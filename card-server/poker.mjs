// Rooms for the poker games: Big 2, Dou Dizhu, Safecrackers and Last Card. The host starts when everyone is there, and computer players take the
// seats that are left. They also play for anyone who leaves or is away for a while.
import * as bigBrain from "../site/poker/big2/computer.js";
import * as big2 from "../site/poker/big2/rules.js";
import * as ddzBrain from "../site/poker/doudizhu/computer.js";
import * as doudizhu from "../site/poker/doudizhu/rules.js";
import * as lastBrain from "../site/poker/lastcard/computer.js";
import * as lastcard from "../site/poker/lastcard/rules.js";
import * as safeBrain from "../site/poker/safecrackers/computer.js";
import * as safecrackers from "../site/poker/safecrackers/rules.js";
import { RuleError, shuffled } from "./game.mjs";
import { Rooms } from "./rooms.mjs";

export const GAMES = { big2: { rules: big2, brain: bigBrain }, doudizhu: { rules: doudizhu, brain: ddzBrain },
  safecrackers: { rules: safecrackers, brain: safeBrain, live: true }, lastcard: { rules: lastcard, brain: lastBrain, live: true } }; // live: everyone may act at any time
const TIMES = { turn: 30000, away: 15000, computer: 1100, grace: 700, live: 650 }; // milliseconds
const fail = (code) => { throw new RuleError(code); };
const kindOf = (m) => (typeof m.kind === "string" && Object.hasOwn(GAMES, m.kind) ? m.kind : fail("bad_message"));

export class PokerRooms extends Rooms {
  constructor({ times = {}, ...options } = {}) {
    super(options);
    this.times = { ...TIMES, ...times };
    this.waits = new Map(); // room code -> timer
  }
  seatsIn(room) { return GAMES[room.kind].rules.SEATS ?? GAMES[room.kind].rules.MAX; }
  settings(m) { const kind = kindOf(m), { live, rules } = GAMES[kind]; return live ? { kind, timer: !!rules.TURNS && m.timer === true, mode: rules.clean ? rules.clean(m.mode) : "basic", team: rules.clean && Number.isInteger(m.team) && m.team >= rules.MIN && m.team <= rules.MAX ? m.team : 4 } : { kind, timer: m.timer === true }; }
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
    const g = room.match, base = { kind: room.kind, timer: room.timer, size: this.seatsIn(room), mode: room.mode, team: room.team, now: this.now(), game: null };
    if (!g) return base;
    const people = g.places.map((i) => (i < 0 ? { bot: true } : { name: room.seats[i].name, online: this.sockets.has(room.seats[i]), gone: !!room.seats[i].gone }));
    const { live, rules } = GAMES[room.kind], view = rules.view(g.state, g.places.indexOf(at));
    if (live) return { ...base, game: { ...view, ...(rules.TURNS && { deadline: g.deadline ?? null, limit: this.times.turn }), people } }; // Safecrackers has a "limit" of its own
    return { ...base, game: { ...view, round: g.round, score: g.score, deadline: g.deadline, limit: this.times.turn, people } };
  }
  command(conn, m) {
    const { room, seat } = conn, at = room.seats.indexOf(seat), g = room.match, { rules } = GAMES[room.kind];
    const hostOnly = () => { if (room.host !== seat.token) fail("host_only"); };
    if (m.t === "leave") return this.unseat(room, seat, "left");
    if (GAMES[room.kind].live) return this.liveCommand(room, at, g, m, hostOnly);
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
  // Safecrackers and Last Card. The host picks the mode (in Last Card, the house rules) and how big the team is; computers make up the numbers.
  liveCommand(room, at, g, m, hostOnly) {
    const { rules } = GAMES[room.kind];
    if (m.t === "setup" || m.t === "start" || m.t === "lobby") hostOnly();
    if (m.t === "setup") {
      if (g) fail("wrong_phase");
      if (rules.clean) room.mode = rules.clean(m.mode, room.mode);
      else if (rules.MODES.includes(m.mode)) room.mode = m.mode;
      if (Number.isInteger(m.team) && m.team >= rules.MIN && m.team <= rules.MAX) room.team = m.team;
    } else if (m.t === "start") {
      if (g) fail("already_started");
      if (room.seats.length < 2) fail("player_count");
      const size = Math.max(room.team, room.seats.length);
      room.match = { places: shuffled([...room.seats.keys(), ...Array(size - room.seats.length).fill(-1)]), state: rules.newGame(size, room.mode) };
    } else if (!g) fail("wrong_phase");
    else if (m.t === "place") {
      if (!rules.act(g.state, g.places.indexOf(at), m)) fail("bad_target"); // usually someone else was quicker
    } else if (m.t === "lobby") {
      if (g.state.phase !== "done") fail("wrong_phase");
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
    const g = room.match, { live, rules } = GAMES[room.kind];
    if (live && g && room.timer && g.moment !== rules.moment(g.state)) { // a new turn, and a new time limit
      g.moment = rules.moment(g.state);
      g.deadline = rules.waiting(g.state).length ? this.now() + this.times.turn : null;
    }
    super.update(room);
    this.wait(room);
  }
  // Plays for a computer's seat, or for someone who is away or out of time, when it is time to.
  wait(room) {
    if (GAMES[room.kind].live) return this.waitLive(room);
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
  // With no turns, the computers' places are looked at now and then, in a random order, and the first
  // with something to do does it. People who left count as computers, and so do people who are away a while.
  // With a time limit, they also play for whoever has run out of it.
  waitLive(room, looked = []) { // looked: places that had nothing to do just now
    const g = room.match, game = GAMES[room.kind].rules, here = () => this.rooms.get(room.code) === room && room.match === g && room.seats.some((s) => this.sockets.has(s));
    if (!g || g.state.phase === "done" || !here()) { clearTimeout(this.waits.get(room.code)?.timer); return void this.waits.delete(room.code); }
    const { live, away, grace } = this.times, late = (p) => (room.timer && g.deadline && game.waiting(g.state).includes(p) ? g.deadline + grace : Infinity);
    const busy = g.places.filter((i) => i < 0 || room.seats[i].gone).length, due = (p) => {
      const seat = room.seats[g.places[p]], soon = this.now() + (game.pace ? live * game.pace(g.state) : Math.min(live, live * 3 / (busy || 1))); // a big team shouldn't be slow
      return !seat || seat.gone ? soon : Math.min(late(p), this.sockets.has(seat) ? Infinity : Math.max(soon, (seat.awaySince ?? this.now()) + away));
    };
    const at = Math.min(...[...g.places.keys()].filter((p) => !looked.includes(p)).map(due)), old = this.waits.get(room.code);
    const beat = game.beat?.(g.state); // after anything happens in Last Card, its effects are shown before a computer acts
    if (at === Infinity || (old && old.g === g && old.beat === beat && old.at <= at)) return; // other people's messages must not put it off
    clearTimeout(old?.timer);
    this.waits.set(room.code, { g, at, beat, timer: setTimeout(() => {
      this.waits.delete(room.code);
      if (!here()) return;
      const now = this.now(), { rules, brain } = GAMES[room.kind];
      const seen = [], ready = (p) => { const s = room.seats[g.places[p]]; return !s || s.gone || now >= late(p) || (!this.sockets.has(s) && now >= (s.awaySince ?? now) + away); };
      try {
        for (const p of shuffled([...g.places.keys()])) {
          if (!ready(p)) continue;
          seen.push(p);
          const m = brain.choose(rules.view(g.state, p));
          if (m && rules.act(g.state, p, m)) return this.update(room);
        }
      } catch (e) { return console.error("A computer player failed:", e); }
      this.waitLive(room, seen); // until someone's time away is up
    }, Math.max(0, at - this.now())).unref() });
  }
  stand(room) {
    const g = room.match, { rules, brain } = GAMES[room.kind], { turn } = g.state, view = rules.view(g.state, turn);
    if (!rules.play(g.state, turn, brain.choose(view, "medium"))) throw new Error("not allowed");
    this.played(room);
    this.update(room);
  }
}
