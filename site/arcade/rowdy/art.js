// Every drawing in Rowdy Blocks, made here in code: the jelly monsters, stones, tools, icons and menu pictures.
// Each kind of piece is one monster, drawn whole. It is awake while it falls and sleeps once it has landed,
// and the pile wakes up frightened when it gets high.
import { H, STAR, STONE, TOP, W, cellsOf, colourAt, colourOf } from "./rules.js";

// body, shade and mark for each colour number in rules.js. eyes: how many. print: a pattern, for people who can't tell the colours apart.
export const SKIN = [null,
  { body: "#ff7593", shade: "#c93a5e", eyes: 2, print: "bands" }, { body: "#7fdc8c", shade: "#3b9a54", eyes: 1, print: "none" }, { body: "#ffb04d", shade: "#c9741a", eyes: 2, print: "spots" }, { body: "#b9a0ff", shade: "#7a5cd0", eyes: 3, print: "none" },
  { body: "#58c4f6", shade: "#1f83ba", eyes: 2, print: "none" }, { body: "#f3e15a", shade: "#b39a17", eyes: 1, print: "spots" }, { body: "#3fd9c0", shade: "#14907d", eyes: 2, print: "bands" }, { body: "#f6efe2", shade: "#a99d86", eyes: 2, print: "none" },
  { body: "#7d90ff", shade: "#4253c4", eyes: 3, print: "spots" }, { body: "#e06ac0", shade: "#99307c", eyes: 1, print: "bands" }];

const round = (c, x, y, w, h, r) => { c.beginPath(); c.roundRect(x, y, w, h, r); };
// Squares that belong together become one soft shape.
function shape(cells, s) {
  const p = new Path2D(), g = s * 0.045, has = new Set(cells.map(([x, y]) => x + "," + y)), at = (x, y) => has.has(x + "," + y);
  for (const [x, y] of cells) {
    const X = x * s, Y = y * s;
    p.roundRect(X + g, Y + g, s - 2 * g, s - 2 * g, s * 0.3);
    if (at(x + 1, y)) p.rect(X + s / 2, Y + g, s, s - 2 * g);
    if (at(x, y + 1)) p.rect(X + g, Y + s / 2, s - 2 * g, s);
    if (at(x + 1, y) && at(x, y + 1) && at(x + 1, y + 1)) p.rect(X + s / 2, Y + s / 2, s, s);
  }
  return p;
}
// Where the face goes: the middle of the monster if there is room for it, or else the nearest square.
function middle(cells) {
  const x = cells.reduce((n, [a]) => n + a + 0.5, 0) / cells.length, y = cells.reduce((n, [, b]) => n + b + 0.5, 0) / cells.length, has = new Set(cells.map(([a, b]) => `${a},${b}`));
  if ([[-0.36, -0.2], [0.36, -0.2], [-0.36, 0.34], [0.36, 0.34]].every(([a, b]) => has.has(`${Math.floor(x + a)},${Math.floor(y + b)}`))) return [x, y];
  const [a, b] = [...cells].sort((p, q) => Math.hypot(p[0] + 0.5 - x, p[1] + 0.5 - y) - Math.hypot(q[0] + 0.5 - x, q[1] + 0.5 - y))[0];
  return [a + 0.5, b + 0.5];
}
function face(c, x, y, s, eyes, mood, ink) { // centred on x, y
  const r = s * (eyes === 1 ? 0.2 : eyes === 2 ? 0.145 : 0.115), gap = s * (eyes === 2 ? 0.2 : 0.25), xs = eyes === 1 ? [0] : eyes === 2 ? [-gap, gap] : [-gap, 0, gap];
  c.lineCap = "round";
  c.strokeStyle = ink;
  c.lineWidth = Math.max(1, s * 0.055);
  for (const dx of xs) {
    const ey = y - s * 0.06 - (eyes === 3 && dx === 0 ? s * 0.09 : 0);
    if (mood === "asleep") { c.beginPath(); c.arc(x + dx, ey, r * 0.85, 0.15 * Math.PI, 0.85 * Math.PI); c.stroke(); continue; }
    const big = mood === "scared" ? 1.18 : 1;
    c.fillStyle = "#fff";
    c.beginPath(); c.arc(x + dx, ey, r * big, 0, 7); c.fill();
    c.fillStyle = "#231a33";
    c.beginPath(); c.arc(x + dx, ey + (mood === "scared" ? 0 : r * 0.3), r * (mood === "scared" ? 0.38 : 0.58), 0, 7); c.fill();
  }
  const my = y + s * 0.22;
  c.beginPath();
  if (mood === "asleep") { c.moveTo(x - s * 0.05, my); c.lineTo(x + s * 0.05, my); }
  else if (mood === "scared") c.ellipse(x, my + s * 0.02, s * 0.07, s * 0.09, 0, 0, 7);
  else c.arc(x, my - s * 0.08, s * 0.12, 0.15 * Math.PI, 0.85 * Math.PI);
  c.stroke();
}
export function monster(c, cells, s, colour, mood = "awake") {
  const { body, shade, eyes, print } = SKIN[colour], p = shape(cells, s);
  c.lineJoin = "round";
  c.strokeStyle = shade;
  c.lineWidth = Math.max(1, s * 0.09);
  c.stroke(p);
  c.fillStyle = body;
  c.fill(p);
  c.save();
  c.clip(p);
  c.fillStyle = shade;
  c.globalAlpha = 0.3;
  for (const [x, y] of cells) {
    if (print === "spots") for (const [dx, dy, r] of [[0.2, 0.75, 0.09], [0.82, 0.3, 0.07], [0.7, 0.84, 0.06]]) { c.beginPath(); c.arc((x + dx) * s, (y + dy) * s, r * s, 0, 7); c.fill(); }
    if (print === "bands") c.fillRect(x * s, (y + 0.78) * s, s, s * 0.13);
  }
  c.globalAlpha = 0.5;
  c.fillStyle = "#fff";
  const has = new Set(cells.map(([x, y]) => x + "," + y));
  for (const [x, y] of cells) if (!has.has(x + "," + (y - 1))) { round(c, (x + 0.2) * s, (y + 0.1) * s, s * 0.34, s * 0.11, s * 0.06); c.fill(); }
  c.restore();
  const [fx, fy] = middle(cells);
  if (s >= 9) face(c, fx * s, (fy + 0.02) * s, s, eyes, mood, "#231a33");
}
function stone(c, x, y, s, n) {
  const X = x * s, Y = y * s, g = s * 0.05;
  c.fillStyle = "#5d6273";
  round(c, X + g, Y + g, s - 2 * g, s - 2 * g, s * 0.14); c.fill();
  c.fillStyle = "#8c92a4";
  c.beginPath();
  for (const [dx, dy] of n % 2 ? [[0.14, 0.2], [0.6, 0.12], [0.88, 0.3], [0.82, 0.7], [0.4, 0.8], [0.12, 0.6]] : [[0.2, 0.12], [0.75, 0.16], [0.88, 0.55], [0.66, 0.78], [0.2, 0.74], [0.12, 0.4]]) c.lineTo(X + dx * s, Y + dy * s);
  c.fill();
  c.strokeStyle = "#5d6273";
  c.lineWidth = Math.max(1, s * 0.05);
  c.beginPath(); c.moveTo(X + s * 0.35, Y + s * 0.25); c.lineTo(X + s * 0.5, Y + s * 0.45); c.lineTo(X + s * (n % 2 ? 0.38 : 0.62), Y + s * 0.62); c.stroke();
}
function star(c, x, y, s) {
  const X = (x + 0.5) * s, Y = (y + 0.5) * s;
  c.fillStyle = "#7a5310";
  round(c, x * s + s * 0.05, y * s + s * 0.05, s * 0.9, s * 0.9, s * 0.3); c.fill();
  c.fillStyle = "#ffd84d";
  c.beginPath();
  for (let i = 0; i < 10; i++) { const a = (i / 10) * 2 * Math.PI - Math.PI / 2, r = s * (i % 2 ? 0.18 : 0.4); c.lineTo(X + r * Math.cos(a), Y + r * Math.sin(a)); }
  c.fill();
}
function tool(c, kind, x, y, s) {
  const X = (x + 0.5) * s, Y = (y + 0.5) * s;
  if (kind === "bomb") {
    c.fillStyle = "#2b2438";
    c.beginPath(); c.arc(X, Y + s * 0.06, s * 0.38, 0, 7); c.fill();
    c.strokeStyle = "#d9b37a"; c.lineWidth = s * 0.08;
    c.beginPath(); c.moveTo(X + s * 0.18, Y - s * 0.26); c.quadraticCurveTo(X + s * 0.3, Y - s * 0.48, X + s * 0.42, Y - s * 0.36); c.stroke();
    c.fillStyle = "#ffcf3f";
    c.beginPath(); c.arc(X + s * 0.42, Y - s * 0.36, s * 0.1, 0, 7); c.fill();
    face(c, X, Y + s * 0.06, s * 0.9, 2, "awake", "#fff");
  } else {
    c.fillStyle = "#b9c2d6";
    c.beginPath(); c.moveTo(X - s * 0.36, Y - s * 0.3); c.lineTo(X + s * 0.36, Y - s * 0.3); c.lineTo(X, Y + s * 0.5); c.fill();
    c.strokeStyle = "#5f6a84"; c.lineWidth = s * 0.07;
    for (const k of [0, 0.22, 0.44]) { c.beginPath(); c.moveTo(X - s * (0.3 - k * 0.5), Y - s * 0.12 + k * s); c.lineTo(X + s * (0.3 - k * 0.5), Y - s * 0.22 + k * s); c.stroke(); }
    c.fillStyle = "#ff9a4d";
    round(c, X - s * 0.4, Y - s * 0.48, s * 0.8, s * 0.2, s * 0.08); c.fill();
  }
}
// A piece with its box's corner at 0, 0.
export function piece(c, kind, r, s, mood) {
  if (kind === "bomb" || kind === "drill") return tool(c, kind, 0, 0, s);
  monster(c, cellsOf(kind, r), s, colourOf(kind), mood);
}
// A whole pile, from row "from" down. skip: squares to leave out, as "x,y".
export function pile(c, g, s, { from = TOP, mood = "asleep", skip = null } = {}) {
  const done = new Set();
  for (let y = from; y < H; y++) for (let x = 0; x < W; x++) {
    const v = g[y][x];
    if (!v || done.has(y * W + x) || skip?.has(x + "," + y)) continue;
    const colour = colourAt(v);
    if (colour === STONE) { stone(c, x, y - from, s, x + y); continue; }
    if (colour === STAR) { star(c, x, y - from, s); continue; }
    const cells = [], todo = [[x, y]]; // the rest of this monster
    done.add(y * W + x);
    while (todo.length) {
      const [a, b] = todo.pop();
      cells.push([a, b - from]);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const X = a + dx, Y = b + dy;
        if (X < 0 || X >= W || Y < from || Y >= H || done.has(Y * W + X) || g[Y][X] !== v) continue;
        done.add(Y * W + X);
        todo.push([X, Y]);
      }
    }
    monster(c, cells, s, colour, mood);
  }
}
// A piece in the middle of a small canvas, for what comes next and the pocket.
export function portrait(canvas, kind, faint = false) {
  const c = canvas.getContext("2d"), { width, height } = canvas;
  c.clearRect(0, 0, width, height);
  if (!kind) return;
  const cells = cellsOf(kind, 0), xs = cells.map(([x]) => x), ys = cells.map(([, y]) => y), w = Math.max(...xs) - Math.min(...xs) + 1, h = Math.max(...ys) - Math.min(...ys) + 1;
  const s = Math.floor(Math.min(width / (Math.max(w, 3.6) + 0.3), height / (Math.max(h, 2) + 0.3)));
  c.save();
  c.globalAlpha = faint ? 0.4 : 1;
  c.translate((width - w * s) / 2 - Math.min(...xs) * s, (height - h * s) / 2 - Math.min(...ys) * s);
  piece(c, kind, 0, s, "awake");
  c.restore();
}

// --- Icons ---------------------------------------------------------------------------------------------------
const f = (d) => `<path d="${d}" fill="currentColor"/>`, l = (d, w = 2) => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const MARKS = {
  fog: f("M6.500 15a4 4 0 0 1 .4-8 5.300 5.300 0 0 1 10 1.200A3.500 3.500 0 0 1 17 15Z") + l("M4 18.500h11M8 21.500h11"),
  rush: l("M7 3v10M12 3v13M17 3v10") + f("M12 22l-4.500-6h9Z"),
  hail: l("M6 4l-1.500 4M12 3l-1.500 4M18 4l-1.500 4", 1.800) + f("M3 12h4v4H3ZM10 14h4v4h-4ZM17 12h4v4h-4Z") + l("M3 21h18"),
  odd: f("M9 3h6v6h6v6h-6v6H9v-6H3V9h6Z"),
  quake: l("M2 12h4l2-6 4 13 3-10 2 5h5"),
  bugs: `<ellipse cx="12" cy="14" rx="4.500" ry="6" fill="currentColor"/><circle cx="12" cy="6.500" r="2.800" fill="currentColor"/>` + l("M7.500 11L3.500 9M7 15H3M8 18l-3.500 3M16.500 11l4-2M17 15h4M16 18l3.500 3M10.500 4L8.500 2M13.500 4l2-2", 1.600),
  dizzy: l("M12 12a2 2 0 1 1 2-2c0 3-2.500 5-5.500 4.500C4 13.500 4 7.500 8 5s10 0 11 5-2 10-7 11"),
  box: l("M4 9h16v11H4Z") + l("M12 9v11M4 9l2-4h12l2 4") + l("M10 13.500a2 2 0 1 1 2.500 2"),
  stuck: l("M19 12a7 7 0 1 1-3-5.700") + l("M16.500 2.500v4h-4") + l("M4 4l16 16", 2.600),
  potato: f("M8 7c4-3.500 10-1 11 4.500S15.500 21 10 20.500 2.500 15 4 11.500 6 8.500 8 7Z") + l("M13 5c0-2 2-1.500 2-3.500M17.500 6.500c0-1.500 1.500-1 1.500-3", 1.700),
  copy: l("M8 8h12v12H8Z") + l("M4 16V4h12"),
  swap: l("M4 8h15l-4-4M20 16H5l4 4"),
  sponge: f("M5 7h14a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2Z") + `<g fill="var(--hole, #1f242f)"><circle cx="8" cy="11" r="1.500"/><circle cx="13" cy="14" r="1.800"/><circle cx="17" cy="10.500" r="1.200"/></g>`,
  coffee: l("M4 9h12v7a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4ZM16 11h2.500a2.500 2.500 0 0 1 0 5H16") + l("M8 6V3M12 6V3", 1.700),
  shield: f("M12 2l8 3v6c0 5-3.500 9-8 11-4.500-2-8-6-8-11V5Z"),
  jam: l("M6 11V8a6 6 0 0 1 12 0v3") + f("M4 11h16v10H4Z"),
  bounce: l("M3 5l6 9 4-6") + l("M21 5v13h-9") + l("M15 21l-3-3 3-3"),
  chute: f("M2 11a10 9 0 0 1 20 0Z") + l("M3 11l9 9 9-9M9 11l3 9 3-9", 1.400) + f("M10 18h4v4h-4Z"),
  wish: f("M12 2l2.600 6.500 7 .5-5.400 4.500 1.700 6.800L12 16.500l-5.900 3.800 1.700-6.800L2.400 9l7-.5Z"),
  tiny: f("M4 15h5v5H4Z") + l("M13 11l7-7M20 9V4h-5M13 15v-4h4", 1.800),
  bomb: `<circle cx="10.500" cy="14" r="7" fill="currentColor"/>` + l("M15 9l2.500-2.500M19 3v2M21.500 6.500h-2M18 6l2.500-2.500", 1.700),
  drill: f("M5 3h14v4H5ZM7 8h10l-5 14Z"),
  settle: l("M4 4h4M16 4h4M4 9h4M16 9h4") + l("M12 3v9M9 9.500l3 3 3-3") + f("M3 16h18v5H3Z"),
  loud: f("M3 9h4l9-5v16l-9-5H3Z") + l("M19.500 9a4.500 4.500 0 0 1 0 6"),
  sweep: l("M17 3l-7 9") + f("M6.500 11l7 5-4 5.500c-3 0-6-2-7-4.500Z") + l("M17 20h4M15 16.500h4", 1.700),
  cata: l("M4 21h16M7 21l9-13") + `<circle cx="17.500" cy="6" r="3.500" fill="currentColor"/>` + l("M4 12h6", 1.700),
  // Events
  meteor: `<circle cx="8" cy="16" r="5" fill="currentColor"/>` + l("M12 11l8-8M14 15l7-7M8.500 9.500L15 3", 1.800),
  tinies: f("M3 4h4v4H3ZM10 10h4v4h-4ZM17 5h4v4h-4ZM5 16h4v4H5ZM16 16h4v4h-4Z"),
  giant: f("M3 3h18v6h-6v12H9V9H3Z"),
  long: f("M9.500 1.500h5v21h-5Z"),
  dark: f("M20 14.500A8.500 8.500 0 1 1 9.500 4 7 7 0 0 0 20 14.500Z"),
  gold: `<circle cx="12" cy="12" r="9" fill="currentColor"/><path d="M12 7v10M9 9.500h4.500a2 2 0 0 1 0 5H9" fill="none" stroke="var(--hole, #1f242f)" stroke-width="1.800"/>`,
  bounty: l("M6 3h12v6a6 6 0 0 1-12 0ZM6 5H3v2a3 3 0 0 0 3 3M18 5h3v2a3 3 0 0 1-3 3M12 15v4M8 21h8"),
  clean: l("M4 20h16", 2.600) + f("M8 3h8v5l2 2v6H6v-6l2-2Z"),
  wind: l("M3 9h11a3 3 0 1 0-3-3M3 14h15a3 3 0 1 1-3 3M3 19h7"),
  flip: l("M8 20V5M4 9l4-4 4 4M16 4v15M12 15l4 4 4-4"),
  // Others
  stone: f("M4 8l6-4 8 2 3 7-5 7-9 0-4-5Z"),
};
MARKS.charge = MARKS.gold;
export const icon = (k) => `<svg viewBox="0 0 24 24" aria-hidden="true">${MARKS[k] ?? MARKS.stone}</svg>`;

// --- Pictures for the menus ---------------------------------------------------------------------------------------
// Monsters as SVG, so that they stay sharp at any size.
function svgMonster(kind, x, y, s, { r = 0, mood = "awake" } = {}) {
  const cells = cellsOf(kind, r), { body, shade, eyes } = SKIN[colourOf(kind)], has = new Set(cells.map(String)), at = (a, b) => has.has(`${a},${b}`);
  const parts = cells.flatMap(([a, b]) => [`<rect x="${x + a * s}" y="${y + b * s}" width="${s}" height="${s}" rx="${s * 0.3}"/>`, at(a + 1, b) && `<rect x="${x + (a + 0.5) * s}" y="${y + b * s}" width="${s}" height="${s}"/>`, at(a, b + 1) && `<rect x="${x + a * s}" y="${y + (b + 0.5) * s}" width="${s}" height="${s}"/>`]).filter(Boolean).join("");
  const [fa, fb] = middle(cells), X = x + fa * s, Y = y + (fb - 0.02) * s;
  const R = s * (eyes === 1 ? 0.22 : eyes === 2 ? 0.16 : 0.12), xs = eyes === 1 ? [0] : eyes === 2 ? [-0.21, 0.21] : [-0.27, 0, 0.27];
  const eye = xs.map((d) => (mood === "asleep" ? `<path d="M${X + d * s - R * 0.8} ${Y}q${R * 0.8} ${R} ${R * 1.6} 0" fill="none" stroke="#231a33" stroke-width="${s * 0.06}" stroke-linecap="round"/>` : `<circle cx="${X + d * s}" cy="${Y}" r="${R}" fill="#fff"/><circle cx="${X + d * s}" cy="${Y + R * (mood === "scared" ? 0 : 0.28)}" r="${R * (mood === "scared" ? 0.4 : 0.6)}" fill="#231a33"/>`)).join("");
  return `<g stroke="${shade}" stroke-width="${s * 0.1}">${parts}</g><g fill="${body}">${parts}</g>${eye}<path d="M${X - s * 0.1} ${Y + s * 0.27}q${s * 0.1} ${mood === "scared" ? -s * 0.1 : s * 0.1} ${s * 0.2} 0" fill="none" stroke="#231a33" stroke-width="${s * 0.05}" stroke-linecap="round"/>`;
}
const frame = (inside, sky = "#2a2047") => `<svg viewBox="0 0 90 90" aria-hidden="true"><rect width="90" height="90" fill="${sky}"/>${inside}</svg>`;
export const PICTURES = {
  rowdy: () => frame(svgMonster("T4", 22.500, 8, 15) + svgMonster("J4", 0, 60, 15, { mood: "asleep" }) + svgMonster("O4", 45, 60, 15, { mood: "asleep" }) + svgMonster("I3", 60, 45, 15, { r: 1, mood: "asleep" })),
  battle: () => frame(svgMonster("S4", 2, 12, 12) + svgMonster("O4", 4, 64, 12, { mood: "asleep" }) + svgMonster("Z4", 52, 12, 12, { mood: "scared" }) + svgMonster("T4", 52, 60, 12, { mood: "scared" }) + `<path d="M50 30L38 47h8l-6 16 16-20h-9l7-13Z" fill="#ffd84d" stroke="#7a5310" stroke-width="1.500"/>`, "#3a1f3f"),
  solo: () => frame(svgMonster("I4", 11, -2, 17, {}) + svgMonster("L4", 8, 55, 17, { mood: "asleep" }) + svgMonster("V3", 55, 55, 17, { mood: "asleep" }), "#1d3350"),
  ladder: () => frame(`<path d="M30 88V8M60 88V8M30 24h30M30 42h30M30 60h30M30 78h30" stroke="#a97b4a" stroke-width="5" stroke-linecap="round"/>` + svgMonster("D1", 33, 62, 15) + `<g transform="translate(25 2)"><path d="M6 12L4 2l8 5 8-7 8 7 8-5-2 10Z" fill="#ffd84d" stroke="#7a5310" stroke-width="1.200"/></g>` + svgMonster("P5", 15, 14, 16, {}), "#23402f"),
  same: () => frame(`<path d="M45 0v90" stroke="#f6efe2" stroke-width="2.500" stroke-dasharray="6 5" opacity=".7"/>` + svgMonster("T4", 4, 12, 12) + svgMonster("L4", 4, 62, 12, { mood: "asleep" }) + svgMonster("Z4", 51, 12, 12) + svgMonster("O4", 57, 62, 12, { mood: "asleep" }) + `<g fill="#f6efe2"><rect x="6" y="42" width="11" height="11" rx="2.500"/><rect x="19" y="42" width="11" height="11" rx="2.500"/><rect x="60" y="42" width="11" height="11" rx="2.500"/><rect x="73" y="42" width="11" height="11" rx="2.500"/></g><path d="M9 47.500l5-3v6ZM27 47.500l-5-3v6ZM63 47.500l5-3v6ZM81 47.500l-5-3v6Z" fill="#20304f"/>`, "#26304f"),
  daily: () => frame(`<rect x="14" y="16" width="62" height="60" rx="8" fill="#f6efe2"/><path d="M14 30V24a8 8 0 0 1 8-8h46a8 8 0 0 1 8 8v6Z" fill="#ff7593"/><path d="M30 10v12M60 10v12" stroke="#c9ccd6" stroke-width="5" stroke-linecap="round"/>` + svgMonster("T4", 24, 38, 14), "#20406b"),
};
// A boss's portrait. n: its place on the ladder.
const HEADS = ["O4", "D1", "S4", "T4", "V3", "I2", "P5", "X5"];
export function boss(n) {
  const kind = HEADS[n], cells = cellsOf(kind, 0), w = Math.max(...cells.map(([x]) => x)) + 1, low = Math.max(...cells.map(([, y]) => y)) + 1, top = Math.min(...cells.map(([, y]) => y)), s = Math.min(70 / w, 62 / (low - top));
  const crown = n === 7 ? `<path d="M30 20L27 4l9 7 9-9 9 9 9-7-3 16Z" fill="#ffd84d" stroke="#7a5310" stroke-width="1.500"/>` : "";
  return frame(svgMonster(kind, 45 - (w * s) / 2, 50 - ((low - top) * s) / 2 - top * s + (crown ? 6 : 0), s) + crown, ["#1d3350", "#3b3f4d", "#1f4a46", "#241a3d", "#4a1f3f", "#4a3a1c", "#1e2a5c", "#4a1717"][n]);
}
