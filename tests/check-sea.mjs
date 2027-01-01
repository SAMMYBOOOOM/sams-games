// Plays Sea Battle, Salvo and Ship Powers in real browser pages: on one device, against the computer, and
// online. Above all, it checks that nobody's page ever holds the other player's ships.
//   node tests/check-sea.mjs [https://sams-games.duckdns.org] [--shots=FOLDER]
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { BoardRooms } from "../card-server/boards.mjs";
import { attach } from "../card-server/server.mjs";
import { serve } from "../scripts/serve.mjs";
import { launch, sleep } from "./browser.mjs";

const args = process.argv.slice(2), shots = args.find((a) => a.startsWith("--shots="))?.slice(8);
let base = args.find((a) => !a.startsWith("--"));
if (!base) {
  const local = await serve(join(import.meta.dirname, "../site"), 0);
  attach(local.server, { "/boards/ws": new BoardRooms() });
  base = local.base;
}
setTimeout(() => { console.log("FAIL  gave up after 85 seconds"); process.exit(1); }, 85000).unref();
const browser = await launch(["--lang=en-US"]), problems = [];
const expect = (ok, what) => { console.log(`${ok ? "PASS" : "FAIL"}  ${what}`); if (!ok) problems.push(what); };
const at = (id) => `document.getElementById("${id}")`, over = `${at("next")}?.style.visibility === ""`;
// Keeps the last room message, and makes the computer's pauses short.
const START = (lang, quick) => `window.confirm = () => true; if (!localStorage.getItem("lang")) localStorage.setItem("lang", "${lang}"); window.heard = []; addEventListener("sound", (e) => heard.push(e.detail));
  { const on = Object.getOwnPropertyDescriptor(WebSocket.prototype, "onmessage"); Object.defineProperty(WebSocket.prototype, "onmessage", { set(f) { on.set.call(this, (e) => { const m = JSON.parse(e.data); if (m.t === "room") { window.room = m; const g = m.game; if (g && g.winner === null && g.fleets[1 - m.you]?.some((x, i) => x && !g.sunk[1 - m.you]?.includes(i))) window.leaked = true; } f(e); }); } }); }
  ${quick ? "{ const real = setTimeout; window.setTimeout = (f, ms, ...rest) => real(f, ms / 15, ...rest); }" : ""}`;
async function person(name, lang, path, { quick = false } = {}) {
  const p = await browser.open((m) => { if (m.method === "Runtime.exceptionThrown") problems.push(`${name}: ${m.params.exceptionDetails.exception?.description}`); }, { separate: true });
  await p.s("Runtime.enable"); await p.s("Page.enable");
  await p.s("Emulation.setDeviceMetricsOverride", { width: 393, height: 760, deviceScaleFactor: 2.625, mobile: true });
  await p.s("Emulation.setTouchEmulationEnabled", { enabled: true });
  await p.s("Page.addScriptToEvaluateOnNewDocument", { source: START(lang, quick) });
  await p.s("Page.navigate", { url: base + path });
  if (!(await p.waitFor(`!!${at("name")}`, 10000))) throw new Error(name + ": the page did not load");
  p.press = (id) => p.run(`${at(id)}.click()`);
  p.wide = () => p.run("document.documentElement.scrollWidth - innerWidth");
  p.shown = (sel) => p.run(`!!document.querySelector("${sel}") && !document.querySelector("${sel}").closest("[hidden]")`);
  p.ships = (sel) => p.run(`[...document.querySelectorAll("${sel} .ship")].map((e) => e.getAttribute("style")).join("|")`);
  p.even = () => p.run(`[...document.querySelectorAll(".battle .sea")].every((s) => { const all = [...s.querySelectorAll(":scope > button")].map((b) => b.getBoundingClientRect()); return all.length === 100 && all.every((r) => Math.abs(r.height - all[0].height) < 1 && Math.abs(r.width - r.height) < 1); })`);
  p.fits = (id) => p.run(`(() => { document.querySelector(".game").scrollIntoView(); const ok = ${at(id)}.getBoundingClientRect().bottom <= innerHeight; return ok; })()`);
  p.touch = (type, points) => p.s("Input.dispatchTouchEvent", { type, touchPoints: points });
  p.shoot = async (n) => { if (shots) writeFileSync(join(shots, `sea-${n}.png`), Buffer.from((await p.s("Page.captureScreenshot", { format: "png" })).data, "base64")); };
  return p;
}
// Chooses as many squares as it may, at random, and fires.
const shoot = `(() => { const q = (s) => [...document.querySelectorAll(s)], fire = ${at("fire")}; if (!fire || fire.closest("[hidden]")) return; for (let i = 0; i < 12 && fire.disabled; i++) { const all = q(".enemy .sea button[aria-disabled=false]").filter((b) => !b.getAttribute("aria-label").match(/target|目標/)); if (!all.length) return; all[Math.floor(Math.random() * all.length)].click(); } fire.click(); })()`;
const playOn = async (people, seconds, go = shoot) => { for (const end = Date.now() + seconds * 1000; Date.now() < end && !(await people[0].run(over)); await sleep(15)) for (const p of people) await p.run(go); return people[0].run(over); };

async function oneDevice() {
  const p = await person("One phone", "zh", "/boards/sea/");
  expect((await p.wide()) <= 0 && (await p.run(`document.querySelectorAll(".family .picture svg").length`)) === 3, "the menu fits a phone, and leads to the two variations");
  await p.shoot("1-menu-zh");
  await p.press("local");
  expect((await p.shown(".cover")) && (await p.run(`document.querySelectorAll(".game .sea .ship").length`)) === 0 && (await p.run(`document.querySelector(".cover h2").textContent`)).includes("玩家 1"), "one phone: it starts covered, with no ships on the page");
  await p.shoot("2-cover-zh");
  await p.press("imready");
  const first = await p.ships(".placing");
  await p.press("shuffle");
  expect(first.split("|").length === 5 && (await p.ships(".placing")) !== first, "one phone: five ships, and Shuffle moves them");
  // Real fingers: a tap turns a ship, and a drag moves it.
  const box = (i) => p.run(`(() => { const r = document.querySelector('.placing [data-ship="${i}"]').getBoundingClientRect(); return { x: r.x + 12, y: r.y + 12, w: r.width, h: r.height }; })()`);
  let b = await box(4);
  await p.touch("touchStart", [{ x: b.x, y: b.y }]); await p.touch("touchEnd", []); await sleep(100);
  const now = await box(4);
  expect(Math.abs(now.w - b.h) < 1 && Math.abs(now.h - b.w) < 1, "one phone: a tap turns a ship");
  let moved = false;
  for (let i = 0; i < 12 && !moved; i++) { // some places are taken, so try a few ways
    await p.press("shuffle"); b = await box(4);
    const sea = await p.run(`(() => { const r = document.querySelector(".placing .sea").getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width }; })()`), dx = b.x < sea.x + sea.w / 2 ? sea.w * 0.3 : -sea.w * 0.3;
    await p.touch("touchStart", [{ x: b.x, y: b.y }]);
    for (const k of [0.4, 0.8, 1]) await p.touch("touchMove", [{ x: b.x + dx * k, y: b.y }]);
    await p.touch("touchEnd", []); await sleep(60);
    moved = Math.abs((await box(4)).x - b.x - dx) < 2;
  }
  expect(moved && (await p.run("scrollY")) >= 0, "one phone: a drag moves a ship");
  expect(await p.fits("placed"), "one phone: placing ships fits one screen");
  await p.shoot("3-placing-zh");
  const mine = await p.ships(".placing");
  await p.press("placed");
  expect((await p.shown(".cover")) && (await p.run(`document.querySelectorAll(".game .sea .ship").length`)) === 0 && (await p.run(`document.querySelector(".cover h2").textContent`)).includes("玩家 2"), "one phone: covered again for the other player");
  await p.press("imready");
  expect((await p.ships(".placing")) !== mine, "one phone: the second player doesn't see where the first put theirs");
  await p.press("placed"); await p.press("imready");
  expect((await p.ships(".own")) === mine && (await p.ships(".enemy")) === "", "one phone: player 1 sees only their own ships");
  await p.run(`document.querySelectorAll(".enemy .sea button")[44].click()`);
  expect((await p.fits("fire")) && (await p.wide()) <= 0, "one phone: the sea and the Fire button fit one screen");
  await p.press("fire"); await sleep(250);
  await p.shoot("4-fired-zh");
  const said = await p.run(`document.querySelector(".say").innerText`);
  expect(/命中|沒打中/.test(said) && (await p.shown("#hide")) && !(await p.shown("#fire")), "one phone: the result is shown before the phone is passed");
  await p.press("hide");
  expect((await p.shown(".cover")) && !/命中|沒打中/.test(await p.run(`document.querySelector(".say").innerText`)) && (await p.run(`document.querySelectorAll(".game .sea .ship, .sea svg").length`)) === 0, "one phone: hiding takes everything off the page");
  await p.run(`I18N.set("en")`); await sleep(100);
  expect(await p.shown(".cover"), "one phone: changing the language doesn't uncover the board");
  // To the end, both players sharing the phone
  let peeked = false;
  for (const end = Date.now() + 40000; Date.now() < end && !(await p.run(over)); ) {
    peeked ||= await p.run(`(() => { for (let i = 0; i < 30; i++) { if (${over}) return false; const on = (id) => { const b = ${"document.getElementById(id)"}; return b && !b.closest("[hidden]") && b; };
      if (on("imready")) on("imready").click(); else if (on("hide")) on("hide").click(); else ${shoot};
      const q = document.querySelectorAll(".enemy .ship:not(.lost)").length; if (q && !(${over})) return true; } return false; })()`);
  }
  expect((await p.run(over)) && !peeked && !(await p.shown(".cover")), "one phone: a round played to the end, without ever showing the other fleet");
  expect((await p.run(`document.querySelectorAll(".enemy .ship").length`)) === 5, "one phone: afterwards both fleets are shown");
  await p.press("next");
  expect((await p.shown(".cover")) && (await p.run(`document.querySelector(".cover h2").textContent`)) === "Pass to Player 2", "one phone: the next round starts covered, with the other player first");
}
const computer = (id, lang, level, options = [], go = shoot) => async () => {
  const p = await person(`${id} ${level}`, lang, `/boards/${id}/`, { quick: true }), name = `${id}, ${level}${options.length ? ", " + options : ""}`;
  for (const o of options) await p.press(o);
  await p.press(level);
  await p.press("placed");
  expect(await p.waitFor(`!document.querySelector(".battle").closest("[hidden]") && !!document.querySelector(".enemy button[aria-disabled=false]") || !!document.querySelector(".own .last")`, 5000), `${name}: the computer places its ships, and the battle starts`);
  await p.shoot(`5-${id}-start`);
  let wide = 0, n = 0, peeked = false;
  for (const end = Date.now() + 45000; Date.now() < end && !(await p.run(over)); await sleep(20)) {
    await p.run(go); wide = Math.max(wide, await p.wide()); if (++n === 14) { await p.fits("fire"); await sleep(300); await p.shoot(`6-${id}-${level}`); }
    peeked ||= await p.run(`!(${over}) && document.querySelectorAll(".enemy .ship:not(.lost)").length > 0`);
  }
  expect((await p.run(over)) && wide <= 0 && !peeked, `${name}: a round finished, nothing too wide, and no ship given away`);
  expect(await p.even(), `${name}: every square is the same size, with marks on them too`);
  await p.shoot(`7-${id}-end`);
  return p;
};
const withPowers = `(() => { const b = [...document.querySelectorAll(".powers button")].find((x) => !x.disabled); if (b && !document.querySelector(".powers [aria-pressed=true]")) b.click(); const own = document.querySelector(".turned .own .sea button[aria-disabled=false]"); if (own) { own.click(); ${at("fire")}.click(); } else ${shoot}; })()`;
async function powers() {
  const p = await computer("powers", "ja", "medium", [], withPowers)();
  const heard = await p.run("[...new Set(heard)].join()");
  expect(["check", "sonar", "boom", "splash"].every((x) => heard.includes(x)), `powers: the shield, the sonar, hits and misses were used and heard (${heard})`);
}
async function online() {
  const all = await Promise.all(["Ann", "Bob"].map((n) => person(n, "en", "/boards/salvo/"))), [a, b] = all;
  await a.press("hidden"); await a.run(`${at("name")}.value = "Ann"; ${at("timed")}.checked = true`); await a.press("create");
  await a.waitFor(`!!${at("roomcode")}`, 5000);
  await b.run(`${at("name")}.value = "Bob"; ${at("code")}.value = "${await a.run(`${at("roomcode")}.textContent`)}"; ${at("joinform")}.requestSubmit()`);
  for (const p of all) await p.waitFor(`!!${at("placed")}`, 5000);
  expect((await a.run("room.game.options.hidden")) && (await b.run("room.game.options.hidden")) && !(await a.shown(".cover")), "online: the host's rules count, and there is no cover");
  await b.press("placed"); await sleep(300);
  expect((await a.shown("#placed")) && (await b.run(`document.querySelector(".say").innerText`)).includes("Waiting") && (await a.run("room.game.deadline")) === null, "online: both place at the same time, with no clock yet");
  await a.press("placed");
  for (const p of all) await p.waitFor(`!document.querySelector(".battle").closest("[hidden]")`, 5000);
  await b.run("location.reload()"); await sleep(300);
  expect(await b.waitFor(`!!document.querySelector(".battle") && !document.querySelector(".battle").closest("[hidden]") && document.querySelectorAll(".own .ship").length === 5`, 8000), "online: reloading comes back to the same battle");
  const go = shoot.replace("fire.click();", "if (!fire.disabled) fire.click();");
  for (const end = Date.now() + 50000; Date.now() < end && !(await a.run(over)); await sleep(140)) for (const p of all) await p.run(go);
  expect(await a.run(over), "online: a round finished");
  expect(!(await a.run("window.leaked")) && !(await b.run("window.leaked")), "online: the server never sent where the other ships were");
  await b.press("next");
  expect(await a.waitFor(`!${at("placed")}.closest("[hidden]")`, 4000), "online: the next round starts with placing");
  for (const p of all) { await p.press("leave"); await p.waitFor(`!!${at("name")}`, 4000); }
}
await Promise.all([oneDevice, computer("sea", "en", "hard", ["silent"]), computer("salvo", "zh", "easy", ["hidden"]), powers, online].map((f) => f().catch((e) => { console.log("FAIL  " + e.message); problems.push(e.message); })));
console.log(problems.length ? "\n" + problems.join("\n") : "\nNo problems");
await browser.close();
process.exit(problems.length ? 1 : 0);
