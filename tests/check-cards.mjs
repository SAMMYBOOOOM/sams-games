// Plays the card game in real browser pages, one per player, by pressing the buttons on screen.
//   node tests/check-cards.mjs [https://sams-games.duckdns.org] [--players=3] [--game=deep] [--shots=FOLDER]
// The second player has movement on, and the others have it off to save time.
// Without an address it starts its own copy of the site and the room server.
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { attach } from "../card-server/server.mjs";
import { Rooms } from "../card-server/rooms.mjs";
import { serve } from "../scripts/serve.mjs";
import { giveUp, launch, sleep } from "./browser.mjs";

const args = process.argv.slice(2), option = (name) => args.find((a) => a.startsWith(`--${name}=`))?.split("=")[1];
const count = Number(option("players") ?? 3), shots = option("shots");
let base = args.find((a) => !a.startsWith("--"));
if (!base) {
  const local = await serve(join(import.meta.dirname, "../site"));
  attach(local.server, new Rooms());
  base = local.base;
}
giveUp(100);

const browser = await launch(), problems = [], pages = [];
const NAMES = ["Ann", "小明", "Bo", "Cy", "Dee", "Eli"];
const click = (selector) => `(() => { const e = document.querySelector(${JSON.stringify(selector)}); if (!e || e.disabled) return false; e.click(); return true; })()`;
const type = (id, text) => `(() => { document.getElementById("${id}").value = ${JSON.stringify(text)}; })()`;
const need = async (page, expression, what, ms = 8000) => { if (!(await page.waitFor(expression, ms))) throw new Error(`${page.name}: ${what}. Page says: ${(await page.run("document.getElementById('app').innerText")).slice(0, 300)}`); };
async function shoot(page, name) {
  if (!shots) return;
  const { data } = await page.s("Page.captureScreenshot", { format: "png" });
  writeFileSync(join(shots, `card-${name}.png`), Buffer.from(data, "base64"));
}
async function person(name, language, path) {
  const page = await browser.open((m) => {
    if (m.method === "Runtime.exceptionThrown") problems.push(`${name}: ${m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text}`);
  }, { separate: true });
  page.name = name;
  await page.s("Runtime.enable");
  await page.s("Page.enable");
  await page.s("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await page.s("Emulation.setTouchEmulationEnabled", { enabled: true });
  await page.s("Page.addScriptToEvaluateOnNewDocument", { source: `window.confirm = () => true; if (!localStorage.getItem("lang")) localStorage.setItem("lang", "${language}");
    if (!localStorage.getItem("cards.motion")) localStorage.setItem("cards.motion", "${name === NAMES[1] ? "fast" : "off"}");
    // Movement runs ten times faster than for a real player, so that a match takes seconds.
    const later = setTimeout, animate = Element.prototype.animate;
    window.setTimeout = (f, ms, ...rest) => later(f, ms / 10, ...rest);
    Element.prototype.animate = function (frames, o) { return animate.call(this, frames, { ...o, duration: o.duration / 10 }); };
    window.acted = 0; window.wrong = [];
    addEventListener("moved", ({ detail: { shown, real } }) => { acted++;
      const table = (g) => JSON.stringify([g.deck, g.spare, g.hand, g.players.map((p) => [p.cards, p.played, p.out, p.safe, !!p.shield, p.sane, p.mad].slice(0, real.result ? 5 : 7))]);
      if (table(shown) !== table(real)) wrong.push(table(shown) + " should be " + table(real) + " after " + JSON.stringify(real.log.slice(-4))); });` });
  await page.s("Page.navigate", { url: base + path });
  await need(page, `!!document.getElementById("name")`, "the start screen did not load");
  pages.push(page);
  return page;
}

try {
  // One person against computers, with a name from the dice
  const alone = await person("Alone", "zh", "/cards/");
  pages.pop();
  await alone.run(click("#dice"));
  const rolled = await alone.run(`document.getElementById("name").value`);
  await alone.run(click("#dice"));
  if (!rolled || rolled === await alone.run(`document.getElementById("name").value`)) problems.push("the dice gave no new name");
  await alone.run(click("#alone"));
  await need(alone, `document.querySelectorAll(".seat").length === 4 && !document.getElementById("start").disabled`, "the computers did not sit down");
  await alone.run(click("#level-hard"));
  await need(alone, `document.getElementById("level-hard").getAttribute("aria-checked") === "true"`, "the level was not taken");
  await shoot(alone, "0-computers");
  await alone.run(click("#start"));
  await need(alone, `!!document.querySelector(".mine.turn .hand button.card, #results")`, "the computers did not play", 30000);
  await alone.run(`[...document.querySelectorAll("#app .row button")].find((b) => b.textContent === "離開").click()`);
  await need(alone, `!!document.getElementById("name")`, "could not leave the computers");

  const host = await person(NAMES[0], "en", "/cards/");
  await shoot(host, "1-home");
  // Another visitor watches the open lobby while the host sets the room up.
  const visitor = await person("Visitor", "zh", "/cards/"), hostName = NAMES[0] + Math.floor(Math.random() * 1e6);
  pages.splice(pages.indexOf(visitor), 1);
  const listed = `[...document.querySelectorAll(".openrooms li")].find((e) => e.textContent.includes("${hostName}"))`;
  await host.run(type("name", hostName));
  await host.run(click(".two > div button"));
  await need(host, `!!document.getElementById("roomcode")`, "no room was created");
  const code = await host.run(`document.getElementById("roomcode").textContent`);
  await sleep(500);
  if (await visitor.run(`!!${listed}`)) problems.push("a private room was listed");
  await host.run(click("#open"));
  await need(visitor, `!!${listed}`, "the public room was not listed");
  await visitor.run(`${listed}.scrollIntoView()`);
  await shoot(visitor, "1-open-rooms-zh");
  await visitor.run(type("name", "Visitor"));
  await visitor.run(`${listed}.querySelector("button").click()`);
  await need(visitor, `!!document.getElementById("isopen")`, "could not join from the list");
  await visitor.run(`[...document.querySelectorAll("#app .row button")].find((b) => b.textContent === "離開").click()`);
  await need(visitor, `!!${listed}`, "the list did not come back after leaving");
  await host.run(click("#open"));
  await need(visitor, `!${listed}`, "the room stayed listed after being made private");
  await Promise.all(NAMES.slice(1, count).map(async (name, i) => {
    const p = await person(name, ["zh", "ja", "en"][i % 3], `/cards/#${code}`);
    await p.run(type("name", name));
    await p.run(click("form button"));
    await need(p, `!!document.getElementById("roomcode")`, "could not join");
  }));
  await need(host, `document.querySelectorAll(".seat").length === ${count}`, "not everyone appeared");
  await host.run(click("#themes button:nth-child(3)"));
  await need(pages[1], `document.body.dataset.game === "space"`, "the theme did not reach the others");
  await shoot(host, "2-lobby");
  await shoot(pages[1], "2-lobby-zh");
  // Set the order by dragging the last player to the top with a finger, then check everyone agrees.
  await host.run(click("#order-set"));
  await need(host, `!!document.querySelector(".handle")`, "the order could not be arranged");
  const order = `[...document.querySelectorAll(".seat strong")].map((e) => e.textContent).join()`;
  await host.s("Page.bringToFront");
  const last = (await host.run(order)).split(",").at(-1); // they joined at the same moment, in any order
  const [from, to] = await host.run(`(() => { const h = [...document.querySelectorAll(".handle")]; h[0].scrollIntoView({ block: "center" });
    return [h.at(-1), h[0]].map((e) => { const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }); })()`);
  await host.s("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [from] });
  for (let i = 1; i <= 12; i++) await host.s("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: from.x, y: from.y + ((to.y - 8 - from.y) * i) / 12 }] });
  await shoot(host, "2-order-dragging");
  await host.s("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  const wanted = await host.run(order);
  if (!wanted.startsWith(last + ",")) problems.push("dragging the last player to the top gave " + wanted);
  await need(pages[1], `${order} === ${JSON.stringify(wanted)}`, "the new order did not reach the others");
  await shoot(pages[1], "2-order-zh");
  // The language menu must translate the page at once.
  const start = `document.getElementById("start").textContent`, words = [];
  for (const l of ["ja", "zh", "en"]) words.push(await host.run(`(() => { const m = document.getElementById("lang"); m.value = "${l}"; m.dispatchEvent(new Event("change")); return ${start} + document.documentElement.lang; })()`));
  if (words.join() !== "ゲームを始めるja,開始遊戲zh-Hant,Start the gameen") problems.push("the language menu gave " + words);
  await host.run(click(`#themes button:nth-child(${option("theme") ?? 1})`));
  if (option("game")) {
    await host.run(click("#kind-" + option("game")));
    await need(pages[1], `document.body.dataset.game === ${JSON.stringify(option("game"))}`, "the choice of game did not reach the others");
  }
  await host.run(click("#start"));
  await Promise.all(pages.map((p) => need(p, `!!document.querySelector(".hand .card")`, "the game did not start")));
  const around = `[...document.querySelectorAll(".place")].sort((a, b) => a.dataset.seat - b.dataset.seat).map((e) => e.querySelector("strong").textContent).join()`;
  if ((await host.run(around)) !== wanted) problems.push("the game did not keep the host's order");

  let shownPlay = false, shownGuess = false, reloaded = false, rounds = 0;
  for (let move = 0; ; ) {
    if (move > 400) throw new Error("the match did not finish");
    const state = await Promise.all(pages.map((p) => p.run(`({ over: !!document.getElementById("results"), next: !!document.getElementById("next"), champion: !!document.querySelector("#results h1"), turn: !!document.querySelector(".mine.turn .hand button.card, #dealing"), garbled: /\\[object|undefined|NaN|\\{\\d\\}/.test(document.getElementById("app").innerText), wide: document.documentElement.scrollWidth - 390 })`)));
    for (const [i, s] of state.entries()) if (s.wide > 0 && !problems.some((t) => t.includes("wide"))) problems.push(`${NAMES[i]}: page is ${s.wide}px too wide`);
    if (state.some((s) => s.garbled)) throw new Error("garbled text on screen");
    if (state.every((s) => s.champion)) break;
    if (state.every((s) => s.over)) {
      if (!rounds++) { await shoot(host, "5-results"); await shoot(pages[1], "5-results-zh"); if (pages[2]) await shoot(pages[2], "5-results-ja"); }
      await host.run(click("#next"));
      await sleep(80);
      continue;
    }
    const at = state.findIndex((s) => s.turn);
    if (at < 0) { await sleep(50); continue; }
    const p = pages[at];
    if (!reloaded && move > 2 && !(await p.run(`!!document.getElementById("dealing")`))) { // refresh in the middle of a turn: the same cards must come back
      reloaded = true;
      const cards = `[...document.querySelectorAll(".hand .rank")].map((e) => e.textContent).join()`, before = await p.run(cards);
      await p.s("Page.reload");
      await sleep(300);
      await need(p, `!!document.querySelector(".hand button.card")`, "did not get back in after a refresh");
      const after = await p.run(cards);
      if (after !== before) problems.push(`refresh changed the hand from ${before} to ${after}`);
    }
    if (!shownPlay) { await shoot(p, "3-turn"); shownPlay = true; }
    // Pick a random card, then a random player and guess where asked.
    const guessing = await p.run(`(() => { const any = (q) => { const a = [...document.querySelectorAll(q)].filter((e) => !e.disabled); return a[Math.floor(Math.random() * a.length)]; };
      if (document.getElementById("dealing")) { any("#dealing button").click(); any("#dealing button").click(); return false; }
      any(".hand button.card")?.click(); [...document.querySelectorAll(".sides button")].at(Math.random() < 0.8 ? 1 : 0)?.click(); any("#action .people button")?.click(); any("#guesses button")?.click(); return !!document.getElementById("guesses"); })()`);
    if (guessing && !shownGuess) { await shoot(p, "4-guess" + (at % 2 ? "-zh" : "")); shownGuess = true; }
    if (!(await p.run(click("#confirm")))) throw new Error("the play button was not ready");
    move++;
    await p.waitFor(`!document.querySelector("#confirm")`, 3000);
  }
  await shoot(host, "6-champion");
  let acted = 0;
  for (const p of pages) { acted += await p.run("acted"); for (const w of await p.run("wrong")) problems.push(`${p.name} was shown ${w}`); }
  if (!acted) problems.push("nothing moved for the player with movement on");
  if (await pages[1].run(`document.querySelectorAll(".flying, .arrow").length`)) problems.push("a flying card or arrow was left behind");
  if (shots) for (const p of pages) { await p.run(`document.getElementById("guide").open = true; document.getElementById("guide").scrollIntoView()`); await shoot(p, "7-rules-" + p.name); }
  await host.run(click("#results .row button:nth-child(2)"));
  await need(pages[1], `!!document.getElementById("roomcode")`, "did not return to the lobby");
  // Leave through the page, so no room is left behind on the live server.
  for (const p of pages) { await p.run(click(".panel.row .row button:nth-child(2)")); await need(p, `!!document.getElementById("name")`, "could not leave"); }
  console.log(`Room ${code}: ${count} players, ${rounds} rounds before the last, ${acted} moves acted out, refresh ${reloaded ? "kept the hand" : "not tested"}`);
} catch (e) {
  problems.push(e.message);
}
for (const p of problems) console.log("FAIL  " + p);
console.log(problems.length ? "" : `PASS  ${option("game") ?? "classic"}: ${count} players finished a match`);
await browser.close();
process.exit(problems.length ? 1 : 0);
