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
async function point(to, between = "") {
  const r = await p.run(`(() => { const r = document.querySelector('.family a[href="${to}"]').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`);
  await p.s("Input.dispatchMouseEvent", { type: "mouseMoved", x: 1, y: 1 }); await p.s("Input.dispatchMouseEvent", { type: "mouseMoved", ...r });
  // Browsers don't load pages ahead while a test tool is attached, so it lets go while the page clicks by itself.
  await p.run(`{ setTimeout(() => { ${between} }, 2200); setTimeout(() => document.querySelector('.family a[href="${to}"]').click(), 2500); }`);
  await p.away(4500);
  await p.waitFor(`location.pathname === "${to}" && !!document.querySelector(".family")`, 10000); await sleep(1200);
  return p.run(`({ ahead: performance.getEntriesByType("navigation")[0].activationStart, lang: document.documentElement.lang, title: document.querySelector("#app h1").textContent, lobby: document.querySelector("#app").innerText })`);
}
await visit("/boards/sea/");
const first = await point("/boards/salvo/");
expect(first.ahead > 0, `a tab that is pointed at is loaded before the click (${Math.round(first.ahead)} ms ahead)`);
expect(!/Connecting/.test(first.lobby) && /No public rooms|no open rooms|open/i.test(first.lobby), "its lobby connects once it is shown");
const second = await point("/boards/powers/", `I18N.set("zh")`);
expect(second.lang.startsWith("zh") && second.title.includes("海戰棋"), `a language chosen in between counts (${second.lang}, ${second.title})`);
console.log(problems.length ? "\n" + problems.join("\n") : "\nNo problems");
await browser.close();
process.exit(problems.length ? 1 : 0);
