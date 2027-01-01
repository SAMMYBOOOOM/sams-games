// One person's hands: moving and turning the piece in play, letting it fall, and landing it. The rules only
// hear where it landed. Keys, the buttons on the screen and sliding on the board all end up in press().
import { cellsOf, fallen, fits, has, levelOf, pace, spawn, turned } from "./rules.js";

export const ACTIONS = ["left", "right", "down", "drop", "turn", "back", "pocket", "p1", "p2", "p3", "p4", "aim", "pause"];
// For one person, and for two on one keyboard. These are key codes, so they don't depend on the language of the keyboard.
export const KEYS = {
  one: { left: "ArrowLeft", right: "ArrowRight", down: "ArrowDown", drop: "Space", turn: "ArrowUp", back: "KeyZ", pocket: "KeyC", p1: "Digit1", p2: "Digit2", p3: "Digit3", p4: "Digit4", aim: "Tab", pause: "KeyP" },
  left: { left: "KeyA", right: "KeyD", down: "KeyS", drop: "Space", turn: "KeyW", back: "KeyQ", pocket: "KeyE", p1: "Digit1", p2: "Digit2", p3: "Digit3", p4: "Digit4", aim: "Tab", pause: "KeyP" },
  right: { left: "ArrowLeft", right: "ArrowRight", down: "ArrowDown", drop: "Enter", turn: "ArrowUp", back: "ShiftRight", pocket: "Slash", p1: "Digit7", p2: "Digit8", p3: "Digit9", p4: "Digit0", aim: "Backslash", pause: "KeyP" },
};
const NAMES = { ArrowLeft: "←", ArrowRight: "→", ArrowUp: "↑", ArrowDown: "↓", Space: "Space", Enter: "Enter", Slash: "/", Backslash: "\\", Semicolon: ";", Quote: "'", Comma: ",", Period: ".", Minus: "-", Equal: "=", BracketLeft: "[", BracketRight: "]", Backquote: "`", ShiftLeft: "Shift", ShiftRight: "Shift →", ControlLeft: "Ctrl", ControlRight: "Ctrl →", AltLeft: "Alt", AltRight: "Alt →", Escape: "Esc" };
export const keyName = (code) => NAMES[code] ?? code.replace(/^(Key|Digit)/, "").replace(/^Numpad/, "Num ");

const LOCK = 480, MOVES = 15, SOFT = 38; // milliseconds on the ground before it stays, and how often moving it starts that again

// send(m): makes a move and says what it did. feel(): the repeat settings. noise(name): a sound.
export function hand({ send, feel, noise }) {
  const S = { key: "", kind: null, x: 0, y: 0, r: 0, fall: 0, lock: 0, moves: 0, lowest: 0, side: 0, held: {}, wait: 0, since: 0, gust: 0 };
  let P = null, M = null, now = 0;
  const grounded = () => !fits(P.g, S.kind, S.x, S.y + 1, S.r);
  const live = () => P && M.phase === "play" && P.alive && S.kind;
  function touched() { if (S.moves < MOVES) { S.lock = 0; S.moves++; } }
  function shift(dx) {
    if (!fits(P.g, S.kind, S.x + dx, S.y, S.r)) return false;
    S.x += dx;
    touched();
    return true;
  }
  const wanted = (side) => (has(P, "dizzy", now) ? -side : side);
  function sink() { // one row down
    if (grounded()) return false;
    S.y++;
    S.fall = 0;
    if (S.y > S.lowest) { S.lowest = S.y; S.moves = 0; S.lock = 0; }
    return true;
  }
  function land() {
    const { x, y, r, key } = S;
    S.kind = null;
    if (!send({ a: "put", x, y, r })) S.key = ""; // it has to start again
    else if (S.key === key) S.key = "";
    begin();
  }
  function begin() {
    if (!P || M.phase !== "play" || !P.alive) { S.kind = null; return; }
    const key = `${M.round}:${P.pieces}:${P.cur}:${P.swapped}`;
    if (key === S.key && S.kind) return;
    Object.assign(S, { key, kind: P.cur, ...spawn(P.cur), fall: 0, lock: 0, moves: 0 });
    // It starts just above the board, so bring it into sight.
    const tall = new Set(cellsOf(P.cur, 0).map(([, y]) => y)).size;
    for (let i = 0; i < tall && !grounded(); i++) S.y++;
    S.lowest = S.y;
  }
  return {
    state: S,
    // Called for every frame, with the time since the last one.
    step(match, player, time, ms) {
      M = match; P = player; now = time;
      begin();
      if (!live()) return;
      while (!fits(P.g, S.kind, S.x, S.y, S.r) && S.y > -3) S.y--; // its pile has changed under it
      if (S.side && S.held[S.side < 0 ? "left" : "right"]) {
        S.wait -= Math.min(ms, performance.now() - S.since); // a pause from before the press doesn't count
        const { each } = feel();
        while (S.wait <= 0 && shift(wanted(S.side))) S.wait += Math.max(1, each);
        if (S.wait < 0) S.wait = 0;
      }
      if (has(P, "wind", now)) { S.gust += ms; if (S.gust > 900) { S.gust = 0; if (!grounded()) shift(Math.floor(now / 3600) % 2 ? 1 : -1); } }
      const usual = has(P, "rush", now) ? 50 : pace(levelOf(M, M.players.indexOf(P), now)), each = S.held.down ? Math.min(usual, SOFT) : usual;
      S.fall += ms;
      while (S.fall >= each && !grounded()) { const left = S.fall - each; sink(); S.fall = left; }
      if (grounded()) { S.fall = 0; S.lock += ms; if (S.lock >= LOCK) land(); }
    },
    press(action) {
      const again = S.held[action];
      S.held[action] = true;
      if (again || !live()) { if (action === "left" || action === "right") S.side = action === "left" ? -1 : 1; return; }
      if (action === "left" || action === "right") {
        S.side = action === "left" ? -1 : 1;
        S.wait = feel().wait;
        S.since = performance.now();
        if (shift(wanted(S.side))) noise("nudge");
      } else if (action === "down") sink();
      else if (action === "drop") { S.y = fallen(P.g, S.kind, S.x, S.y, S.r); noise("thud"); land(); }
      else if (action === "turn" || action === "back") {
        const t = !P.still && turned(P.g, S.kind, S.x, S.y, S.r, action === "turn" ? 1 : -1);
        if (t) { Object.assign(S, t); touched(); noise("spin"); } else if (P.still) noise("no");
      } else if (action === "pocket") { if (send({ a: "pocket" })) { noise("pocket"); S.key = ""; begin(); } else noise("no"); }
    },
    release(action) {
      S.held[action] = false;
      if (action === "left" && S.side < 0) S.side = S.held.right ? 1 : 0;
      if (action === "right" && S.side > 0) S.side = S.held.left ? -1 : 0;
    },
    letGo() { S.held = {}; S.side = 0; },
    fresh() { S.key = ""; S.kind = null; begin(); },
    nudge(dx) { if (live() && shift(wanted(dx))) noise("nudge"); }, // for a finger on the board
    where: () => (live() ? { kind: S.kind, x: S.x, y: S.y, r: S.r, to: fallen(P.g, S.kind, S.x, S.y, S.r), lock: S.lock / LOCK } : null),
  };
}

// Sliding on the board: along to move, a tap to turn, a flick down to drop.
export function slides(element, size, hand, on) {
  let from = null;
  element.addEventListener("pointerdown", (e) => {
    if (!on() || (e.pointerType === "mouse")) return;
    from = { id: e.pointerId, x: e.clientX, y: e.clientY, left: e.clientX, at: performance.now(), moved: false, down: false };
    element.setPointerCapture?.(e.pointerId);
  });
  element.addEventListener("pointermove", (e) => {
    if (!from || e.pointerId !== from.id) return;
    const step = Math.max(16, size() * 0.85), dy = e.clientY - from.y;
    while (Math.abs(e.clientX - from.left) >= step) { const dx = Math.sign(e.clientX - from.left); hand.nudge(dx); from.left += dx * step; from.moved = true; }
    if (!from.down && dy > step * 1.6 && performance.now() - from.at > 220) { from.down = from.moved = true; hand.press("down"); }
  });
  const end = (e) => {
    if (!from || e.pointerId !== from.id) return;
    const dy = e.clientY - from.y, dx = e.clientX - from.x, ms = performance.now() - from.at;
    hand.release("down");
    if (e.type === "pointerup") {
      if (!from.down && dy > 45 && dy > Math.abs(dx) * 1.5 && ms < 300) { hand.press("drop"); hand.release("drop"); }
      else if (!from.moved && Math.hypot(dx, dy) < 14 && ms < 350) { hand.press("turn"); hand.release("turn"); }
    }
    from = null;
  };
  element.addEventListener("pointerup", end);
  element.addEventListener("pointercancel", end);
}
