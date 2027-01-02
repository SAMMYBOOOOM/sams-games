// Rooms for Rent Is Due: 1 to 8 people, with computers in the other seats. The whole game runs here (Host, which the page
// also uses). Who comes and goes works as in The House Always Moves (party.mjs): whoever comes in the middle takes over
// from a computer, and a computer plays for whoever leaves or stops answering. A seat can also be the big screen.
import { Host } from "../site/party/rent/host.js";
import { MODES, PLACES, clean, newGame, sizeFor, sizes, view } from "../site/party/rent/games.js";
import { POWERS } from "../site/party/rent/rules.js";
import { RuleError } from "./game.mjs";
import { PartyRooms } from "./party.mjs";

const STEP = 100, GUESTS = Object.keys(POWERS), fail = (code) => { throw new RuleError(code); }, most = (room) => sizes(room.options?.mode ?? "classic").at(-1);

export class RentRooms extends PartyRooms {
  seatsIn(room) { return (room.match ? room.match.S.players.length : most(room)) + (this.screen(room) ? 1 : 0); }
  get pace() { return { burst: 40, perSecond: 8 }; }
  free(room) { const S = room.match.S, taken = this.players(room).map((s) => s.place); return S.players.map((_, p) => p).filter((p) => !taken.includes(p) && !S.players[p].out); }
  tidyOptions(room, o = {}) { const old = room.options ?? {}, c = clean(o, old), want = Number.isInteger(o.size) ? o.size : old.size ?? 4; room.options = { ...c, size: sizeFor(c.mode, Math.max(2, want, room.seats ? this.players(room).length : 1)) }; return room.options; }
  settings(m) { if (m.kind !== "rent") fail("bad_message"); const room = {}; return { kind: "rent", options: this.tidyOptions(room, m.options && typeof m.options === "object" ? m.options : {}) }; }
  listed(room) { const o = room.options, S = room.match?.S; return { kind: "rent", mode: o.mode, players: this.players(room).length, max: S ? S.players.length : most(room), round: S ? S.round : 0, rounds: o.rounds }; }
  shown(room, at) {
    const S = room.match?.S, me = room.seats[at], base = { kind: "rent", options: room.options, screen: !!this.screen(room), iam: !!me?.screen, game: null, seats: room.seats.map((s) => ({ name: s.name, online: this.sockets.has(s), gone: false, guest: s.guest, screen: !!s.screen })) }; if (!S) return base;
    const conn = this.sockets.get(me), since = conn?.told ?? S.n, { host } = this.hosts.get(room.code) ?? {}; if (conn) conn.told = S.n; const names = S.players.map(() => null); for (const s of room.seats) if (s.place >= 0) names[s.place] = s.name;
    return { ...base, game: view(S, me?.place ?? -1, since), me: me?.place ?? -1, names, people: names.map((n) => n !== null), left: host?.left() ?? null, helped: !!host?.away[me?.place] };
  }
  arrived(room, seat, conn) { seat.guest = this.guestFor(room, conn.wish, seat); seat.place = -1; if (!room.match) return void this.tidyOptions(room); const open = this.free(room), p = open[Math.floor(open.length / 2)], { host } = this.hosts.get(room.code) ?? {}; seat.place = p; seat.guest = room.match.S.players[p].guest; if (host) { host.people[p] = true; host.away[p] = false; host.slept[p] = 0; } }
  command(conn, m) {
    const { room, seat } = conn, g = room.match, hostOnly = () => { if (room.host !== seat.token) fail("host_only"); }, run = this.hosts.get(room.code), here = () => { if (!run || seat.place < 0) return false; run.host.slept[seat.place] = 0; const was = run.host.away[seat.place]; run.host.away[seat.place] = false; return was; };
    switch (m.t) {
      case "act": if (!g || !run || seat.place < 0) return; here(); if (!run.host.answer(seat.place, m)) return this.tell(room, seat); return this.news(room); case "here": if (here()) this.update(room); return; case "leave": return this.unseat(room, seat, "left");
      case "guest": if (g || seat.screen) fail("wrong_phase"); if (!GUESTS.includes(m.guest)) fail("bad_message"); if (this.players(room).some((s) => s !== seat && s.guest === m.guest)) fail("guest_taken"); seat.guest = m.guest; break;
      case "setup": { hostOnly(); if (g) fail("wrong_phase"); const o = m.options; if (!o || typeof o !== "object" || (o.mode !== undefined && !MODES.includes(o.mode))) fail("bad_message"); if (o.mode && this.players(room).length > sizes(o.mode).at(-1)) fail("player_count"); this.tidyOptions(room, o); break; }
      case "start": hostOnly(); if (g && g.S.phase !== "over") fail("already_started"); if (!this.players(room).length) fail("player_count"); if (this.busy() >= this.mostParties) fail("server_busy"); this.begin(room); break;
      case "lobby": hostOnly(); if (g?.S.phase !== "over") fail("wrong_phase"); this.stop(room); room.match = null; for (const s of room.seats) s.place = -1; this.tidyOptions(room); break;
      case "remove": { hostOnly(); const other = room.seats[m.seat]; if (!Number.isInteger(m.seat) || !other || other === seat) fail("bad_target"); return this.unseat(room, other, "removed"); } default: fail("bad_message");
    }
    this.update(room);
  }
  begin(room) {
    const o = this.tidyOptions(room), people = this.players(room), pick = (l) => l.splice(Math.floor(this.chance() * l.length), 1)[0], spare = GUESTS.filter((g) => !people.some((s) => s.guest === g)), list = people.map((s, i) => { s.place = i; return { guest: s.guest }; }); while (list.length < o.size) list.push({ guest: pick(spare) });
    room.match = { S: newGame({ ...o, place: o.place === "any" ? pick([...PLACES]) : o.place, players: list, seed: Math.floor(this.chance() * 2 ** 31) }), like: 0.45 }; for (const s of room.seats) { const conn = this.sockets.get(s); if (conn) conn.told = -1; } this.run(room);
  }
  run(room, later = false) {
    this.stop(room); const { S, like } = room.match, host = new Host(S, S.players.map((_, p) => room.seats.some((s) => s.place === p)), { like, later, chance: this.chance }); let last = this.now();
    const timer = setInterval(() => { const now = this.now(), ms = Math.min(400, now - last); last = now; if (this.rooms.get(room.code) !== room || !room.match) return this.stop(room); if (!this.there(room) || S.phase === "over") return; try { this.go(room, ms, now); } catch (e) { console.error("A game of Rent Is Due failed:", e); this.stop(room); room.match = null; for (const s of room.seats) s.place = -1; this.update(room); } }, STEP).unref(); this.hosts.set(room.code, { host, timer });
  }
  go(room, ms, now) { const { host } = this.hosts.get(room.code); for (const s of room.seats) { if (s.place < 0 || host.away[s.place]) continue; if ((!this.sockets.has(s) && now - (s.awaySince ?? now) > this.times.away) || host.slept[s.place] >= this.times.missed) { host.away[s.place] = true; host.news = true; } } host.tick(ms); this.news(room); }
}
