// Rooms for The 2 A.M. Ghost. Everything runs here, even playing alone: a page only gets what its player may
// know. Computers take the seats nobody has, and play for anyone who leaves or is away for a while.
import { choose, remark } from "../site/ghost/computer.js";
import * as rules from "../site/ghost/rules.js";
import { Dreams } from "./dreams.mjs";
import { RuleError, shuffled } from "./game.mjs";
import { Rooms } from "./rooms.mjs";

const TIMES = { ghost: 2600, computer: 1500, talk: 3500, away: 25000, grace: 1200, step: 120000, hurry: 75000, results: 45000 }; // milliseconds
const USED = 400; // how many pictures a room remembers, so that the next game has others
const fail = (code) => { throw new RuleError(code); };
const whole = (n, low, high, or) => (Number.isInteger(n) && n >= low && n <= high ? n : or);

export class GhostRooms extends Rooms {
  constructor({ times = {}, dreams = new Dreams(), rnd = Math.random, ...options } = {}) {
    super({ maxRooms: 150, ...options });
    Object.assign(this, { times: { ...TIMES, ...times }, dreams, rnd, waits: new Map() });
    for (const room of this.rooms.values()) if (room.match && !dreams.get(room.match.night)) room.match = null; // its pictures are gone
  }
  get maxSeats() { return rules.MOST + 1; }
  // size: players in all, the ghost too. ghost: "any", "bot", or a player's name.
  settings(m, old = {}) { return { kind: "ghost", options: rules.clean(m.options, old.options), size: whole(m.size, 2, rules.MOST + 1, old.size ?? 4), ghost: typeof m.ghost === "string" && m.ghost.length <= 40 ? m.ghost : old.ghost ?? "any" }; }
  listed(room) { return { kind: room.kind, mode: room.options.mode, level: room.options.level }; }
  shown(room, at) {
    const g = room.match, pack = this.dreams.latest(), base = { kind: room.kind, options: room.options, size: room.size, ghost: room.ghost, alone: !!room.alone, now: this.now(), tonight: pack?.night ?? null, game: null };
    if (!g) return base;
    const people = g.places.map((i) => (i < 0 ? { bot: true } : { name: room.seats[i].name, online: this.sockets.has(room.seats[i]), gone: !!room.seats[i].gone }));
    const v = rules.view(g.state, Math.max(0, g.places.indexOf(at))), night = this.dreams.get(g.night);
    return { ...base, game: { ...v, night: g.night, people, keys: v.board.map((list, s) => night.cases[s].map((c) => c.key)), deadline: g.deadline ?? null, limit: g.limit ?? null, ...(v.phase === "done" && g.places[0] < 0 && { meant: this.meant(g, night) }) } };
  }
  // Afterwards: what a computer ghost's pictures had in common with each card.
  meant(g, pack) {
    const about = (pic, s, c) => { const a = pack.pictures[pic].tags, b = pack.cases[s][c].tags; return Object.keys(a).filter((t) => b[t]).sort((x, y) => a[y] * b[y] - a[x] * b[x]).slice(0, 3); };
    return g.state.album.map((pages, i) => pages.map((page, s) => page && page.dreams.map((d) => (d.forged ? [] : about(d.pic, s, g.state.secret[i][s])))));
  }

  command(conn, m) {
    const { room, seat } = conn, at = room.seats.indexOf(seat), g = room.match;
    const hostOnly = () => { if (room.host !== seat.token) fail("host_only"); };
    switch (m.t) {
      case "leave": return this.unseat(room, seat, "left");
      case "setup":
        hostOnly();
        if (g) fail("wrong_phase");
        Object.assign(room, this.settings(m, room));
        break;
      case "start": hostOnly(); if (g && g.state.phase !== "done") fail("already_started"); this.begin(room, m.daily === true); break;
      case "lobby":
        hostOnly();
        if (g?.state.phase !== "done") fail("wrong_phase");
        room.seats = room.seats.filter((s) => !s.gone);
        room.match = null;
        break;
      case "do": {
        if (!g) fail("wrong_phase");
        const p = g.places.indexOf(at);
        if (p < 0) return;
        if (!rules.act(g.state, p, m, this.dreams.get(g.night))) return this.tell(room, seat); // someone was quicker, so show how things stand
        this.after(room);
        break;
      }
      default: fail("bad_message");
    }
    this.update(room);
  }
  begin(room, daily) {
    const pack = this.dreams.latest() ?? fail("no_pictures");
    room.seats = room.seats.filter((s) => !s.gone);
    if (daily && room.seats.length > 1) fail("player_count");
    const people = [...room.seats.keys()], size = daily ? 2 : Math.max(room.size, people.length);
    // The ghost is whoever was chosen. If they aren't here, anyone who is, and a computer only if asked.
    const chosen = daily || room.ghost === "bot" ? -1 : people.find((i) => room.seats[i].name === room.ghost) ?? people[Math.floor(this.rnd() * people.length)];
    const rest = shuffled([...people.filter((i) => i !== chosen), ...Array(size - people.length - (chosen < 0 ? 1 : 0) < 0 ? 0 : size - people.length - (chosen < 0 ? 1 : 0)).fill(-1)]);
    if (rest.length > rules.MOST) fail("player_count"); // seven people and a computer ghost
    const old = room.used?.night === pack.night ? room.used.list : [];
    const state = rules.newGame({ n: rest.length, options: daily ? { mode: "classic", level: "normal" } : room.options, pack, daily, used: daily ? [] : old, ...(daily && { seed: rules.seedOf(`2am ${pack.night}`) }) });
    room.match = { night: pack.night, places: [chosen, ...rest], state, said: [] };
  }
  // What follows once everyone has acted.
  after(room) {
    const g = room.match, { state } = g, pack = this.dreams.get(g.night);
    if (state.phase === "result" && !rules.waiting(state).some((p) => this.here(room, p))) rules.goOn(state, pack);
    if (state.phase === "done" && !g.ended) {
      g.ended = true;
      const now = state.album.flat().flatMap((page) => page?.dreams.map((d) => d.pic) ?? []), old = room.used?.night === g.night ? room.used.list : [];
      room.used = { night: g.night, list: [...old, ...now].slice(-USED) };
    }
  }
  here(room, p) { const s = room.seats[room.match.places[p]]; return !!s && !s.gone && this.sockets.has(s); }
  removed() {} // a computer carries on for them

  update(room) {
    const g = room.match;
    if (g && g.moment !== rules.moment(g.state)) {
      const { step, hurry, results } = this.times, { phase, event } = g.state;
      g.moment = rules.moment(g.state);
      g.since = this.now();
      g.limit = phase === "done" ? null : phase === "result" ? results : event === "hurry" && phase === "play" ? hurry : room.options.timer && !g.state.daily ? step : null;
      g.deadline = g.limit && this.now() + g.limit;
    }
    super.update(room);
    this.wait(room);
  }
  // When each player's seat next needs the computer, or Infinity: at once for a computer, later for someone who is away or out of time.
  due(room, p) {
    const g = room.match, seat = room.seats[g.places[p]], { ghost, computer, away, grace } = this.times, pace = (p === 0 ? ghost : computer) * (0.7 + this.rnd() * 0.6);
    if (!seat || seat.gone) return this.now() + (g.state.phase === "result" ? 0 : pace);
    return Math.min(g.deadline ? g.deadline + grace : Infinity, this.sockets.has(seat) ? Infinity : Math.max(this.now() + pace, (seat.awaySince ?? this.now()) + away));
  }
  wait(room) {
    const g = room.match, old = this.waits.get(room.code), here = () => this.rooms.get(room.code) === room && room.match === g && room.seats.some((s) => this.sockets.has(s));
    if (!g || g.state.phase === "done" || !here()) { clearTimeout(old?.timer); return void this.waits.delete(room.code); }
    const to = rules.waiting(g.state), p = to.map((x) => [x, this.due(room, x)]).sort((a, b) => a[1] - b[1])[0], chat = this.chatDue(room);
    const at = Math.min(p?.[1] ?? Infinity, chat);
    if (at === Infinity) { clearTimeout(old?.timer); return void this.waits.delete(room.code); }
    if (old && old.g === g && old.moment === g.moment && old.at <= at + 50) return; // what other people do must not put it off
    clearTimeout(old?.timer);
    this.waits.set(room.code, { g, at, moment: g.moment, timer: setTimeout(() => {
      this.waits.delete(room.code);
      if (!here()) return;
      try { this.stand(room); } catch (e) { console.error("A computer player failed:", e); }
    }, Math.max(0, at - this.now())).unref() });
  }
  stand(room) {
    const g = room.match, { state } = g, pack = this.dreams.get(g.night), now = this.now();
    const ready = (p) => { const s = room.seats[g.places[p]]; return !s || s.gone || (g.deadline && now >= g.deadline) || (!this.sockets.has(s) && now >= (s.awaySince ?? now) + this.times.away); };
    if (state.phase === "result" && g.deadline && now >= g.deadline) { rules.goOn(state, pack); return this.update(room); }
    for (const p of shuffled(rules.waiting(state).filter(ready))) {
      const m = choose(rules.view(state, p), pack, state.daily ? () => 0.5 : this.rnd); // the daily ghost never wavers
      if (m && rules.act(state, p, m, pack)) { this.after(room); return this.update(room); }
    }
    if (this.chatDue(room) <= now + 50) this.chat(room, pack);
    this.update(room);
  }
  // Computers say what they see in a person's dreams, once a round each time new ones come. Not every time, and not in the daily case.
  chatDue(room) {
    const g = room.match, { state } = g;
    if (state.phase !== "play" || state.daily || state.event === "hush" || g.quiet === state.round || !g.places.some((i, p) => p && i < 0)) return Infinity;
    return g.places.some((i, p) => p && i >= 0 && this.here(room, p) && state.stage[p - 1] < rules.STAGES && rules.shown(state, p - 1) && !state.ready[p - 1]) ? Math.max(this.now(), (g.since ?? 0) + this.times.talk * (1 + this.rnd())) : Infinity;
  }
  chat(room, pack) {
    const g = room.match, { state } = g, bots = g.places.flatMap((i, p) => (p && i < 0 ? [p] : [])), people = g.places.flatMap((i, p) => (p && i >= 0 && state.stage[p - 1] < rules.STAGES && rules.shown(state, p - 1) ? [p] : []));
    g.quiet = state.round;
    if (!people.length) return;
    const p = bots[Math.floor(this.rnd() * bots.length)], m = remark(rules.view(state, p), pack, people[Math.floor(this.rnd() * people.length)] - 1, this.rnd);
    if (m) rules.act(state, p, m, pack);
  }
}
