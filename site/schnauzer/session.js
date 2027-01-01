// A game that runs in this browser: alone, against the computer, or with one phone going round. It offers the same
// as a game on the server does: now(), send(m), and show(view) after every change.
import { hurry, think } from "./computer.js";
import * as rules from "./rules.js";

export class Local {
  constructor(g, { level = "normal", bots = [], scene, show, no = () => {} }) {
    Object.assign(this, { g, level, bots, scene, show, no, local: true, lost: 0, stopped: null });
    this.timer = setInterval(() => this.beat(), 200);
    this.hide = () => this.pause(document.hidden, "hidden"); // the clock stands still while nobody looks
    document.addEventListener("visibilitychange", this.hide);
    this.why = new Set();
  }
  now() { return (this.stopped ?? Date.now()) - this.lost; }
  pause(on, why) {
    on ? this.why.add(why) : this.why.delete(why);
    if (this.why.size) this.stopped ??= Date.now(); else if (this.stopped !== null) { this.lost += Date.now() - this.stopped; this.stopped = null; }
  }
  get seat() { return this.g.pass && ["cover", "hide", "seek"].includes(this.g.phase) ? this.g.turn : 0; }
  view() { return rules.view(this.g, this.seat); }
  tell() { this.show(this.view()); }
  send(m) {
    if (this.stopped !== null) return;
    delete this.g.why;
    const done = rules.act(this.g, this.seat, m, this.now(), this.scene), why = this.g.why;
    delete this.g.why;
    if (why) this.no(why);
    if (m.a === "go") rules.goOn(this.g, [0], this.now());
    if (done) this.tell();
  }
  beat() {
    if (this.stopped !== null || this.g.phase === "done") return;
    const now = this.now();
    let news = rules.tick(this.g, now, this.scene);
    for (const p of this.bots) { const m = think(this.g, p, this.level, now, 0.2, Math.random, this.scene); if (m && m.a !== "go" && rules.act(this.g, p, m, now, this.scene)) news = true; }
    if (hurry(this.g, this.bots, this.level, now, Math.random, this.scene)) news = true;
    if (news) this.tell();
  }
  stop() { clearInterval(this.timer); document.removeEventListener("visibilitychange", this.hide); }
}
