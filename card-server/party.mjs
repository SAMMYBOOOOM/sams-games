// Rooms for The House Always Moves: 1 to 8 people, with computers in the other seats. The whole party runs here
// (Host, which the page also uses), with the minigames in real time. People can come and go in the middle: whoever
// comes takes over from a computer, and a computer takes over from whoever leaves or stops answering.
// A seat can also be the big screen: it shows the board and doesn't play.
import { GUESTS } from "../site/party/data.js";
import { Host, packed } from "../site/party/host.js";
import { MODES, MOST, clean, newGame, view } from "../site/party/rules.js";
import { RuleError } from "./game.mjs";
import { Rooms } from "./rooms.mjs";

const STEP = 50, SEND = 90; // milliseconds: between steps, and at least between pictures of a minigame
const TIMES = { away: 7000, missed: 2 }; // offline for so long, or this many answers missed: a computer plays for them
const MOST_PARTIES = 24; // going on at once, with someone there (docs/party.md has what one costs)
const fail = (code) => { throw new RuleError(code); };
export const sizes = (mode) => (mode === "teams" ? [4, 6, 8] : mode === "house" ? [1, 2, 3, 4, 5, 6, 7, 8] : [2, 3, 4, 5, 6, 7, 8]);
const sizeFor = (mode, n) => sizes(mode).find((s) => s >= n) ?? MOST, teamsIn = (o) => (o.pairs ? o.size / 2 : 2);

export class PartyRooms extends Rooms {
  constructor({ times = {}, mostParties = MOST_PARTIES, chance = Math.random, ...options } = {}) {
    super(options); Object.assign(this, { times: { ...TIMES, ...times }, mostParties, chance, hosts: new Map() }); // room code -> { host, timer }, which are not saved
    for (const room of this.rooms.values()) { for (const s of room.seats) s.place ??= -1; if (room.match) try { this.run(room, true); } catch (e) { console.error("Could not go on with a party:", e.message); room.match = null; } } // after a restart
  }
  // --- Who is who --------------------------------------------------------------------------------------------------
  players(room) { return room.seats.filter((s) => !s.screen); }
  screen(room) { return room.seats.find((s) => s.screen); }
  get maxSeats() { return MOST + 1; }
  seatsIn(room) { return room.match ? MOST + 1 : MOST + (this.screen(room) ? 1 : 0); }
  get pace() { return { burst: 160, perSecond: 45 }; }
  free(room) { const S = room.match.S, taken = this.players(room).map((s) => s.place); return S.players.map((w, p) => ({ p, place: w.crowns * 1000 + w.coins + w.points })).filter(({ p }) => !taken.includes(p)).sort((a, b) => b.place - a.place).map(({ p }) => p); } // the computers' places, the best first
  shut(room) { return room.match && !this.free(room).length ? "room_full" : null; }
  tidyOptions(room, o = {}) { const old = room.options ?? {}, c = clean(o, old), want = Number.isInteger(o.size) ? o.size : old.size ?? 4; room.options = { ...c, pairs: typeof o.pairs === "boolean" ? o.pairs : old.pairs ?? false, size: sizeFor(c.mode, Math.max(Math.min(MOST, Math.max(1, want)), room.seats ? this.players(room).length : 1)) }; return room.options; }
  settings(m) { if (m.kind !== "party") fail("bad_message"); const room = {}; return { kind: "party", options: this.tidyOptions(room, m.options && typeof m.options === "object" ? m.options : {}) }; }
  listed(room) { const o = room.options, S = room.match?.S; return { kind: "party", mode: o.mode, players: this.players(room).length, max: MOST, round: S ? S.round : 0, rounds: o.rounds }; }
  shown(room, at) {
    const S = room.match?.S, me = room.seats[at], screen = this.screen(room), base = { kind: "party", options: room.options, screen: !!screen, iam: !!me?.screen, game: null, seats: room.seats.map((s) => ({ name: s.name, online: this.sockets.has(s), gone: false, guest: s.guest, team: s.team ?? 0, screen: !!s.screen })) }; if (!S) return base;
    const conn = this.sockets.get(me), since = conn?.told ?? S.n, { host } = this.hosts.get(room.code) ?? {}; if (conn) conn.told = S.n; const names = S.players.map(() => null); for (const s of room.seats) if (s.place >= 0) names[s.place] = s.name;
    return { ...base, game: view(S, me?.place ?? -1, since), me: me?.place ?? -1, names, people: names.map((n) => n !== null), left: host?.left() ?? null, helped: !!host?.away[me?.place] };
  }
  guestFor(room, wish, me = null) { const taken = this.players(room).filter((s) => s !== me).map((s) => s.guest); return GUESTS.includes(wish) && !taken.includes(wish) ? wish : GUESTS.find((g) => !taken.includes(g)); }
  // --- Coming and going ----------------------------------------------------------------------------------------------
  handle(conn, m) {
    if (!conn.room && (m.t === "join" || m.t === "create")) conn.wish = m.guest; super.handle(conn, m);
    if (m.t === "create" && conn.seat) { const { room, seat } = conn; if (m.screen === true) { seat.screen = true; seat.name = `📺 ${[...seat.name].slice(0, 14).join("")}`; } else seat.guest = this.guestFor(room, m.guest, seat); seat.place = -1; this.update(room); }
  }
  arrived(room, seat, conn) {
    seat.guest = this.guestFor(room, conn.wish, seat); seat.place = -1; if (!room.match) return void this.tidyOptions(room); // in the middle of a party: a computer gives up its place, one that is doing neither best nor worst
    const open = this.free(room), p = open[Math.floor(open.length / 2)], { host } = this.hosts.get(room.code) ?? {}; seat.place = p; seat.guest = room.match.S.players[p].guest; if (host) { host.people[p] = true; host.away[p] = false; host.hands[p].slept = 0; }
  }
  removed(room, seat) { const { host } = this.hosts.get(room.code) ?? {}; if (host && seat.place >= 0) { host.people[seat.place] = false; host.away[seat.place] = false; } room.seats = room.seats.filter((s) => s !== seat); }
  unseat(room, seat, why) { super.unseat(room, seat, why); if (!this.rooms.has(room.code)) this.stop(room); }
  command(conn, m) {
    const { room, seat } = conn, g = room.match, hostOnly = () => { if (room.host !== seat.token) fail("host_only"); }, run = this.hosts.get(room.code), here = () => { if (run && seat.place >= 0) { run.host.hands[seat.place].slept = 0; if (run.host.away[seat.place]) { run.host.away[seat.place] = false; return true; } } return false; };
    switch (m.t) {
      case "hand": if (run && seat.place >= 0 && !seat.screen) { const M = run.host.M, k = Number.isInteger(m.k) && M ? Math.min(M.t + 40, Math.max(M.t - 40, m.k)) : null; if ((m.x || m.y || m.b) && here()) this.update(room); run.host.hand(seat.place, m, k); } return;
      case "act": if (!g || !run || seat.place < 0) return; here(); run.host.answer(seat.place, m); return this.news(room, true);
      case "here": if (here()) this.update(room); return;
      case "plain": seat.plain = m.on === true; conn.mini = null; return;
      case "leave": return this.unseat(room, seat, "left");
      case "guest": if (g || seat.screen) fail("wrong_phase"); if (!GUESTS.includes(m.guest)) fail("bad_message"); if (this.players(room).some((s) => s !== seat && s.guest === m.guest)) fail("guest_taken"); seat.guest = m.guest; break;
      case "team": { const other = room.seats[m.seat]; if (g) fail("wrong_phase"); if (!Number.isInteger(m.seat) || !other || other.screen) fail("bad_target"); if (other !== seat) hostOnly(); if (!Number.isInteger(m.team) || m.team < 0 || m.team >= teamsIn(room.options)) fail("bad_message"); other.team = m.team; break; }
      case "setup": hostOnly(); if (g) fail("wrong_phase"); if (!m.options || typeof m.options !== "object" || (m.options.mode !== undefined && !MODES.includes(m.options.mode))) fail("bad_message"); this.tidyOptions(room, m.options); for (const s of room.seats) if ((s.team ?? 0) >= teamsIn(room.options)) s.team = 0; break;
      case "start": { hostOnly(); if (g && g.S.phase !== "over") fail("already_started"); if (!this.players(room).length) fail("player_count"); if (this.busy() >= this.mostParties) fail("server_busy"); this.begin(room); break; }
      case "lobby": hostOnly(); if (g?.S.phase !== "over") fail("wrong_phase"); this.stop(room); room.match = null; for (const s of room.seats) s.place = -1; this.tidyOptions(room); break;
      case "remove": { hostOnly(); const other = room.seats[m.seat]; if (!Number.isInteger(m.seat) || !other || other === seat) fail("bad_target"); return this.unseat(room, other, "removed"); }
      default: fail("bad_message");
    }
    this.update(room);
  }
  begin(room) {
    const o = this.tidyOptions(room), people = this.players(room), mix = (l) => { for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(this.chance() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; }, spare = mix(GUESTS.filter((g) => !people.some((s) => s.guest === g))), teams = o.mode === "teams" ? teamsIn(o) : 0, room4 = Array(teams).fill(o.size / (teams || 1));
    const list = people.map((s) => ({ seat: s, guest: s.guest })); while (list.length < o.size) list.push({ seat: null, guest: spare.pop() }); if (teams) { for (const p of list) if (p.seat && room4[p.seat.team ?? 0] > 0) { p.team = p.seat.team ?? 0; room4[p.team]--; } for (const p of list) if (p.team === undefined) { p.team = room4.indexOf(Math.max(...room4)); room4[p.team]--; } }
    list.forEach((p, i) => { if (p.seat) { p.seat.place = i; if (teams) p.seat.team = p.team; } }); room.match = { S: newGame({ ...o, players: list.map(({ guest, team }) => ({ guest, team })), seed: Math.floor(this.chance() * 2 ** 31) }), like: 0.45 }; for (const s of room.seats) { const conn = this.sockets.get(s); if (conn) conn.told = undefined; } this.run(room);
  }
  // --- Going on ------------------------------------------------------------------------------------------------------
  there(room) { return room.seats.some((s) => this.sockets.has(s)); }
  busy() { return [...this.hosts.keys()].filter((code) => { const r = this.rooms.get(code); return r && r.match?.S.phase === "play" && this.there(r); }).length; }
  run(room, later = false) {
    this.stop(room); const { S, like } = room.match, host = new Host(S, S.players.map((_, p) => room.seats.some((s) => s.place === p)), { like, later, chance: this.chance }); let last = this.now();
    const timer = setInterval(() => { const now = this.now(), ms = Math.min(250, now - last); last = now; if (this.rooms.get(room.code) !== room || !room.match) return this.stop(room); if (!this.there(room) || S.phase === "over") return; try { this.go(room, ms, now); } catch (e) { console.error("A party failed:", e); this.stop(room); room.match = null; for (const s of room.seats) s.place = -1; this.update(room); } }, STEP).unref(); this.hosts.set(room.code, { host, timer });
  }
  stop(room) { const r = this.hosts.get(room.code); if (r) { clearInterval(r.timer); this.hosts.delete(room.code); } }
  go(room, ms, now) {
    const run = this.hosts.get(room.code), { host } = run; for (const s of room.seats) { if (s.place < 0 || host.away[s.place]) continue; if ((!this.sockets.has(s) && now - (s.awaySince ?? now) > this.times.away) || (host.hands[s.place].slept ?? 0) >= this.times.missed) { host.away[s.place] = true; host.news = true; } }
    host.tick(ms); this.news(room); if (host.M && now - (run.sent ?? 0) >= SEND) { run.sent = now; this.mini(room, host); }
  }
  news(room) { const { host } = this.hosts.get(room.code) ?? {}; if (!host?.news) return; host.news = false; room.match.like = host.like; this.update(room); }
  mini(room, host) { // how the minigame is now. What never changes in it is only sent once to each page
    const { M, count, I } = host, n = room.match.S.mini?.seed, i = JSON.stringify(I.map((q) => [Math.round(q.x * 100) / 100, Math.round(q.y * 100) / 100, q.b ? 1 : 0])); let small = null, whole = null; for (const s of room.seats) { const conn = this.sockets.get(s); if (!conn || s.plain || (conn.behind ?? 0) > 60000) continue; const first = conn.mini !== n, text = first ? (whole ??= packed(M, true)) : (small ??= packed(M)); conn.mini = n; const d = s.place >= 0 ? host.early(s.place) : null; conn.raw(`{"t":"m","n":${n},"c":${count},"i":${i},"d":${d},"m":${text}}`); }
  }
}
