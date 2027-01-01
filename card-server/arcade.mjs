// Rooms for the arcade: Rowdy Blocks, 2 to 6 players in real time. Each page works out its own moves at
// once and sends them here. The server makes the same moves with the same rules, decides what they do to
// the others, and sends everyone the news a few times a second. If a page and the server disagree, the page
// is sent its whole position again. Computers take empty places, and play for anyone who is away.
import { KITS, anyKit, drive } from "../site/arcade/rowdy/computer.js";
import * as rowdy from "../site/arcade/rowdy/rules.js";
import { RuleError } from "./game.mjs";
import { Rooms } from "./rooms.mjs";

const STEP = 50;          // milliseconds between looks at each match
const SEND = 90;          // at least this long between messages with news
const AWAY = 4000;        // offline this long, and a computer plays for them
const IDLE = 30000;       // the same for a page that is open but sends nothing
const SLACK = 2500;       // how far a slow connection may put a page's clock behind
const LATE = 5000;        // stones can't be put off for longer than this
const SAVE = 5000;
const fail = (code) => { throw new RuleError(code); };
const whole = (n) => (Number.isInteger(n) ? n : 0);

export class ArcadeRooms extends Rooms {
  constructor({ times = {}, ...options } = {}) {
    super(options);
    this.times = { away: AWAY, idle: IDLE, ...times };
    this.running = new Map(); // room code -> timer
    for (const room of this.rooms.values()) if (room.match) this.run(room); // after a restart
  }
  get maxSeats() { return rowdy.MAX; }
  get pace() { return { burst: 80, perSecond: 15 }; } // people act several times a second
  settings(m) {
    if (m.kind !== "rowdy") fail("bad_message");
    return { kind: "rowdy", options: rowdy.clean(m.options), size: this.sizeOf(m.size, 2) };
  }
  sizeOf(n, or) { return Number.isInteger(n) && n >= rowdy.MIN && n <= rowdy.MAX ? n : or; }
  listed(room) { return { kind: room.kind, style: rowdy.styleOf(room.options) }; }
  // A match has places: each is a seat number, or -1 for a computer.
  people(room) { return room.match.places.map((i) => (i < 0 ? { bot: true } : { name: room.seats[i].name, online: this.sockets.has(room.seats[i]), gone: !!room.seats[i].gone })); }
  shown(room, at) {
    const g = room.match, base = { kind: room.kind, options: room.options, size: room.size, kits: room.seats.map((s) => s.powers ?? []), now: this.now(), game: null };
    if (!g) return base;
    const p = g.places.indexOf(at), seat = room.seats[at];
    if (p >= 0) { g.M.players[p].log = []; seat.epoch = (seat.epoch ?? 0) + 1; seat.driven = false; } // the whole position is on its way, so moves made before it no longer count
    return { ...base, game: { ...rowdy.view(g.M, p), people: this.people(room), ack: seat?.done ?? 0, epoch: seat?.epoch ?? 0 } };
  }

  command(conn, m) {
    const { room, seat } = conn, at = room.seats.indexOf(seat), g = room.match;
    const hostOnly = () => { if (room.host !== seat.token) fail("host_only"); };
    switch (m.t) {
      case "leave": return this.unseat(room, seat, "left");
      case "do": return this.moves(room, seat, g?.places.indexOf(at) ?? -1, m);
      case "powers": // may also be changed during a match, for the next round
        seat.powers = rowdy.loadout(m.powers);
        if (g) { const p = g.places.indexOf(at); if (p >= 0) g.M.people[p].powers = seat.powers; return; }
        break;
      case "setup":
        hostOnly();
        if (g) fail("wrong_phase");
        room.options = rowdy.clean(m.options, room.options);
        room.size = this.sizeOf(m.size, room.size);
        break;
      case "start": {
        hostOnly();
        if (g) fail("already_started");
        const size = Math.max(room.size, room.seats.length);
        if (size < rowdy.MIN) fail("player_count");
        for (const s of room.seats) Object.assign(s, { done: 0, lastMove: this.now() });
        const places = [...room.seats.keys(), ...Array(size - room.seats.length).fill(-1)], powers = (i) => { const kit = i < 0 ? anyKit() : room.seats[i].powers ?? []; return kit.length ? kit : KITS.calm; };
        room.match = { places, M: rowdy.newMatch(room.options, places.map((i) => ({ powers: powers(i), bot: i < 0 ? room.options.level : null })), this.now(), { online: true }) };
        this.run(room);
        break;
      }
      case "next": // the results have been read
        if (g?.M.phase === "rest") { hostOnly(); g.M.nextAt = Math.min(g.M.nextAt, this.now()); }
        return;
      case "lobby":
        hostOnly();
        if (g?.M.phase !== "done") fail("wrong_phase");
        this.finish(room);
        break;
      default: fail("bad_message");
    }
    this.update(room);
  }
  finish(room) {
    room.seats = room.seats.filter((s) => !s.gone);
    room.match = null;
    clearInterval(this.running.get(room.code));
    this.running.delete(room.code);
  }
  removed() {} // a computer carries on for them

  // Moves from a page, in order. Each has a number, so one that was sent twice after a break is made once.
  moves(room, seat, p, m) {
    if (p < 0 || !Array.isArray(m.list) || m.list.length > 40) return;
    const { M } = room.match, P = M.players[p], now = this.now();
    seat.lastMove = now;
    if (m.epoch !== seat.epoch) return;
    if (seat.driven) return this.tell(room, seat); // a computer has been playing for them
    for (const x of m.list) {
      if (!x || typeof x !== "object" || !Number.isInteger(x.n) || x.n <= (seat.done ?? 0)) continue;
      const late = Math.max(0, ...P.wait.filter((op) => op.due + LATE < now).map((op) => op.id)), ripe = Math.min(whole(x.ripe), P.wait.reduce((n, op) => (op.due <= now + 300 ? Math.max(n, op.id) : n), 0));
      const move = { a: x.a, x: x.x, y: x.y, r: x.r, i: x.i, as: x.as, to: x.to, chute: x.chute === true, seen: whole(x.seen), ripe }, old = M.phase;
      seat.done = x.n;
      const did = late <= ripe && rowdy.input(M, p, move, now, SLACK);
      if (move.a === "aim") continue;
      // A move that came in just after the round ended, or after they were out, changes nothing.
      if (old !== "play" || (!did && !P.alive)) continue;
      if (!did || x.sum !== rowdy.sum(P)) { this.refused = (this.refused ?? 0) + 1; return this.tell(room, seat); }
    }
    seat.fresh = true;
  }

  // --- Running a match ------------------------------------------------------------------------------------
  run(room) {
    clearInterval(this.running.get(room.code));
    this.running.set(room.code, setInterval(() => {
      if (this.rooms.get(room.code) !== room || !room.match) { clearInterval(this.running.get(room.code)); return void this.running.delete(room.code); }
      try { this.step(room); } catch (e) { console.error("An arcade match failed:", e); this.finish(room); this.update(room); }
    }, STEP).unref());
  }
  step(room) {
    const g = room.match, { M } = g, now = this.now(), round = M.round;
    if (!room.seats.some((s) => this.sockets.has(s))) { // nobody is there, so time stands still
      g.still ??= now;
      if (now - g.still > 60000) { this.finish(room); this.saveSoon(); }
      return;
    }
    if (g.still) { shift(M, now - g.still); g.still = null; }
    rowdy.tick(M, now);
    if (M.phase === "play") g.places.forEach((i, p) => {
      const seat = room.seats[i];
      if (i < 0 || seat.gone) return drive(M, p, now, room.options.level);
      const away = !this.sockets.has(seat) && now - (seat.awaySince ?? now) > this.times.away;
      if (away || now - Math.max(seat.lastMove ?? 0, M.starts) > this.times.idle) { seat.driven = true; drive(M, p, now, "medium"); }
    });
    if (M.round !== round) { for (const s of room.seats) s.lastMove = now; return this.update(room); }
    if (now - (g.sent ?? 0) >= SEND) this.news(room, now);
    if (now - (g.saved ?? 0) > SAVE) { g.saved = now; this.saveSoon(); }
  }
  // Sends what has changed: the others' positions, and for each player what is on its way to them.
  news(room, now) {
    const g = room.match, { M } = g, players = M.players.map(rowdy.shown).map((s, p) => { const text = JSON.stringify(s), same = (g.old ??= [])[p] === text; g.old[p] = text; return same ? null : s; });
    const common = JSON.stringify(rowdy.publicOf(M)), changed = common !== g.common || players.some(Boolean);
    g.common = common;
    g.sent = now;
    for (const seat of room.seats) {
      const p = g.places.indexOf(room.seats.indexOf(seat)), log = M.players[p]?.log ?? [], conn = this.sockets.get(seat);
      if (!conn || !(changed || log.length || seat.fresh)) continue;
      conn.send({ t: "live", now, epoch: seat.epoch ?? 0, ack: seat.done ?? 0, log, ...(changed && { all: JSON.parse(common), players }) });
      if (M.players[p]) M.players[p].log = [];
      seat.fresh = false;
    }
  }
  save() { // what is only for sending needn't be kept
    for (const room of this.rooms.values()) if (room.match) { delete room.match.old; delete room.match.common; }
    super.save();
  }
}
// Moves every time in a match on, after it has stood still.
function shift(M, ms) {
  for (const k of ["starts", "ends", "eventAt", "pressAt", "twistAt", "nextAt", "endedAt"]) if (M[k]) M[k] += ms;
  if (M.event) { M.event.at += ms; M.event.to += ms; }
  for (const b of M.potatoes) { b.at += ms; b.since += ms; }
  for (const P of M.players) {
    for (const k of ["guard", "bounce", "calm", "loud", "soakTo"]) if (P[k]) P[k] += ms;
    for (const k of Object.keys(P.fx)) P.fx[k] += ms;
    for (const op of P.wait) op.due += ms;
    for (const s of P.pow) { s.used += ms; s.ready += ms; }
    if (P.robot) { P.robot.at += ms; P.robot.from += ms; }
  }
}
export { shift };
