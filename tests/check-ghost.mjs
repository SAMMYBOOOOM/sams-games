// Plays The 2 A.M. Ghost in real browser pages: the menus, tonight's case, as an investigator on a phone, as the
// ghost on a PC, every strange event, and online with an accomplice. Above all, it checks that nobody's page is
// sent the answers.
//   node tests/check-ghost.mjs [https://sams-games.duckdns.org] [--shots=FOLDER]
//   ONLY=menus, daily, investigator, ghost, events (local only) or online runs a part. They can run side by side.
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { GhostRooms } from "../card-server/ghost.mjs";
import { attach } from "../card-server/server.mjs";
import { serve } from "../scripts/serve.mjs";
import { EVENTS } from "../site/ghost/rules.js";
import { TEXT } from "../site/ghost/words.js";
import { launch, sleep } from "./browser.mjs";

const args = process.argv.slice(2), shots = args.find((a) => a.startsWith("--shots="))?.slice(8), only = process.env.ONLY;
let base = args.find((a) => !a.startsWith("--")), rooms = null;
if (!base) {
  const local = await serve(join(import.meta.dirname, "../site"), 0);
  attach(local.server, { "/ghost/ws": (rooms = new GhostRooms({ times: { ghost: 150, computer: 100, talk: 300 } })) });
  base = local.base;
}
const limit = rooms ? 110 : 170; // seconds. Live, the computers take their normal time to think
setTimeout(() => { console.log(`FAIL  gave up after ${limit} seconds`); process.exit(1); }, limit * 1000).unref();
const browser = await launch(["--lang=en-US"]), problems = [];
const expect = (ok, what, more = "") => { console.log(`${ok ? "PASS" : "FAIL"}  ${what}${ok ? "" : ` ${more}`}`); if (!ok) problems.push(what); };
// Keeps what the page is sent, and looks for anything it shouldn't have. step() does one thing by pressing what is on the page.
const START = (lang) => `window.confirm = () => true; if (!localStorage.getItem("lang")) localStorage.setItem("lang", "${lang}"); window.heard = []; addEventListener("sound", (e) => heard.push(e.detail));
  { const on = Object.getOwnPropertyDescriptor(WebSocket.prototype, "onmessage"); Object.defineProperty(WebSocket.prototype, "onmessage", { set(f) { on.set.call(this, (e) => { const m = JSON.parse(e.data); if (m.t === "room") { window.room = m; const g = m.game; if (g && g.you !== 0 && g.phase !== "done" && (g.secret || g.hand || g.meant || (!g.forge && JSON.stringify([g.dreams, g.album]).includes("forged")))) window.leaked = true; } f(e); }); } }); }
  window.step = (want) => {
    const g = window.room?.game, q = (s) => [...document.querySelectorAll(s)], any = (l) => l[Math.floor(Math.random() * l.length)], press = (s) => { const b = document.querySelector(s); if (b && !b.disabled) b.click(); return !!b; };
    if (!g || g.phase === "done") return;
    if (g.phase === "result") return press("#go");
    if (g.phase === "accuse") return any(q("[data-accuse]:not([disabled])"))?.click();
    if (g.phase === "vote") return any(q("[data-vote]:not([disabled])"))?.click();
    if (g.phase === "final") { if (g.you) return; any(q("[data-group]")).click(); while (q(".hand .pic[aria-pressed=true]").length < 3) q(".hand .pic[aria-pressed=false]")[0].click(); return press("#show"); }
    if (g.you === 0) { const p = q(".hand .pic[aria-pressed=false]"); if (!document.getElementById("send")) return; any(p).click(); return press("#send"); }
    const me = g.you - 1, s = g.stage[me];
    if (s > 2 || g.ready[me] || g.crossing || !g.dreams[me].length || !g.sent[me]) return;
    const free = q(".cards button.face[aria-pressed=false]");
    for (let more = (g.event === "candles" ? 2 : 1) - g.guess[me].length; more > 0 && free.length; more--) free.splice(Math.floor(Math.random() * free.length), 1)[0].click(); // it shows once the server answers
  };`;
async function person(name, { lang = "en", w = 393, h = 760, theme = "night", path = "/ghost/" } = {}) {
  const p = await browser.open((m) => { if (m.method === "Runtime.exceptionThrown") { problems.push(name); console.log(`FAIL  ${name}: ${m.params.exceptionDetails.exception?.description}`); } }, { separate: true });
  await p.s("Runtime.enable"); await p.s("Page.enable");
  await p.s("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: w < 900 ? 2.625 : 1, mobile: w < 900 });
  await p.s("Emulation.setTouchEmulationEnabled", { enabled: w < 900 });
  await p.s("Page.addScriptToEvaluateOnNewDocument", { source: START(lang) + `if (!localStorage.getItem("theme")) localStorage.setItem("theme", "${theme}");` });
  await p.s("Page.navigate", { url: base + path });
  if (!(await p.waitFor(`!!document.getElementById("begin")`, 15000))) throw new Error(name + ": the page did not load");
  p.click = (sel) => p.run(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e || e.disabled) return false; e.click(); return true; })()`);
  p.count = (sel) => p.run(`document.querySelectorAll(${JSON.stringify(sel)}).length`);
  p.text = (sel) => p.run(`document.querySelector(${JSON.stringify(sel)})?.textContent ?? ""`);
  p.wide = () => p.run("document.documentElement.scrollWidth - document.documentElement.clientWidth");
  p.drawn = (sel) => p.waitFor(`(() => { const l = [...document.querySelectorAll(${JSON.stringify(sel)})]; return l.length > 0 && l.every((i) => i.complete && i.naturalWidth > 0); })()`, 15000);
  p.size = (width, height) => p.s("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: width < 900 ? 2.625 : 1, mobile: width < 900 });
  // A real finger on the middle of something
  p.tap = async (sel, dx = 0.5, dy = 0.5) => { const r = await p.run(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); e.scrollIntoView({ block: "center" }); const r = e.getBoundingClientRect(); return [r.x + r.width * ${dx}, r.y + r.height * ${dy}]; })()`); await p.s("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: r[0], y: r[1] }] }); await sleep(40); await p.s("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }); await sleep(80); };
  // Words still in English on a Chinese or Japanese page
  p.english = () => p.run(`(() => { const out = new Set(), walk = document.createTreeWalker(document.querySelector("main"), 4); for (let n; (n = walk.nextNode()); ) if (!n.parentElement.closest("script, style") && /[A-Za-z]{2,}/.test(n.data.replace(/Sam's Games|Mysterium|Libellud|Oleksandr Nevskiy|Oleg Sidorenko|Art Institute of Chicago|Pearson Scott Foresman|Wikimedia Commons/g, ""))) out.add(n.data.trim().slice(0, 60)); return [...out].join(" | "); })()`);
  p.shoot = async (n) => { if (shots) writeFileSync(join(shots, `ghost-${n}.png`), Buffer.from((await p.s("Page.captureScreenshot", { format: "png" })).data, "base64")); };
  return p;
}
const over = `window.room?.game?.phase === "done" && !!document.querySelector(".verdict")`;
async function playOn(people, seconds) { for (const end = Date.now() + seconds * 1000; Date.now() < end; await sleep(rooms ? 30 : 150)) { if (await people[0].run(over)) return true; for (const p of people) { await p.run("step()"); await p.click("#ready.main"); } } return false; }

const SIZES = [[393, 760], [360, 640], [800, 360], [1366, 768]];
async function menus() {
  const p = await person("menus");
  const wide = [];
  for (const lang of ["en", "zh", "ja"]) for (const theme of ["night", "day"]) {
    await p.run(`localStorage.setItem("lang", "${lang}"); localStorage.setItem("theme", "${theme}"); document.querySelector("select").value; 0`);
    await p.s("Page.reload"); await p.waitFor(`!!document.getElementById("begin")`);
    for (const [w, h] of SIZES) { await p.size(w, h); await sleep(60); if ((await p.wide()) > 0) wide.push(`${lang} ${w}`); }
    await p.run(`document.getElementById("guide").open = true`);
    await p.size(393, 760); await sleep(60);
    if ((await p.wide()) > 0) wide.push(`${lang} guide`);
    const guide = await p.text("#guide"), title = await p.text("h1");
    expect(title.length > 4 && guide.includes("Mysterium") && guide.includes("Libellud") && guide.includes(TEXT[lang].events.fog[0]), `${lang}, ${theme}: the menu, the rules and the credit to the original`);
    await p.shoot(`menu-${lang}-${theme}`);
  }
  expect(!wide.length, "the menu fits every screen in every language", wide.join());
  expect(await p.drawn(".teasers img"), "tonight's pictures load");
  await p.click('[data-choice="mode:accomplice"]');
  expect((await p.count('[data-choice="size:2"]')) === 0 && (await p.count('[data-choice="size:7"]')) === 1, "the accomplice needs at least four");
}
async function daily() {
  const p = await person("tonight's case", { lang: "zh" });
  await p.click("#daily");
  expect(await p.waitFor(`document.querySelectorAll("#dreams .pic").length > 0`, 20000), "tonight's case opens, and the ghost sends dreams");
  const first = await p.run("JSON.stringify([room.game.board, room.game.dreams])");
  const q = await person("someone else", { lang: "ja" });
  await q.click("#daily");
  await q.waitFor(`document.querySelectorAll("#dreams .pic").length > 0`, 20000);
  expect((await q.run("JSON.stringify([room.game.board, room.game.dreams])")) === first, "someone else gets the very same case and dreams");
  expect(await playOn([p], 120), "tonight's case can be played to the end");
  expect((await p.run(`!!localStorage.getItem("ghost.day." + room.game.night)`)) && (await p.count("#shareresult")) === 1, "the result is remembered and can be shared");
  expect((await p.count(".album figcaption")) > 0, "afterwards, it says what the pictures meant");
  await p.click("#leave");
  await p.waitFor(`!!document.getElementById("daily")`);
  expect((await p.text(".tonight")).includes("👻"), "the menu shows tonight's result");
  await p.shoot("daily-done-zh");
}
async function investigator() {
  const p = await person("investigator", { lang: "zh" });
  await p.click('[data-choice="as:investigator"]'); await p.click('[data-choice="size:4"]'); await p.click("#begin");
  expect(await p.waitFor(`document.querySelectorAll("#dreams .pic").length > 0`, 25000), "phone: a game starts by itself, and dreams arrive");
  expect((await p.drawn("#dreams img")) && (await p.drawn(".cards img")), "phone: every picture loads");
  expect((await p.wide()) <= 0, "phone: the table fits");
  await p.shoot("investigator-zh");
  await p.tap("#dreams .pic");
  expect(await p.waitFor(`!!document.querySelector("#big")`, 3000), "phone: a tap makes a dream large");
  await p.tap("#big", 0.3, 0.4);
  expect(await p.waitFor(`!!document.querySelector("#big .mark")`, 4000), "phone: a tap on it points at that place");
  const mark = await p.run(`(() => { const m = Object.values(room.game.marks)[0]; return m && Math.abs(m.x - 0.3) < 0.03 && Math.abs(m.y - 0.4) < 0.03; })()`);
  expect(mark, "phone: the mark is where the finger was");
  await p.shoot("pointing-zh");
  await p.click(".close");
  const left = [await p.english()];
  for (const t of ["line", "word"]) { await p.click("#talk"); await p.click(`[data-tab=${t}]`); left.push(await p.english()); await p.click(".close"); }
  await p.click("#talk"); await p.click("[data-tab=line]"); await p.click(".close");
  expect(!left.some(Boolean), "phone: everything is in Chinese, every sentence and word too", left.join());
  const said = async (n) => p.waitFor(`room.game.talk.filter((m) => m.p === room.game.you && m.point === undefined).length >= ${n}`, 4000);
  await p.click("#talk"); await p.shoot("talk-zh"); await p.click("[data-line]"); const a = await said(1);
  await p.click("#talk"); await p.click("[data-tab=emoji]"); await p.click("[data-emoji]"); const b = await said(2);
  await p.click("#talk"); await p.click("[data-tab=word]"); await p.click('[data-word="not"]'); await p.click('[data-word="sea"]'); await p.click("#saysend"); const c = await said(3);
  expect(a && b && c, "phone: a sentence, an emoji and words put together are sent", [a, b, c].join());
  await p.click("#talk");
  expect((await p.text(".log")).includes(TEXT.zh.join_.not), "phone: they are shown in the reader's language");
  await p.click(".close");
  await p.size(360, 640); expect((await p.wide()) <= 0, "a small phone: the table fits"); await p.shoot("investigator-small");
  await p.size(800, 360); expect((await p.wide()) <= 0, "a phone on its side: the table fits"); await p.shoot("investigator-side"); await p.size(393, 760);
  expect(await playOn([p], 120), "phone: the game can be played to the end"); // 17 live games took 39 to 83 seconds
  await p.shoot("over-zh");
  expect(!(await p.english()), "phone: the ending is in Chinese", await p.english());
  expect((await p.wide()) <= 0 && (await p.count(".album .page")) > 0, "phone: the ending has the album of dreams");
  expect(await p.run("heard.includes('toll') || heard.includes('dream')"), "phone: sounds are played");
  expect(!(await p.run("window.leaked")), "phone: the page was never sent the answers");
  await p.click("#again");
  expect(await p.waitFor(`room.game.phase === "play" && room.game.round === 1`, 8000), "phone: another game starts");
}
async function ghost() {
  const p = await person("ghost", { lang: "en", w: 1366, h: 768 });
  await p.click('[data-choice="as:ghost"]'); await p.click('[data-choice="size:4"]'); await p.click('[data-choice="level:normal"]'); await p.click("#begin");
  expect(await p.waitFor(`document.querySelectorAll(".hand .pic").length === 7`, 15000), "PC: as the ghost, there are seven pictures");
  expect((await p.drawn(".hand img")) && (await p.wide()) <= 0, "PC: they load, and the table fits");
  expect((await p.count(".card.right")) === 1, "PC: the ghost sees the answer");
  const fits = await p.run(`[...document.querySelectorAll(".cards .card")].every((e) => e.getBoundingClientRect().bottom <= document.querySelector(".foot").getBoundingClientRect().top + 1)`);
  expect(fits, "PC: every card is above the bar without scrolling");
  await p.shoot("ghost-en");
  const before = await p.run("JSON.stringify(room.game.hand)");
  await p.click(".hand .pic"); await p.click("#swap");
  expect(await p.waitFor(`JSON.stringify(room.game.hand) !== ${JSON.stringify(before)}`, 4000), "PC: a picture can be swapped");
  await p.click(".hand .zoom"); await p.click("#glow");
  await p.run(`(() => { const e = document.getElementById("big"), r = e.getBoundingClientRect(); e.dispatchEvent(new MouseEvent("click", { bubbles: true, clientX: r.x + r.width * 0.7, clientY: r.y + r.height * 0.2 })); })()`);
  expect((await p.count("#big .glow")) === 1, "PC: a spot glows"); await p.shoot("glow-en");
  await p.run(`document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })); window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })); 0`);
  await p.click("#send");
  expect(await p.waitFor("room.game.dreams.flat().some((d) => d.glow)", 4000), "PC: the glow is sent with the dream");
  expect((await p.count("[data-line]")) === 0, "PC: the ghost cannot talk");
  expect(await playOn([p], 120), "PC: the ghost's game can be played to the end");
  await p.shoot("ghost-over-en");
}
async function events() {
  if (!rooms) return;
  const p = await person("events", { lang: "ja", w: 360, h: 640, theme: "day" });
  await p.click('[data-choice="mode:restless"]'); await p.click('[data-choice="as:investigator"]'); await p.click('[data-choice="size:3"]'); await p.click("#begin");
  await p.waitFor(`document.querySelectorAll("#dreams .pic").length > 0`, 15000);
  const code = await p.run("room.code"), room = rooms.rooms.get(code), me = (await p.run("room.game.you")) - 1;
  const missing = [];
  for (const e of EVENTS) {
    const g = room.match.state;
    g.event = e; g.held = null;
    for (const d of g.dreams[me]) { delete d.look; if (["fog", "upside", "grey", "keyhole"].includes(e)) d.look = e; }
    rooms.update(room);
    if (!(await p.waitFor(`document.querySelector(".event")?.dataset.event === "${e}"`, 3000)) || !(await p.text(".event")).includes(TEXT.ja.events[e][1])) missing.push(e);
    if (["fog", "upside", "grey", "keyhole"].includes(e)) { if (!(await p.count(`.look-${e}`))) missing.push(e + " look"); await sleep(1200); await p.shoot("event-" + e); }
    if ((await p.wide()) > 0) missing.push(e + " too wide");
    if (await p.english()) missing.push(e + ": " + (await p.english()));
  }
  expect(!missing.length, "every strange event is explained, and changes the pictures", missing.join());
}
async function online() {
  const a = await person("host", { lang: "en", w: 1366, h: 768 }), b = await person("guest", { lang: "zh" }), c = await person("guest 2", { lang: "ja", w: 360, h: 640 });
  const name = (p, n) => p.run(`document.getElementById("name").value = "${n}"`);
  await name(a, "Ann"); await name(b, "小明"); await name(c, "Chi");
  await a.click('[data-choice="mode:accomplice"]'); await a.click('[data-choice="size:5"]'); await name(a, "Ann"); await a.click("#create");
  expect(await a.waitFor(`!!document.getElementById("roomcode")`, 15000), "online: a room opens");
  const code = await a.text("#roomcode");
  await b.run(`document.getElementById("code").value = "${code}"; document.getElementById("joinform").requestSubmit(); 0`);
  await b.waitFor(`!!document.getElementById("roomcode")`, 15000);
  await a.run(`document.querySelector("#app input[type=checkbox]:not(#timed)").click()`);
  expect(await c.waitFor(`[...document.querySelectorAll("#app button")].some((e) => e.textContent && e.closest("li, .room"))`, 15000), "online: a public room is in the list");
  await c.run(`[...document.querySelectorAll("#app button")].find((e) => e.closest("li, .room")).click()`);
  expect(await a.waitFor("room.seats.length === 3", 15000), "online: three players, one of them from the open list");
  await a.shoot("waiting-en");
  await b.click(`[data-choice="level:hard"]`);
  expect((await a.run("room.options.level")) !== "hard", "online: only the host changes the settings");
  await a.click("#start");
  const all = [a, b, c];
  for (const p of all) await p.waitFor("room.game?.phase === 'play'", 10000);
  expect((await a.run("room.game.people.length")) === 5 && (await a.run("room.game.people.filter((x) => x.bot).length")) === 2, "online: computers take the two empty seats");
  const talkers = []; for (const p of all) if (await p.run("room.game.you > 0")) talkers.push(p);
  const t = talkers[0], other = all.find((p) => p !== t);
  if ((await t.count("#talk")) > 0) await t.click("#talk");
  await t.click('[data-line="agree"]');
  const lang = await other.run(`localStorage.getItem("lang")`);
  if ((await other.count("#talk")) > 0) { await other.waitFor("room.game.talk.length > 0", 5000); await other.click("#talk"); }
  expect(await other.waitFor(`(document.querySelector(".log")?.textContent ?? "").includes(${JSON.stringify(TEXT[lang].lines.agree)})`, 6000), "online: a sentence is read in the other player's own language");
  await other.click(".close");
  await b.s("Page.reload");
  expect(await b.waitFor("window.room?.game?.phase === 'play'", 15000), "online: a reloaded page comes back to its seat");
  expect(await playOn(all, rooms ? 50 : 120), "online: the whole game, with the accusation and the vote");
  for (const p of all) await p.waitFor(over, 5000);
  const ends = await Promise.all(all.map((p) => p.run("JSON.stringify(room.game.over)")));
  expect(new Set(ends).size === 1, "online: everyone sees the same ending");
  expect(!(await Promise.all(all.map((p) => p.run("!!window.leaked")))).some(Boolean), "online: no page was ever sent the answers");
  await c.shoot("online-over-ja");
}
const parts = { menus, daily, investigator, ghost, events, online };
for (const [name, go] of Object.entries(parts)) if (!only || only.split(",").includes(name)) await go().catch((e) => expect(false, name, e.stack));
console.log(problems.length ? `\n${problems.length} problem(s)` : "\nEverything works.");
process.exit(problems.length ? 1 : 0);
