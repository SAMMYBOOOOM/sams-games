// Plays Sit. Stay. Hide. in real browser pages, with real touches: the menus in every language and size, sliding and
// zooming (which must never cost a heart), a whole picture, the picture of the day, a race, hide and seek against
// the computer and with one phone, and all three ways online. It also checks that no page is sent where the others
// are still hiding theirs.
//   node tests/check-schnauzer.mjs [https://sams-games.duckdns.org] [--shots=FOLDER]
//   ONLY=menus, touch, mouse, behind, classic, race, seek, pass or online runs a part. They can run side by side.
//   ONLY=speed measures how smooth it is at a sixth of this PC's speed, like a slow phone. Run it alone.
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { SchnauzerRooms } from "../card-server/schnauzer.mjs";
import { attach } from "../card-server/server.mjs";
import { serve } from "../scripts/serve.mjs";
import { TEXT } from "../site/schnauzer/words.js";
import { giveUp, launch, sleep } from "./browser.mjs";

const args = process.argv.slice(2), shots = args.find((a) => a.startsWith("--shots="))?.slice(8), only = process.env.ONLY;
let base = args.find((a) => !a.startsWith("--")), rooms = null;
if (!base) { const local = await serve(join(import.meta.dirname, "../site"), 0); attach(local.server, { "/schnauzer/ws": (rooms = new SchnauzerRooms()) }); base = local.base; }
giveUp(only ? 100 : 400);
const browser = await launch(["--lang=en-US"]), problems = [];
const expect = (ok, what, more = "") => { console.log(`${ok ? "PASS" : "FAIL"}  ${what}${ok ? "" : ` ${more}`}`); if (!ok) problems.push(what); return ok; };
const START = (lang, theme, wish) => `window.confirm = () => true; if (!localStorage.getItem("lang")) localStorage.setItem("lang", "${lang}"); if (!localStorage.getItem("theme")) localStorage.setItem("theme", "${theme}"); ${wish ? `if (!localStorage.getItem("schnauzer.wish")) localStorage.setItem("schnauzer.wish", ${JSON.stringify(JSON.stringify(wish))});` : ""}
  window.heard = []; addEventListener("sound", (e) => heard.push(e.detail)); window.sent = [];
  { const on = Object.getOwnPropertyDescriptor(WebSocket.prototype, "onmessage"); Object.defineProperty(WebSocket.prototype, "onmessage", { set(f) { on.set.call(this, (e) => { const m = JSON.parse(e.data); if (m.t === "room") { window.room = m; const g = m.game; if (g?.mode === "seek" && ["hide", "cover"].includes(g.phase) && (g.dogs || g.all || g.own)) sent.push("dogs while hiding"); if (g?.mode === "seek" && g.phase === "seek" && g.dogs.some((d) => (d.own !== undefined && !d.got) || d.to || d.r)) sent.push("whose it is, or where it runs"); if (g?.mode === "race" && JSON.stringify(g).includes("spare")) sent.push("spare places"); } f(e); }); } }); }
  window.S = () => document.getElementById("stage")?.stage; window.G = () => document.getElementById("stage")?.game();
  window.where = (d) => { const s = S(), r = s.canvas.getBoundingClientRect(), x = (d.x - s.x) * s.s; return [r.left + (s.fx.mirror ? s.w - x : x), r.top + (d.y - s.y) * s.s]; };`;
async function person(name, { lang = "en", w = 393, h = 760, theme = "day", path = "/schnauzer/", wish = null } = {}) {
  const p = await browser.open((m) => { if (m.method === "Runtime.exceptionThrown") { problems.push(name); console.log(`FAIL  ${name}: ${m.params.exceptionDetails.exception?.description}`); } }, { separate: true }), phone = w < 900;
  await p.s("Runtime.enable"); await p.s("Page.enable");
  p.size = (a, b) => p.s("Emulation.setDeviceMetricsOverride", { width: a, height: b, deviceScaleFactor: phone ? 2.625 : 1, mobile: phone });
  await p.size(w, h);
  await p.s("Emulation.setTouchEmulationEnabled", { enabled: phone });
  await p.s("Emulation.setFocusEmulationEnabled", { enabled: true }); // or after 30 seconds the page behind counts as hidden, and a touch never arrives
  await p.s("Page.addScriptToEvaluateOnNewDocument", { source: START(lang, theme, wish) });
  p.load = async (to) => { await p.s("Page.navigate", { url: base + to }); if (!(await p.waitFor(`!!document.getElementById("begin") || !!document.getElementById("create") || !!document.getElementById("roomcode")`, 15000))) throw new Error(name + ": the page did not load"); };
  await p.load(path);
  p.click = (sel) => p.run(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e || e.disabled) return false; e.click(); return true; })()`);
  p.shot = async (file) => { if (shots) writeFileSync(join(shots, file + ".png"), Buffer.from((await p.s("Page.captureScreenshot", { format: "png" })).data, "base64")); };
  p.touch = (type, ...points) => p.s("Input.dispatchTouchEvent", { type, touchPoints: points.map(([x, y], id) => ({ x, y, id })) });
  p.tap = async (x, y) => { if (phone) { await p.touch("touchStart", [x, y]); await sleep(40); await p.touch("touchEnd"); } else for (const type of ["mousePressed", "mouseReleased"]) await p.s("Input.dispatchMouseEvent", { type, x, y, button: "left", clickCount: 1 }); };
  p.drag = async (from, to, { steps = 8, wait = 16, end = true } = {}) => { const at = (k) => from.map((v, i) => v + ((to[i] - v) * k) / steps); if (phone) await p.touch("touchStart", from); else await p.s("Input.dispatchMouseEvent", { type: "mousePressed", x: from[0], y: from[1], button: "left", clickCount: 1 }); for (let k = 1; k <= steps; k++) { phone ? await p.touch("touchMove", at(k)) : await p.s("Input.dispatchMouseEvent", { type: "mouseMoved", x: at(k)[0], y: at(k)[1], button: "left", buttons: 1 }); await sleep(wait); } if (end) phone ? await p.touch("touchEnd") : await p.s("Input.dispatchMouseEvent", { type: "mouseReleased", x: to[0], y: to[1], button: "left", clickCount: 1 }); };
  // Brings a spot of the picture onto the screen and says where it is there
  p.look = async (d) => { await p.run(`(() => { const s = S(); s.glide = s.going = null; s.x = ${d.x} - s.w / 2 / s.s; s.y = ${d.y} - s.h / 2 / s.s; s.settle(); })()`); return p.run(`where(${JSON.stringify(d)})`); };
  p.find = async (d) => p.tap(...(await p.look(d)));
  p.playing = async () => { if (!(await p.waitFor(`!!G() && !!S()?.base`, 15000))) throw new Error(name + ": no picture"); await sleep(420); };
  return p;
}
const FITS = `(() => { const out = []; if (document.documentElement.scrollWidth > innerWidth + 1) out.push("wider than the screen"); for (const e of document.querySelectorAll("#app button, #app h1, #app h2, #app strong, #app label, #play:not([hidden]) button, #play:not([hidden]) strong")) { const r = e.getBoundingClientRect(); if (r.width && !e.closest(".tools, .people") && (r.right > innerWidth + 1 || r.left < -1)) out.push("off the side: " + e.textContent.slice(0, 30)); if (e.matches("button") && e.scrollWidth > e.clientWidth + 2) out.push("too narrow: " + e.textContent.slice(0, 30)); } if (/undefined|NaN|\\[object/.test(document.querySelector("main").innerText)) out.push("odd text"); return out; })()`;
const part = (k) => !only || only === k, jobs = [];
const run = (k, f) => part(k) && jobs.push(async () => { try { await f(); } catch (e) { expect(false, k, e.stack); } });

run("menus", async () => {
  for (const [lang, w, h, theme] of [["en", 1366, 768, "night"], ["zh", 393, 760, "day"], ["ja", 360, 640, "night"], ["en", 800, 360, "day"]]) {
    const p = await person(`menu ${lang} ${w}`, { lang, w, h, theme }), bad = [];
    for (const tab of ["classic", "daily", "race", "seek", "together"]) { await p.click("#tab-" + tab); await sleep(tab === "classic" ? 900 : 150); bad.push(...(await p.run(FITS)).map((x) => `${tab}: ${x}`)); await p.shot(`menu-${lang}-${w}-${tab}`); }
    await p.click("#tab-classic");
    await p.run(`document.querySelectorAll("details").forEach((d) => { d.open = true; })`);
    bad.push(...(await p.run(FITS)));
    expect(!bad.length, `menu in ${lang} at ${w}x${h}`, bad.join("; "));
    if (w === 1366) expect(await p.waitFor(`document.querySelectorAll(".pictures canvas.drawn").length === document.querySelectorAll(".pictures canvas").length && document.querySelectorAll(".pictures canvas").length > 20`, 20000), "every small picture is painted");
    if (w === 1366) { await p.run(`document.getElementById("album").scrollIntoView()`); await p.shot("album"); }
    await p.close();
  }
  for (const lang of ["zh", "ja"]) { const walk = (a, b, at) => Object.entries(a).flatMap(([k, v]) => (typeof v === "object" ? walk(v, b?.[k] ?? {}, `${at}.${k}`) : typeof b?.[k] !== "string" ? [`${at}.${k}`] : [])); const missing = walk(TEXT.en, TEXT[lang], lang); expect(!missing.length, `nothing is missing in ${lang}`, missing.join()); }
});

run("touch", async () => {
  const p = await person("touch", { wish: { tab: "classic", hearts: true, style: "colour", level: "normal" } });
  await p.click("#begin"); await p.playing(); await p.shot("classic-393");
  const state = () => p.run(`(() => { const g = G(), s = S(); return { hearts: g.hearts, slips: g.slips, x: s.x, y: s.y, s: s.s, found: g.found.filter((f) => f !== null).length }; })()`), bare = await p.run(`(() => { const s = S(), g = G(), r = s.canvas.getBoundingClientRect(); for (let y = 200; y < 600; y += 20) for (let x = 60; x < 340; x += 20) { const w = s.world([x - r.left, y - r.top]); if (g.pic.dogs.every((d) => Math.hypot(d.x - w[0], d.y - w[1]) > 330)) return [x, y]; } return [200, 400]; })()`), [bx, by] = bare;
  const was = await state();
  for (let k = 0; k < 6; k++) await p.drag([300, 400], [300 - 30 * (k + 1), 380], { steps: 3 + k, wait: 8 + k * 4 });
  await sleep(700);
  const slid = await state();
  expect(slid.x > was.x + 60 && slid.slips === 0, "sliding moves the picture and costs nothing", JSON.stringify([was, slid]));
  await p.drag([330, 400], [60, 400], { steps: 4, wait: 8 }); await sleep(30); await p.tap(200, 400); await sleep(200);
  expect((await state()).slips === 0, "a tap that stops a gliding picture costs nothing", JSON.stringify(await state()));
  const pinch = async (a, b) => { await p.touch("touchStart", [200 - a, 380]); await p.touch("touchStart", [200 - a, 380], [200 + a, 380]); for (let k = 1; k <= 6; k++) { const d = a + ((b - a) * k) / 6; await p.touch("touchMove", [200 - d, 380], [200 + d, 380]); await sleep(16); } };
  await pinch(30, 150); await p.touch("touchEnd"); await sleep(100);
  const near = await state();
  expect(near.s > slid.s * 2 && near.slips === 0, "two fingers zoom in and cost nothing", JSON.stringify(near));
  await p.shot("classic-zoomed");
  await pinch(150, 25); await p.touch("touchMove", [180, 380]); await p.touch("touchEnd"); await sleep(50);
  for (let k = 0; k < 4; k++) { await p.touch("touchStart", [150, 300], [250, 420]); await sleep(40); await p.touch("touchEnd"); await sleep(60); } // tapping with two fingers at once
  await p.tap(bx, by); await sleep(100); // straight after a pinch
  expect((await state()).slips === 0, "zooming out, tapping with two fingers and a touch just after cost nothing", JSON.stringify(await state()));
  await p.touch("touchStart", [200, 400]); await sleep(900); await p.touch("touchEnd"); await p.touch("touchStart", [200, 400]); await p.touch("touchCancel"); await sleep(100);
  expect((await state()).slips === 0, "a long press or a touch the phone takes back costs nothing");
  await sleep(500);
  const spot = await p.run(`(() => { const g = G(); for (let x = 300; x < 2300; x += 50) for (let y = 300; y < 1300; y += 50) if (g.pic.dogs.every((d) => Math.hypot(d.x - x, d.y - y) > 200)) return { x, y }; })()`);
  await p.find(spot); await sleep(150);
  expect((await state()).hearts === 4 && (await state()).slips === 1, "a real wrong tap costs one heart", JSON.stringify(await state()));
  const dogs = await p.run(`G().pic.dogs`);
  await p.find(dogs[0]); await sleep(120); await p.shot("classic-found"); await sleep(100);
  expect((await state()).found === 1 && (await p.run(`heard.includes("bark")`)), "tapping one finds it, and it barks");
  await p.find(dogs[0]); await sleep(150);
  expect((await state()).hearts === 4, "tapping where it was costs nothing");
  await p.run(`history.back()`); await sleep(200);
  expect(await p.run(`!!document.getElementById("keep") && !document.getElementById("play").hidden`), "the phone's back button only pauses");
  await p.shot("paused"); await p.click("#keep");
  for (const [w, h] of [[800, 360], [360, 640]]) { await p.size(w, h); await sleep(300); const bad = await p.run(FITS); expect(!bad.length && (await p.run(`S().w > 150 && S().h > 250 && S().x >= -1`)), `turned to ${w}x${h}`, bad.join()); await p.shot(`classic-${w}`); }
  await p.close();
});

run("classic", async () => {
  const p = await person("classic", { wish: { tab: "classic", style: "colour", level: "easy" } });
  await p.click("#begin"); await p.playing();
  const dogs = await p.run(`G().pic.dogs`);
  await p.click("#hint"); await sleep(750);
  const ring = await p.run(`G().ring`), at = await p.run(`where(G().pic.dogs[G().ring])`);
  expect(ring !== null && at[0] > 0 && at[0] < 393 && at[1] > 40 && at[1] < 740 && (await p.run(`G().hints`)) === 2, "a hint slides to one and marks it", JSON.stringify([ring, at]));
  await p.shot("hint");
  for (const i of [ring, ...dogs.keys()].filter((v, i, l) => l.indexOf(v) === i).slice(0, 6)) { await p.find(dogs[i]); await sleep(110); }
  expect((await p.run(`G().found.filter((f) => f !== null).length`)) === 6 && (await p.run(`G().hints`)) === 3, "six found, and one more hint for five");
  await p.load("/schnauzer/"); await sleep(300);
  await p.click("#goon"); await p.playing();
  expect((await p.run(`G().found.filter((f) => f !== null).length`)) === 6, "after closing the page, the picture goes on where it was");
  for (const i of await p.run(`G().found.flatMap((f, i) => (f === null ? [i] : []))`)) { await p.find(dogs[i]); await sleep(110); }
  expect(await p.waitFor(`!!document.getElementById("next")`, 6000), "finding all of them ends the picture");
  await sleep(900); await p.shot("won");
  const kept = await p.run(`[localStorage.getItem("schnauzer.done"), localStorage.getItem("schnauzer.half"), localStorage.getItem("schnauzer.count"), Object.keys(JSON.parse(localStorage.getItem("schnauzer.album"))).length]`);
  expect(kept[0]?.includes("easy") && kept[1] === "null" && kept[2] === "10" && kept[3] > 3, "it is remembered, with the album", JSON.stringify(kept));
  await p.click("#admire"); await sleep(300); await p.shot("won-picture"); await p.click("#results"); await p.click("#next"); await p.playing();
  expect((await p.run(`G().found.every((f) => f === null)`)) && (await p.run(`G().phase`)) === "play", "the next picture starts");
  await p.click("#pause"); await p.click("#quit"); await sleep(300);
  expect(await p.run(`document.getElementById("play").hidden && document.querySelectorAll(".medal").length === 1`), "back in the menu, the finished one has its stars");
  // The colouring book, without hearts left
  await p.click(`[data-choice="style:book"]`); await p.click("#hearts"); await p.click("#begin"); await p.playing(); await p.shot("book-start");
  const inked = await p.run(`G().pic.dogs`);
  for (const d of inked.slice(0, 7)) { await p.find(d); await sleep(110); }
  await sleep(500);
  expect(await p.run(`S().dogs.filter((d) => d.colour).length`) === 7, "in the colouring book they are coloured in and stay"); await p.shot("book");
  const spots = await p.run(`(() => { const g = G(), out = []; for (let x = 200; x < 2400 && out.length < 5; x += 60) for (let y = 250; y < 1350 && out.length < 5; y += 60) if (g.pic.dogs.every((d) => Math.hypot(d.x - x, d.y - y) > 170)) { out.push({ x, y }); break; } return out; })()`);
  for (const s of spots) { await p.find(s); await sleep(200); for (let k = 0; k < 15 && (await p.run(`document.getElementById("stage").game().stop > Date.now()`)); k++) await sleep(150); }
  expect(await p.waitFor(`!!document.getElementById("keeplooking")`, 5000), "without hearts it ends", await p.run(`JSON.stringify([G().hearts, G().slips])`)); await p.shot("no-hearts");
  await p.click("#keeplooking"); await sleep(300); await p.find(inked[8]); await sleep(150);
  expect((await p.run(`G().found.filter((f) => f !== null).length`)) === 8, "and can go on without them");
  await p.click("#pause"); await p.click("#quit");
  await p.click("#tab-daily"); await sleep(200); await p.click("#begin"); await p.playing();
  for (const d of await p.run(`G().pic.dogs`)) { await p.find(d); await sleep(110); }
  await p.waitFor(`!!document.getElementById("shareresult")`, 6000);
  await p.run(`navigator.clipboard.writeText = async (t) => { window.clip = t; }`); await p.click("#shareresult"); await sleep(200);
  expect(/15\/15/.test(await p.run(`window.clip ?? ""`)) && /\?daily/.test(await p.run(`window.clip ?? ""`)), "the picture of the day, and a result to share", await p.run(`window.clip ?? ""`));
  await p.click("#quit"); await sleep(200); expect(await p.run(`!!document.getElementById("dailyresult")`), "the menu shows it"); await p.shot("daily-done");
  await p.close();
});

run("race", async () => {
  const p = await person("race", { w: 1366, h: 768, lang: "en", wish: { tab: "race", size: 3, level: "easy", skill: "easy", style: "colour", powers: true } });
  await p.click(`[data-choice="skill:me"]`); expect((await p.run(`document.querySelector('[data-choice="skill:me"]').getAttribute("aria-checked")`)) === "true" && (await p.run(`document.querySelectorAll('[data-choice^="skill:"]').length`)) === 5, "the computers can be as quick as the player");
  await p.click("#begin"); await p.playing(); await p.shot("race-count");
  expect(await p.waitFor(`G().phase === "play"`, 8000), "a race against two computers starts");
  const first = await p.run(`G().found.findIndex((f) => f === null)`);
  for (let k = 0; k < 5; k++) { const d = await p.run(`G().pic.dogs[G().found.findIndex((f) => f === null)]`); await p.find(d); await sleep(160); }
  expect((await p.run(`G().cards.length + G().charge`)) > 0 && (await p.run(`G().score[0]`)) >= 4, "finding some brings points and a card", await p.run(`JSON.stringify([G().cards, G().charge, G().score])`));
  await p.shot("race");
  await p.click("[data-card]"); await sleep(300); expect(await p.run(`G().log.some((e) => e.p === 0 && ["used", "blocked", "wait"].includes(e.k))`), "a card can be played");
  const miss = await p.run(`G().log.filter((e) => e.k === "miss").length`); await p.run(`S().trick("pack", Date.now() + 4000, 5)`); await sleep(1500); await p.shot("trick-pack");
  let shooed = false; for (let k = 0; k < 6 && !shooed; k++) { const q = await p.run(`(() => { const s = S(), r = s.canvas.getBoundingClientRect(), t = performance.now(); for (const o of s.pack) { const [x, y] = s.runs(o, t); if (x > 90 && x < s.w - 90 && y > 20 && y < s.h - 20) return { x: r.left + x, y: r.top + y, n: s.pack.length }; } return null; })()`); if (!q) { await sleep(120); continue; } await p.tap(q.x, q.y); await sleep(60); shooed = (await p.run(`S().pack.length`)) < q.n; }
  expect(shooed && (await p.run(`G().log.filter((e) => e.k === "miss").length`)) === miss, "a tap shoos one of the pack away, and isn't a wrong tap"); await sleep(2600);
  for (const c of ["dark", "mirror", "mud"]) { await p.run(`S().trick("${c}", Date.now() + 1500, 5)`); await sleep(400); await p.shot("trick-" + c); if (c === "mirror") { const open = await p.run(`G().found.findIndex((f) => f === null)`), d = await p.run(`G().pic.dogs[${open}]`); const n = await p.run(`G().many[0]`); await p.find(d); await sleep(200); expect((await p.run(`G().many[0]`)) === n + 1 || (await p.run(`G().found[${open}]`)) > 0, "taps land in the right place in the mirror"); } await sleep(1300); const late = await p.run(`new Promise((done) => { const t = performance.now(), real = () => G().fx.some((f) => f.to === 0 && f.k === "${c}" && Date.now() < f.until), look = () => { const ms = Math.round(performance.now() - t); if (!S().fx.${c} || real() || ms > 3000) return done({ ms, real: real(), there: !!S().fx.${c}, ahead: S().ahead, running: S().running, over: Date.now() - S().fx.${c} }); setTimeout(look, 15); }; look(); })`); if (late.ms > 30 || late.real) console.log(`note  ${c}:`, JSON.stringify(late)); expect(late.real || (!late.there && late.ms < 700), `${c} goes away`, JSON.stringify(late)); }
  for (let k = 0; k < 40 && (await p.run(`G()?.phase`)) === "play"; k++) { const d = await p.run(`G().pic.dogs[G().found.findIndex((f) => f === null)]`); if (d) await p.find(d); await sleep(140); }
  expect(await p.waitFor(`!!document.getElementById("again") && !!document.querySelector(".ranking .first")`, 9000), "the race ends with a ranking"); await sleep(900); await p.shot("race-end");
  const pace = await p.run(`JSON.parse(localStorage.getItem("schnauzer.pace"))`); expect(pace?.s > 0 && pace.n === 1, "how quick the player was is kept for the next race", JSON.stringify(pace));
  await p.click("#again"); await sleep(600); expect((await p.run(`G().phase`)) === "count", "and can be played again");
  await p.close();
});

// What is on the screen has to be the same as the same moment painted on a clean sheet. The share of it that differs
const CLEAN = `(() => { const s = S(), old = s.ctx, c = document.createElement("canvas"); c.width = s.canvas.width; c.height = s.canvas.height; const now = performance.now(); s.paint(now); const a = old.getImageData(0, 0, c.width, c.height).data; s.ctx = c.getContext("2d"); s.paint(now); const b = s.ctx.getImageData(0, 0, c.width, c.height).data; s.ctx = old; let n = 0, all = 0; for (let i = 0; i < a.length; i += 68) { all++; if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 24) n++; } return Math.round(n / all * 1000) / 10; })()`;
run("mouse", async () => {
  const p = await person("mouse", { w: 1920, h: 927, lang: "en", wish: { tab: "classic", style: "any", level: "normal" } }), wheel = async (x, y, by, n) => { for (let k = 0; k < n; k++) { await p.s("Input.dispatchMouseEvent", { type: "mouseWheel", x, y, deltaX: 0, deltaY: by }); await sleep(30); } };
  await p.click("#begin"); await p.playing();
  const was = await p.run("S().s"); await wheel(900, 400, -100, 4); const near = await p.run("S().s"); expect(near > was * 1.5, "the wheel zooms in", `${was} ${near}`);
  const worst = [];
  for (let k = 0; k < 4; k++) { const d = await p.run(`G().pic.dogs[${k}]`); await p.find(d); for (const [by, n] of [[-100, 3], [100, 5]]) { await wheel(700 + k * 90, 300 + k * 60, by, n); worst.push(await p.run(CLEAN)); } await p.drag([900, 400], [700, 480]); worst.push(await p.run(CLEAN)); if (k === 1) await p.shot("mouse-during"); await sleep(k % 2 ? 1100 : 150); worst.push(await p.run(CLEAN)); }
  const empty = await p.run(`(() => { const g = G(); for (let x = 500; x < 2100; x += 40) for (let y = 400; y < 1200; y += 40) if (g.pic.dogs.every((d) => Math.hypot(d.x - x, d.y - y) > 210)) return { x, y }; })()`);
  for (const far of [6, 8, 10, 14, 25, 60]) for (const [steps, wait] of [[1, 0], [3, 8], [8, 30]]) { const [x, y] = await p.look(empty); await p.drag([x, y], [x - far, y + far / 3], { steps, wait }); await sleep(60); }
  expect((await p.run(`G().slips`)) === 0, "short drags with the mouse, quick or slow, never count as a wrong click", await p.run(`String(G().slips)`));
  await wheel(900, 400, 100, 12); await sleep(300); worst.push(await p.run(CLEAN)); await p.shot("mouse-after");
  expect((await p.run(`G().found.filter((f) => f !== null).length`)) === 4 && (await p.run(`G().slips`)) === 0, "finding, zooming and dragging with the mouse cost nothing");
  expect(Math.max(...worst) < 0.5, "nothing old is left on the picture, and it isn't dimmed", `percent that differs: ${worst}`);
  await p.close();
});

const PLACE = async (p, n) => { for (let k = 0; k < n; k++) { await p.click(`[data-add="${["sit", "run", "face", "lie", "stand"][k]}"]`); await sleep(60); await p.click("#okay"); await sleep(40); await p.run(`(() => { const s = S(); s.x = ${(k + 1) * 380}; s.y = ${k % 2 ? 300 : 0}; s.settle(); })()`); } };
// What is in front of somebody has to stay exactly as it is without him.
run("behind", async () => {
  for (const [w, h, place, style] of [[393, 760, "bedroom", "colour"], [1366, 768, "laundry", "book"]]) {
    const p = await person("behind " + place, { w, h, wish: { tab: "classic", level: "hard" } });
    await p.run(`(async () => { const { picture } = await import("/schnauzer/hide.js"), { VERSION } = await import("/schnauzer/scenes.js"), { pic } = picture("${place}", 77, "hard", { style: "${style}" }); localStorage.setItem("schnauzer.half", JSON.stringify({ v: VERSION, pic, level: "hard", found: [], hints: 3, used: 0, slips: 0, hearts: 5, free: false, ms: 0 })); })()`);
    await p.load("/schnauzer/?again"); await p.click("#goon"); await p.playing();
    const r = await p.run(`(async () => { const { points } = await import("/schnauzer/dogs.js"), { map, MOST } = await import("/schnauzer/hide.js"), { paint } = await import("/schnauzer/scenes.js"), s = S(), scene = map(s.scene), all = s.dogs, some = all.filter((d) => d.u !== undefined), out = { some: some.length, spoilt: 0, shown: 0, most: 0 };
      for (const k of [1.3, 2.4]) for (const d of some) { s.s = s.least * k; s.x = d.x - s.w / 2 / s.s; s.y = d.y - s.h / 2 / s.s; s.sharp = null; s.settle();
        const look = (dogs) => { s.dogs = dogs; s.paint(performance.now()); return s.ctx.getImageData(0, 0, s.canvas.width, s.canvas.height).data; }, a = look([]), b = look([d]), q = s.s * s.dpr, W2 = s.canvas.width;
        for (let y = 2; y < s.canvas.height - 2; y += 2) for (let x = 2; x < W2 - 2; x += 2) { const i = (y * W2 + x) * 4; if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) < 12) continue; out.shown++; const at = (u, v) => scene.top(s.x + (x + u) / q, s.y + (y + v) / q) >= d.u; if (at(0, 0) && at(3, 0) && at(-3, 0) && at(0, 3) && at(0, -3)) out.spoilt++; }
        const area = points(d, "area"); out.most = Math.max(out.most, area.filter(([x, y]) => scene.top(x, y) >= d.u).length / area.length); }
      s.dogs = all; s.zoom(0.01); return out; })()`);
    expect(r.some >= 4 && r.shown > 2000 && r.spoilt === 0 && r.most <= 0.4, `${place}: ${r.some} are behind something, never more than 40%, and nothing in front of them is painted over`, JSON.stringify(r));
    await p.shot("behind-" + place);
    const d = await p.run(`G().pic.dogs.find((d) => d.u !== undefined)`); await p.find(d); await sleep(120); await p.shot("behind-found-" + place); await sleep(700);
    expect((await p.run(`G().found.filter((f) => f !== null).length`)) === 1 && (await p.run(`G().hearts`)) === 5, `${place}: a tap finds one of them`); await p.shot("behind-after-" + place);
    await p.close();
  }
});

only === "speed" && run("speed", async () => {
  const p = await person("speed", { wish: { tab: "classic", style: "colour", level: "hard" } }); await sleep(2500); await p.s("Emulation.setCPUThrottlingRate", { rate: 6 });
  await p.run(`window.long = []; new PerformanceObserver((l) => l.getEntries().forEach((e) => long.push(Math.round(e.duration)))).observe({ entryTypes: ["longtask"] });`);
  await p.click("#begin"); await p.playing();
  console.log(`opening: ${await p.run("long.reduce((a, b) => a + b, 0)")} ms of work, ${await p.run("S().dogs.filter((d) => d.u !== undefined).length")} half behind something`);
  await p.run(`window.times = []; { const s = S(), f = s.paint; s.paint = (n) => { const t = performance.now(); f.call(s, n); times.push(performance.now() - t); }; }`);
  const told = async (what) => { const [n, mid, worst] = await p.run(`(() => { const l = times.splice(0).sort((a, b) => a - b); return [l.length, l[l.length >> 1], l[Math.floor(l.length * 0.95)]]; })()`); expect(n > 10 && worst < 16, `${what}: a frame takes ${mid.toFixed(1)} ms, and 95% are under ${worst.toFixed(1)}`); };
  const slide = async () => { for (let k = 0; k < 3; k++) await p.drag([330, 400], [60, 380], { steps: 20, wait: 16 }); };
  await slide(); await told("sliding");
  for (const far of [6, 2]) { await p.touch("touchStart", [180, 400], [220, 400]); for (let i = 1; i <= 20; i++) { await p.touch("touchMove", [180 - i * far, 400], [220 + i * far, 400]); await sleep(16); } await p.touch("touchEnd"); await sleep(300); }
  await told("zooming"); await slide(); await told("sliding while zoomed in"); await p.close();
});

run("seek", async () => {
  const p = await person("seek", { lang: "zh", wish: { tab: "seek", size: 2, rounds: 1, level: "easy" } });
  await p.click("#begin"); await p.playing(); await p.shot("hide-empty");
  await p.click(`[data-add="sit"]`); await sleep(150);
  const d = await p.run(`S().dogs[0]`), [x, y] = await p.run(`where(${JSON.stringify(d)})`);
  await p.drag([x, y], [x + 60, y - 50], { wait: 10 }); await sleep(100);
  const moved = await p.run(`S().dogs[0]`), view = await p.run(`S().s`);
  expect(Math.abs(moved.x - d.x - 60 / view) < 25 / view && Math.abs(moved.y - d.y + 50 / view) < 25 / view, "one can be dragged to another place", JSON.stringify([d, moved]));
  await p.click("#size2"); await p.click("#turnr"); await p.click("#look"); await sleep(80); await p.shot("hide-one");
  expect((await p.run(`S().dogs[0].z`)) === 78 && (await p.run(`document.querySelector(".treats").textContent`)).includes("8"), "a small one costs two treats");
  // behind something: dragged to the edge of a thing, and then the button
  const to = await p.run(`(async () => { const { behind, check } = await import("/schnauzer/hide.js"), s = S(), o = s.dogs[0], at = s.world([s.w / 2, s.h / 2]); let best = null; for (let x = s.x + 60; x < s.x + s.w / s.s - 60; x += 14) for (let y = s.y + 70; y < s.y + s.h / s.s - 60; y += 14) { const d = { k: o.k, v: o.v, x: Math.round(x), y: Math.round(y), z: o.z, t: o.t, f: o.f }, c = behind(s.scene, d)[0]; if (c && c.covered > 0.2 && c.covered < 0.34 && check(s.scene, d, { deep: 1 }).dog && check(s.scene, d).dog && [-9, 9].every((e) => check(s.scene, { ...d, x: d.x + e }, { deep: 1 }).dog && check(s.scene, { ...d, y: d.y + e }, { deep: 1 }).dog)) { const far = Math.hypot(x - o.x, y - o.y); if (far > 30 && (!best || far < best.far)) best = { x: d.x, y: d.y, far }; } } return best; })()`);
  expect(!!to, "there is something to hide behind"); const o1 = await p.run(`S().dogs[0]`); await p.drag(await p.run(`where(${JSON.stringify(o1)})`), await p.run(`where(${JSON.stringify(to)})`), { steps: 12, wait: 10 }); await sleep(100);
  await p.click("#behind"); await sleep(100); const o2 = await p.run(`S().dogs[0]`); expect(o2.u > 0 && o2.mark === "#16d9f2" && (await p.run(`document.querySelector(".treats").textContent`)).includes("7"), "the button puts him behind it, for a treat", JSON.stringify([to, o2, await p.run(`document.getElementById("bottom").textContent`)])); await p.shot("hide-behind");
  await p.click("#okay"); await p.click(`[data-add="malou"]`); await p.click("#okay"); await sleep(50);
  await p.click("#ready"); expect(/五/.test(await p.run(`document.querySelector("#bottom .why")?.textContent ?? ""`)), "all five have to be hidden first");
  await p.click("#fill"); await sleep(200); await p.shot("hide-five"); const bad = await p.run(FITS); expect(!bad.length, "the buttons fit", bad.join());
  await p.click("#ready"); await sleep(200);
  expect(await p.waitFor(`G().phase === "seek"`, 40000), "once everyone is ready, the looking starts", await p.run(`document.getElementById("bottom").textContent`)); await sleep(500); await p.shot("seek");
  expect(await p.run(`G().dogs.length === 5 && G().own.length === 5`), "five of theirs and five of mine");
  for (let k = 0; k < 14; k++) { const o = await p.run(`G().dogs?.find((q) => !q.got) ?? null`); if (!o) break; await p.find(o); await sleep(450); }
  expect(await p.waitFor(`G().phase === "done"`, 70000) && (await p.waitFor(`!!document.querySelector(".ranking .first")`, 6000)), "it ends with a ranking"); await p.shot("seek-end"); await p.click("#admire"); await sleep(700); await p.shot("seek-reveal");
  await p.close();
});
run("pass", async () => {
  const p = await person("pass", { lang: "ja", w: 360, h: 640, wish: { tab: "seek", size: 2, rounds: 1, level: "normal" } });
  await p.click("#pass"); await p.playing(); await p.shot("cover");
  for (const q of [0, 1]) { expect((await p.run(`G().turn`)) === q && (await p.run(`S().dogs.length`)) === 0 && (await p.run(`document.getElementById("over").className`)) === "solid", `player ${q + 1} takes the phone, and sees nothing before that`); await p.click("#go"); await sleep(200); await p.click("#fill"); await sleep(150); await p.click("#ready"); await sleep(250); }
  for (const q of [0, 1]) { expect((await p.run(`G().then`)) === "seek" && (await p.run(`G().turn`)) === q, `player ${q + 1} looks`); await p.click("#go"); await sleep(200); for (const o of await p.run(`G().dogs`)) { await p.find(o); await sleep(120); } await sleep(200); }
  expect(await p.waitFor(`!!document.querySelector(".ranking .first")`, 6000), "one phone for two works to the end"); await p.shot("pass-end");
  await p.close();
});
run("online", async () => {
  const wish = { tab: "race", size: 3, level: "easy", style: "colour" }, a = await person("Ann", { w: 1366, h: 768, wish });
  const named = (p, n) => p.run(`document.getElementById("name").value = ${JSON.stringify(n)}`);
  await named(a, "Ann"); await a.click("#create"); await a.waitFor(`!!document.getElementById("roomcode")`);
  const code = await a.run(`document.getElementById("roomcode").textContent`), b = await person("Ben", { wish, path: "/schnauzer/#" + code });
  await a.shot("room"); await named(b, "Ben"); await b.run(`document.querySelector("#joinform button").click()`);
  expect(await a.waitFor(`document.querySelectorAll(".sitting li").length === 2`, 8000), "a friend joins with the link");
  await a.click("#start"); await a.playing(); await b.playing(); await a.waitFor(`G().phase === "play"`, 9000);
  for (let k = 0; k < 3; k++) { await b.find(await b.run(`G().pic.dogs[G().found.findIndex((f) => f === null)]`)); await sleep(rooms ? 200 : 600); }
  expect(await a.waitFor(`G().many[G().people ? 0 : 0] + G().many[1] + G().many[2] >= 3`, 4000), "what one finds, the other sees"); await b.shot("online-race");
  const mine = await b.run(`G().many[G().you]`); await b.load("/schnauzer/#" + code).catch(() => {}); await b.waitFor(`!!window.G?.()`, 9000);
  expect((await b.run(`G()?.many[G().you]`)) >= mine, "a page that is opened again is back in the race");
  for (let k = 0; k < 45 && (await a.run(`G()?.phase`)) === "play"; k++) { const d = await a.run(`G().pic.dogs[G().found.findIndex((f) => f === null)] ?? null`); if (d) await a.find(d); await sleep(rooms ? 120 : 300); }
  expect(await a.waitFor(`!!document.getElementById("tolobby")`, 12000), "the online race ends");
  for (const [mode, end] of [["seek", 1], ["together", 0]]) {
    await a.click("#tolobby"); await a.waitFor(`!!document.getElementById("start")`); await a.click(`[data-choice="mode:${mode}"]`); await sleep(400); if (mode === "seek") { await a.click(`[data-choice="rounds:1"]`); await a.click(`[data-choice="size:2"]`); await sleep(400); } await a.click("#start"); await a.playing(); await b.waitFor(`G()?.mode === "${mode}"`, 8000); await sleep(600);
    if (mode === "seek") { for (const p of [a, b]) { await p.click("#fill"); await sleep(300); await p.click("#ready"); await sleep(rooms ? 200 : 600); } expect(await a.waitFor(`G().phase === "seek"`, 9000) && (await b.waitFor(`G().phase === "seek"`, 5000)), "both have hidden theirs"); await sleep(400); for (const p of [a, b]) for (let k = 0; k < 12; k++) { const o = await p.run(`G().dogs?.find((q) => !q.got) ?? null`); if (!o) break; await p.find(o); await sleep(rooms ? 200 : 600); } }
    else for (let k = 0; k < 40 && (await a.run(`G()?.phase`)) === "play"; k++) { const p = k % 2 ? a : b, d = await p.run(`G().pic.dogs[G().found.findIndex((f) => f === null)] ?? null`); if (d) await p.find(d); await sleep(rooms ? 130 : 450); }
    expect(await a.waitFor(`G().phase === "done"`, 12000) && (await a.waitFor(`!!document.getElementById("tolobby")`, 8000)), `online: ${mode} to the end`); await b.shot("online-" + mode);
  }
  const told = [...(await a.run("sent")), ...(await b.run("sent"))]; expect(!told.length, "nobody is sent what they may not know", [...new Set(told)].join());
  await b.click("#quit"); expect(await b.waitFor(`!!document.getElementById("create")`, 5000), "leaving goes back to the menu");
  await a.close(); await b.close();
});

for (let k = 0; k < jobs.length; k += 2) await Promise.all(jobs.slice(k, k + 2).map((j) => j())); // two at a time
await browser.close();
console.log(problems.length ? `\n${problems.length} problem(s)` : "\nAll good");
process.exit(problems.length ? 1 : 0);
