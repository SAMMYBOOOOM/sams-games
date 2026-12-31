// Night/day switch, shared by every page. Load it in <head> without "defer" so the page never
// flashes the wrong colours. Night is the default; the visitor's choice is remembered.
(function () {
  var root = document.documentElement;
  var saved = null;
  try { saved = localStorage.getItem("theme"); } catch (e) {}
  root.dataset.theme = saved === "day" ? "day" : "night";

  function label(button) {
    var night = root.dataset.theme === "night";
    button.textContent = night ? "☀ Day" : "☾ Night"; // lang.js translates it
    button.setAttribute("aria-label", night ? "Switch to day mode" : "Switch to night mode");
  }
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
