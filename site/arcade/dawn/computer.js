// Computer teammates in Hold Till Dawn. They shoot, keep away from danger, help whoever is down, do the
// jobs, and build and mend between waves. They press the same "keys" as a person: drive() only sets P.in
// and calls act(). What a teammate is thinking isn't saved with the game.
import { BUILDS, FOES, WEAPONS } from "./data.js";
import { act, canBuild, codeAt, costOf, far, has, lampsOn, nearest, powerMade, powerUsed, roadChoices, routeTo, rule, sees, standing, turn, wayAlong, working } from "./rules.js";

const { min, max, abs, hypot, atan2, cos, sin, floor, PI } = Math, minds = new WeakMap();
const mind = (P) => { let m = minds.get(P); if (!m) minds.set(P, (m = { at: 0, aimAt: 0, off: Math.random() * 6, gunAt: 0, goal: null, route: null, routeAt: -9, routeTo: "", buildAt: 0, tries: 0 })); return m; };

// How good each weapon is now: d is the distance, crowd how many are close together there.
function choice(P, W, d, crowd, big) {
  let best = -1, pick = "pistol";
  for (const k of ["pistol", ...P.kit]) {
    const g = WEAPONS[k], ammo = g.ammo ? P.ammo[k] ?? 0 : 999;
    if (ammo < 1 || (rule(W, "quiet") && g.kind === "gun" && k !== "pistol")) continue;
    let s = { gun: (g.dmg * (g.pellets ?? 1) * g.rate) / 60, arc: 2.6, spray: 2.8, melee: 1.2, hook: 1, wave: 0.7, shell: 1.4, throw: 1 }[g.kind];
    if (d > g.range * 0.95) s *= 0.1;
    if (g.pellets && d > 4.5) s *= 0.35;
    if (g.kind === "melee") s *= d < 1.9 ? 2.2 : 0.05;
    if (g.kind === "spray") s *= d < 4.6 ? 1.3 : 0.05;
    if (g.boom) s *= d < 2.6 ? 0.05 : crowd > 3 ? 1.2 + crowd * 0.25 : big ? 1.3 : 0.2;
    if (g.zone && !g.boom) s *= k === "hole" ? (crowd > 7 ? 5 : 0.02) : crowd > 3 ? 1.8 : 0.3;
    if (k === "sniper") s *= big ? 1.6 : crowd > 2 ? 0.8 : 0.4;
    if (k === "sonic") s *= d < 3 && crowd > 3 ? 3 : 0.4;
    if (g.ammo && ammo < g.ammo * 0.2) s *= 0.5;
    if (k === "pistol" && P.relics.includes("goldgun")) s *= 4;
    if (g.tier === 9) s *= g.kind === "gun" ? 1.15 : 1.9;
    if (k === P.gun) s *= 1.15;
    if (s > best) { best = s; pick = k; }
  }
  return pick;
}
// Where enemies walk: the tiles between each gate and the generator.
function trails(W, m) {
  if (m.trail && m.trailAt === W.place) return m.trail;
  const [cx, cy] = W.map.core, home = routeTo(W, cx + 1.5, cy + 0.5), list = [];
  for (const [gx, gy] of W.map.gates) { let e = { x: gx + 0.5, y: gy + 0.5 }; for (let i = 0; i < 90; i++) { const next = wayAlong(W, e, home, { vx: 0, vy: 0, k: "walker" }); if (!next) break; e = next; const d = hypot(e.x - cx, e.y - cy); if (d > 3.2 && d < 8.5) list.push([floor(e.x), floor(e.y), d]); } }
  m.trailAt = W.place;
  return (m.trail = list);
}
function builder(W, P, p, m) {
  if (m.buildAt > W.t || W.builds.length > 60) return null;
  m.buildAt = W.t + 0.5;
  const list = trails(W, m), spare = powerMade(W) - powerUsed(W), people = W.crew.some((Q) => !Q.bot), keep = people ? 12 : 0;
  if (!list.length || rule(W, "nobuild")) return null;
  const can = (k) => P.scrap - keep >= costOf(P, k) && !(BUILDS[k].power && (spare < BUILDS[k].power || rule(W, "nopower"))), mine = (k) => W.builds.filter((b) => b.k === k).length;
  const want = [can("turret") && mine("turret") < 3 && "turret", can("medic") && !mine("medic") && W.hour > 1 && "medic", can("coil") && !mine("coil") && W.hour > 3 && "coil", can("frost") && !mine("frost") && W.hour > 4 && "frost", can("flood") && mine("flood") < 2 && W.hour > 3 && "flood", can("spikes") && mine("spikes") < 8 && "spikes", can("wire") && mine("wire") < 8 && "wire", can("mortar") && !mine("mortar") && W.hour > 4 && "mortar", can("fan") && !mine("fan") && W.hour > 5 && "fan", can("magnet") && !mine("magnet") && W.hour > 2 && "magnet", can("spring") && mine("spring") < 4 && W.hour > 1 && "spring", can("barrel") && mine("barrel") < 5 && "barrel", can("sandbags") && mine("sandbags") < 10 && "sandbags"].filter(Boolean);
  const k = want[floor(Math.random() * min(3, want.length))];
  if (!k) return null;
  const close = ["turret", "medic", "coil", "frost", "flood", "mortar", "magnet"].includes(k), [cx, cy] = W.map.core;
  for (let i = 0; i < 12; i++) {
    const [tx, ty, d] = list[floor(Math.random() * list.length)];
    if (close ? d > 6 : d < 4.5) continue;
    const x = tx + (BUILDS[k].solid ? (Math.random() < 0.5 ? 1 : -1) : 0), y = ty + (BUILDS[k].solid && Math.random() < 0.5 ? 1 : 0);
    if (hypot(x + 0.5 - cx, y + 0.5 - cy) < 2.4 || W.d.occ[y * W.d.w + x]) continue;
    if (BUILDS[k].solid && list.some(([a, b]) => a === x && b === y)) continue; // not in the way
    return { k, x, y };
  }
  return null;
}
const WORTH = { final: 9, relic: 5, gun: 2.5, mod: 2, perk: 2 };
function pickCard(W, P, p) {
  const list = P.offers[0];
  if (!list) return;
  let best = -1, at = 0;
  list.forEach((c, i) => { let s = (WORTH[c[0]] ?? 0) * (0.6 + Math.random()); if (c[0] === "heal") s = P.hp < P.max * 0.5 ? 5 : 0.5; if (c[0] === "skip") s = P.max < 75 ? 9 : 1; if (c[0] === "mod" && c[2] === P.gun) s *= 1.4; if (c[0] === "gun" && P.kit.length >= P.slots) s *= 0.5; if (["vigour", "hide", "mend", "punch", "trigger"].includes(c[1])) s *= 1.3; if (s > best) { best = s; at = i; } });
  act(W, p, { a: "pick", i: at });
}

export function drive(W, p, dt) {
  const P = W.crew[p], m = mind(P), I = P.in;
  if (P.dead || W.over) { I.x = I.y = 0; I.fire = I.use = false; return; }
  if (P.offers.length && (m.cardAt ??= W.t + 1 + Math.random() * 3) < W.t) { m.cardAt = null; pickCard(W, P, p); }
  if (W.phase === "choose") { I.x = I.y = 0; I.fire = false; return; }
  if (W.phase === "stop") { I.fire = false; if (P.shop && (m.shopAt ?? 0) < W.t) { m.shopAt = W.t + 1.5; const i = P.shop.findIndex(([, cost], n) => !P.shop[n][2] && P.scrap >= cost && Math.random() < 0.4); if (i >= 0) act(W, p, { a: "buy", i }); } return; }
  // Aiming is often, thinking less so
  if (m.aimAt < W.t) {
    m.aimAt = W.t + 0.22;
    let best = 1e9, at = null;
    for (const z of W.foes) {
      if (z.gone || z.under || z.still || (z.hid && !z.lit)) continue;
      const d = far(z, P);
      if (d > 13 || z.fallen > 0) continue;
      let s = d * (FOES[z.k].special ? 0.75 : 1) * (z.hunted ? 0.7 : 1);
      if (z.holds >= 0) s *= 0.4;
      if ((z.k === "choir" && !z.sing) || (["butcher", "conductor"].includes(z.k) && !(z.stun > 0)) || (z.k === "tailor" && z.sewn) || (z.k === "dark" && !z.lit)) s = s * 2 + 6;
      if (z.k === "spool") s *= 0.5;
      if (s < best && (d < 1.5 || sees(W, P, z))) { best = s; at = z; }
    }
    m.foe = at;
    if (at && m.gunAt < W.t) { m.gunAt = W.t + 0.7; const crowd = W.foes.filter((z) => far(z, at) < 2.4).length, k = choice(P, W, far(at, P), crowd, FOES[at.k].boss || at.hp > 200); if (k !== P.gun) act(W, p, { a: "gun", k }); }
  }
  const z = m.foe && !m.foe.gone ? m.foe : null, g = WEAPONS[P.gun];
  if (z) { const d = far(z, P), a = atan2(z.y - P.y, z.x - P.x) + sin(W.t * 2.3 + m.off) * 0.09; I.a = P.a + max(-dt * 9, min(dt * 9, turn(P.a, a))); I.d = d; I.fire = abs(turn(I.a, a)) < (g.pellets || g.kind === "melee" || g.kind === "spray" ? 0.35 : 0.16) && d < g.range * 1.02 + (g.kind === "melee" ? 0.4 : 0); } else I.fire = false;
  if (m.at > W.t) return;
  m.at = W.t + 0.16;
  think(W, P, p, m, z);
}

function think(W, P, p, m, z) {
  const I = P.in, [cx, cy] = W.map.core, home = { x: cx + 0.01, y: cy + 0.01 }, people = W.crew.filter((Q) => !Q.bot && standing(Q)), calm = W.phase === "break" || !W.foes.some((o) => far(o, P) < 7 && !o.still);
  const close = W.foes.filter((o) => !o.gone && !o.under && !o.still && !(o.hid && !o.lit) && !(o.frozen > 0) && far(o, P) < 6.5);
  I.use = false;
  // Where to go
  let goal = null, reach = 1.2, must = 1;
  const fallen = W.crew.filter((Q) => Q.down && Q !== P).sort((a, b) => far(a, P) - far(b, P))[0];
  const call = W.call && W.call.to > W.t && !W.crew[W.call.p]?.bot ? W.call : null;
  const item = (ok, r) => { let best = r, at = null; for (const i of W.items) if (ok(i)) { const d = far(i, P); if (d < best) { best = d; at = i; } } return at; };
  if (P.down) { goal = W.crew.find((Q) => standing(Q)); reach = 1; } else if (fallen && W.crew.filter((Q) => Q.bot && standing(Q) && far(Q, fallen) < far(P, fallen)).length < 2) { goal = fallen; reach = 0.9; must = 3; } else if (call && (call.k === "here" || call.k === "help" || call.k === "hold")) { goal = call; reach = 1.8; must = 1.6; } else if (P.carry) { goal = home; reach = 1.9; must = 1.8; } else if (calm && W.phase === "break") {
    const plan = (m.plan ??= builder(W, P, p, m));
    const b = W.builds.filter((o) => o.hp < o.max * 0.8 && !BUILDS[o.k].floor).sort((a, c) => far(a, P) - far(c, P))[0];
    if (W.gen.hp < W.gen.max * 0.85 && !rule(W, "nopower")) { goal = home; reach = 2; if (far(P, home) < 2.4) I.use = true; } else if (b && P.scrap > 5) { goal = b; reach = 1.4; if (far(P, b) < 1.8) I.use = true; } else if (plan) { goal = { x: plan.x + 0.5, y: plan.y + 0.5 }; reach = 2.4; if (far(P, goal) < 4) { act(W, p, { a: "build", ...plan }); m.plan = null; } } else goal = item((i) => i.k !== "crate", 14);
  }
  if (!goal && W.job?.k === "hold" && !P.down) { goal = W.job; reach = 1.6; must = 1.7; }
  if (!goal && W.job?.k === "fetch") { const i = item((o) => o.k === "battery", 60); if (i && !(W.crew.some((Q) => Q !== P && Q.bot && far(Q, i) < far(P, i)))) { goal = i; reach = 0.3; must = 1.4; } }
  if (!goal) { const o = W.foes.filter((f) => f.k === "spool" && !f.gone).sort((a, b) => far(a, P) - far(b, P))[0]; if (o) { goal = o; reach = 4.5; } }
  if (!goal && (W.job?.k === "nests" || W.job?.k === "hunt")) { const o = W.foes.filter((f) => f.k === "nest" || f.hunted).sort((a, b) => far(a, home) - far(b, home))[0]; if (o) { goal = o; reach = 5; must = 1.3; } }
  if (!goal && W.event && ["airdrop", "survivor", "stray"].includes(W.event.k)) { const i = item((o) => o.k === "crate", 40); if (i) { goal = i; reach = 0.7; must = 1.4; } }
  if (!goal && W.event?.k === "radio") { goal = W.event; reach = 1.8; }
  if (!goal) { goal = item((i) => i.k !== "crate" && i.k !== "battery" && (i.k !== "scrap" || close.length < 5) && (i.k !== "ammo" || P.kit.some((k) => WEAPONS[k].ammo && P.ammo[k] < WEAPONS[k].ammo * 0.5)) && (i.k !== "medkit" || P.hp < P.max * 0.7), close.length > 6 ? 3.5 : 7); reach = 0.4; }
  if (!goal && W.gen.hp <= 0 && !rule(W, "nopower") && close.length < 4) { goal = home; reach = 2; if (far(P, home) < 2.4) I.use = true; }
  if (!goal) { const lead = people[0]; goal = lead && far(lead, home) > 9 ? lead : home; reach = lead && goal === lead ? 3 : 3.6; }
  m.goal = goal;
  // Which way: try each direction, and add up what is good and bad there
  const d = far(P, goal), key = `${floor(goal.x)},${floor(goal.y)}`;
  let way = null;
  if (d > reach) {
    if (d < 3 && sees(W, P, goal) && codeAt(W, goal.x, goal.y) !== 2) way = goal;
    else { if (m.routeTo !== key || W.t - m.routeAt > 2.5) { m.route = routeTo(W, goal.x, goal.y); m.routeTo = key; m.routeAt = W.t; } way = wayAlong(W, P, m.route, "crew") ?? null; }
  }
  const want = way ? atan2(way.y - P.y, way.x - P.x) : null;
  let best = -1e9, bx = 0, by = 0, here = 0;
  for (let i = -1; i < 16; i++) {
    const a = (i * PI) / 8, c = i < 0 ? 0 : cos(a), s = i < 0 ? 0 : sin(a), x = P.x + c * 0.75, y = P.y + s * 0.75;
    let score = i < 0 ? 0.1 : want === null ? 0 : cos(a - want) * 1.5 * must;
    if (i >= 0) { const t = codeAt(W, x, y), b = W.d.occ[floor(y) * W.d.w + floor(x)]; if (t === 1 || t === 2 || t === 3 || t === 6 || (b && BUILDS[b.k].solid && b.k !== "door")) continue; const u = codeAt(W, P.x + c * 1.7, P.y + s * 1.7); if (u === 1 || u === 2 || u === 3) score -= 0.35; if (t === 5 && W.train) score -= 9; }
    for (const o of close) { const q = hypot(o.x - x, o.y - y) - o.r, w = FOES[o.k].boss ? 4 : o.k === "bloater" ? 2 : 1; score -= (w * 1.35) / max(0.25, q * q); }
    for (const q of W.zones) if ((q.foe || q.k === "gas") && hypot(q.x - x, q.y - y) < q.r + 0.4) score -= 3;
    for (const q of W.later) if ((q.k === "meteor" || q.foe) && hypot(q.x - x, q.y - y) < 2.6) score -= 4;
    if (W.train && abs(y - W.train.y) < 1.5) score -= 9;
    for (const q of W.zones) if ((q.k === "laneh" && abs(y - q.y) < 1.7) || (q.k === "lanev" && abs(x - q.x) < 1.7)) score -= 7; else if (q.k === "tar" && hypot(q.x - x, q.y - y) < q.r) score -= 0.5;
    if (rule(W, "leash") && W.crew.length > 1 && !W.crew.some((Q) => Q !== P && standing(Q) && hypot(Q.x - x, Q.y - y) < 5.5)) score -= 3;
    if (i < 0) here = score;
    if (score > best) { best = score; bx = c; by = s; }
  }
  I.x = bx; I.y = by;
  // Rolling away, and the role's skill
  const tight = close.filter((o) => far(o, P) < 1.5 + o.r).length;
  if ((tight > 2 || here < -7) && (bx || by) && P.rollAt < W.t && !P.down) act(W, p, { a: "roll", d: atan2(by, bx) });
  if (P.skillAt < W.t && !P.down && W.phase === "wave") {
    const many = close.length, hurtOnes = W.crew.filter((Q) => standing(Q) && Q.hp < Q.max * 0.55 && far(Q, P) < 4).length, boss = close.some((o) => FOES[o.k].boss);
    if ({ medic: hurtOnes > 0 || (fallen && far(fallen, P) < 2.5), scout: tight > 3 || P.hp < P.max * 0.35, spark: many > 7 || (W.gen.hp <= 0 && !rule(W, "nopower")), hunter: many > 9 || boss, bouncer: many > 6, engineer: many > 5 || boss, gunner: many > 7 || boss, sapper: many > 7 || boss }[P.role]) act(W, p, { a: "skill" });
  }
}
