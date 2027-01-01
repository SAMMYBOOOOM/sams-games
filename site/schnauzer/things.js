// Everything that can stand in a picture. Each one is drawn from the middle of its foot at 0, 0, upwards, with the
// shapes of pen.js. w and h are about how much room it takes. Colours come from the picture's own lists: wood,
// cloth, leaf, metal, paper, wall. Big flat areas are good: that is where Schnauzers hide.
export const THINGS = {};
const def = (name, w, h, draw) => { THINGS[name] = { w, h, draw }; };
const PAPER = "#fbf3df", CREAM = "#f4e6c6";

// --- Small helpers --------------------------------------------------------------------------------------------------
function books(p, x, base, w, h) { // a row of books standing on a shelf
  for (const end = x + w; x < end - 16; ) {
    if (p.chance(0.1)) { const gap = p.int(34, 60); if (x + gap < end && p.chance(0.5)) p.put(p.pick(["jar", "cup", "ball"]), x + gap / 2, base, Math.min(0.62, h / 150)); x += gap; continue; }
    const t = Math.min(p.int(17, 42), end - x), tall = h * p.num(0.66, 0.97), c = p.c("cloth");
    p.rect(x, base - tall, t, tall, c, 2, 2.6);
    if (t > 20) { if (p.chance(0.5)) p.line(`M${x + 4} ${base - tall + 12}H${x + t - 4}M${x + 4} ${base - tall + 18}H${x + t - 4}`, p.sh(c, -0.16), 2); else p.oval(x + t / 2, base - tall * 0.62, 4, 7, PAPER, 1.5); }
    x += t + 1;
  }
}
function planks(p, x, y, w, h, c, n, across = false) { for (let i = 1; i < n; i++) p.line(across ? `M${x} ${y + (h * i) / n}h${w}` : `M${x + (w * i) / n} ${y}v${h}`, p.sh(c, -0.11), 2.4); }
function grain(p, x, y, w, h, c, n = 3) { for (let i = 0; i < n; i++) { const a = x + p.num(0.1, 0.6) * w, b = y + p.num(0.15, 0.85) * h, l = w * p.num(0.15, 0.3); p.line(`M${a} ${b}q${l / 2} ${p.num(-7, 7)} ${l} 0`, p.sh(c, -0.1), 2); } }
function flower(p, x, y, r, c, heart = "#f6c84c") { for (let i = 0; i < 5; i++) { const [a, b] = [[0, -1], [0.95, -0.31], [0.59, 0.81], [-0.59, 0.81], [-0.95, -0.31]][i]; p.oval(x + a * r * 0.62, y + b * r * 0.62, r * 0.5, r * 0.5, c, 1.8); } p.oval(x, y, r * 0.36, r * 0.36, heart, 1.6); }
const blob = (r, n, rnd, wobble = 0.12) => { // a soft bush or cloud: bumps around a middle
  const pts = []; for (let i = 0; i < n; i++) { const a = (i / n) * 6.283185307, k = 1 + (rnd() - 0.5) * wobble; pts.push([Math.cos(a) * r[0] * k, Math.sin(a) * r[1] * k]); }
  return `M${pts[0].map((v) => v.toFixed(1)).join(" ")}` + pts.map((q, i) => { const t = pts[(i + 1) % n], mx = (q[0] + t[0]) / 2, my = (q[1] + t[1]) / 2, l = Math.hypot(mx / r[0], my / r[1]) || 1, k = 1.24 / l; return `Q${(mx * k).toFixed(1)} ${(my * k).toFixed(1)} ${t[0].toFixed(1)} ${t[1].toFixed(1)}`; }).join("") + "Z";
};
export { blob, flower, grain, planks };

// --- Indoors --------------------------------------------------------------------------------------------------------
def("bookshelf", 440, 560, (p) => {
  const c = p.c("wood"), d = p.sh(c, -0.17);
  p.poly([215, -540, 246, -566, 246, -26, 215, 0], p.sh(c, -0.1)); p.poly([-215, -540, -184, -566, 246, -566, 215, -540], p.sh(c, 0.05));
  p.rect(-215, -540, 430, 540, c);
  for (const y of [-522, -350, -178]) { p.rect(-196, y, 392, 152, d); books(p, -192, y + 152, 384, 138); }
});
def("armchair", 380, 510, (p) => {
  const c = p.c("cloth"), a = p.sh(c, -0.06), b = p.sh(c, 0.07);
  p.path("M-165 -260Q-178 -490 0 -500Q178 -490 165 -260L180 -20H-180Z", a); p.path("M-116 -270Q-122 -440 0 -446Q122 -440 116 -270V-160H-116Z", b);
  for (const [x, y] of [[-48, -370], [0, -396], [48, -370], [-24, -310], [24, -310]]) p.oval(x, y, 5, 5, p.sh(c, -0.16), 2);
  p.path("M-132 -184Q0 -214 132 -184L140 -96Q0 -62 -140 -96Z", p.sh(c, 0.11));
  p.path("M-186 -226Q-190 -276 -146 -274Q-104 -270 -108 -216L-104 6H-180Z", c); p.path("M186 -226Q190 -276 146 -274Q104 -270 108 -216L104 6H180Z", c);
  p.path("M-104 -98Q0 -64 104 -98V6Q0 32 -104 6Z", c);
  if (p.chance(0.75)) p.at(p.int(-40, 40), -160, 1, () => p.put("cushion", 0, 0, 0.85), { turn: p.int(-14, 14) });
});
def("sofa", 640, 330, (p) => {
  const c = p.c("cloth"), b = p.sh(c, 0.06);
  p.path("M-270 -130Q-286 -316 -240 -322H240Q286 -316 270 -130Z", p.sh(c, -0.05)); p.rect(-262, -306, 258, 190, b, 26); p.rect(4, -306, 258, 190, b, 26);
  p.rect(-262, -160, 262, 84, p.sh(c, 0.1), 18); p.rect(0, -160, 262, 84, p.sh(c, 0.1), 18);
  p.rect(-270, -84, 540, 72, c, 6); p.rect(-312, -218, 70, 214, c, 30); p.rect(242, -218, 70, 214, c, 30);
  for (const x of [-250, 250]) p.rect(x - 10, -6, 20, 16, p.c("wood"), 2);
  for (const x of [-170, 170]) if (p.chance(0.7)) p.at(x, -150, 1, () => p.put("cushion", 0, 0, 0.9), { turn: p.int(-16, 16) });
});
def("cushion", 130, 120, (p) => {
  const c = p.c("cloth"), k = p.int(0, 3);
  p.path("M-58 -112Q0 -122 58 -112Q70 -58 58 -2Q0 8 -58 -2Q-70 -58 -58 -112Z", c);
  if (k === 0) for (const x of [-34, 0, 34]) p.line(`M${x} -114V4`, p.sh(c, -0.1), 3);
  if (k === 1) p.path("M-42 -98Q0 -104 42 -98Q50 -58 42 -16Q0 -10 -42 -16Q-50 -58 -42 -98Z", p.sh(c, 0.06), 2.4, p.sh(c, -0.12));
  if (k === 2) for (const [x, y] of [[-36, -88], [0, -60], [36, -88], [-36, -30], [36, -30]]) p.oval(x, y, 7, 7, p.sh(c, 0.1), 1.6);
});
def("lamp", 130, 560, (p) => {
  const c = p.c("metal"), s = p.c("lamp");
  p.path("M-44 -2Q0 -26 44 -2Q44 14 0 14Q-44 14 -44 -2Z", c); p.rect(-5, -430, 10, 420, c, 0, 2.6);
  p.glow(() => { p.poly([-38, -550, 38, -550, 68, -424, -68, -424], s); p.line("M-18 -548L-30 -426M18 -548L30 -426", p.sh(s, -0.1)); });
});
def("plant", 250, 340, (p) => {
  const c = p.c("pot"), g = p.c("leaf"), k = p.int(0, 3);
  if (k === 0) for (const [a, l] of [[-64, 190], [64, 190], [-40, 230], [40, 226], [-16, 262], [14, 250]]) p.at(0, -118, 1, () => { const f = p.sh(g, a % 16 ? 0 : 0.05); p.path(`M0 0Q-36 ${-l * 0.5} 0 ${-l}Q36 ${-l * 0.5} 0 0Z`, f); p.line(`M0 0V${-l + 16}M0 ${-l * 0.35}l12 -12M0 ${-l * 0.55}l-12 -12`, p.sh(g, -0.13), 2); }, { turn: a });
  if (k === 1) for (const [x, y, s, t] of [[-80, -210, 1, -50], [78, -216, 1, 46], [-36, -286, 1.12, -18], [40, -300, 1.1, 20], [0, -210, 1, 2]]) { p.line(`M0 -110Q${x * 0.4} ${y * 0.7} ${x} ${y}`, p.sh(g, -0.12), 5); p.at(x, y, s, () => { const f = p.sh(g, p.num(-0.03, 0.06)); p.path("M0 40Q-62 14 -48 -38Q-24 -64 0 -44Q24 -64 48 -38Q62 14 0 40Z", f); p.line("M0 36V-36M0 10L-26 -14M0 10L26 -14", p.sh(g, -0.12), 2); }, { turn: t }); }
  if (k === 2) { p.at(0, -230, 1, () => p.path(blob([98, 112], 11, p.rnd), g)); for (let i = 0; i < 6; i++) flower(p, p.int(-66, 66), p.int(-310, -160), 17, p.c("bloom")); }
  if (k === 3) { p.path("M-52 -110V-240Q-52 -290 0 -290Q52 -290 52 -240V-110Z", g); p.path("M52 -180Q96 -176 94 -232Q94 -250 78 -250Q62 -250 62 -232Q64 -208 52 -208Z", g); p.path("M-52 -150Q-98 -146 -96 -200Q-96 -218 -80 -218Q-64 -218 -64 -200Q-66 -178 -52 -178Z", g); for (const x of [-26, 0, 26]) p.line(`M${x} -278V-116`, p.sh(g, -0.1), 2.4); flower(p, 4, -294, 22, p.c("bloom")); }
  p.poly([-62, -118, 62, -118, 48, 0, -48, 0], c); p.rect(-70, -138, 140, 28, p.sh(c, 0.06), 4);
  if (p.chance(0.5)) p.line("M-52 -64q17 12 34 0t34 0t34 0", p.sh(c, -0.13), 4);
});
def("box", 230, 190, (p) => {
  const c = "#d5a873", w = p.int(84, 104), h = p.int(110, 140);
  p.poly([-w, -h, w, -h, w, 0, -w, 0], c); p.poly([-w, -h, -w + 36, -h - 40, w + 36, -h - 40, w, -h], p.sh(c, 0.07)); p.poly([w, -h, w + 36, -h - 40, w + 36, -40, w, 0], p.sh(c, -0.08));
  p.poly([-14, -h, 22, -h - 40, 46, -h - 40, 10, -h], CREAM, 2); p.rect(-14, -h, 24, 34, CREAM, 0, 2); p.line(`M${w - 62} -28h44M${w - 62} -18h28`, p.sh(c, -0.25), 2.6);
});
def("case", 250, 190, (p) => {
  const c = p.c("wood"); p.path("M-34 -150V-172Q-34 -184 -22 -184H22Q34 -184 34 -172V-150", null, 9); p.line("M-34 -150V-172Q-34 -184 -22 -184H22Q34 -184 34 -172V-150", p.sh(c, 0.1), 4);
  p.rect(-116, -150, 232, 150, c, 14); p.line("M-116 -96H116", p.sh(c, -0.15), 3); for (const x of [-70, 54]) { p.rect(x, -112, 18, 34, p.c("metal"), 3, 2.4); } if (p.chance(0.7)) p.at(40, -40, 1, () => p.rect(-26, -18, 52, 36, p.c("cloth"), 3, 2), { turn: -12 });
});
def("yarn", 260, 210, (p) => {
  const c = "#cf9a5c";
  for (const [x, y, r] of [[-62, -128, 46], [8, -150, 54], [70, -124, 42]]) { const f = p.c("cloth"); p.oval(x, y, r, r, f); p.line(`M${x - r * 0.8} ${y - 8}q${r * 0.8} ${-r * 0.6} ${r * 1.6} 0M${x - r * 0.8} ${y + 10}q${r * 0.8} ${-r * 0.6} ${r * 1.6} 0M${x - 8} ${y - r * 0.85}q${r * 0.5} ${r * 0.8} 0 ${r * 1.6}`, p.sh(f, -0.18), 2); }
  p.path("M-112 -124Q0 -94 112 -124L92 0Q0 16 -92 0Z", c); for (let i = 0; i < 4; i++) p.line(`M${-106 + i * 5} ${-98 + i * 25}q${106 - i * 5} 30 ${212 - i * 10} 0`, p.sh(c, -0.12), 3);
});
def("table", 430, 250, (p) => {
  const c = p.c("wood"), cloth = p.chance(0.5) && p.c("cloth");
  if (!cloth) { for (const x of [-150, 130]) p.rect(x, -170, 22, 170, p.sh(c, -0.08)); p.rect(-180, -182, 360, 30, p.sh(c, -0.05), 3); }
  p.path("M-206 -196Q-200 -226 -170 -226H170Q200 -226 206 -196Q206 -180 190 -180H-190Q-206 -180 -206 -196Z", cloth || c);
  if (cloth) { p.path("M-204 -190H204L196 -44Q176 -22 156 -44Q136 -66 112 -44Q88 -22 62 -44Q34 -66 6 -44Q-22 -22 -50 -44Q-78 -66 -104 -44Q-130 -22 -152 -44Q-176 -66 -196 -44Z", cloth); p.line("M-110 -184L-104 -50M0 -184L6 -50M108 -184L112 -50", p.sh(cloth, -0.08), 2.4); }
  const on = ["teapot", "mug", "cake", "fruit", "stack", "vase", "melon", "bread", "jar", "globe"]; let x = -140;
  while (x < 150) { p.put(p.pick(on), x, -204, 0.68); x += p.int(82, 120); }
});
def("roundtable", 380, 190, (p) => {
  const c = p.c("wood"); p.rect(-16, -110, 32, 100, p.sh(c, -0.09)); p.oval(0, -6, 74, 17, p.sh(c, -0.06)); p.oval(0, -118, 182, 54, p.sh(c, -0.1)); p.oval(0, -132, 182, 54, c);
  p.line("M-130 -140q70 -26 140 -22M-80 -106q90 18 190 -14", p.sh(c, -0.1), 2.4); p.put(p.pick(["mug", "teapot", "vase", "fruit"]), -76, -128, 0.72); p.put(p.pick(["stack", "cake", "melon", "bread"]), 62, -116, 0.72);
});
def("cabinet", 380, 440, (p) => {
  const c = p.c("wood"), f = p.sh(c, 0.06), k = p.c("metal");
  p.poly([180, -420, 206, -442, 206, -24, 180, 0], p.sh(c, -0.1)); p.poly([-180, -420, -154, -442, 206, -442, 180, -420], p.sh(c, 0.08)); p.rect(-180, -420, 360, 420, c);
  for (const y of [-404, -318]) { p.rect(-164, y, 328, 74, f, 5); p.oval(0, y + 37, 20, 6, k, 2.4); }
  p.rect(-164, -230, 158, 214, f, 5); p.rect(6, -230, 158, 214, f, 5); p.oval(-22, -126, 6, 12, k, 2.4); p.oval(22, -126, 6, 12, k, 2.4);
  p.put(p.pick(["vase", "globe", "radio", "clock", "jar"]), p.int(-90, -40), -430, 0.85); p.put(p.pick(["stack", "vase", "teddy", "fruit"]), p.int(50, 110), -428, 0.62);
});
def("fireplace", 460, 470, (p) => {
  const c = p.c("stone"); p.rect(-200, -370, 400, 370, c);
  for (let y = -360, r = 0; y < -10; y += 46, r++) for (let x = -200 + (r % 2 ? 0 : 50); x < 200; x += 100) if (x > -198) p.line(`M${x} ${y}v46`, p.sh(c, -0.09), 2.4);
  for (let y = -360; y < -10; y += 46) p.line(`M-200 ${y}H200`, p.sh(c, -0.09), 2.4);
  p.path("M-124 0V-190Q-124 -258 0 -258Q124 -258 124 -190V0Z", "#3a2c2c");
  p.glow(() => { p.path("M-66 -26Q-92 -90 -44 -128Q-42 -98 -24 -94Q-30 -150 14 -186Q10 -140 42 -118Q50 -128 50 -142Q86 -90 62 -26Z", "#f0803c"); p.path("M-36 -24Q-48 -66 -14 -88Q-4 -66 10 -74Q16 -92 14 -106Q44 -70 34 -24Z", "#fbd25b", 2); });
  p.at(0, -20, 1, () => { p.rect(-88, -14, 176, 26, "#8a5a3a", 12); }, { turn: 4 }); p.rect(-232, -406, 464, 44, p.c("wood"), 6);
  p.put("clock", 0, -404, 0.7); p.put(p.pick(["vase", "jar", "teddy"]), -150, -404, 0.7); p.put(p.pick(["vase", "globe", "stack"]), 150, -404, 0.7);
});
def("piano", 420, 380, (p) => {
  const c = p.c("wood"); p.rect(-200, -350, 400, 350, c, 6); p.rect(-184, -330, 368, 120, p.sh(c, 0.05), 4); p.rect(-212, -182, 424, 34, p.sh(c, -0.05), 4); p.rect(-196, -206, 392, 28, PAPER, 0, 2.4);
  for (let x = -182; x < 190; x += 15) p.line(`M${x} -206v28`, "#b9a98c", 1.6); for (let x = -188, i = 0; x < 180; x += 15, i++) if (![2, 6].includes(i % 7)) p.rect(x + 2, -206, 8, 17, "#3c3034", 0, 0);
  p.rect(-176, -140, 352, 128, p.sh(c, 0.03), 4); p.rect(-52, -326, 104, 78, PAPER, 3, 2.4); p.line("M-40 -306h34M-40 -294h34M-40 -282h34M8 -306h34M8 -294h34M8 -282h34", "#a08f78", 2); p.put(p.pick(["vase", "jar", "teddy"]), 130, -350, 0.7); p.put("radio", -120, -350, 0.62);
});
def("grandclock", 190, 560, (p) => {
  const c = p.c("wood"); p.path("M-74 -470Q-74 -548 0 -552Q74 -548 74 -470V-370H-74Z", c); p.oval(0, -452, 52, 52, PAPER); p.line("M0 -452V-486M0 -452L24 -440M0 -496V-490M0 -414V-408M-44 -452H-38M38 -452H44"); p.rect(-58, -370, 116, 270, p.sh(c, 0.04)); p.rect(-38, -348, 76, 226, p.sh(c, -0.16), 4);
  p.line("M0 -344V-190", p.c("metal"), 4); p.oval(0, -178, 24, 24, "#eabf52"); p.rect(-82, -100, 164, 100, c, 5);
});
def("tv", 300, 300, (p) => {
  const c = p.c("wood"), s = p.pick(["#8fb6b0", "#a8c3d6", "#3f4b58"]); p.line("M-10 -236L-56 -296M10 -236L60 -290", undefined, 4); p.rect(-136, -240, 272, 190, c, 20); p.rect(-116, -222, 176, 152, s, 30); p.line("M-96 -190Q-90 -206 -72 -208", "#ffffff", 5);
  p.oval(96, -192, 16, 16, CREAM); p.oval(96, -148, 16, 16, CREAM); p.line("M80 -112h32M80 -100h32M80 -88h32", p.sh(c, -0.18), 3); p.poly([-104, -50, -84, -50, -96, 0, -112, 0], p.sh(c, -0.1)); p.poly([104, -50, 84, -50, 96, 0, 112, 0], p.sh(c, -0.1));
});
def("stove", 320, 420, (p) => {
  const c = p.c("metal"); p.rect(-146, -280, 292, 280, c, 8); p.rect(-122, -192, 244, 140, "#3f4450", 8); p.glow(() => p.rect(-106, -176, 212, 108, "#e99a4d", 6, 2)); p.line("M-106 -122H106", "#8a5a3a", 3); p.rect(-112, -212, 224, 12, PAPER, 6, 2.4);
  for (const x of [-100, -50, 50, 100]) p.oval(x, -246, 13, 13, p.sh(c, -0.14), 2.4); p.rect(-122, -38, 244, 24, p.sh(c, -0.07), 4); p.rect(-158, -292, 316, 18, "#4a4e5a", 4); p.put("pot", -76, -290, 0.9); p.put(p.pick(["pan", "kettle"]), 74, -290, 0.9);
});
def("pot", 130, 110, (p) => { const c = p.c("metal2"); p.rect(-50, -70, 100, 70, c, 12); p.line("M-50 -50h-14M50 -50h14", undefined, 9); p.rect(-56, -82, 112, 14, p.sh(c, 0.07), 7); p.oval(0, -90, 9, 7, "#3c3034", 2); });
def("pan", 150, 50, (p) => { p.line("M50 -24L112 -34", undefined, 12); p.path("M-58 -34H58Q54 -2 30 0H-30Q-54 -2 -58 -34Z", "#565b68"); p.oval(0, -34, 58, 10, "#7b818f"); p.oval(-6, -35, 26, 7, PAPER, 1.8); p.oval(-4, -37, 9, 4, "#f6b93c", 1.4); });
def("kettle", 130, 130, (p) => { const c = p.c("metal2"); p.line("M-34 -84Q-30 -124 0 -124Q30 -124 34 -84", undefined, 10); p.path("M-50 0Q-62 -82 0 -86Q62 -82 50 0Z", c); p.path("M46 -52Q72 -56 78 -82L88 -76Q84 -36 50 -28Z", c); p.oval(0, -88, 20, 6, p.sh(c, 0.08), 2.4); });
def("fridge", 260, 520, (p) => {
  const c = p.c("fridge"); p.rect(-118, -500, 236, 494, c, 26); p.line("M-118 -330H118"); p.rect(84, -440, 12, 72, PAPER, 6, 2.4); p.rect(84, -290, 12, 100, PAPER, 6, 2.4); for (const x of [-88, 68]) p.rect(x, -8, 22, 14, "#4a4e5a", 2);
  for (let i = 0; i < 4; i++) p.at(p.int(-72, 40), p.int(-460, -130), 1, () => p.rect(-18, -22, 36, 44, p.pick([PAPER, "#f2c661", "#e58f7c", "#9ec5b4"]), 2, 2), { turn: p.int(-12, 12) });
});
def("counter", 420, 330, (p) => {
  const c = p.c("cloth"), t = p.c("wood"); p.rect(-200, -214, 400, 214, c, 4); for (const x of [-186, -56, 74]) { p.rect(x, -196, 112, 168, p.sh(c, 0.06), 6); p.oval(x + 92, -112, 6, 6, p.c("metal"), 2); } p.rect(-212, -236, 424, 26, t, 5); p.rect(-200, -16, 400, 16, p.sh(c, -0.15));
  let x = -160; while (x < 170) { p.put(p.pick(["jar", "bread", "cake", "kettle", "fruit", "mug", "flour", "pot"]), x, -236, 0.78); x += p.int(90, 130); }
});
def("flour", 110, 140, (p) => { const c = CREAM; p.path("M-46 0Q-56 -60 -42 -104Q-54 -122 -38 -132Q0 -120 38 -132Q54 -122 42 -104Q56 -60 46 0Z", c); p.line("M-42 -104Q0 -94 42 -104", "#b99a62", 3); p.line("M0 -74V-30M0 -60l-14 -10M0 -60l14 -10M0 -44l-14 -10M0 -44l14 -10", "#c9a050", 3); });
def("jar", 80, 110, (p) => { const c = p.c("cloth"); p.rect(-32, -84, 64, 84, c, 12); p.rect(-28, -100, 56, 18, p.c("wood"), 4, 2.6); p.rect(-22, -56, 44, 28, PAPER, 3, 2); });
def("mug", 90, 70, (p) => { const c = p.pick([PAPER, p.c("cloth")]); p.line("M26 -48Q52 -50 48 -28Q42 -12 24 -16", undefined, 12); p.line("M26 -48Q52 -50 48 -28Q42 -12 24 -16", c, 6); p.path("M-34 -62H34L28 -4Q0 6 -28 -4Z", c); p.oval(0, -62, 34, 9, "#8a5233", 2.6); });
def("cup", 60, 70, (p) => { p.path("M-24 -60H24L18 0H-18Z", p.c("cloth")); });
def("teapot", 150, 110, (p) => { const c = p.c("cloth"); p.line("M-44 -74Q-84 -80 -78 -44Q-70 -18 -44 -24", undefined, 12); p.line("M-44 -74Q-84 -80 -78 -44Q-70 -18 -44 -24", c, 6); p.path("M42 -38Q66 -44 72 -78L86 -72Q82 -18 44 -14Z", c); p.path("M-50 -50Q-48 -88 0 -88Q48 -88 50 -50Q52 0 24 0H-24Q-52 0 -50 -50Z", c); p.path("M-28 -86Q0 -104 28 -86Z", p.sh(c, 0.07)); p.oval(0, -100, 7, 7, p.sh(c, 0.07), 2.4); });
def("cake", 150, 130, (p) => { const c = p.pick(["#f3b9bd", "#fbe7c0", "#b98560", "#cfe3c0"]); p.oval(0, -4, 78, 14, PAPER); p.rect(-60, -78, 120, 74, "#e8c487", 6); p.line("M-60 -40H60", p.sh("#e8c487", -0.16), 4); p.path("M-62 -74Q-62 -92 0 -92Q62 -92 62 -74V-54Q50 -40 40 -56Q28 -72 16 -54Q4 -38 -10 -56Q-22 -70 -34 -54Q-48 -40 -62 -56Z", c); for (const x of [-34, 0, 34]) p.oval(x, -94, 10, 10, "#d8433f", 2.4); });
def("fruit", 160, 120, (p) => { for (const [x, y] of [[-34, -62], [34, -62], [0, -70], [-16, -88], [20, -90]]) { const c = p.pick(["#d8433f", "#f2a03c", "#a9c653", "#f4cf4e", "#8a5a9c"]); p.oval(x, y, 23, 22, c, 2.6); p.line(`M${x} ${y - 20}q2 -9 8 -10`, "#5b4a30", 2.4); } p.path("M-72 -52H72Q64 0 0 0Q-64 0 -72 -52Z", p.c("cloth")); });
def("vase", 110, 190, (p) => { const g = p.c("leaf"); for (const [x, y] of [[-34, -138], [4, -166], [38, -136]]) { p.line(`M0 -70Q${x * 0.3} ${y * 0.7} ${x} ${y}`, p.sh(g, -0.05), 4); flower(p, x, y, 22, p.c("bloom")); } const c = p.c("cloth"); p.path("M-18 -82H18Q14 -66 30 -46Q42 -20 22 0H-22Q-42 -20 -30 -46Q-14 -66 -18 -82Z", c); });
def("globe", 120, 150, (p) => { p.path("M-34 0Q0 -18 34 0Z", p.c("wood")); p.line("M0 -12V-28", undefined, 8); p.oval(0, -82, 52, 52, "#8cbcd0"); p.path("M-36 -104Q-14 -128 6 -112Q0 -92 -16 -86Q-22 -66 -38 -74Q-46 -90 -36 -104Z", "#a3bf78", 2); p.path("M12 -74Q34 -92 44 -74Q40 -50 18 -48Q8 -60 12 -74Z", "#a3bf78", 2); p.line("M-40 -128Q-68 -84 -36 -38", p.c("metal"), 5); });
def("radio", 180, 120, (p) => { const c = p.c("wood"); p.rect(-80, -100, 160, 100, c, 16); p.oval(-38, -50, 30, 30, CREAM); p.line("M-58 -60h40M-62 -50h48M-58 -40h40", "#a08f78", 2); p.rect(8, -84, 56, 26, "#f7dc8a", 4, 2.4); p.oval(22, -30, 11, 11, p.c("metal"), 2.4); p.oval(52, -30, 11, 11, p.c("metal"), 2.4); });
def("clock", 120, 130, (p) => { const c = p.c("cloth"); p.oval(-32, -112, 16, 13, c); p.oval(32, -112, 16, 13, c); p.line("M-34 -12l-12 14M34 -12l12 14", undefined, 7); p.oval(0, -58, 52, 52, c); p.oval(0, -58, 38, 38, PAPER, 2.4); p.line("M0 -58V-84M0 -58L16 -50", undefined, 3.4); });
def("stack", 160, 90, (p) => { let y = 0; for (let i = p.int(2, 4); i > 0; i--) { const w = p.int(56, 74), c = p.c("cloth"), x = p.int(-8, 8); p.rect(x - w, y - 24, w * 2, 24, c, 3); p.path(`M${x + w} ${y - 20}H${x - w + 12}V${y - 4}H${x + w}`, PAPER, 2); y -= 24; } if (p.chance(0.4)) p.put("mug", 0, y, 0.7); });
def("bread", 170, 90, (p) => { p.path("M-78 -42H78L64 0H-64Z", "#c98f52"); p.line("M-72 -22H72", p.sh("#c98f52", -0.13), 3); for (const [x, t] of [[-40, -16], [6, 4], [44, 18]]) p.at(x, -44, 1, () => { p.rect(-18, -44, 36, 62, "#e0a65c", 18, 2.6); p.line("M-8 -32l16 7M-8 -18l16 7M-8 -4l16 7", "#b57a38", 2.4); }, { turn: t }); p.path("M-82 -46H82V-34H-82Z", "#d9a262"); });
def("melon", 150, 90, (p) => { p.oval(0, -5, 76, 13, PAPER); for (const [x, s] of [[-36, 0.9], [30, 1], [-2, 0.82]]) p.at(x, -8, s, () => { p.path("M-36 0Q0 14 36 0L4 -74Q0 -78 -4 -74Z", "#5d9a4c"); p.path("M-31 -7Q0 5 31 -7L3 -70Q0 -73 -3 -70Z", "#e8594f", 2); for (const [a, b] of [[-10, -22], [8, -20], [-2, -40]]) p.oval(a, b, 2.4, 4, "#3a2528", 0); }); });
def("teddy", 200, 240, (p) => {
  const c = p.pick(["#b98a55", "#8a6246", "#d9b98a", "#c8c2bb"]), l = p.sh(c, 0.13);
  for (const x of [-1, 1]) { p.oval(x * 48, -192, 24, 24, c); p.oval(x * 48, -192, 12, 12, "#e7a3a0", 1.6); } p.oval(0, -74, 70, 74, c); p.oval(0, -64, 42, 46, l, 2); p.oval(0, -156, 62, 54, c); p.oval(0, -140, 26, 19, l, 2);
  p.dot(-24, -162, 5); p.dot(24, -162, 5); p.oval(0, -148, 8, 6, "#3c2a28", 1); p.line("M0 -142V-134Q-8 -128 -13 -133M0 -134Q8 -128 13 -133"); for (const x of [-1, 1]) { p.oval(x * 62, -92, 20, 32, c); p.oval(x * 46, -20, 32, 26, c); p.oval(x * 48, -18, 16, 13, l, 1.8); } const b = p.c("cloth"); p.path("M0 -106L-28 -120V-92Z", b); p.path("M0 -106L28 -120V-92Z", b); p.oval(0, -106, 7, 7, b, 2);
});
def("rabbit", 150, 220, (p) => { const c = p.pick(["#f3d9d6", "#efe6da", "#d8cfe0"]), b = p.c("cloth"); for (const x of [-1, 1]) p.at(x * 22, -138, 1, () => { p.path("M-16 0Q-26 -72 0 -82Q26 -72 16 0Z", c); p.path("M-7 -10Q-12 -56 0 -64Q12 -56 7 -10Z", "#eeb0ae", 1.6); }, { turn: x * 12 }); p.path("M-42 0Q-50 -70 0 -74Q50 -70 42 0Z", b); p.oval(0, -106, 48, 42, c); p.dot(-18, -108, 4.6); p.dot(18, -108, 4.6); p.oval(-28, -94, 8, 5, "#f0a9a4", 0); p.oval(28, -94, 8, 5, "#f0a9a4", 0); p.line("M-6 -98L0 -93L6 -98M0 -93V-88"); p.oval(-26, -6, 20, 13, c); p.oval(26, -6, 20, 13, c); });
def("blocks", 190, 150, (p) => { const at = [[-52, 0], [12, 0], [-22, -62]]; for (const [x, y] of at) { const c = p.c("cloth"); p.rect(x - 30, y - 60, 60, 60, c, 6); p.rect(x - 20, y - 50, 40, 40, p.sh(c, 0.09), 4, 2); p.pick([() => p.oval(x, y - 30, 10, 10, p.sh(c, -0.1), 2), () => p.poly([x, y - 42, x + 12, y - 20, x - 12, y - 20], p.sh(c, -0.1), 2), () => p.rect(x - 9, y - 39, 18, 18, p.sh(c, -0.1), 2, 2)])(); } p.put("ball", 72, 0, 0.7); });
def("ball", 90, 80, (p) => { const c = p.c("cloth"); p.oval(0, -38, 38, 38, c); p.path("M-36 -46Q0 -26 36 -46Q38 -38 36 -30Q0 -10 -36 -30Q-38 -38 -36 -46Z", PAPER, 2.4); });
def("toytrain", 300, 130, (p) => { let x = -96; for (const k of [0, 1, 2]) { const c = p.c("cloth"); if (k) p.line(`M${x - 46} -28h-16`, undefined, 6); if (!k) { p.rect(x - 44, -66, 88, 48, c, 8); p.rect(x - 46, -104, 42, 50, p.sh(c, 0.07), 4); p.rect(x + 14, -96, 18, 32, "#4c4a55", 3); } else { p.rect(x - 42, -62, 84, 44, c, 5); p.put(p.pick(["ball", "cup", "jar"]), x, -58, 0.6); } for (const a of [-24, 24]) { p.oval(x + a, -15, 16, 16, "#f0cf6a"); p.dot(x + a, -15, 4); } x += 100; } });
def("rocking", 260, 260, (p) => { const c = p.pick(["#c98b5b", "#e7dccb", "#a9a4b4"]); p.line("M-106 -22Q0 30 106 -22", undefined, 17); p.line("M-106 -22Q0 30 106 -22", p.c("wood"), 10); p.path("M-62 -6L-52 -104H-34L-40 -2Z", c); p.path("M52 -4L36 -104H56L70 -8Z", c); p.path("M-74 -140Q-80 -96 -40 -92H46Q76 -96 72 -140L94 -210L118 -184Q132 -190 130 -204Q108 -240 78 -232Q48 -226 40 -160Q-20 -140 -74 -140Z", c); p.path("M78 -232Q44 -226 38 -158L52 -156Q58 -200 88 -214Z", p.c("cloth")); p.path("M-74 -140Q-104 -130 -100 -84Q-84 -92 -72 -112Z", p.c("cloth")); p.dot(98, -210, 4.6); p.path("M-34 -144Q0 -130 30 -152L34 -108Q0 -94 -34 -108Z", p.c("cloth")); });
def("dollhouse", 340, 420, (p) => { const c = p.c("cloth"), r = p.c("roof"); p.rect(-140, -270, 280, 270, c, 3); p.poly([-164, -262, 0, -410, 164, -262], r); p.oval(0, -312, 24, 24, "#bfe0e6"); for (const [x, y] of [[-118, -248], [8, -248], [-118, -124], [8, -124]]) { p.rect(x, y, 110, 110, p.pick([CREAM, "#f4cfc4", "#cfe3da", "#dcd3ea"]), 2); p.put(p.pick(["lamp", "vase", "cabinet", "teddy", "plant"]), x + 36, y + 108, 0.2); p.put(p.pick(["armchair", "table", "piano", "rabbit"]), x + 76, y + 108, 0.17); } });
def("drum", 150, 140, (p) => { const c = p.c("cloth"); p.path("M-62 -100V-16Q0 14 62 -16V-100Z", c); p.line("M-62 -92L-38 -6L-10 -84L16 2L42 -88L62 -18", PAPER, 4); p.oval(0, -100, 62, 20, PAPER); p.line("M-40 -124L10 -104M54 -130L14 -104", undefined, 7); });
def("dogbed", 280, 130, (p) => { const c = p.c("cloth"); p.path("M-126 -42Q-130 -104 0 -106Q130 -104 126 -42Q126 0 0 2Q-126 0 -126 -42Z", c); p.path("M-92 -50Q-88 -80 0 -82Q88 -80 92 -50Q88 -24 0 -22Q-88 -24 -92 -50Z", p.sh(c, 0.12)); p.at(0, -34, 0.9, () => p.put("bone", 0, 0), { turn: -10 }); });
def("bone", 120, 50, (p) => p.path("M-36 -14H36Q42 -2 54 -8Q64 -16 56 -25Q64 -34 54 -42Q42 -48 36 -36H-36Q-42 -48 -54 -42Q-64 -34 -56 -25Q-64 -16 -54 -8Q-42 -2 -36 -14Z", PAPER));
def("stool", 130, 170, (p) => { const c = p.c("wood"); p.line("M-34 -128L-50 -2M34 -128L50 -2M-44 -52H44", undefined, 15); p.line("M-34 -128L-50 -2M34 -128L50 -2M-44 -52H44", c, 9); p.oval(0, -134, 60, 17, p.sh(c, 0.06)); if (p.chance(0.5)) p.put(p.pick(["stack", "mug", "plant"]), 0, -134, 0.55); });
def("umbrellas", 130, 260, (p) => { for (const [x, t] of [[-18, -9], [16, 7]]) p.at(x, -60, 1, () => { const c = p.c("cloth"); p.line("M0 -126V-170Q0 -190 16 -188Q26 -184 22 -172", undefined, 8); p.path("M-20 0L-4 -130H4L20 0Z", c); p.line("M0 -126V0", p.sh(c, -0.13), 2.4); }, { turn: t }); const c = p.c("pot"); p.rect(-46, -116, 92, 116, c, 10); p.line("M-46 -84H46M-46 -72H46", p.sh(c, -0.13), 3); });
def("guitar", 130, 330, (p) => { const c = p.c("wood"); p.at(0, 0, 1, () => { p.rect(-9, -300, 18, 170, "#6b4632", 2); p.rect(-15, -326, 30, 34, "#4f3327", 5); p.path("M0 -168Q44 -168 40 -124Q34 -102 50 -84Q66 -4 0 -2Q-66 -4 -50 -84Q-34 -102 -40 -124Q-44 -168 0 -168Z", c); p.oval(0, -100, 18, 18, "#4a3029"); p.line("M-4 -290V-46M4 -290V-46", PAPER, 1.6); p.rect(-20, -50, 40, 9, "#4f3327", 2, 2); }, { turn: 7 }); });
def("fishtank", 320, 330, (p) => { const c = p.c("wood"); p.rect(-130, -110, 260, 110, c, 4); p.rect(-108, -94, 100, 78, p.sh(c, 0.06), 4); p.rect(8, -94, 100, 78, p.sh(c, 0.06), 4); p.rect(-138, -310, 276, 200, "#a9d8e2", 8); p.rect(-138, -140, 276, 30, "#ecd59c", 6); for (const x of [-96, 84]) p.line(`M${x} -138q-16 -30 0 -56t0 -56`, "#5d9a58", 9); for (let i = 0; i < 4; i++) p.put("fish", p.int(-86, 86), p.int(-276, -180), 0.42, { flip: p.chance(0.5) }); p.rect(-144, -322, 288, 18, p.sh(c, -0.1), 4); });
def("door", 260, 540, (p) => { const c = p.c("door"); p.rect(-122, -520, 244, 520, PAPER, 4); p.rect(-100, -498, 200, 498, c); p.rect(-76, -470, 152, 190, p.sh(c, 0.06), 4); p.rect(-76, -246, 152, 210, p.sh(c, 0.06), 4); p.oval(74, -260, 11, 11, "#eabf52"); if (p.chance(0.5)) { p.oval(0, -400, 46, 46, p.c("leaf"), 3); p.oval(0, -400, 23, 23, p.sh(c, 0.06), 2.4); p.oval(0, -356, 10, 10, "#d8433f", 2); } });
def("sewing", 300, 260, (p) => { const c = p.c("wood"); p.line("M-110 -128L-84 0M110 -128L84 0M-96 -60H96", undefined, 13); p.line("M-110 -128L-84 0M110 -128L84 0M-96 -60H96", "#6a6f7c", 7); p.rect(-144, -146, 288, 22, c, 4); p.path("M-70 -146V-166H70V-146Z", "#4c5d6c"); p.path("M34 -166V-212H-66V-170H-44V-190Q-44 -236 -20 -240H52Q66 -236 66 -222V-166Z", p.c("cloth")); p.oval(74, -214, 13, 20, p.c("metal")); p.path("M-130 -146Q-110 -176 -62 -160Q-30 -150 20 -160V-120Q-20 -96 -60 -110Q-100 -96 -130 -116Z", p.c("cloth")); });

// --- On the wall. These hang: 0, 0 is the middle of their top edge ----------------------------------------------------
const hills = (p, x, y, w, h) => { // a little view, for windows and pictures
  const sky = p.pick(["#a9d3e2", "#f6d3a8", "#c9dcee", "#f3c3b8"]), g = p.pick(["#8db573", "#6f9f83", "#b7a86a", "#9a8fb8"]), k = p.int(0, 2); p.rect(x, y, w, h, sky, 0, 2.4);
  if (k < 2) { p.oval(x + w * 0.72, y + h * 0.28, h * 0.11, h * 0.11, p.pick(["#fbe28a", "#fff6df"]), 2); p.path(`M${x} ${y + h * 0.62}Q${x + w * 0.28} ${y + h * 0.36} ${x + w * 0.55} ${y + h * 0.6}Q${x + w * 0.8} ${y + h * 0.42} ${x + w} ${y + h * 0.58}V${y + h}H${x}Z`, p.sh(g, 0.07), 2.4); p.path(`M${x} ${y + h * 0.78}Q${x + w * 0.5} ${y + h * 0.6} ${x + w} ${y + h * 0.8}V${y + h}H${x}Z`, g, 2.4); }
  else { const n = 5; for (let i = 0; i < n; i++) { const b = w / n, t = h * p.num(0.3, 0.7), c = p.c("wall"); p.rect(x + i * b, y + h - t, b, t, c, 0, 2); for (let q = y + h - t + 12; q < y + h - 14; q += 24) p.rect(x + i * b + b / 2 - 6, q, 12, 13, "#fbe9a8", 0, 1.6); } }
};
def("window", 300, 340, (p) => { p.glow(() => hills(p, -116, 16, 232, 280)); p.line("M0 16V296M-116 150H116", undefined, 15); p.line("M0 16V296M-116 150H116", PAPER, 10); p.line("M-122 10H122V302H-122Z", undefined, 17); p.line("M-122 10H122V302H-122Z", PAPER, 11); p.rect(-146, 300, 292, 20, PAPER, 3); if (p.chance(0.7)) { const c = p.c("cloth"); p.path("M-150 -12Q-84 160 -142 316H-90Q-52 150 -66 -12Z", c); p.path("M150 -12Q84 160 142 316H90Q52 150 66 -12Z", c); p.line("M-122 -8Q-78 150 -118 312M122 -8Q78 150 118 312", p.sh(c, -0.1)); p.rect(-166, -26, 332, 18, p.c("wood"), 9); } else p.put(p.pick(["vase", "plant", "jar"]), p.int(-70, 70), 300, 0.5); });
def("roundwindow", 240, 240, (p) => { p.oval(0, 110, 112, 112, p.c("wood")); p.glow(() => p.oval(0, 110, 90, 90, p.c("window"))); p.line("M0 20V200M-90 110H90", undefined, 12); p.line("M0 20V200M-90 110H90", p.c("wood"), 7); });
def("frame", 220, 200, (p) => { const w = p.int(74, 104), h = p.int(120, 170); p.rect(-w, 0, w * 2, h, p.c("wood"), 3); p.rect(-w + 13, 13, w * 2 - 26, h - 26, PAPER, 0, 2.2); p.pick([() => hills(p, -w + 24, 24, w * 2 - 48, h - 48), () => { p.rect(-w + 24, 24, w * 2 - 48, h - 48, p.c("cloth"), 0, 2); p.at(0, h - 26, (h - 50) / 200, () => p.put(p.pick(["vase", "teddy", "duck", "bunny", "fish"]), 0, 0)); }])(); });
def("shelf", 330, 190, (p) => { const c = p.c("wood"); for (const x of [-110, 110]) p.poly([x - 8, 160, x + 8, 160, x + 8, 190, x - 8, 200], p.sh(c, -0.1)); let x = -124; while (x < 130) { p.put(p.pick(["jar", "stack", "vase", "clock", "teapot", "globe", "mug", "radio", "fruit"]), x, 150, 0.68); x += p.int(70, 100); } p.rect(-160, 148, 320, 18, c, 3); });
def("pans", 300, 200, (p) => { const c = p.c("metal"); p.rect(-144, 0, 288, 10, c, 5); for (const x of [-96, 0, 96]) { p.line(`M${x} 8v26`, undefined, 4); p.rect(x - 6, 30, 12, 62, "#4c4a55", 4); p.oval(x, 128, p.int(34, 44), p.int(34, 44), p.pick(["#565b68", "#c98352", "#8fb0bf"])); } });
def("garland", 520, 100, (p) => { p.line("M-250 0Q0 130 250 0"); for (let i = 0; i < 9; i++) { const t = (i + 0.5) / 9, x = -250 + 500 * t, y = 260 * t * (1 - t); p.poly([x - 21, y - 3, x + 21, y - 3, x, y + 42], p.c("cloth"), 2.6); } });
def("lights", 560, 110, (p) => { p.line("M-270 0Q0 130 270 0"); p.glow(() => { for (let i = 0; i < 8; i++) { const t = (i + 0.5) / 8, x = -270 + 540 * t, y = 260 * t * (1 - t), c = p.pick(["#f0705a", "#f6c64c", "#f39a4a", "#7fc0a0"]); p.line(`M${x} ${y}v8`); p.oval(x, y + 30, 19, 23, c, 2.6); p.rect(x - 9, y + 4, 18, 7, "#5a4038", 2, 1.6); } }); });
def("poster", 190, 240, (p) => { const c = p.c("cloth"); p.rect(-82, 0, 164, 222, c, 2); p.oval(0, 92, 48, 48, p.sh(c, 0.14), 2.4); const n = p.pick(["rocket", "balloon", "mushroom", "duck", "boat", "cactus"]); p.put(n, 0, 142, 104 / THINGS[n].h); p.line("M-52 176H52M-34 194H34", p.sh(c, -0.16), 6); });
def("wallclock", 140, 140, (p) => { p.oval(0, 62, 62, 62, p.c("cloth")); p.oval(0, 62, 47, 47, PAPER, 2.4); p.line("M0 62V30M0 62L22 74M0 22V26M0 98V102M-40 62H-36M36 62H40", undefined, 3.4); });
def("mirror", 180, 260, (p) => { p.oval(0, 124, 84, 122, p.c("metal")); p.oval(0, 124, 66, 103, "#cfe3e8"); p.line("M-34 90Q-26 52 4 44", "#ffffff", 6); });
