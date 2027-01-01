// Plays Big 2, Dou Dizhu, Safecrackers and Last Card in real browser pages: against the computer and online.
//   node tests/check-poker.mjs [https://sams-games.duckdns.org] [--shots=FOLDER]
// ONLY=computer, ONLY=online, ONLY=safe (Safecrackers) or ONLY=last (Last Card) runs a part. Without an address it starts its own copy of the site and the room server.
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { PokerRooms } from "../card-server/poker.mjs";
import { attach } from "../card-server/server.mjs";
import { serve } from "../scripts/serve.mjs";
import { launch, sleep } from "./browser.mjs";

const args = process.argv.slice(2), shots = args.find((a) => a.startsWith("--shots="))?.slice(8);
let base = args.find((a) => !a.startsWith("--"));
if (!base) {
  const local = await serve(join(import.meta.dirname, "../site"), 0);
  attach(local.server, { "/poker/ws": new PokerRooms() });
  base = local.base;
}
setTimeout(() => { console.log("FAIL  gave up after 150 seconds"); process.exit(1); }, 150000).unref();
const browser = await launch(["--lang=en-US"]), problems = [];
const expect = (ok, what) => { console.log(`${ok ? "PASS" : "FAIL"}  ${what}`); if (!ok) problems.push(what); };
const at = (id) => `document.getElementById("${id}")`, over = `!!${at("next")}`;

async function person(name, lang, path, ready = at("name")) {
  const p = await browser.open((m) => { if (m.method === "Runtime.exceptionThrown") problems.push(`${name}: ${m.params.exceptionDetails.exception?.description}`); }, { separate: true });
  await p.s("Runtime.enable");
  await p.s("Page.enable");
  await p.s("Emulation.setDeviceMetricsOverride", { width: 393, height: 760, deviceScaleFactor: 2.625, mobile: true });
  await p.s("Emulation.setTouchEmulationEnabled", { enabled: true });
  await p.s("Page.addScriptToEvaluateOnNewDocument", { source: `window.confirm = () => true; if (!localStorage.getItem("lang")) localStorage.setItem("lang", "${lang}");` });
  p.go = async (to, until) => { await p.s("Page.navigate", { url: base + to }); if (!(await p.waitFor(`!!(${until})`, 10000))) throw new Error(name + ": the page did not load"); };
  await p.go(path, ready);
  p.press = (id) => p.run(`${at(id)}.click()`);
  p.type = (id, text) => p.run(`${at(id)}.value = ${JSON.stringify(text)}`);
  p.text = () => p.run(`document.getElementById("app").innerText`);
  p.wide = () => p.run("document.documentElement.scrollWidth - innerWidth");
  p.cards = () => p.run(`[...document.querySelectorAll(".mine .card")].map((c) => +c.dataset.card)`);
  // Does something sensible if it is this player's turn.
  p.act = () => p.run(`(() => { const b = [...document.querySelectorAll(".bid.main")].find((x) => !x.disabled); if (b) return b.click();
    if (${at("hint")}?.disabled === false) { ${at("hint")}.click(); ${at("play")}.click(); } else if (${at("pass")}?.disabled === false) ${at("pass")}.click(); })()`);
  p.shoot = async (n) => { if (shots) writeFileSync(join(shots, `poker-${n}.png`), Buffer.from((await p.s("Page.captureScreenshot", { format: "png" })).data, "base64")); };
  return p;
}
async function playOn(people, seconds) {
  for (const end = Date.now() + seconds * 1000; Date.now() < end && !(await people[0].run(over)); await sleep(120)) for (const p of people) await p.act();
  return people[0].run(over);
}
const computer = (game, lang, level, hand) => async () => {
  const p = await person(`${game} ${level}`, lang, `/poker/${game}/`);
  expect((await p.wide()) <= 0, `${game}: the menu fits a phone`);
  await p.press(level);
  await sleep(900);
  await p.waitFor(`!document.getAnimations().some((a) => a.effect.target?.closest(".mine"))`, 5000); // dealt
  expect((await p.cards()).length === hand && (await p.wide()) <= 0 && (await p.run(`[...document.querySelectorAll(".mine .card")].every((c) => c.getBoundingClientRect().right <= innerWidth)`)), `${game}: the whole hand fits across a phone`);
  expect(await p.run(`[...document.querySelectorAll(".centre button")].at(-1).getBoundingClientRect().bottom <= innerHeight`), `${game}: so do the buttons, without scrolling`);
  await p.shoot(`${game}-hand`);
  // A finger slid along the top row picks those cards, and back along it puts them down.
  const spots = await p.run(`[...document.querySelectorAll(".mine .card")].slice(0, 4).map((c) => { const r = c.getBoundingClientRect(); return { x: r.x + 8, y: r.y + 22 }; })`);
  const picked = () => p.run(`document.querySelectorAll(".mine .card[aria-pressed=true]").length`), touch = (type, touchPoints) => p.s("Input.dispatchTouchEvent", { type, touchPoints });
  const swipe = async () => { await touch("touchStart", [spots[0]]); for (const s of spots.slice(1)) await touch("touchMove", [s]); await touch("touchEnd", []); await sleep(60); };
  await swipe();
  const some = await picked();
  await swipe();
  expect(some === 4 && (await picked()) === 0, `${game}: sliding a finger picks cards up and puts them down (${some})`);
  await touch("touchStart", [spots[1]]); await touch("touchEnd", []); await sleep(350);
  expect((await picked()) === 1, `${game}: a tap picks one card`);
  // A card tapped just as someone else plays isn't lost.
  await touch("touchStart", [spots[3]]); await p.run(`window.dispatchEvent(new Event("langchange"))`); await touch("touchEnd", []); await sleep(400);
  expect((await picked()) === 2, `${game}: a tap counts even if the table changes under it`);
  expect(await playOn([p], 110), `${game}: a deal against the ${level} computer finished`);
  const sum = await p.run(`[...document.querySelectorAll(".results tbody tr:not(.left) td:nth-child(2)")].reduce((a, t) => a + +t.textContent, 0)`);
  expect(sum === 0 && (await p.wide()) <= 0, `${game}: the points add up, and the results fit`);
  expect((await p.run(`document.querySelectorAll(".laid.final .face").length`)) > 0, `${game}: the results show the last cards played`);
  await p.shoot(`${game}-results`);
  await p.press("next");
  expect((await p.cards()).length === hand, `${game}: the next deal starts`);
  await p.press("leave");
  expect(await p.run(`!!${at("name")}`), `${game}: back to the menu`);
  await p.run(`${at("guide")}.open = true`);
  expect((await p.wide()) <= 0 && (await p.run(`document.querySelectorAll(".samples .face").length`)) > 20, `${game}: "How to play" shows the combinations`);
};
const online = (game, other, people, size) => async () => {
  const all = await Promise.all(Array.from({ length: people }, (_, i) => person(`${game} P${i}`, "en", `/poker/${game}/`))), [a, b] = all;
  await a.type("name", "P0");
  await a.press("create");
  await a.waitFor(`!!${at("roomcode")}`, 5000);
  const code = await a.run(`${at("roomcode")}.textContent`);
  expect(await a.run(`${at("start")}.disabled`), `${game}: one person can't start alone`);
  // The second asks at the other game's page, and is taken to the right one.
  await b.go(`/poker/${other}/`, at("name"));
  await b.type("name", "P1"); await b.type("code", code);
  await b.run(`${at("joinform")}.requestSubmit()`);
  expect(await b.waitFor(`location.pathname === "/poker/${game}/" && !!${at("roomcode")}`, 8000), `${game}: a code typed at the other game still works`);
  for (const [i, p] of all.slice(2).entries()) { await p.type("name", "P" + (i + 2)); await p.type("code", code); await p.run(`${at("joinform")}.requestSubmit()`); await p.waitFor(`!!${at("roomcode")}`, 5000); }
  await a.waitFor(`!${at("start")}.disabled`, 3000);
  await a.press("start");
  for (const p of all) await p.waitFor(`!!document.querySelector(".mine")`, 5000);
  const hands = await Promise.all(all.map((p) => p.cards()));
  expect(new Set(hands.flat()).size === hands.flat().length && (await a.run(`[...document.querySelectorAll(".seats .seat b")].filter((s) => s.textContent.startsWith("Computer")).length`)) === size - people, `${game}: ${people} people have different cards, and computers fill the rest`);
  await b.run("location.reload()"); await sleep(300);
  expect(await b.waitFor(`!!document.querySelector(".mine")`, 8000), `${game}: reloading the page comes back to the same seat`);
  expect(await playOn(all, 110), `${game}: an online deal finished`);
  const totals = (p) => p.run(`[...document.querySelectorAll(".results tbody tr:not(.left)")].map((r) => r.children[2].textContent).sort().join()`);
  await b.waitFor(over, 3000);
  expect((await totals(a)) === (await totals(b)), `${game}: everyone sees the same result`);
  await b.press("next");
  expect(await a.waitFor(`!!document.querySelector(".mine")`, 4000), `${game}: anyone can start the next deal`);
  for (const p of all) { await p.press("leave"); await p.waitFor(`!!${at("name")}`, 4000); }
};
// Safecrackers: takes a chip, answers what is asked, and is ready.
const helpOut = `(() => { const q = (s) => document.querySelector(s), pick = q(".own button.one, #agree, #use") ?? (q('.guess [aria-pressed=true]') ? null : q(".guess button"));
  if (q("#suggest")) { const to = q('[data-choice^="to:"]:not([aria-checked=true])'), v = q('[data-choice^="value:"]'); if (!q("#suggest").disabled) return q("#suggest").click(); return (q('[data-choice^="to:"][aria-checked=true]') ? v : to ?? v).click(); }
  if (pick) return pick.click(); const own = q(".own .trail > :last-child"); if (own?.classList.contains("none")) return q(".pool button:not(:disabled)")?.click();
  const b = q("#ready"); if (b && !b.disabled && b.classList.contains("main")) b.click(); })()`;
async function heist(people, seconds) {
  for (const end = Date.now() + seconds * 1000; Date.now() < end && !(await people[0].run(over)); await sleep(100)) for (const p of people) await p.run(helpOut);
  return people[0].run(over);
}
const safeAlone = (mode, lang) => async () => {
  const p = await person("Safe " + mode, lang, "/poker/safecrackers/"), name = `safecrackers, ${mode}`;
  expect((await p.wide()) <= 0 && (await p.run(`document.querySelectorAll(".family .picture svg").length`)) === 4, `${name}: the menu fits, with a picture of each game`);
  await p.run(`document.querySelector('[data-choice="mode:${mode}"]').click(); document.querySelector('[data-choice="size:${mode === "master" ? 6 : 4}"]').click()`);
  await p.press("begin");
  // Taking a chip with a real finger, while the computers are busy
  let took = false;
  for (let i = 0; i < 3 && !took; i++) { // a computer may take that very chip first
    const spot = await p.run(`(() => { const r = document.querySelector(".pool button").getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`);
    await p.s("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [spot] }); await p.s("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    took = await p.waitFor(`!document.querySelector(".own .chip.none")`, 3000);
  }
  expect(took, `${name}: a tap takes a chip`);
  for (let i = 1; i < 3; i++) {
    expect(await heist([p], 60), `${name}: heist ${i} finished`);
    expect((await p.run(`document.querySelectorAll(".reveal .who").length`)) === (mode === "master" ? 6 : 4) && (await p.wide()) <= 0, `${name}: every hand is shown, and fits`);
    await sleep(500);
    if (i === 2) await p.shoot("safe-" + mode);
    await p.press("next");
    expect((await p.run(`document.querySelectorAll(".job").length`)) === { basic: 0, pro: 2, advanced: 1, master: 2 }[mode], `${name}: the right special cards are out`);
  }
};
async function safeOnline() {
  const all = await Promise.all([0, 1].map((i) => person("Thief" + i, "en", "/poker/safecrackers/"))), [a, b] = all;
  await a.type("name", "Ann"); await a.press("create"); await a.waitFor(`!!${at("roomcode")}`, 5000);
  await b.type("name", "Bob"); await b.type("code", await a.run(`${at("roomcode")}.textContent`)); await b.run(`${at("joinform")}.requestSubmit()`);
  await b.waitFor(`!!${at("roomcode")}`, 5000);
  await a.run(`document.querySelector('[data-choice="mode:advanced"]').click()`);
  expect(await b.waitFor(`document.querySelector('[data-choice="mode:advanced"]')?.getAttribute("aria-checked") === "true" && document.querySelector('[data-choice="mode:advanced"]').disabled`, 4000), "safecrackers online: everyone sees the host's choice");
  await a.waitFor(`!${at("start")}.disabled`, 3000); await a.press("start");
  for (const p of all) await p.waitFor(`!!document.querySelector(".own .one")`, 5000);
  expect((await a.run(`document.querySelectorAll(".mates .seat").length`)) === 3 && (await a.run(`document.querySelectorAll(".mates .one").length`)) === 0, "safecrackers online: a team of four, with the others' cards hidden");
  expect((await a.run(`document.querySelectorAll(".red .counter i").length`)) === 3, "safecrackers online: three alarms to lose, not thousands");
  await b.run("location.reload()"); await sleep(300);
  expect(await b.waitFor(`!!document.querySelector(".own .one")`, 8000), "safecrackers online: reloading comes back to the same seat");
  for (let i = 1; i < 3; i++) { expect(await heist(all, 60), `safecrackers online: heist ${i} finished`); await b.press("next"); await a.waitFor(`!${over}`, 3000); }
  for (const p of all) { await p.press("leave"); await p.waitFor(`!!${at("name")}`, 4000); }
}
// Last Card: catches others, answers what is asked, then plays a card that fits, or draws.
const lastTurn = `(() => { const q = (s) => document.querySelector(s), b = q("#catch") ?? q("button.main#shout") ?? q(".picker .options button");
  if (b) return b.click(); const say = q('#shout[aria-pressed=false]'); if (say) say.click(); const c = q(".mine .can"); if (c && !q(".picker")) c.click(); else q("#draw:not(:disabled), #keep")?.click(); })()`;
async function lastRound(people, seconds, watch = async () => {}) {
  for (const end = Date.now() + seconds * 1000; Date.now() < end && !(await people[0].run(over)); await sleep(100)) { for (const p of people) await p.run(lastTurn); await watch(); }
  return people[0].run(over);
}
const lastAlone = (set, lang, size, rounds) => async () => {
  const p = await person("Last " + set, lang, "/poker/lastcard/"), name = `last card, ${set}, ${size} players`;
  await p.run(`document.querySelector('[data-choice="set:${set}"]').click(); document.querySelector('[data-choice="size:${size}"]').click(); document.querySelector("#houserules").open = true`);
  expect((await p.wide()) <= 0, `${name}: the menu and every option fit a phone`);
  await p.shoot(`last-menu-${set}`);
  await p.go("/poker/lastcard/", at("begin"));
  expect(await p.run(`document.querySelector('[data-choice="set:${set}"]').getAttribute("aria-checked") === "true"`), `${name}: the rules are remembered`);
  await p.run(`{ const real = setTimeout; window.setTimeout = (f, ms, ...rest) => real(f, ms / 8, ...rest); }`); // computers take their time, and a round can be 200 turns
  await p.press("begin"); await sleep(700);
  expect((await p.cards()).length >= 5 && (await p.run(`document.querySelectorAll(".mates .seat").length`)) === size - 1, `${name}: cards are dealt to everyone`);
  await p.run(`document.querySelector(".table").scrollIntoView()`);
  await p.shoot(`last-table-${set}`);
  if (size < 7) expect(await p.run(`document.querySelector(".centre").getBoundingClientRect().bottom <= innerHeight`), `${name}: the table, hand and buttons fit one screen`);
  let wide = 0, shots = 0;
  for (let i = 1; i <= rounds; i++) {
    expect(await lastRound([p], 150, async () => { wide = Math.max(wide, await p.wide()); if (shots < 1 && (await p.cards()).length > 13) { shots++; await p.shoot(`last-many-${set}`); } }), `${name}: round ${i} finished`);
    expect(wide <= 0 && (await p.run(`document.querySelectorAll(".results tbody tr:not(.left)").length`)) === size, `${name}: nothing was ever too wide, and the results show everyone`);
    await p.shoot(`last-results-${set}`);
    await p.press("next");
    expect(await p.run(`!${over} && !!document.querySelector(".mine .card")`), `${name}: the next round starts`);
  }
};
// Real fingers: a wild asks for a colour, and cancelling keeps the card.
async function lastTouch() {
  const p = await person("Last touch", "en", "/poker/lastcard/"), tap = async (sel) => { const r = await p.run(`(() => { const r = document.querySelector(${JSON.stringify(sel)})?.getBoundingClientRect(); return r && { x: r.x + Math.min(10, r.width / 2), y: r.y + r.height / 2 }; })()`); if (!r) return; /* redrawn meanwhile: the loop tries again */ await p.s("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [r] }); await p.s("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }); await sleep(150); };
  await p.press("begin");
  // About half of all first hands have no wild, and then one may not come for minutes: deal again until there is one.
  for (let i = 0; i < 30; i++) {
    await p.waitFor(`document.querySelectorAll(".mine .card").length >= 5`, 5000);
    if ((await p.cards()).some((c) => c % 100 >= 80)) break;
    await p.press("leave"); await p.waitFor(`!!${at("begin")}`, 5000); await p.press("begin");
  }
  let asked = false, played = false;
  for (const end = Date.now() + 100000; Date.now() < end && !(asked && played); await sleep(100)) {
    if (await p.run(over)) { await p.press("next"); continue; }
    const wild = await p.run(`[...document.querySelectorAll(".mine .can")].find((c) => +c.dataset.card % 100 >= 80 && !c.getAnimations().length)?.dataset.card`); // not while it still drops in
    if (!wild || !(await p.run(`!!document.querySelector("#draw:not(:disabled), #keep")`))) { await p.run(lastTurn.replace('.mine .can"', '.mine .can:not([aria-label^=wild])"')); continue; }
    const before = (await p.cards()).length;
    await tap(`[data-card="${wild}"]`);
    asked = (await p.run(`document.querySelectorAll(".picker .paint").length`)) === 4;
    await p.shoot("last-colour");
    await tap("#cancel");
    asked &&= (await p.cards()).length === before && !(await p.run(`!!document.querySelector(".picker")`));
    await tap(`[data-card="${wild}"]`); await tap('.picker [data-colour="2"]');
    played = await p.waitFor(`${over} || !document.querySelector('.mine [data-card="${wild}"]')`, 8000); // it waits for the effects to end
  }
  expect(asked && played, "last card: with a finger, a wild asks for a colour, can be cancelled, and is played");
}
// Every effect is acted out on a real table, says who it is about, and clears away by itself.
async function lastEffects() {
  const p = await person("Last effects", "en", "/poker/lastcard/");
  await p.run(`document.querySelector('[data-choice="size:6"]').click()`);
  await p.press("begin"); await sleep(600);
  await p.run(`document.querySelector(".table").scrollIntoView()`);
  const label = () => p.run(`${at("motion")}.textContent`);
  expect((await label()) === "Effects: normal" && (await p.run(`document.querySelector(".centre").getBoundingClientRect().bottom <= innerHeight`)), "last card effects: normal at first, and the table still fits one screen");
  await p.run(`(async () => { const { effects } = await import("/poker/lastcard/effects.js"), { default: words } = await import("/poker/lastcard/words.js");
    window.fx = effects({ T: (k) => words.en[k] ?? k, nameOf: (g, p) => "Computer " + p });
    window.show = (...list) => fx.play({ fx: { id: 1, list }, people: Array(6).fill({}), out: Array(6).fill(false) }, 1); })()`);
  const all = { skip: `{ t: "skip", to: [1] }`, reverse: `{ t: "reverse", dir: -1 }`, colour: `{ t: "colour", colour: 3 }`, plus: `{ t: "plus", n: 4, to: 2, colour: 0 }`, take: `{ t: "take", n: 4, to: 2 }`, swap: `{ t: "swap", p: 0, to: 3 }`, rotate: `{ t: "rotate", dir: 1 }`, shuffle: `{ t: "shuffle" }`, call: `{ t: "call", p: 4 }`, caught: `{ t: "caught", p: 5 }`, bluff: `{ t: "bluff", p: 1 }`, honest: `{ t: "honest", p: 1 }`, jump: `{ t: "jump", p: 2 }`, out: `{ t: "out", p: 3 }`, threw: `{ t: "threw", p: 1, n: 3 }` };
  const missing = [];
  for (const [t, x] of Object.entries(all)) {
    await p.run(`show(${x})`);
    await sleep(700); // well into it
    if (!(await p.run(`document.querySelectorAll("#fx > *").length`)) || (await p.wide()) > 0) missing.push(t);
    if (["skip", "reverse", "colour", "plus", "take", "call"].includes(t)) await p.shoot("last-fx-" + t);
  }
  expect(!missing.length, `last card effects: each one is drawn, and nothing is too wide ${missing}`);
  await p.run(`show(${all.plus}, ${all.take})`);
  const left = await p.run(`fx.left()`);
  expect(left > 1500 && left < 2400 && (await p.waitFor(`fx.left() === 0 && !document.querySelector("#fx > *")`, 4000)), `last card effects: a draw four takes about two seconds and clears away (${Math.round(left)} ms)`);
  await p.press("motion"); const fast = await label();
  await p.press("motion"); const off = await label();
  await p.go("/poker/lastcard/", at("begin")); await p.press("begin"); await sleep(300);
  expect(fast === "Effects: fast" && off === "Effects: off" && (await label()) === off, "last card effects: the speed can be changed, and is remembered");
}
async function lastOnline() {
  const all = await Promise.all([0, 1].map((i) => person("Last online " + i, "en", "/poker/lastcard/"))), [a, b] = all;
  await a.run(`document.querySelector('[data-choice="set:party"]').click(); document.querySelector('[data-choice="size:3"]').click()`);
  await a.type("name", "Ann"); await a.run(`${at("timed")}.checked = true`); await a.press("create"); await a.waitFor(`!!${at("roomcode")}`, 5000);
  await b.type("name", "Bob"); await b.type("code", await a.run(`${at("roomcode")}.textContent`)); await b.run(`${at("joinform")}.requestSubmit()`);
  const chosen = (k) => `document.querySelector('[data-choice="${k}"]')?.getAttribute("aria-checked") === "true"`;
  expect(await b.waitFor(`${chosen("set:party")} && ${chosen("size:3")} && document.querySelector('[data-choice="set:party"]').disabled`, 5000), "last card online: the room starts with the host's rules, and only the host can change them");
  await a.run(`document.querySelector('[data-rule="plain"]').click()`);
  expect(await b.waitFor(`document.querySelector('[data-rule="plain"]').checked`, 3000), "last card online: a changed rule reaches everyone");
  await a.shoot("last-room");
  await a.run(`document.querySelector('[data-choice="set:quick"]').click()`); await b.waitFor(chosen("set:quick"), 3000);
  for (const k of ["until", "must"]) { await a.run(`document.querySelector('[data-rule="${k}"]').click()`); await a.waitFor(`!document.querySelector('[data-rule="${k}"]').checked`, 3000); } // the shortest rounds: party ones can take hundreds of turns
  await a.waitFor(`!${at("start")}.disabled`, 3000); await a.press("start");
  for (const p of all) await p.waitFor(`!!document.querySelector(".mine .card")`, 5000);
  const hands = await Promise.all(all.map((p) => p.cards()));
  expect(new Set(hands.flat()).size === hands.flat().length && (await a.run(`document.querySelectorAll(".mates .seat").length`)) === 2, "last card online: different cards, and a computer in the third seat");
  expect(await a.run(`getComputedStyle(document.querySelector(".clock")).visibility === "visible"`), "last card online: the time limit is shown");
  await b.run("location.reload()"); await sleep(300);
  expect(await b.waitFor(`!!document.querySelector(".mine .card")`, 8000), "last card online: reloading comes back to the same seat");
  for (const p of all) { await p.press("motion"); await p.press("motion"); } // effects off: half the rounds take 20 seconds, and very few over 100
  expect(await lastRound(all, 150), "last card online: a round finished");
  await b.waitFor(over, 3000); await b.press("next");
  expect(await a.waitFor(`!${over} && !!document.querySelector(".mine .card")`, 4000), "last card online: anyone can start the next round");
  for (const p of all) { await p.press("leave"); await p.waitFor(`!!${at("name")}`, 4000); }
}
async function folder() {
  const p = await person("Folder", "en", "/", "document.querySelector('#pokerart svg')");
  expect(await p.run(`!!document.querySelector('a.folder[href="/poker/"]')`), "the home page has the poker folder");
  await p.go("/poker/", "document.querySelector('#doudizhu svg')");
  expect((await p.run(`document.querySelectorAll(".tiles a").length`)) === 4 && (await p.wide()) <= 0, "the folder has all four games");
  const host = await person("Host", "en", "/poker/big2/");
  await host.type("name", "Opener"); await host.press("create");
  await host.waitFor(`!!${at("roomcode")}`, 5000);
  await host.run(`document.querySelector("#app [role=switch], #app input[type=checkbox]").click()`);
  expect(await p.waitFor(`document.body.innerText.includes("Opener")`, 6000), "an open room is listed in the folder");
  await host.press("leave");
}
const parts = { computer: [computer("big2", "zh", "hard", 13), computer("doudizhu", "ja", "hard", 17)], safe: [safeAlone("basic", "zh"), safeAlone("advanced", "en"), safeAlone("master", "ja"), safeOnline], last: [lastAlone("classic", "en", 4, 1), lastAlone("party", "zh", 6, 1), lastAlone("merciless", "ja", 3, 1), lastAlone("quick", "en", 10, 1), lastTouch, lastEffects, lastOnline], online: [folder, online("big2", "doudizhu", 2, 4), online("doudizhu", "big2", 3, 3)] };
await Promise.all((parts[process.env.ONLY] ?? Object.values(parts).flat()).map((f) => f().catch((e) => { console.log("FAIL  " + e.message); problems.push(e.message); })));
console.log(problems.length ? "\n" + problems.join("\n") : "\nNo problems");
await browser.close();
process.exit(problems.length ? 1 : 0);
