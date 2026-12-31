// Plays Endless Tic-Tac-Toe in real browser pages: against the computer, two on one device, and online.
//   node tests/check-boards.mjs [https://sams-games.duckdns.org] [--shots=FOLDER]
// Without an address it starts its own copy of the site and the room server.
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { BoardRooms } from "../card-server/boards.mjs";
import { attach } from "../card-server/server.mjs";
import { serve } from "../scripts/serve.mjs";
import { launch, sleep } from "./browser.mjs";

const args = process.argv.slice(2), shots = args.find((a) => a.startsWith("--shots="))?.slice(8);
let base = args.find((a) => !a.startsWith("--"));
if (!base) {
  const local = await serve(join(import.meta.dirname, "../site"));
  attach(local.server, { "/boards/ws": new BoardRooms() });
  base = local.base;
}
setTimeout(() => { console.log("FAIL  gave up after 80 seconds"); process.exit(1); }, 80000).unref();
const browser = await launch(["--lang=en-US"]), problems = [], PATH = "/boards/endless/";
const expect = (ok, what) => { console.log(`${ok ? "PASS" : "FAIL"}  ${what}`); if (!ok) problems.push(what); };
const at = (id) => `document.getElementById("${id}")`;

async function person(name, lang, path = PATH) {
  const p = await browser.open((m) => { if (m.method === "Runtime.exceptionThrown") problems.push(`${name}: ${m.params.exceptionDetails.exception?.description}`); }, { separate: true });
  await p.s("Runtime.enable");
  await p.s("Page.enable");
  await p.s("Emulation.setDeviceMetricsOverride", { width: 393, height: 760, deviceScaleFactor: 2.625, mobile: true });
  await p.s("Emulation.setTouchEmulationEnabled", { enabled: true });
  await p.s("Page.addScriptToEvaluateOnNewDocument", { source: `window.confirm = () => true; if (!localStorage.getItem("lang")) localStorage.setItem("lang", "${lang}");` });
  await p.s("Page.navigate", { url: base + path });
  if (!(await p.waitFor(`!!${at("name")}`, 10000))) throw new Error(name + ": the page did not load");
  p.press = (id) => p.run(`${at(id)}.click()`);
  p.tap = (cell) => p.run(`document.querySelectorAll(".board button")[${cell}].click()`);
  // The board as nine letters: x, o or -, with the fading mark in capitals.
  p.board = () => p.run(`[...document.querySelectorAll(".board button")].map((b) => { const m = b.querySelector(".mark"), c = !m ? "-" : m.classList.contains("cross") ? "x" : "o"; return m?.classList.contains("going") ? c.toUpperCase() : c; }).join("")`);
  p.score = () => p.run(`[...document.querySelectorAll(".score")].map((e) => e.textContent).join("-")`);
  p.mine = `!!document.querySelector(".board button[aria-disabled=false]")`;
  p.over = `!!document.querySelector(".board.over")`;
  p.wide = () => p.run("document.documentElement.scrollWidth - innerWidth");
  p.shoot = async (n) => { if (shots) writeFileSync(join(shots, `board-${n}.png`), Buffer.from((await p.s("Page.captureScreenshot", { format: "png" })).data, "base64")); };
  return p;
}

async function oneDevice() {
  const p = await person("Local", "zh");
  await p.shoot("1-menu-zh");
  expect((await p.wide()) <= 0, "the menu fits a phone");
  await p.press("local");
  for (const c of [0, 1, 4, 8, 5, 3]) await p.tap(c);
  expect((await p.board()) === "Xo-oxx--o", "the oldest mark fades before it goes");
  await p.tap(0);
  expect((await p.board()) === "Xo-oxx--o" && (await p.run(`document.querySelector(".say small").textContent`)).includes("不能"), "its square can't be used, and the page says so");
  await p.shoot("2-fading-zh");
  await p.tap(6);
  expect((await p.board()) === "-O-oxxx-o", "the fourth mark removes the oldest");
  await p.tap(0);
  await p.tap(7);
  await p.tap(2); // o: 3 has gone or is going; x then needs 2-4-6
  const now = await p.board();
  expect(now.replace(/-/g, "").length === 6, "never more than three marks each");
  await p.press("leave");
  await p.press("local");
  for (const c of [0, 3, 1, 4, 2]) await p.tap(c);
  expect((await p.run(p.over)) && (await p.score()) === "1-0" && (await p.run(`document.querySelectorAll(".won").length`)) === 3, "three in a row wins the round");
  await sleep(700);
  await p.shoot("3-won-zh");
  await p.press("next");
  await p.tap(4);
  expect((await p.board()) === "----o----", "the other player starts the next round");
}
async function computer() {
  await Promise.all(["easy", "medium", "perfect"].map(async (level) => {
    const p = await person(level, "ja");
    await p.press(level);
    for (let i = 0; i < 40 && !(await p.run(p.over)); i++) {
      if (!(await p.waitFor(`${p.mine} || ${p.over}`, 5000))) { expect(false, `${level}: the computer did not move`); return; }
      await p.run(`(() => { const free = [...document.querySelectorAll(".board button[aria-disabled=false]")]; free[Math.floor(Math.random() * free.length)]?.click(); })()`);
    }
    expect(await p.run(p.over), `a game against the ${level} computer, playing at random, finished ${await p.score()}`);
    if (level === "perfect") await p.shoot("4-computer-ja");
  }));
}
// A sleeping phone reads messages late. The clock must still show the time really left.
async function lateMessages() {
  const a = await person("Early", "en"), late = `(() => { const W = WebSocket, on = Object.getOwnPropertyDescriptor(W.prototype, "onmessage");
    Object.defineProperty(W.prototype, "onmessage", { set(f) { on.set.call(this, (e) => (window.asleep ? setTimeout(() => f(e), 5000) : f(e))); } }); })()`;
  await a.run(late);
  await a.run(`${at("name")}.value = "Early"; ${at("timed")}.checked = true`);
  await a.press("create");
  await a.waitFor(`!!${at("roomcode")}`, 8000);
  const b = await person("Late", "en", PATH + "#" + (await a.run(`${at("roomcode")}.textContent`)));
  await b.run(late);
  await b.run(`${at("name")}.value = "Late"; document.querySelector("#joinform button").click()`);
  for (const p of [a, b]) await p.waitFor(`!!document.querySelector(".board")`, 8000);
  const [first, second] = (await a.run(a.mine)) ? [a, b] : [b, a];
  await second.run("window.asleep = true");
  await first.tap(4);
  await second.waitFor(second.mine, 8000);
  const bar = `new DOMMatrix(getComputedStyle(document.querySelector(".clock div")).transform).a * 15`;
  const [seen, real] = await Promise.all([second.run(bar), first.run(bar)]);
  expect(Math.abs(seen - real) < 1, `a phone that wakes late shows the right time left (${seen.toFixed(1)}s, really ${real.toFixed(1)}s)`);
  for (const p of [a, b]) await p.press("leave");
}
async function online() {
  const a = await person("Ann", "en");
  await a.run(`${at("name")}.value = "Ann"; ${at("timed")}.checked = true`);
  await a.press("create");
  if (!(await a.waitFor(`!!${at("roomcode")}`, 8000))) throw new Error("no room was created");
  const code = await a.run(`${at("roomcode")}.textContent`);
  await a.shoot("5-waiting");
  const b = await person("小明", "zh", PATH + "#" + code);
  await b.run(`${at("name")}.value = "小明"; document.querySelector("#joinform button").click()`);
  for (const p of [a, b]) if (!(await p.waitFor(`!!document.querySelector(".board")`, 8000))) throw new Error("the game did not start");
  const turn = async () => { for (let i = 0; i < 60; i++) { for (const p of [a, b]) if (await p.run(p.mine)) return p; await sleep(50); } throw new Error("nobody could move"); };
  const first = await turn(), second = first === a ? b : a;
  for (const c of [0, 3, 1]) {
    const p = await turn(), other = p === a ? b : a, had = await other.board();
    await p.tap(c);
    if (!(await other.waitFor(`[...document.querySelectorAll(".board button")][${c}].querySelector(".mark") !== null`, 4000))) throw new Error("a move did not arrive: " + had);
  }
  await second.shoot("6-online");
  const before = (await second.board()).toLowerCase();
  await second.s("Page.reload");
  await sleep(500);
  expect((await second.waitFor(`!!document.querySelector(".board")`, 8000)) && (await second.board()).toLowerCase() === before, "a refresh returns to the same online game");
  await second.waitFor(second.mine, 4000);
  await second.tap(4);
  await first.waitFor(first.mine, 4000);
  await first.tap(2);
  for (const p of [a, b]) await p.waitFor(p.over, 4000);
  expect((await a.score()) === (await b.score()) && (await a.score()) === (first === a === (await a.run(`document.querySelector(".player b").textContent === "You"`)) ? "1-0" : "0-1"), "both players see the same online result " + (await a.score()));
  await a.press("next");
  if (!(await second.waitFor(second.mine, 4000))) expect(false, "the other player starts the next online round");
  await second.tap(4);
  // Now the first player lets the 15 seconds run out.
  await sleep(3000);
  await first.shoot("7-clock");
  expect((await first.waitFor(first.over, 16000)) && (await second.run(p2won)), "running out of time loses the round");
  await a.press("leave");
  expect((await a.waitFor(`!!${at("name")}`, 4000)) && (await b.waitFor(`!!${at("roomcode")}`, 4000)), "when one leaves, the other waits in the same room");
  await b.press("leave");
  await b.waitFor(`!!${at("name")}`, 4000);
}
const p2won = `/win|贏/.test(document.querySelector(".say").textContent)`;

await Promise.all([oneDevice, computer, online, lateMessages].map((f) => f().catch((e) => { console.log("FAIL  " + e.message); problems.push(e.message); })));
for (const p of problems) if (p.includes("rror")) console.log("FAIL  " + p);
console.log(problems.length ? `\n${problems.length} problem(s)` : "\nPASS  board games");
await browser.close();
process.exit(problems.length ? 1 : 0);
