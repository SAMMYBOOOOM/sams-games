import assert from "node:assert/strict";
import { test } from "node:test";
import { beliefs, choose, LEVELS } from "../cardbot.mjs";
import * as classic from "../game.mjs";
import * as deep from "../deep.mjs";
import { Rooms } from "../rooms.mjs";

for (const [name, rules] of Object.entries({ classic, deep })) test(`${name}: computers of every level finish matches with allowed moves, and what they are sure of is true`, () => {
  for (let n = 0; n < 150; n++) {
    const count = 2 + (n % 5), g = rules.newMatch(count);
    for (let move = 0; g.phase !== "matchEnd"; move++) {
      assert.ok(move < 3000, "the match goes on forever");
      if (g.phase === "roundEnd") { rules.startRound(g); continue; }
      const p = g.turn, view = rules.viewFor(g, p), { hands } = beliefs(view, p, "hard");
      for (const [i, list] of hands) {
        const real = g.players[i].hand[0];
        if (list.length === 1 && list[0][1] === 1) assert.equal(real, list[0][0], `sure of the wrong card, after ${JSON.stringify(view.log.slice(-6))}`);
        assert.ok(list.some(([c]) => c === real), `thinks the real card ${real} is impossible, after ${JSON.stringify(view.log.slice(-6))}`);
      }
      const m = choose(view, p, LEVELS[(n + p) % 3]);
      rules[m.t](g, p, m);
    }
  }
});

test("computers in a room: added by the host, play by themselves, make room for people, and don't keep a room alive", async () => {
  const rooms = new Rooms({ botTimes: { first: 0, event: 0 } }), person = () => { const c = { got: null, send(m) { if (m.t === "room") c.got = m; }, replaced() {} }; return c; };
  const host = person(), guest = person(), say = (c, m) => rooms.handle(c, m);
  say(host, { t: "create", name: "Ann" });
  for (let i = 0; i < 5; i++) say(host, { t: "bot", lang: ["en", "zh", "ja", "xx", "constructor"][i] });
  assert.throws(() => say(host, { t: "bot" }), /room_full/);
  assert.equal(host.got.seats.filter((s) => s.bot && s.online).length, 5);
  say(host, { t: "open", open: true });
  assert.deepEqual(rooms.list().map((r) => r.players), [1]);
  say(guest, { t: "join", code: host.got.code, name: "Bo" });
  assert.equal(host.got.seats.length, 6);
  assert.throws(() => say(guest, { t: "bot" }), /host_only/);
  assert.throws(() => say(host, { t: "level", level: "god" }), /bad_message/);
  say(host, { t: "level", level: "hard" });
  say(host, { t: "start" });
  assert.ok(!JSON.stringify(host.got).includes(rooms.find(host.got.code).seats.find((s) => s.bot).token));
  for (let i = 0; host.got.game.phase !== "matchEnd"; i++) {
    assert.ok(i < 20000, "stuck");
    const { game, you } = host.got;
    if (game.phase === "roundEnd") say(host, { t: "next" });
    else { const c = [host, guest].find((x) => x.got.you === game.turn); if (c) say(c, choose(c.got.game, c.got.you)); else await new Promise((r) => setTimeout(r, 1)); }
    void you;
  }
  say(guest, { t: "leave" }); say(host, { t: "leave" });
  assert.equal(rooms.rooms.size, 0);
});
