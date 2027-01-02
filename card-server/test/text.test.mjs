import assert from "node:assert/strict";
import { test } from "node:test";
import { BOSSES } from "../../site/arcade/rowdy/computer.js";
import { EVENTS, POWERS } from "../../site/arcade/rowdy/rules.js";
import * as rowdy from "../../site/arcade/rowdy/words.js";
import * as D from "../../site/arcade/dawn/data.js";
import { NAMES } from "../../site/arcade/dawn/maps.js";
import * as dawn from "../../site/arcade/dawn/words.js";
import { DEEP, TEXT, THEMES } from "../../site/cards/text.js";

const languages = Object.keys(TEXT);
const shape = (v) => (typeof v === "function" ? "function" : typeof v === "string" ? (v.match(/\{\d\}/g) ?? []).sort().join() : Array.isArray(v) ? v.map(shape) : Object.fromEntries(Object.keys(v).sort().map((k) => [k, shape(v[k])])));

test("every language has the same wording, with the same blanks to fill in", () => {
  assert.deepEqual(languages, ["en", "zh", "ja"]);
  for (const l of languages) assert.deepEqual(shape(TEXT[l]), shape(TEXT.en), l);
});
test("Rowdy Blocks: the same wording in every language, and every power, event and boss is named and explained", () => {
  for (const l of languages) {
    for (const part of ["TEXT", "POWER_WORDS", "EVENT_WORDS", "BOSS_WORDS"]) assert.deepEqual(shape(rowdy[part][l]), shape(rowdy[part].en), `${part} ${l}`);
    for (const [part, ids] of [["POWER_WORDS", Object.keys(POWERS)], ["EVENT_WORDS", EVENTS], ["BOSS_WORDS", BOSSES.map((b) => b.id)]]) {
      assert.deepEqual(Object.keys(rowdy[part][l]).sort(), [...ids].sort(), `${part} ${l}`);
      assert.equal(new Set(Object.values(rowdy[part][l]).map(([name]) => name)).size, ids.length, `${part} ${l}: names that are the same`);
      assert.ok(Object.values(rowdy[part][l]).every(([name, about]) => name && about));
    }
  }
});
test("Hold Till Dawn: the same wording in every language, and everything in it is named and explained", () => {
  const ids = { modes: D.MODES, levels: Object.keys(D.LEVELS), places: D.PLACES, goals: D.GOALS, jobs: [...D.JOBS, "rush"], stops: [...D.STOPS, "gift"], guns: D.GUNS, mods: Object.keys(D.MODS), builds: D.KINDS, foes: D.FOE_KINDS, traits: D.TRAIT_KINDS, roles: D.ROLE_KINDS, skills: D.ROLE_KINDS, perks: Object.keys(D.PERKS), relics: D.RELICS, twists: Object.keys(D.TWISTS), events: Object.keys(D.EVENTS), drops: [...D.DROP_KINDS, "ammo", "battery"], sayings: D.SAYINGS, plain: ["heal", "skip"] };
  for (const l of languages) {
    assert.deepEqual(shape(dawn.TEXT[l]), shape(dawn.TEXT.en), l);
    for (const [part, list] of Object.entries(ids)) {
      const words = dawn.WORDS[l][part], short = ["levels", "sayings"].includes(part);
      assert.deepEqual(Object.keys(words).sort(), [...list].sort(), `${part} ${l}`);
      assert.equal(new Set(Object.values(words).map(([name]) => name)).size, list.length, `${part} ${l}: names that are the same`);
      assert.ok(Object.values(words).every(([name, about]) => name && (short || about)), `${part} ${l}`);
    }
    const [first, last] = dawn.WORDS[l].streets;
    assert.equal(new Set(first).size, NAMES[0]);
    for (const place of D.PLACES) assert.equal(new Set(last[place]).size, NAMES[1], `${place} ${l}`);
    for (const theme of Object.keys(D.THEMES)) assert.ok(dawn.TEXT[l]["theme_" + theme] && dawn.TEXT[l]["about_" + theme]);
  }
});
test("every theme is named in every language, with ten different cards", () => {
  for (const [id, t] of Object.entries(THEMES)) for (const l of languages) {
    assert.ok(t.title[l] && t.story[l], `${id} ${l}`);
    assert.equal(new Set(t.names[l]).size, 10, `${id} ${l}`);
  }
});
test("every card of Letters from the Deep is named and explained in every language", () => {
  const ids = Object.keys(DEEP.copies).sort();
  for (const l of languages) {
    assert.ok(DEEP.title[l] && DEEP.story[l]);
    assert.deepEqual(Object.keys(DEEP.names[l]).sort(), ids);
    assert.equal(new Set(Object.values(DEEP.names[l])).size, 17);
    for (const c of ids) assert.ok(TEXT[l].deepCards[+c === 10 ? 10 : c % 10] && (c < 10 || TEXT[l].madCards[c]), `${l} ${c}`);
  }
});
test("the dice only makes names that are allowed, and computers in one game don't share a word", async () => {
  const { NAMES: WORDS, robotName } = await import("../../site/assets/name-words.js");
  for (const l of languages) {
    const { first, second, join } = WORDS[l];
    assert.deepEqual([first.length, second.length, new Set(first).size, new Set(second).size], [40, 40, 40, 40], l);
    for (const a of first) for (const b of second) assert.ok([...(a + join + b)].length <= 16, `${a}${join}${b}`);
    for (const seed of ["ABCDE", "QRSTU", 0.123]) assert.equal(new Set([...Array(10).keys()].map((p) => robotName(seed, p, l, true))).size, 10);
  }
});
