// Barbell plate calculator (kedge.fit/tools/plate-calculator/). Finds the heaviest load at or under the target that the
// ticked plates can make, with the fewest plates. Nothing typed here is sent: only "tool-started" and "tool-completed".
(function (root) {
  "use strict";
  var SETS = {
    lb: { plates: [45, 35, 25, 10, 5, 2.5, 1.25], off: [1.25], bars: [45, 35, 15], max: 1500 },
    kg: { plates: [25, 20, 15, 10, 5, 2.5, 1.25], off: [], bars: [20, 15, 10], max: 700 }
  };
  // Works in quarter units so 1.25 stays exact. best[n] = fewest plates that make n quarters on one side.
  function load(total, bar, plates) {
    var room = Math.floor((total - bar) / 2 * 4 + 1e-9);
    if (room < 0) return null;
    var list = plates.slice().sort(function (a, b) { return b - a; }), best = [0], from = [0];
    for (var n = 1; n <= room; n++) {
      best[n] = Infinity;
      for (var i = 0; i < list.length; i++) {
        var q = list[i] * 4;
        if (q <= n && best[n - q] + 1 < best[n]) { best[n] = best[n - q] + 1; from[n] = q; }
      }
    }
    var top = room; while (top > 0 && best[top] === Infinity) top--;
    var side = []; for (var k = top; k > 0; k -= from[k]) side.push(from[k] / 4);
    side.sort(function (a, b) { return b - a; });
    return { side: side, total: bar + top / 2 };
  }
  function parse(text) {
    var t = String(text).trim().replace(/^(\d+),(\d{1,2})$/, "$1.$2");
    return /^(\d+\.?\d*|\.\d+)$/.test(t) ? Number(t) : NaN;
  }
  var api = { load: load, parse: parse, SETS: SETS };
  if (typeof module !== "undefined" && module.exports) { module.exports = api; return; }

  var form = document.getElementById("pc"); if (!form) return;
  var $ = function (id) { return document.getElementById(id); }, started = false, completed = false, timer = null, unit = "lb";
  function count(name) { if (root.kedgeCount) root.kedgeCount(name); }
  function show(n) { return String(Math.round(n * 100) / 100); }
  function boxes() {
    $("pc-plates").textContent = "";
    SETS[unit].plates.forEach(function (p) {
      var l = document.createElement("label"), i = document.createElement("input"), s = document.createElement("span");
      i.type = "checkbox"; i.value = p; i.checked = SETS[unit].off.indexOf(p) < 0; s.textContent = show(p);
      l.appendChild(i); l.appendChild(s); $("pc-plates").appendChild(l);
    });
  }
  function bars() {
    $("pc-bar").textContent = "";
    SETS[unit].bars.forEach(function (b) { var o = document.createElement("option"); o.value = b; o.textContent = b + " " + unit + " bar"; $("pc-bar").appendChild(o); });
  }
  function update() {
    var total = parse($("pc-weight").value), bar = Number($("pc-bar").value), error = "";
    var plates = [].map.call(form.querySelectorAll("#pc-plates input:checked"), function (i) { return Number(i.value); });
    if (!isFinite(total) || total <= 0) error = "Enter a weight above zero.";
    else if (total > SETS[unit].max) error = "Enter a weight up to " + SETS[unit].max + " " + unit + ".";
    else if (total < bar) error = "That's lighter than the bar. The bar alone is " + bar + " " + unit + ".";
    $("pc-error").textContent = error; $("pc-out").hidden = !!error;
    if (error) return false;
    var r = load(total, bar, plates), gap = Math.round((total - r.total) * 100) / 100;
    $("pc-side").textContent = r.side.length ? r.side.map(show).join(" + ") : "Empty bar";
    $("pc-note").textContent = gap > 0 ? "That makes " + show(r.total) + " " + unit + ", the closest you can load without going over " + show(total) + "." : show(r.total) + " " + unit + " in total with the " + bar + " " + unit + " bar";
    var pic = $("pc-pic"), big = SETS[unit].plates[0]; pic.textContent = "";
    r.side.forEach(function (p) {
      var d = document.createElement("i"); d.textContent = show(p);
      d.style.height = Math.round(44 + 76 * Math.sqrt(p / big)) + "px"; pic.appendChild(d);
    });
    return true;
  }
  function changed(e) {
    if (!started) { started = true; count("tool-started"); }
    if (e && e.target.name === "pc-unit") {
      var w = parse($("pc-weight").value), step = e.target.value === "kg" ? 2.5 : 5;
      unit = e.target.value; bars(); boxes();
      if (w > 0) $("pc-weight").value = show(Math.round((unit === "kg" ? w * 0.45359237 : w / 0.45359237) / step) * step);
    }
    var ok = update(); clearTimeout(timer);
    if (ok && !completed) timer = setTimeout(function () { completed = true; count("tool-completed"); }, 1000);
  }
  form.addEventListener("input", changed);
  form.addEventListener("submit", function (e) { e.preventDefault(); changed(); });
  var on = form.querySelector('input[name="pc-unit"]:checked'); if (on) unit = on.value;
  bars(); boxes(); update();
})(typeof window !== "undefined" ? window : this);
