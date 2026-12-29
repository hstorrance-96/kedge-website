// One-rep max calculator (kedge.fit/tools/one-rep-max/). Same Epley rule as the app's Strength.swift:
// max = weight × (1 + reps / 30), where reps left in the tank count as reps, and a single all-out rep is the max itself.
// Nothing typed here is sent or saved: only "tool-started" and "tool-completed" are counted, with no numbers.
(function (root) {
  "use strict";
  var LIMITS = { maxReps: 12, maxLeft: 4, maxWeight: { lb: 2000, kg: 900 } };
  var KG = 0.45359237;

  function parse(text) {
    var t = String(text).trim().replace(/^(\d+),(\d{1,2})$/, "$1.$2");
    return /^-?(\d+\.?\d*|\.\d+)$/.test(t) ? Number(t) : NaN;
  }
  function check(weight, reps, left, unit) {
    if (!isFinite(weight) || weight <= 0) return "Enter a weight above zero.";
    if (weight > LIMITS.maxWeight[unit]) return "Enter a weight up to " + LIMITS.maxWeight[unit] + " " + unit + ".";
    if (!isFinite(reps) || reps < 1 || Math.floor(reps) !== reps) return "Enter reps as a whole number, 1 or more.";
    if (reps > LIMITS.maxReps) return "Use a set of 12 reps or fewer. Longer sets don't give a useful estimate.";
    if (left < 0 || left > LIMITS.maxLeft || Math.floor(left) !== left) return "Pick how many reps you had left.";
    return "";
  }
  function oneRepMax(weight, reps, left) {
    var r = reps + (left || 0);
    return r <= 1 ? weight : weight * (1 + r / 30);
  }
  function weightFor(max, reps, left) {
    var r = reps + (left || 0);
    return r <= 1 ? max : max / (1 + r / 30);
  }
  function roundDown(w, step) { return Math.floor(w / step + 1e-9) * step; }
  function show(n) { return String(Math.round(n * 10) / 10); }

  // The same formula for every lift; what differs is the bar work before it and how to read the number.
  var LIFTS = {
    squat: { name: "Squat", plural: "squats", total: true, bar: true, warm: [[0.6, 5], [0.8, 3], [0.9, 1]],
      tip: "Legs often grind out extra reps, so a set of 9 or more can read high. A set of 3 to 6 gives a better number." },
    bench: { name: "Bench press", plural: "bench presses", total: true, bar: true, warm: [[0.6, 5], [0.8, 3], [0.9, 1]],
      tip: "This is the best-studied lift for these formulas. Use safety bars or a spotter if you go heavy." },
    deadlift: { name: "Deadlift", plural: "deadlifts", total: true, bar: false, warm: [[0.5, 5], [0.7, 3], [0.85, 1]],
      tip: "Formulas can guess low on the deadlift, so your real max may be a bit higher. Count only reps that start from a full stop." },
    press: { name: "Overhead press", plural: "overhead presses", total: false, bar: true, warm: [[0.6, 5], [0.8, 3], [0.9, 1]],
      tip: "Small jumps matter here. If 5 pounds is too much next time, add a rep instead. Leg drive doesn't count." }
  };
  // Warm-up sets up to a working weight: the empty bar first (not for deadlifts), then three jumps, none lighter than the bar.
  function warmUp(lift, work, unit) {
    var bar = unit === "kg" ? 20 : 45, step = unit === "kg" ? 2.5 : 5, out = [], last = 0;
    if (LIFTS[lift].bar && work > bar) { out.push([bar, 8]); last = bar; }
    LIFTS[lift].warm.forEach(function (s) {
      var w = roundDown(work * s[0], step);
      if (w >= bar && w > last && w < work) { out.push([w, s[1]]); last = w; }
    });
    return out;
  }

  var api = { parse: parse, check: check, oneRepMax: oneRepMax, weightFor: weightFor, roundDown: roundDown, show: show, KG: KG, LIFTS: LIFTS, warmUp: warmUp };
  if (typeof module !== "undefined" && module.exports) { module.exports = api; return; }

  var form = document.getElementById("orm");
  if (!form) return;
  var $ = function (id) { return document.getElementById(id); };
  var lift = null, saved = { bench: { weight: "185", reps: "5", left: "0", max: null, unit: "lb" } }, started = false, completed = false, timer = null;
  function count(name) { if (root.kedgeCount) root.kedgeCount(name); }
  function unitNow() { return form.querySelector('input[name="orm-unit"]:checked').value; }
  function el(tag, text) { var e = document.createElement(tag); e.textContent = text; return e; }

  // What was typed for each lift stays while the page is open, so switching lifts doesn't lose it. It's never stored.
  function pick(next) {
    lift = next;
    var s = saved[lift] || { weight: "", reps: "", left: "0" };
    $("orm-weight").value = s.weight; $("orm-reps").value = s.reps; $("orm-left").value = s.left;
    $("orm-name").textContent = LIFTS[lift].plural;
    $("orm-entry").hidden = false;
    update();
  }
  function update() {
    if (!lift) return false;
    var unit = unitNow(), w = $("orm-weight").value, r = $("orm-reps").value, left = Number($("orm-left").value), step = unit === "kg" ? 2.5 : 5;
    saved[lift] = { weight: w, reps: r, left: String(left), max: null, unit: unit };
    var empty = !w.trim() || !r.trim();
    var weight = parse(w), reps = parse(r), error = empty ? "" : check(weight, reps, left, unit);
    $("orm-error").textContent = error;
    $("orm-out").hidden = $("orm-top").hidden = empty || !!error;
    var ok = !empty && !error;
    if (ok) {
      var max = oneRepMax(weight, reps, left);
      saved[lift].max = max;
      $("orm-title").textContent = "Estimated " + LIFTS[lift].name.toLowerCase() + " max";
      $("orm-max").textContent = show(max) + " " + unit;
      $("orm-other").textContent = "About " + (unit === "kg" ? show(max / KG) + " lb" : show(max * KG) + " kg") + ".";
      var bar = unit === "kg" ? 20 : 45; $("orm-pic").hidden = max < bar + step; root.KedgeKit.draw($("orm-pic"), root.KedgeKit.split(roundDown(max, step), bar, unit), unit);
      $("orm-tip").textContent = LIFTS[lift].tip;
      $("orm-step").textContent = step + " " + unit;
      var body = $("orm-table"); body.textContent = "";
      [3, 5, 8, 10, 12].forEach(function (n) {
        var tr = document.createElement("tr");
        [String(n), show(roundDown(weightFor(max, n, 0), step)) + " " + unit, show(roundDown(weightFor(max, n, 2), step)) + " " + unit].forEach(function (t) { tr.appendChild(el("td", t)); });
        body.appendChild(tr);
      });
      var work = roundDown(weightFor(max, 5, 2), step), warm = $("orm-warm"); warm.textContent = "";
      warmUp(lift, work, unit).forEach(function (s, i) {
        warm.appendChild(el("li", (i === 0 && LIFTS[lift].bar ? "Empty bar, " : "") + show(s[0]) + " " + unit + " × " + s[1]));
      });
      var li = el("li", "Then your set: " + show(work) + " " + unit + " × 5"); li.className = "work"; warm.appendChild(li);
    }
    list(unit);
    return ok;
  }
  function list(unit) {
    var box = $("orm-list"), total = 0, big = 0, n = 0; box.textContent = "";
    Object.keys(LIFTS).forEach(function (k) {
      var s = saved[k]; if (!s || !s.max) return;
      var max = s.max;
      n++; if (LIFTS[k].total) { total += max; big++; }
      var li = el("li", LIFTS[k].name + " "); li.appendChild(el("strong", show(max) + " " + unit)); box.appendChild(li);
    });
    $("orm-all").hidden = n < 2;
    $("orm-total").textContent = big === 3 ? "Squat, bench and deadlift total: about " + Math.round(total) + " " + unit + "." : "Add your squat, bench and deadlift to see your total.";
  }
  // Switching units converts what was typed for every lift, so 225 lb becomes 102.1 kg, not 225 kg.
  function convert(unit) {
    Object.keys(saved).forEach(function (k) {
      var s = saved[k], n = parse(s.weight);
      if (s.unit === unit) return;
      if (n > 0) s.weight = show(unit === "kg" ? n * KG : n / KG);
      if (s.max) s.max = unit === "kg" ? s.max * KG : s.max / KG;
      s.unit = unit;
    });
    if (lift) $("orm-weight").value = saved[lift].weight;
  }
  function changed(e) {
    if (!started) { started = true; count("tool-started"); }
    if (e && e.target.name === "orm-unit") convert(e.target.value);
    if (e && e.target.name === "orm-lift") pick(e.target.value);
    var ok = update();
    clearTimeout(timer);
    // Counted once, after typing settles on a valid result.
    if (ok && !completed) timer = setTimeout(function () { completed = true; count("tool-completed"); }, 1000);
  }
  form.addEventListener("input", changed);
  form.addEventListener("submit", function (e) { e.preventDefault(); changed(); });
  // A browser that restores the page may bring a chosen lift back with it.
  var on = form.querySelector('input[name="orm-lift"]:checked');
  if (on) pick(on.value);
})(typeof window !== "undefined" ? window : this);
