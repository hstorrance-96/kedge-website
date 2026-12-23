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

  var api = { parse: parse, check: check, oneRepMax: oneRepMax, weightFor: weightFor, roundDown: roundDown, show: show, KG: KG };
  if (typeof module !== "undefined" && module.exports) { module.exports = api; return; }

  var form = document.getElementById("orm");
  if (!form) return;
  var $ = function (id) { return document.getElementById(id); };
  var started = false, completed = false, timer = null;
  function count(name) { if (root.kedgeCount) root.kedgeCount(name); }

  function update() {
    var unit = form.querySelector('input[name="orm-unit"]:checked').value;
    var weight = parse($("orm-weight").value), reps = parse($("orm-reps").value), left = Number($("orm-left").value);
    var error = check(weight, reps, left, unit);
    $("orm-error").textContent = error;
    $("orm-out").hidden = !!error;
    if (error) return false;
    var max = oneRepMax(weight, reps, left), step = unit === "kg" ? 2.5 : 5;
    $("orm-max").textContent = show(max) + " " + unit;
    $("orm-other").textContent = "about " + (unit === "kg" ? show(max / KG) + " lb" : show(max * KG) + " kg");
    $("orm-step").textContent = step + " " + unit;
    var body = $("orm-table"); body.textContent = "";
    [3, 5, 8, 10, 12].forEach(function (n) {
      var tr = document.createElement("tr");
      [String(n), show(roundDown(weightFor(max, n, 0), step)) + " " + unit, show(roundDown(weightFor(max, n, 2), step)) + " " + unit].forEach(function (t) {
        var td = document.createElement("td"); td.textContent = t; tr.appendChild(td);
      });
      body.appendChild(tr);
    });
    return true;
  }
  function changed() {
    if (!started) { started = true; count("tool-started"); }
    var ok = update();
    clearTimeout(timer);
    // Counted once, after typing settles on a valid result.
    if (ok && !completed) timer = setTimeout(function () { completed = true; count("tool-completed"); }, 1000);
  }
  form.addEventListener("input", changed);
  form.addEventListener("submit", function (e) { e.preventDefault(); changed(); });
  update();
})(typeof window !== "undefined" ? window : this);
