// Which tests a change needs, and whether everything the live server needs is sent to it.
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join, posix, relative, resolve } from "node:path";
import { test } from "node:test";
import { ONLINE, suites } from "../../tests/affected.mjs";

const root = join(import.meta.dirname, "../.."), of = (...files) => suites(files).list.sort();
test("a change in one game asks for that game's tests, and a shared file for everyone's", () => {
  assert.deepEqual(of("site/party/rules.js", "docs/party.md"), ["languages-site", "open", "party", "sounds"]); assert.deepEqual(of("site/party/rent/rules.js"), ["languages-site", "open", "rent", "sounds"]);
  assert.deepEqual(of("card-server/ghost.mjs"), ["ghost", "open"]); assert.deepEqual(of("docs/look.md", "README.md", "scripts/balance-dawn.mjs", "card-server/test/game.test.mjs"), ["open"]);
  assert.deepEqual(of("site/arcade/dawn/rules.js"), ["dawn", "languages-dawn", "open", "sounds"]); assert.deepEqual(of("site/assets/words.js", "site/index.html"), ["languages", "open"]);
  for (const f of ["site/assets/client.js", "site/assets/rooms.css", "tests/browser.mjs", "scripts/serve.mjs", "site/something/new.js", "unknown"]) assert.deepEqual(of("docs/look.md", f), ["all"], f);
  for (const f of ["card-server/rooms.mjs", "card-server/server.mjs", "card-server/game.mjs", "deploy/Caddyfile", "deploy/cards.service", "scripts/deploy.sh"]) for (const s of ONLINE) assert.ok(of(f).some((x) => s === x || s.startsWith(x + "-")), `${f}: ${s}`);
});
test("every suite that can be asked for is in tests/all.sh", () => {
  const sh = readFileSync(join(root, "tests/all.sh"), "utf8"), there = [...sh.matchAll(/^.*for p in ([^;]+); do (?:part (\w+) \$p|run (\w+)-\$p)/gm)].flatMap(([, parts, a, b]) => parts.trim().split(/\s+/).map((p) => `${a ?? b}-${p}`)).concat([...sh.matchAll(/(?:run|live) ([a-z-]+) (?:node|env)/g)].map((m) => m[1]));
  const ask = readdirSync(join(root, "site"), { recursive: true }).map((f) => "site/" + f.replaceAll("\\", "/")).concat(readdirSync(join(root, "card-server")).map((f) => "card-server/" + f), readdirSync(join(root, "tests")).map((f) => "tests/" + f)); for (const f of ask) for (const s of suites([f]).list) if (s !== "all") assert.ok(there.some((t) => t === s || t.startsWith(s)), `${f} asks for ${s}`);
});
test("every shared file the room server needs is sent to it", () => { // a missing one would stop every online game, and only live
  const sent = readFileSync(join(root, "scripts/deploy.sh"), "utf8").match(/tar -c --mode=\S+ ([^)]+)\)/)[1].trim().split(/\s+/).map((g) => new RegExp("^" + g.replaceAll(".", "\\.").replaceAll("*", "[^/]+") + "$")), seen = new Set(), need = [];
  const walk = (file) => { if (seen.has(file)) return; seen.add(file); const text = readFileSync(file, "utf8"); for (const [, to] of text.matchAll(/(?:from|import|new URL\()\s*\(?["'](\.[^"']+)["']/g)) { const next = resolve(dirname(file), to); if (!existsSync(next)) continue; const at = relative(join(root, "site"), next).replaceAll("\\", posix.sep); if (!at.startsWith("..")) need.push(at); if (/\.m?js$/.test(next)) walk(next); } };
  for (const f of readdirSync(join(root, "card-server")).filter((f) => f.endsWith(".mjs"))) walk(join(root, "card-server", f)); assert.ok(need.length > 50, String(need.length)); assert.deepEqual([...new Set(need)].filter((f) => !sent.some((g) => g.test(f))), []);
});
