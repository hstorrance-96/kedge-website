// Kedge workout generator: days, equipment, minutes, experience and goal in; a week of lifting out. No AI and nothing sent
// anywhere: the same answers always give the same plan. Set ranges, set credit and minutes come from the workout analyzer
// (which matches the app), and every plan is run through its 7 checks. Tests: src/tests/generator.test.js.
(function (root) {
  "use strict";
  var api = typeof module !== "undefined" && module.exports ? require("../workout-analyzer/analyzer.js") : root.kedgeRoutine;
  if (!api) return;

  // MARK: Exercises, best first, by the job they do. The first one is the pick; the rest are swaps.
  var POOL = {
    gym: {
      squat: ["Barbell squat", "Leg press", "Hack squat", "Goblet squat", "Front squat"], lunge: ["Bulgarian split squat", "Walking lunge", "Step-up"],
      floor: ["Deadlift", "Trap bar deadlift", "Dumbbell deadlift"], hinge: ["Romanian deadlift", "Dumbbell Romanian deadlift"],
      legcurl: ["Leg curl", "Stability ball leg curl"], quadiso: ["Leg extension"],
      flat: ["Bench press", "Dumbbell bench press", "Machine chest press", "Push-up"], incline: ["Incline dumbbell press", "Incline barbell bench"], fly: ["Cable fly", "Machine fly"],
      overhead: ["Overhead press", "Dumbbell shoulder press", "Machine shoulder press"], side: ["Lateral raise", "Cable lateral raise"], rear: ["Face pull", "Rear delt fly"],
      row: ["Seated cable row", "Chest-supported row", "One-arm dumbbell row", "Barbell row"], pulldown: ["Lat pulldown", "Pull-up", "Chin-up"],
      curl: ["Dumbbell curl", "Hammer curl", "Preacher curl"], triceps: ["Triceps pushdown", "Dumbbell overhead extension", "Skull crusher"],
      calves: ["Standing calf raise", "Seated calf raise"], core: ["Cable crunch", "Plank", "Hanging knee raise", "Dead bug"]
    },
    barbell: {
      squat: ["Barbell squat", "Goblet squat", "Front squat"], lunge: ["Bulgarian split squat", "Dumbbell reverse lunge", "Step-up"],
      floor: ["Deadlift", "Dumbbell deadlift"], hinge: ["Romanian deadlift", "Dumbbell Romanian deadlift"], legcurl: ["Sliding leg curl", "Dumbbell leg curl"],
      flat: ["Bench press", "Dumbbell bench press", "Push-up"], incline: ["Incline dumbbell press", "Incline barbell bench"], fly: ["Dumbbell fly"],
      overhead: ["Overhead press", "Dumbbell shoulder press", "Arnold press"], side: ["Lateral raise", "Leaning lateral raise"], rear: ["Rear delt fly"],
      row: ["One-arm dumbbell row", "Chest-supported dumbbell row", "Barbell row"], pulldown: ["Pull-up", "Chin-up", "Dumbbell pullover"],
      curl: ["Dumbbell curl", "Hammer curl", "Barbell curl"], triceps: ["Dumbbell overhead extension", "Skull crusher"],
      calves: ["Standing calf raise", "Single-leg calf raise"], core: ["Plank", "Dead bug", "Ab wheel rollout"]
    },
    dumbbell: {
      squat: ["Goblet squat", "Dumbbell front squat"], lunge: ["Bulgarian split squat", "Dumbbell reverse lunge", "Step-up"],
      floor: ["Dumbbell deadlift"], hinge: ["Dumbbell Romanian deadlift", "Single-leg Romanian deadlift"], legcurl: ["Dumbbell leg curl", "Sliding leg curl"],
      flat: ["Dumbbell bench press", "Dumbbell floor press", "Push-up"], incline: ["Incline dumbbell press", "Low-incline dumbbell press"], fly: ["Dumbbell fly"],
      overhead: ["Dumbbell shoulder press", "Arnold press"], side: ["Lateral raise", "Leaning lateral raise"], rear: ["Rear delt fly"],
      row: ["One-arm dumbbell row", "Chest-supported dumbbell row"], pulldown: ["Dumbbell pullover", "Pull-up"],
      curl: ["Dumbbell curl", "Hammer curl"], triceps: ["Dumbbell overhead extension", "Dumbbell skull crusher"],
      calves: ["Standing calf raise", "Single-leg calf raise"], core: ["Plank", "Dead bug", "Side plank"]
    },
    none: {
      squat: ["Bodyweight squat", "Slow bodyweight squat"], lunge: ["Bulgarian split squat", "Reverse lunge", "Step-up"],
      floor: ["Single-leg hip thrust", "Glute bridge"], hinge: ["Single-leg Romanian deadlift"], legcurl: ["Sliding leg curl"],
      flat: ["Push-up", "Slow push-up", "Knee push-up"], incline: ["Feet-raised push-up", "Push-up"],
      overhead: ["Pike push-up"], row: ["Door towel row", "Inverted row", "Pull-up"], pulldown: ["Door towel row", "Inverted row", "Pull-up"],
      calves: ["Single-leg calf raise", "Standing calf raise"], core: ["Plank", "Dead bug", "Side plank"]
    }
  };
  var HOW = { "Door towel row": "Set it up safely: see How to run it", "Inverted row": "Under a low bar that can't move, or rings hung from something solid",
    "Pull-up": "Needs a bar. Use a band if you can't do 4", "Chin-up": "Needs a bar. Use a band if you can't do 4",
    "Sliding leg curl": "On your back, heels on a towel or sliders", "Dumbbell leg curl": "Face down, dumbbell between your feet. Start light, and have someone place it if you can", "Feet-raised push-up": "Feet on a step or chair against a wall",
    "Pike push-up": "Hips high, head toward the floor", "Bulgarian split squat": "Back foot on a bench or a sturdy chair against a wall. Count each leg", "Dumbbell pullover": "Start light, both hands on the dumbbell" };

  // MARK: The week. Jobs in order of what matters most; "*" is a day's main lift. weekday 1 = Monday.
  var FULL = "Full body ", WEEK = {
    2: [[1, FULL + "A", "squat* flat* row hinge side calves core curl triceps"], [4, FULL + "B", "floor* incline pulldown lunge overhead core calves triceps curl side rear"]],
    3: [[1, FULL + "A", "squat* flat* row legcurl side core curl calves triceps"], [3, FULL + "B", "floor* overhead* pulldown lunge fly triceps core calves"], [5, FULL + "C", "squat* incline row hinge side curl calves core triceps rear"]],
    4: [[1, "Upper A", "flat* row overhead pulldown side curl triceps rear"], [2, "Lower A", "squat* hinge lunge calves core legcurl"],
      [4, "Upper B", "overhead* pulldown incline row side triceps curl rear fly"], [5, "Lower B", "floor* squat legcurl calves core quadiso lunge"]],
    5: [[1, "Upper", "flat* row pulldown overhead side curl triceps rear"], [2, "Lower", "floor* squat legcurl calves core quadiso lunge"],
      [4, "Push", "overhead* incline side triceps fly"], [5, "Pull", "pulldown row curl rear core"], [6, "Legs", "squat* hinge lunge calves core legcurl"]],
    6: [[1, "Push A", "flat* overhead side triceps fly"], [2, "Pull A", "row pulldown curl rear core"], [3, "Legs A", "squat* hinge lunge calves core legcurl"],
      [4, "Push B", "overhead* incline side triceps fly"], [5, "Pull B", "pulldown row curl rear core"], [6, "Legs B", "floor* squat legcurl calves core quadiso"]]
  };
  // With no equipment there's too little for separate push and pull days, so more days alternate upper and lower.
  var BARE = { up: "flat overhead row core", up2: "overhead incline row core", low: "squat lunge hinge calves legcurl core", low2: "floor lunge squat legcurl calves core" };
  var NONE = { 5: [[1, "Upper A", BARE.up], [2, "Lower A", BARE.low], [3, "Upper B", BARE.up2], [5, "Lower B", BARE.low2], [6, "Upper C", BARE.up]],
    6: [[1, "Upper A", BARE.up], [2, "Lower A", BARE.low], [3, "Upper B", BARE.up2], [4, "Lower B", BARE.low2], [5, "Upper C", BARE.up], [6, "Lower C", BARE.low]] };
  var DAY = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"], SPLIT = { 2: "full body", 3: "full body", 4: "upper/lower", 5: "upper/lower and push/pull/legs", 6: "push/pull/legs" };
  var MOST = { 30: 5, 45: 6, 60: 8, 75: 9 }, ISO = ["side", "rear", "curl", "triceps", "fly", "legcurl", "quadiso", "calves", "backiso"];

  var BIG = ["chest", "back", "quads", "hamstrings"];   // when time is short, these come first

  function reps(e, o) {
    if (/plank/i.test(e.name)) return "20-45 sec";
    if (/dead bug/i.test(e.name)) return "8-12";
    if (o.gear === "none" || /push-up|pull-up|chin-up|inverted|towel|sliding/i.test(e.name)) return e.kind === "calves" || e.kind === "squat" ? "12-25" : /pull-up|chin-up/i.test(e.name) ? "4-10" : "6-20";
    if (e.main) return o.goal === "strength" ? (o.level === "new" ? "5-6" : "3-5") : (o.level === "new" ? "6-10" : "6-8");
    if (e.kind === "core") return "10-15";
    if (ISO.indexOf(e.kind) >= 0) return "10-15";
    return o.goal === "strength" ? "6-10" : "8-12";
  }
  function rest(e, o) { return e.main ? (o.goal === "strength" ? "3 min" : "2-3 min") : ISO.indexOf(e.kind) >= 0 || e.kind === "core" ? "60-90 sec" : "2 min"; }

  function exercise(name, job, star, o) {
    var e = { name: name, job: job, star: star, kind: api.kindOf(name), sets: 0, range: true, how: HOW[name] || "" };
    e.main = api.isMain(name, e.kind); e.reps = reps(e, o); e.rest = rest(e, o); return e;
  }
  // The next exercise for a job: a main lift only where the day has room for one, and not one that's already in the day.
  function choose(o, job, star, day, seen) {
    var all = (POOL[o.gear][job] || []).filter(function (n) { return !day.exercises.some(function (e) { return e.name === n; }); });
    // With no equipment, only count on a door for pulling. A low bar or pull-up bar is a swap.
    if (o.gear === "none" && (job === "row" || job === "pulldown")) all = all.filter(function (n) { return n === "Door towel row"; });
    // Nobody new starts on pull-ups, and dumbbells don't come with a bar. Both can still swap to them.
    if (o.level === "new" || o.gear === "dumbbell") { var easy = all.filter(function (n) { return !/pull-up|chin-up/i.test(n); }); if (easy.length) all = easy; }
    var fit = all.filter(function (n) { return api.isMain(n, api.kindOf(n)) === star; }); if (fit.length) all = fit;
    return all.length ? exercise(all[star ? 0 : (seen[job] || 0) % Math.min(2, all.length)], job, star, o) : null;
  }

  function make(o) {
    var days = (o.gear === "none" && NONE[o.days] || WEEK[o.days]).map(function (d) {
      return { title: d[1], weekdays: [d[0]], times: 1, exercises: [], jobs: d[2].split(" ").map(function (j) { return { job: j.replace("*", ""), star: j.slice(-1) === "*" }; }) };
    });
    var seen = {}, goalLow = {}, cap = {}, most = MOST[o.minutes];
    api.MUSCLES.forEach(function (m) {
      var r = api.range(m[0], o.level, "muscle"), s = api.range(m[0], o.level, o.goal);
      goalLow[m[0]] = o.goal === "strength" ? Math.max(s[0], r[0] * 0.6) : r[0]; cap[m[0]] = r[1];
    });
    function fits(d, extra) { return api.minutes(d.exercises) + extra <= o.minutes + 2; }
    function cost(e, n) { return (e.main ? (e.sets ? 0 : 4) + n * 3.5 : n * 2.25); }
    // First, what every version of the day has.
    days.forEach(function (d) {
      var mains = 0;
      d.jobs.forEach(function (j, i) {
        if (i >= 4) return;
        var star = j.star && mains < (o.minutes <= (o.goal === "strength" ? 30 : 45) ? 1 : 2), e = choose(o, j.job, star, d, seen); if (!e) return;
        var n = e.main && (o.goal === "strength" || o.minutes > 30) ? 3 : 2;
        if (!fits(d, cost(e, n))) return;
        var c = credit(e), sum = {}; days.forEach(function (x) { var y = api.dayCredit(x); Object.keys(y).forEach(function (m) { sum[m] = (sum[m] || 0) + y[m]; }); });
        if (Object.keys(c).some(function (m) { return (sum[m] || 0) + c[m] * n > cap[m]; })) return;
        if (e.main) mains++;
        e.sets = n; d.exercises.push(e); j.used = true; if (!e.main) seen[j.job] = (seen[j.job] || 0) + 1;
      });
    });
    // Then one step at a time, whatever fills the biggest gap for the minutes it takes.
    function credit(e) { return (api.KINDS[e.kind] || { credit: {} }).credit; }
    for (var turn = 0; turn < 200; turn++) {
      var have = {}, best = null, score = 0;
      days.forEach(function (d) { var c = api.dayCredit(d); Object.keys(c).forEach(function (m) { have[m] = (have[m] || 0) + c[m]; }); });
      var value = function (d, e, n) {
        var c = credit(e), today = api.dayCredit(d), v = 0, ok = true;
        Object.keys(c).forEach(function (m) {
          var now = have[m] || 0, want = goalLow[m] || 0; if (now + c[m] * n > cap[m] || (today[m] || 0) + c[m] * n > 10) ok = false;
          if (want > now) v += Math.min(want - now, c[m] * n) / want * (BIG.indexOf(m) >= 0 ? 1.6 : 1);
        });
        return ok ? v / cost(e, n) : 0;
      };
      days.forEach(function (d) {
        d.exercises.forEach(function (e) {
          if (e.sets >= (e.main ? (o.goal === "strength" ? 5 : 4) : 4) || !fits(d, cost(e, 1))) return;
          var v = value(d, e, 1) * (e.sets >= 3 ? 0.8 : 1); if (v > score + 1e-9) { score = v; best = function () { e.sets++; }; }
        });
        if (d.exercises.length >= most) return;
        d.jobs.forEach(function (j, i) {
          if (j.used) return; var e = choose(o, j.job, false, d, seen); if (!e || !fits(d, cost(e, 2))) return;
          var v = value(d, e, 2) * (1.15 - i * 0.02); if (v > score + 1e-9) { score = v; best = function () { e.sets = 2; d.exercises.push(e); j.used = true; seen[j.job] = (seen[j.job] || 0) + 1; }; }
        });
      });
      if (!best) break; best();
    }
    days.forEach(function (d) {   // big lifts first, small ones after, core last
      function rank(e) { return e.main ? 0 : e.kind === "core" ? 3 : ISO.indexOf(e.kind) >= 0 ? 2 : 1; }
      d.exercises = d.exercises.map(function (e, i) { return [e, i]; }).sort(function (a, b) { return rank(a[0]) - rank(b[0]) || a[1] - b[1]; }).map(function (x) { return x[0]; });
    });
    return { options: o, days: days, split: o.gear === "none" && o.days > 4 ? SPLIT[4] : SPLIT[o.days] };
  }

  var RULE = "When you get the top number of reps on every set, go up by the smallest weight you can next time.", BODY = "When you get the top number of reps on every set, slow the way down or pick a harder version. Until then, add reps.";
  function rule(o) { return o.gear === "none" ? BODY : RULE; }
  function text(plan) {
    return plan.days.map(function (d) {
      return DAY[d.weekdays[0]] + ": " + d.title + "\n" + d.exercises.map(function (e) { return e.name + " " + e.sets + "x" + e.reps + " (rest " + e.rest + ")"; }).join("\n");
    }).join("\n\n") + "\n\n" + rule(plan.options);
  }
  function check(plan) {
    return api.analyze({ days: plan.days, text: rule(plan.options), moreWeeks: true }, { level: plan.options.level, goal: plan.options.goal });
  }
  function short(r) { return r.muscles.filter(function (m) { return m.state === "low" || m.state === "gap"; }); }
  // What this week can't cover, and the smallest change that would help.
  function advice(plan) {
    var o = plan.options, now = short(check(plan)), best = null; if (!now.length) return null;
    [["minutes", 45], ["minutes", 60], ["minutes", 75], ["days", o.days + 1], ["days", o.days + 2]].forEach(function (c) {
      if (c[1] <= o[c[0]] || (c[0] === "days" && c[1] > 6)) return;
      var p = {}; Object.keys(o).forEach(function (k) { p[k] = o[k]; }); p[c[0]] = c[1];
      var left = short(check(make(p))).length; if (left < now.length && (!best || left < best.left)) best = { left: left, key: c[0], value: c[1] };
    });
    return { muscles: now, change: best };
  }
  function swap(plan, d, e) {
    var pool = POOL[plan.options.gear][e.job], day = plan.days[d], at = pool.indexOf(e.name);
    for (var i = 1; i < pool.length; i++) {
      var n = pool[(at + i) % pool.length]; if (day.exercises.some(function (x) { return x.name === n; })) continue;
      var x = exercise(n, e.job, e.star, plan.options); x.sets = e.sets; day.exercises[day.exercises.indexOf(e)] = x; return x;
    }
    return null;
  }
  var out = { make: make, check: check, text: text, advice: advice, swap: swap, rule: rule, POOL: POOL, HOW: HOW };
  if (typeof module !== "undefined" && module.exports) { module.exports = out; return; }
  // MARK: The page. The plan shows right away and changes as they tap.
  var form = document.getElementById("wg"); if (!form) return;
  var $ = function (id) { return document.getElementById(id); }, plan = null, started = false, KEYS = ["days", "gear", "minutes", "level", "goal"];
  function count(name) { if (root.kedgeCount) root.kedgeCount(name); }
  function start() { if (!started) { started = true; count("tool-started"); count("tool-completed"); } }
  function el(tag, cls, t) { var e = document.createElement(tag); if (cls) e.className = cls; if (t !== undefined) e.textContent = t; return e; }
  function picked(k) { return form.querySelector('input[name="wg-' + k + '"]:checked').value; }
  function answers() { return { days: +picked("days"), gear: picked("gear"), minutes: +picked("minutes"), level: picked("level"), goal: picked("goal") }; }
  function low(s) { return s.charAt(0).toLowerCase() + s.slice(1); }
  function show() {
    var o = plan.options, r = check(plan), mins = plan.days.map(function (d) { return Math.max(5, Math.round(api.minutes(d.exercises) / 5) * 5); }), a = Math.min.apply(null, mins), b = Math.max.apply(null, mins);
    $("wg-head").textContent = "Your " + o.days + "-day plan";
    $("wg-sub").textContent = plan.split.charAt(0).toUpperCase() + plan.split.slice(1) + ", " + (a === b ? "about " + a : a + " to " + b) + " minutes a workout. Move the days if you like, but keep the order and the rest days between them.";
    var box = $("wg-days"); box.textContent = "";
    plan.days.forEach(function (d, i) {
      var sec = el("div", "wg-day"), h = el("h3", "", DAY[d.weekdays[0]] + ": " + d.title), ul = el("ul"); h.appendChild(el("small", "", "About " + mins[i] + " min")); sec.appendChild(h);
      d.exercises.forEach(function (e) {
        var li = el("li"), name = el("span", "wg-name", e.name), b = el("button", "wg-swap", "Swap");
        if (e.how) name.appendChild(el("small", "", e.how));
        b.type = "button"; b.setAttribute("aria-label", "Swap " + e.name + " for something else");
        b.hidden = POOL[o.gear][e.job].filter(function (n) { return n === e.name || !d.exercises.some(function (x) { return x.name === n; }); }).length < 2;
        b.addEventListener("click", function () { start(); var at = d.exercises.indexOf(e), x = swap(plan, i, e); if (!x) return; show(); var again = $("wg-days").querySelectorAll(".wg-day")[i].querySelectorAll(".wg-swap")[at]; if (again) again.focus(); $("wg-live").textContent = "Swapped in " + x.name + "."; });
        li.appendChild(name); li.appendChild(el("span", "load", e.sets + " × " + e.reps)); li.appendChild(el("span", "wg-rest", "Rest " + e.rest)); li.appendChild(b); ul.appendChild(li);
      });
      sec.appendChild(ul); box.appendChild(sec);
    });
    $("wg-rule").textContent = rule(o); $("wg-door").hidden = o.gear !== "none"; $("wg-bar").hidden = o.gear !== "gym" && o.gear !== "barbell";
    // Does it add up?
    var lows = short(r), adv = advice(plan), note = "", big = ["chest", "back", "quads", "hamstrings"], side = o.gear === "none" && lows.some(function (m) { return m.id === "sideShoulders"; });
    var others = lows.filter(function (m) { return !(side && m.id === "sideShoulders"); });
    if (others.length) {
      note = "This much time won't cover everything. " + (others.length > 5 ? "Most muscles get less than we'd like" : api.list(others.map(function (m, i) { return i ? low(m.name) : m.name; })) + (others.length === 1 && /^(chest|back|core)$/.test(others[0].id) ? " gets" : " get") + " less than we'd like") + ". ";
      if (adv && adv.change) note += (adv.change.key === "minutes" ? adv.change.value + " minutes a workout" : adv.change.value + " days a week") + (adv.change.left <= (side ? 1 : 0) ? " would fix that." : " would help.") + " It's still a good week if this is the time you have.";
      else note += "It's still a good week.";
    } else note = "Every muscle gets about enough sets for your level.";
    if (side) note += " Side shoulders are hard to train with no equipment. A light pair of dumbbells or a band fixes that.";
    $("wg-note").textContent = note;
    var top = Math.max.apply(null, r.muscles.map(function (m) { return Math.max(m.sets, m.low + 2); })) * 1.05, bars = $("wg-bars"); bars.textContent = "";
    r.muscles.forEach(function (m) {
      var li = el("li", m.state === "low" || m.state === "gap" ? "wa-low" : ""), t = el("div", "wa-track"), f = el("b"); f.style.width = m.sets / top * 100 + "%"; t.appendChild(f);
      li.appendChild(el("span", "wa-name", m.name)); li.appendChild(el("span", "wa-num", String(Math.round(m.sets * 10) / 10))); li.appendChild(t); bars.appendChild(li);
    });
    try { history.replaceState(null, "", "#" + KEYS.map(function (k) { return k + "=" + o[k]; }).join("&")); } catch (e) { /* a preview frame */ }
  }
  function build() { plan = make(answers()); show(); }
  (location.hash || "").slice(1).split("&").forEach(function (p) {   // a shared link opens the same plan
    var kv = p.split("="); if (KEYS.indexOf(kv[0]) < 0 || !/^[a-z0-9]+$/.test(kv[1] || "")) return;
    var i = form.querySelector('input[name="wg-' + kv[0] + '"][value="' + kv[1] + '"]'); if (i) i.checked = true;
  });
  form.addEventListener("submit", function (e) { e.preventDefault(); });
  form.addEventListener("change", function () { start(); build(); $("wg-live").textContent = "Plan updated."; });
  $("wg-copy").addEventListener("click", function () {
    start(); var b = $("wg-copy"), t = text(plan) + (plan.options.gear === "none" ? "\n\n" + $("wg-door").textContent : "") + "\n\nMade with the Kedge workout generator: https://kedge.fit/tools/workout-generator/";
    function said(ok) { b.textContent = ok ? "Copied" : "Couldn't copy"; setTimeout(function () { b.textContent = "Copy plan"; }, 2000); }
    function old() { var a = el("textarea"); a.value = t; a.style.position = "fixed"; a.style.opacity = "0"; document.body.appendChild(a); a.select(); var ok = false; try { ok = document.execCommand("copy"); } catch (e) { /* no */ } a.remove(); said(ok); }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(function () { said(true); }, old); else old();
  });
  $("wg-print").addEventListener("click", function () { start(); window.print(); });
  $("wg-out").hidden = false; build();
})(typeof window !== "undefined" ? window : this);
