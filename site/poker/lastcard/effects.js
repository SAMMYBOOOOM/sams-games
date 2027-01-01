// Acts out what a card set off: the sign for a skip, arrows for a reverse, cards flying to whoever draws them.
// The rules list the effects (fx) and how long each lasts, so that the computers can wait for them. The
// drawings sit in a layer above the page, because the table is drawn again whenever anyone acts.
import { h } from "/assets/client.js";
import { PAINT, back, shape, signOf } from "./art.js";
import { EACH, LEAD, MOST, REVERSE, SKIP, fxTime, lasts } from "./rules.js";

const COLOURS = ["red", "yellow", "green", "blue"];

const SOUNDS = { skip: "skip", reverse: "reverse", colour: "wild", plus: "plus", drew: "card", threw: "deal", swap: "shuffle", rotate: "shuffle", shuffle: "shuffle", call: "turn", caught: "skip", bluff: "skip", honest: "check", jump: "check", out: "skip" };
export function effects({ T, nameOf }) {
  const layer = h("div", { id: "fx", "aria-hidden": "true" }), still = matchMedia("(prefers-reduced-motion: reduce)");
  let timers = [], until = 0, speed = 1;
  const middle = (selector) => { const b = document.querySelector(selector)?.getBoundingClientRect(); return b && { x: b.x + b.width / 2, y: b.y + b.height / 2, w: b.width, h: b.height }; };
  const seat = (p) => middle(`[data-place="${p}"]`), table = () => middle(".felt") ?? { x: innerWidth / 2, y: innerHeight / 3, w: innerWidth, h: 300 };
  const later = (ms, f) => timers.push(setTimeout(f, ms));

  // Puts something in the layer, centred on a spot, and takes it away again. frames: how it moves from there.
  function put(at, ms, frames, props, ...inside) {
    if (!at) return;
    const e = h("div", { ...props, style: `left: ${at.x}px; top: ${at.y}px; ${props.style ?? ""}` }, ...inside), pin = "translate(-50%, -50%) ";
    layer.append(e);
    const calm = [{ opacity: 0 }, { opacity: 1, offset: 0.15 }, { opacity: 1, offset: 0.85 }, { opacity: 0 }]; // for people who don't want movement
    e.style.transform = pin;
    e.animate(still.matches ? calm : frames.map((f) => ({ ...f, transform: pin + (f.transform ?? "") })), { duration: ms, fill: "both", easing: "ease-out" }).onfinish = () => e.remove();
  }
  const SLAM = [{ transform: "scale(3)", opacity: 0 }, { transform: "scale(.9)", opacity: 1, offset: 0.2 }, { transform: "scale(1)", opacity: 1, offset: 0.3 }, { transform: "scale(1)", opacity: 1, offset: 0.82 }, { transform: "scale(.8)", opacity: 0 }];
  const RISE = [{ transform: "translateY(1rem) scale(.6)", opacity: 0 }, { transform: "scale(1.08)", opacity: 1, offset: 0.2 }, { transform: "none", opacity: 1, offset: 0.85 }, { transform: "translateY(-.6rem)", opacity: 0 }];
  function shake(p, ms) {
    if (!still.matches) document.querySelector(`[data-place="${p}"]`)?.animate([0, -5, 5, -4, 4, 0].map((x) => ({ transform: `translateX(${x}px)` })), { duration: ms });
  }
  function fly(from, to, n, ms) { // cards, one after another
    const many = Math.min(n, MOST);
    for (let i = 0; from && to && i < many; i++) later(i * EACH * speed, () => put(from, ms, [{ transform: "scale(1)", opacity: 1 }, { transform: `translate(${to.x - from.x}px, ${to.y - from.y}px) rotate(${i % 2 ? 200 : 160}deg) scale(.75)`, opacity: 1, offset: 0.85 }, { transform: `translate(${to.x - from.x}px, ${to.y - from.y}px) rotate(180deg) scale(.4)`, opacity: 0 }], { class: "fly", svg: back }));
  }
  const sweep = (colour, ms) => { // the new colour spreads over the table
    const f = table(), from = middle("[data-top]") ?? f;
    put(f, ms, [{ clipPath: `circle(0 at ${from.x - f.x + f.w / 2}px ${from.y - f.y + f.h / 2}px)`, opacity: 0.95 }, { clipPath: `circle(${f.w + f.h}px at 50% 50%)`, opacity: 0.9, offset: 0.45 }, { clipPath: `circle(${f.w + f.h}px at 50% 50%)`, opacity: 0.9, offset: 0.7 }, { clipPath: `circle(${f.w + f.h}px at 50% 50%)`, opacity: 0 }], { class: "sweepover", style: `width: ${f.w}px; height: ${f.h}px; background: ${PAINT[colour]}` });
  };
  const bubble = (p, words, ms, kind = "") => { const at = seat(p); if (at) put({ x: Math.min(innerWidth - 70, Math.max(70, at.x)), y: at.y }, ms, RISE, { class: "bubble " + kind }, words); };

  const ACTS = {
    skip: (x, ms) => x.to.forEach((p) => { const at = seat(p); put(at, ms, SLAM, { class: "stop", style: `width: ${Math.min(76, (at?.w ?? 90) * 0.75)}px`, svg: signOf(SKIP) }); later(ms * 0.2, () => shake(p, ms * 0.3)); }),
    reverse(x, ms) {
      const f = table(), way = x.dir > 0 ? 1 : -1;
      put(f, ms, [{ transform: `rotate(${-way * 200}deg) scale(.4)`, opacity: 0 }, { transform: "rotate(0) scale(1)", opacity: 1, offset: 0.45 }, { transform: `rotate(${way * 40}deg) scale(1)`, opacity: 1, offset: 0.8 }, { transform: `rotate(${way * 90}deg) scale(1.2)`, opacity: 0 }],
        { class: "ring", svg: `<svg viewBox="-50 -50 100 100"><g${way < 0 ? ` transform="scale(-1 1)"` : ""}>${[0, 180].map((r) => `<g transform="rotate(${r})"><path d="M-36 12A38 38 0 0 1 24 -29" fill="none" stroke="#ffd166" stroke-width="9" stroke-linecap="round"/><path d="M18 -44L40 -18L12 -14Z" fill="#ffd166"/></g>`).join("")}</g></svg>` });
      put(f, ms, RISE, { class: "shoutout" }, T("x_reverse"));
    },
    colour(x, ms) { sweep(x.colour, ms); put(table(), ms, RISE, { class: "shoutout", svg: `<svg viewBox="-7 -7 14 14">${shape(x.colour, 0, 0, 1, "#fff")}</svg>` }, h("span", {}, T(COLOURS[x.colour]))); },
    plus(x, ms, g) {
      if (x.colour !== undefined) sweep(x.colour, ms);
      const at = seat(x.to);
      put(table(), ms, SLAM, { class: "number" }, "+" + x.n, h("small", {}, "→ " + nameOf(g, x.to)));
      if (at) put(at, ms, [{ opacity: 0 }, { opacity: 1, offset: 0.3 }, { opacity: 0.3, offset: 0.6 }, { opacity: 1, offset: 0.8 }, { opacity: 0 }], { class: "target", style: `width: ${at.w}px; height: ${at.h}px` });
    },
    take(x, ms) { fly(middle("#deck"), seat(x.to), x.n, 400 * speed); later(ms * 0.35, () => bubble(x.to, "+" + x.n, ms * 0.65, "bad")); },
    drew: (x) => fly(middle("#deck"), seat(x.to), x.n, 400 * speed),
    threw: (x) => fly(seat(x.p), middle("[data-top]"), x.n, 400 * speed),
    swap(x, ms) { const a = seat(x.p), b = seat(x.to); fly(a, b, 3, ms * 0.7); fly(b, a, 3, ms * 0.7); },
    rotate(x, ms, g) { const on = g.people.map((_, p) => p).filter((p) => !g.out[p]); on.forEach((p, i) => fly(seat(p), seat(on[(i + x.dir + on.length) % on.length]), 2, ms * 0.75)); },
    shuffle(_, ms, g) { const on = g.people.map((_, p) => p).filter((p) => !g.out[p]), mid = middle("#deck"); on.forEach((p) => fly(seat(p), mid, 2, ms * 0.35)); later(ms * 0.5, () => on.forEach((p) => fly(mid, seat(p), 2, ms * 0.35))); },
    call: (x, ms) => bubble(x.p, T("shout"), ms),
    caught(x, ms) { bubble(x.p, T("x_caught"), ms, "bad"); shake(x.p, ms * 0.4); },
    bluff: (x, ms) => bubble(x.p, T("x_bluff"), ms, "bad"),
    honest: (x, ms) => bubble(x.p, T("x_honest"), ms, "good"),
    jump: (x, ms) => bubble(x.p, T("x_jump"), ms),
    out: (x, ms) => bubble(x.p, T("outNow"), ms, "bad"),
  };

  const stop = () => { timers.forEach(clearTimeout); timers = []; until = 0; layer.replaceChildren(); document.body.classList.remove("acting"); };
  return {
    stop,
    left: () => Math.max(0, until - Date.now()), // milliseconds until the last one ends
    play(g, rate) {
      stop();
      speed = rate;
      const heard = (x) => Sound.play(SOUNDS[x.t] ?? (x.n > 1 ? "deal" : "card"));
      if (!g.fx?.list.length) return;
      if (!rate) return heard(g.fx.list[0]);
      document.body.append(layer);
      let at = LEAD * rate;
      for (const [i, x] of g.fx.list.entries()) {
        const ms = lasts(x) * rate;
        later(at, () => { ACTS[x.t]?.(x, ms, g); if (x.t !== "take" || g.fx.list[i - 1]?.t !== "plus") heard(x); }); // the sound of a plus has the cards in it
        at += ms;
      }
      if (!fxTime(g)) return; // one card drawn: nothing waits for that
      until = Date.now() + at;
      document.body.classList.add("acting");
      later(at, () => { until = 0; document.body.classList.remove("acting"); });
    },
  };
}
