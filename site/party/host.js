// One party from the first roll to the last crown. It keeps the time, lets computers answer, and runs the minigames.
// The page uses it for games on one device and the server for games online, so both play exactly the same.
// No page code. Time only goes on in tick(), so a test can play a whole party at once.
import { decide } from "./computer.js";
import { HZ, LEAD, MINIS, NONE, SKILL, begin, scores, step, think, won } from "./minis.js";
import { act, lasts, miniDone, view, waiting } from "./rules.js";

const STEP = 1000 / HZ, REST = 50; // REST: how long the end of a minigame stays to be seen
export const LIMIT = { choose: 40, fork: 15, rival: 15, vote: 20, bet: 15, shop: 25, pick: 15, bid: 25, number: 15, ready: 30, square: 20 }; // seconds to answer
export const QUICK = { normal: 1, fast: 1.9 };
const keep = (v, a, b) => Math.min(b, Math.max(a, v)), still = { x: 0, y: 0, b: false };
const tidy = (m) => ({ x: keep(+m.x || 0, -1, 1), y: keep(+m.y || 0, -1, 1), b: m.b === true || m.b === 1 });

export class Host {
  // people: for each player, true if a person plays them. like: how good the computers are that adapt, 0 to 1
  // limits: whether there is a time limit to answer. hold(): true while the page is still acting something out
  constructor(S, people, { like = 0.45, limits = S.timer, hold = null, chance = Math.random, later = false } = {}) { // later: a game that goes on after it was saved, so what is in its log has been seen
    Object.assign(this, { S, people: [...people], away: people.map(() => false), like, limits, hold, chance, t: 0, busy: 0, heard: S.n, askId: null, due: [], end: 0, M: null, hands: people.map(() => ({ now: still, next: [], early: null })) });
    if (!later) for (const e of S.log) this.busy += lasts(e) / (QUICK[S.speed] ?? 1);
  }
  stands(p) { return !this.people[p] || this.away[p]; } // a computer plays for them now
  skill(p) { const { S } = this; return this.people[p] ? SKILL.normal : S.mode === "house" ? SKILL.hard : S.level === "like" ? this.like : SKILL[S.level] ?? SKILL.normal; }
  answer(p, m) { // true if it was allowed
    const ok = act(this.S, p, m); if (ok) { this.hands[p].slept = 0; this.news = true; this.hear(); } return ok;
  }
  hear() { // the page needs this long to act out what has just happened
    const { S } = this, quick = QUICK[S.speed] ?? 1; let ms = 0; for (const e of S.log) if (e.i > this.heard) ms += lasts(e) / quick; this.heard = S.n; if (ms) this.busy = Math.max(this.busy, this.t) + ms;
  }
  tick(ms) {
    const { S } = this; if (S.phase === "over") return; this.t += ms; if (S.mini) return this.play(ms); const a = S.ask; if (!a) return;
    if (this.askId !== a.id) { this.askId = a.id; const at = Math.max(this.t, this.busy), slow = a.kind === "choose" ? 1300 : a.kind === "ready" ? 500 : 800; this.due = S.players.map(() => at + 250 + this.chance() * slow); this.end = at + (LIMIT[a.kind] ?? 20) * 1000; }
    if (this.hold?.()) { this.due = this.due.map((d) => Math.max(d, this.t + 250)); this.end = Math.max(this.end, this.t + 5000); return; }
    for (const p of waiting(S)) { const late = this.limits && this.t >= this.end; if (!late && !(this.stands(p) && this.t >= this.due[p])) continue; if (late && !this.stands(p)) this.hands[p].slept = (this.hands[p].slept ?? 0) + 1; this.reply(p); if (S.ask?.id !== a.id) break; }
  }
  reply(p) { const { S } = this, v = view(S, p); if (!act(S, p, decide(v, p, this.skill(p), this.chance))) throw new Error(`A computer gave a wrong answer: ${S.ask.kind}`); this.news = true; this.hear(); }
  left() { const a = this.S.ask; return this.limits && a ? Math.max(0, (this.askId === a.id ? this.end : Math.max(this.t, this.busy) + (LIMIT[a.kind] ?? 20) * 1000) - this.t) : null; } // milliseconds until it is too late to answer
  // --- Minigames ------------------------------------------------------------------------------------------------------------
  // What someone is doing with the stick and the button. k: in which step of the minigame, or null for now
  hand(p, m, k = null) { const q = this.hands[p]; if (k !== null && this.M) q.early = k - this.M.t; q.next.push({ k, ...tidy(m) }); if (q.next.length > 40) q.next.shift(); }
  early(p) { const q = this.hands[p], d = q.early; q.early = null; return d; } // how many steps early the last news from someone came. Told once: an old figure, told again and again, sent a page half a second ahead
  read(p) { // what counts in this step. A short press is never lost, even if its end has already come
    const q = this.hands[p]; while (q.next.length && (q.next[0].k === null || q.next[0].k <= this.M.t)) { const { k, ...m } = q.next.shift(), pressed = m.b && !q.now.b; q.now = m; if (pressed) break; } return q.now;
  }
  play(ms) {
    const { S } = this, m = S.mini; if (!this.M) { this.M = begin(m.id, m.players.length, m.seed, m.sides && m.sides.map((l) => l.map((p) => m.players.indexOf(p)))); this.mem = m.players.map(() => ({})); this.count = LEAD; this.rest = REST; this.over = 0; this.I = m.players.map(() => NONE); for (const q of this.hands) Object.assign(q, { now: still, next: [], early: null }); this.news = true; }
    this.over += Math.min(ms, 250); const { M } = this;
    while (this.over >= STEP) { this.over -= STEP;
      if (this.count > 0) { this.count--; for (const q of this.hands) if (q.next.length) { q.now = { ...q.next.at(-1), b: false }; q.next = q.next.filter((e) => e.k !== null && e.k > 0); } continue; }
      if (M.over) { if (--this.rest <= 0) return this.finish(); continue; }
      this.was = M.P.map((p) => [p.x, p.y, p.z, p.f]); this.I = m.players.map((p, i) => (this.stands(p) ? think(M, i, this.skill(p), this.mem[i]) : this.read(p))); step(M, this.I);
    }
  }
  finish() {
    const { S, M } = this, m = S.mini, s = scores(M), people = m.players.map((p) => this.people[p]);
    if (MINIS[m.id].kind === "all" && people.includes(true) && people.includes(false)) { let d = 0, n = 0; m.players.forEach((p, i) => { if (people[i]) m.players.forEach((q, j) => { if (!people[j]) { n++; d += s[i] > s[j] ? 1 : s[i] === s[j] ? 0.5 : 0; } }); }); this.like = keep(this.like + (d / n - 0.5) * 0.12, 0.05, 1); } // so that a person wins about half of it
    this.M = null; miniDone(S, { scores: s, won: won(M) }); this.news = true; this.hear();
  }
}

// --- Sending a minigame to the other pages ------------------------------------------------------------------------------------
const short = (_, v) => (typeof v === "number" && !Number.isInteger(v) ? Math.round(v * 1000) / 1000 : v);
const ZERO = { x: 0, z: 0, y: 0, vx: 0, vz: 0, vy: 0, f: 0, out: 0, s: 0, h: 1, b: false, press: false, stun: 0, cool: 0, safe: 0 };
// A small copy of a minigame as it is now: what is as usual is left out, and so is what never changes (S)
export function packed(M, whole = false) { const { S, E, P, ...rest } = M; return JSON.stringify({ ...rest, P: P.map((p) => { const q = {}; for (const [k, v] of Object.entries(p)) if (!(k in ZERO) || v !== ZERO[k]) q[k] = v; return q; }), E: E.filter((e) => e.k > M.t - 20), ...(whole ? { S } : {}) }, short); }
export function unpacked(m, S) { return { ...m, P: m.P.map((p) => ({ ...ZERO, ...p })), S: m.S ?? S }; }

// A page that plays ahead of what the server has sent, so that its own guest moves at once. When news comes it goes
// back to that moment and plays the same buttons again. mine: which of the players are on this page
export class Ahead {
  constructor(mine, send) { Object.assign(this, { mine, send, base: null, M: null, was: null, own: [], at: 0, lead: 4, others: [], count: LEAD, S: null, jump: null, sent: null, over: 0 }); }
  hear({ c, m, i, d }) { // c: steps until it starts, m: the minigame, i: what everyone is pressing, d: how early our buttons come
    const M = unpacked(m, this.S); this.S = M.S ?? this.S; this.count = c; this.others = i; const fresh = !this.M; this.base = M;
    if (typeof d === "number" && this.mine.length && !c) this.lead = keep(this.lead + (d < 1 ? Math.min(3, 1 - d) * 0.5 : d > 3 ? -0.12 : 0), 2, 16);
    this.own = this.own.filter((e) => e.k >= M.t); const goal = c ? 0 : M.t + (this.mine.length ? this.lead : 1); if (fresh || Math.abs(goal - this.at) > 12) this.at = goal; else this.drift = goal - this.at; this.again();
  }
  again() { const before = this.M, M = structuredClone(this.base); let was = null; while (M.t < Math.floor(this.at) && !M.over) { was = M.P.map((p) => [p.x, p.y, p.z, p.f]); step(M, this.inputs(M.t)); } this.M = M; this.was = was ?? this.was ?? null; this.changed = before && before !== M; }
  inputs(k) { const mine = this.own.find((e) => e.k === k); return this.others.map((o, i) => (this.mine.includes(i) && mine ? mine.I[i] : { x: o[0], y: o[1], b: !!o[2] })); }
  // hands: the sticks and buttons of our own players now, by their place in the minigame
  tick(ms, hands) {
    if (!this.M) return; this.over += ms * (1 + keep((this.drift ?? 0) * 0.05, -0.25, 0.25)); if (this.over > 300) this.over = 300;
    if (this.count) { while (this.over >= STEP && this.count) { this.over -= STEP; this.count--; } return; }
    while (this.over >= STEP) { this.over -= STEP; this.at = Math.floor(this.at) + 1; if (this.drift) this.drift *= 0.9; if (this.M.over || this.at - this.base.t > 40) continue;
      if (this.mine.length) { const I = {}; for (const i of this.mine) { I[i] = hands(i); const s = JSON.stringify([i, I[i]]); if (this.sent !== s || this.M.t - this.sentAt >= 10 || this.M.t < this.sentAt) { this.sent = s; this.sentAt = this.M.t; this.send(this.M.t, I[i], i); } } this.own.push({ k: this.M.t, I }); }
      this.was = this.M.P.map((p) => [p.x, p.y, p.z, p.f]); step(this.M, this.inputs(this.M.t)); }
  }
}
export { HZ, STEP };
