// Draws the small pictures of the five places for the menu of Rent Is Due, from the real boards, into site/party/rent/places.webp.
// Run it again after changing a place:  node scripts/places-rent.mjs
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { launch, sleep } from "../tests/browser.mjs";
import { serve } from "./serve.mjs";
setTimeout(() => { console.error("It took too long"); process.exit(1); }, 100000).unref();
const local = await serve(join(import.meta.dirname, "../site")), b = await launch(), p = await b.open(() => {}); await p.s("Page.enable"); await p.s("Page.navigate", { url: local.base + "/party/rent/" }); await sleep(2000);
const draw = async () => {
  const { Town } = await import("/party/rent/town.js"), { CLASSIC, layout } = await import("/party/rent/board.js"), { PLACES } = await import("/party/rent/games.js"), W = 320, H = 200, out = document.createElement("canvas"); out.width = W * 3; out.height = H * 2; const g = out.getContext("2d"), c = document.createElement("canvas"); document.body.append(c); let t = null;
  for (const [i, theme] of PLACES.entries()) { if (!t) { t = new Town(c, layout(CLASSIC), () => ({ name: "" }), { theme, light: "day" }); ["duck", "toast", "banana"].forEach((k, j) => { t.seat(k, j, `${[2, 24, 35][j]}`); t.own([1, 21, 37][j], j); t.raise([1, 21, 37][j], [3, 4, 5][j]); }); } else t.dress({ theme, light: "day" }); t.resize(W * 2, H * 2, 1); t.zoom = 1.55; for (let j = 0; j < 60; j++) t.tick(0.05); t.frame(0, true); t.draw(); g.drawImage(c, (i % 3) * W, Math.floor(i / 3) * H, W, H); }
  return out.toDataURL("image/webp", 0.82);
};
const data = Buffer.from((await p.run(`(${draw})()`)).split(",")[1], "base64"); writeFileSync(join(import.meta.dirname, "../site/party/rent/places.webp"), data); console.log(`places.webp: ${Math.round(data.length / 1024)} KB`); await b.close(); process.exit(0);
