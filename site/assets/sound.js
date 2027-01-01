// The sounds, and one switch for all of them, which the whole site shares. They are made here as they
// are needed, so there are no files to download, except for the barks of Sam's own dog Happy. Load it in <head> after theme.js, and call
// Sound.play("card") with a name from MADE. The puzzles by Simon Tatham have no sounds.
(function () {
  var on = true;
  try { on = localStorage.getItem("sound") !== "off"; } catch (e) {}
  var ctx = null, out = null, now = 0, latest = {};

  // --- Making a sound --------------------------------------------------------------------------------
  // Each part starts t seconds from now and lasts d seconds.
  function fade(t, d, loud, rise) {
    var g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now + t);
    g.gain.linearRampToValueAtTime(loud, now + t + (rise || 0.004));
    g.gain.exponentialRampToValueAtTime(0.0001, now + t + d);
    g.connect(out);
    return g;
  }
  function tone(t, from, d, loud, type, to) {
    var o = ctx.createOscillator();
    o.type = type || "sine";
    o.frequency.setValueAtTime(from, now + t);
    o.frequency.exponentialRampToValueAtTime(to || from, now + t + d);
    o.connect(fade(t, d, loud));
    o.start(now + t);
    o.stop(now + t + d);
  }
  function noise(t, d, from, loud, q, to, type, rise) {
    var b = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * d), ctx.sampleRate), x = b.getChannelData(0);
    for (var i = 0; i < x.length; i++) x[i] = Math.random() * 2 - 1;
    var s = ctx.createBufferSource(), f = ctx.createBiquadFilter();
    s.buffer = b;
    f.type = type || "bandpass";
    f.Q.value = q || 1;
    f.frequency.setValueAtTime(from, now + t);
    f.frequency.exponentialRampToValueAtTime(to || from, now + t + d);
    s.connect(f);
    f.connect(fade(t, d, loud, rise));
    s.start(now + t);
  }
  function pops(notes) { notes.forEach(function (f, i) { tone(i * 0.055, f, 0.13, 0.32, "triangle", f * 1.06); }); }
  function times(n, f) { for (var i = 0; i < n; i++) f(i); }

  // Recorded sounds. They are fetched the first time, or before with Sound.ready().
  var CLIPS = { bark1: "/schnauzer/sounds/bark1.mp3", bark2: "/schnauzer/sounds/bark2.mp3", bark3: "/schnauzer/sounds/bark3.mp3", growl: "/schnauzer/sounds/growl.mp3" }, clips = {};
  function fetched(name) {
    return clips[name] = clips[name] || fetch(CLIPS[name]).then(function (r) { if (!r.ok) throw new Error(name); return r.arrayBuffer(); }).then(function (data) { return new Promise(function (yes, no) { ctx.decodeAudioData(data, yes, no); }); }).catch(function () { delete clips[name]; return null; });
  }
  function clip(name, loud, speed) {
    var asked = Date.now();
    fetched(name).then(function (sound) {
      if (!sound || !on || Date.now() - asked > 1000) return;
      var s = ctx.createBufferSource(), g = ctx.createGain();
      s.buffer = sound; s.playbackRate.value = speed; g.gain.value = loud;
      s.connect(g); g.connect(out); s.start();
    });
  }

  var MADE = {
    // Cards
    card: function () { noise(0, 0.07, 2600, 0.7, 0.8, 1200); tone(0.01, 170, 0.06, 0.3); },
    deal: function () { times(7, function (i) { noise(i * 0.085, 0.06, 3200 + i * 90, 0.5, 0.8, 1700); }); },
    shuffle: function () { times(22, function (i) { noise(i * 0.03, 0.035, 2400 + Math.random() * 1500, 0.4, 1); }); noise(0.75, 0.18, 1500, 0.5, 0.7, 3200); },
    chip: function () { tone(0, 2900, 0.07, 0.25, "triangle"); tone(0.045, 3500, 0.09, 0.25, "triangle"); noise(0, 0.02, 5000, 0.4); },
    // Last Card
    skip: function () { tone(0, 320, 0.13, 0.4, "square", 170); tone(0.15, 210, 0.24, 0.4, "square", 95); },
    reverse: function () { tone(0, 260, 0.28, 0.35, "triangle", 950); tone(0.28, 950, 0.3, 0.35, "triangle", 260); noise(0, 0.55, 900, 0.25, 2, 2600); },
    plus: function () { tone(0, 110, 0.3, 0.8, "sine", 45); noise(0, 0.13, 900, 0.6, 0.7, 250); times(4, function (i) { noise(0.28 + i * 0.1, 0.06, 3000, 0.5, 0.8, 1600); }); },
    wild: function () { [523, 659, 784, 1047].forEach(function (f, i) { tone(i * 0.07, f, 0.28, 0.25, "triangle"); }); },
    // Boards
    wood: function () { tone(0, 420, 0.07, 0.6, "triangle", 230); noise(0, 0.03, 1700, 0.7); },
    stone: function () { tone(0, 1250, 0.06, 0.45, "triangle", 900); noise(0, 0.018, 4200, 0.7); },
    take: function () { tone(0, 260, 0.12, 0.8, "triangle", 120); noise(0, 0.05, 1100, 0.8); tone(0.08, 420, 0.07, 0.4, "triangle", 240); },
    check: function () { tone(0, 740, 0.18, 0.35, "triangle"); tone(0.14, 988, 0.3, 0.35, "triangle"); },
    pen: function () { noise(0, 0.12, 3400, 0.35, 2, 4600, "bandpass", 0.03); noise(0.15, 0.13, 4300, 0.35, 2, 3000, "bandpass", 0.03); },
    doll: function () { tone(0, 300, 0.13, 0.6, "sine", 170); tone(0.02, 610, 0.08, 0.25, "triangle", 430); noise(0, 0.03, 900, 0.5); },
    // Sea Battle
    splash: function () { noise(0, 0.1, 500, 0.6, 0.8, 1400); noise(0.06, 0.55, 2400, 0.5, 0.6, 600, "bandpass", 0.05); tone(0.1, 300, 0.12, 0.2, "sine", 700); },
    boom: function () { noise(0, 0.8, 1500, 1, 0.5, 70, "lowpass"); tone(0, 120, 0.6, 0.9, "sine", 32); },
    sink: function () { MADE.boom(); noise(0.5, 1.1, 900, 0.4, 0.6, 180, "bandpass", 0.15); times(7, function (i) { tone(0.8 + i * 0.13, 180 + Math.random() * 160, 0.1, 0.25, "sine", 420 + Math.random() * 250); }); },
    sonar: function () { tone(0, 1150, 1, 0.35); tone(0.45, 1150, 0.8, 0.1); },
    // Rowdy Blocks
    nudge: function () { tone(0, 520, 0.035, 0.12, "triangle", 440); },
    spin: function () { tone(0, 480, 0.06, 0.16, "triangle", 760); },
    pocket: function () { tone(0, 700, 0.07, 0.2, "triangle", 420); tone(0.06, 420, 0.07, 0.2, "triangle", 700); },
    no: function () { tone(0, 170, 0.1, 0.25, "square", 130); },
    thud: function () { tone(0, 190, 0.1, 0.7, "sine", 70); noise(0, 0.05, 700, 0.4, 0.8, 250); },
    land: function () { tone(0, 260, 0.09, 0.4, "sine", 130); tone(0.03, 380, 0.05, 0.12, "sine", 300); },
    rows1: function () { pops([523, 659]); },
    rows2: function () { pops([523, 659, 784]); },
    rows3: function () { pops([523, 659, 784, 988]); },
    rows4: function () { pops([523, 659, 784, 1047, 1319]); noise(0.1, 0.45, 2500, 0.3, 0.7, 6500, "bandpass", 0.1); },
    rubble: function () { times(6, function (i) { noise(i * 0.045, 0.09, 260 + Math.random() * 400, 0.7, 1, 120); }); tone(0, 85, 0.3, 0.7, "sine", 48); },
    bore: function () { times(9, function (i) { tone(i * 0.035, 300 + (i % 2) * 130, 0.04, 0.22, "sawtooth", 190); }); noise(0, 0.35, 1600, 0.4, 1.5, 500); },
    fall: function () { tone(0, 620, 0.75, 0.35, "triangle", 75); noise(0.6, 0.3, 500, 0.6, 0.6, 90, "lowpass"); },
    whoosh: function () { noise(0, 0.5, 500, 0.55, 0.9, 2600, "bandpass", 0.12); },
    zap: function () { tone(0, 950, 0.2, 0.3, "sawtooth", 170); noise(0, 0.14, 3200, 0.35, 1, 900); },
    trick: function () { [440, 587, 494, 698].forEach(function (f, i) { tone(i * 0.06, f, 0.08, 0.28, "triangle", f * 1.15); }); },
    guard: function () { tone(0, 392, 0.3, 0.35, "triangle"); tone(0.02, 588, 0.3, 0.25, "triangle"); noise(0, 0.05, 2600, 0.35); },
    helped: function () { [660, 880, 1100].forEach(function (f, i) { tone(i * 0.05, f, 0.13, 0.25, "sine"); }); },
    warn: function () { tone(0, 880, 0.09, 0.3, "square"); tone(0.13, 880, 0.09, 0.3, "square"); },
    count: function () { tone(0, 440, 0.13, 0.35, "triangle"); },
    go: function () { tone(0, 880, 0.35, 0.4, "triangle"); tone(0, 1320, 0.35, 0.15, "triangle"); },
    event: function () { [392, 523, 659].forEach(function (f) { tone(0, f, 0.4, 0.2, "triangle"); }); noise(0, 0.3, 1200, 0.25, 0.7, 4200, "bandpass", 0.1); },
    // The 2 A.M. Ghost
    toll: function () { [[196, 0.34], [392, 0.16], [466, 0.1], [587, 0.07]].forEach(function (p) { tone(0, p[0], 2, p[1]); }); noise(0, 0.04, 1800, 0.25); },
    dream: function () { noise(0, 0.9, 500, 0.22, 1.5, 2300, "bandpass", 0.35); [880, 1175, 1568].forEach(function (f, i) { tone(0.15 + i * 0.13, f, 0.8, 0.1, "sine", f * 1.01); }); },
    found: function () { [587, 740, 880].forEach(function (f, i) { tone(i * 0.12, f, 0.5, 0.2, "triangle"); }); noise(0.1, 0.5, 2600, 0.12, 0.8, 5200, "bandpass", 0.15); },
    // Hold Till Dawn. Weapons are quiet, as there are a lot of shots.
    shot: function () { noise(0, 0.07, 1900, 0.4, 0.6, 500); tone(0, 210, 0.05, 0.3, "square", 80); },
    far: function () { noise(0, 0.05, 1100, 0.12, 0.7, 400); },
    tick: function () { noise(0, 0.035, 2600, 0.28, 0.8, 900); tone(0, 260, 0.03, 0.14, "square", 120); },
    blast: function () { noise(0, 0.22, 1500, 0.75, 0.5, 160, "lowpass"); tone(0, 150, 0.14, 0.5, "sine", 50); noise(0.24, 0.04, 2400, 0.2, 1); noise(0.31, 0.04, 1800, 0.2, 1); },
    thunk: function () { tone(0, 340, 0.05, 0.35, "triangle", 150); noise(0, 0.025, 3200, 0.3); },
    launch: function () { noise(0, 0.3, 700, 0.5, 0.8, 2200, "bandpass", 0.03); tone(0, 130, 0.16, 0.5, "sine", 60); },
    arc: function () { times(4, function (i) { noise(i * 0.022, 0.03, 3500 + Math.random() * 2500, 0.25, 2); }); tone(0, 1500, 0.09, 0.08, "sawtooth", 300); },
    swing: function () { noise(0, 0.16, 700, 0.4, 1.2, 2200, "bandpass", 0.05); },
    saw: function () { tone(0, 95, 0.13, 0.22, "sawtooth", 125); tone(0, 143, 0.13, 0.12, "square", 110); },
    sonic: function () { tone(0, 75, 0.4, 0.8, "sine", 38); tone(0, 460, 0.26, 0.2, "sawtooth", 95); },
    bang: function () { noise(0, 0.5, 1100, 0.7, 0.5, 70, "lowpass"); tone(0, 105, 0.35, 0.6, "sine", 34); },
    splat: function () { noise(0, 0.08, 620, 0.32, 1.1, 190); tone(0, 170, 0.06, 0.16, "sine", 70); },
    groan: function () { tone(0, 88, 0.9, 0.4, "sawtooth", 52); noise(0, 0.8, 320, 0.35, 3, 170, "bandpass", 0.2); },
    hurt: function () { tone(0, 240, 0.12, 0.4, "triangle", 110); noise(0, 0.06, 900, 0.35); },
    bit: function () { tone(0, 1700, 0.03, 0.07, "triangle", 2200); },
    pickup: function () { tone(0, 590, 0.08, 0.25, "triangle", 880); tone(0.07, 1180, 0.14, 0.18, "triangle"); },
    hammer: function () { [0, 0.11].forEach(function (t) { tone(t, 520, 0.05, 0.4, "triangle", 260); noise(t, 0.02, 2600, 0.45); }); },
    crack: function () { times(5, function (i) { noise(i * 0.03, 0.05, 700 + Math.random() * 1200, 0.45, 1.4, 250); }); },
    unlock: function () { noise(0, 0.04, 2400, 0.5); noise(0.09, 0.05, 1500, 0.5); [392, 587, 784].forEach(function (f, i) { tone(0.15 + i * 0.07, f, 0.22, 0.25, "triangle"); }); },
    siren: function () { tone(0, 330, 0.55, 0.16, "sawtooth", 520); tone(0.5, 520, 0.6, 0.16, "sawtooth", 300); tone(0, 110, 1.1, 0.25, "sine"); },
    train: function () { [311, 370, 466].forEach(function (f) { tone(0, f, 0.9, 0.16, "sawtooth"); }); times(8, function (i) { noise(0.5 + i * 0.13, 0.08, 300, 0.4, 0.8, 120); }); },
    scream: function () { tone(0, 900, 0.7, 0.16, "sawtooth", 1500); tone(0.02, 1320, 0.65, 0.12, "square", 780); noise(0, 0.6, 2600, 0.25, 2, 3800, "bandpass", 0.1); },
    clang: function () { [1180, 1730, 2410].forEach(function (f) { tone(0, f, 0.16, 0.08, "triangle"); }); noise(0, 0.02, 4200, 0.25); },
    off: function () { tone(0, 240, 1.1, 0.35, "sawtooth", 30); noise(0, 0.3, 500, 0.3, 0.7, 90); },
    alarm: function () { times(3, function (i) { tone(i * 0.16, 784, 0.1, 0.25, "square", 590); }); },
    click: function () { noise(0, 0.02, 3400, 0.35); tone(0.03, 900, 0.03, 0.15, "triangle", 600); },
    bounce: function () { tone(0, 170, 0.22, 0.4, "triangle", 620); tone(0.03, 340, 0.18, 0.18, "sine", 980); noise(0, 0.03, 2400, 0.3); },
    chomp: function () { noise(0, 0.05, 900, 0.4, 1.3, 300); tone(0, 260, 0.06, 0.25, "square", 120); noise(0.07, 0.04, 1400, 0.3, 1.2, 500); },
    dash: function () { noise(0, 0.18, 900, 0.25, 1, 2800, "bandpass", 0.04); },
    // Sit. Stay. Hide.
    bark: function () { clip(["bark1", "bark2", "bark3"][Math.floor(Math.random() * 3)], 0.75, 0.94 + Math.random() * 0.2); },
    growl: function () { clip("growl", 0.6, 0.95 + Math.random() * 0.1); },
    sniff: function () { [0, 0.13, 0.26, 0.47].forEach(function (t) { noise(t, 0.1, 1500, 0.55, 1.1, 3400, "bandpass", 0.05); }); },
    confetti: function () { noise(0, 0.05, 2200, 0.35, 0.8, 5200); [784, 1047, 1319].forEach(function (f, i) { tone(0.02 + i * 0.045, f, 0.1, 0.13, "triangle", f * 1.05); }); },
    // Every game
    turn: function () { tone(0, 660, 0.12, 0.3); tone(0.1, 880, 0.22, 0.3); },
    win: function () { [523, 659, 784].forEach(function (f, i) { tone(i * 0.11, f, 0.16, 0.3, "triangle"); }); [1047, 784, 1319].forEach(function (f) { tone(0.35, f, 0.65, 0.18, "triangle"); }); },
    lose: function () { [392, 349, 294, 220].forEach(function (f, i) { tone(i * 0.17, f, i > 2 ? 0.6 : 0.2, 0.3, "triangle"); }); },
  };

  function make(name) {
    try { now = ctx.currentTime; MADE[name](); } catch (e) {} // a sound must never stop a game
  }
  function play(name, after) { // after: milliseconds to wait
    if (!on || !MADE[name]) return;
    if (after > 0) { setTimeout(function () { play(name); }, after); return; }
    var time = Date.now();
    if (time - (latest[name] || 0) < 40) return; // the same thing twice at once
    latest[name] = time;
    window.dispatchEvent(new CustomEvent("sound", { detail: name })); // for the tests
    // Browsers allow sound only once someone has touched the page. Before that it would wait and come late.
    if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
    if (!wake()) return;
    if (ctx.state === "running") make(name);
    else ctx.resume().then(function () { if (Date.now() - time < 1000) make(name); }, function () {});
  }
  function wake() {
    var Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return false;
    if (!ctx) {
      ctx = new Audio();
      out = ctx.createDynamicsCompressor(); // keeps several at once from crackling
      out.connect(ctx.destination);
    }
    return true;
  }
  // A phone can take a moment to start its audio, so that begins with the first touch, before any sound.
  ["pointerup", "keydown"].forEach(function (type) {
    window.addEventListener(type, function () { if (on && wake() && ctx.state !== "running") ctx.resume().catch(function () {}); }, true);
  });

  // --- The switch ------------------------------------------------------------------------------------
  var HORN = '<path d="M3 9v6h4l5 4V5L7 9Z" fill="currentColor"/>', LINES = ' fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>';
  function label(button) {
    button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + HORN + '<path d="' + (on ? "M15.500 9a4 4 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11" : "M16 9.500l5 5M21 9.500l-5 5") + '"' + LINES + "</svg>";
    button.setAttribute("aria-label", on ? "Turn sound off" : "Turn sound on"); // lang.js translates it
  }
  function toggle() {
    on = !on;
    try { localStorage.setItem("sound", on ? "on" : "off"); } catch (e) {}
    if (!on && ctx) ctx.suspend();
    labels();
    play("turn");
  }
  function labels() { document.querySelectorAll("#sound").forEach(label); }
  document.addEventListener("DOMContentLoaded", function () {
    var theme = document.querySelector("[data-theme-toggle]");
    if (!theme) return;
    var button = document.createElement("button");
    button.type = "button";
    button.id = "sound";
    label(button);
    button.addEventListener("click", toggle);
    theme.before(button);
  });
  window.addEventListener("storage", function (e) { if (e.key === "sound") { on = e.newValue !== "off"; labels(); } }); // changed in another tab

  window.Sound = { play: play, toggle: toggle, ready: function () { if (on && wake()) Object.keys(CLIPS).forEach(fetched); }, names: Object.keys(MADE), get on() { return on; } };
})();
