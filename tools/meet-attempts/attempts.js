// Powerlifting attempt picker (kedge.fit/tools/meet-attempts/). Same percentages as KedgeCore's Peaking.attempts and
// inside the coach's training guide: if one changes, change the others. Nothing typed here is sent: only "tool-started" and "tool-completed".
(function (root) {
  "use strict";
  var LB = 0.45359237, STEP = 2.5, MIN = 30, MAX = 600, LIFTS = ["squat", "bench", "deadlift"];
  function down(x) { return Math.floor(x / STEP + 1e-9) * STEP; }
  // kg in, three attempts in kg out: 91%, 96% and 100%. Each is at least one step above the last.
  function pick(max) {
    var a = down(max * 0.91), c = down(max), b = Math.max(Math.min(Math.round(max * 0.96 / STEP + 1e-9) * STEP, c - STEP), a + STEP);
    return [a, b, Math.max(c, b + STEP)];
  }
  function parse(text) {
    var t = String(text).trim().replace(/^(\d+),(\d{1,2})$/, "$1.$2");
    return /^(\d+\.?\d*|\.\d+)$/.test(t) ? Number(t) : NaN;
  }
  var api = { pick: pick, parse: parse, LB: LB };
  if (typeof module !== "undefined" && module.exports) { module.exports = api; return; }

  var form = document.getElementById("ma"); if (!form) return;
  var $ = function (id) { return document.getElementById(id); }, started = false, completed = false, timer = null, unit = "lb";
  function count(name) { if (root.kedgeCount) root.kedgeCount(name); }
  function show(n) { return String(Math.round(n * 100) / 100); }
  function row(name, kgs) {
    var tr = document.createElement("tr"), h = document.createElement("td"); h.textContent = name; tr.appendChild(h);
    kgs.forEach(function (k) {
      var td = document.createElement("td"), s = document.createElement("small");
      var b = document.createElement("span"); b.className = "load"; b.textContent = show(k); td.appendChild(b);
      s.textContent = Math.round(k / LB) + " lb"; td.appendChild(s); tr.appendChild(td);
      if (name !== "Total") td.appendChild(root.KedgeKit.bar(root.KedgeKit.split(k, 25, "kg"), "kg", true));
    });
    $("ma-rows").appendChild(tr);
  }
  function update() {
    var error = "", sets = [], blank = 0;
    LIFTS.forEach(function (l) {
      var text = $("ma-" + l).value.trim(); if (!text) { blank++; return; }
      var kg = parse(text) * (unit === "lb" ? LB : 1);
      if (!isFinite(kg)) error = "Use numbers only.";
      else if (kg < MIN) error = "Enter at least " + (unit === "lb" ? "67 lb" : "30 kg") + ". The empty bar with collars is 25 kg.";
      else if (kg > MAX) error = "Enter a weight up to " + (unit === "lb" ? "1,320 lb" : "600 kg") + ".";
      else sets.push([l.charAt(0).toUpperCase() + l.slice(1), pick(kg)]);
    });
    if (!error && blank === 3) error = "Enter at least one lift.";
    $("ma-error").textContent = error; $("ma-out").hidden = !!error;
    if (error) return false;
    $("ma-rows").textContent = ""; sets.forEach(function (s) { row(s[0], s[1]); });
    if (sets.length === 3) row("Total", [0, 1, 2].map(function (i) { return sets.reduce(function (t, s) { return t + s[1][i]; }, 0); }));
    return true;
  }
  function changed(e) {
    if (!started) { started = true; count("tool-started"); }
    if (e && e.target.name === "ma-unit" && e.target.value !== unit) {
      unit = e.target.value;
      LIFTS.forEach(function (l) {
        var w = parse($("ma-" + l).value), step = unit === "kg" ? 2.5 : 5;
        if (w > 0) $("ma-" + l).value = show(Math.round((unit === "kg" ? w * LB : w / LB) / step) * step);
      });
    }
    var ok = update(); clearTimeout(timer);
    if (ok && !completed) timer = setTimeout(function () { completed = true; count("tool-completed"); }, 1000);
  }
  form.addEventListener("input", changed);
  form.addEventListener("submit", function (e) { e.preventDefault(); changed(); });
  var on = form.querySelector('input[name="ma-unit"]:checked'); if (on) unit = on.value;
  update();
})(typeof window !== "undefined" ? window : this);
