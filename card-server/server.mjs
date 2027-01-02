// WebSocket front door for the card rooms and board games. Caddy passes /cards/ws, /boards/ws, /poker/ws, /arcade/ws, /dawn/ws, /ghost/ws, /schnauzer/ws, /party/ws and /rent/ws to this.
//   PORT           default 8090, on this machine only
//   STATE_FILE     where rooms are saved, so a restart does not end a game
//   BOARDS_FILE    the same for the board games, POKER_FILE for the poker games and ARCADE_FILE for the arcade
//   GHOST_FILE     the same for The 2 A.M. Ghost, and DREAMS_DIR for the folder its pictures are in (dreams.mjs)
//   DAWN_FILE      the same for Hold Till Dawn, and STREETS_DIR for the folder its nightly maps are in (forge.mjs)
//   SCHNAUZER_FILE  the same for Sit. Stay. Hide., and PICTURES_DIR for the folder its nightly pictures are in (pictures.mjs)
//   PARTY_FILE     the same for The House Always Moves, and RENT_FILE for Rent Is Due
//   DATA_DIR       where finished games and the daily puzzles are kept (archive.mjs)
//   ALLOW_ORIGIN   the sites allowed to connect, with commas between, for example https://sams-games.duckdns.org
import http from "node:http";
import { pathToFileURL } from "node:url";
import { WebSocketServer } from "ws";
import { ArcadeRooms } from "./arcade.mjs";
import { Archive, api } from "./archive.mjs";
import { BoardRooms } from "./boards.mjs";
import { DawnRooms, Streets } from "./dawn.mjs";
import { Dreams } from "./dreams.mjs";
import { RuleError } from "./game.mjs";
import { GhostRooms } from "./ghost.mjs";
import { PartyRooms } from "./party.mjs";
import { Pictures } from "./pictures.mjs";
import { PokerRooms } from "./poker.mjs";
import { RentRooms } from "./rent.mjs";
import { Rooms } from "./rooms.mjs";
import { SchnauzerRooms } from "./schnauzer.mjs";

const LIMITS = { connections: 500, perAddress: 20, burst: 30, perSecond: 5, joinsPerMinute: 30 };

// "places" is the rooms for each path. The limits are shared between them.
export function attach(server, places, { origin = null, limits = {} } = {}) {
  if (places instanceof Rooms) places = { "/cards/ws": places };
  const max = { ...LIMITS, ...limits };
  const wss = new WebSocketServer({ noServer: true, maxPayload: 2048 });
  const addresses = new Map(); // address -> { open, joins }
  const conns = new Set();

  server.on("upgrade", (req, socket, head) => {
    const refuse = (status) => socket.end(`HTTP/1.1 ${status}\r\nConnection: close\r\n\r\n`);
    const path = new URL(req.url, "http://x").pathname, rooms = Object.hasOwn(places, path) && places[path], pace = { ...max, ...(rooms && rooms.pace), ...limits }; // fast games allow more messages
    if (!rooms) return refuse("404 Not Found");
    if (origin && !origin.split(",").includes(req.headers.origin)) return refuse("403 Forbidden");
    // Caddy is the only thing that can reach this port, and it sets this header itself.
    const address = req.headers["x-forwarded-for"]?.split(",").pop().trim() ?? req.socket.remoteAddress;
    const usage = addresses.get(address) ?? { open: 0, joins: 0 };
    if (conns.size >= max.connections || usage.open >= max.perAddress) return refuse("503 Service Unavailable");
    addresses.set(address, usage);
    wss.handleUpgrade(req, socket, head, (ws) => {
      usage.open++;
      const conn = {
        ws, alive: true, room: null, seat: null, budget: pace.burst, at: Date.now(),
        send: (m) => { if (ws.readyState === 1) ws.send(JSON.stringify(m)); },
        raw: (data) => { if (ws.readyState === 1) ws.send(data); }, // the same message for several people is only put together once
        get behind() { return ws.bufferedAmount; },
        replaced: () => { conn.room = conn.seat = null; conn.send({ t: "bye", why: "elsewhere" }); ws.close(); },
      };
      conns.add(conn);
      ws.on("pong", () => { conn.alive = true; });
      ws.on("error", () => {});
      ws.on("close", () => { conns.delete(conn); usage.open--; rooms.disconnect(conn); });
      ws.on("message", (data) => {
        const now = Date.now();
        conn.budget = Math.min(pace.burst, conn.budget + ((now - conn.at) / 1000) * pace.perSecond) - 1;
        conn.at = now;
        if (conn.budget < 0) return ws.close(1008, "too many messages");
        try {
          let m;
          try { m = JSON.parse(data); } catch { throw new RuleError("bad_message"); }
          if (!m || typeof m !== "object" || Array.isArray(m)) throw new RuleError("bad_message");
          // Stops anyone guessing room codes or filling the server with rooms.
          if (["create", "join", "rejoin"].includes(m.t) && ++usage.joins > max.joinsPerMinute) throw new RuleError("slow_down");
          rooms.handle(conn, m);
        } catch (e) {
          if (!(e instanceof RuleError)) console.error(e);
          conn.send({ t: "error", code: e instanceof RuleError ? e.message : "server_error" });
        }
      });
    });
  });

  const beat = setInterval(() => {
    for (const conn of conns) {
      if (!conn.alive) { conn.ws.terminate(); continue; }
      conn.alive = false;
      conn.ws.ping();
    }
    for (const rooms of Object.values(places)) rooms.tidy();
  }, 20000);
  const minute = setInterval(() => {
    for (const [address, usage] of addresses) usage.open ? (usage.joins = 0) : addresses.delete(address);
  }, 60000);
  return { close() { clearInterval(beat); clearInterval(minute); for (const c of conns) c.ws.terminate(); wss.close(); } };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const cards = new Rooms({ file: process.env.STATE_FILE ?? null }), archive = process.env.DATA_DIR ? new Archive(process.env.DATA_DIR) : null, boards = new BoardRooms({ file: process.env.BOARDS_FILE ?? null, archive });
  const poker = new PokerRooms({ file: process.env.POKER_FILE ?? null }), arcade = new ArcadeRooms({ file: process.env.ARCADE_FILE ?? null });
  const ghost = new GhostRooms({ file: process.env.GHOST_FILE ?? null, dreams: new Dreams({ folder: process.env.DREAMS_DIR ?? null }) });
  const dawn = new DawnRooms({ file: process.env.DAWN_FILE ?? null, streets: new Streets(process.env.STREETS_DIR ?? null) });
  const schnauzer = new SchnauzerRooms({ file: process.env.SCHNAUZER_FILE ?? null, pictures: new Pictures({ folder: process.env.PICTURES_DIR ?? null }) });
  const party = new PartyRooms({ file: process.env.PARTY_FILE ?? null }), rent = new RentRooms({ file: process.env.RENT_FILE ?? null });
  const answer = archive ? api(archive) : () => false;
  const said = { "/cards/health": () => "ok", "/dawn/busy": () => String(dawn.running.size) }; // the second is for forge.mjs, which waits while anyone plays
  const server = http.createServer((req, res) => answer(req, res) || res.writeHead(Object.hasOwn(said, req.url) ? 200 : 404).end(Object.hasOwn(said, req.url) ? said[req.url]() : ""));
  const front = attach(server, { "/cards/ws": cards, "/boards/ws": boards, "/poker/ws": poker, "/arcade/ws": arcade, "/dawn/ws": dawn, "/ghost/ws": ghost, "/schnauzer/ws": schnauzer, "/party/ws": party, "/rent/ws": rent }, { origin: process.env.ALLOW_ORIGIN ?? null });
  server.listen(Number(process.env.PORT ?? 8090), "127.0.0.1", () => console.log("Card rooms ready"));
  for (const signal of ["SIGTERM", "SIGINT"]) process.on(signal, () => {
    cards.save();
    boards.save();
    poker.save();
    arcade.save();
    ghost.save();
    dawn.save();
    schnauzer.save();
    party.save();
    rent.save();
    front.close();
    server.close();
    process.exit(0);
  });
}
