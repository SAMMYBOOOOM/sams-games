// Checks that nothing on the site is left in English in the other languages.
//   node tests/check-languages.mjs [https://sams-games.duckdns.org | folder]
// Opens every puzzle in Chinese and Japanese and reads the page, menus, settings, game types and
// touch controls. Also checks that the choice is shared by every page. ONLY=net,mines limits the
// games, ONLY=site checks just the other pages, and ONLY=arcade just the arcade, and ONLY=dawn just Hold Till Dawn.
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { serve } from "../scripts/serve.mjs";
import { GAME_READY, giveUp, launch } from "./browser.mjs";

const args = process.argv.slice(2), shots = args.find((a) => a.startsWith("--shots="))?.slice(8);
const target = args.find((a) => !a.startsWith("--")) ?? "https://sams-games.duckdns.org";
const base = (target.includes("://") ? target : (await serve(target)).base).replace(/\/$/, "");
giveUp(80);
const list = readFileSync(join(import.meta.dirname, "../site/puzzles/index.html"), "utf8");
const games = [...list.matchAll(/href="play\/(\w+)\.html"/g)].map((m) => m[1]).filter((g) => !process.env.ONLY || process.env.ONLY.split(",").includes(g));
// Names, and letters that mean the same in every language.
const FINE = /Happy|WASD|NDcube|three\.js|\bMIT\b|Sit\. Stay\. Hide\.|BoxHead|Sean Cooper|Chaos Wastes|Vermintide|\bRogue\b|Sam's Games|The Tetris Company|Tetris|Alexey Pajitnov|\bCPU\b|UNO|Battleship|Hasbro|Monopoly|Mega|Cheaters|Empire|Deal No Mercy|Deal|Merle Robbins|Mattel|The Gang|John Cooper|Kory Heath|Kosmos|Simon Tatham('s Portable Puzzle Collection)?|Lovecraft Letter|Seiji Kanai|Nicolas Bongiu|Vincent Dutrait|Alderac Entertainment Group|Mysterium|Libellud|Oleksandr Nevskiy|Oleg Sidorenko|Art Institute of Chicago|Pearson Scott Foresman|Wikimedia Commons|Gobblet Gobblers|Thierry Denoual|Blue Orange Games|Ctrl|Enter|ABCDE|ABC|Backspace|Shift|\bID\b|\bOK\b/g;
const LEFT = `(() => { const out = new Set(), fine = ${FINE};
  const add = (t) => { if (/[A-Za-z]{2,}/.test(t.replace(fine, ""))) out.add(t.trim().replace(/\\s+/g, " ").slice(0, 90)); };
  const walk = document.createTreeWalker(document.body, 4);
  for (let n; (n = walk.nextNode()); ) if (!n.parentElement.closest("script,style,noscript,#rules,#apology details,#lang")) add(n.data);
  document.querySelectorAll("[aria-label],[placeholder],input[type=button]").forEach((e) => { if (e.id !== "lang") [e.getAttribute("aria-label"), e.placeholder, e.type === "button" && e.tagName === "INPUT" && e.value].forEach((t) => t && add(t)); });
  add(document.title);
  return [...out]; })()`;

const browser = await launch(["--lang=en-US"]);
let problems = 0;
const report = (ok, name, detail = "") => { if (!ok) problems++; console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? "  " + detail : ""}`); };
const PHONE = { width: 390, height: 844, deviceScaleFactor: 1, mobile: true };
async function shoot(page, name) {
  if (shots) writeFileSync(join(shots, `lang-${name}.png`), Buffer.from((await page.s("Page.captureScreenshot", { format: "png" })).data, "base64"));
}
async function open(path, errors, separate = false) {
  const page = await browser.open((m) => { if (m.method === "Runtime.exceptionThrown") errors?.push(m.params.exceptionDetails.exception?.description ?? "script error"); }, { separate });
  await page.s("Page.enable");
  await page.s("Runtime.enable");
  await page.s("Emulation.setDeviceMetricsOverride", PHONE);
  await page.s("Emulation.setTouchEmulationEnabled", { enabled: true });
  // A real pop-up would stop the page until someone closed it.
  await page.s("Page.addScriptToEvaluateOnNewDocument", { source: "window.popups = []; window.alert = (m) => popups.push(m);" });
  page.go = async (p) => { await page.s("Page.navigate", { url: base + p }); await page.waitFor(`location.pathname === ${JSON.stringify(p)} && document.readyState === "complete"`, 20000); };
  await page.go(path);
  return page;
}
const choose = (l) => `(() => { const m = document.getElementById("lang"); m.value = "${l}"; m.dispatchEvent(new Event("change")); })()`;

async function checkGame(game) {
  const found = new Set(), errors = [], page = await open(`/puzzles/play/${game}.html`, errors);
  if (!(await page.waitFor(GAME_READY, 30000))) return "did not start";
  await page.run(choose("en")); // the tabs share one saved choice
  const english = await page.run("document.body.innerText");
  for (const l of ["zh", "ja"]) {
    await page.run(choose(l));
    const read = async (where) => { for (const t of await page.run(LEFT)) found.add(`${l} ${where}: ${t}`); };
    await read("page");
    if (l === "zh" ? game === "mines" : game === "solo") await shoot(page, game + "-" + l);
    if (!(await page.run(`!!document.getElementById("rules-local")?.innerText && document.getElementById("rules").hidden`))) errors.push(`no ${l} rules`);
    for (const [where, press] of [["preferences", `document.getElementById("prefs").click()`], ["game ID", `document.getElementById("specific").click()`], ["seed", `document.getElementById("random").click()`], ["save", `document.getElementById("save").click()`],
      ["custom", `[...document.querySelectorAll("#gametype button, #gametype label")].at(-1).click()`]]) {
      await page.run(press);
      if (!(await page.waitFor(`!!document.getElementById("dlgform")`, 3000))) { errors.push(`${where} did not open`); continue; }
      await read(where);
      if (game === "mines" && where === "custom" && !(await page.run(`document.getElementById("dlgform").innerText.includes("${l === "zh" ? "地雷數" : "地雷の数"}")`))) errors.push(`${l}: the number of mines is named wrongly`);
      if (game === "mines" && where === "custom") await shoot(page, "custom-" + l);
      await page.run(`[...document.querySelectorAll("#dlgform input[type=button]")].at(-1).click()`);
    }
    await page.run(`document.getElementById("solve")?.click()`); // changes the status line
    await page.run(`new Promise((r) => setTimeout(r, 50))`);
    await read("solved");
    // Translated pop-ups have a line of their own above the original message.
    for (const m of await page.run("popups.splice(0)")) if (/[A-Za-z]{2,}/.test(m.split("\n(")[0])) found.add(`${l} pop-up: ${m}`);
    await page.run(`document.getElementById("specific").click()`);
    await page.run(`document.querySelector("#dlgform input[type=text]").value = "nonsense"`);
    await page.run(`document.querySelector("#dlgform input[type=button]").click()`);
    const popup = (await page.run("popups.splice(0)"))[0] ?? "";
    if (!/\n\(/.test(popup) || /[A-Za-z]{2,}/.test(popup.split("\n(")[0])) errors.push(`${l}: a bad game ID gave the pop-up "${popup}"`);
    if (await page.run(`!!document.getElementById("dlgform")`)) await page.run(`[...document.querySelectorAll("#dlgform input[type=button]")].at(-1).click()`);
    await page.run(`document.getElementById("undo").click()`);
    const wide = await page.run(`document.documentElement.scrollWidth - innerWidth`);
    if (wide > 0) errors.push(`${l}: ${wide}px too wide`);
  }
  await page.run(choose("en"));
  if ((await page.run("document.body.innerText")).replace(/\s+/g, " ") !== english.replace(/\s+/g, " ") && !["mines"].includes(game)) errors.push("switching back did not restore the English page");
  await page.close();
  return [...errors, ...found].join(" | ");
}

// The arcade: every menu with everything opened, a game, and its result. A visitor of its own, so it can go beside the puzzles.
async function arcade() {
  const errors = [], v = await open("/arcade/", errors, true);
  for (const [l, name] of [["zh", "亂鬥方塊"], ["ja", "ブロック乱闘"]]) {
    const left = new Set(), look = async (where) => { for (const t of await v.run(LEFT)) left.add(`${where}: ${t}`); };
    await v.go("/arcade/");
    await v.run(choose(l));
    report((await v.run("document.body.innerText")).includes(name) && !(await v.run(LEFT)).length, `Arcade in ${l}`, (await v.run(LEFT)).join(" | "));
    await shoot(v, "arcade-" + l);
    await v.go("/arcade/rowdy/");
    for (const tab of ["computer", "online", "ladder", "daily", "solo", "same"]) {
      await v.run(`document.querySelector("[data-tab=${tab}]").click(); document.querySelector(".changekit")?.click(); document.querySelectorAll("details").forEach((d) => { d.open = true; }); document.querySelectorAll("kbd").forEach((k) => k.remove()); 0`); // the names of keys stay as they are
      await look(tab);
      await shoot(v, `rowdy-${tab}-${l}`);
    }
    await v.run(`document.querySelector("[data-tab=computer]").click(); document.getElementById("start").click(); Rowdy.game.M.starts = 0; 0`);
    const played = await v.waitFor(`Rowdy.game.M.phase === "play"`, 8000);
    await v.run(`Rowdy.game.M.event = { k: "gold", at: performance.now() + 9000, to: performance.now() + 19000, on: false }; 0`);
    const event = await v.waitFor(`!!document.querySelector(".event strong")`, 5000);
    await look("a game");
    await v.run(`{ const P = Rowdy.game.M.players[1]; P.alive = false; P.outAt = 1; } 0`);
    const result = await v.waitFor(`!!document.querySelector(".veil h2")`, 5000);
    await look("the result");
    report(played && event && result && (await v.run("document.title")).includes(name) && !left.size, `rowdy in ${l}`, [...left].join(" | "));
  }
  report(!errors.length, "No script errors in the arcade", errors.join(" | "));
  await v.close();
}

// Hold Till Dawn: the menus with everything opened, a game with every kind of message, the road and the results
async function dawn() {
  const errors = [], v = await open("/arcade/dawn/", errors, true);
  for (const [l, name] of [["zh", "守到天亮"], ["ja", "夜明けまで"]]) {
    const left = new Set(), look = async (where) => { await v.run(`document.querySelectorAll("kbd").forEach((k) => k.remove()); 0`); for (const t of await v.run(LEFT)) left.add(`${where}: ${t}`); }; // the names of keys stay as they are
    await v.go("/arcade/"); // so that it isn't still the page before
    await v.go("/arcade/dawn/");
    await v.waitFor("!!window.Dawn && Dawn.tonight.maps.length > 0", 8000);
    await v.run(choose(l));
    await v.run(`localStorage.setItem("dawn.medals", JSON.stringify(Object.fromEntries(Object.keys(Dawn.data.MEDALS).map((k) => [k, "2027-01-01"])))); 0`);
    for (const tab of ["night", "endless", "road", "challenge", "online", "same", "medals", "guide"]) { await v.run(`document.querySelector("[data-tab=${tab}]").click(); document.querySelectorAll("details").forEach((d) => { d.open = true; }); 0`); await look(tab); await shoot(v, `dawn-${tab}-${l}`); }
    await v.run(`document.querySelector("[data-tab=night]").click(); document.getElementById("start").click(); 0`);
    const played = await v.waitFor("Dawn.game?.W.t > .2", 8000);
    await v.run(`(() => { const g = Dawn.game, W = g.W, D = Dawn.data, P = W.crew[0]; W.until = W.t + 99; P.scrap = 200; P.offers.push([["perk", "vigour"], ["mod", "fire", "pistol"], ["final", "dragon", "shotgun"]]); W.next = { theme: "siege", twist: ["volatile"], boss: "butcher", fresh: [] }; })()`);
    await new Promise((r) => setTimeout(r, 300)); await look("the break"); await shoot(v, "dawn-break-" + l);
    await v.run(`document.getElementById("padbuild").dispatchEvent(new PointerEvent("pointerdown", { bubbles: true })); 0`); await new Promise((r) => setTimeout(r, 150)); await look("building"); await v.run(`document.getElementById("donebuilding").click(); 0`);
    // Everything that can be announced, a few at a time
    await v.run(`(() => { const W = Dawn.game.W, D = Dawn.data; W.phase = "wave"; W.hour = 3; W.left = 9; W.queue = [{ at: 1e9 }]; W.eventAt = W.jobAt = W.trainAt = 1e9; W.twist = Object.keys(D.TWISTS); window.todo = [...D.GUNS.map((k) => ["unlock", k]), ...D.ENEMIES.map((k) => ["new", k]), ...D.BOSSES.flatMap((k) => [["bossComes", k], ["boss", k]]), ...Object.keys(D.EVENTS).map((k) => ["event", k]), ...[...D.JOBS, "rush"].map((k) => ["job", k]), ...Object.keys(D.THEMES).map((k) => ["wave", 4, k]), ...D.DROP_KINDS.concat("ammo", "battery").map((k) => ["pick", 0, k, 9, 9, 1]), ["clear", 3], ["jobDone", "hold"], ["jobOver", "hold"], ["train", 9], ["up", 0, 1], ["up", 1, -1], ...["down", "dead", "joined", "left"].map((k) => ["say", k, 1]), ["say", "gone", "小明"], ["say", "spare", 1], ...["stolen", "robbed", "dark", "power", "overdrive", "guest", "rises", "wind", "grabbed", "dog"].map((k) => ["say", k, 0]), ["early", 9], ...D.FINALS.map((k) => ["final", 0, k])]; })()`);
    while (await v.run("todo.length")) { await v.run("Dawn.game.W.fx.push(...todo.splice(0, 4)); Dawn.go(1); 0"); await look("a message"); }
    await shoot(v, "dawn-wave-" + l);
    await v.run(`(() => { const W = Dawn.game.W; W.over = "won"; W.phase = "won"; })()`); const result = await v.waitFor(`!!document.querySelector(".results")`, 5000); await look("the result");
    await v.run(`document.getElementById("menu").click(); document.querySelector("[data-tab=road]").click(); document.getElementById("start").click(); 0`);
    const road = await v.waitFor("!!document.querySelector('[data-way]')", 8000); await look("the road"); await shoot(v, "dawn-road-" + l);
    await v.run(`(() => { Dawn.game.W.road.rows[0][0].forEach((e) => { e.k = "market"; }); document.querySelector("[data-way]").click(); })()`); const market = await v.waitFor(`!!document.getElementById("leavestop")`, 5000); await look("the market");
    report(played && result && road && market && (await v.run("document.title")).includes(name) && !left.size, `Hold Till Dawn in ${l}`, [...left].join(" | "));
  }
  report(!errors.length, "No script errors in Hold Till Dawn", errors.join(" | "));
  await v.close();
}

const queue = [...games], began = Date.now(), part = (name) => !process.env.ONLY || process.env.ONLY.split(",").includes(name);
const besides = Promise.all([part("arcade") && arcade().catch((e) => report(false, "Arcade", e.message)), part("dawn") && dawn().catch((e) => report(false, "Hold Till Dawn", e.message))]);
await Promise.all(Array.from({ length: Number(process.env.JOBS ?? 6) }, async () => {
  for (let g; (g = queue.shift()); ) { const bad = await checkGame(g).catch((e) => e.message); report(!bad, g, bad + (process.env.TIMES ? ` ${((Date.now() - began) / 1000).toFixed(0)}s` : "")); }
}));

await besides;

// One visitor, all pages: choose once and every page follows, including after a reload.
if (part("site")) {
const errors = [], v = await open("/", errors, true);
for (const [l, home, room, puzzle, tag] of [["zh", "紙牌室", "紙牌室", "踩地雷", "zh-Hant"], ["ja", "カードルーム", "カードルーム", "マインスイーパ", "ja"]]) {
  await v.go("/");
  await v.run(choose(l));
  const text = "document.body.innerText";
  report((await v.run(text)).includes(home) && !(await v.run(LEFT)).length, `Homepage in ${l}`, (await v.run(LEFT)).join(" | "));
  await shoot(v, "home-" + l);
  await v.go("/puzzles/");
  report((await v.run(text)).includes(puzzle) && !(await v.run(LEFT)).length, `Puzzle list in ${l}`, (await v.run(LEFT)).join(" | "));
  await shoot(v, "list-" + l);
  const hits = async (q) => v.run(`(() => { const f = document.getElementById("find"); f.value = ${JSON.stringify(q)}; f.dispatchEvent(new Event("input")); return [...document.querySelectorAll(".tiles li:not([hidden])")].filter((e) => !e.closest("[hidden]")).length; })()`);
  report((await hits(puzzle)) === 1 && (await hits("mines")) >= 1, `Search in ${l}, by both names`);
  await v.go("/cards/");
  report((await v.run("document.querySelector('#app h1').textContent")) === room && (await v.run("document.documentElement.lang")) === tag && !(await v.run(LEFT)).length, `Card room in ${l}`, (await v.run(LEFT)).join(" | "));
  await v.go("/boards/");
  const game = l === "zh" ? "無限井字棋" : "無限三目並べ";
  report((await v.run(text)).includes(l === "zh" ? "井字棋" : "三目並べ") && !(await v.run(LEFT)).length, `Board games in ${l}`, (await v.run(LEFT)).join(" | "));
  for (const [id, name] of [["endless", game], ["matryoshka", l === "zh" ? "俄羅斯娃娃棋" : "マトリョーシカ"], ["ultimate", l === "zh" ? "終極井字棋" : "アルティメット三目並べ"], ["xiangqi", l === "zh" ? "象棋" : "シャンチー"], ["shogi", l === "zh" ? "日本將棋" : "将棋"], ["chess", l === "zh" ? "西洋棋" : "チェス"], ["banqi", "暗棋"], ["sea", l === "zh" ? "海戰棋" : "海戦ゲーム"], ["salvo", l === "zh" ? "齊射" : "一斉射撃"], ["powers", l === "zh" ? "艦艇技能" : "艦の特技"]]) {
    await v.go(`/boards/${id}/`);
    const menu = await v.run(LEFT);
    await v.run(`document.getElementById("local").click()`);
    report((await v.run("document.title")).includes(name) && !menu.length && !(await v.run(LEFT)).length, `${id} in ${l}`, [...menu, ...(await v.run(LEFT))].join(" | "));
    await shoot(v, id + "-" + l);
  }
  for (const [id, name] of [["daily", l === "zh" ? "每日棋題" : "今日の詰め問題"], ["review", l === "zh" ? "對局檢討" : "対局の振り返り"]]) {
    await v.go(`/boards/${id}/`);
    await v.waitFor(`document.querySelectorAll("#app > *").length > 2`, 5000);
    report((await v.run("document.title")).includes(name) && !(await v.run(LEFT)).length, `${id} in ${l}`, (await v.run(LEFT)).join(" | "));
    await shoot(v, id + "-" + l);
  }
  await v.go("/poker/");
  report((await v.run(text)).includes(l === "zh" ? "大老二" : "ビッグ2") && !(await v.run(LEFT)).length, `Poker games in ${l}`, (await v.run(LEFT)).join(" | "));
  for (const [id, name] of [["big2", l === "zh" ? "大老二" : "ビッグ2"], ["doudizhu", l === "zh" ? "鬥地主" : "闘地主"], ["safecrackers", l === "zh" ? "金庫神偷" : "金庫破り"], ["lastcard", l === "zh" ? "最後一張" : "ラストカード"]]) {
    await v.go(`/poker/${id}/`);
    await v.run(`document.getElementById("guide").open = true`);
    const menu = await v.run(LEFT);
    await v.run(`(document.getElementById("easy") ?? document.getElementById("begin")).click()`);
    report((await v.run("document.title")).includes(name) && !menu.length && !(await v.run(LEFT)).length, `${id} in ${l}`, [...menu, ...(await v.run(LEFT))].join(" | "));
    await shoot(v, id + "-" + l);
  }
  await v.go("/ghost/");
  await v.run(`document.getElementById("guide").open = true`);
  report((await v.run("document.title")).includes(l === "zh" ? "凌晨兩點的鬼魂" : "丑三つ時の幽霊") && !(await v.run(LEFT)).length, `The 2 A.M. Ghost in ${l}`, (await v.run(LEFT)).join(" | "));
  await shoot(v, "ghost-" + l);
  await v.go("/schnauzer/");
  const shown = [];
  for (const tab of ["classic", "daily", "race", "seek", "together"]) { await v.run(`document.getElementById("tab-${tab}").click(); document.querySelectorAll("details").forEach((d) => { d.open = true; })`); await new Promise((r) => setTimeout(r, 200)); shown.push(...(await v.run(LEFT))); }
  await v.run(`document.getElementById("tab-classic").click(); document.getElementById("begin").click()`); await new Promise((r) => setTimeout(r, 900)); shown.push(...(await v.run(LEFT)));
  report((await v.run("document.title")).includes(l === "zh" ? "雪納瑞躲貓貓" : "かくれシュナウザー") && !shown.length, `Sit. Stay. Hide. in ${l}`, [...new Set(shown)].join(" | "));
  await v.go("/party/rent/");
  const due = []; for (const tab of ["classic", "big", "sticky", "tower", "deal", "mercy", "duck"]) { await v.run(`document.getElementById("tab-${tab}").click(); document.querySelectorAll("details").forEach((d) => { d.open = true; })`); await new Promise((r) => setTimeout(r, 120)); due.push(...(await v.run(LEFT))); }
  await v.run(`document.getElementById("begin").click()`); await new Promise((r) => setTimeout(r, 1500)); due.push(...(await v.run(LEFT)));
  report((await v.run("document.title")).includes(l === "zh" ? "房租到期" : "家賃のお時間") && !due.length, `Rent Is Due in ${l}`, [...new Set(due)].join(" | "));
  await v.go("/party/"); report(!(await v.run(LEFT)).length, `Party games in ${l}`, (await v.run(LEFT)).join(" | "));
  await v.go("/party/house/");
  const told = []; for (const tab of ["classic", "teams", "house", "cup", "squares", "daily"]) { await v.run(`document.getElementById("tab-${tab}").click(); document.querySelectorAll("details").forEach((d) => { d.open = true; })`); await new Promise((r) => setTimeout(r, 120)); told.push(...(await v.run(LEFT))); }
  await v.run(`document.getElementById("tab-classic").click(); document.getElementById("begin").click()`); await new Promise((r) => setTimeout(r, 1500)); told.push(...(await v.run(LEFT)));
  report((await v.run("document.title")).includes(l === "zh" ? "豪宅大風吹" : "動く館の夜会") && !told.length, `The House Always Moves in ${l}`, [...new Set(told)].join(" | "));
  await shoot(v, "party-" + l);
  await v.go("/puzzles/doc/mines.html");
  report(await v.run(`!!document.getElementById("rules-local") && document.getElementById("lang").value === "${l}"`), `Manual says it is in English, in ${l}`);
}
report(!errors.length, "No script errors", errors.join(" | "));
}
console.log(`\n${problems} problem(s) in total`);
await browser.close();
process.exit(problems ? 1 : 0);
