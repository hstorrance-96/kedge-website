// "Where do I rank?" (kedge.fit/tools/strength-rank/). Looks a lift up in ranks.js, which src/stats/strength_ranks.py makes from
// public meet results. Nothing typed here is sent: only "tool-started" and "tool-completed".
(function (root) {
  "use strict";
  var LB = 0.45359237, LIFTS = ["squat", "bench", "deadlift"], P = [1];
  for (var i = 5; i < 100; i += 5) P.push(i);
  P.push(99);
  function parse(text) {
    var t = String(text).trim().replace(/^(\d+),(\d{1,2})$/, "$1.$2");
    return /^(\d+\.?\d*|\.\d+)$/.test(t) ? Number(t) : NaN;
  }
  // The row for a body weight: a blend of the two nearest 5 kg rows, or the end row when the weight is past it.
  function row(rows, bw) {
    var last = rows.length - 1, j = 0;
    if (bw <= rows[0][0]) return { q: rows[0].slice(2), n: rows[0][1], edge: bw < rows[0][0] - 5 ? "light" : "" };
    if (bw >= rows[last][0]) return { q: rows[last].slice(2), n: rows[last][1], edge: bw >= rows[last][0] + 5 ? "heavy" : "" };
    while (rows[j + 1][0] <= bw) j++;
    var a = rows[j], b = rows[j + 1], t = (bw - a[0]) / (b[0] - a[0]);
    return { q: [2, 3, 4].map(function (k) { return a[k].map(function (x, m) { return x + (b[k][m] - x) * t; }); }), n: (t < 0.5 ? a : b)[1], edge: "" };
  }
  // Percent of lifters in the row who lifted less, 0 (below the 1st) to 100 (above the 99th).
  function percent(q, kg) {
    if (kg < q[0]) return 0;
    if (kg >= q[q.length - 1]) return 100;
    var j = 0; while (q[j + 1] <= kg) j++;
    return P[j] + (P[j + 1] - P[j]) * (kg - q[j]) / (q[j + 1] - q[j]);
  }
  function words(p) { return p < 1 ? "Under 1%" : p > 99 ? "Over 99%" : Math.round(p) + "%"; }
  var api = { row: row, percent: percent, words: words, parse: parse, LB: LB };
  if (typeof module !== "undefined" && module.exports) { module.exports = api; return; }

  var form = document.getElementById("sr"), data = root.KEDGE_RANKS; if (!form || !data) return;
  var $ = function (id) { return document.getElementById(id); }, started = false, completed = false, timer = null, unit = "lb";
  function count(name) { if (root.kedgeCount) root.kedgeCount(name); }
  function show(kg) { return Math.round(unit === "lb" ? kg / LB : kg) + " " + unit; }
  function read(id) { var t = $("sr-" + id).value.trim(); return t ? parse(t) * (unit === "lb" ? LB : 1) : null; }
  function update() {
    var sex = form.querySelector('input[name="sr-sex"]:checked').value, bw = read("weight"), error = "", got = [];
    LIFTS.forEach(function (l, i) { var kg = read(l); if (kg !== null) got.push([l, i, kg]); });
    if (bw !== null && isNaN(bw) || got.some(function (g) { return isNaN(g[2]); })) error = "Use numbers only.";
    else if (bw === null) error = "Enter your body weight.";
    else if (bw < 30 || bw > 300) error = "Check your body weight and the unit.";
    else if (!got.length) error = "Enter at least one lift.";
    else if (got.some(function (g) { return g[2] <= 0 || g[2] > 600; })) error = "Check your lifts and the unit.";
    $("sr-error").textContent = error; $("sr-out").hidden = !!error;
    if (error) return false;
    var r = row(data[sex][$("sr-age").value], bw); $("sr-rows").textContent = "";
    got.forEach(function (g) {
      var box = document.createElement("div"), left = document.createElement("div"), q = r.q[g[1]], p = percent(q, g[2]), name = g[0].charAt(0).toUpperCase() + g[0].slice(1);
      [["hint", name + ": stronger than"], ["say", words(p)], ["sub", "The middle lifter does " + show(q[10]) + "."]].forEach(function (t) {
        var e = document.createElement("p"); e.className = t[0]; e.style.margin = "0"; e.textContent = t[1]; left.appendChild(e);
      });
      box.className = "hill"; box.appendChild(left); box.appendChild(root.KedgeKit.hill(q, g[2], "You, " + show(g[2]), "Middle")); $("sr-rows").appendChild(box);
    });
    $("sr-note").textContent = "Compared with " + r.n.toLocaleString("en-US") + " " + (sex === "M" ? "men" : "women") + " your age and " +
      (r.edge ? "in the " + (r.edge === "light" ? "lightest" : "heaviest") + " group we have enough results for, so read it loosely." : "about your weight who entered a meet.") +
      " Most people who lift never do that, so this is a tough crowd.";
    return true;
  }
  function changed(e) {
    if (!started) { started = true; count("tool-started"); }
    if (e && e.target.name === "sr-unit" && e.target.value !== unit) {
      unit = e.target.value;
      LIFTS.concat("weight").forEach(function (l) {
        var w = parse($("sr-" + l).value), step = l === "weight" ? 1 : unit === "kg" ? 2.5 : 5;
        if (w > 0) $("sr-" + l).value = String(Math.round((unit === "kg" ? w * LB : w / LB) / step) * step);
      });
    }
    var ok = update(); clearTimeout(timer);
    if (ok && !completed) timer = setTimeout(function () { completed = true; count("tool-completed"); }, 1000);
  }
  form.addEventListener("input", changed);
  form.addEventListener("submit", function (e) { e.preventDefault(); changed(); });
  var on = form.querySelector('input[name="sr-unit"]:checked'); if (on) unit = on.value;
  update();
})(typeof window !== "undefined" ? window : this);
