import assert from "node:assert/strict";
import { test } from "node:test";
import { BOSSES } from "../../site/arcade/rowdy/computer.js";
import { EVENTS, POWERS } from "../../site/arcade/rowdy/rules.js";
import * as rowdy from "../../site/arcade/rowdy/words.js";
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
