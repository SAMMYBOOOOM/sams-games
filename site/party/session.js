// Where a party is played: on this device (Local), or on the server (Online). Both offer the page the same:
//   view: what the front player can see   seen(p): what one of our players can see   answer(p, m), hand(p, m)
//   tick(ms)   mini(): the minigame as it is now, or null   mine: our players, by their place in the game
import { Ahead, Host, STEP } from "./host.js";
import { view } from "./rules.js";

export class Local {
  // people: for each player, whether a person plays them. hold(): true while the page is acting something out
  constructor(S, people, { names, like, hold, show, chance }) {
    Object.assign(this, { S, names, show, mine: people.flatMap((on, p) => (on ? [p] : [])), people, last: 0, local: true }); this.front = this.mine[0] ?? 0; this.host = new Host(S, people, { like, hold, chance, limits: false }); this.view = view(S, this.front); this.last = S.n;
  }
  seen(p) { return view(this.S, p, Infinity); }
  answer(p, m) { const ok = this.host.answer(p, m); this.news(); return ok; }
  hand(p, m) { this.host.hand(p, m); }
  news() { if (!this.host.news) return; this.host.news = false; this.view = view(this.S, this.front, this.last); this.last = this.S.n; this.show(this.view); }
  tick(ms) { this.host.tick(Math.min(ms, 200)); this.news(); }
  mini() { const { M, was, over, count } = this.host; return M ? { M, was, frac: count ? 1 : over / STEP, count, changed: false } : null; }
  left() { return null; }
  stop() {}
}
export class Online {
  constructor(send, show) { Object.assign(this, { send, show, mine: [], names: [], people: [], view: null, hands: new Map(), ahead: null, id: 0, until: 0 }); }
  // A message about the room. plain: this page shows no minigames and is only a controller
  hear(m, plain = false) { const g = m.game; Object.assign(this, { view: g, names: m.names, people: m.people, mine: m.me >= 0 ? [m.me] : [], plain, until: m.left === null || m.left === undefined ? 0 : performance.now() + m.left }); if (!g.mini) this.ahead = null; this.show(g); }
  hearMini(m) { // the minigame as it was a moment ago
    if (!this.view?.mini && !this.ahead) return; if (!this.ahead || this.id !== m.n) { this.id = m.n; const all = this.view.mini?.players ?? this.view.players.map((_, i) => i); this.ahead = new Ahead(this.mine.map((p) => all.indexOf(p)).filter((i) => i >= 0), (k, h) => this.send({ t: "hand", k, ...h })); } this.ahead.hear(m);
  }
  seen() { return this.view; }
  answer(p, m) { this.send({ t: "act", ...m }); return true; }
  hand(p, m) { this.hands.set(p, m); if (this.plain) this.soon(); else if (m.b) this.pressed = true; }
  soon() { // a controller without the board: at most 25 messages a second, and always the last one
    if (this.timer) return; const now = performance.now(), go = () => { this.timer = null; this.sentAt = performance.now(); const m = this.hands.get(this.mine[0]); if (m) this.send({ t: "hand", k: null, x: Math.round(m.x * 100) / 100, y: Math.round(m.y * 100) / 100, b: m.b }); }, wait = 40 - (now - (this.sentAt ?? 0)), pressed = this.hands.get(this.mine[0])?.b; if (wait <= 0 || pressed !== this.wasPressed) { this.wasPressed = pressed; go(); } else this.timer = setTimeout(go, wait);
  }
  tick(ms) { this.ahead?.tick(ms, () => { const m = this.hands.get(this.mine[0]) ?? { x: 0, y: 0, b: false }, b = m.b || !!this.pressed; this.pressed = false; return { x: m.x, y: m.y, b }; }); }
  mini() { const a = this.ahead; if (!a?.M) return null; const changed = a.changed; a.changed = false; return { M: a.M, was: a.was, frac: a.count ? 1 : Math.min(1, a.over / STEP), count: a.count, changed }; }
  left() { return this.until ? Math.max(0, this.until - performance.now()) : null; }
  stop() {}
}
