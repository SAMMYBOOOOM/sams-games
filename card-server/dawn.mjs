// Rooms for Hold Till Dawn: up to 4 people against everything else. The whole game runs here, with the same
// rules as the page. Each page moves its own player at once and says where they are; the server checks that
// they could have got there, and decides everything else. People can come and go in the middle: a computer
// gives up its place to whoever comes, and takes over from whoever leaves.
import { readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { drive } from "../site/arcade/dawn/computer.js";
import { HATS, MOST, ROLES } from "../site/arcade/dawn/data.js";
import { calendar } from "../site/arcade/dawn/maps.js";
import { Post, frame, view } from "../site/arcade/dawn/pack.js";
import * as dawn from "../site/arcade/dawn/rules.js";
import { RuleError } from "./game.mjs";
import { Rooms } from "./rooms.mjs";

const STEP = 50;      // milliseconds between steps of a game
const SEND = 80;      // at least, between messages about it. They go out with a step, so about every 100
const MOST_LATE = 250; // after a longer stall than this, the game slows down instead of catching up
const TIMES = { away: 4000, idle: 45000, empty: 120000 }; // offline, or sending nothing: a computer plays for them. Nobody there: the game ends
const MOST_GAMES = 6; // at once: about what Oracle's 25% of a processor can keep up for hours (docs/dawn.md)
const fail = (code) => { throw new RuleError(code); };

// Tonight's maps, made by forge.mjs. A new file is noticed within a minute. Before the first night there are the starter maps.
let START_MAPS = null;
try { START_MAPS = JSON.parse(readFileSync(new URL("../site/arcade/dawn/starter.json", import.meta.url), "utf8")); } catch {}
export class Streets {
  constructor(folder = null, now = Date.now) { Object.assign(this, { folder, now, looked: -Infinity, made: 0, pack: START_MAPS }); }
  get() { return calendar(this.read(), dawn.weekRules, new Date(this.now())); } // always with a daily and a weekly challenge
  read() {
    if (!this.folder || this.now() - this.looked < 60000) return this.pack;
    this.looked = this.now();
    const file = join(this.folder, "tonight.json");
    try { const { mtimeMs } = statSync(file); if (mtimeMs !== this.made) { this.pack = JSON.parse(readFileSync(file, "utf8")); this.made = mtimeMs; } } catch (e) { if (e.code !== "ENOENT") console.error("Could not read tonight's maps:", e.message); }
    return this.pack;
  }
}

export class DawnRooms extends Rooms {
  constructor({ times = {}, streets = new Streets(), mostGames = MOST_GAMES, ...options } = {}) {
    super(options);
    Object.assign(this, { times: { ...TIMES, ...times }, streets, mostGames, running: new Map() }); // room code -> timer
    for (const room of this.rooms.values()) { // after a restart
      for (const s of room.seats) s.place ??= -1;
      if (!room.match) continue;
      try { dawn.derive(room.match.W); this.run(room); } catch (e) { console.error("Could not go on with a game:", e.message); room.match = null; }
    }
  }
  get maxSeats() { return MOST; }
  get pace() { return { burst: 160, perSecond: 45 }; }
  settings(m) { if (m.kind !== "dawn") fail("bad_message"); return { kind: "dawn", options: dawn.clean(m.options), locked: false }; }
  shut(room) { return room.locked ? "locked" : null; } // a game that has started can be joined
  listed(room) { const W = room.match?.W, o = room.options; return { kind: "dawn", mode: o.mode, level: o.level, hour: W ? W.hour : null, act: W?.road?.act ?? null }; }
  shown(room, at) {
    const W = room.match?.W, base = { kind: "dawn", options: room.options, locked: !!room.locked, roles: room.seats.map((s) => s.role ?? null), places: room.seats.map((s) => s.place ?? -1), game: null };
    return W ? { ...base, game: view(W), me: room.seats[at]?.place ?? -1 } : base;
  }
  role(k) { return typeof k === "string" && Object.hasOwn(ROLES, k) ? k : null; }
  hat(k) { return HATS.includes(k) ? k : null; }

  handle(conn, m) {
    if (!conn.room && m.t === "join") conn.wish = { role: this.role(m.role), hat: this.hat(m.hat) };
    super.handle(conn, m);
  }
  arrived(room, seat, conn) {
    Object.assign(seat, { role: conn.wish?.role ?? null, hat: conn.wish?.hat ?? null });
    seat.place = -1;
    if (room.match) this.place(room, seat);
  }
  place(room, seat) { // into a game that is going on
    const { W } = room.match;
    seat.place = dawn.comeIn(W, { name: seat.name, role: seat.role, hat: seat.hat });
    const P = W.crew[seat.place];
    if (!P) return;
    Object.assign(P, { remote: true, away: false, jump: (P.jump ?? 0) + 1 });
    seat.heard = this.now();
  }
  removed(room, seat) { // left for good in the middle
    const { W } = room.match, p = seat.place, stay = W.crew.length <= Math.max(1, room.options.size) || !!W.over;
    if (p >= 0 && W.crew[p]) {
      Object.assign(W.crew[p], { remote: false, away: false });
      dawn.goOut(W, p, stay);
      if (!stay) { W.fx.push(["say", "gone", seat.name]); for (const s of room.seats) if (s.place > p) s.place--; for (const key of Object.keys(W.road?.votes ?? {})) delete W.road.votes[key]; }
    }
    room.seats = room.seats.filter((s) => s !== seat);
  }

  command(conn, m) {
    const { room, seat } = conn, W = room.match?.W, hostOnly = () => { if (room.host !== seat.token) fail("host_only"); };
    switch (m.t) {
      case "me": { // where they are, and what they are holding down
        if (!W || !W.crew[seat.place]) return;
        const now = this.now(), P = W.crew[seat.place], dt = Math.min(0.5, (now - (seat.heard ?? now)) / 1000);
        seat.heard = now;
        if (P.away) { Object.assign(P, { away: false, remote: true, jump: (P.jump ?? 0) + 1 }); return; }
        dawn.moved(W, seat.place, m, dt);
        return;
      }
      case "act": { // anything that happens once
        if (!W || !W.crew[seat.place]) return;
        const P = W.crew[seat.place];
        if (m.a === "roll" && P.rollAt < W.t + 0.35) P.rollAt = 0; // the page's clock can be a little ahead
        dawn.act(W, seat.place, m, { host: room.host === seat.token });
        return;
      }
      case "leave": return this.unseat(room, seat, "left");
      case "role":
        seat.role = this.role(m.role);
        seat.hat = this.hat(m.hat);
        if (W) return;
        break;
      case "setup":
        hostOnly();
        if (W) fail("wrong_phase");
        room.options = dawn.clean(m.options, room.options);
        break;
      case "lock":
        hostOnly();
        room.locked = m.locked === true;
        break;
      case "start": {
        hostOnly();
        if (W) fail("already_started");
        if (this.running.size >= this.mostGames) fail("server_busy");
        const size = Math.max(room.options.size, room.seats.length), people = [...room.seats.map((s) => ({ name: s.name, role: s.role, hat: s.hat })), ...Array.from({ length: size - room.seats.length }, () => ({ bot: true }))];
        const game = dawn.newGame(room.options, people, { tonight: this.streets.get() });
        room.seats.forEach((s, i) => { s.place = i; s.heard = this.now(); game.crew[i].remote = true; });
        room.match = { W: game };
        this.run(room);
        break;
      }
      case "on": // after dawn: play on
        hostOnly();
        if (!W || !dawn.goOn(W)) fail("wrong_phase");
        break;
      case "lobby":
        hostOnly();
        if (!W?.over) fail("wrong_phase");
        this.finish(room);
        break;
      case "remove": {
        hostOnly();
        const other = room.seats[m.seat];
        if (!Number.isInteger(m.seat) || !other || other === seat) fail("bad_target");
        return this.unseat(room, other, "removed");
      }
      default: fail("bad_message");
    }
    this.update(room);
  }
  update(room) { // everyone is sent everything, so the next message starts from there
    super.update(room);
    const g = room.match;
    if (!g) return;
    Object.defineProperty(g, "post", { value: new Post(), writable: true, configurable: true }); // not saved
    const { fx } = g.W;
    g.post.next(g.W, true);
    g.W.fx = fx;
  }
  finish(room) {
    room.match = null;
    for (const s of room.seats) s.place = -1;
    clearInterval(this.running.get(room.code));
    this.running.delete(room.code);
  }

  // --- Running a game -----------------------------------------------------------------------------------------
  run(room) {
    clearInterval(this.running.get(room.code));
    let last = this.now();
    this.running.set(room.code, setInterval(() => {
      if (this.rooms.get(room.code) !== room || !room.match) { clearInterval(this.running.get(room.code)); return void this.running.delete(room.code); }
      const now = this.now(), ms = Math.min(MOST_LATE, now - last);
      last = now;
      try { this.go(room, ms, now); } catch (e) { console.error("A game of Hold Till Dawn failed:", e); this.finish(room); this.update(room); }
    }, STEP).unref());
  }
  go(room, ms, now) {
    const g = room.match, { W } = g;
    if (!room.seats.some((s) => this.sockets.has(s))) { // nobody is there, so time stands still
      g.still ??= now;
      if (now - g.still > this.times.empty) { this.finish(room); this.saveSoon(); this.listSoon(); }
      return;
    }
    g.still = null;
    const helped = [];
    for (const s of room.seats) {
      const P = W.crew[s.place];
      if (!P) continue;
      if (!P.away && ((!this.sockets.has(s) && now - (s.awaySince ?? now) > this.times.away) || now - (s.heard ?? now) > this.times.idle)) Object.assign(P, { away: true, remote: false });
      if (P.away) helped.push(s.place);
    }
    for (let left = ms; left > 0; left -= STEP) {
      const dt = Math.min(STEP, left) / 1000;
      for (let p = 0; p < W.crew.length; p++) if (W.crew[p].bot || helped.includes(p)) drive(W, p, dt);
      dawn.step(W, dt);
    }
    const hour = `${W.hour}${W.phase}${W.over}`;
    if (hour !== g.hour) { g.hour = hour; this.listSoon(); this.saveSoon(); }
    if (now - (g.sent ?? 0) >= SEND) { g.sent = now; this.news(room); }
  }
  news(room) {
    const g = room.match, { W } = g;
    if (!g.post) return this.update(room);
    if (g.place !== W.place) { g.place = W.place; W.fx = W.fx.filter((f) => f[0] !== "place"); return this.update(room); } // a new map goes to everyone
    const news = g.post.next(W), text = news && JSON.stringify(news), moving = frame(W);
    for (const seat of room.seats) {
      const conn = this.sockets.get(seat);
      if (!conn) continue;
      if (text) conn.raw(text);
      if ((conn.behind ?? 0) < 60000) conn.raw(moving); // a slow connection skips some of these
    }
  }
}
