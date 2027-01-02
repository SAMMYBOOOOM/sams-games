// Draws what is in Sit. Stay. Hide. to one image, to look at new drawings before building on them. Nothing is changed.
//   node scripts/look-schnauzer.mjs OUT.png pictures bedroom:5:normal laundry:7:hard:book    whole pictures: place, number, level, style
//   node scripts/look-schnauzer.mjs OUT.png behind study:5:hard camp:9:hard                  only those half behind something, close up
//   node scripts/look-schnauzer.mjs OUT.png things bed wardrobe tent                         things on their own. None named: all of them
//   node scripts/look-schnauzer.mjs OUT.png dogs howl chef sailor                            poses and clothes by their album names. None named: all
// It needs Edge or Chrome, like the tests.
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { launch } from "../tests/browser.mjs";
import { serve } from "./serve.mjs";

const [out, mode, ...list] = process.argv.slice(2);
if (!out || !["pictures", "behind", "things", "dogs"].includes(mode)) { console.log("node scripts/look-schnauzer.mjs OUT.png pictures|behind|things|dogs [what] ..."); process.exit(1); }
setTimeout(() => { console.log("gave up after 100 seconds"); process.exit(1); }, 100000).unref();
const local = await serve(join(import.meta.dirname, "../site"), 0), browser = await launch(), p = await browser.open();
await p.s("Page.enable");
await p.s("Page.navigate", { url: local.base + "/schnauzer/" });
await p.waitFor(`document.readyState === "complete" && location.pathname === "/schnauzer/"`);

// This runs in the page, with the game's own code.
async function draw(mode, list) {
  const { ALBUM, KINDS, VARIETY, build } = await import("/schnauzer/dogs.js"), { picture } = await import("/schnauzer/hide.js"), { Pen } = await import("/schnauzer/pen.js"), { paint } = await import("/schnauzer/scenes.js"), { drawBehind, drawDog, drawScene } = await import("/schnauzer/stage.js"), { THINGS } = await import("/schnauzer/things.js");
  const sheet = document.createElement("canvas"), say = [], cells = (n, cols, w, h) => { sheet.width = cols * w; sheet.height = Math.ceil(n / cols) * h; const g = sheet.getContext("2d"); g.fillStyle = "#dfe8d6"; g.fillRect(0, 0, sheet.width, sheet.height); return (i, f, label = "") => { const c = document.createElement("canvas"); c.width = w - 4; c.height = h - 4; f(c.getContext("2d")); g.drawImage(c, (i % cols) * w, Math.floor(i / cols) * h); g.fillStyle = "#222"; g.font = "13px sans-serif"; g.fillText(label, (i % cols) * w + 6, Math.floor(i / cols) * h + h - 9); }; };
  const open = (l) => { const [place, seed = 1, level = "normal", style = "colour"] = l.split(":"); return picture(place, +seed, level, { style }); }, one = (g, scene, d, v) => (d.u === undefined ? drawDog(g, d, v) : drawBehind(g, scene, d, v, {}, 0));
  if (mode === "pictures") {
    const k = 0.37, put = cells(list.length, Math.min(2, list.length), 2600 * k, 1600 * k);
    for (const [i, l] of list.entries()) { const { scene, pic } = open(l); put(i, (g) => { drawScene(g, scene, [k, 0, 0]); for (const d of pic.dogs) one(g, scene, d, [k, 0, 0]); }); say.push(`${l}: ${pic.dogs.length} hidden, ${pic.dogs.filter((d) => d.u !== undefined).length} half behind something`); }
  } else if (mode === "behind") {
    const all = list.flatMap((l) => { const { scene, pic } = open(l); return pic.dogs.filter((d) => d.u !== undefined).map((d) => [scene, d]); }), w = 240, put = cells(all.length, 8, w, w);
    all.forEach(([scene, d], i) => put(i, (g) => { const q = w / (d.z * 2.3), v = [q, -(d.x - d.z * 1.15) * q, -(d.y - d.z * 1.15) * q]; drawScene(g, scene, v, [d.x - 200, d.y - 200, d.x + 200, d.y + 200]); one(g, scene, d, v); }));
    say.push(`${all.length} half behind something`);
  } else if (mode === "things") {
    let colours; const old = THINGS.lamp.draw; THINGS.lamp.draw = (q) => { colours ??= q.colours; old(q); }; for (let n = 1; !colours && n < 60; n++) paint({ place: "study", seed: n }); THINGS.lamp.draw = old; // the colours of a real picture
    const names = list.length ? list : Object.keys(THINGS), w = 210, put = cells(names.length, 9, w, w);
    names.forEach((name, i) => { if (!THINGS[name]) return say.push(`there is no ${name}`); const q = new Pen(i * 77 + 3, { colours: { ...colours, drape: "#b8413c", seat: "#a8434b" }, things: THINGS }); THINGS[name].draw(q); const b = [0, 1, 2, 3].map((n) => (n < 2 ? Math.min : Math.max)(...q.shapes.map((s) => s.box[n]))), k = Math.min((w - 24) / (b[2] - b[0]), (w - 44) / (b[3] - b[1]), 1); put(i, (g) => drawScene(g, q, [k, (w - 4) / 2 - ((b[0] + b[2]) / 2) * k, w - 32 - b[3] * k]), name); });
  } else {
    const names = list.length ? list : ALBUM, w = 190, h = 130, found = names.flatMap((t) => (KINDS.includes(t) ? [[t, 1], [t, 24]] : [["stand", "sit", "sleep"], ["face", "front"]].flatMap((l) => { for (const k of l) for (let v = 1; v < VARIETY; v++) { const has = build(k, v).traits; if (has.includes(t) && has.length < 3) return [[k, v]]; } return []; }))), put = cells(found.length, 9, w, h);
    found.forEach(([k, v], i) => put(i, (g) => { const d = { k, v, x: 48, y: 60, z: 80, i: "#8a7a55", b: "#eef2e4" }; drawDog(g, d, [1, 0, 0], { colour: true }); drawDog(g, { ...d, x: 138 }, [1, 0, 0]); }, build(k, v).traits.join(" ")));
  }
  document.head.replaceChildren(); document.body.replaceChildren(sheet); document.body.style.margin = 0; sheet.style.display = "block";
  return { w: sheet.width, h: sheet.height, say };
}
const r = await p.run(`(${draw})(${JSON.stringify(mode)}, ${JSON.stringify(list)})`);
await p.s("Emulation.setDeviceMetricsOverride", { width: Math.ceil(r.w), height: Math.ceil(r.h), deviceScaleFactor: 1, mobile: false });
writeFileSync(out, Buffer.from((await p.s("Page.captureScreenshot", { format: "png" })).data, "base64"));
console.log([...r.say, `${out}: ${Math.ceil(r.w)} x ${Math.ceil(r.h)}`].join("\n"));
await browser.close();
process.exit(0);
