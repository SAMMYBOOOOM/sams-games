// Starts a headless Edge or Chrome and talks to it directly, so no npm packages are needed.
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// Ends a suite that hangs. PATIENCE=3 gives three times as long, for when the PC is slow. What is checked stays the same.
export function giveUp(seconds) { const s = seconds * (Number(process.env.PATIENCE) || 1); setTimeout(() => { console.log(`FAIL  gave up after ${s} seconds`); process.exit(1); }, s * 1000).unref(); }

export async function launch(extraArgs = []) {
  const browserPath = [
    process.env.BROWSER_PATH,
    "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
  ].find((p) => p && existsSync(p));
  if (!browserPath) throw new Error("No browser found. Set BROWSER_PATH.");
  const profile = mkdtempSync(join(tmpdir(), "sam-games-"));
  const browser = spawn(browserPath, [
    "--headless=new", "--remote-debugging-port=0", `--user-data-dir=${profile}`,
    "--no-first-run",
    ...extraArgs,
    "--disable-background-timer-throttling", "--disable-renderer-backgrounding", "--disable-backgrounding-occluded-windows", "--window-size=1200,1000", "about:blank",
  ]);
  const wsUrl = await new Promise((resolve, reject) => {
    let out = "";
    browser.stderr.on("data", (d) => {
      out += d;
      const m = out.match(/DevTools listening on (ws:\S+)/);
      if (m) resolve(m[1]);
    });
    browser.on("exit", () => reject(new Error("Browser exited early")));
  });
  const ws = new WebSocket(wsUrl);
  await new Promise((r) => (ws.onopen = r));
  let nextId = 0;
  const pending = new Map();
  const listeners = new Map(); // one per open tab
  ws.onmessage = ({ data }) => {
    const m = JSON.parse(data);
    if (m.id) {
      const p = pending.get(m.id);
      pending.delete(m.id);
      m.error ? p.reject(new Error(m.error.message)) : p.resolve(m.result);
    } else listeners.get(m.sessionId)?.(m);
  };
  const send = (method, params = {}, sessionId) =>
    new Promise((resolve, reject) => {
      const id = ++nextId;
      pending.set(id, { resolve, reject });
      ws.send(JSON.stringify({ id, method, params, sessionId }));
    });

  process.on("exit", () => browser.kill());

  // Opens a tab. run() evaluates an expression in it, waitFor() polls until one is true.
  async function open(onEvent, { separate = false } = {}) {
    // "separate" gives the tab its own storage, like a different person's browser.
    const own = separate ? await send("Target.createBrowserContext") : {};
    const { targetId } = await send("Target.createTarget", { url: "about:blank", ...own });
    let { sessionId } = await send("Target.attachToTarget", { targetId, flatten: true });
    if (onEvent) listeners.set(sessionId, onEvent);
    const s = (method, params) => send(method, params, sessionId);
    const run = async (expression) => {
      const r = await s("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
      return r.result.value;
    };
    const waitFor = async (expression, ms = 30000) => {
      for (const end = Date.now() + ms; Date.now() < end; await sleep(100)) if (await run(expression)) return true;
      return false;
    };
    const close = async () => {
      listeners.delete(sessionId);
      await send("Target.closeTarget", { targetId }).catch(() => {});
    };
    // Lets go of the tab for a while, for what a browser only does when nothing is attached.
    const away = async (ms) => {
      await send("Target.detachFromTarget", { sessionId });
      listeners.delete(sessionId);
      await sleep(ms);
      ({ sessionId } = await send("Target.attachToTarget", { targetId, flatten: true }));
      if (onEvent) listeners.set(sessionId, onEvent);
    };
    return { s, run, waitFor, close, away };
  }
  async function close() {
    await send("Browser.close").catch(() => {});
    await sleep(1000);
    try { rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 }); } catch {}
  }
  return { open, close };
}

export const GAME_READY = `document.getElementById("puzzle")?.style.display !== "none" && !!document.getElementById("permalink-desc")?.hash`;
