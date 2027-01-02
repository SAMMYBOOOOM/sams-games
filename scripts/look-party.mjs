// Draws what is in The House Always Moves to one picture, to look at new models before building on them. Nothing is changed.
//   node scripts/look-party.mjs OUT.png guests [banana ice ...]      the guests. None named: all. act:cheer, turn:40, step:air and u:0.5 change how they stand
//   node scripts/look-party.mjs OUT.png allies [happy ...]           the allies
//   node scripts/look-party.mjs OUT.png film [banana ice ...]        each of them over two tiles, moment by moment
//   node scripts/look-party.mjs OUT.png board table 1280x720 [zoom]   a board, at a screen size
//   node scripts/look-party.mjs OUT.png arena [sumo ...] size:560x350 n:4 at:12   minigames, played by computers up to that second
// It needs Edge or Chrome, like the tests.
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { launch } from "../tests/browser.mjs";
import { serve } from "./serve.mjs";

const [out, mode, ...list] = process.argv.slice(2);
if (!out || !["guests", "allies", "board", "film", "arena"].includes(mode)) { console.log("node scripts/look-party.mjs OUT.png guests|allies|film|board|arena [what] ..."); process.exit(1); }
setTimeout(() => { console.log("gave up after 60 seconds"); process.exit(1); }, 60000).unref();
const local = await serve(join(import.meta.dirname, "../site"), 0), browser = await launch(), said = [];
const p = await browser.open((m) => { if (m.method === "Runtime.exceptionThrown") said.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text); if (m.method === "Runtime.consoleAPICalled" && m.params.type !== "log") said.push(m.params.args.map((a) => a.value ?? a.description).join(" ").slice(0, 900)); });
await p.s("Page.enable"); await p.s("Runtime.enable");
await p.s("Page.navigate", { url: local.base + "/party/nothing" });
await p.waitFor(`document.readyState === "complete" && location.pathname === "/party/nothing"`);

async function draw(mode, list) {
  const T = await import("/party/three.js"), { Picture, lights } = await import("/party/light.js"), canvas = document.createElement("canvas"), opt = Object.fromEntries(list.filter((l) => /^\w+:/.test(l)).map((l) => l.split(":"))), names = list.filter((l) => !/^\w+:/.test(l));
  document.body.replaceChildren(canvas); document.body.style.cssText = "margin:0;background:#0b0910;overflow:hidden"; canvas.style.display = "block";
  const t0 = performance.now(), pic = new Picture(canvas), say = [];
  if (mode === "board") {
    const [place = "table", size = "1280x720", zoom] = names, [w, h] = size.split("x").map(Number), { Table } = await import("/party/stage.js");
    canvas.style.width = w + "px"; canvas.style.height = h + "px"; pic.dispose(); const c2 = document.createElement("canvas"); canvas.replaceWith(c2); c2.style.cssText = `display:block;width:${w}px;height:${h}px`;
    const table = new Table(c2, { place, state: +(opt.state ?? 0) }); table.resize(w, h, +(opt.ratio ?? 1)); table.demo?.(opt); const acts = { turn: () => table.turn(+(opt.to ?? 1)), swap: () => table.swap(Object.fromEntries(table.warned.map((id, i) => [id, ["gift", "moon", "duel", "gold"][i % 4]]))), roll: () => table.roll(table.guests[0], 7), walk: () => table.guests.forEach((g) => { let id = g.at; const way = []; for (let i = 0; i < 7; i++) way.push((id = table.board.ways(table.v)[id][0])); table.walk(g, way); }) }; if (opt.do) acts[opt.do](); if (zoom) table.look(zoom, true);
    for (let i = 0; i < (+opt.after || 40); i++) table.tick(1 / 30);
    table.draw(); say.push(`${Math.round(performance.now() - t0)} ms, ${JSON.stringify(table.picture.renderer.info.render)}`);
    return { w, h, say };
  }
  if (mode === "arena") {
    const { Arena, SETS } = await import("/party/arena.js"), { COLOURS } = await import("/party/stage.js"), { MINIS, begin, step, think } = await import("/party/minis.js"), { GUESTS } = await import("/party/guests.js"), ids = names.length ? names : Object.keys(MINIS), [cw, ch] = (opt.size ?? "560x350").split("x").map(Number), cols = Math.max(1, Math.floor(1690 / cw)), big = document.createElement("canvas"), g = big.getContext("2d"), edges = opt.edges ? opt.edges.split(",").map(Number) : undefined; big.width = cols * cw; big.height = ch * Math.ceil(ids.length / cols); pic.resize(cw, ch, 1);
    for (const [i, id] of ids.entries()) { const t1 = performance.now(), G = MINIS[id], n = +(opt.n ?? 4), sides = G?.kind === "teams" ? [[...Array(n).keys()].filter((q) => q % 2 === 0), [...Array(n).keys()].filter((q) => q % 2)] : G?.kind === "one" ? [[0], [...Array(n).keys()].slice(1)] : null, M = begin(id, n, +(opt.seed ?? 5), sides), A = new Arena(id, M.P.map((p, q) => ({ kind: Object.keys(GUESTS)[(q + i) % 12], colour: COLOURS[q], mine: q === 1 })), { w: cw, h: ch }), mem = M.P.map(() => ({})); if (edges) A.resize(cw, ch, edges); let was = null; const steps = Math.round(+(opt.at ?? 9) * 30), cost = [];
      for (let s = 0; s < steps && !M.over; s++) { was = M.P.map((p) => [p.x, p.y, p.z, p.f]); step(M, M.P.map((_, q) => think(M, q, 0.8, mem[q]))); if (s > steps - 60) { A.see(M, was, 1); A.tick(1 / 30); } } pic.render(A.scene, A.camera); g.drawImage(canvas, (i % cols) * cw, Math.floor(i / cols) * ch); g.fillStyle = "#000a"; g.fillRect((i % cols) * cw, Math.floor(i / cols) * ch, 90, 20); g.fillStyle = "#fff"; g.font = "13px sans-serif"; g.fillText(`${id} ${(M.t / 30).toFixed(0)} s`, (i % cols) * cw + 5, Math.floor(i / cols) * ch + 14); const r = pic.renderer.info.render; say.push(`${id}: ${r.calls} drawings, ${Math.round(r.triangles / 1000)}k triangles, ${Math.round(performance.now() - t1)} ms in all${A.cast.some((c) => !Number.isFinite(c.pos.x + c.pos.y + c.pos.z)) ? " BROKEN" : ""}`); A.dispose(); void cost; await 0; }
    void SETS; document.body.replaceChildren(big); big.style.display = "block"; return { w: big.width, h: big.height, say };
  }
  if (mode === "film") {
    const { Table } = await import("/party/stage.js"), { GUESTS } = await import("/party/guests.js"), all = names.length ? names : Object.keys(GUESTS), shots = 12, H = 190, big = document.createElement("canvas"), g = big.getContext("2d"); pic.dispose(); const wide = 1680 / shots; big.width = 1680; big.height = H * all.length;
    const c2 = document.createElement("canvas"); document.body.replaceChildren(c2); const table = new Table(c2); table.resize(wide * 3, H, 1);
    for (const [row, kind] of all.entries()) { table.guests.forEach((q) => table.scene.remove(q.fig.group)); table.guests = []; const q = table.seat(kind, row % 8, "g2"); table.warn(null); for (let i = 0; i < 20; i++) table.tick(1 / 40); let over = false; table.walk(q, ["g3", "g4"]).then(() => { over = true; }); let n = 0, high = 0, lost = 0, long = 0; const every = opt.every ? +opt.every : 4;
      for (let i = 0; i < shots; i++) { for (let k = 0; k < every; k++) { table.tick(1 / 40); n++; if (!over) long = n / 40; high = Math.max(high, q.up); if (q.fig.bones.some((b) => [...b.position, ...b.scale, b.rotation.x, b.rotation.y, b.rotation.z].some((v) => !Number.isFinite(v)))) lost++; } const cam = table.camera, p = table.spotOf("g3"); cam.position.set(p.x - 1.5, 2.6, p.z + 9.5); cam.lookAt(p.x, 1.1, p.z); cam.fov = 21; cam.updateProjectionMatrix(); table.draw(); const at = q.fig.group.position.clone().project(cam), px = (at.x * 0.5 + 0.5) * wide * 3; g.drawImage(c2, Math.max(0, Math.min(wide * 2, px - wide / 2)), 0, wide, H, i * wide, row * H, wide, H); await 0; } for (let i = 0; i < 200 && !over; i++) { table.tick(1 / 40); await 0; long += 1 / 40; } say.push(`${kind}: two tiles in ${long.toFixed(2)} s, ${high.toFixed(2)} m high, ${lost ? `BROKEN in ${lost} moments` : "sound"}`); }
    document.body.replaceChildren(big); big.style.display = "block"; return { w: big.width, h: big.height, say };
  }
  const { ALLIES, GUESTS, Guest } = await import("/party/guests.js"), all = names.length ? names : Object.keys(mode === "allies" ? ALLIES : GUESTS), cols = Math.min(all.length, 6), rows = Math.ceil(all.length / cols), cw = Math.min(460, Math.floor(1680 / cols)), ch = mode === "allies" ? 300 : 360, w = cols * cw, h = rows * ch;
  const scene = new T.Scene(), L = lights({ reach: 4 }), cam = new T.PerspectiveCamera(24, cw / ch, 0.1, 60); scene.background = new T.Color("#bfe3ea"); scene.add(L);
  all.forEach((n, i) => { const s = performance.now(), f = new Guest(n); say.push(`${n}: ${f.mesh.geometry.attributes.position.count} points, ${Math.round(performance.now() - s)} ms`); f.mesh.castShadow = f.mesh.receiveShadow = true; f.play(opt.act ?? "idle"); for (let q = 0; q < (+opt.after || 24); q++) f.tick(1 / 40, opt.step ? { kind: opt.step, u: +(opt.u ?? 0.5), n: 1, speed: 5 } : {}); f.group.rotation.y = (+(opt.turn ?? 0) * Math.PI) / 180; scene.add(f.group); f.group.visible = false; all[i] = f; });
  const floor = new T.Mesh(new T.CylinderGeometry(0.95, 1, 0.08, 48), new T.MeshLambertMaterial({ color: "#fff3dc" })); floor.position.y = -0.04; floor.receiveShadow = true; scene.add(floor);
  // One cell at a time, put together on a flat canvas
  const sheet = document.createElement("canvas"), g = sheet.getContext("2d"); sheet.width = w; sheet.height = h; pic.resize(cw, ch, 1); cam.aspect = cw / ch; cam.updateProjectionMatrix();
  all.forEach((f, i) => { f.group.visible = true; const y = mode === "allies" ? 0.5 : 0.85; cam.position.set(0, y + 0.6, mode === "allies" ? 3.6 : 5.8); cam.lookAt(0, y, 0); pic.render(scene, cam); g.drawImage(canvas, (i % cols) * cw, Math.floor(i / cols) * ch); f.group.visible = false; });
  document.body.replaceChildren(sheet); sheet.style.display = "block";
  return { w, h, say };
}
let r;
try { r = await p.run(`(${draw})(${JSON.stringify(mode)}, ${JSON.stringify(list)})`); } catch (e) { console.log([...said, e.message].join("\n").slice(0, 3000)); process.exit(1); }
await p.s("Emulation.setDeviceMetricsOverride", { width: r.w, height: r.h, deviceScaleFactor: 1, mobile: false });
writeFileSync(out, Buffer.from((await p.s("Page.captureScreenshot", { format: "png" })).data, "base64"));
console.log([...r.say, ...said.slice(0, 6), `${out}: ${r.w} x ${r.h}`].join("\n"));
await browser.close();
process.exit(0);
