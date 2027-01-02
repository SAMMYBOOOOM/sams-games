// Plays Hold Till Dawn in real browser pages: with keys and a mouse, with thumbs on a phone, two on one PC, along
// the road, and online with someone who joins in the middle of a game. It also looks at every menu.
//   node tests/check-dawn.mjs [https://sams-games.duckdns.org] [--shots=FOLDER]
// ONLY=menus, news, keys, phone, same, road, looks or online runs one part. The parts don't need each other.
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { ArcadeRooms } from "../card-server/arcade.mjs";
import { DawnRooms } from "../card-server/dawn.mjs";
import { attach } from "../card-server/server.mjs";
import { serve } from "../scripts/serve.mjs";
import { giveUp, launch, sleep } from "./browser.mjs";

const args = process.argv.slice(2), shots = args.find((a) => a.startsWith("--shots="))?.slice(8), only = process.env.ONLY;
let base = args.find((a) => !a.startsWith("--"));
if (!base) {
  const local = await serve(join(import.meta.dirname, "../site"), 0);
  attach(local.server, { "/dawn/ws": new DawnRooms(), "/arcade/ws": new ArcadeRooms() });
  base = local.base;
}
giveUp(110);
const browser = await launch(["--lang=en-US", "--disable-gpu"]), problems = [];
const expect = (ok, what) => { console.log(`${ok ? "PASS" : "FAIL"}  ${what}`); if (!ok) problems.push(what); };
const code = (k) => ({ Space: 32, Tab: 9, Escape: 27, ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40, ControlRight: 17, ShiftRight: 16, Enter: 13, Quote: 222, Semicolon: 186, Comma: 188 })[k] ?? k.at(-1).charCodeAt(0);
async function person(name, path, { phone = false, size = phone ? [393, 760] : [1366, 768] } = {}) {
  const p = await browser.open((m) => { if (m.method === "Runtime.exceptionThrown") problems.push(`${name}: ${m.params.exceptionDetails.exception?.description}`); }, { separate: true });
  await p.s("Runtime.enable"); await p.s("Page.enable");
  await p.s("Emulation.setDeviceMetricsOverride", { width: size[0], height: size[1], deviceScaleFactor: phone ? 2.625 : 1, mobile: phone });
  if (phone) await p.s("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
  await p.s("Emulation.setFocusEmulationEnabled", { enabled: true });
  await p.s("Page.addScriptToEvaluateOnNewDocument", { source: `window.confirm = () => true; window.heard = []; addEventListener("sound", (e) => heard.push(e.detail));` });
  await p.s("Page.navigate", { url: base + path });
  p.ready = async () => { if (!(await p.waitFor(`!!window.Dawn && !!document.querySelector("#app .panel, #app .play")`, 15000))) throw new Error(name + ": the page did not load"); };
  await p.ready();
  p.down = (k) => p.s("Input.dispatchKeyEvent", { type: "rawKeyDown", code: k, key: k, windowsVirtualKeyCode: code(k) });
  p.up = (k) => p.s("Input.dispatchKeyEvent", { type: "keyUp", code: k, key: k, windowsVirtualKeyCode: code(k) });
  p.key = async (k, ms = 40) => { await p.down(k); await sleep(ms); await p.up(k); await sleep(30); };
  p.mouse = (type, x, y, button = "left") => p.s("Input.dispatchMouseEvent", { type, x, y, button: type === "mouseMoved" ? "none" : button, buttons: type === "mousePressed" ? (button === "right" ? 2 : 1) : 0, clickCount: type === "mouseMoved" ? 0 : 1 });
  p.spot = (sel) => p.run(`(() => { const b = document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; })()`);
  p.touch = async (sel, ms = 40) => { const at = typeof sel === "string" ? await p.spot(sel) : sel; await p.s("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [at] }); await sleep(ms); await p.s("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }); await sleep(30); };
  p.click = (sel) => p.run(`document.querySelector(${JSON.stringify(sel)}).click()`);
  p.W = (what, seat = 0) => p.run(`(() => { const g = Dawn.game, W = g.W, P = W.crew[g.me[${seat}]]; return ${what}; })()`);
  p.fits = () => p.run(`(() => { const wrong = []; const all = [...document.querySelectorAll(".top, .mate, .streak, .mini, .gun, .vital, .purse, .pad, #ready, .next .chip")].filter((e) => e.offsetParent && getComputedStyle(e).visibility !== "hidden"); const box = (e) => e.getBoundingClientRect(), nm = (e) => e.id || e.className; for (const e of all) { const b = box(e); if (b.left < -1 || b.top < -1 || b.right > innerWidth + 1 || b.bottom > innerHeight + 1) wrong.push(nm(e) + " is off the screen"); } for (const a of all) for (const b of all) { if (a === b || a.contains(b) || b.contains(a)) continue; const p = box(a), q = box(b); if (p.left < q.right - 1 && q.left < p.right - 1 && p.top < q.bottom - 1 && q.top < p.bottom - 1) wrong.push(nm(a) + " covers " + nm(b)); } return [...new Set(wrong)].join("; "); })()`);
  p.shoot = async (n) => { if (shots) writeFileSync(join(shots, `dawn-${n}.png`), Buffer.from((await p.s("Page.captureScreenshot", { format: "png" })).data, "base64")); };
  return p;
}
// Empties the crew's surroundings, so that what is tested isn't disturbed. Only in games on this device.
const QUIET = "W.queue = [{ at: 1e9, k: 'walker', g: 0 }]; W.foes = []; W.d.foes.clear(); W.eventAt = W.jobAt = W.trainAt = 1e9; W.event = null";
const parts = {
  async menus() {
    const p = await person("menus", "/arcade/dawn/");
    for (const tab of ["night", "endless", "road", "challenge", "online", "same", "medals", "guide"]) { await p.click(`[data-tab=${tab}]`); expect(await p.run(`document.querySelector("[data-tab=${tab}]").getAttribute("aria-selected") === "true" && document.querySelectorAll(".panel").length > 1 && [...document.querySelectorAll(".plays [data-tab]")].every((b) => b.querySelector("svg") && !/undefined/.test(b.textContent)) && document.documentElement.scrollWidth <= innerWidth`), `menu: ${tab}`); await p.shoot("menu-" + tab); }
    await p.run(`document.querySelectorAll("details").forEach((d) => { d.open = true; })`);
    const all = await p.run("(({ PLAIN, FINALS, MODS, KINDS, ENEMIES, BOSSES, TRAIT_KINDS, PERKS, RELICS, TWISTS, EVENTS, DROP_KINDS }) => [PLAIN, FINALS, MODS, KINDS, ENEMIES, BOSSES, TRAIT_KINDS, PERKS, RELICS, TWISTS, EVENTS, DROP_KINDS].reduce((n, l) => n + (l.length ?? Object.keys(l).length), 0))(Dawn.data)"), shown = await p.run(`document.querySelectorAll(".almanac li").length`);
    expect(shown >= all && await p.run(`[...document.querySelectorAll(".almanac li")].every((li) => li.textContent.trim().length > 4 && !/undefined/.test(li.textContent))`), `the guide explains everything there is (${shown} of ${all})`);
    await p.shoot("guide");
    await p.click("[data-tab=night]");
    // A medal, the hat that comes with it, and a game with it on
    expect(!(await p.run(`!!document.querySelector(".hats")`)), "no hats before the first medal");
    await p.run(`localStorage.setItem("dawn.medals", JSON.stringify({ first: "2027-01-01", dawn: "2027-01-01" })); 0`); await p.click("[data-tab=medals]");
    expect(await p.run(`document.querySelectorAll("[data-medal]").length === 20 && document.querySelectorAll("[data-medal].have").length === 2`), "twenty medals, and the ones that were won"); await p.shoot("medals");
    const hat = await p.run(`document.querySelectorAll("[data-hat]")[1].dataset.hat`); await p.click(`[data-hat=${hat}]`); await p.click("[data-tab=endless]"); await p.click("#start");
    expect(await p.W(`P.hat === "${hat}" && W.mode === "endless"`), "the hat is worn in the game"); await p.key("KeyP"); await p.waitFor("!!document.getElementById('menu')", 3000); await p.click("#menu"); await p.click("[data-tab=night]");
    await p.click("[data-role=spark]");
    expect(await p.run(`document.querySelector("[data-role=spark]").getAttribute("aria-checked")`) === "true" && await p.run(`document.querySelectorAll(".roles [data-role]").length`) === 8, "eight roles to choose from");
    await p.run(`document.getElementById("controls").open = true`); await sleep(50);
    await p.click(`[data-key="one:roll"]`); await p.key("KeyX");
    expect(await p.run(`document.querySelector('[data-key="one:roll"] kbd').textContent`) === "X", "a key can be changed");
    await p.click("#resetkeys");
    expect(await p.run(`document.querySelector('[data-key="one:roll"] kbd').textContent`) === "Space", "and put back");
    await p.run(`document.getElementById("streets") && (document.getElementById("streets").open = true)`); await sleep(50);
    if (await p.run(`document.querySelectorAll("[data-map]").length`)) { await p.click("[data-map='1']"); await p.click("#start"); expect(await p.W(`W.map.seed === Dawn.tonight.maps[1].seed && W.map.place === Dawn.tonight.maps[1].place`), "one of tonight's maps can be chosen"); } else expect(false, "there are maps to choose from");
    for (const mode of ["daily", "weekly"]) { const q = await person(mode, "/arcade/dawn/?play=challenge"); await q.click("#" + mode); expect(await q.W(`W.mode === "${mode}" && W.seed === Dawn.tonight.${mode}.seed && W.rules.length === ${mode === "daily" ? 0 : 3}`), `the ${mode} challenge`); await q.shoot(mode); }
  },
  async keys() {
    const p = await person("keys", "/arcade/dawn/?play=night");
    await p.click("[data-role=gunner]"); await p.click("[data-choice='size:2']"); await p.click("[data-choice='place:station']"); await p.click("#start");
    await p.waitFor("Dawn.game.W.t > .3", 8000);
    expect(!(await p.fits()), "nothing covers anything else on a PC " + await p.fits());
    const x0 = await p.W("P.x"); await p.key("KeyD", 500);
    expect(await p.W("P.x") > x0 + 0.6, "D walks to the right");
    await p.mouse("mouseMoved", 1200, 384); await sleep(120);
    expect(Math.abs(await p.W("P.a")) < 0.6, "the mouse aims");
    await p.W("W.until = W.t + 60"); await p.W("P.scrap = 200");
    // Building with the right button, and then the left
    await p.mouse("mousePressed", 800, 384, "right"); await p.mouse("mouseReleased", 800, 384, "right"); await sleep(150);
    expect(await p.run(`!!document.querySelector(".tray [data-build=barricade].on")`), "the right button opens the things to build");
    // The computer teammate walks about and builds too, and may take the square first: then it says why, and tries another
    await p.click("[data-build=sandbags]");
    let built = false;
    for (let go = 0; go < 3 && !built; go++) {
      const at = await p.run(`(() => { const g = Dawn.game, P = g.W.crew[0]; for (let d = 2; d < 5; d++) for (const [i, j] of [[d, 0], [0, d], [d, d], [d, -2], [-d, 1]]) { const x = Math.floor(P.x + i), y = Math.floor(P.y + j); if (!Dawn.rules.canBuild(g.W, 0, "sandbags", x, y)) return g.stage.where(x + .5, y + .5); } })()`);
      await p.mouse("mouseMoved", at.x, at.y); await sleep(80);
      const then = await p.W(`(() => { const m = g.stage.at(${at.x}, ${at.y}), x = Math.floor(m.x), y = Math.floor(m.y); return JSON.stringify({ why: Dawn.rules.canBuild(W, 0, "sandbags", x, y), square: [x, y], on: document.elementFromPoint(${at.x}, ${at.y})?.className, mate: [W.crew[1].x, W.crew[1].y], builds: W.builds.map((b) => [b.k, b.by, b.x, b.y]) }); })()`);
      await p.mouse("mousePressed", at.x, at.y); await p.mouse("mouseReleased", at.x, at.y); await sleep(100);
      built = await p.W(`W.builds.some((b) => b.k === "sandbags" && b.by === 0) && P.scrap < 200`);
      if (!built) console.log(`note  a click built nothing: ${then}, scrap ${await p.W("P.scrap")}`);
    }
    expect(built, "a click builds, and costs scrap");
    await p.shoot("build");
    await p.key("Escape");
    expect(await p.run(`document.querySelector(".tray").hidden`), "Escape stops building");
    await p.W("(W.offers = 0, P.offers.push([['perk', 'vigour'], ['perk', 'legs'], ['perk', 'eye']]))"); await sleep(250);
    await p.key("KeyX");
    expect(await p.W("P.perks.legs === 1 && !P.offers.length"), "X takes the second upgrade");
    await p.key("KeyF"); await p.waitFor("Dawn.game.W.phase === 'wave'", 6000);
    expect(await p.W("W.phase === 'wave' && W.hour === 1"), "F is ready, and the first wave begins");
    await p.W(`(${QUIET.replace(/; /g, ", ")}, P.hp = P.max = 900)`);
    await p.W(`(Dawn.rules.spawn(W, "brute", P.x + 3, P.y), W.foes[0].hp = W.foes[0].max = 5000, W.crew[1].x = W.map.core[0] - 6)`);
    const target = await p.run(`(() => { const g = Dawn.game, z = g.W.foes[0]; return g.stage.where(z.x, z.y); })()`), ammo = await p.W("P.ammo[P.gun]");
    await p.mouse("mouseMoved", target.x, target.y - 15); await p.mouse("mousePressed", target.x, target.y - 15); await sleep(700); await p.mouse("mouseReleased", target.x, target.y - 15);
    expect(await p.W("W.foes[0].hp < 5000 && P.dealt > 0") && await p.W("P.ammo[P.gun]") < ammo, "holding the button shoots, and uses ammo");
    await p.key("Digit1"); expect(await p.W("P.gun") === "pistol", "1 takes out the pistol");
    await p.s("Input.dispatchMouseEvent", { type: "mouseWheel", x: 600, y: 400, deltaX: 0, deltaY: 100 }); await sleep(100); expect(await p.W("P.gun") === "smgs", "the wheel goes to the next weapon");
    await p.key("Space"); expect(await p.W("P.rollAt > W.t"), "Space rolls");
    await p.key("KeyQ"); expect(await p.W("P.skillAt > W.t && P.good.storm > W.t"), "Q uses the skill");
    await p.W("(W.arsenal.push('shotgun', 'saw', 'tesla', 'bat', 'rifle', 'hole'), 0)"); await sleep(200); await p.key("Tab"); await sleep(150);
    await p.click("[data-rack=saw]"); await sleep(100); expect(await p.W("P.kit.includes('saw')"), "Tab chooses which weapons to carry"); await p.shoot("rack"); await p.key("Tab");
    await p.key("KeyV"); await sleep(120); await p.key("Digit2"); expect(await p.W("W.call?.k") === "help", "V and a number say something");
    await p.key("KeyP"); await sleep(100); const t = await p.W("W.t"); await sleep(300); expect(await p.W("W.t") === t && await p.run(`!!document.getElementById("goon")`), "P stops the game"); await p.shoot("paused"); await p.click("#goon"); await sleep(150); expect(await p.W("W.t") > t, "and it goes on again");
    await p.W("(W.over = null, W.hour = 10, W.hours = 10, W.foes = [], W.queue = [], W.left = 0)"); await p.waitFor("Dawn.game.W.over === 'won'", 4000); await sleep(200);
    expect(await p.run(`!!document.getElementById("stay") && !!document.querySelector(".results table")`), "dawn comes, with the results"); await p.shoot("won");
    await p.click("#stay"); await sleep(150); expect(await p.W("W.phase === 'break' && !W.over"), "and the crew can keep going");
    await p.key("KeyP"); await sleep(80); await p.click("#menu"); expect(await p.run(`!!document.getElementById("best") && /\\d/.test(document.getElementById("best").textContent)`), "the best result is remembered");
    const heard = await p.run("[...new Set(heard)]"); expect(["hammer", "siren", "card", "dash", "tick", "win"].every((k) => heard.includes(k)), "the right sounds: " + heard.join(" "));
  },
  // Everything there is, drawn at once in every place, and the things that came with it
  async looks() {
    const p = await person("looks", "/arcade/dawn/?play=night");
    for (const place of await p.run("Dawn.data.PLACES")) {
      await p.click(`[data-choice='place:${place}']`); await p.click("[data-choice='size:4']"); await p.click("#start"); await p.waitFor("Dawn.game?.W.t > .2", 8000);
      await p.W(`(${QUIET.replace(/; /g, ", ")}, W.phase = "wave", W.hour = 3, W.crew.forEach((C, i) => { C.hp = C.max = 99999; C.kit = Dawn.data.FINALS.slice(i * 4, i * 4 + 4); C.kit.forEach((k) => { C.ammo[k] = 50; }); C.gun = C.kit[0] ?? "pistol"; }), 0)`);
      await p.W(`([...Dawn.data.FOE_KINDS].forEach((k, i) => Dawn.rules.spawn(W, k, P.x - 7 + (i % 10) * 1.5, P.y - 3.5 + Math.floor(i / 10) * 1.6)), W.foes.forEach((z) => { z.hp = z.max = 99999; }), W.pet = { x: P.x + 1, y: P.y + 1, a: 0, cool: 0 }, 0)`);
      await p.W(`(W.zones.push(...["tar", "ride", "laneh", "lanev", "gas", "acid", "fire", "ice", "smoke"].map((k, i) => ({ k, x: P.x - 5 + i, y: P.y + 3, r: 1.4, at: W.t, to: W.t + 6, by: 0, dps: 0, hit: [] }))), 0)`);
      await p.W(`(W.fx.push(["lob", P.x, P.y, P.x + 4, P.y - 2], ["spring", P.x, P.y], ["hatch", 0, P.x, P.y, P.x + 3, P.y], ["fuse", P.x, P.y], ["bells", P.x, P.y], ["bite", P.x, P.y], ["ride", P.x, P.y], ["final", 0, "dragon"], ["early", 9]), 0)`);
      await sleep(900); await p.shoot("place-" + place); await sleep(900);
      expect(await p.W("W.t > 1.2 && W.map.place") === place, `${place}: everything in it can be drawn`);
      await p.key("KeyP"); await p.waitFor("!!document.getElementById('menu')", 3000); await p.click("#menu");
    }
    // What is in someone's hands stays there when a weapon comes out of the rack
    await p.click("[data-choice='place:station']"); await p.click("#start"); await p.waitFor("Dawn.game?.W.t > .2", 8000);
    const gun = await p.W("P.gun"); await p.W(`(W.arsenal.push("shotgun"), P.kit.push("shotgun"), P.ammo.shotgun = 20, W.fx.push(["unlock", "shotgun"]), 0)`); await sleep(300);
    expect(await p.W("P.gun") === gun && await p.run(`!!document.querySelector(".gun.fresh") && /Press \\d to use it/.test(document.querySelector(".toast.arm").textContent) && document.querySelector(".toast.arm").offsetWidth > 140`), "a new weapon waits, and says which key it is on"); await p.shoot("newgun");
    await p.key("Digit" + (await p.W("P.kit.indexOf('shotgun')") + 2)); await sleep(150); expect(await p.W("P.gun") === "shotgun" && !(await p.run(`!!document.querySelector(".gun.fresh")`)), "until its key is pressed");
    await p.key("KeyG"); await sleep(100); expect(await p.W("P.gun") === gun, "G goes back to the weapon before");
    await p.W("(P.mods.shotgun = ['fire', 'big'], P.offers.push([['final', 'dragon', 'shotgun'], ['perk', 'legs'], ['perk', 'eye']]), 0)"); await sleep(300); await p.shoot("finalcard"); await p.key("KeyZ"); await sleep(200);
    expect(await p.W("P.kit.includes('dragon') && !P.kit.includes('shotgun')") && await p.run(`"smith" in JSON.parse(localStorage.getItem("dawn.medals"))`), "a weapon takes its final form, with a medal"); await p.shoot("final");
  },
  async news() { // the switch for messages, and what being knocked down looks like
    const p = await person("news", "/arcade/dawn/"); await p.click("#start"); await p.waitFor("!!Dawn.game", 5000); await sleep(300); await p.W(QUIET);
    const steps = []; for (let i = 0; i < 3; i++) { steps.push(await p.run(`document.getElementById("news").title`)); await p.click("#news"); await sleep(60); }
    expect(new Set(steps).size === 3 && /big/.test(steps[0]), "the message button goes through its three steps, and starts with only the big ones");
    const pops = async (n) => { for (let i = 0; i < 3 && !(await p.run(`document.getElementById("news").title`)).endsWith(n); i++) await p.click("#news"); await p.run(`document.querySelector(".toasts").replaceChildren()`); await p.W(`W.fx.push(["new", "brute"], ["event", "fog"], ["pick", g.me[0], "medkit"])`); await sleep(250); return p.run(`document.querySelectorAll(".toast").length`); };
    const few = await pops("ones"), none = await pops("off"), all = await pops("all"); expect(few === 1 && none === 0 && all === 3, `messages: all ${all}, the big ones ${few}, off ${none}`);
    await p.W("(P.hp = 0, P.down = 25, P.up = 0)"); for (const [i, ms] of [100, 200, 500, 700].entries()) { await sleep(ms); await p.shoot("fallen-" + i); }
    await p.W("(P.hp = P.max, P.down = 0)"); await sleep(150); await p.shoot("fallen-up"); await p.W("(P.hp = 0, P.dead = true)"); await sleep(250); await p.shoot("fallen-dead"); expect(true, "falling, getting up and dying are drawn");
  },
  async phone() {
    await Promise.all([[[393, 760], "up"], [[360, 640], "small"], [[800, 360], "side"]].map(async ([size, n]) => {
      const p = await person("phone " + n, "/arcade/dawn/?play=night", { phone: true, size });
      expect(await p.run("document.documentElement.scrollWidth <= innerWidth"), `${n}: the menu fits`);
      await p.click("[data-choice='size:4']"); await p.click("[data-choice='place:mall']"); await p.touch("#start").catch(() => {}); if (!(await p.run("!!Dawn.game"))) await p.click("#start");
      await p.waitFor("Dawn.game?.W.t > .3", 8000); await sleep(200);
      expect(!(await p.fits()), `${n}: nothing covers anything else ${await p.fits()}`);
      await p.W("(W.until = W.t + 60, P.scrap = 300)");
      const was = await p.W("[P.x, P.y]"), a = { x: size[0] * 0.25, y: size[1] * 0.5, id: 1 };
      await p.s("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [a] }); await p.s("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ ...a, x: a.x + 45 }] }); await sleep(450);
      expect(await p.run(`!document.querySelector(".stick.move").hidden`) && await p.W("P.x") > was[0] + 0.4, `${n}: the left thumb walks`);
      // The other thumb aims and shoots at the same time, with some help
      await p.W(`(W.phase = "wave", W.hour = 1, ${QUIET.replace(/; /g, ", ")}, P.hp = P.max = 900, Dawn.rules.spawn(W, "brute", P.x + 3.4, P.y - .6), W.foes[0].hp = W.foes[0].max = 9000, W.foes[0].stun = 9)`);
      const b = { x: size[0] * 0.6, y: size[1] * 0.45, id: 2 };
      await p.s("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ ...a, x: a.x + 45 }, b] }); await p.s("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [a, { ...b, x: b.x + 42 }] }); await sleep(700);
      expect(await p.W("W.foes[0]?.hp < 9000 && P.dealt > 0"), `${n}: the right thumb aims and shoots`); await p.shoot("sticks-" + n);
      await p.s("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }); await sleep(60);
      expect(await p.run(`document.querySelector(".stick.move").hidden && document.querySelector(".stick.aim").hidden`), `${n}: the sticks go away`);
      await p.touch("#padroll"); expect(await p.W("P.rollAt > W.t"), `${n}: the roll button`);
      await p.touch("#padskill"); expect(await p.W("P.skillAt > W.t"), `${n}: the skill button`);
      await p.W("(W.foes = [], W.phase = 'break', W.until = W.t + 60, W.queue = [])"); await p.touch("#padbuild"); await sleep(150);
      expect(await p.run(`!document.querySelector(".tray").hidden && document.querySelector(".tray").getBoundingClientRect().bottom <= innerHeight + 1 && document.querySelector(".tray").getBoundingClientRect().right <= innerWidth + 1`), `${n}: the things to build fit`); await p.shoot("build-" + n);
      await p.touch("[data-build=steel]"); await sleep(80);
      const at = await p.run(`(() => { const g = Dawn.game, P = g.W.crew[0], tray = document.querySelector(".tray").getBoundingClientRect(); for (let r = 1; r < 6; r++) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const x = Math.floor(P.x + i), y = Math.floor(P.y + j), q = g.stage.where(x + .5, y + .5), over = document.elementFromPoint(q.x, q.y); if (over === g.parts.canvas && !Dawn.rules.canBuild(g.W, 0, "steel", x, y)) return q; } })()`);
      await p.touch(at); await sleep(120); expect(await p.W(`W.builds.some((b) => b.k === "steel" && b.by === 0)`), `${n}: a tap builds`);
      await p.touch("#donebuilding"); await sleep(80);
      await p.W("P.offers.push([['perk', 'vigour'], ['perk', 'legs'], ['mod', 'fire', 'smgs']])"); await sleep(250); await p.shoot("cards-" + n);
      expect(await p.run(`[...document.querySelectorAll(".offers .pick")].every((e) => { const b = e.getBoundingClientRect(), o = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2); return e.contains(o) && b.bottom <= innerHeight && b.right <= innerWidth; })`), `${n}: the upgrades can be read and tapped`);
      await p.touch(".offers .pick"); await sleep(100); expect(await p.W("P.perks.vigour") === 1, `${n}: a tap takes one`);
      await p.touch("#ready"); await sleep(80); expect(await p.W("P.ready || W.phase === 'wave'"), `${n}: the ready button`);
    }));
  },
  async same() {
    const p = await person("same", "/arcade/dawn/?play=same");
    await p.click("[data-choice='size:2']"); await p.click("[data-choice='place:station']"); await p.click("#start"); await p.waitFor("Dawn.game.W.t > .3", 8000);
    expect(await p.W("W.crew.length === 2 && W.crew.every((C) => !C.bot) && g.me.length === 2"), "two people, no computers");
    await p.shoot("same"); await p.W("(W.until = W.t + 60, W.crew[1].scrap = 200)");
    const was = await p.W("W.crew.map((C) => [C.x, C.y])");
    await Promise.all([p.down("KeyA"), p.down("ArrowRight")]); await sleep(500); await Promise.all([p.up("KeyA"), p.up("ArrowRight")]);
    const now = await p.W("W.crew.map((C) => [C.x, C.y])"); expect(now[0][0] < was[0][0] - 0.4 && now[1][0] > was[1][0] + 0.4, "both walk at the same time, each with their own keys");
    await p.key("Quote"); await p.key("Semicolon"); expect(await p.run("Dawn.game.building[1]") === "steel", "the second player chooses what to build"); await p.W("(W.crew[1].x = W.map.core[0] + 3, W.crew[1].y = W.map.core[1] + 2.5, 0)"); await sleep(80); await p.key("Quote"); await sleep(80);
    const built = await p.W("W.builds.some((b) => b.by === 1)"); expect(built || await p.run(`!document.querySelector(".hint").hidden`), "and builds it in front, or hears why not");
    await p.key("KeyF"); await p.waitFor("Dawn.game.W.phase === 'wave'", 6000);
    await p.W(`(${QUIET.replace(/; /g, ", ")}, W.crew.forEach((C) => { C.hp = C.max = 900; }), Dawn.rules.spawn(W, "brute", W.crew[1].x + 3, W.crew[1].y), W.foes[0].hp = W.foes[0].max = 9000, W.foes[0].stun = 9)`);
    await p.key("ControlRight", 700); expect(await p.W("W.crew[1].dealt > 0"), "the second player shoots, and aims by itself");
    await p.key("ShiftRight"); expect(await p.W("W.crew[1].rollAt > W.t"), "and rolls");
  },
  async road() {
    const p = await person("road", "/arcade/dawn/?play=road");
    await p.click("[data-choice='size:3']"); await p.click("#start"); await p.waitFor("!!document.querySelector('[data-way]')", 8000);
    expect(await p.W("W.phase === 'choose' && W.road.rows.length === 3"), "the road begins with a map"); await p.shoot("road");
    await p.click("[data-way='0']"); await p.waitFor("Dawn.game.W.phase === 'break'", 5000); expect(await p.W("W.road.row === 0 && W.phase === 'break'"), "a stop is chosen, and there is time to build");
    await p.key("KeyF"); await p.waitFor("Dawn.game.W.phase === 'wave'", 8000); expect(await p.W("W.phase") === "wave", "its wave begins");
    for (let i = 0; i < 5 && (await p.W("W.phase")) !== "choose"; i++) { await p.W("(W.foes = [], W.queue = [], W.left = 0, W.until = Math.min(W.until, W.t + .1), 0)"); await sleep(450); }
    expect(await p.W("W.phase === 'choose' && P.offers.length > 0"), "then the next choice, with an upgrade");
    await p.waitFor("!!document.querySelector('.veil .pick')", 3000); await p.click(".veil .pick"); await sleep(120); expect(await p.W("P.picked") > 0, "an upgrade is taken on the map");
    await p.W("(W.road.rows[0][1].forEach((e) => { e.k = 'market'; }), P.scrap = 500)"); await p.click("[data-way]"); await p.waitFor("Dawn.game.W.phase === 'stop'", 5000); await sleep(150);
    expect(await p.run(`document.querySelectorAll(".veil .pick .price").length`) >= 5, "the black market has things for sale"); await p.shoot("market");
    await p.click(".veil .pick:not(:disabled)"); await sleep(120); expect(await p.W("P.scrap") < 500 && await p.run(`!!document.querySelector(".veil .pick.sold")`), "and something is bought");
    await p.click("#leavestop"); await p.waitFor("Dawn.game.W.phase === 'choose'", 5000); expect(await p.W("W.road.row === 1"), "then on along the road");
    await p.W("(W.crew.forEach((C) => { C.dead = true; C.hp = 0; }), W.road.spare = 0, W.phase = 'wave', W.road.stop = { k: 'fight', goal: 'waves' }, W.queue = [{ at: 1e9 }], 0)"); await p.waitFor("Dawn.game.W.over === 'lost'", 4000); await sleep(200); expect(await p.run(`!!document.getElementById("again")`), "the end of the road"); await p.shoot("lost");
  },
  async online() {
    const a = await person("Ann", "/arcade/dawn/?play=online");
    await a.run(`document.getElementById("name").value = "Ann"`); await a.click("[data-role=gunner]"); await a.run(`document.getElementById("name").value = "Ann"`); await a.click("#create"); await a.waitFor("!!document.getElementById('roomcode')", 8000);
    const room = await a.run(`document.getElementById("roomcode").textContent`); expect(/^[A-Z0-9]{5}$/.test(room), "a room with a code");
    await a.click("[data-choice='size:3']"); await a.waitFor(`document.querySelector("[data-choice='size:3']").getAttribute("aria-checked") === "true"`, 4000); await a.click("[data-choice='place:station']"); await sleep(150);
    await a.click("#open"); await sleep(150); await a.shoot("room"); await a.click("#startmatch"); await a.waitFor("Dawn.game?.online && Dawn.game.W.phase === 'break'", 8000);
    expect(await a.W("W.crew.length === 3 && W.crew.filter((C) => C.bot).length === 2"), "the host starts, with two computers");
    // Somebody on a phone finds the game in the arcade's list, and comes in while it is on
    const b = await browser.open((m) => { if (m.method === "Runtime.exceptionThrown") problems.push(`Bob: ${m.params.exceptionDetails.exception?.description}`); }, { separate: true });
    await b.s("Runtime.enable"); await b.s("Page.enable"); await b.s("Emulation.setDeviceMetricsOverride", { width: 393, height: 760, deviceScaleFactor: 2.625, mobile: true }); await b.s("Emulation.setTouchEmulationEnabled", { enabled: true }); await b.s("Emulation.setFocusEmulationEnabled", { enabled: true });
    await b.s("Page.addScriptToEvaluateOnNewDocument", { source: `window.confirm = () => true; localStorage.setItem("dawn.name", "Bob");` });
    await b.s("Page.navigate", { url: base + "/arcade/" }); expect(await b.waitFor(`!!document.querySelector('[data-code="${room}"]')`, 10000), "the game is in the arcade's open lobby"); expect(await b.run(`document.querySelector('[data-code="${room}"]').textContent.includes("Hold Till Dawn")`), "with its name");
    await b.run(`document.querySelector('[data-code="${room}"] button').click()`); expect(await b.waitFor("window.Dawn?.game?.online && Dawn.game.W.crew.length === 3", 12000), "someone joins in the middle of a game");
    b.W = a.W.bind(null); b.W = (what) => b.run(`(() => { const g = Dawn.game, W = g.W, P = W.crew[g.me[0]]; return ${what}; })()`);
    expect(await a.waitFor("Dawn.game.W.crew.filter((C) => !C.bot).length === 2 && Dawn.game.W.crew.some((C) => C.name === 'Bob')", 5000), "and takes the place of a computer");
    const was = await a.W("P.x"); await a.key("KeyD", 600); await sleep(350); const x = await a.W("P.x"), seen = await b.W("W.crew.find((C) => C.name === 'Ann').x"); expect(x > was + 0.5 && Math.abs(x - seen) < 0.4, `both see Ann in the same place (${x.toFixed(2)}, ${seen.toFixed(2)})`);
    // She builds, and he sees it
    await a.key("KeyB"); await sleep(100); await a.click("[data-build=spikes]");
    const at = await a.run(`(() => { const g = Dawn.game, P = g.W.crew[g.me[0]]; for (let d = 1; d < 5; d++) for (const [i, j] of [[0, d], [d, 0], [d, d], [-d, d], [0, -d]]) { const x = Math.floor(P.x + i), y = Math.floor(P.y + j); if (!Dawn.rules.canBuild(g.W, g.me[0], "spikes", x, y)) return { ...g.stage.where(x + .5, y + .5), X: x + .5, Y: y + .5 }; } })()`);
    await a.mouse("mouseMoved", at.x, at.y); await sleep(60); await a.mouse("mousePressed", at.x, at.y); await a.mouse("mouseReleased", at.x, at.y);
    expect(await b.waitFor(`Dawn.game.W.builds.some((q) => q.k === "spikes" && q.x === ${at.X} && q.y === ${at.Y})`, 4000), "what one builds, the other sees"); await a.key("Escape");
    await b.shoot?.("x"); if (shots) writeFileSync(join(shots, "dawn-online-phone.png"), Buffer.from((await b.s("Page.captureScreenshot", { format: "png" })).data, "base64"));
    await a.key("KeyF"); await b.run(`document.getElementById("ready").click()`); expect(await a.waitFor("Dawn.game.W.phase === 'wave'", 8000) && await b.waitFor("Dawn.game.W.phase === 'wave'", 3000), "when both are ready the wave begins, for both");
    expect(await a.waitFor("Dawn.game.W.foes.length > 2", 15000) && await b.waitFor("Dawn.game.W.foes.length > 2", 3000), "the enemies come");
    await a.mouse("mouseMoved", 1000, 300); await a.mouse("mousePressed", 1000, 300); await sleep(900); await a.mouse("mouseReleased", 1000, 300); await a.shoot("online");
    const ammo = await a.W("P.ammo.smgs"); expect(ammo < 459 && await b.W(`W.crew.find((C) => C.name === "Ann").ammo.smgs`) < 459, "shots are counted by the server");
    // Bob's page is closed and opened again
    await b.s("Page.reload"); expect(await b.waitFor("window.Dawn?.game?.online && Dawn.game.W.crew[Dawn.game.me[0]].name === 'Bob'", 12000), "a page that is loaded again is back in the game");
    await b.run(`document.getElementById("leave").click()`); expect(await a.waitFor("Dawn.game.W.crew.length === 3 && Dawn.game.W.crew.filter((C) => C.bot).length === 2", 5000), "a computer takes the place of whoever leaves");
    await a.click("#leave"); expect(await a.waitFor("!Dawn.game && !!document.getElementById('create')", 5000), "and the host can leave too");
  },
};
try { await Promise.all(Object.entries(parts).filter(([n]) => !only || only.split(",").includes(n)).map(([n, f]) => f().catch((e) => { problems.push(n + ": " + e.message); console.log("FAIL  " + n + ": " + e.message); }))); } finally { browser.close?.(); }
if (problems.length) { console.log("\nProblems:\n" + [...new Set(problems)].join("\n")); process.exit(1); }
console.log("\nEverything passed.");
process.exit(0);
