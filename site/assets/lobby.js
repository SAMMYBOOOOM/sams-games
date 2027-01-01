// The open lobby: a list of public rooms that anyone can join without a code. Used by the card room
// and the board games. The server sends the list again whenever it changes.
import { connection, h } from "/assets/client.js";

const TEXT = {
  en: { title: "Open rooms", none: "No open rooms right now. Create a room and make it public, and it will show here.", join: "Join", room: "{0}'s room", count: "{0} of {1} players", lost: "Connecting…",
    make: "Show this room in the open lobby", about: "Anyone can see your name and join without a code.", open: "This room is public. Anyone can join." },
  zh: { title: "公開房間", none: "目前沒有公開的房間。建立房間並設為公開，就會顯示在這裡。", join: "加入", room: "{0} 的房間", count: "{0}／{1} 人", lost: "連線中…",
    make: "在公開大廳顯示這個房間", about: "任何人都能看到你的名字，不用代碼就能加入。", open: "這是公開房間，任何人都可以加入。" },
  ja: { title: "公開ルーム", none: "今は公開ルームがありません。ルームを作って公開すると、ここに表示されます。", join: "入る", room: "{0}さんのルーム", count: "{0}／{1} 人", lost: "接続しています…",
    make: "このルームを公開ロビーに表示する", about: "だれでもあなたの名前を見ることができ、コードなしで入れます。", open: "このルームは公開中です。だれでも入れます。" },
};
export { TEXT as LOBBY_TEXT };
const T = (key, ...args) => TEXT[I18N.lang][key].replace(/\{(\d)\}/g, (_, i) => args[i]);

// path: where to ask, or several, for a page with more than one game. show(room): whether to list it. describe(room): the game, in words. join(room): called by the button.
export function openLobby(path, { show = () => true, describe, join }) {
  const element = h("div", { class: "panel openrooms", translate: "no" });
  const got = new Map(); // the rooms of each path
  let running = false;
  const nets = [path].flat().map((p) => connection(p, {
    message(m) { if (m.t === "rooms") { got.set(p, m.rooms); draw(); } },
    lost() { got.delete(p); draw(); },
  }));
  function draw() {
    const listed = got.size ? [...got.values()].flat().filter(show) : null;
    element.replaceChildren(h("h2", {}, T("title")), !listed ? h("p", { class: "muted" }, T("lost")) : !listed.length ? h("p", { class: "muted" }, T("none"))
      : h("ul", {}, listed.map((r) => h("li", { class: "row spread", "data-code": r.code }, h("div", {}, h("strong", {}, T("room", r.host)), h("small", { class: "muted" }, `${describe(r)} · ${T("count", r.players, r.max)}`)),
        h("button", { class: "main", "aria-label": `${T("join")}: ${T("room", r.host)}`, onclick: () => join(r) }, T("join"))))));
  }
  window.addEventListener("langchange", draw);
  draw();
  return {
    element,
    start() {
      if (running) return;
      running = true;
      const go = () => running && nets.forEach((net) => net.connect({ t: "browse" }));
      document.prerendering ? document.addEventListener("prerenderingchange", go, { once: true }) : go(); // not for a page nobody may open
    },
    stop() { if (running) { running = false; got.clear(); nets.forEach((net) => net.close()); draw(); } },
  };
}

// For inside a room: the host's switch, or a note for everyone else.
export function openSwitch(room, send) {
  if (room.host !== room.you) return room.open && h("p", { class: "muted", id: "isopen" }, T("open"));
  return h("div", {}, h("label", { class: "check" }, h("input", { type: "checkbox", id: "open", checked: room.open, onchange: (e) => send({ t: "open", open: e.target.checked }) }), h("span", {}, T("make"))),
    h("p", { class: "muted" }, T("about")));
}
