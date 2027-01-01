// Switching between the tabs of a family of games: the next page must never be shown empty.
//   node tests/check-tabs.mjs [https://sams-games.duckdns.org]
import { join } from "node:path";
import { BoardRooms } from "../card-server/boards.mjs";
import { PokerRooms } from "../card-server/poker.mjs";
import { attach } from "../card-server/server.mjs";
import { serve } from "../scripts/serve.mjs";
import { launch, sleep } from "./browser.mjs";

let base = process.argv[2];
if (!base) { const local = await serve(join(import.meta.dirname, "../site"), 0); attach(local.server, { "/boards/ws": new BoardRooms(), "/poker/ws": new PokerRooms() }); base = local.base; }
const browser = await launch(["--lang=en-US"]), problems = [];
const expect = (ok, what) => { console.log(`${ok ? "PASS" : "FAIL"}  ${what}`); if (!ok) problems.push(what); };
const p = await browser.open((m) => { if (m.method === "Runtime.exceptionThrown") problems.push(m.params.exceptionDetails.exception?.description); }, { separate: true });
await p.s("Runtime.enable"); await p.s("Page.enable");
await p.s("Page.addScriptToEvaluateOnNewDocument", { source: `addEventListener("pagereveal", (e) => { window.reveal = { drawn: !!document.querySelector("#app h1"), fade: !!e.viewTransition }; });` });
const visit = async (path) => { await p.s("Page.navigate", { url: base + path }); await sleep(200); return p.waitFor(`location.pathname === "${path}" && !!document.querySelector(".family") && !!window.reveal`, 10000); };
for (const family of [["/boards/sea/", "/boards/salvo/", "/boards/powers/"], ["/boards/endless/", "/boards/ultimate/", "/boards/matryoshka/"], ["/boards/xiangqi/", "/boards/banqi/"], ["/poker/big2/", "/poker/doudizhu/", "/poker/safecrackers/", "/poker/lastcard/"]]) {
  await visit(family[0]);
  for (const to of [...family.slice(1), family[0]]) {
    await p.run(`document.querySelector('.family a[href="${to}"]').click()`);
    const there = await p.waitFor(`location.pathname === "${to}" && !!window.reveal`, 10000), r = await p.run("window.reveal");
    expect(there && r?.drawn && r.fade, `${to}: drawn before it is shown, and the old page stays until then ${JSON.stringify(r)}`);
  }
}
// Pointing at a tab with the mouse loads it in the background, and a click then shows it at once.
async function point(to, between = "", until = "true") {
  const r = await p.run(`(() => { const r = document.querySelector('.family a[href="${to}"]').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`);
  // Browsers don't load pages ahead while a test tool is attached, so it lets go while the page clicks by itself.
  await p.run(`{ setTimeout(() => { ${between} }, 2200); setTimeout(() => document.querySelector('.family a[href="${to}"]').click(), 2500); }`);
  await p.s("Input.dispatchMouseEvent", { type: "mouseMoved", x: 1, y: 1 });
  // Loading starts 0.2 seconds after the mouse arrives, and the tool must be gone by then.
  p.s("Input.dispatchMouseEvent", { type: "mouseMoved", ...r }).catch(() => {});
  await p.away(4500);
  await p.waitFor(`location.pathname === "${to}" && !!document.querySelector(".family")`, 10000);
  await p.waitFor(`!/Connecting|連線中/.test(document.getElementById("app").innerText)`, 9000); // one retry fits in this
  await p.waitFor(until, 5000);
  return p.run(`({ ahead: performance.getEntriesByType("navigation")[0].activationStart, lang: document.documentElement.lang, title: document.querySelector("#app h1").textContent, lobby: document.querySelector("#app").innerText })`);
}
await visit("/boards/sea/");
const first = await point("/boards/salvo/");
expect(first.ahead > 0, `a tab that is pointed at is loaded before the click (${Math.round(first.ahead)} ms ahead)`);
const connected = !/Connecting/.test(first.lobby) && /No public rooms|no open rooms|open/i.test(first.lobby);
expect(connected, "its lobby connects once it is shown" + (connected ? "" : `: ${first.lobby.replace(/\s+/g, " ").slice(0, 600)}`));
const second = await point("/boards/powers/", `I18N.set("zh")`, `document.documentElement.lang.startsWith("zh")`);
expect(second.lang.startsWith("zh") && second.title.includes("海戰棋"), `a language chosen in between counts (${second.lang}, ${second.title})`);
// A connection that never opens is given up, and the next one works.
if (!process.argv[2]) {
  await p.s("Page.enable"); // again, as the tool let go of the tab above
  await p.s("Page.addScriptToEvaluateOnNewDocument", { source: `{ const Real = WebSocket; let n = 0; window.WebSocket = function (url) { window.sockets = ++n; return n === 1 ? { readyState: 0, close() {} } : new Real(url); }; }` });
  await p.s("Page.navigate", { url: base + "/boards/endless/" });
  await p.waitFor(`window.sockets === 1`, 5000);
  expect(await p.waitFor(`window.sockets === 2 && !/Connecting|連線中|接続しています/.test(document.getElementById("app").innerText)`, 7000), "a connection that hangs is tried again");
  await sleep(4500);
  expect((await p.run("window.sockets")) === 2, "and one that works is left alone");
}
console.log(problems.length ? "\n" + problems.join("\n") : "\nNo problems");
await browser.close();
process.exit(problems.length ? 1 : 0);
