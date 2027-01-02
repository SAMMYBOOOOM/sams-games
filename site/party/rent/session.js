// Where a game is played: on this device (Local), or on the server (Online). Both offer the page the same:
//   view: what the front player can see   seen(p): what one of our players can see   answer(p, m)   tick(ms)
//   mine: our players, by their place in the game   left(): milliseconds to answer, or null
import { Host } from "./host.js";
import { view } from "./games.js";

export class Local {
  constructor(S, people, { names, like, hold, show, chance }) {
    Object.assign(this, { S, names, show, mine: people.flatMap((on, p) => (on ? [p] : [])), people, local: true }); this.front = this.mine[0] ?? 0; this.host = new Host(S, people, { like, hold, chance, limits: false, later: true }); this.view = view(S, this.front); this.last = S.n;
  }
  seen(p) { return view(this.S, p, Infinity); }
  answer(p, m) { const ok = this.host.answer(p, m); this.news(); return ok; }
  news() { if (!this.host.news) return; this.host.news = false; this.view = view(this.S, this.front, this.last); this.last = this.S.n; this.show(this.view); }
  tick(ms) { this.host.tick(Math.min(ms, 200)); this.news(); }
  left() { return null; }
}
export class Online {
  constructor(send, show) { Object.assign(this, { send, show, mine: [], names: [], people: [], view: null, until: 0 }); }
  hear(m) { const g = m.game; Object.assign(this, { view: g, names: m.names, people: m.people, mine: m.me >= 0 ? [m.me] : [], until: m.left === null || m.left === undefined ? 0 : performance.now() + m.left }); this.show(g); }
  seen() { return this.view; }
  answer(p, m) { this.send({ t: "act", ...m }); return true; }
  tick() {}
  left() { return this.until ? Math.max(0, this.until - performance.now()) : null; }
}
