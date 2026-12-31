// Night colours for the puzzle boards, and fitting them to the page.
//
// The games draw with a numbered palette held in a global array called "colours". This script,
// which must run before the game's own, replaces that array with one that answers with night
// colours while night mode is on. The games themselves are not modified.
//
// Entry 0 is the board background. The numbering of each list follows the COL_ names at the top
// of that puzzle's C file. Where black and white mean different things in the rules, they stay
// black and white, on a board that is mid-toned enough to show both.
(function () {
  var BOARD = "#262b36", MID = "#7f899e";
  var INK = "#e6e9ef", SOFT = "#aab2c2", GREY = "#6b7488", GRID = "#5a6273", FAINT = "#3a4150";
  var HI = "#4a5366", LO = "#12151c", SEL = "#40507a";
  var GREEN = "#5fd38a", RED = "#ff6b6b", BLUE = "#5b9dff", PENCIL = "#9aa5ff", GOLD = "#ffd166";
  var BLACK = "#0b0d12", WHITE = "#ffffff", DIMRED = "#8f3a46";
  var TEN = ["#ef5b5b", "#f2c94c", "#4cbf73", "#4f7cff", "#f2914a", "#9b5de5", "#a07a62", "#64c8f0", "#b5ecb0", "#f29bd4"];

  var NIGHT = {
    blackbox: [BOARD, "#4a5366", GREY, INK, GREEN, HI, LO, FAINT, GOLD, RED, GREEN, RED],
    bridges: [BOARD, INK, HI, LO, GREEN, "#4a5366", FAINT, "#333a48", RED, DIMRED],
    cube: [BOARD, "#8a93a6", BLUE],
    dominosa: [BOARD, INK, "#4a6fc4", "#b03a48", WHITE, GREY, RED, GREEN],
    fifteen: ["#343c4c", INK, "#66718a", LO],
    filling: [BOARD, INK, SEL, "#30465a", "#7a2f3a", GREEN, SOFT],
    flip: [BOARD, "#39404f", GOLD, GRID, GREY, RED, RED],
    flood: [BOARD, "#1b1f28"].concat(TEN, [HI, LO]),
    galaxies: ["#3a4252", "#66718a", "#1d212a", WHITE, BLACK, GRID, INK, INK, DIMRED],
    guess: [BOARD, "#8a93a6", INK, "#3b7f8f", "#a04a55", "#39404f"].concat(TEN, [BLACK, WHITE]),
    inertia: [BOARD, GREY, HI, LO, GREEN, RED, "#c58ad0", "#7fe3ff", "#566078", GOLD],
    keen: [BOARD, SOFT, GREEN, SEL, RED, PENCIL],
    lightup: ["#3a4252", GRID, BLACK, WHITE, "#a8842c", RED, SOFT],
    loopy: [BOARD, INK, "#8f8540", GOLD, RED, SOFT, "#39404f"],
    magnets: [BOARD, INK, FAINT, INK, RED, SOFT, GREY, "#4cbf73", "#6f9be8", "#e05252", "#7aa2ff"],
    map: [BOARD, LO, "#a8573f", "#b08d35", "#4f8a57", "#4b72a8", RED, WHITE],
    mines: ["#3d4659", "#1b1f28", "#6ea8ff", GREEN, "#ff7b7b", "#a99cff", "#e08a5a", "#4fd0d0", INK, "#9aa3b5",
      "#c58ad0", "#c9c06a", "#6fb6c9", "#b8bfcc", INK, "#b03a48", RED, RED, INK, INK, "#66718a", "#14171f", "#7a2f3a",
      "#a04a55", GOLD, GREY],
    mosaic: [BOARD, "#6f9496", "#24383b", "#141414", "#dfe3ea", "#8a93a6", RED, "#e59a9a"],
    net: [BOARD, "#3d4659", "#14171f", SOFT, BLUE, "#43e0e0", RED, RED],
    netslide: [BOARD, "#4a5366", "#14171f", SOFT, BLUE, "#43e0e0", RED, FAINT, INK],
    palisade: [BOARD, HI, INK, "#8f8540", "#39404f", RED],
    pattern: [BOARD, "#dfe3ea", BLACK, INK, "#5a6478", "#343b49", RED, RED, "#8a93a6"],
    pearl: ["#566078", "#6d7891", "#3f475a", BLACK, WHITE, "#ff8585", "#79849c", WHITE, "#9dc0ff", "#6f7ea6"],
    pegs: [BOARD, HI, LO, BLUE, "#b9d3ff"],
    range: [MID, BLACK, "#8c0f1c", "#5f6980"],
    rect: [BOARD, "#35564a", INK, INK, GRID, RED, "#7aa2ff", "#a04a55"],
    samegame: [BOARD, "#5b7dff", "#4cbf73", "#ef5b5b", "#e0c040", "#d35fd8", "#45c8c8", "#a3a8ff", "#8fdc6a",
      "#ff9a9a", INK, WHITE, HI, LO],
    signpost: [BOARD, HI, LO, "#4a5366", SOFT, RED, GREEN, INK, "#5a6478", INK, "#a9bcff", "#7f8dc4"],
    singles: [MID, BLACK, "#667087", BLACK, WHITE, "#8a93a6", "#5b657a", "#b8ffcb", "#8c0f1c"],
    sixteen: ["#343c4c", INK, "#66718a", LO],
    slant: [BOARD, "#4a5366", INK, INK, INK, RED, SOFT, "#2e3543", GREY],
    solo: [BOARD, "#39404f", SOFT, INK, GREEN, SEL, RED, PENCIL, "#c9b85a"],
    tents: [BOARD, SOFT, "#2c4f33", "#9a6b35", "#4fb35a", GOLD, "#d94c4c", WHITE, "#7a2020"],
    towers: [BOARD, SOFT, GREEN, SEL, RED, PENCIL, GREY],
    tracks: [BOARD, "#3a4150", "#39404f", INK, SOFT, SOFT, INK, "#a07a3a", "#7aa2ff", "#39456b", RED, WHITE, "#5b2a33"],
    twiddle: ["#343c4c", INK, "#66718a", "#424b5e", LO, "#262b36", "#d56a6a", "#804040"],
    undead: [BOARD, "#8a93a6", INK, RED, SEL, "#4a5366", "#2f8c8c", "#3f8a45", "#9c5a5a", GREY],
    unequal: [BOARD, GREY, INK, GREEN, RED, PENCIL, HI, "#3a4150"],
    unruly: [BOARD, LO, "#566078", "#d4d7dd", WHITE, "#a4aab5", "#14171e", "#2c323d", "#050608", GREEN, RED],
    untangle: ["#1b1f28", BOARD, SOFT, RED, "#0e1016", BLUE, WHITE, "#8a93a6", RED, "#39404f", "#4a5366"]
  };

  // Day mode keeps the original colours but softens the pure neon ones.
  var DAY = { "#ff0000": "#d93636", "#00ff00": "#3cb55c", "#0000ff": "#2f62d9", "#ffff00": "#f2cd45", "#00ffff": "#25b3bd", "#334dff": "#3f68e8" };

  // Used for any palette entry not listed above: keeps the hue but flips light and dark.
  function flip(hex) {
    var c = [1, 3, 5].map(function (i) { return parseInt(hex.slice(i, i + 2), 16); });
    var max = Math.max.apply(null, c), min = Math.min.apply(null, c);
    var lightness = (max + min) / 510, want = 0.9 - 0.75 * lightness;
    return "#" + c.map(function (v) {
      var tint = max > min ? (v - (max + min) / 2) * 0.55 : 0;
      var out = Math.round(Math.min(255, Math.max(0, want * 255 + tint)));
      return (out < 16 ? "0" : "") + out.toString(16);
    }).join("");
  }

  var game = location.pathname.split("/").pop().replace(/\.html$/, "");
  var table = NIGHT[game] || [BOARD], cache = {};
  function wrap(day) {
    return new Proxy(day, {
      get: function (target, key) {
        var colour = target[key];
        if (typeof colour !== "string") return colour;
        if (document.documentElement.dataset.theme !== "night") return DAY[colour] || colour;
        return table[key] || cache[colour] || (cache[colour] = flip(colour));
      }
    });
  }
  var current = wrap([]);
  Object.defineProperty(window, "colours", {
    get: function () { return current; },
    set: function (value) { current = wrap(value); }
  });

  // Upstream only re-fits the board when the window changes. Watching the board's own area also
  // catches a phone turning round, where the window event can arrive before the new layout.
  document.addEventListener("DOMContentLoaded", function () {
    var area = document.getElementById("puzzlecanvascontain"), width = area.clientWidth, height = area.clientHeight;
    new ResizeObserver(function () {
      if (area.clientWidth === width && area.clientHeight === height) return;
      width = area.clientWidth;
      height = area.clientHeight;
      window.dispatchEvent(new Event("resize"));
    }).observe(area);
  });

  // The game redraws everything on "resize".
  window.addEventListener("themechange", function () { window.dispatchEvent(new Event("resize")); });
})();
