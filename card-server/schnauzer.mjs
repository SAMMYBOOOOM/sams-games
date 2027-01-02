// Rooms for Sit. Stay. Hide. The rules run here, and computers take the seats nobody has or that someone left.
// A page is only sent what its player may see: never where the others are still hiding theirs.
import { SKILLS, hurry, think } from "../site/schnauzer/computer.js";
import { LEVELS, deal, map } from "../site/schnauzer/hide.js";
import * as rules from "../site/schnauzer/rules.js";
import { PLACE_KINDS, paint } from "../site/schnauzer/scenes.js";
import { RuleError, shuffled } from "./game.mjs";
import { Pictures } from "./pictures.mjs";
import { Rooms } from "./rooms.mjs";

const STEP = 250, USED = 30; // milliseconds between looks at the clock, and how many pictures a room remembers
const fail = (code) => { throw new RuleError(code); };
const one = (list, v, or) => (list.includes(v) ? v : or);
export const STYLES = ["any", "colour", "book"];

export class SchnauzerRooms extends Rooms {
  constructor({ pictures = new Pictures(), rnd = Math.random, step = STEP, ...options } = {}) {
    super({ maxRooms: 150, ...options });
    Object.assign(this, { pictures, rnd, scenes: new Map(), playing: new Set() });
    for (const room of this.rooms.values()) if (room.match && room.match.state.phase !== "done") this.playing.add(room);
    this.clock = setInterval(() => this.beat(step), step).unref();
  }
  get maxSeats() { return rules.MOST; }
  get pace() { return { burst: 60, perSecond: 12 }; } // people tap quickly
  settings(m, old = {}) { return { kind: "schnauzer", mode: one(rules.MODES, m.mode, old.mode ?? "race"), level: one(Object.keys(LEVELS), m.level, old.level ?? "normal"), skill: one(SKILLS, m.skill, old.skill ?? old.level ?? "normal"), style: one(STYLES, m.style, old.style ?? "any"), rounds: one(rules.ROUNDS, m.rounds, old.rounds ?? 3), powers: typeof m.powers === "boolean" ? m.powers : old.powers ?? true, size: Number.isInteger(m.size) && m.size >= 2 && m.size <= rules.MOST ? m.size : old.size ?? 2 }; }
  listed(room) { return { kind: room.kind, mode: room.mode, level: room.level }; }
  shown(room, at) {
    const g = room.match, base = { kind: room.kind, mode: room.mode, level: room.level, skill: room.skill, style: room.style, rounds: room.rounds, powers: room.powers, size: room.size, now: this.now(), game: null };
    if (!g) return base;
    const p = g.places.indexOf(at);
    return { ...base, game: { ...rules.view(g.state, Math.max(0, p)), people: g.places.map((i) => { const s = room.seats[i]; return s && !s.gone ? { name: s.name, online: this.sockets.has(s) } : { bot: true, ...(s && { name: s.name }) }; }) } };
  }
  scene(room) { // drawn when it is needed, and the last few are kept
    const { state: g } = room.match, [place, seed] = g.places[g.round], key = `${place}:${seed}`;
    if (!this.scenes.has(key)) { this.scenes.set(key, map(paint({ place, seed }))); if (this.scenes.size > 6) this.scenes.delete(this.scenes.keys().next().value); }
    return this.scenes.get(key);
  }

  command(conn, m) {
    const { room, seat } = conn, at = room.seats.indexOf(seat), g = room.match;
    const hostOnly = () => { if (room.host !== seat.token) fail("host_only"); };
    switch (m.t) {
      case "leave": return this.unseat(room, seat, "left");
      case "remove": {
        hostOnly();
        const other = room.seats[m.seat];
        if (!Number.isInteger(m.seat) || !other || other === seat || other.gone) fail("bad_target");
        return this.unseat(room, other, "removed");
      }
      case "setup": hostOnly(); if (g) fail("wrong_phase"); Object.assign(room, this.settings(m, room)); break;
      case "start": hostOnly(); if (g && g.state.phase !== "done") fail("already_started"); this.begin(room); break;
      case "lobby": hostOnly(); if (g?.state.phase !== "done") fail("wrong_phase"); room.seats = room.seats.filter((s) => !s.gone); room.match = null; break;
      case "do": {
        if (!g) fail("wrong_phase");
        const p = g.places.indexOf(at);
        if (p < 0) return;
        delete g.state.why;
        const done = rules.act(g.state, p, m, this.now(), () => this.scene(room));
        if (g.state.why) { const { why, at: where } = g.state.why; delete g.state.why; conn.send({ t: "no", why, at: where ?? null }); } // why a hiding place won't do
        if (!done) return m.a === "tap" ? undefined : this.tell(room, seat);
        this.after(room);
        break;
      }
      default: fail("bad_message");
    }
    this.update(room);
  }
  begin(room) {
    room.seats = room.seats.filter((s) => !s.gone);
    const people = [...room.seats.keys()], n = room.mode === "together" ? people.length : Math.max(2, room.size, people.length), places = shuffled([...people, ...Array(n - people.length).fill(-1)]), now = this.now(), seed = Math.floor(this.rnd() * 2 ** 31);
    let state;
    if (room.mode === "seek") state = rules.newSeek({ n, now, seed, places: shuffled([...PLACE_KINDS]).slice(0, room.rounds).map((p) => [p, Math.floor(this.rnd() * 2 ** 31)]) });
    else {
      const all = this.pictures.get(), fit = all.filter((p) => room.style === "any" || (p.style ?? "colour") === room.style), fresh = (fit.length ? fit : all).filter((p) => !room.used?.includes(`${p.place}:${p.seed}`)), list = fresh.length ? fresh : all, pic = list[Math.floor(this.rnd() * list.length)];
      room.used = [...(room.used ?? []), `${pic.place}:${pic.seed}`].slice(-USED);
      const dealt = deal(pic, { mode: room.mode, n, level: room.level }, this.rnd);
      state = room.mode === "race" ? rules.newRace({ pic: dealt, n, powers: room.powers, now, seed }) : rules.newCalm({ mode: "together", pic: dealt, n, now });
    }
    room.match = { places, state };
    this.playing.add(room);
  }
  after(room) { // once everyone who is here wants to go on
    const g = room.match, now = this.now();
    if (g.state.phase === "show") { const here = g.places.flatMap((i, p) => { const s = room.seats[i]; return s && !s.gone && this.sockets.has(s) ? [p] : []; }); if (here.length) rules.goOn(g.state, here, now); }
    if (g.state.phase === "done") this.playing.delete(room);
  }
  beat(step) {
    for (const room of this.playing) {
      const g = room.match;
      if (!g || this.rooms.get(room.code) !== room || g.state.phase === "done") { this.playing.delete(room); continue; }
      if (!room.seats.some((s) => this.sockets.has(s))) continue; // nobody is watching
      const now = this.now(), scene = () => this.scene(room);
      try {
        let news = rules.tick(g.state, now, scene);
        const bots = g.places.flatMap((at, p) => (room.seats[at] && !room.seats[at].gone ? [] : [p]));
        for (const p of bots) {
          if (g.state.phase === "done") break;
          const m = think(g.state, p, room.skill ?? room.level, now, step / 1000, this.rnd, scene);
          if (m && m.a !== "go" && rules.act(g.state, p, m, now, scene)) news = true;
        }
        if (hurry(g.state, bots, room.skill ?? room.level, now, this.rnd, scene)) news = true;
        if (news) { this.after(room); this.update(room); }
      } catch (e) { console.error("Sit. Stay. Hide. stumbled:", e); this.playing.delete(room); }
    }
  }
  removed() {} // a computer carries on for them
}
