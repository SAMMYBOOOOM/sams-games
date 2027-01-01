// Rooms: who is sitting where, reconnecting, and saving to disk. The rules live in game.mjs.
// Rooms is the card room. boards.mjs and poker.mjs build theirs on top of it.
import { randomBytes, randomInt } from "node:crypto";
import { readFileSync, renameSync, writeFileSync } from "node:fs";
import * as deep from "./deep.mjs";
import * as classic from "./game.mjs";
import { MAX_PLAYERS, MIN_PLAYERS, RuleError, shuffled } from "./game.mjs";

const GAMES = { classic, deep };
const rulesOf = (room) => GAMES[room.kind ?? "classic"];
export const THEMES = ["court", "fox", "space", "tea"];
const LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ"; // no I or O, which look like 1 and 0
const EMPTY_FOR = 60 * 60 * 1000;  // delete a room after this long with nobody connected
const LIST_MAX = 50;               // public rooms shown at once
const HOST_AWAY = 60 * 1000;       // pass the host role on after this long offline

const fail = (code) => { throw new RuleError(code); };

export class Rooms {
  constructor({ file = null, maxRooms = 100, now = Date.now } = {}) {
    Object.assign(this, { file, maxRooms, now, rooms: new Map(), sockets: new Map(), watchers: new Set() }); // sockets: seat object -> connection. watchers: connections reading the open lobby
    if (file) this.load();
  }

  // --- What differs between the card room and the board games ------------------------------------------
  get maxSeats() { return MAX_PLAYERS; }
  seatsIn() { return this.maxSeats; } // for one room, where games differ
  removed(room, seat) { rulesOf(room).removePlayer(room.match, room.seats.indexOf(seat)); } // someone left during a match
  settings(m) { return { kind: "classic", theme: THEMES.includes(m.theme) ? m.theme : THEMES[0], order: "random" }; }
  taken(code) { return this.rooms.has(code); }
  arrived() {} // room, seat, connection
  shut(room) { return room.match ? "already_started" : null; } // why nobody can join now, or null
  listed(room) { return { kind: room.kind ?? "classic" }; }
  shown(room, at) { return { kind: room.kind ?? "classic", theme: room.theme, order: room.order ?? "random", game: room.match ? rulesOf(room).viewFor(room.match, at) : null }; }

  // --- The open lobby -------------------------------------------------------------------------------
  // Rooms are private until the host makes them public. The list has only those that can be joined now
  // and whose host is there.
  list() {
    const hostOf = (r) => r.seats.find((s) => s.token === r.host);
    return [...this.rooms.values()].filter((r) => r.open && !this.shut(r) && r.seats.length < this.seatsIn(r) && this.sockets.has(hostOf(r))).slice(-LIST_MAX).reverse()
      .map((r) => ({ code: r.code, host: hostOf(r).name, players: r.seats.length, max: this.seatsIn(r), ...this.listed(r) }));
  }
  // Several changes close together are sent as one, and only if the list is different.
  listSoon() {
    this.listing ??= setTimeout(() => {
      this.listing = null;
      const rooms = this.list(), now = JSON.stringify(rooms);
      if (now === this.lastList) return;
      this.lastList = now;
      for (const conn of this.watchers) conn.send({ t: "rooms", rooms });
    }, 250).unref();
  }

  // --- Saving -------------------------------------------------------------------------------------
  load() {
    let saved;
    try { saved = JSON.parse(readFileSync(this.file, "utf8")); } catch (e) {
      if (e.code !== "ENOENT") console.error("Could not read saved rooms:", e.message);
      return;
    }
    for (const room of saved) this.rooms.set(room.code, { ...room, emptySince: room.emptySince ?? this.now() });
  }
  save() {
    if (!this.file) return;
    clearTimeout(this.saving);
    this.saving = null;
    writeFileSync(this.file + ".new", JSON.stringify([...this.rooms.values()]), { mode: 0o600 });
    renameSync(this.file + ".new", this.file);
  }
  saveSoon() {
    if (this.file && !this.saving) this.saving = setTimeout(() => {
      // A full disk must not stop the games that are being played.
      try { this.save(); } catch (e) { console.error("Could not save rooms:", e.message); }
    }, 1000);
  }

  // --- Joining ------------------------------------------------------------------------------------
  name(raw) {
    const name = typeof raw === "string" ? raw.normalize("NFC").replace(/[\p{C}\p{Zl}\p{Zp}]/gu, "").replace(/\s+/g, " ").trim() : "";
    if (!name || [...name].length > 16) fail("bad_name");
    return name;
  }
  sit(room, name, conn) {
    const seat = { name, token: randomBytes(18).toString("base64url"), awaySince: null };
    room.seats.push(seat);
    this.arrived(room, seat, conn);
    this.connect(room, seat, conn);
    return seat;
  }
  connect(room, seat, conn) {
    const old = this.sockets.get(seat);
    if (old && old !== conn) old.replaced();
    this.sockets.set(seat, conn);
    seat.awaySince = null;
    room.emptySince = null;
    this.watchers.delete(conn);
    Object.assign(conn, { room, seat });
    conn.send({ t: "seat", code: room.code, token: seat.token });
    this.update(room);
  }
  disconnect(conn) {
    this.watchers.delete(conn);
    const { room, seat } = conn;
    if (!room || this.sockets.get(seat) !== conn) return;
    this.sockets.delete(seat);
    seat.awaySince = this.now();
    if (!room.seats.some((s) => this.sockets.has(s))) room.emptySince = this.now();
    this.update(room);
  }
  find(code) {
    return (typeof code === "string" && this.rooms.get(code.trim().toUpperCase())) || fail("no_room");
  }

  // --- Messages from browsers -----------------------------------------------------------------------
  handle(conn, m) {
    if (!conn.room) {
      if (m.t === "browse" || (m.t === "sync" && this.watchers.has(conn))) {
        this.watchers.add(conn);
        const rooms = this.list();
        // A change is on its way that this visitor has already seen. Make sure everyone is sent the outcome.
        if (JSON.stringify(rooms) !== this.lastList) { this.lastList = null; this.listSoon(); }
        return conn.send({ t: "rooms", rooms });
      }
      if (m.t === "create") {
        const name = this.name(m.name);
        if (this.rooms.size >= this.maxRooms) fail("server_full");
        let code;
        do code = Array.from({ length: 5 }, () => LETTERS[randomInt(LETTERS.length)]).join(""); while (this.taken(code));
        const room = { code, ...this.settings(m), seats: [], host: null, match: null, emptySince: null };
        this.rooms.set(code, room);
        const seat = { name, token: randomBytes(18).toString("base64url"), awaySince: null };
        room.host = seat.token;
        room.seats.push(seat);
        return this.connect(room, seat, conn);
      }
      if (m.t === "join") {
        const room = this.find(m.code), name = this.name(m.name);
        if (room.seats.length >= this.seatsIn(room)) fail("room_full");
        if (this.shut(room)) fail(this.shut(room));
        if (room.seats.some((s) => s.name.toLowerCase() === name.toLowerCase())) fail("name_taken");
        return void this.sit(room, name, conn);
      }
      if (m.t === "rejoin") {
        const room = this.find(m.code), seat = room.seats.find((s) => s.token === m.token && !s.gone);
        return this.connect(room, seat ?? fail("no_seat"), conn);
      }
      fail("not_in_room");
    }
    if (m.t === "sync") return this.tell(conn.room, conn.seat); // a page that has just woken up
    if (m.t === "open") {
      if (conn.room.host !== conn.seat.token) fail("host_only");
      conn.room.open = m.open === true;
      return this.update(conn.room);
    }
    this.command(conn, m);
  }
  command(conn, m) {
    const { room, seat } = conn, at = room.seats.indexOf(seat), g = room.match;
    const hostOnly = () => { if (room.host !== seat.token) fail("host_only"); };
    switch (m.t) {
      case "kind": // which card game
        hostOnly();
        if (g) fail("wrong_phase");
        if (typeof m.kind !== "string" || !Object.hasOwn(GAMES, m.kind)) fail("bad_message");
        room.kind = m.kind;
        break;
      case "theme":
        hostOnly();
        if (!THEMES.includes(m.theme)) fail("bad_message");
        room.theme = m.theme;
        break;
      case "order": // who sits next to whom: shuffled at the start of each match, or set by the host
        hostOnly();
        if (g) fail("wrong_phase");
        if (!["random", "set"].includes(m.order)) fail("bad_message");
        room.order = m.order;
        if (Array.isArray(m.names)) {
          // Someone may have joined or left meanwhile, so anyone not listed goes to the end.
          const place = (s) => { const i = m.names.indexOf(s.name); return i < 0 ? Infinity : i; };
          room.seats = room.seats.map((s) => [place(s), s]).sort(([a], [b]) => (a === b ? 0 : a - b)).map(([, s]) => s);
        }
        break;
      case "start":
        hostOnly();
        if (g && g.phase !== "matchEnd") fail("already_started");
        room.seats = room.seats.filter((s) => !s.gone);
        if (room.seats.length < MIN_PLAYERS) fail("player_count");
        if (room.order !== "set") room.seats = shuffled(room.seats);
        room.match = rulesOf(room).newMatch(room.seats.length);
        break;
      case "lobby": // after a match, so that new people can join
        hostOnly();
        if (!g || g.phase !== "matchEnd") fail("wrong_phase");
        room.seats = room.seats.filter((s) => !s.gone);
        room.match = null;
        break;
      case "next":
        hostOnly();
        if (g?.phase !== "roundEnd") fail("wrong_phase");
        rulesOf(room).startRound(g);
        break;
      case "play": case "keep": case "deal": // the last two each belong to one of the games
        if (!g || !rulesOf(room)[m.t]) fail("wrong_phase");
        rulesOf(room)[m.t](g, at, m);
        break;
      case "remove": {
        hostOnly();
        const other = room.seats[m.seat];
        if (!Number.isInteger(m.seat) || !other || other === seat || other.gone) fail("bad_target");
        this.unseat(room, other, "removed");
        break;
      }
      case "leave": return this.unseat(room, seat, "left");
      default: fail("bad_message");
    }
    this.update(room);
  }

  unseat(room, seat, why) {
    const conn = this.sockets.get(seat);
    if (conn) {
      this.sockets.delete(seat);
      conn.room = conn.seat = null;
      conn.send({ t: "bye", why });
    }
    if (room.match) {
      seat.gone = true;
      this.removed(room, seat);
    } else room.seats = room.seats.filter((s) => s !== seat);
    const left = room.seats.filter((s) => !s.gone);
    if (!left.length) {
      this.rooms.delete(room.code);
      this.listSoon();
      return this.saveSoon();
    }
    if (room.host === seat.token) room.host = (left.find((s) => this.sockets.has(s)) ?? left[0]).token;
    if (!left.some((s) => this.sockets.has(s))) room.emptySince ??= this.now();
    this.update(room);
  }

  // --- Messages to browsers ---------------------------------------------------------------------------
  update(room) {
    this.saveSoon();
    this.listSoon();
    for (const seat of room.seats) this.tell(room, seat);
  }
  tell(room, seat) {
    const at = room.seats.indexOf(seat);
    this.sockets.get(seat)?.send({
      t: "room", code: room.code, you: at, open: !!room.open,
      host: room.seats.findIndex((s) => s.token === room.host),
      seats: room.seats.map((s) => ({ name: s.name, online: this.sockets.has(s), gone: !!s.gone })),
      ...this.shown(room, at),
    });
  }
  // Called now and then to clear out empty rooms and replace hosts who have gone quiet.
  tidy() {
    for (const room of this.rooms.values()) {
      if (room.emptySince && this.now() - room.emptySince > EMPTY_FOR) {
        this.rooms.delete(room.code);
        this.saveSoon();
        continue;
      }
      const host = room.seats.find((s) => s.token === room.host);
      const stand = room.seats.find((s) => this.sockets.has(s));
      if (host && !this.sockets.has(host) && stand && this.now() - host.awaySince > HOST_AWAY) {
        room.host = stand.token;
        this.update(room);
      }
    }
  }
}
