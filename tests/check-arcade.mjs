// Plays Rowdy Blocks in real browser pages: with the keyboard, with the keys on a phone's screen, two on one
// keyboard, and online with one person on a PC and one on a phone. It also looks at every menu.
//   node tests/check-arcade.mjs [https://sams-games.duckdns.org] [--shots=FOLDER]
// ONLY=menus, keys, phone, modes or online runs one part. The parts don't need each other.
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { ArcadeRooms } from "../card-server/arcade.mjs";
import { attach } from "../card-server/server.mjs";
import { serve } from "../scripts/serve.mjs";
import { giveUp, launch, sleep } from "./browser.mjs";

const args = process.argv.slice(2), shots = args.find((a) => a.startsWith("--shots="))?.slice(8), only = process.env.ONLY;
let base = args.find((a) => !a.startsWith("--"));
if (!base) {
  const local = await serve(join(import.meta.dirname, "../site"), 0);
  attach(local.server, { "/arcade/ws": new ArcadeRooms() });
  base = local.base;
}
giveUp(110);
const browser = await launch(["--lang=en-US", "--disable-gpu"]), problems = [];
const expect = (ok, what) => { console.log(`${ok ? "PASS" : "FAIL"}  ${what}`); if (!ok) problems.push(what); };
const CODES = { ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40, Space: 32, KeyC: 67, KeyZ: 90, KeyP: 80, Enter: 13, KeyA: 65, KeyD: 68, KeyW: 87, KeyX: 88, Digit1: 49, Digit2: 50, Digit3: 51 };
async function person(name, path, { phone = false, size = phone ? [393, 760] : [1366, 768], lang = "en" } = {}) {
  const p = await browser.open((m) => { if (m.method === "Runtime.exceptionThrown") problems.push(`${name}: ${m.params.exceptionDetails.exception?.description}`); }, { separate: true });
  await p.s("Runtime.enable"); await p.s("Page.enable");
  await p.s("Emulation.setDeviceMetricsOverride", { width: size[0], height: size[1], deviceScaleFactor: phone ? 2.625 : 1, mobile: phone });
  if (phone) await p.s("Emulation.setTouchEmulationEnabled", { enabled: true });
  await p.s("Emulation.setFocusEmulationEnabled", { enabled: true });
  await p.s("Page.addScriptToEvaluateOnNewDocument", { source: `window.confirm = () => true; if (!localStorage.getItem("lang")) localStorage.setItem("lang", "${lang}"); window.heard = []; addEventListener("sound", (e) => heard.push(e.detail));` });
  await p.s("Page.navigate", { url: base + path });
  if (!(await p.waitFor(`!!window.Rowdy && !!document.querySelector("#app .panel")`, 15000))) throw new Error(name + ": the page did not load");
  p.key = async (code, ms = 20) => { const k = { code, key: code, windowsVirtualKeyCode: CODES[code] }; await p.s("Input.dispatchKeyEvent", { type: "rawKeyDown", ...k }); await sleep(ms); await p.s("Input.dispatchKeyEvent", { type: "keyUp", ...k }); };
  p.spot = (sel) => p.run(`(() => { const b = document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; })()`);
  p.touch = async (sel, ms = 30) => { const at = await p.spot(sel); await p.s("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [at] }); await sleep(ms); await p.s("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }); };
  p.click = (sel) => p.run(`document.querySelector(${JSON.stringify(sel)}).click()`);
  p.hand = () => p.run("(({ kind, x, y, r }) => ({ kind, x, y, r }))(Rowdy.game.sides[0].hand.state)");
  p.me = (what) => p.run(`(() => { const g = Rowdy.game, P = g.M.players[g.you]; return ${what}; })()`);
  // No countdown, in games on this device. A browser takes up to two seconds to get its graphics going, which
  // the countdown would hide, so this waits until the frames come regularly.
  p.soon = async () => {
    await p.run(`new Promise((done) => { let last = performance.now(), good = 0; const end = last + 5000; (function f() { const now = performance.now(); good = now - last < 50 ? good + 1 : 0; last = now; good > 8 || now > end ? done(0) : requestAnimationFrame(f); })(); })`);
    await p.run("{ const g = Rowdy.game; if (g.M.phase === 'count') g.M.starts = performance.now() - g.shift; } 0");
    if (!(await p.waitFor("Rowdy.game.M.phase === 'play' && !!Rowdy.game.sides[0].hand.state.kind", 3000))) throw new Error(name + ": the game did not start");
  };
  p.fits = () => p.run(`(() => { const wrong = []; const all = [...document.querySelectorAll(".pit, .power, .pad, .keep, .rival, .top > *:not([hidden])")].filter((e) => e.offsetParent); const box = (e) => e.getBoundingClientRect(); for (const e of all) { const b = box(e); if (b.left < -1 || b.top < -1 || b.right > innerWidth + 1 || b.bottom > innerHeight + 1) wrong.push((e.id || e.className) + " is off the screen"); } for (const a of all) for (const b of all) { if (a === b || a.contains(b) || b.contains(a)) continue; const p = box(a), q = box(b); if (p.left < q.right - 1 && q.left < p.right - 1 && p.top < q.bottom - 1 && q.top < p.bottom - 1) wrong.push((a.id || a.className) + " covers " + (b.id || b.className)); } return [...new Set(wrong)].join("; "); })()`);
  p.shoot = async (n) => { if (shots) writeFileSync(join(shots, `arcade-${n}.png`), Buffer.from((await p.s("Page.captureScreenshot", { format: "png" })).data, "base64")); };
  return p;
}
const parts = {
  async menus() {
    const p = await person("menus", "/arcade/rowdy/");
    for (const tab of ["computer", "online", "ladder", "daily", "solo", "same"]) { await p.click(`[data-tab=${tab}]`); expect(await p.run(`document.querySelector("[data-tab=${tab}]").getAttribute("aria-selected") === "true" && document.querySelectorAll(".panel").length >= ${["daily", "solo"].includes(tab) ? 1 : 2} && document.documentElement.scrollWidth <= innerWidth`), `menu: ${tab}`); await p.shoot("menu-" + tab); }
    await p.click("[data-tab=computer]");
    await p.click(".changekit");
    expect(await p.run(`document.querySelectorAll(".kit button.card").length`) === 26, "26 powers to choose from");
    await p.run(`document.querySelectorAll(".kit button.card[aria-pressed=true]").forEach((b) => document.querySelector('[data-card="' + b.dataset.card + '"]').click())`);
    expect(await p.run(`document.getElementById("kitdone").disabled`), "at least two powers are needed");
    for (const k of ["swap", "bugs"]) await p.click(`[data-card=${k}]`);
    expect(await p.run(`[...document.querySelectorAll(".kit button.card[aria-pressed=false]")].every((b) => b.disabled)`), "and no more than six points can be spent");
    await p.click("#kitdone");
    await p.run("location.reload()");
    await sleep(800);
    await p.waitFor(`!!document.querySelector(".cards.few")`);
    expect(await p.run(`[...document.querySelectorAll(".cards.few [data-card]")].map((e) => e.dataset.card).join()`) === "swap,bugs", "the choice is remembered");
    await p.click("#controls summary");
    await p.click('[data-key="one:drop"]');
    await p.key("KeyX");
    expect(await p.run(`document.querySelector('[data-key="one:drop"] kbd').textContent`) === "X", "a key can be changed");
    await p.click("#start");
    await p.soon();
    await sleep(200);
    await p.key("KeyX");
    expect(await p.me("P.pieces") === 2, "and the new key works");
    const phone = await person("phone menus", "/arcade/rowdy/", { phone: true });
    for (const tab of ["computer", "online", "ladder", "daily", "solo", "same"]) { await phone.click(`[data-tab=${tab}]`); expect(await phone.run(`document.documentElement.scrollWidth <= innerWidth`), `menu on a phone: ${tab}`); }
  },
  async keys() {
    const p = await person("keys", "/arcade/rowdy/?play=computer");
    await p.click("[data-choice='level:easy']");
    await p.click("#start");
    expect(await p.waitFor(`/^[123]$/.test(document.querySelector(".big").textContent)`, 4000), "a countdown");
    await p.soon();
    await sleep(150);
    expect(await p.run("getComputedStyle(document.querySelector('.bar')).display") === "none", "the game has the whole page");
    expect(await p.fits() === "", `nothing is off the screen or covered ${await p.fits()}`);
    let a = await p.hand();
    await p.key("ArrowLeft");
    let b = await p.hand();
    expect(b.x === a.x - 1, "left");
    await p.key("ArrowRight", 420);
    b = await p.hand();
    expect(b.x >= a.x + 1, "holding right goes on moving");
    await p.run("Rowdy.game.M.players[0].cur = 'T4'");
    await sleep(60);
    await p.key("ArrowUp");
    expect((await p.hand()).r === 1, "turn");
    await p.key("KeyZ"); await p.key("KeyZ");
    expect((await p.hand()).r === 3, "turn back");
    a = await p.hand();
    await p.key("ArrowDown", 250);
    expect((await p.hand()).y > a.y + 2, "down is quick");
    await p.key("KeyC");
    expect(await p.me("P.pocket") === "T4", "pocket");
    await p.key("Space");
    expect(await p.me("P.pieces") === 2 && await p.me("P.g.flat().filter(Boolean).length") >= 2, "drop");
    await p.run("{ const P = Rowdy.game.M.players[0]; P.pow.forEach((s) => { s.ready = 0; }); P.q[0] = 'O4'; }");
    await p.key("Digit3");
    expect(await p.me("P.q[0]") === "I4", "a power by its key: Wish");
    await p.key("Digit1");
    expect(await p.waitFor("heard.includes('zap') && Rowdy.game.M.players[1].wait.some((op) => op.k === 'quake')", 1500), "an attack goes to the other player");
    await p.key("KeyP");
    const t = await p.run("document.querySelector('.clock').textContent");
    await sleep(1200);
    expect(await p.run("!document.querySelector('.veil').hidden && document.querySelector('.clock').textContent") === t, "pause stops the clock");
    await p.key("KeyP");
    await p.key("Space");
    expect(await p.me("P.pieces") === 3, "and play goes on");
    // Four rows at once
    await p.run("{ const P = Rowdy.game.M.players[0]; P.g = P.g.map((row, y) => row.map((_, x) => (y > 15 && x < 8 ? 8 : 0))); P.cur = 'I4'; P.swapped = false; }");
    await sleep(60);
    await p.key("ArrowUp");
    await p.key("ArrowRight", 600);
    await p.key("Space");
    await p.shoot("four");
    expect(await p.me("P.rows") === 4 && await p.run("heard.includes('rows4')"), "four rows at once");
    expect(await p.run("Rowdy.rules.stonesWaiting(Rowdy.game.M.players[1]) + Rowdy.game.M.players[1].g.flat().filter((v) => v >> 3 === 11).length") > 0, "stones go to the other player");
    await p.run("{ const P = Rowdy.game.M.players[1]; P.alive = false; P.outAt = performance.now(); }");
    expect(await p.waitFor("document.querySelector('.veil h2')?.textContent === 'You win the round!'", 2000), "the round is won");
    await p.click("#next");
    expect(await p.waitFor("Rowdy.game.M.round === 2 && document.querySelector('.veil').hidden", 2000), "and another begins");
    await p.key("Escape");
    await p.click("#menu");
    expect(await p.run("!Rowdy.game && !!document.querySelector('.plays')"), "back to the menu");
  },
  async phone() {
    for (const [size, rivals] of [[[393, 760], 1], [[360, 640], 2], [[412, 780], 5], [[360, 640], 5], [[915, 412], 1], [[800, 360], 1]]) {
      const p = await person("phone", "/arcade/rowdy/?play=computer", { phone: true, size });
      await p.click(`[data-choice='rivals:${rivals}']`);
      await p.click("#start");
      await p.soon();
      await p.run("Rowdy.game.M.event = { k: 'tinies', at: performance.now() + 60000, to: performance.now() + 66000, on: false }"); // with its words showing
      await sleep(500);
      const wrong = await p.fits();
      expect(wrong === "", `${size.join(" by ")}, ${rivals} others: everything fits ${wrong}`);
      await p.shoot(`phone-${size[0]}-${rivals}`);
      if (size[0] !== 393) { await p.close(); continue; }
      const a = await p.hand();
      await p.touch(".pad.left");
      expect((await p.hand()).x === a.x - 1, "the left key");
      await p.touch(".pad.right", 450);
      expect((await p.hand()).x > a.x, "holding the right key");
      await p.touch(".pad.drop");
      expect(await p.me("P.pieces") === 2, "the drop key");
      await p.run("Rowdy.game.M.players[0].cur = 'T4'");
      await sleep(60);
      await p.touch(".pad.turn");
      expect((await p.hand()).r === 1, "the turn key");
      await p.touch(".pad.pocket");
      expect(await p.me("P.pocket") === "T4", "the pocket key");
      await p.run("Rowdy.game.M.players[0].cur = 'T4'");
      await sleep(60);
      await p.touch(".pit");
      expect((await p.hand()).r === 1, "a tap on the board turns");
      const at = await p.spot(".pit"), from = (await p.hand()).x;
      const go = (type, x, y) => p.s("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y }] });
      await go("touchStart", at.x, at.y);
      for (let i = 1; i <= 8; i++) await go("touchMove", at.x - i * 9, at.y);
      await go("touchEnd");
      expect((await p.hand()).x < from, "sliding moves");
      const n = await p.me("P.pieces");
      await go("touchStart", at.x, at.y - 60);
      for (let i = 1; i <= 4; i++) await go("touchMove", at.x, at.y - 60 + i * 30);
      await go("touchEnd");
      expect(await p.me("P.pieces") === n + 1, "a flick down drops");
      await p.run("Rowdy.game.M.players[0].pow.forEach((s) => { s.ready = 0; })");
      await p.touch("[data-power=shield]");
      expect(await p.me("P.guard > 0"), "a power by touch");
      await p.close();
    }
  },
  async modes() {
    const p = await person("modes", "/arcade/rowdy/?play=daily", { lang: "zh" });
    await p.click("#daily");
    await p.soon();
    const first = await p.me("P.q.join()");
    expect(await p.run("Rowdy.game.M.players.length === 1 && Rowdy.game.M.options.goal === 'timed'"), "the daily challenge");
    await p.run("Rowdy.game.M.players[0].points = 777; Rowdy.game.M.ends = 1");
    expect(await p.waitFor("!!document.querySelector('.veil .great')", 2000), "its result is a record");
    await p.shoot("daily");
    await p.click("#again");
    expect(await p.me("P.q.join()") === first, "the same pieces each time");
    await p.key("Escape"); await p.click("#menu");
    expect(await p.run("document.getElementById('dailybest').textContent.includes('777')"), "the best result is kept");
    await p.click("[data-tab=solo]"); await p.click("#race"); await p.soon(); await sleep(100);
    await p.run("Rowdy.game.M.players[0].rows = 40");
    expect(await p.waitFor("/40/.test(document.querySelector('.veil h2')?.textContent)", 2000), "the race ends at 40 rows");
    await p.click("#menu");
    await p.click("[data-tab=ladder]");
    expect(await p.run("document.querySelectorAll('.ladder .shut').length") === 7, "seven bosses are still shut");
    await p.click("#boss-puddle"); await p.soon(); await sleep(100);
    await p.run("Rowdy.game.M.wins[0] = 1; { const P = Rowdy.game.M.players[1]; P.alive = false; P.outAt = 1; }");
    await p.waitFor("!!document.getElementById('nextboss')", 2000);
    await p.click("#nextboss");
    expect(await p.run("Rowdy.game.boss === 1 && Rowdy.game.M.twist === 'stones'"), "beating one opens the next");
    await p.key("Escape"); await p.click("#menu");
    await p.run("localStorage.setItem('rowdy.ladder', '7')");
    await p.click("[data-tab=ladder]");
    for (const b of ["gale", "moth", "mimi", "twins", "gulp", "king"]) { await p.click("#boss-" + b); await p.soon(); await sleep(250); const wrong = await p.fits(); expect(await p.me("P.alive") && wrong === "", `boss: ${b} ${wrong}`); if (b === "twins") await p.shoot("twins"); await p.key("Escape"); await p.click("#menu"); }
    await p.click("[data-tab=same]"); await p.click("#start"); await p.soon(); await sleep(150);
    const where = () => p.run("Rowdy.game.sides.map((s) => s.hand.state.x).join()"), [a, b] = (await where()).split(",").map(Number);
    await p.key("KeyA"); await p.key("ArrowRight");
    expect(await where() === `${a - 1},${b + 1}`, "two on one keyboard, each with their own keys");
    await p.key("Space"); await p.key("Enter");
    expect(await p.run("Rowdy.game.M.players.map((P) => P.pieces).join()") === "2,2", "and their own drop");
    expect(await p.fits() === "", "both boards fit");
    await p.key("Escape"); await p.click("#menu");
    for (const style of ["casual", "pro", "rope"]) { await p.click("[data-tab=computer]"); await p.click(`[data-style=${style}]`); await p.click("#start"); await p.soon(); await sleep(250); const wrong = await p.fits(); expect(await p.me("P.alive") && wrong === "", `style: ${style} ${wrong}`); await p.shoot(style); await p.key("Escape"); await p.click("#menu"); }
  },
  async online() {
    const a = await person("Ann", "/arcade/rowdy/?play=online"), b = await person("Bo", "/arcade/rowdy/?play=online", { phone: true, lang: "ja" });
    await a.run("document.getElementById('name').value = 'Ann'"); await b.run("document.getElementById('name').value = 'Bo'");
    await a.click("#create");
    expect(await a.waitFor("!!document.getElementById('roomcode')", 9000), "a room");
    await a.click("#open");
    const code = await a.run("document.getElementById('roomcode').textContent");
    expect(await b.waitFor(`!!document.querySelector('[data-code="${code}"]')`, 9000), "it is in the open lobby");
    await b.click(`[data-code="${code}"] button`);
    expect(await a.waitFor("document.querySelectorAll('.sitting li').length === 2", 9000), "a friend joins from the list");
    await a.click("[data-choice='size:3']");
    await b.waitFor("document.querySelector('[data-choice=\"size:3\"]').getAttribute('aria-checked') === 'true'", 5000);
    await a.shoot("room");
    await a.click("#startmatch");
    expect(await a.waitFor("Rowdy.game?.M.phase === 'play'", 12000) && await b.waitFor("Rowdy.game?.M.phase === 'play'", 9000), "the match starts for both");
    for (const p of [a, b]) { const wrong = await p.fits(); expect(wrong === "", `it fits ${wrong}`); }
    const epoch = (p) => p.run("Rowdy.game.M.epoch"), before = [await epoch(a), await epoch(b)];
    for (let i = 0; i < 9; i++) { await a.key(i % 2 ? "ArrowLeft" : "ArrowRight", i * 40); await a.key("Space"); await b.touch(i % 2 ? ".pad.right" : ".pad.left", i * 40); await b.touch(".pad.drop"); }
    await sleep(900);
    const view = (p, n) => p.run(`(() => { const P = Rowdy.game.M.players[${n}]; return typeof P.g === "string" ? P.g : Rowdy.rules.pack(P.g); })()`);
    expect(await a.me("P.pieces") === 10 && await b.me("P.pieces") === 10, "both play at the same time");
    expect(await view(a, 0) === await view(b, 0) && await view(a, 1) === await view(b, 1), "and see each other's boards as they are");
    expect(before[0] === await epoch(a) && before[1] === await epoch(b), "the server agreed with every move");
    expect(await a.run("Rowdy.game.M.players[2].pieces") > 2, "the computer plays too");
    expect(!(await a.run("'q' in Rowdy.game.M.players[1]")), "a page isn't told what others have in their pockets");
    await a.shoot("online"); await b.shoot("online-phone");
    await a.key("Digit3"); // its wait at the start is over by now, or nearly
    // A break in the connection
    await b.s("Network.enable");
    await b.s("Page.reload");
    expect(await b.waitFor("window.Rowdy?.game?.online === true && Rowdy.game.M.players[1].pieces >= 10", 12000), "after loading the page again, the same match goes on");
    const n = await b.me("P.pieces");
    await b.touch(".pad.drop"); await sleep(600);
    expect(await b.me("P.pieces") > n && await view(a, 1) === await view(b, 1), "and moves still count");
    await b.click("#leave");
    expect(await b.waitFor("!Rowdy.game && !!document.querySelector('.plays')", 5000), "leaving goes back to the menu");
    const then = await a.run("Rowdy.game.M.players[1].pieces");
    expect(await a.waitFor(`Rowdy.game.M.players[1].pieces > ${then}`, 9000), "a computer plays on for someone who left");
  },
};
try { for (const [name, go] of Object.entries(parts)) if (!only || only === name) await go(); } catch (e) { problems.push(e.stack); }
await browser.close();
console.log(problems.length ? `\n${problems.length} problems:\n${problems.join("\n")}` : "\nAll good");
process.exit(problems.length ? 1 : 0);
