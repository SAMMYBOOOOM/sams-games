// Plays the board games in real browser pages: against the computer, two on one device, and online.
//   node tests/check-boards.mjs [https://sams-games.duckdns.org] [--shots=FOLDER]
// ONLY=endless, ONLY=new or ONLY=chess runs part of it: Endless Tic-Tac-Toe, the next two games and the
// open lobby, or xiangqi and shogi.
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
// --- Matryoshka, Ultimate and the open lobby -----------------------------------------------------------
const tray = (player, size) => `document.querySelectorAll(".tray[data-player='${player}'] button")[${size}].click()`;
const top = `[...document.querySelectorAll(".dolls button")].map((b) => { const d = b.querySelector(".doll"); return d ? (d.innerHTML.includes("--ring") ? "o" : "x") + d.dataset.size : "--"; }).join(" ")`;
const small = `document.querySelector(".say small").textContent`;
async function matryoshka() {
  const p = await person("Dolls", "zh", "/boards/matryoshka/");
  await p.shoot("m1-menu-zh");
  expect((await p.wide()) <= 0, "Matryoshka: the menu fits a phone");
  await p.press("local");
  const put = async (player, size, to) => { await p.run(tray(player, size)); await p.tap(to); };
  await put(0, 0, 0);
  await p.run(tray(0, 2)); // not this player's turn
  await p.tap(8);
  expect((await p.run(top)) === "x0 -- -- -- -- -- -- -- --", "Matryoshka: only the player whose turn it is can place a doll");
  await put(1, 0, 3);
  await p.run(tray(0, 0));
  expect((await p.run(`document.querySelectorAll(".dolls .can").length`)) === 7, "Matryoshka: the squares a small doll can use are marked");
  await p.tap(3);
  expect((await p.run(small)).includes("太小"), "Matryoshka: the page says when a doll is too small");
  await p.tap(7);
  await put(1, 0, 4);
  await put(0, 2, 4);
  await sleep(500);
  await p.shoot("m2-covered-zh");
  await put(1, 1, 5);
  expect((await p.run(top)) === "x0 -- -- o0 x2 o1 -- x0 --", "Matryoshka: a big doll covers a small one");
  expect((await p.wide()) <= 0 && (await p.run(`document.querySelector(".say").getBoundingClientRect().bottom <= innerHeight`)), "Matryoshka: the whole game fits a phone screen");
  await p.tap(4);
  await p.tap(8); // uncovers 3 4 5
  expect((await p.run(p.over)) && (await p.score()) === "0-1", "Matryoshka: uncovering the other player's line loses");
  await sleep(600);
  await p.shoot("m3-uncovered-zh");
}
async function ultimate() {
  const p = await person("Nine", "ja", "/boards/ultimate/");
  await p.shoot("u1-menu-ja");
  await p.press("local");
  p.tap = (cell) => p.run(`document.querySelectorAll(".ultimate button")[${cell}].click()`);
  const live = `[...document.querySelectorAll(".small")].map((e, i) => (e.classList.contains("live") ? i : "")).join("")`;
  expect((await p.run(live)) === "012345678", "Ultimate: the first move can go in any board");
  await p.tap(2);
  expect((await p.run(live)) === "2", "Ultimate: the square chosen decides the next board");
  await p.tap(40);
  expect((await p.run(`document.querySelectorAll(".ultimate .mark").length`)) === 1 && (await p.run(small)) === "今はその盤には打てません。", "Ultimate: another board can't be used, and the page says so");
  // Cross: 2, 0, 1 in board 0. Ring is sent to 2, 0, 1 and sends cross back to 0.
  for (const c of [18, 0, 0 * 9 + 3]) await p.tap(c);
  await p.tap(3 * 9 + 0);
  const at = Number(await p.run(live));
  await p.tap(at * 9);
  await sleep(400);
  const box = JSON.parse(await p.run(`JSON.stringify((({ width, height }) => ({ width, height }))(document.querySelector(".ultimate button").getBoundingClientRect()))`));
  expect(box.width >= 35 && (await p.wide()) <= 0, `Ultimate: squares are big enough to tap on a phone (${box.width.toFixed(1)}px)`);
  expect(await p.run(`document.querySelector(".say").getBoundingClientRect().bottom <= innerHeight`), "Ultimate: the whole game fits a phone screen");
  await p.shoot("u2-play-ja");
}
const FREE = { matryoshka: `(() => { const pick = (l) => l[Math.floor(Math.random() * l.length)], b = pick([...document.querySelectorAll(".tray button[aria-disabled=false], .dolls button[aria-disabled=false]")]); b?.click(); pick([...document.querySelectorAll(".dolls .can")])?.click(); })()`,
  ultimate: `(() => { const free = [...document.querySelectorAll(".ultimate button[aria-disabled=false]")]; free[Math.floor(Math.random() * free.length)]?.click(); })()` };
const canMove = `!!document.querySelector(".tray button[aria-disabled=false], .board button[aria-disabled=false], .ultimate button[aria-disabled=false]")`, done = `document.getElementById("next")?.style.visibility === ""`;
async function newComputers() {
  await Promise.all([["matryoshka", "easy"], ["matryoshka", "hard"], ["ultimate", "easy"], ["ultimate", "hard"]].map(async ([id, level]) => {
    const p = await person(`${id} ${level}`, "en", `/boards/${id}/`);
    await p.press(level);
    for (let i = 0; i < 90 && !(await p.run(done)); i++) {
      if (!(await p.waitFor(`${canMove} || ${done}`, 8000))) return expect(false, `${id}, ${level}: the computer did not move`);
      await p.run(FREE[id]);
    }
    expect(await p.run(done), `${id}: a game against the ${level} computer, playing at random, finished ${await p.score()}`);
    if (level === "hard") await p.shoot(`${id}-over`);
  }));
}
// A stranger finds a public room, joins without typing a code, and both play a game to the end.
async function openRooms() {
  const host = "Host" + Math.floor(Math.random() * 1e6), row = `[...document.querySelectorAll(".openrooms li")].find((e) => e.textContent.includes("${host}"))`;
  const a = await person("Host", "en", "/boards/ultimate/"), b = await person("Guest", "zh", "/boards/ultimate/");
  await a.run(`${at("name")}.value = "${host}"`);
  await a.press("create");
  await a.waitFor(`!!${at("open")}`, 8000);
  await sleep(600);
  expect(!(await b.run(`!!${row}`)), "Lobby: a new room is private");
  await a.press("open");
  expect(await b.waitFor(`!!${row}`, 5000), "Lobby: a room the host makes public appears for others");
  await a.shoot("l1-host");
  await b.run(`${row}.scrollIntoView()`);
  await b.shoot("l2-list-zh");
  await b.run(`${row}.querySelector("button").click()`);
  expect((await b.run(`document.activeElement.id`)) === "name", "Lobby: joining without a name asks for one");
  await a.press("open");
  expect(await b.waitFor(`!${row}`, 5000), "Lobby: making it private takes it off the list");
  await a.press("open");
  // From the list of every board game, with a name already saved.
  await b.run(`${at("name")}.value = "小明"; ${at("name")}.closest(".panel").querySelector("#create").click()`);
  await b.waitFor(`!!${at("roomcode")}`, 8000);
  await b.press("leave");
  await b.waitFor(`!!${at("name")}`, 5000);
  await b.s("Page.navigate", { url: base + "/boards/" });
  expect(await b.waitFor(`!!${row}`, 8000), "Lobby: the board games page lists it too");
  await b.shoot("l3-boards-zh");
  await b.run(`${row}.querySelector("button").click()`);
  expect(await b.waitFor(`!!document.querySelector(".ultimate")`, 8000), "Lobby: one tap from there goes straight into the game");
  await a.waitFor(`!!document.querySelector(".ultimate")`, 5000);
  for (let i = 0; i < 400 && !(await a.run(done)); i++) for (const p of [a, b]) if (await p.run(canMove)) { await p.run(FREE.ultimate); await sleep(120); }
  await b.waitFor(done, 4000);
  expect((await a.run(done)) && (await a.score()).split("-").sort().join() === (await b.score()).split("-").sort().join(), "Ultimate: a whole online game, ending " + (await a.score()));
  for (const p of [a, b]) await p.press("leave");
  await b.waitFor(`!!${at("name")}`, 4000);
}
// A code for one game typed on another game's page.
async function wrongPage() {
  const a = await person("Right", "en", "/boards/matryoshka/"), b = await person("Wrong", "en");
  await a.run(`${at("name")}.value = "Right"`);
  await a.press("create");
  await a.waitFor(`!!${at("roomcode")}`, 8000);
  await b.run(`${at("name")}.value = "Wrong"; ${at("code")}.value = ${JSON.stringify(await a.run(`${at("roomcode")}.textContent`))}; document.querySelector("#joinform button").click()`);
  expect(await b.waitFor(`location.pathname === "/boards/matryoshka/" && !!document.querySelector(".dolls")`, 8000), "A code typed on another game's page opens the right game");
  await a.waitFor(`!!document.querySelector(".dolls")`, 5000);
  const [p, q] = (await a.run(canMove)) ? [a, b] : [b, a];
  const mine = await p.run(`[...document.querySelectorAll(".tray")].at(-1).dataset.player`);
  await p.run(tray(mine, 2));
  await p.tap(4);
  expect(await q.waitFor(`document.querySelectorAll(".dolls .doll").length === 1`, 4000), "Matryoshka: a move reaches the other player online");
  for (const x of [a, b]) await x.press("leave");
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

// --- Xiangqi and shogi ---------------------------------------------------------------------------------
const spotAt = (row, column) => `document.querySelectorAll("div.chess[role=group] > button")[${row * 9 + column}]`, CHESS = `div.chess[role=group]`;
const fits = `document.querySelector(".say").getBoundingClientRect().bottom <= innerHeight`;
async function chessPerson(name, lang, id) {
  const p = await person(name, lang, `/boards/${id}/`);
  p.at = (row, column) => p.run(`${spotAt(row, column)}.click()`);
  p.go = async (...m) => { await p.at(m[0], m[1]); await p.at(m[2], m[3]); };
  p.label = (row, column) => p.run(`${spotAt(row, column)}.getAttribute("aria-label")`);
  p.small = () => p.run(small);
  return p;
}
async function xiangqi() {
  const p = await chessPerson("River", "zh", "xiangqi");
  expect((await p.wide()) <= 0, "Xiangqi: the menu fits a phone");
  await p.press("local");
  const box = await p.run(`${spotAt(0, 0)}.getBoundingClientRect().width`);
  expect(box >= 35 && (await p.wide()) <= 0 && (await p.run(fits)), `Xiangqi: the whole game fits a phone screen, with points ${box.toFixed(1)}px wide`);
  await p.at(0, 0);
  expect((await p.small()).includes("自己的"), "Xiangqi: the other side's pieces can't be picked up, and the page says so");
  await p.at(9, 1);
  expect((await p.run(`document.querySelectorAll(".can").length`)) === 2 && (await p.small()).includes("馬"), "Xiangqi: a horse shows its two points and how it moves");
  await sleep(200);
  await p.shoot("x1-picked-zh");
  await p.at(7, 2);
  expect((await p.label(7, 2)).includes("馬"), "Xiangqi: the horse moves");
  for (const m of [[0, 1, 2, 2], [7, 7, 7, 4], [0, 3, 1, 4], [7, 4, 3, 4]]) await p.go(...m); // the cannon takes a soldier, with check
  expect((await p.small()) === "將軍！" && (await p.run(`document.querySelectorAll(".danger").length`)) === 1, "Xiangqi: check is shown");
  await p.at(3, 2);
  expect((await p.small()).includes("解不了"), "Xiangqi: a piece that can't stop the check says why");
  await sleep(400);
  await p.shoot("x2-check-zh");
  await p.press("pieces");
  expect(await p.run(`${spotAt(0, 0)}.textContent.includes("R")`), "Xiangqi: pieces can show letters");
  await p.press("resign");
  expect((await p.score()) === "1-0", "Xiangqi: resigning gives the other player the game");
  await p.press("next");
  expect((await p.label(9, 4)).includes("黑方") && (await p.run(`document.querySelectorAll(".player")[1].classList.contains("turn")`)), "Xiangqi: in the next game the other player is red and starts");
  await p.go(3, 0, 4, 0); // seen from black's side, red soldiers come down the screen
  expect((await p.label(4, 0)).includes("紅方"), "Xiangqi: moves are right with the board turned round");
  await p.shoot("x3-turned");
}
async function shogi() {
  const p = await chessPerson("Drop", "en", "shogi");
  await p.press("local");
  const box = await p.run(`${spotAt(0, 0)}.getBoundingClientRect().width`);
  expect(box >= 35 && (await p.wide()) <= 0 && (await p.run(fits)), `Shogi: the whole game fits a phone screen, with squares ${box.toFixed(1)}px wide`);
  await p.shoot("s1-start");
  for (const m of [[6, 2, 5, 2], [2, 6, 3, 6]]) await p.go(...m);
  await p.go(7, 1, 1, 7); // the bishop takes the bishop
  expect((await p.run(`document.querySelectorAll(".ask button").length`)) === 2, "Shogi: the page asks whether to promote");
  await sleep(200);
  await p.shoot("s2-promote");
  await p.run(`document.querySelector(".ask [data-promote=true]").click()`);
  expect((await p.label(1, 7)).includes("Promoted bishop"), "Shogi: the piece promotes");
  await p.go(0, 6, 1, 7); // the silver takes it back
  const hold = (player, type) => p.run(`document.querySelector(".hand[data-player='${player}'] [data-type='${type}']").click()`);
  await hold(0, 5);
  await sleep(300);
  await p.shoot("s3-drop");
  await p.at(4, 4);
  expect((await p.label(4, 4)).includes("First player, Bishop") && (await p.run(`document.querySelectorAll(".hand button:not(.none)").length`)) === 1, "Shogi: a captured piece is dropped on the board");
  await p.press("pieces");
  await sleep(300);
  await p.shoot("s4-characters");
}
const FREE_CHESS = `(() => { const pick = (l) => l[Math.floor(Math.random() * l.length)]; for (let i = 0; i < 40; i++) { pick([...document.querySelectorAll("${CHESS} > button[aria-disabled=false], .hand button[aria-disabled=false]")])?.click(); const can = pick([...document.querySelectorAll(".can")]); if (can) { can.click(); document.querySelector(".ask button")?.click(); return; } } })()`;
const chessTurn = `!!document.querySelector("${CHESS} > button[aria-disabled=false]")`;
async function chessComputers() {
  await Promise.all([["xiangqi", "easy"], ["xiangqi", "hard"], ["shogi", "easy"], ["shogi", "hard"]].map(async ([id, level]) => {
    const p = await chessPerson(`${id} ${level}`, "ja", id), moves = level === "hard" ? 4 : 12;
    await p.press(level);
    let longest = 0;
    // Only the page's own work counts, not the whole PC being busy.
    await p.run(`window.gap = 0; new PerformanceObserver((l) => l.getEntries().forEach((e) => { gap = Math.max(gap, e.duration); })).observe({ type: "longtask" }); 0`);
    for (let i = 0; i < moves && !(await p.run(done)); i++) {
      const from = Date.now();
      if (!(await p.waitFor(`${chessTurn} || ${done}`, 12000))) return expect(false, `${id}, ${level}: the computer did not move`);
      longest = Math.max(longest, Date.now() - from);
      await p.run(FREE_CHESS);
    }
    const gap = await p.run("window.gap");
    expect((await p.waitFor(`${chessTurn} || ${done}`, 12000)) && gap < 600, `${id}: the ${level} computer plays (longest wait ${(longest / 1000).toFixed(1)}s, and the page was busy for at most ${Math.round(gap)}ms at once)`);
    await p.shoot(`${id}-${level}-ja`);
  }));
}
async function chessOnline() {
  const a = await chessPerson("Kim", "en", "shogi");
  await a.run(`${at("name")}.value = "Kim"; ${at("timed")}.checked = true`);
  await a.press("create");
  await a.waitFor(`!!${at("roomcode")}`, 8000);
  const b = await person("Lee", "zh", "/boards/shogi/#" + (await a.run(`${at("roomcode")}.textContent`)));
  await b.run(`${at("name")}.value = "Lee"; document.querySelector("#joinform button").click()`);
  for (const p of [a, b]) await p.waitFor(`!!document.querySelector("${CHESS}")`, 8000);
  const [first, second] = (await a.run(chessTurn)) ? [a, b] : [b, a], move = (p, ...m) => p.run(`${spotAt(m[0], m[1])}.click(); ${spotAt(m[2], m[3])}.click()`);
  // Both see their own pieces at the bottom.
  await move(first, 6, 2, 5, 2);
  expect(await second.waitFor(`${chessTurn} && !!${spotAt(3, 6)}.querySelector(".piece")`, 4000), "Shogi online: a move reaches the other player, the right way round");
  await move(second, 6, 2, 5, 2);
  await first.waitFor(chessTurn, 4000);
  const left = await first.run(`new DOMMatrix(getComputedStyle(document.querySelector(".clock div")).transform).a`);
  await sleep(1500);
  const then = await first.run(`new DOMMatrix(getComputedStyle(document.querySelector(".clock div")).transform).a`);
  expect(left - then > 0.01 && left - then < 0.06, `Shogi online: the clock gives 60 seconds (${((left - then) * 60).toFixed(1)}s went in about 1.5s)`);
  await first.press("resign");
  for (const p of [a, b]) await p.waitFor(done, 4000);
  expect((await second.run(p2won)) && (await first.score()).split("-").sort().join() === "0,1", "Shogi online: resigning ends the game for both");
  for (const p of [a, b]) await p.press("leave");
}

const parts = { chess: [xiangqi, shogi, chessComputers, chessOnline], endless: [oneDevice, computer, online, lateMessages], new: [matryoshka, ultimate, newComputers, openRooms, wrongPage] };
await Promise.all((parts[process.env.ONLY] ?? Object.values(parts).flat()).map((f) => f().catch((e) => { console.log("FAIL  " + e.message); problems.push(e.message); })));
for (const p of problems) if (p.includes("rror")) console.log("FAIL  " + p);
console.log(problems.length ? `\n${problems.length} problem(s)` : "\nPASS  board games");
await browser.close();
process.exit(problems.length ? 1 : 0);
