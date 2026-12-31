// Photographs every puzzle in night and day mode for the preview tiles.
//   node scripts/make-previews.mjs BUILT_SITE SAVES_FOLDER
// SAVES_FOLDER is "icons" in the upstream puzzles source: half-played boards that show each game off.
import { readdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { GAME_READY, launch, sleep } from "../tests/browser.mjs";
import { serve } from "./serve.mjs";

const [site, saves] = process.argv.slice(2).map((p) => resolve(p));
const out = join(import.meta.dirname, "../site/puzzles/previews");
const { base } = await serve(site);
const browser = await launch();
const queue = readdirSync(join(site, "puzzles/play")).map((f) => f.replace(".html", ""));

async function shoot(game) {
  const { s, run, waitFor, close } = await browser.open();
  await s("Emulation.setDeviceMetricsOverride", { width: 900, height: 1100, deviceScaleFactor: 1, mobile: false });
  await s("Page.navigate", { url: `${base}/puzzles/play/${game}.html` });
  if (!(await waitFor(GAME_READY))) throw new Error("did not start");
  const before = await run(`document.getElementById("permalink-desc").hash`);
  // The page makes a file picker on the fly, so catch it instead of letting it open.
  await run(`HTMLInputElement.prototype.click = function () { window.picker = this; }; document.getElementById("load").click()`);
  const { result } = await s("Runtime.evaluate", { expression: "window.picker" });
  await s("DOM.setFileInputFiles", { files: [join(saves, `${game}.sav`)], objectId: result.objectId });
  if (!(await waitFor(`document.getElementById("permalink-desc").hash !== ${JSON.stringify(before)}`, 5000))) console.log(`${game}: game ID unchanged after loading the saved board (normal for pegs)`);
  await run(`document.getElementById("puzzlecanvascontain").style.cssText = "width:360px;height:360px"; window.dispatchEvent(new Event("resize"))`);
  for (const theme of ["night", "day"]) {
    await run(`document.documentElement.dataset.theme = "${theme}"; window.dispatchEvent(new Event("themechange"))`);
    await sleep(100);
    const data = await run(`document.getElementById("puzzlecanvas").toDataURL("image/webp", 0.85)`);
    writeFileSync(join(out, `${game}-${theme}.webp`), Buffer.from(data.split(",")[1], "base64"));
  }
  await close();
}
await Promise.all(Array.from({ length: 8 }, async () => {
  for (let g; (g = queue.shift()); ) await shoot(g).catch((e) => console.log(`${g}: ${e.message}`));
}));
await browser.close();
process.exit();
