// Touch controls for the puzzles, which were written for a mouse with three buttons and a keyboard.
//   tap or drag      what the left button does (or whichever mode button is chosen)
//   touch and hold   what the other button does, such as planting a flag; keep holding to drag
//   slide            moves the page or a zoomed-in board, in games that have no dragging
//   two fingers      pinch to zoom the board, and move it; "Move" makes one finger enough
// Number games and Guess also get a keypad. Nothing here affects playing with a mouse.
document.addEventListener("DOMContentLoaded", function () {
  // Names for the left, right and middle buttons, for games that use more than one.
  var MODES = {
    blackbox: ["Fire / ball", "Mark sure"], bridges: ["Bridge", "No bridge"], dominosa: ["Domino", "Rule out"],
    galaxies: ["Edge", "Arrow"], keen: ["Number", "Notes"], solo: ["Number", "Notes"], towers: ["Number", "Notes"],
    unequal: ["Number", "Notes"], undead: ["Monster", "Notes"], lightup: ["Bulb", "Dot"], loopy: ["Line", "No line"],
    palisade: ["Wall", "No wall"], magnets: ["Magnet", "Mark"], map: ["Colour", "Dots"], mines: ["Dig", "Flag"],
    mosaic: ["Black", "White"], net: ["Turn left", "Turn right", "Lock"], pattern: ["Black", "White", "Clear"],
    pearl: ["Line", "Cross"], range: ["Black", "Dot"], rect: ["Draw", "Erase"], signpost: ["Next", "Previous"],
    singles: ["Black", "Circle"], slant: ["\\", "/"], tents: ["Tent", "Empty"], tracks: ["Track", "Cross"],
    twiddle: ["Turn left", "Turn right"], unruly: ["Black", "White", "Clear"]
  };
  var HINTS = {
    bridges: "Drag from one island to the next to build a bridge.",
    cube: "Tap beside the cube to roll it that way.",
    filling: "Tap or drag to choose squares, then tap a number.",
    mines: "Tap a number to flag everything around it, when all of it must be mines.",
    guess: "Tap colours to fill the row, then tap Submit. You can also drag them.",
    inertia: "Tap in the direction you want to slide.",
    keen: "Tap a square, then a number.", solo: "Tap a square, then a number.",
    towers: "Tap a square, then a number.", unequal: "Tap a square, then a number.",
    undead: "Tap a square, then a monster.",
    map: "Drag a colour from one region to another.",
    pearl: "Drag from square to square to draw the loop.",
    pegs: "Drag a peg over its neighbour into a hole.",
    rect: "Drag from corner to corner to draw a rectangle.",
    signpost: "Drag from a square to the one that follows it.",
    untangle: "Drag the points until no lines cross."
  };
  // Games played by dragging. In all others a slide never plays a move, so it is free for scrolling.
  var DRAGS = ["bridges", "filling", "galaxies", "guess", "map", "mosaic", "pattern", "pearl", "pegs", "rect", "signpost", "tents", "tracks", "untangle"];

  var canvas = document.getElementById("puzzlecanvas"), area = document.getElementById("puzzlecanvascontain");
  if (!canvas || !area) return;
  var game = location.pathname.split("/").pop().replace(/\.html$/, "");
  var modes = MODES[game] || ["Play"], mode = 0;
  var drags = DRAGS.indexOf(game) >= 0, sliding = !drags;
  // A longer hold where dragging matters, so a pause before a drag does not count as one.
  var HOLD_MS = drags ? 350 : 200, SLOP = drags ? 9 : 14;
  function setSliding(on) {
    sliding = on;
    canvas.classList.toggle("slides", on); // lets the browser do the scrolling
  }
  setSliding(sliding);

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text) e.textContent = text;
    if (tag === "button") e.type = "button";
    return e;
  }

  // --- Turning touches into mouse events --------------------------------------------------------
  // The game's own handlers are called directly. It works out positions from page offsets, which
  // ignore scrolling inside the zoomed board, so pass it a page position that cancels that out.
  function send(kind, x, y, button) {
    var ox = 0, oy = 0;
    for (var e = canvas; e.offsetParent; e = e.offsetParent) { ox += e.offsetLeft; oy += e.offsetTop; }
    var box = canvas.getBoundingClientRect();
    canvas["onmouse" + kind]({
      button: button, pageX: ox + x - box.left, pageY: oy + y - box.top,
      shiftKey: false, ctrlKey: false, preventDefault: function () {}
    });
  }
  var BUTTON = [0, 2, 1]; // mode number to mouse button number
  var touch = null, fingers = new Set(), pinch = null;

  function press(button) {
    clearTimeout(touch.timer);
    touch.button = button;
    send("down", touch.x, touch.y, button);
  }
  canvas.addEventListener("pointerdown", function (e) {
    if (e.pointerType === "mouse") return;
    e.preventDefault(); // stops the browser's own imitation mouse events
    e.stopImmediatePropagation();
    useTouch();
    try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* the finger has already gone */ }
    fingers.add(e.pointerId);
    if (fingers.size > 1) return dropTap(); // a second finger means zooming; see below
    touch = { id: e.pointerId, x: e.clientX, y: e.clientY, button: null, timer: null };
    if (modes.length === 1) return;
    touch.timer = setTimeout(function () {
      if (navigator.vibrate) navigator.vibrate(25);
      press(BUTTON[mode === 0 ? 1 : 0]);
    }, HOLD_MS);
  }, true);
  canvas.addEventListener("pointermove", function (e) {
    if (e.pointerType === "mouse") return;
    e.stopImmediatePropagation();
    if (touch && touch.id === e.pointerId) {
      if (touch.button === null) {
        if (Math.hypot(e.clientX - touch.x, e.clientY - touch.y) < SLOP) return;
        if (sliding) return dropTap();
        press(BUTTON[mode]);
      }
      send("move", e.clientX, e.clientY, touch.button);
    }
  }, true);
  function lift(e) {
    if (e.pointerType === "mouse") return;
    e.stopImmediatePropagation();
    fingers.delete(e.pointerId);
    if (touch && touch.id === e.pointerId) {
      var button = touch.button;
      if (button === null && e.type === "pointerup") press(button = BUTTON[mode]);
      clearTimeout(touch.timer);
      if (button !== null) send("up", e.clientX, e.clientY, button);
      touch = null;
    }
  }
  canvas.addEventListener("pointerup", lift, true);
  canvas.addEventListener("pointercancel", lift, true);
  // Forget a tap that has not been played yet.
  function dropTap() {
    if (touch && touch.button === null) { clearTimeout(touch.timer); touch = null; }
  }

  // Pinching. The board is only stretched while the fingers move, and redrawn sharply at the end,
  // because redrawing a big board for every movement is too slow on a phone. These are touch
  // events because the browser stops sending pointer events once it starts scrolling.
  function spread(e) {
    var a = e.touches[0], b = e.touches[1];
    return { x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2, d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) };
  }
  function onPinch(e) {
    if (e.touches.length !== 2) return;
    dropTap();
    if (touch) return; // a drag has already begun, so the second finger is an accident
    if (e.cancelable) e.preventDefault();
    var now = spread(e);
    if (!pinch) {
      var box = area.getBoundingClientRect();
      pinch = { from: now, now: now, scale: 1, fx: (now.x - box.left) / box.width, fy: (now.y - box.top) / box.height };
      area.style.transformOrigin = pinch.fx * 100 + "% " + pinch.fy * 100 + "%";
      scroller.classList.add("pinching");
      return;
    }
    pinch.now = now;
    pinch.scale = Math.min(4 / zoom, Math.max(1 / zoom, now.d / Math.max(1, pinch.from.d)));
    area.style.transform = "translate(" + (now.x - pinch.from.x) + "px," + (now.y - pinch.from.y) + "px) scale(" + pinch.scale + ")";
  }
  function endPinch(e) {
    if (!pinch || e.touches.length > 1) return;
    var p = pinch, value = zoom * p.scale;
    pinch = null;
    area.style.transform = "";
    scroller.classList.remove("pinching");
    setZoom(value < 1.08 ? 1 : value);
    // Keep the spot that was between the fingers where the fingers left it.
    var box = area.getBoundingClientRect();
    scroller.scrollLeft += box.left + p.fx * box.width - p.now.x;
    scroller.scrollTop += box.top + p.fy * box.height - p.now.y;
  }

  // --- Controls under the board -------------------------------------------------------------------
  var scroller = el("div");
  scroller.id = "boardscroll";
  area.parentNode.insertBefore(scroller, area);
  scroller.appendChild(area);
  scroller.addEventListener("touchstart", onPinch, { passive: false });
  scroller.addEventListener("touchmove", onPinch, { passive: false });
  scroller.addEventListener("touchend", endPinch);
  scroller.addEventListener("touchcancel", endPinch);

  var panel = el("div", "touchpanel");
  var status = document.getElementById("statusbar");
  (status || scroller).after(panel);

  if (modes.length > 1) {
    var row = el("div", "modes");
    row.setAttribute("role", "group");
    row.setAttribute("aria-label", "What a tap does");
    modes.forEach(function (name, i) {
      var b = el("button", "", name);
      b.setAttribute("aria-pressed", i === mode);
      b.onclick = function () {
        mode = i;
        row.querySelectorAll("button").forEach(function (other, j) { other.setAttribute("aria-pressed", j === i); });
      };
      row.appendChild(b);
    });
    panel.appendChild(row);
  }

  function key(name) {
    canvas.onkeydown({ keyCode: 0, key: name, char: "", location: 0, shiftKey: false, ctrlKey: false, preventDefault: function () {} });
  }
  var pad = el("div", "pad");
  function button(text, names, label) {
    var b = el("button", "", text);
    if (label) b.setAttribute("aria-label", label);
    b.onclick = function () { names.forEach(key); };
    pad.appendChild(b);
    return b;
  }
  function digits(n, from) {
    for (var i = 0; i < n; i++) {
      var d = from + i;
      button(d < 10 ? String(d) : String.fromCharCode(87 + d), [d < 10 ? String(d) : String.fromCharCode(87 + d)]);
    }
  }
  function buildPad() {
    // The game ID starts with the size, for example 3x3 for a normal Sudoku.
    var id = document.getElementById("permalink-desc").hash.slice(1);
    var n = parseInt(id, 10), m = /^(\d+)x(\d+)/.exec(id);
    var shape = game + id.split(":")[0] + document.documentElement.dataset.theme;
    if (!id || pad.dataset.shape === shape) return;
    pad.dataset.shape = shape;
    pad.textContent = "";
    if (game === "solo") digits(m ? m[1] * m[2] : n, 1);
    else if (game === "keen" || game === "towers") digits(n, 1);
    else if (game === "unequal") digits(n, n > 9 ? 0 : 1);
    else if (game === "filling") digits(9, 1);
    else if (game === "undead") [["Ghost", "g"], ["Vampire", "v"], ["Zombie", "z"]].forEach(function (k) { button(k[0], [k[1]]).className = "wide"; });
    else if (game === "guess") {
      var count = +(/^c(\d+)/.exec(id) || [0, 6])[1];
      for (var i = 1; i <= count; i++) {
        var b = button(String(i), [i === 10 ? "0" : String(i)], "Colour " + i);
        b.className = "colour";
        b.style.background = window.colours[5 + i];
      }
      button("⌫", ["ArrowLeft", "Backspace"], "Remove the last colour");
      button("Submit", ["Enter"]).className = "wide";
      return;
    } else return;
    button("⌫", ["Backspace"], "Erase");
    if (game !== "filling") button("Fill in all notes", ["m"]).className = "wide";
  }
  panel.appendChild(pad);
  new MutationObserver(buildPad).observe(document.getElementById("permalink-desc"), { attributes: true });
  window.addEventListener("themechange", buildPad);
  buildPad();

  var zoom = 1, zoomRow = el("div", "zoom"), out = el("button", "", "−"), into = el("button", "", "+"), shown = el("span", "", "Zoom 100% · or pinch the board");
  out.setAttribute("aria-label", "Smaller board");
  into.setAttribute("aria-label", "Bigger board");
  function setZoom(value) {
    var cx = (scroller.scrollLeft + scroller.clientWidth / 2) / scroller.scrollWidth;
    var cy = (scroller.scrollTop + scroller.clientHeight / 2) / scroller.scrollHeight;
    zoom = Math.min(4, Math.max(1, value));
    scroller.classList.toggle("zoomed", zoom > 1);
    scroller.style.setProperty("--zoom", zoom);
    shown.textContent = "Zoom " + Math.round(zoom * 100) + "%" + (zoom === 1 ? " · or pinch the board" : drags ? " · two fingers to move" : " · slide to move");
    if (zoom === 1 && drags) moveMode(false);
    move.hidden = zoom === 1 || !drags;
    out.disabled = zoom === 1;
    into.disabled = zoom === 4;
    window.dispatchEvent(new Event("resize"));
    scroller.scrollLeft = cx * scroller.scrollWidth - scroller.clientWidth / 2;
    scroller.scrollTop = cy * scroller.scrollHeight - scroller.clientHeight / 2;
  }
  // Games played by dragging need telling when one finger should move the board instead.
  var move = el("button", "move", "Move");
  move.hidden = true;
  move.setAttribute("aria-pressed", "false");
  function moveMode(on) {
    setSliding(on);
    move.setAttribute("aria-pressed", on);
  }
  move.onclick = function () { moveMode(!sliding); };
  out.onclick = function () { setZoom(zoom - 0.5); };
  into.onclick = function () { setZoom(zoom + 0.5); };
  out.disabled = true;
  zoomRow.append(out, shown, into, move);
  panel.appendChild(zoomRow);

  var hint = HINTS[game] || "";
  if (hint) panel.appendChild(el("p", "hint", hint));
  if (modes.length > 1) panel.appendChild(el("p", "hint", "Touch and hold for “" + modes[1] + "”, or pick it above."));

  // Show the controls on touch screens, or as soon as a touch is used.
  function useTouch() { document.documentElement.classList.add("touch"); }
  if (matchMedia("(pointer: coarse)").matches) useTouch();
});
