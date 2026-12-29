// Warm-up set calculator (kedge.fit/tools/warm-up-calculator/). Same rules as the app (KedgeCore, Warmups.swift): if one
// changes, change the other. Nothing typed here is sent: only "tool-started" and "tool-completed".
(function (root) {
  "use strict";
  var UNITS = {
    lb: { step: 5, bars: [45, 35, 15], plates: [45, 35, 25, 10, 5, 2.5], max: 1500 },
    kg: { step: 2.5, bars: [20, 15, 10], plates: [25, 20, 15, 10, 5, 2.5, 1.25], max: 700 }
  };
  // bar = 0 means dumbbells (weight is per dumbbell). Returns the sets before the working weight, lightest first.
  function ramp(work, bar, step) {
    if (bar && work < bar * 1.25) return [];
    var sets = bar ? [{ weight: bar, reps: 8 }] : [], floor = bar || step;
    var plan = !bar ? [[0.5, 8], [0.75, 3]] : work >= bar * 5 ? [[0.6, 5], [0.85, 2]] : [[0.75, 3]];
    plan.forEach(function (p) {
      var w = Math.max(Math.round(work * p[0] / step) * step, floor), last = sets.length ? sets[sets.length - 1].weight : 0;
      if (w < work && w > last) sets.push({ weight: w, reps: p[1] });
    });
    return sets;
  }
  // Plates for one side, biggest first. Null when standard plates can't make the weight exactly.
  function side(total, bar, plates) {
    var left = (total - bar) / 2, out = [];
    plates.forEach(function (p) { while (left >= p - 1e-9) { out.push(p); left -= p; } });
    return Math.abs(left) < 1e-9 ? out : null;
  }
  function parse(text) {
    var t = String(text).trim().replace(/^(\d+),(\d{1,2})$/, "$1.$2");
    return /^(\d+\.?\d*|\.\d+)$/.test(t) ? Number(t) : NaN;
  }
  var api = { ramp: ramp, side: side, parse: parse, UNITS: UNITS };
  if (typeof module !== "undefined" && module.exports) { module.exports = api; return; }

  var form = document.getElementById("wu"); if (!form) return;
  var $ = function (id) { return document.getElementById(id); }, started = false, completed = false, timer = null, unit = "lb";
  function count(name) { if (root.kedgeCount) root.kedgeCount(name); }
  function show(n) { return String(Math.round(n * 100) / 100); }
  function gear() {
    var was = $("wu-gear").value; $("wu-gear").textContent = "";
    UNITS[unit].bars.concat(0).forEach(function (b) {
      var o = document.createElement("option"); o.value = b;
      o.textContent = b ? "Barbell, " + b + " " + unit + " bar" : "Dumbbells"; $("wu-gear").appendChild(o);
    });
    if (was === "0") $("wu-gear").value = "0";
  }
  function row(name, set, plates, w) {
    var tr = document.createElement("tr"), bar = Number($("wu-gear").value), s = bar && side(w, bar, UNITS[unit].plates);
    [name, set].concat(plates === undefined ? [] : [plates]).forEach(function (t, i) {
      var td = document.createElement("td"); td.textContent = t; if (i === 1) td.className = "load";
      if (i === 2) { var sm = document.createElement("small"); sm.textContent = t; td.textContent = ""; if (s) td.appendChild(root.KedgeKit.bar(s, unit, true)); td.appendChild(sm); }
      tr.appendChild(td);
    });
    if (name === "Work") tr.className = "work";
    $("wu-rows").appendChild(tr);
  }
  function update() {
    var work = parse($("wu-weight").value), bar = Number($("wu-gear").value), u = UNITS[unit], error = "";
    if (!isFinite(work) || work <= 0) error = "Enter a weight above zero.";
    else if (work > u.max) error = "Enter a weight up to " + u.max + " " + unit + ".";
    else if (bar && work < bar) error = "That's lighter than the bar. The bar alone is " + bar + " " + unit + ".";
    $("wu-error").textContent = error; $("wu-out").hidden = !!error;
    if (error) return false;
    $("wu-label").textContent = bar ? "Today's weight, bar included" : "Today's weight, each dumbbell";
    $("wu-side").hidden = !bar; $("wu-rows").textContent = "";
    var sets = ramp(work, bar, u.step);
    function plates(w) {
      if (!bar) return undefined;
      var s = side(w, bar, u.plates); return s ? (s.length ? s.map(show).join(" + ") : "Empty bar") : "Closest you can load";
    }
    sets.forEach(function (s, i) { row(String(i + 1), show(s.weight) + " " + unit + "\u00a0×\u00a0" + s.reps, plates(s.weight), s.weight); });
    row("Work", show(work) + " " + unit, plates(work), work);
    $("wu-note").textContent = sets.length ? "Rest a minute or two after the last warm-up, then start." :
      "That's light enough to skip warm-up sets. Make your first set an easy one.";
    return true;
  }
  function changed(e) {
    if (!started) { started = true; count("tool-started"); }
    if (e && e.target.name === "wu-unit") {
      var w = parse($("wu-weight").value), to = e.target.value, step = UNITS[to].step;
      if (to !== unit && w > 0) $("wu-weight").value = show(Math.round((to === "kg" ? w * 0.45359237 : w / 0.45359237) / step) * step);
      unit = to; gear();
    }
    var ok = update(); clearTimeout(timer);
    if (ok && !completed) timer = setTimeout(function () { completed = true; count("tool-completed"); }, 1000);
  }
  form.addEventListener("input", changed);
  form.addEventListener("submit", function (e) { e.preventDefault(); changed(); });
  var on = form.querySelector('input[name="wu-unit"]:checked'); if (on) unit = on.value;
  gear(); update();
})(typeof window !== "undefined" ? window : this);
