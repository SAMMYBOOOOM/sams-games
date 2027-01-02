// What the minigames share: chance, moving, bumping, falling, and what computers use to find their way. No page code.
// A minigame is plain data that goes forward 30 times a second. The same start and the same buttons always give the same game,
// so an online page can play ahead of what the server has sent and be right most of the time.
export const HZ = 30, D = 1 / HZ, R = 0.5; // R: how big a guest is
export const keep = (v, a, b) => Math.min(b, Math.max(a, v)), gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), NONE = { x: 0, y: 0, b: false };
export function rnd(M) { M.rng = (M.rng + 0x6d2b79f5) | 0; let t = M.rng; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
export const from = (M, a, b) => a + rnd(M) * (b - a), below = (M, n) => Math.floor(rnd(M) * n), mixed = (M, l) => { const a = [...l]; for (let i = a.length - 1; i > 0; i--) { const j = below(M, i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
export const live = (M) => M.P.filter((p) => !p.out), secs = (M) => M.t / HZ;
// Everyone with their number, starting with another one each time, so that nobody is always first when two do the same thing at once
export const turns = (M) => M.P.map((_, i) => { const k = (i + M.t) % M.P.length; return [k, M.P[k]]; });
export const ring = (M, r, turn = 0) => mixed(M, M.P).forEach((p, i) => { const a = (i / M.P.length) * Math.PI * 2 + turn; p.x = Math.sin(a) * r; p.z = Math.cos(a) * r; p.f = a + Math.PI; });
export const row = (M, wide, z) => M.P.forEach((p, i) => { p.x = M.P.length > 1 ? (i / (M.P.length - 1) - 0.5) * wide : 0; p.z = z; p.f = 0; });
export const halves = (M, x, deep) => M.P.forEach((p) => { const mine = M.P.filter((q) => q.side === p.side), i = mine.indexOf(p); p.x = p.side ? x : -x; p.z = mine.length > 1 ? (i / (mine.length - 1) - 0.5) * deep : 0; p.f = p.side ? -Math.PI / 2 : Math.PI / 2; });
export function say(M, e, o = {}) { M.E.push({ k: M.t, e, ...o }); if (M.E.length > 24) M.E.shift(); } // something to hear or see
export const drop = (M, p, how = "fall") => { if (!p.out) { p.out = M.t || 1; p.how = how; say(M, "out", { p: M.P.indexOf(p) }); } };
export function hit(M, p, stun = 24) { if (p.safe > 0 || p.out) return false; p.h--; p.stun = stun; p.safe = stun + 30; say(M, "hurt", { p: M.P.indexOf(p) }); if (p.h <= 0) drop(M, p, "hit"); return true; }

// Everyone moves. grip: how quickly they follow the stick, low is ice. wall: [x, z] or a radius that stops them, fall: the same but they fall off
export function go(M, I, { speed = 5.2, grip = 0.28, wall = null, fall = null, jump = 0, dash = 0, rest = 42, push = 1, bump = true } = {}) {
  M.P.forEach((p, i) => {
    if (p.out) return; for (const k of ["stun", "cool", "safe"]) if (p[k] > 0) p[k]--;
    const q = p.stun > 0 || p.sit ? NONE : I[i], l = Math.hypot(q.x, q.y), k = l > 1 ? 1 / l : 1, s = speed * (p.fast ?? 1);
    p.vx += (q.x * k * s - p.vx) * (p.grip ?? grip); p.vz += (q.y * k * s - p.vz) * (p.grip ?? grip); if (l > 0.15) p.f = Math.atan2(q.x, q.y);
    if (dash && p.press && !(p.cool > 0) && !(p.stun > 0) && !p.sit) { const a = p.f; p.vx += Math.sin(a) * dash * (p.kick ?? 1); p.vz += Math.cos(a) * dash * (p.kick ?? 1); p.cool = rest; p.rush = 8; say(M, "dash", { p: i }); } if (p.rush > 0) p.rush--;
    if (jump && p.press && p.y === 0 && !(p.stun > 0)) { p.vy = jump; p.y = 0.01; say(M, "jump", { p: i }); }
    if (p.y > 0) { p.vy -= 22 * D; p.y += p.vy * D; if (p.y <= 0) { p.y = p.vy = 0; } }
    p.x += p.vx * D; p.z += p.vz * D;
  });
  if (bump) for (let i = 0; i < M.P.length; i++) for (let j = i + 1; j < M.P.length; j++) { const a = M.P[i], b = M.P[j]; if (a.out || b.out || a.sit || b.sit || Math.abs(a.y - b.y) > 0.9) continue; let dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz); const need = (a.r ?? R) + (b.r ?? R); if (d >= need) continue; if (d < 0.001) { dx = 0.01; d = 0.01; } dx /= d; dz /= d; const o = (need - d) / 2; a.x -= dx * o; a.z -= dz * o; b.x += dx * o; b.z += dz * o; const v = (a.vx - b.vx) * dx + (a.vz - b.vz) * dz; if (v > 0) { const f = v * (push > 1 ? push * 0.55 : 0.5); a.vx -= dx * f; a.vz -= dz * f; b.vx += dx * f; b.vz += dz * f; if (v > 4) say(M, "bump", { p: i, q: j }); } }
  for (const p of live(M)) {
    if (typeof wall === "number") { const d = Math.hypot(p.x, p.z), m = wall - (p.r ?? R); if (d > m) { p.x *= m / d; p.z *= m / d; } } else if (wall) { p.x = keep(p.x, -wall[0] + R, wall[0] - R); p.z = keep(p.z, -wall[1] + R, wall[1] - R); }
    if (typeof fall === "number" ? Math.hypot(p.x, p.z) > fall : fall && (Math.abs(p.x) > fall[0] || Math.abs(p.z) > fall[1])) drop(M, p);
  }
}
// --- For computers. skill goes from 0 to 1 ----------------------------------------------------------------------------------
export const toward = (p, q, much = 1) => { const dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz); return d < 0.12 ? { x: 0, y: 0 } : { x: (dx / d) * much, y: (dz / d) * much }; };
export const near = (p, list) => { let best = null, d = Infinity; for (const q of list) { const e = gap(p, q); if (e < d && q !== p) { d = e; best = q; } } return best && { q: best, d }; };
// Runs from some things without getting stuck at the edge. r: how far the floor goes
export function flee(p, list, r, much = 1) { let best = null, top = -Infinity; for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2, x = p.x + Math.sin(a) * 1.6, z = p.z + Math.cos(a) * 1.6, over = Array.isArray(r) ? Math.max(Math.abs(x) - r[0] + 0.7, Math.abs(z) - r[1] + 0.7) : Math.hypot(x, z) - r + 0.7; let s = -Math.max(0, over) * 6 - Math.hypot(x, z) * 0.12; for (const q of list) s -= (q.w ?? 1) * 4 / (0.25 + Math.hypot(q.x - x, q.z - z)); if (s > top) { top = s; best = a; } } return { x: Math.sin(best) * much, y: Math.cos(best) * much }; }
// About how far off they are, in both directions: a little for good ones and more for the others
export const miss = (mem, skill, most) => { let s = 0; for (let i = 0; i < 4; i++) s += mem.rnd(); return (s / 2 - 1) * most * (1.15 - skill); };
