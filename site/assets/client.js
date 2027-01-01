// Shared by the card room and the board games: building elements, remembering things, and staying
// connected to a room.

export function h(tag, props = {}, ...children) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else if (k === "svg") e.innerHTML = v; // only ever our own drawings
    else e.setAttribute(k, v === true ? "" : v);
  }
  e.append(...children.flat(Infinity).filter((c) => c !== null && c !== undefined && c !== false));
  return e;
}

export const storage = (prefix) => ({
  get: (k) => { try { return localStorage.getItem(prefix + k); } catch { return null; } },
  set: (k, v) => { try { v === null ? localStorage.removeItem(prefix + k) : localStorage.setItem(prefix + k, v); } catch {} },
});

export const codeFromLink = () => location.hash.slice(1).toUpperCase().replace(/[^A-Z]/g, "").slice(0, 5);

// state: idle, open, lost (and trying again), or elsewhere (the seat was opened in another tab)
export function connection(path, { message, lost }) {
  let ws = null, tries = 0, slow = 0, timer = null, first = null, checking = null;
  const drop = () => { if (ws) { ws.onclose = null; ws.close(); } };
  const net = {
    state: "idle",
    // "opening" is what to say on connecting, and again after any break in the connection.
    connect(opening) {
      first = opening ?? first;
      clearTimeout(timer);
      clearTimeout(checking);
      drop();
      const socket = (ws = new WebSocket(`${location.protocol === "https:" ? "wss" : "ws"}://${location.host}${path}`));
      socket.binaryType = "arraybuffer";
      // Now and then a connection is lost on the way and never opens. Nothing has been sent yet, so try again.
      timer = setTimeout(() => { slow++; net.connect(); }, Math.min(15000, 4000 * (slow + 1)));
      socket.onopen = () => { clearTimeout(timer); tries = slow = 0; net.state = "open"; socket.send(JSON.stringify(first)); };
      socket.onmessage = (e) => { clearTimeout(checking); message(typeof e.data === "string" ? JSON.parse(e.data) : e.data); }; // some games also send bytes
      socket.onclose = () => {
        if (net.state === "elsewhere" || !first) return;
        clearTimeout(timer);
        net.state = "lost";
        lost();
        timer = setTimeout(net.connect, Math.min(10000, 700 * 2 ** tries++));
      };
    },
    remember(opening) { first = opening; },
    send(m) { if (ws?.readyState === 1) ws.send(JSON.stringify(m)); },
    close() { first = null; clearTimeout(timer); clearTimeout(checking); net.state = "idle"; drop(); },
  };
  // On waking, a connection can look open but be dead. Ask for the latest, and reconnect if no answer comes.
  document.addEventListener("visibilitychange", () => {
    if (document.hidden || !first) return;
    if (net.state === "lost") return net.connect();
    if (net.state !== "open") return;
    net.send({ t: "sync" });
    clearTimeout(checking);
    checking = setTimeout(() => net.connect(), 2500);
  });
  return net;
}

// Games that share one place: a card for each, with its picture and what it is.
// Switching tabs opens another page. Browsers that can, load it in the background once its tab is pointed at
// or pressed. That copy starts over if a choice, such as the language, changed before it was shown.
if (HTMLScriptElement.supports?.("speculationrules")) document.head.append(h("script", { type: "speculationrules" }, JSON.stringify({ prerender: [{ where: { selector_matches: ".family a:not([aria-current])" }, eagerness: "moderate" }] })));
if (document.prerendering) { const kept = JSON.stringify(localStorage); document.addEventListener("prerenderingchange", () => { if (JSON.stringify(localStorage) !== kept) location.reload(); }, { once: true }); }
export const familyTabs = (games) => h("nav", { class: "family" }, games.map((g) => h("a", { href: g.href, "aria-current": g.here && "page" }, h("span", { class: "picture", svg: g.picture }), h("strong", {}, g.title), h("small", {}, g.about))));
