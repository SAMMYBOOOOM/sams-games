// Finished online games, kept so that players can look at a review later, and the daily puzzles.
// Everything is a small JSON file in one folder:
//   games/ABCDE-1.json         a game. nightly.mjs adds "review" to it
//   puzzles/2027-01-01.json    one day's puzzles, made by nightly.mjs
// Anyone with a game's code can read it, so a file holds only what the players saw: names and moves.
import { mkdirSync, readFileSync, readdirSync, renameSync, unlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const MOST_GAMES = 2000;       // stops anyone filling the disk
export const KEEP_GAMES = 30;  // days
export const KEEP_PUZZLES = 60;
const GAME = /^[A-Z]{5}-\d{1,4}$/, DAY = /^\d{4}-\d{2}-\d{2}$/;

export class Archive {
  constructor(folder, { most = MOST_GAMES } = {}) {
    Object.assign(this, { folder, most });
    for (const f of ["games", "puzzles"]) mkdirSync(join(folder, f), { recursive: true, mode: 0o700 });
  }
  ids(kind) { return readdirSync(join(this.folder, kind)).filter((f) => f.endsWith(".json")).map((f) => f.slice(0, -5)).sort(); }
  read(kind, id) {
    if (typeof id !== "string" || !(kind === "games" ? GAME : DAY).test(id)) return null;
    try { return JSON.parse(readFileSync(join(this.folder, kind, id + ".json"), "utf8")); } catch { return null; }
  }
  write(kind, id, value) {
    const file = join(this.folder, kind, id + ".json");
    writeFileSync(file + ".new", JSON.stringify(value), { mode: 0o600 });
    renameSync(file + ".new", file);
  }
  remove(kind, id) { unlinkSync(join(this.folder, kind, id + ".json")); }
  // A room can't have a code that saved games are using.
  has(code) { return this.ids("games").some((id) => id.startsWith(code + "-")); }
  add(game) {
    if (this.ids("games").length >= this.most) return console.error("Too many saved games. Not saving", game.id);
    this.write("games", game.id, game);
  }
}

// The web addresses the puzzle and review pages read:
//   /boards/api/puzzles, /boards/api/puzzles/2027-01-01 and /boards/api/games/ABCDE-1
// Returns a function that answers a request, or returns false if it is for something else.
export function api(archive, { perMinute = 60, now = Date.now } = {}) {
  let asked = new Map(), since = now();
  return (req, res) => {
    const path = new URL(req.url, "http://x").pathname;
    if (!path.startsWith("/boards/api/")) return false;
    const answer = (status, body) => { res.writeHead(status, { "content-type": "application/json", "cache-control": "no-store" }).end(JSON.stringify(body)); return true; };
    if (req.method !== "GET") return answer(405, { error: "method" });
    // Stops anyone trying one game code after another.
    if (now() - since > 60000) { asked = new Map(); since = now(); }
    const address = req.headers["x-forwarded-for"]?.split(",").pop().trim() ?? req.socket.remoteAddress, count = (asked.get(address) ?? 0) + 1;
    asked.set(address, count);
    if (count > perMinute) return answer(429, { error: "slow_down" });
    const [kind, id, ...more] = path.slice("/boards/api/".length).split("/");
    if (kind === "puzzles" && !more.length) {
      const days = archive.ids("puzzles").reverse(), found = archive.read("puzzles", id || days[0]);
      return found ? answer(200, { days, ...found }) : answer(404, { error: "none", days });
    }
    const game = kind === "games" && !more.length && archive.read("games", id);
    return game ? answer(200, game) : answer(404, { error: "none" });
  };
}
