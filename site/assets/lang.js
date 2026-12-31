// One language choice for the whole site: English, Traditional Chinese or Japanese.
// Load in <head>, after words.js and before anything else. It adds the menu beside the night/day
// button and translates text as it appears, including what the puzzles write while running.
// The pages are written in English; words.js holds the rest. Anything inside #app (the card
// room) looks after itself, using I18N.lang and the "langchange" event.
(function () {
  var NAMES = { en: "English", zh: "繁體中文", ja: "日本語" }, TAGS = { en: "en", zh: "zh-Hant", ja: "ja" };
  var W = window.WORDS, root = document.documentElement;
  var game = /\/play\/(\w+)\.html/.exec(location.pathname), manual = /\/doc\//.test(location.pathname);
  game = game && game[1];

  function read(key) { try { return localStorage.getItem(key); } catch (e) { return null; } }
  function choose() {
    // "cards.lang" is where the card room kept its own choice before this was shared.
    var wanted = [read("lang"), read("cards.lang")].concat(navigator.languages || [navigator.language]);
    for (var i = 0; i < wanted.length; i++) {
      var l = (wanted[i] || "").slice(0, 2).toLowerCase();
      if (NAMES[l]) return l;
    }
    return "en";
  }
  var lang = choose();
  root.lang = TAGS[lang];

  // --- Translating one piece of text --------------------------------------------------------------
  var at = { zh: 0, ja: 1 };
  function word(text) {
    var found = W.text[game + ":" + text] || W.text[text];
    return found && found[at[lang]];
  }
  // Settings, presets and status lines are put together by the games, so translate them in parts.
  var parts = Object.keys(W.parts).sort(function (a, b) { return b.length - a.length; });
  var finder = new RegExp("(^|[^A-Za-z])(" + parts.map(function (p) { return p.replace(/[.*+?^${}()|[\]\\\/]/g, "\\$&"); }).join("|") + ")(?![A-Za-z])", "gi");
  var lower = {};
  parts.forEach(function (p) { lower[p.toLowerCase()] = W.parts[p]; });
  function pieces(text) {
    W.patterns.forEach(function (p) { text = text.replace(p[0], p[1 + at[lang]]); });
    return text.replace(finder, function (all, before, part) {
      return before + (lower[game + ":" + part.toLowerCase()] || lower[part.toLowerCase()])[at[lang]];
    });
  }
  function translate(text, inParts) {
    if (lang === "en") return text;
    var clean = text.trim().replace(/\s+/g, " ");
    if (!/[A-Za-z]/.test(clean)) return text;
    // In settings, "Mines" is a number of mines, not the name of the game.
    var setting = inParts && lower[clean.toLowerCase()], done = setting ? setting[at[lang]] : word(clean);
    if (done === undefined) {
      for (var i = 0; i < W.sentences.length && done === undefined; i++) {
        var s = W.sentences[i], m = s[0].exec(clean);
        if (m) done = s[1 + at[lang]].replace(/\$(\d)/g, function (_, n) { return word(m[n]) || m[n]; });
      }
    }
    if (done === undefined) return inParts ? pieces(text) : text;
    return /^\s*/.exec(text)[0] + done + /\s*$/.exec(text)[0];
  }

  // --- Translating the page -------------------------------------------------------------------------
  var ATTRIBUTES = ["aria-label", "placeholder", "value"];
  var before = new WeakMap(); // node -> what it said in English and what was put there instead
  function put(node, key, now, write, inParts) {
    var all = before.get(node) || {}, old = all[key];
    var english = old && old.out === now ? old.english : now;
    var out = translate(english, inParts);
    all[key] = { english: english, out: out };
    before.set(node, all);
    if (out !== now) write(out);
  }
  function skip(e) {
    return !e || e.closest("script,style,noscript,#app,#lang,#rules,[translate=no]") || (manual && !e.closest(".bar"));
  }
  function visitText(node) {
    var e = node.parentElement;
    if (skip(e)) return;
    if (e.className === "verbiage") { // the "game" in "New game": the translation of "New" covers it
      return put(node, "text", node.data, function (t) { node.data = t; });
    }
    put(node, "text", node.data, function (t) { node.data = t; }, !!e.closest("#statusbar,#gametype,#dlgform"));
  }
  function visitAttributes(e) {
    if (skip(e)) return;
    ATTRIBUTES.forEach(function (a) {
      if (!e.hasAttribute(a) || (a === "value" && !/^(button|submit)$/.test(e.type))) return;
      put(e, a, e.getAttribute(a), function (t) { e.setAttribute(a, t); });
    });
  }
  function visit(node) {
    if (node.nodeType === 3) return visitText(node);
    if (node.nodeType !== 1) return;
    var walk = document.createTreeWalker(node, 5), n = node;
    do {
      if (n.nodeType === 3) visitText(n);
      else {
        visitAttributes(n);
        if (n.hasAttribute("data-theme-toggle")) addMenu(n);
      }
    } while ((n = walk.nextNode()));
  }
  function addMenu(button) {
    if (document.getElementById("lang")) return;
    var menu = document.createElement("select"), box = document.createElement("div");
    menu.id = "lang";
    menu.setAttribute("aria-label", "Language 語言 言語");
    Object.keys(NAMES).forEach(function (l) { menu.add(new Option(NAMES[l], l, false, l === lang)); });
    menu.addEventListener("change", function () { set(menu.value); });
    box.className = "bar-buttons";
    button.replaceWith(box);
    box.append(menu, button);
  }

  // Watching from the start means text is translated before it is first shown.
  new MutationObserver(function (changes) {
    changes.forEach(function (c) {
      if (c.type === "childList") c.addedNodes.forEach(function (n) { if (n.isConnected) visit(n); });
      else if (c.type === "characterData") visitText(c.target);
      else visitAttributes(c.target);
    });
  }).observe(root, { childList: true, characterData: true, attributes: true, attributeFilter: ATTRIBUTES, subtree: true });
  visit(root); // the title comes before this script

  // The rules under each game are our own short versions in Chinese and Japanese. The full manual
  // is only in English, and says so.
  function rules() {
    var english = document.getElementById("rules"), ours = document.getElementById("rules-local");
    var lines = lang !== "en" && (manual ? W.manual[at[lang]] : (window.RULES && RULES[game] || [])[at[lang]]);
    if (ours) ours.remove();
    if (english) english.hidden = !!lines;
    if (!lines) return;
    ours = document.createElement("div");
    ours.id = "rules-local";
    ours.setAttribute("translate", "no");
    [].concat(lines).forEach(function (line) { ours.appendChild(document.createElement("p")).textContent = line; });
    if (manual) document.querySelector(".bar").after(ours);
    else if (english) english.after(ours);
  }
  document.addEventListener("DOMContentLoaded", rules);

  function set(value) {
    lang = I18N.lang = NAMES[value] ? value : "en";
    try { localStorage.setItem("lang", lang); } catch (e) {}
    root.lang = TAGS[lang];
    visit(root);
    rules();
    document.getElementById("lang").value = lang;
    window.dispatchEvent(new Event("langchange"));
  }
  window.I18N = { lang: lang, set: set, translate: translate };

  // The puzzles report mistakes in pop-ups. There are about 200 of them, all rare and mostly about
  // hand-typed settings, so say what kind it is and keep the original for the details.
  var plainAlert = window.alert;
  window.alert = function (message) {
    if (lang !== "en") {
      var kind = W.alerts.find(function (a) { return a[0].test(message); });
      message = kind[1 + at[lang]] + "\n(" + message + ")";
    }
    plainAlert.call(window, message);
  };
})();
