// Controls for Hold Till Dawn: keys, mouse, two thumb sticks on a phone, and a game controller. read() fills in
// what a player is holding down, and press() is told about everything that happens once.
import { FOES, WEAPONS } from "./data.js";
import { K } from "./art.js";
import { far, sees, standing, turn } from "./rules.js";

const { hypot, atan2, abs, max, min, PI } = Math;
export const HELD = ["up", "down", "left", "right", "fire", "use"];
export const ACTIONS = [...HELD, "roll", "skill", "next", "last", "build", "rack", "ready", "say", "g0", "g1", "g2", "g3", "g4", "g5", "g6", "g7", "pause"];
export const SECOND = [...HELD, "roll", "skill", "next", "choose", "build", "ready"]; // what the second player at one keyboard has
// Key codes, so they don't depend on the language of the keyboard.
export const KEYS = {
  one: { up: "KeyW", down: "KeyS", left: "KeyA", right: "KeyD", fire: "KeyJ", use: "KeyE", roll: "Space", skill: "KeyQ", next: "KeyR", last: "KeyG", build: "KeyB", rack: "Tab", ready: "KeyF", say: "KeyV", g0: "Digit1", g1: "Digit2", g2: "Digit3", g3: "Digit4", g4: "Digit5", g5: "Digit6", g6: "Digit7", g7: "Digit8", pause: "KeyP" },
  two: { up: "ArrowUp", down: "ArrowDown", left: "ArrowLeft", right: "ArrowRight", fire: "ControlRight", use: "Slash", roll: "ShiftRight", skill: "Period", next: "Comma", choose: "Semicolon", build: "Quote", ready: "Enter" },
};
const NAMES = { ArrowLeft: "←", ArrowRight: "→", ArrowUp: "↑", ArrowDown: "↓", Space: "Space", Enter: "Enter", Slash: "/", Backslash: "\\", Semicolon: ";", Quote: "'", Comma: ",", Period: ".", Minus: "-", Equal: "=", BracketLeft: "[", BracketRight: "]", Backquote: "`", ShiftLeft: "Shift", ShiftRight: "Shift →", ControlLeft: "Ctrl", ControlRight: "Ctrl →", AltLeft: "Alt", AltRight: "Alt →", Escape: "Esc", Tab: "Tab" };
export const keyName = (code) => NAMES[code] ?? code.replace(/^(Key|Digit)/, "").replace(/^Numpad/, "Num ");

// The best enemy to aim at. a: roughly where to look, or null for anywhere.
export function helpAim(W, P, a, cone = 0.4) {
  const g = WEAPONS[P.down ? "pistol" : P.gun], range = g.range + (g.boom ? 0 : 0.6);
  let best = 1e9, at = null;
  for (const z of W.foes) {
    if (z.gone || z.under || z.still || z.fallen > 0 || (z.dim ?? (z.hid && !z.lit))) continue;
    const d = far(z, P), off = a === null ? 0 : abs(turn(a, atan2(z.y - P.y, z.x - P.x)));
    if (d > range || off > cone) continue;
    const s = d * (FOES[z.k].special ? 0.8 : 1) + off * 9 + (z.holds >= 0 ? -4 : 0);
    if (s < best && (d < 1.4 || sees(W, P, z))) { best = s; at = z; }
  }
  return at;
}

// canvas: where the game is drawn. at(x, y): a place on the screen in tiles. press(seat, action): something to do once.
const TAP = 900; // milliseconds. A finger that stays still is a tap. Long, as a busy phone hears of it late, and it only counts while building
// seats(): how many play here. tap(x, y): a short touch or click while building, returns true if it was used.
export function hands({ canvas, at, press, seats, keys, feel, tap, pads }) {
  const down = new Set(), mouse = { x: 0, y: 0, down: false, seen: false }, stick = { move: null, aim: null }, pad = { on: false, was: [] };
  let lastAim = [0, 0];
  const held = (who, action) => down.has(keys()[who][action]);
  const wipe = () => { down.clear(); mouse.down = false; for (const k of ["move", "aim"]) { stick[k] = null; show(k); } };

  function keydown(e) {
    if (e.ctrlKey && e.code !== "ControlRight" && e.code !== "ControlLeft") return;
    if (e.metaKey || e.target.closest?.("input, select, textarea")) return;
    const sets = seats() > 1 ? ["one", "two"] : ["one"];
    for (const [seat, who] of sets.entries()) for (const [action, code] of Object.entries(keys()[who])) {
      if (code !== e.code) continue;
      e.preventDefault(); // the page mustn't scroll
      if (!down.has(code)) { down.add(code); document.activeElement?.blur?.(); if (!HELD.includes(action)) press(seat, action); }
      return;
    }
    if (seats() < 2 && e.code.startsWith("Arrow")) { e.preventDefault(); down.add(e.code); }
    if (e.code === "Escape") { e.preventDefault(); press(0, "escape"); }
  }
  const keyup = (e) => down.delete(e.code);

  // Mouse: aims, and fires while held. The right button builds.
  function pointerdown(e) {
    if (e.pointerType === "mouse") {
      Object.assign(mouse, { x: e.clientX, y: e.clientY, seen: true });
      if (e.button === 2) return press(0, "build");
      if (e.button === 0 && !tap(...spot(e), true)) mouse.down = true;
      return;
    }
    e.preventDefault();
    canvas.setPointerCapture?.(e.pointerId);
    const b = canvas.getBoundingClientRect(), side = e.clientX - b.left < b.width * 0.45 ? "move" : "aim";
    if (stick[side]) return;
    stick[side] = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: 0, y: 0, at: e.timeStamp, far: 0 };
    show(side);
  }
  const spot = (e) => { const b = canvas.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
  function pointermove(e) {
    if (e.pointerType === "mouse") { Object.assign(mouse, { x: e.clientX, y: e.clientY, seen: true }); if (mouse.build) tap(...spot(e), false); return; }
    for (const side of ["move", "aim"]) {
      const s = stick[side];
      if (s?.id !== e.pointerId) continue;
      const R = 46, dx = e.clientX - s.x0, dy = e.clientY - s.y0, d = hypot(dx, dy);
      s.far = max(s.far, d);
      if (d > R) { s.x0 += dx * (1 - R / d); s.y0 += dy * (1 - R / d); } // the stick comes along with the thumb
      s.x = max(-1, min(1, (e.clientX - s.x0) / R)); s.y = max(-1, min(1, (e.clientY - s.y0) / R));
      show(side);
    }
  }
  function pointerup(e) {
    if (e.pointerType === "mouse") { mouse.down = false; mouse.build = false; return; }
    for (const side of ["move", "aim"]) if (stick[side]?.id === e.pointerId) { const s = stick[side]; if (s.far < 12 && e.timeStamp - s.at < TAP && e.type === "pointerup") tap(...spot(e), true); stick[side] = null; show(side); }
  }
  function show(side) { // the sticks on the screen
    const e = pads()?.[side], s = stick[side];
    if (!e) return;
    e.hidden = !s;
    if (!s) return;
    const b = canvas.getBoundingClientRect();
    e.style.transform = `translate(${s.x0 - b.left}px, ${s.y0 - b.top}px)`;
    e.firstChild.style.transform = `translate(${s.x * 32}px, ${s.y * 32}px)`;
  }
  const wheel = (e) => { e.preventDefault(); if (abs(e.deltaY) > 2) press(0, e.deltaY > 0 ? "next" : "prev"); };
  const on = [[window, "keydown", keydown], [window, "keyup", keyup], [window, "blur", wipe], [canvas, "pointerdown", pointerdown], [window, "pointermove", pointermove], [window, "pointerup", pointerup], [window, "pointercancel", pointerup], [canvas, "contextmenu", (e) => e.preventDefault()], [canvas, "wheel", wheel, { passive: false }]];
  for (const [e, type, f, o] of on) e.addEventListener(type, f, o);

  // A game controller belongs to the second player when two play here, and otherwise to the first.
  const BUTTONS = { 0: "roll", 1: "skill", 3: "next", 4: "prev", 9: "ready", 8: "rack", 12: "build", 14: "choose", 15: "choose" };
  function controller(seat) {
    const g = [...(navigator.getGamepads?.() ?? [])].find((x) => x?.connected);
    if (!g || seat !== seats() - 1) return null;
    const dead = (v) => (abs(v) < 0.18 ? 0 : v), [x, y, ax, ay] = [0, 1, 2, 3].map((i) => dead(g.axes[i] ?? 0)), held = (i) => !!g.buttons[i]?.pressed;
    for (const [i, action] of Object.entries(BUTTONS)) { if (held(i) && !pad.was[i]) press(seat, action); pad.was[i] = held(i); }
    if (x || y || ax || ay || held(7) || held(5)) pad.on = true;
    return { x, y, ax, ay, fire: held(7) || held(5), use: held(2) };
  }
  return {
    wipe,
    mouse: () => (mouse.seen ? mouse : null),
    get touching() { return !!(stick.move || stick.aim); },
    // What a player here is holding down, in the shape rules.js wants
    read(seat, W, P, building) {
      const who = seat ? "two" : "one", I = P.in, one = seats() < 2, c = controller(seat), g = WEAPONS[P.gun];
      let x = (held(who, "right") || (one && down.has("ArrowRight")) ? 1 : 0) - (held(who, "left") || (one && down.has("ArrowLeft")) ? 1 : 0), y = (held(who, "down") || (one && down.has("ArrowDown")) ? 1 : 0) - (held(who, "up") || (one && down.has("ArrowUp")) ? 1 : 0);
      if (c && (c.x || c.y)) { x = c.x; y = c.y; }
      if (!seat && stick.move) { x = stick.move.x; y = stick.move.y; }
      I.x = x; I.y = y;
      I.use = held(who, "use") || !!c?.use || (!seat && !!feel().using);
      let a = null, fire = false;
      const moving = hypot(x, y) > 0.2;
      if (!seat && stick.aim) { // the right thumb
        const s = stick.aim, far2 = hypot(s.x, s.y);
        if (far2 > 0.25) { a = atan2(s.y / K, s.x); const z = feel().help && helpAim(W, P, a, 0.42); if (z) a = atan2(z.y - P.y, z.x - P.x); I.d = z ? far(z, P) : far2 * g.range; fire = far2 > 0.45; }
      } else if (c && (c.ax || c.ay)) { a = atan2(c.ay / K, c.ax); const z = feel().help && helpAim(W, P, a, 0.3); if (z) a = atan2(z.y - P.y, z.x - P.x); I.d = z ? far(z, P) : g.range * 0.7; fire = c.fire; } else if (!seat && mouse.seen && !feel().touch && !pad.on) { const [px, py] = [mouse.x, mouse.y], b = canvas.getBoundingClientRect(), p = at(px - b.left, py - b.top); p.y += 0.5; a = atan2(p.y - P.y, p.x - P.x); I.d = far(p, P); fire = mouse.down || held(who, "fire"); } else { // no aiming of their own: the nearest enemy
        const z = helpAim(W, P, null);
        if (z) { a = atan2(z.y - P.y, z.x - P.x); I.d = far(z, P); } else if (moving) { a = atan2(y / K, x); I.d = g.range * 0.6; }
        fire = held(who, "fire") || !!c?.fire || (!!z && !seat && feel().touch && feel().auto && W.phase === "wave");
      }
      if (a !== null) { const back = turn(I.a, a); I.a = feel().touch || seat || pad.on ? I.a + back * 0.45 : a; lastAim = [x, y]; }
      if (mouse.down) pad.on = false;
      I.fire = fire && !building && standingOrDown(P);
      void lastAim;
      return I;
    },
    moveAngle(seat, P) { const { x, y } = P.in; return hypot(x, y) > 0.2 ? atan2(y, x) : P.in.a; },
    drag(v) { mouse.build = v; },
    stop() { for (const [e, type, f, o] of on) e.removeEventListener(type, f, o); },
  };
}
const standingOrDown = (P) => standing(P) || (P.down > 0 && !P.dead);
export { PI };
