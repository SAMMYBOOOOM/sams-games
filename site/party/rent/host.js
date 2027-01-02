// One game from start to end: it lets computers answer and keeps the time. The page uses it for games on one device and
// the server for games online, so both play exactly the same. No page code. Time only goes on in tick().
import { decide, SKILL } from "./computer.js";
import { waiting } from "./core.js";
import { act, lasts, view } from "./games.js";

export const LIMIT = { roll: 60, end: 60, jail: 45, buy: 25, bid: 25, debt: 90, deal: 40, suspect: 12, target: 25, rent: 15, gift: 15, plan: 45, play: 60, nope: 12, pay: 35, drop: 30, repay: 20 }; // seconds to answer
export const QUICK = { normal: 1, fast: 1.9 };
const keep = (v, a, b) => Math.min(b, Math.max(a, v)), PAUSE = { roll: 350, end: 250, play: 700, plan: 900, suspect: 900, nope: 700 };

export class Host {
  // people: for each player, true if a person plays them. like: how good the computers are that adapt, 0 to 1
  // limits: whether there is a time limit. hold(): true while the page is acting something out
  constructor(S, people, { like = 0.45, limits = S.timer, hold = null, chance = Math.random, later = false } = {}) {
    Object.assign(this, { S, people: [...people], away: people.map(() => false), slept: people.map(() => 0), like, limits, hold, chance, t: 0, busy: 0, heard: S.n, askId: null, due: [], end: 0, tries: 0 }); if (!later) for (const e of S.log) this.busy += lasts(e) / (QUICK[S.speed] ?? 1);
  }
  stands(p) { return !this.people[p] || this.away[p]; } // a computer plays for them now
  skill(p) { const { S } = this; return this.people[p] ? SKILL.normal : S.level === "like" ? this.like : SKILL[S.level] ?? SKILL.normal; }
  answer(p, m) { const ok = act(this.S, p, m); if (ok) { this.slept[p] = 0; this.news = true; this.hear(); } return ok; }
  hear() { const { S } = this, quick = QUICK[S.speed] ?? 1; let ms = 0; for (const e of S.log) if (e.i > this.heard && e.only === undefined) ms += lasts(e) / quick; this.heard = S.n; if (ms) this.busy = Math.max(this.busy, this.t) + ms; if (S.phase === "over") this.learn(); }
  learn() { if (this.learnt || !this.people.includes(true) || !this.people.includes(false)) return; this.learnt = true; const { places } = this.S.result, own = this.people.flatMap((on, p) => (on ? [places[p]] : [])), best = Math.min(...own), n = places.length; this.like = keep(this.like + (best === 1 ? 0.09 : best > n / 2 ? -0.08 : -0.02), 0.05, 1); } // so that the next game is a fair fight
  tick(ms) {
    const { S } = this; if (S.phase === "over") return; this.t += ms; const a = S.ask; if (!a) return; const quick = QUICK[S.speed] ?? 1;
    if (this.askId !== a.id) { this.askId = a.id; const at = Math.max(this.t, this.busy), slow = (PAUSE[a.kind] ?? 550) / quick; this.due = S.players.map(() => at + 200 + this.chance() * slow); this.end = at + (LIMIT[a.kind] ?? 30) * 1000; }
    if (this.hold?.()) { this.due = this.due.map((d) => Math.max(d, this.t + 150)); this.end = Math.max(this.end, this.t + 5000); return; }
    for (const p of waiting(S)) { const late = this.limits && this.t >= this.end; if (!late && !(this.stands(p) && this.t >= this.due[p])) continue; if (late && !this.stands(p)) this.slept[p]++; this.reply(p); if (S.ask?.id !== a.id) break; }
  }
  reply(p) { const { S } = this, v = view(S, p), m = decide(v, p, this.skill(p), this.chance); if (!act(S, p, m)) throw new Error(`A computer gave a wrong answer: ${S.mode} ${S.ask.kind} ${JSON.stringify(m)}`); this.news = true; this.hear(); }
  left() { const a = this.S.ask; return this.limits && a ? Math.max(0, (this.askId === a.id ? this.end : Math.max(this.t, this.busy) + (LIMIT[a.kind] ?? 30) * 1000) - this.t) : null; }
}
