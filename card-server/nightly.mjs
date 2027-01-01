// The night's work, started at 2 am by nightly.timer: first tomorrow's puzzles, then reviews of the
// games played online, oldest first. It stops when its time is up, and goes on the next night.
//   DATA_DIR   the folder archive.mjs uses
//   ZONE       whose 2 am it is, which also decides the date of the puzzles
//   HOURS      how long it may take in all
//   PUZZLE_HOURS  how much of that goes on finding puzzles. It uses all of it, since the longer it
//              looks the better they are. It also keeps the server busy enough that Oracle doesn't
//              count it as idle (docs/server.md)
import { pathToFileURL } from "node:url";
import { Archive, KEEP_GAMES, KEEP_PUZZLES } from "./archive.mjs";
import { GAMES, fingerprintOf, makePuzzles } from "./puzzles.mjs";
import { review } from "./review.mjs";

const DAY = 24 * 60 * 60 * 1000;
export const dayIn = (zone, when = Date.now()) => new Intl.DateTimeFormat("en-CA", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit" }).format(when);

export function nightly({ folder, zone = "America/Chicago", hours = 3.5, puzzleHours = 2, log = console.log, wanted, enough, effort }) {
  const archive = new Archive(folder), started = Date.now(), ends = started + hours * 60 * 60 * 1000, today = dayIn(zone);
  const old = (days) => started - days * DAY;
  for (const id of archive.ids("games")) if ((archive.read("games", id)?.when ?? 0) < old(KEEP_GAMES)) archive.remove("games", id);
  for (const id of archive.ids("puzzles")) if (id < dayIn(zone, old(KEEP_PUZZLES))) archive.remove("puzzles", id);

  if (!archive.read("puzzles", today)) {
    const known = new Set(archive.ids("puzzles").flatMap((id) => archive.read("puzzles", id)?.puzzles.map(fingerprintOf) ?? [])), puzzles = [], names = Object.keys(GAMES);
    names.forEach((game, i) => {
      const now = Date.now(), until = now + (started + puzzleHours * 60 * 60 * 1000 - now) / (names.length - i);
      const made = makePuzzles(game, { until, known, wanted, enough });
      puzzles.push(...made.map((p, n) => ({ id: `${game}-${n + 1}`, ...p })));
      log(`${game}: ${made.length} puzzles from ${made.looked} positions in ${Math.round((Date.now() - now) / 1000)}s`);
    });
    if (puzzles.length) archive.write("puzzles", today, { day: today, puzzles }); // all at once, so nobody sees half a day
  }
  const waiting = archive.ids("games").map((id) => archive.read("games", id)).filter((g) => g && !g.review && !g.failed).sort((a, b) => a.when - b.when);
  let done = 0;
  for (const game of waiting) {
    if (Date.now() > ends) break;
    try { game.review = review(game, effort); } catch (e) { game.failed = true; console.error(`Could not review ${game.id}:`, e.message); }
    archive.write("games", game.id, game);
    done++;
  }
  log(`${done} of ${waiting.length} games reviewed`);
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  nightly({ folder: process.env.DATA_DIR, zone: process.env.ZONE, hours: Number(process.env.HOURS ?? 3.5), puzzleHours: Number(process.env.PUZZLE_HOURS ?? 2) });
}
