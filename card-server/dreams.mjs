// The pictures for The 2 A.M. Ghost. painter/ makes a folder of them each night:
//   2027-01-02/night.json   what is in each picture (rules.js explains it)
//   2027-01-02/12.webp, s12.webp, c0-3.webp, sc0-3.webp   the pictures and cards, large and small
// Pages load the pictures straight from Caddy. This only reads night.json. If there is no night yet, such as
// on a new server or on a PC, the starter set in site/ghost/starter/ is used.
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { IDEAS } from "../site/ghost/names.js";

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const LOOK = 60000; // milliseconds between looks for a new night

export class Dreams {
  constructor({ folder = null, starter = join(import.meta.dirname, "../site/ghost/starter"), now = Date.now } = {}) {
    Object.assign(this, { folder, starter, now, packs: new Map(), looked: -Infinity, newest: null });
  }
  nights() { try { return readdirSync(this.folder).filter((d) => DAY.test(d)).sort().reverse(); } catch { return []; } }
  get(night) { // null if it is gone
    if (this.packs.has(night)) return this.packs.get(night);
    if (night !== "starter" && !DAY.test(night)) return null;
    let pack = null;
    try { pack = { ...JSON.parse(readFileSync(join(night === "starter" ? this.starter : join(this.folder, night), "night.json"), "utf8")), tags: Object.keys(IDEAS), night }; } catch (e) { if (night !== "starter" && e.code !== "ENOENT") console.error("Could not read the pictures of", night, e.message); return null; }
    this.packs.set(night, pack);
    if (this.packs.size > 4) this.packs.delete(this.packs.keys().next().value); // each is small, but there is a new one every night
    return pack;
  }
  latest() {
    if (this.now() - this.looked > LOOK || !this.newest) {
      this.looked = this.now();
      this.newest = null;
      if (this.folder) for (const night of this.nights()) if ((this.newest = this.get(night))) break; // night.json is written last, so a night that is still being painted is skipped
      this.newest ??= this.get("starter");
    }
    return this.newest;
  }
}
