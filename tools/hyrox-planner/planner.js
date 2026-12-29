// Hyrox time planner (kedge.fit/tools/hyrox-planner/). Plain arithmetic on what the person types; no race results in it.
// Nothing typed here is sent: only "tool-started" and "tool-completed".
(function (root) {
  "use strict";
  var MILE = 1.609344, FAST = 150, MAXPACE = 900;
  // Seconds. "6:00", "1:30:00" or plain minutes. With hours set, "1:30" means 1 h 30 min unless the first part is over 9.
  function parse(text, hours) {
    var t = String(text).trim(), p;
    if (/^\d+(\.\d+)?$/.test(t)) return Number(t) * 60;
    if (!/^\d+(:[0-5]\d){1,2}$/.test(t)) return NaN;
    p = t.split(":").map(Number);
    if (p.length === 3) return p[0] * 3600 + p[1] * 60 + p[2];
    return hours && p[0] <= 9 ? p[0] * 3600 + p[1] * 60 : p[0] * 60 + p[1];
  }
  function show(sec) {
    var s = Math.round(sec), h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), two = function (n) { return (n < 10 ? "0" : "") + n; };
    return h ? h + ":" + two(m) + ":" + two(s % 60) : m + ":" + two(s % 60);
  }
  // Eight 1 km runs, slowing by the same amount each time, so run 8 is (1 + fade) times run 1. They total first * (8 + 4 * fade).
  function runs(first, fade) { var r = []; for (var i = 0; i < 8; i++) r.push(first * (1 + fade * i / 7)); return r; }
  function firstFor(goal, fixed, fade) { return (goal - fixed) / (8 + 4 * fade); }
  function plan(first, fade, stations, between) {
    var clock = 0, rows = runs(first, fade).map(function (r, i) { clock += r + stations[i] + between / 8; return [r, stations[i], clock]; });
    return { rows: rows, total: clock, cost: 4 * fade * first };
  }
  var api = { parse: parse, show: show, runs: runs, firstFor: firstFor, plan: plan, MILE: MILE };
  if (typeof module !== "undefined" && module.exports) { module.exports = api; return; }

  var form = document.getElementById("hx"); if (!form) return;
  var $ = function (id) { return document.getElementById(id); }, started = false, completed = false, timer = null, unit = "km";
  var IDS = ["ski", "push", "pull", "burpee", "row", "carry", "lunge", "wall"], NAMES = ["SkiErg", "Sled push", "Sled pull", "Burpee jumps", "Row", "Farmers carry", "Lunges", "Wall balls"];
  function count(name) { if (root.kedgeCount) root.kedgeCount(name); }
  function per() { return unit === "mi" ? MILE : 1; }
  function update() {
    var goalMode = form.querySelector('input[name="hx-mode"]:checked').value === "goal", fade = Number($("hx-fade").value), error = "", first;
    $("hx-pace-box").hidden = goalMode; $("hx-goal-box").hidden = !goalMode;
    var st = IDS.map(function (i) { return parse($("hx-" + i).value); }), between = parse($("hx-between").value);
    if (st.concat(between).some(isNaN)) error = "Write times like 4:30.";
    else if (st.concat(between).some(function (s) { return s > 1800; })) error = "One of your station times is over 30 minutes. Check it.";
    else if (goalMode) {
      var goal = parse($("hx-goal").value, true), fixed = st.reduce(function (a, b) { return a + b; }, between);
      if (isNaN(goal)) error = "Write your goal like 1:30:00.";
      else {
        first = firstFor(goal, fixed, fade);
        if (first < FAST) error = "Stations and transitions already take " + show(fixed) + ". That goal would need runs faster than 2:30 per km.";
        else if (first > MAXPACE) error = "You'd beat that goal walking. Try a faster one.";
      }
    } else {
      first = parse($("hx-pace").value) / per();
      if (isNaN(first)) error = "Write your pace like 6:00.";
      else if (first < FAST || first > MAXPACE) error = "Check your pace and whether it's per km or per mile.";
    }
    $("hx-error").textContent = error; $("hx-out").hidden = $("hx-top").hidden = !!error;
    if (error) return false;
    var p = plan(first, fade, st, between), pace = function (s) { return show(s * per()) + " per " + (unit === "mi" ? "mile" : "km"); };
    $("hx-label").textContent = goalMode ? "Start your first run at, per " + (unit === "mi" ? "mile" : "km") : "Finish time";
    $("hx-big").textContent = goalMode ? show(first * per()) : show(p.total);
    $("hx-race").textContent = "";
    p.rows.forEach(function (r) { [r[0], r[1]].forEach(function (s, k) { var i = document.createElement("i"); i.style.flexGrow = Math.round(s); if (!k) i.className = "run"; $("hx-race").appendChild(i); }); });
    $("hx-rows").textContent = "";
    p.rows.forEach(function (r, i) {
      var tr = document.createElement("tr");
      [(i + 1) + ".  " + show(r[0]), NAMES[i] + " " + show(r[1]), show(r[2])].forEach(function (t) { var td = document.createElement("td"); td.textContent = t; tr.appendChild(td); });
      $("hx-rows").appendChild(tr);
    });
    $("hx-note").textContent = (goalMode ? "Your last run would be " + pace(p.rows[7][0]) + ". " : "") +
      (fade ? "Slowing down costs you " + show(p.cost) + " over the race. " : "") +
      "Starting 10 seconds per km faster and slowing by the same share saves " + show(10 * (8 + 4 * fade)) + ".";
    return true;
  }
  function changed(e) {
    if (!started) { started = true; count("tool-started"); }
    if (e && e.target.name === "hx-unit" && e.target.value !== unit) {
      var s = parse($("hx-pace").value); unit = e.target.value;
      if (s > 0) $("hx-pace").value = show(Math.round((unit === "mi" ? s * MILE : s / MILE) / 5) * 5);
    }
    var ok = update(); clearTimeout(timer);
    if (ok && !completed) timer = setTimeout(function () { completed = true; count("tool-completed"); }, 1000);
  }
  form.addEventListener("input", changed);
  form.addEventListener("submit", function (e) { e.preventDefault(); changed(); });
  var on = form.querySelector('input[name="hx-unit"]:checked'); if (on) unit = on.value;
  update();
})(typeof window !== "undefined" ? window : this);
