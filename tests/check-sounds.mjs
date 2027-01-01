// Checks the sounds: that each one really makes a noise, that the games play the right ones, and that one
// switch covers the whole site. It can't say whether they sound nice.
//   node tests/check-sounds.mjs [https://sams-games.duckdns.org]
import { join } from "node:path";
import { Rooms } from "../card-server/rooms.mjs";
import { attach } from "../card-server/server.mjs";
import { serve } from "../scripts/serve.mjs";
import { launch, sleep } from "./browser.mjs";

let base = process.argv.slice(2).find((a) => !a.startsWith("--"));
if (!base) {
  const local = await serve(join(import.meta.dirname, "../site"), 0);
  attach(local.server, { "/cards/ws": new Rooms() });
  base = local.base;
}
setTimeout(() => { console.log("FAIL  gave up after 75 seconds"); process.exit(1); }, 75000).unref();
const browser = await launch(["--lang=en-US", "--mute-audio", "--autoplay-policy=no-user-gesture-required"]), problems = [];
const expect = (ok, what) => { console.log(`${ok ? "PASS" : "FAIL"}  ${what}`); if (!ok) problems.push(what); };
// Everything played is listed in "heard", and "meter" measures what comes out.
const LISTEN = `window.confirm = () => true; window.heard = []; addEventListener("sound", (e) => heard.push(e.detail));
  { const make = BaseAudioContext.prototype.createDynamicsCompressor; BaseAudioContext.prototype.createDynamicsCompressor = function () { const n = make.call(this); window.meter = this.createAnalyser(); meter.fftSize = 32768; n.connect(meter); return n; }; }`;
async function person(name, path, ready) {
  const p = await browser.open((m) => { if (m.method === "Runtime.exceptionThrown") problems.push(`${name}: ${m.params.exceptionDetails.exception?.description}`); }, { separate: true });
  await p.s("Runtime.enable"); await p.s("Page.enable");
  await p.s("Emulation.setDeviceMetricsOverride", { width: 360, height: 760, deviceScaleFactor: 2.625, mobile: true });
  await p.s("Page.addScriptToEvaluateOnNewDocument", { source: LISTEN });
  p.go = async (to, until) => { await p.s("Page.navigate", { url: base + to }); if (!(await p.waitFor(`document.readyState === "complete" && !!(${until})`, 10000))) throw new Error(`${name}: ${to} did not load`); };
  p.click = async () => { for (const type of ["mousePressed", "mouseReleased"]) await p.s("Input.dispatchMouseEvent", { type, x: 3, y: 300, button: "left", clickCount: 1 }); }; // browsers want one before any sound
  p.press = (id) => p.run(`document.getElementById("${id}").click()`);
  p.heard = (name, ms = 6000) => p.waitFor(`heard.includes("${name}")`, ms);
  await p.go(path, ready);
  await p.click();
  return p;
}
// There are too many for one page in the time there is, so two pages do half each.
async function noises() {
  const halves = await Promise.all([0, 1].map(half)), quiet = halves.flatMap((x) => x.quiet), all = halves[0].all;
  expect(all === 73 && halves[0].n + halves[1].n === all && !quiet.length, `all ${all} sounds make a noise ${quiet}`);
}
async function half(which) {
  const p = await person("Noises", "/boards/", "window.Sound");
  const quiet = [], all = await p.run("Sound.names"), names = all.filter((_, i) => i % 2 === which);
  for (const n of names) {
    let loud = 0;
    for (let go = 0; go < 2 && !(loud > 0.05); go++) { // on a busy PC one is silent now and then, so it gets a second chance
      const clock = () => p.run("window.meter?.context.currentTime ?? 0"), before = await clock();
      await p.run(`Sound.play("${n}")`);
      for (let i = 0; i < 12 && !(loud > 0.05); i++) { // the first one waits for the browser to start its audio
        await sleep(100);
        loud = await p.run(`(() => { const x = new Float32Array(meter.fftSize); meter.getFloatTimeDomainData(x); return Math.max(...x.map(Math.abs)); })()`);
      }
      if (!(loud > 0.05)) console.log(`note  ${n} was silent, while the audio clock moved ${((await clock()) - before).toFixed(2)} s`);
    }
    if (!(loud > 0.05)) quiet.push(`${n} ${loud}`);
    await sleep(n === "sink" ? 1900 : 900);
  }
  return { quiet, all: all.length, n: names.length };
}
async function oneSwitch() {
  const p = await person("Switch", "/", `document.getElementById("sound")`);
  const label = () => p.run(`document.getElementById("sound").getAttribute("aria-label")`), wide = () => p.run("document.documentElement.scrollWidth - innerWidth");
  expect((await label()) === "Turn sound off", "sound is on at first");
  await p.press("sound");
  for (const path of ["/cards/", "/boards/", "/boards/endless/", "/boards/daily/", "/poker/", "/poker/lastcard/", "/arcade/", "/arcade/rowdy/", "/arcade/dawn/"]) {
    await p.go(path, `document.getElementById("sound")`);
    const fits = (await wide()) <= 0 && (await p.run(`[...document.querySelectorAll(".bar-buttons > *")].every((b) => b.getBoundingClientRect().right <= innerWidth)`));
    if ((await label()) !== "Turn sound on" || !fits) expect(false, `${path}: the switch is off here too, and fits`);
  }
  await p.go("/boards/endless/", `document.getElementById("local")`);
  await p.press("local"); await p.run(`document.querySelector(".board button").click()`); await sleep(300);
  expect((await p.run("heard.length")) === 0, "switched off on the home page, every other page stays silent");
  await p.press("sound");
  await p.run(`document.querySelectorAll(".board button")[1].click()`);
  expect(await p.heard("pen", 1000), "switched on again in the middle of a game, it is heard");
  await p.run(`I18N.set("zh")`); await sleep(100);
  expect((await label()) === "關閉音效", "the switch is translated");
  await p.go("/puzzles/", `document.querySelector(".tiles")`);
  expect(!(await p.run(`!!document.getElementById("sound")`)), "the puzzles have no sound, and no switch");
}
async function boards() {
  const p = await person("Boards", "/boards/endless/", `document.getElementById("local")`);
  await p.press("local"); await sleep(200);
  expect((await p.run("heard.length")) === 0, "starting a board game makes no noise");
  for (const c of [0, 3, 1, 4, 2]) { await p.run(`document.querySelectorAll(".board button")[${c}].click()`); await sleep(60); }
  expect((await p.heard("pen")) && (await p.heard("win")), "Endless: pen marks, and a win");
  await p.go("/boards/matryoshka/", `document.getElementById("easy")`); await p.press("easy");
  await p.run(`{ const b = [...document.querySelectorAll(".game button")]; window.tries = 0; window.t = setInterval(() => { const all = [...document.querySelectorAll(".game button[aria-disabled=false]")]; all[Math.floor(Math.random() * all.length)]?.click(); }, 60); }`);
  expect(await p.heard("doll"), "Matryoshka: a doll put down");
  for (const [game, name, seconds] of [["chess", "wood", 25], ["xiangqi", "stone", 0], ["shogi", "wood", 0], ["banqi", "stone", 0]]) {
    await p.go(`/boards/${game}/`, `document.getElementById("local")`); await p.press("local");
    await p.run(`window.t = setInterval(() => { const can = [...document.querySelectorAll(".chess .can, .banqi .can")], all = can.length ? can : [...document.querySelectorAll(".game .chess button[aria-disabled=false], .game .banqi button[aria-disabled=false]")]; const ask = document.querySelector(".ask button"); (ask ?? all[Math.floor(Math.random() * all.length)])?.click(); }, 15)`);
    expect(await p.heard(name), `${game}: a move sounds like ${name}`);
    if (seconds) expect((await p.heard("take", seconds * 1000)) && (await p.heard("check", seconds * 1000)), `${game}: a capture and a check`);
  }
}
async function poker() {
  const p = await person("Poker", "/poker/big2/", `document.getElementById("easy")`);
  await p.press("easy");
  await p.run(`window.t = setInterval(() => { const on = (id) => { const b = document.getElementById(id); return b && !b.disabled ? b : null; }; if (on("hint")) { on("hint").click(); on("play")?.click(); } else on("pass")?.click(); }, 200)`);
  expect((await p.heard("deal")) && (await p.heard("card", 12000)), "Big 2: the deal, and cards played");
  await p.go("/poker/safecrackers/", `document.getElementById("begin")`); await p.press("begin");
  await p.run(`document.querySelector(".pool button")?.click()`);
  expect(await p.heard("chip"), "Safecrackers: a chip taken");
  await p.go("/poker/lastcard/", `document.getElementById("begin")`); await p.press("begin");
  await p.run(`window.t = setInterval(() => { const q = (s) => document.querySelector(s); (q(".picker .options button") ?? q(".mine .can") ?? q("#draw:not(:disabled), #keep"))?.click(); }, 150)`);
  expect(await p.heard("card", 15000), "Last Card: a card played");
  await p.run(`(async () => { const { effects } = await import("/poker/lastcard/effects.js"); heard.length = 0; clearInterval(t); document.getElementById("leave").click();
    window.fx = effects({ T: (k) => k, nameOf: () => "x" }); window.show = (list, speed = 1) => fx.play({ fx: { id: 1, list }, people: [{}, {}], out: [false, false] }, speed); show([{ t: "skip", to: [1] }, { t: "reverse", dir: 1 }, { t: "colour", colour: 1 }, { t: "plus", n: 2, to: 1 }], 0.5); })()`);
  await p.heard("plus");
  expect((await p.run("heard.join()")) === "skip,reverse,wild,plus", "Last Card: each effect has its own sound, in order");
  await p.waitFor("fx.left() === 0", 5000);
  await p.run(`heard.length = 0; show([{ t: "plus", n: 2, to: 1 }, { t: "take", n: 2, to: 1 }], 0)`);
  await p.heard("plus");
  const off = await p.run("heard.join()");
  expect(off === "plus", `Last Card: with the effects off, it is still heard (${off})`);
}
async function cards() {
  const ready = `document.getElementById("name")`, [a, b] = await Promise.all([person("Ann", "/cards/", ready), person("Bob", "/cards/", ready)]);
  await a.run(`document.getElementById("name").value = "Ann"; [...document.querySelectorAll(".two > div button")].at(-1).click()`);
  await a.waitFor(`!!document.getElementById("roomcode")`, 5000);
  const code = await a.run(`document.getElementById("roomcode").textContent`);
  await b.run(`document.getElementById("name").value = "Bob"; document.getElementById("code").value = "${code}"; document.querySelector(".two form").requestSubmit()`);
  await a.waitFor(`document.getElementById("start")?.disabled === false`, 5000);
  await a.press("start");
  expect((await a.heard("shuffle")) && (await b.heard("shuffle")) && (await a.heard("card")), "the card room: shuffling and dealing");
  expect(await Promise.any([a, b].map(async (p) => (await p.heard("turn", 20000)) || Promise.reject())).catch(() => false), "the card room: whoever's turn it is hears it");
}
await Promise.all([noises, oneSwitch, boards, poker, cards].map((f) => f().catch((e) => { console.log("FAIL  " + e.message); problems.push(e.message); })));
console.log(problems.length ? "\n" + problems.join("\n") : "\nNo problems");
await browser.close();
process.exit(problems.length ? 1 : 0);
