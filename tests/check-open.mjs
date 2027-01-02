// Does every game still open, and does its room server answer? A few seconds, for after any change or deploy: a
// fault in one game's server file stops the server for all of them, and a shared file is on every page.
//   node tests/check-open.mjs [https://sams-games.duckdns.org]
import { join } from "node:path";
import { ArcadeRooms } from "../card-server/arcade.mjs";
import { BoardRooms } from "../card-server/boards.mjs";
import { DawnRooms } from "../card-server/dawn.mjs";
import { GhostRooms } from "../card-server/ghost.mjs";
import { PartyRooms } from "../card-server/party.mjs";
import { PokerRooms } from "../card-server/poker.mjs";
import { RentRooms } from "../card-server/rent.mjs";
import { Rooms } from "../card-server/rooms.mjs";
import { SchnauzerRooms } from "../card-server/schnauzer.mjs";
import { attach } from "../card-server/server.mjs";
import { serve } from "../scripts/serve.mjs";
import { giveUp, launch, sleep } from "./browser.mjs";

// Every page with a game. A new one goes here, and a new room server in DOORS
const PAGES = ["/", "/puzzles/", "/cards/", "/boards/", ...["endless", "matryoshka", "ultimate", "chess", "xiangqi", "shogi", "banqi", "sea", "salvo", "powers", "daily"].map((g) => `/boards/${g}/`), "/poker/", ...["big2", "doudizhu", "safecrackers", "lastcard"].map((g) => `/poker/${g}/`), "/arcade/", "/arcade/rowdy/", "/arcade/dawn/", "/ghost/", "/schnauzer/", "/party/", "/party/house/", "/party/rent/"];
const DOORS = { "/cards/ws": Rooms, "/boards/ws": BoardRooms, "/poker/ws": PokerRooms, "/arcade/ws": ArcadeRooms, "/dawn/ws": DawnRooms, "/ghost/ws": GhostRooms, "/schnauzer/ws": SchnauzerRooms, "/party/ws": PartyRooms, "/rent/ws": RentRooms };
let base = process.argv[2]?.replace(/\/$/, "");
if (!base) { const local = await serve(join(import.meta.dirname, "../site"), 0); attach(local.server, Object.fromEntries(Object.entries(DOORS).map(([path, Kind]) => [path, new Kind()]))); base = local.base; }
giveUp(100);
let problems = 0, errors = []; const expect = (ok, what, more = "") => { if (!ok) problems++; console.log(`${ok ? "PASS" : "FAIL"}  ${what}${ok ? "" : ` ${more}`}`); };
const browser = await launch(["--lang=en-US"]), p = await browser.open((m) => { if (m.method === "Runtime.exceptionThrown") errors.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text); }); await p.s("Page.enable"); await p.s("Runtime.enable");
for (const path of PAGES) {
  errors = []; await p.s("Page.navigate", { url: base + path }); const ready = `location.pathname === ${JSON.stringify(path)} && document.readyState === "complete" && document.querySelector("h1")?.textContent.trim() && document.querySelectorAll("button, a").length > 2`; let there = false; for (const end = Date.now() + 12000; !there && !errors.length && Date.now() < end; await sleep(60)) there = !!(await p.run(ready).catch(() => false)); await sleep(150);
  expect(there && !errors.length, `${path} opens`, errors.join(" | ").slice(0, 400) || await p.run("document.title + ': ' + (document.body?.innerText ?? '').slice(0, 120)"));
}
for (const path of Object.keys(DOORS)) { // asks for the public rooms, as the open lobby does
  const said = await p.run(`new Promise((done) => { const ws = new WebSocket(location.origin.replace("http", "ws") + ${JSON.stringify(path)}); ws.onopen = () => ws.send('{"t":"browse"}'); ws.onmessage = (e) => { done(JSON.parse(e.data).t); ws.close(); }; ws.onerror = () => done("no answer"); setTimeout(() => done("nothing in 8 seconds"), 8000); })`);
  expect(said === "rooms", `${path} answers`, said);
}
console.log(`\n${problems} problem(s)`); await browser.close(); process.exit(problems ? 1 : 0);
