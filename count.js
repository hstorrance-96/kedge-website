// Counts taps on Kedge's own buttons and tool use on the inner pages, through the site's two existing counters
// (t.js, which handles the cookie choice, and Umami). Sends the action's name and where the button sits. Nothing typed.
(function () {
  "use strict";
  window.kedgeCount = function (name, data) {
    try { if (window.umami) window.umami.track(name, data || {}); } catch (e) { /* blocked */ }
    try { if (window.kedgeEvent) window.kedgeEvent(name); } catch (e) { /* blocked */ }
  };
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest("a[data-cta]");
    if (!a) return;
    window.kedgeCount(a.getAttribute("data-dest") === "app-store" ? "app-store-tap" : "waitlist-cta-click", { placement: a.getAttribute("data-cta") });
  });
})();
