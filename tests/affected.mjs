// Which browser suites does a change need? tests/all.sh changed uses this.
//   node tests/affected.mjs [since]     since: a commit, if not the last one on GitHub
// Each game keeps to its own folder, so a change in one can't touch another. What they share is site/assets/, the room
// server and the test tools. A file that isn't known here means everything, so forgetting one costs time and hides nothing.
import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const GAMES = "rent schnauzer dawn arcade ghost poker boards sea party cards".split(" "), ALL = "all", none = [];
// One part for each game with people online: what a change to the room server could break
export const ONLINE = ["rent-online", "schnauzer-online", "dawn-online", "arcade-online", "ghost-online", "poker-online", "boards-more", "sea", "party-online", "cards"];
const RULES = [ // the first that fits counts
  [/^(docs|patches|painter)\/|^[^/]+\.(md|txt)$|^\.git|^scripts\/(balance|tune|clash|places|look|stuck|faces|make|build|style|setup)|^card-server\/(test|mate|nightly|puzzles|review|forge|archive|dreams|pictures)|^card-server\/package|^deploy\/(nightly|forge|painter|pictures|setup)/, none],
  [/^tests\/check-languages/, ["languages"]], [/^tests\/check-(sounds|tabs|open|live)/, (f) => [f[1]]], [/^tests\/check-([a-z]+)\.mjs/, (f) => [f[1]]], [/^tests\/(all\.sh|affected\.mjs)/, none],
  [/^site\/assets\/words\.js/, ["languages"]], [/^site\/assets\/sound\.js/, ["sounds"]], [/^site\/assets\/rules\.js|^site\/puzzles\//, ["languages", "live"]], [/^site\/index\.html/, ["languages-site"]],
  [/^site\/arcade\/dawn\//, ["dawn", "languages-dawn", "sounds"]], [/^site\/arcade\//, ["arcade", "languages-arcade", "sounds"]], [/^site\/boards\//, ["boards", "sea", "languages-site", "sounds", "tabs"]], [/^site\/poker\//, ["poker", "languages-site", "sounds", "tabs"]], [/^site\/party\/(rent\/|index)/, ["rent", "languages-site", "sounds"]], [/^site\/party\/(stage|guests|kit|light|paper|places|three|qr|icons)|^site\/party\/party\.css/, ["party", "rent", "languages-site", "sounds"]], [/^site\/(schnauzer|ghost|cards|party)\//, (f) => [f[1], "languages-site", "sounds"]],
  [/^deploy\/Caddyfile/, [...ONLINE, "live"]],
  [/^card-server\/(arcade|boards|dawn|ghost|party|poker|rent|schnauzer)\.mjs/, (f) => [f[1], ...(f[1] === "boards" ? ["sea"] : f[1] === "party" ? ["rent-online"] : [])]], [/^card-server\/deep\.mjs/, ["cards"]], [/^card-server\/|^deploy\/cards|^scripts\/(deploy|config)/, ONLINE],
];
export function suites(files) { // what is needed, and which file asked for it
  const why = new Map(); for (const file of files) { const r = RULES.find(([x]) => x.test(file)), list = r ? (typeof r[1] === "function" ? r[1](file.match(r[0])) : r[1]) : [ALL]; for (const s of list) if (!why.has(s)) why.set(s, file); }
  if (why.has(ALL)) return { list: [ALL], why }; why.set("open", "always"); const list = [...why.keys()]; return { list: list.filter((s) => !list.some((t) => t !== s && s.startsWith(t + "-"))), why };
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const git = (...a) => execFileSync("git", a, { cwd: join(import.meta.dirname, ".."), encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).split("\n").filter(Boolean), since = process.argv[2] ?? "origin/main";
  const { list, why } = suites([...new Set([...git("diff", "--name-only", since), ...git("ls-files", "--others", "--exclude-standard")])]); for (const s of list) console.error(`  ${s}: ${why.get(s)}`); console.log(list.join(" "));
}
export { GAMES };
