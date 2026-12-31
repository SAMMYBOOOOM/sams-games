// Night/day switch, shared by every page. Load it in <head> without "defer" so the page never
// flashes the wrong colours. Night is the default; the visitor's choice is remembered.
(function () {
  var root = document.documentElement;
  var saved = null;
  try { saved = localStorage.getItem("theme"); } catch (e) {}
  root.dataset.theme = saved === "day" ? "day" : "night";

  function label(button) {
    var night = root.dataset.theme === "night";
    var words = { zh: ["日間", "夜間"], ja: ["昼", "夜"] }[root.lang.slice(0, 2)] || ["Day", "Night"];
    button.textContent = night ? "☀ " + words[0] : "☾ " + words[1];
    button.setAttribute("aria-label", night ? "Switch to day mode" : "Switch to night mode");
  }
  window.addEventListener("langchange", function () { document.querySelectorAll("[data-theme-toggle]").forEach(label); });
  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll("[data-theme-toggle]").forEach(function (button) {
      label(button);
      button.addEventListener("click", function () {
        root.dataset.theme = root.dataset.theme === "night" ? "day" : "night";
        try { localStorage.setItem("theme", root.dataset.theme); } catch (e) {}
        document.querySelectorAll("[data-theme-toggle]").forEach(label);
        window.dispatchEvent(new Event("themechange"));
      });
    });
  });
})();
