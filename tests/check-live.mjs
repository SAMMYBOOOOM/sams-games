// Checks a deployed copy of the site. No npm packages needed (Node 22+ and Edge or Chrome).
//   node tests/check-live.mjs [https://sams-games.duckdns.org] [--via=127.0.0.1:8443]
// Give a folder instead of an address to test a local build. --touch plays with taps, drags and the on-screen keypad instead of a mouse and keyboard.
// --via sends HTTPS through another address, such as an SSH tunnel to the server, while still
// checking the real hostname and certificate. JOBS=n sets how many games are open at once.
// For every puzzle linked from the homepage it opens the page in a headless browser and
// checks: no failed requests or script errors, a board is drawn, a click, drag or key press
// makes a move that can be undone, day mode works, the page fits a phone, and "New game"
// starts a different puzzle.
import http from "node:http";
import https from "node:https";
import tls from "node:tls";
import { serve } from "../scripts/serve.mjs";
import { GAME_READY, giveUp, launch, sleep } from "./browser.mjs";

const args = process.argv.slice(2);
const via = args.find((a) => a.startsWith("--via="))?.slice(6);
const touch = args.includes("--touch"); // play with taps and drags on a phone-sized screen
const jobs = Number(process.env.JOBS ?? 10);
const target = args.find((a) => !a.startsWith("--")) ?? "https://sams-games.duckdns.org";
const base = (target.includes("://") ? target : (await serve(target)).base).replace(/\/$/, "");
giveUp(100);
const EXPECTED_GAMES = 40;
let problems = 0;
const report = (ok, name, detail = "") => {
  if (!ok) problems++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? "  " + detail : ""}`);
};

// --- HTTP and certificate ---------------------------------------------------
const url = new URL(base);
const [host, port] = via ? via.split(":") : [url.hostname, url.port || (url.protocol === "https:" ? 443 : 80)];
// Six connections, as a browser has. With 80 new ones in the same moment about 1 in 300 never connected (1 Jan 2027).
const few = { http: new http.Agent({ keepAlive: true, maxSockets: 6 }), https: new https.Agent({ keepAlive: true, maxSockets: 6 }) };
const get = (path, { plain = false } = {}) =>
  new Promise((resolve, reject) => {
    const lib = plain || url.protocol === "http:" ? http : https;
    const req = lib.get({
      host: plain ? url.hostname : host, port: plain ? 80 : port, path, timeout: 15000, agent: lib === http ? few.http : few.https,
      servername: url.hostname, headers: { host: url.host },
    }, (res) => {
      let body = "";
      res.setEncoding("latin1");
      res.on("data", (d) => (body += d));
      res.on("end", () => resolve({ status: res.statusCode, ok: res.statusCode === 200, headers: res.headers, body }));
    });
    req.on("timeout", () => req.destroy(new Error("timed out")));
    req.on("error", reject);
  }).catch((e) => ({ status: e.message, ok: false, headers: {}, body: "" }));

if (url.protocol === "https:") {
  const cert = await new Promise((resolve, reject) => {
    const s = tls.connect({ host, port, timeout: 15000, servername: url.hostname }, () => {
      resolve(s.getPeerCertificate()); // Node has already verified the chain and hostname
      s.end();
    });
    s.on("timeout", () => s.destroy(new Error("timed out")));
    s.on("error", reject);
  }).catch((e) => e);
  if (cert instanceof Error) report(false, "HTTPS certificate", cert.message);
  else report(true, "HTTPS certificate", `${cert.issuer.O}, valid until ${cert.valid_to}`);

  const r = await get("/", { plain: true });
  const to = r.headers.location;
  report([301, 308].includes(r.status) && to?.startsWith("https://"), "HTTP redirect", `${r.status} -> ${to}`);
}
const home = await get("/");
report(home.body.includes('href="/puzzles/"'), "Homepage links to the puzzles");
const list = await get("/puzzles/");
const html = list.body;
report(home.ok, "Homepage", String(home.status));
const games = [...html.matchAll(/href="(play\/([a-z]+)\.html)"/g)].map((m) => ({ path: "puzzles/" + m[1], name: m[2] }));
report(games.length === EXPECTED_GAMES, "Games linked", String(games.length));
for (const p of ["puzzles/doc/index.html", "puzzles/LICENCE.txt", "assets/theme.js", "assets/site.css"]) {
  const r = await get(`/${p}`);
  report(r.ok, p, String(r.status));
}
const wasm = await get("/puzzles/js/net.wasm");
report(wasm.headers["content-type"] === "application/wasm", "WebAssembly type", wasm.headers["content-type"]);

const old = await get("/play/net.html");
if (url.protocol === "https:") report(old.status === 301 && old.headers.location === "/puzzles/play/net.html", "Old game links redirect", `${old.status} -> ${old.headers.location}`);
const shots = [...html.matchAll(/src="(previews\/[^"]+)"/g)].map((m) => m[1]);
const missing = (await Promise.all(shots.map(async (p) => ((await get("/puzzles/" + p)).ok ? null : p)))).filter(Boolean);
report(shots.length === EXPECTED_GAMES * 2 && !missing.length, "Preview images", missing.length ? "missing: " + missing.join(", ") : String(shots.length));

// --- Browser ----------------------------------------------------------------
const browser = await launch(via ? [`--host-resolver-rules=MAP ${url.hostname}:443 ${via}`] : []);

const PHONE = { width: 375, height: 700, deviceScaleFactor: 2, mobile: true };

async function checkGame({ path, name }) {
  const errors = [];
  const { s, run, waitFor, close } = await browser.open((m) => {
    const p = m.params;
    if (m.method === "Runtime.exceptionThrown") errors.push("script error: " + (p.exceptionDetails.exception?.description ?? p.exceptionDetails.text));
    if (m.method === "Network.responseReceived" && p.response.status >= 400 && !p.response.url.endsWith("/favicon.ico"))
      errors.push(`${p.response.status} ${p.response.url}`);
    if (m.method === "Network.loadingFailed" && !p.canceled) errors.push("network: " + p.errorText);
  });
  try {
    await Promise.all(["Page.enable", "Runtime.enable", "Network.enable"].map((m) => s(m)));
    if (touch) {
      await s("Emulation.setDeviceMetricsOverride", PHONE);
      await s("Emulation.setTouchEmulationEnabled", { enabled: true });
    }
    await s("Page.navigate", { url: `${base}/${path}` });
    if (!(await waitFor(GAME_READY, 30000))) return [...errors, "did not start within 30 s"];

    const colours = await run(`(() => { const c = document.getElementById("puzzlecanvas");
      const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
      const seen = new Set(); for (let i = 0; i < d.length; i += 4) seen.add(d[i] << 16 | d[i+1] << 8 | d[i+2]);
      return seen.size; })()`);
    if (colours < 2) errors.push("board is blank");

    // Real input events: click a grid of points, then drag, then keys, until a move registers.
    const moved = () => run(`!document.getElementById("undo").disabled`);
    if (await moved()) errors.push("Undo was already enabled before any move");
    const box = await run(`(() => { const c = document.getElementById("puzzlecanvas"); c.scrollIntoView({block: "center"});
      const r = c.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; })()`);
    const mouse = (type, x, y, button = "left") => touch
      ? s("Input.dispatchTouchEvent", { type: { mousePressed: "touchStart", mouseMoved: "touchMove", mouseReleased: "touchEnd" }[type], touchPoints: type === "mouseReleased" ? [] : [{ x, y }] })
      :
      s("Input.dispatchMouseEvent", { type, x, y, button, buttons: button === "left" ? 1 : 2, clickCount: 1 });
    const at = (fx, fy) => [box.x + box.w * fx, box.y + box.h * fy];
    const steps = [0.5, 0.3, 0.7, 0.15, 0.85, 0.4, 0.6, 0.22, 0.78, 0.08, 0.92];
    const press = async (key) => {
      if (touch) return run(`[...document.querySelectorAll(".pad button")].find((b) => b.textContent === ${JSON.stringify(key === "Enter" ? "Submit" : key)})?.click()`);
      const vk = { ArrowRight: 39, ArrowDown: 40, ArrowLeft: 37, Enter: 13 }[key] ?? key.charCodeAt(0);
      const code = key.length === 1 ? "Digit" + key : key;
      await s("Input.dispatchKeyEvent", { type: "keyDown", key, code, windowsVirtualKeyCode: vk, text: key.length === 1 ? key : undefined });
      await s("Input.dispatchKeyEvent", { type: "keyUp", key, code, windowsVirtualKeyCode: vk });
    };
    let ok = false;
    // Try taps and drags in the page itself: real device touches are slow to send by the hundred.
    if (touch && name !== "mines" && name !== "guess") ok = await run(`(async () => {
      const c = document.getElementById("puzzlecanvas"), steps = ${JSON.stringify(steps)};
      const moved = () => !document.getElementById("undo").disabled;
      const fire = (type, x, y) => { const b = c.getBoundingClientRect();
        c.dispatchEvent(new PointerEvent(type, { pointerType: "touch", pointerId: 7, cancelable: true, clientX: b.x + b.width * x, clientY: b.y + b.height * y })); };
      const digit = [...document.querySelectorAll(".pad button")].find((b) => ["1", "Ghost"].includes(b.textContent));
      for (const y of steps) for (const x of steps) for (let twice = 0; twice < 2; twice++) {
        fire("pointerdown", x, y); fire("pointerup", x, y);
        if (moved()) return true;
        if (digit) { digit.click(); if (moved()) return true; }
      }
      for (const y of steps) for (const x of steps) for (const [dx, dy] of [[.15, 0], [0, .15], [.3, 0], [0, .3]]) {
        fire("pointerdown", x, y); fire("pointermove", x + dx / 2, y + dy / 2); fire("pointermove", x + dx, y + dy); fire("pointerup", x + dx, y + dy);
        if (moved()) return true;
      }
      return false;
    })()`);
    if (name === "guess") { // a move is a whole submitted row
      if (!touch) await run(`document.getElementById("puzzlecanvas").focus()`);
      for (const key of ["1", "1", "2", "2", "Enter"]) await press(key);
      ok = await moved();
    }
    // Clicking is enough for most games; number games also need a digit typed in the chosen cell.
    if (!ok) outer: for (const fy of steps) for (const fx of steps) {
      await mouse("mousePressed", ...at(fx, fy));
      await mouse("mouseReleased", ...at(fx, fy));
      if ((ok = await moved())) break outer;
      await press("1");
      if ((ok = await moved())) break outer;
    }
    if (!ok) outer2: for (const fy of steps) for (const fx of steps) for (const [dx, dy] of [[0.15, 0], [0, 0.15], [0.3, 0], [0, 0.3]]) {
      await mouse("mousePressed", ...at(fx, fy));
      await mouse("mouseMoved", ...at(fx + dx, fy + dy));
      await mouse("mouseReleased", ...at(fx + dx, fy + dy));
      if ((ok = await moved())) break outer2;
    }
    if (!ok) {
      await run(`document.getElementById("puzzlecanvas").focus()`);
      for (const key of ["ArrowRight", "ArrowDown", "Enter", "1", "ArrowLeft", "2"]) {
        await press(key);
        if ((ok = await moved())) break;
      }
    }
    if (!ok) errors.push("no move registered from clicks, drags or keys");
    else {
      await run(`document.getElementById("undo").click()`);
      if (await run(`document.getElementById("redo").disabled`)) errors.push("Undo did not undo");
    }
    // Compare the seed too: Pegs' default board is always the same cross, so its ID never changes.
    // This comes after the move test because New game is itself undoable.
    // Holding must do what the right button does: in Mines, plant a flag. So must the Flag button.
    // Then the same square must answer when the board is zoomed in and scrolled.
    if (touch && name === "mines") {
      await s("Page.bringToFront");
      const flags = async () => +(await run(`document.getElementById("statusbar").textContent`)).match(/Marked: (\d+)/)?.[1];
      const canvasPoint = (fx, fy) => run(`(() => { const b = document.getElementById("puzzlecanvas").getBoundingClientRect(); return [b.x + b.width * ${fx}, b.y + b.height * ${fy}]; })()`);
      const tap = async (fx, fy, ms) => {
        const p = await canvasPoint(fx, fy);
        await mouse("mousePressed", ...p);
        if (ms) await sleep(ms);
        await mouse("mouseReleased", ...p);
      };
      const spots = [0.15, 0.24, 0.32, 0.41, 0.5, 0.59, 0.67].flatMap((y) => [0.15, 0.24, 0.32, 0.41].map((x) => [x, y]));
      const flagOne = async (ms, skip) => {
        const n = await flags();
        for (const p of spots) { if (p === skip) continue; await tap(...p, ms); if ((await flags()) > n) return p; }
      };
      const mode = (i) => run(`document.querySelectorAll(".modes button")[${i}].click()`);
      const first = await flagOne(700);
      if (!first) errors.push("holding did not plant a flag");
      await mode(1);
      if (!(await flagOne(0, first))) errors.push("the Flag button did not plant a flag");
      await mode(0);
      if (first) {
        const n = await flags();
        await run(`for (let i = 0; i < 2; i++) document.querySelector(".zoom button:nth-of-type(2)").click(); (() => {
          const v = document.getElementById("boardscroll"), c = document.getElementById("puzzlecanvas");
          v.scrollIntoView({ block: "center" });
          const a = v.getBoundingClientRect(), b = c.getBoundingClientRect();
          v.scrollBy(b.x + b.width * ${first[0]} - a.x - a.width / 2, b.y + b.height * ${first[1]} - a.y - a.height / 2);
        })()`);
        await tap(...first, 700);
        if ((await flags()) !== n - 1) errors.push("holding on the zoomed board missed its square");
        await run(`for (let i = 0; i < 2; i++) document.querySelector(".zoom button").click()`);
      }
    }

    // Switching to day must redraw the board on a lighter background. The tabs share one saved
    // theme, so start from night explicitly.
    const background = `(() => { const c = document.getElementById("puzzlecanvas");
      return [...c.getContext("2d").getImageData(1, 1, 1, 1).data].slice(0, 3).reduce((a, b) => a + b) / 3; })()`;
    const toggle = `document.querySelector("[data-theme-toggle]").click()`;
    if (await run(`document.documentElement.dataset.theme !== "night"`)) await run(toggle);
    const night = await run(background);
    await run(toggle);
    const day = await run(background);
    if (!(day > night + 60)) errors.push(`day mode did not lighten the board (${night.toFixed(0)} -> ${day.toFixed(0)})`);

    // On a phone the board must shrink to fit, with no sideways scrolling.
    await s("Emulation.setDeviceMetricsOverride", PHONE);
    await s("Page.captureScreenshot", { format: "jpeg", quality: 10 }); // background tabs only lay out when drawn
    const right = `Math.max(document.documentElement.scrollWidth, document.getElementById("puzzlecanvas").getBoundingClientRect().right)`;
    if (!(await waitFor(`${right} <= 375`, 5000))) errors.push(`${(await run(right)) - 375}px too wide on a phone`);

    const link = `document.getElementById("permalink-desc").hash + document.getElementById("permalink-seed").hash`;
    const before = await run(link);
    await run(`document.getElementById("new").click()`);
    if (!(await waitFor(`${link} !== ${JSON.stringify(before)}`, 20000))) errors.push("New game did not change the puzzle");
    return errors;
  } catch (e) {
    return [...errors, String(e.message)];
  } finally {
    await close();
  }
}

// Things Sam found on a real phone. Each opens its own page with a phone's fractional pixel ratio.
async function phonePage(path) {
  const page = await browser.open();
  await page.s("Page.enable");
  await page.s("Emulation.setDeviceMetricsOverride", { ...PHONE, deviceScaleFactor: 2.625 });
  await page.s("Emulation.setTouchEmulationEnabled", { enabled: true });
  await page.s("Page.navigate", { url: `${base}/puzzles/play/${path}` });
  if (!(await page.waitFor(GAME_READY, 30000))) throw new Error("did not start");
  await page.s("Page.bringToFront");
  await page.s("Page.captureScreenshot", { format: "jpeg", quality: 5 });
  const touchAt = (type, p) => page.s("Input.dispatchTouchEvent", { type, touchPoints: p ? [{ x: p[0], y: p[1] }] : [] });
  return { ...page, touchAt };
}
const PIXELS = `(() => { const c = document.getElementById("puzzlecanvas"); return [...c.getContext("2d").getImageData(0, 0, c.width, c.height).data]; })()`;
async function checkMinesNumbers() {
  // Column 5 of this 8 by 4 board is all mines, so the numbers in column 4 touch 2 or 3 of them.
  const { run, touchAt, close } = await phonePage("mines.html#8x4n4:0,1,u08080808");
  const marked = () => run(`+document.getElementById("statusbar").textContent.match(/Marked: (\\d+)/)?.[1]`);
  const tap = async (col, row) => {
    const p = await run(`(() => { const c = document.getElementById("puzzlecanvas"); c.scrollIntoView({ block: "center" }); const b = c.getBoundingClientRect(), t = b.width / 11;
      return [b.x + b.width / 2 + (${col} - 3.5) * t, b.y + b.height / 2 + (${row} - 1.5) * t]; })()`);
    await touchAt("touchStart", p);
    await touchAt("touchEnd");
  };
  await tap(3, 0);
  const two = await marked();
  await run(`document.querySelectorAll(".modes button")[1].click()`);
  await tap(3, 1);
  const three = await marked();
  await run(`document.getElementById("undo").click()`);
  const undone = await marked();
  await close();
  return two === 2 && three === 3 && undone === 2 ? "" : `expected 2, 3 and 2 flags, got ${two}, ${three} and ${undone}`;
}
async function checkMinesSlide() {
  const { run, touchAt, close } = await phonePage("mines.html");
  await run(`for (let i = 0; i < 4; i++) document.querySelector(".zoom button:nth-of-type(2)").click(); document.getElementById("boardscroll").scrollIntoView({ block: "center" })`);
  await sleep(200);
  const where = `(() => { const v = document.getElementById("boardscroll"); return [v.scrollLeft, v.scrollTop]; })()`;
  const board = `document.getElementById("puzzlecanvas").toDataURL()`, before = await run(board), from = await run(where);
  const [x, y] = await run(`(() => { const b = document.getElementById("boardscroll").getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; })()`);
  await touchAt("touchStart", [x, y]);
  for (let i = 1; i <= 10; i++) await touchAt("touchMove", [x - 8 * i, y - 8 * i]);
  await touchAt("touchEnd");
  await sleep(400);
  const to = await run(where), after = await run(board), played = await run(`!document.getElementById("undo").disabled`);
  await close();
  if (played || before !== after) return "sliding on the zoomed board played a move";
  return to[0] - from[0] > 30 && to[1] - from[1] > 30 ? "" : `sliding did not move the board: ${from} -> ${to}`;
}
// Pinches with both fingers on the board. Nothing may be played, and the spot between them must stay put.
async function checkPinch(game) {
  const { s, run, close } = await phonePage(game + ".html");
  await run(`document.getElementById("boardscroll").scrollIntoView({ block: "center" })`);
  const look = () => run(`(() => { const b = document.getElementById("puzzlecanvascontain").getBoundingClientRect(), v = document.getElementById("boardscroll").getBoundingClientRect();
    return { zoom: +getComputedStyle(document.getElementById("boardscroll")).getPropertyValue("--zoom") || 1, x: b.x, y: b.y, w: b.width, h: b.height, vx: v.x, vy: v.y, vw: v.width, vh: v.height, played: !document.getElementById("undo").disabled }; })()`);
  const a = await look(), cx = a.vx + a.vw * 0.4, cy = a.vy + a.vh * 0.45;
  const pinch = async (from, to) => {
    const points = (d) => [{ x: cx - d, y: cy - d / 3, id: 1 }, { x: cx + d, y: cy + d / 3, id: 2 }];
    await s("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: points(from).slice(0, 1) }); // one finger always lands first
    await s("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: points(from) });
    for (let i = 1; i <= 8; i++) await s("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: points(from + ((to - from) * i) / 8) });
    await s("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await sleep(300);
  };
  await pinch(30, 75);
  const b = await look();
  await pinch(100, 20);
  const c = await look();
  await close();
  if (b.played || c.played) return "pinching played a move";
  if (!(b.zoom > 2.2 && b.zoom < 2.8)) return `spreading the fingers 2.5 times gave zoom ${b.zoom}`;
  const drift = Math.hypot(b.x + ((cx - a.x) / a.w) * b.w - cx, b.y + ((cy - a.y) / a.h) * b.h - cy);
  if (drift > 6) return `the board moved ${drift.toFixed(0)}px away from the fingers`;
  return c.zoom === 1 ? "" : `pinching together gave zoom ${c.zoom}`;
}
async function checkGuessDrag() {
  const { run, close } = await phonePage("guess.html");
  const stray = await run(`(async () => {
    const c = document.getElementById("puzzlecanvas"), nap = (n) => new Promise((r) => setTimeout(r, n));
    const fire = (type, x, y) => { const b = c.getBoundingClientRect(); c.dispatchEvent(new PointerEvent(type, { pointerType: "touch", pointerId: 7, cancelable: true, clientX: b.x + b.width * x, clientY: b.y + b.height * y })); };
    for (const y of [0.1, 0.3, 0.5]) {
      fire("pointerdown", 0.08, y);
      for (let i = 0; i < 40; i++) { fire("pointermove", 0.08 + 0.013 * i, y + 0.2 * Math.sin(i / 5)); if (i % 4 === 0) await nap(5); }
      for (let i = 40; i > 0; i--) fire("pointermove", 0.08 + 0.013 * i, y);
      fire("pointerup", -0.02, -0.02);
    }
    await nap(300);
    const used = ${PIXELS};
    window.dispatchEvent(new Event("themechange")); // redraws everything from scratch
    await nap(200);
    const clean = ${PIXELS};
    return used.length !== clean.length ? -1 : used.filter((v, i) => Math.abs(v - clean[i]) > 12).length;
  })()`);
  await close();
  return stray === 0 ? "" : `${stray} stray values left on the board after dragging colours`;
}

let passed = 0;
const only = process.env.ONLY?.split(","); // e.g. ONLY=guess,filling
const chosen = games.filter((g) => !only || only.includes(g.name));
const total = chosen.length;
const check = async (g) => {
  const errors = await checkGame(g).catch((e) => [e.message]);
  if (!errors.length) passed++;
  report(!errors.length, g.name, errors.join("; "));
};
// Real touches need the tab in front, so in touch mode Mines goes last, by itself.
const alone = (g) => touch && g.name === "mines";
const queue = chosen.filter((g) => !alone(g));
await Promise.all(Array.from({ length: jobs }, async () => { for (let g; (g = queue.shift()); ) await check(g); }));
for (const g of chosen.filter(alone)) await check(g);

if (touch) for (const [name, f, game] of [["Mines flags around a number", checkMinesNumbers, "mines"], ["Mines slides when zoomed", checkMinesSlide, "mines"], ["Guess leaves no marks", checkGuessDrag, "guess"],
  ...["mines", "untangle", "bridges", "solo", "flip"].map((g) => ["Pinch zooms " + g, () => checkPinch(g), g])]) {
  if (only && !only.includes(game)) continue;
  const problem = await f().catch((e) => e.message);
  report(!problem, name, problem);
}

console.log(`\n${passed}/${total} games passed, ${problems} problem(s) in total`);
await browser.close();
process.exit(problems ? 1 : 0);
