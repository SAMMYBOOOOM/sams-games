// Draws the small pictures of the guests, the allies and the Host for The House Always Moves into site/party/faces.webp, and of
// the boards into boards.webp, so that the menus need no 3D. Run it again after changing a guest or an ally: node scripts/faces-party.mjs
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { launch } from "../tests/browser.mjs";
import { serve } from "./serve.mjs";

const local = await serve(join(import.meta.dirname, "../site"), 0), browser = await launch(), p = await browser.open();
await p.s("Page.enable"); await p.s("Page.navigate", { url: local.base + "/party/nothing" }); await p.waitFor(`document.readyState === "complete" && location.pathname === "/party/nothing"`);
async function draw() {
  const T = await import("/party/three.js"), { Picture, lights } = await import("/party/light.js"), { ALLIES, GUESTS, Guest } = await import("/party/guests.js"), names = [...Object.keys(GUESTS), ...Object.keys(ALLIES), "host"], S = 176, cols = 6;
  const c = document.createElement("canvas"), pic = new Picture(c), scene = new T.Scene(), L = lights({ shadow: 0 }), cam = new T.PerspectiveCamera(24, 1, 0.1, 60), sheet = document.createElement("canvas"), g = sheet.getContext("2d"); scene.add(L); sheet.width = cols * S; sheet.height = Math.ceil(names.length / cols) * S;
  const clear = document.createElement("canvas"), q = clear.getContext("2d"); clear.width = clear.height = 352; pic.resize(352, 352, 1);
  names.forEach((n, i) => { const f = new Guest(n); f.quiet = true; f.blink = 99; f.group.rotation.y = 0.28; for (let k = 0; k < 20; k++) f.tick(1 / 40); scene.add(f.group); f.mesh.geometry.computeBoundingBox(); const b = f.mesh.geometry.boundingBox, hover = f.about.hover ?? 0, tall = b.max.y - b.min.y, wide = Math.max(tall, (b.max.x - b.min.x) * 1.02) * (f.about.size ?? 1), y = (b.max.y + b.min.y) / 2 + hover, d = (wide * 0.56) / Math.tan(Math.PI * 12 / 180); cam.position.set(0, y + d * 0.13, d + b.max.z * 0.5); cam.lookAt(0, y, 0);
    // Drawn on white and on black, so that what is behind can be taken away
    const on = (bg) => { scene.background = new T.Color(bg); pic.render(scene, cam); q.clearRect(0, 0, 352, 352); q.drawImage(c, 0, 0); return q.getImageData(0, 0, 352, 352); }, w = on("#ffffff"), k = on("#000000"); for (let j = 0; j < w.data.length; j += 4) { const a = 255 - Math.max(0, Math.min(255, w.data[j + 1] - k.data[j + 1])); for (let m = 0; m < 3; m++) k.data[j + m] = a ? Math.min(255, (k.data[j + m] * 255) / a) : 0; k.data[j + 3] = a; } q.putImageData(k, 0, 0); g.imageSmoothingQuality = "high"; g.drawImage(clear, (i % cols) * S, Math.floor(i / cols) * S, S, S); scene.remove(f.group); });
  return { url: sheet.toDataURL("image/webp", 0.86), names, w: sheet.width, h: sheet.height };
}
const r = await p.run(`(${draw})()`), data = Buffer.from(r.url.split(",")[1], "base64"); writeFileSync(join(import.meta.dirname, "../site/party/faces.webp"), data);
console.log(`site/party/faces.webp: ${r.w} x ${r.h}, ${Math.round(data.length / 1024)} KB\n${r.names.join(" ")}`);
async function maps() {
  const { Table } = await import("/party/stage.js"), { BOARDS } = await import("/party/boards.js"), W = 400, H = 250, sheet = document.createElement("canvas"), g = sheet.getContext("2d"); sheet.width = 3 * W; sheet.height = 2 * H; g.fillStyle = "#b9a8ea"; g.fillRect(0, 0, 3 * W, 2 * H); const q = g.createRadialGradient(2.5 * W, 1.5 * H, 10, 2.5 * W, 1.5 * H, 240); q.addColorStop(0, "#c9b8f2"); q.addColorStop(1, "#8a6fd0"); g.fillStyle = q; g.fillRect(2 * W, H, W, H); g.imageSmoothingQuality = "high";
  for (const [i, place] of Object.keys(BOARDS).entries()) { const c = document.createElement("canvas"), t = new Table(c, { place, seed: 5, state: place === "bath" ? 1 : 0 }); t.resize(W * 2, H * 2, 1); for (let k = 0; k < 30; k++) t.tick(1 / 30); t.camera.position.multiplyScalar(0.94); t.draw(); g.drawImage(c, (i % 3) * W, Math.floor(i / 3) * H, W, H); t.picture.dispose(); }
  return sheet.toDataURL("image/webp", 0.8);
}
const b = Buffer.from((await p.run(`(${maps})()`)).split(",")[1], "base64"); writeFileSync(join(import.meta.dirname, "../site/party/boards.webp"), b); console.log(`site/party/boards.webp: ${Math.round(b.length / 1024)} KB`);
await browser.close(); process.exit(0);
