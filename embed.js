// Fits Kedge calculators to their height on the page they're placed on. https://kedge.fit/embed/
// It only listens for a height from a kedge.fit frame. It reads nothing on the page, stores nothing and sends nothing.
(function () {
  "use strict";
  if (window.kedgeEmbed) return;
  window.kedgeEmbed = true;
  window.addEventListener("message", function (e) {
    var h = e.origin === "https://kedge.fit" && e.data && Number(e.data.kedgeEmbedHeight);
    if (!h || h < 100 || h > 4000) return;
    var frames = document.getElementsByTagName("iframe");
    for (var i = 0; i < frames.length; i++) if (frames[i].contentWindow === e.source) frames[i].style.height = h + "px";
  });
})();
