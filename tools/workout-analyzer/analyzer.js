// Workout routine analyzer (kedge.fit/tools/workout-analyzer/). Reads a pasted routine and checks it. Everything runs in
// the browser: the routine is never sent, only "tool-started" and "tool-completed". Set credit, weekly targets and the
// time estimate are the app's own (KedgeCore: WeeklyVolume.swift, SessionFit.swift). If one changes, change the other;
// src/tests/analyzer.test.js checks them against a copy of the app's exercise list.
(function (root) {
  "use strict";
  var MUSCLES = [["chest", "Chest"], ["back", "Back and lats"], ["frontShoulders", "Front shoulders"], ["sideShoulders", "Side shoulders"],
    ["rearShoulders", "Rear shoulders"], ["biceps", "Biceps"], ["triceps", "Triceps"], ["quads", "Quads"], ["hamstrings", "Hamstrings"],
    ["glutes", "Glutes"], ["calves", "Calves"], ["core", "Core"]];
  var NAME = {}; MUSCLES.forEach(function (m) { NAME[m[0]] = m[1]; });
  var PRESS = { chest: 1, frontShoulders: 0.5, triceps: 0.5 }, SQUAT = { quads: 1, glutes: 0.5 };
  // What each kind of exercise trains. `same`: this many in one workout are doing much the same job.
  var KINDS = {
    flat: { label: "Chest press", credit: PRESS, same: 2 }, incline: { label: "Incline press", credit: PRESS, same: 2 },
    fly: { label: "Chest fly", credit: { chest: 1 }, same: 2 },
    overhead: { label: "Overhead press", credit: { frontShoulders: 1, sideShoulders: 0.5, triceps: 0.5 }, same: 2 },
    side: { label: "Side raise", credit: { sideShoulders: 1 }, same: 2 }, front: { label: "Front raise", credit: { frontShoulders: 1 }, same: 2 },
    rear: { label: "Rear shoulder fly or face pull", credit: { rearShoulders: 1 }, same: 2 },
    row: { label: "Row", credit: { back: 1, biceps: 0.5, rearShoulders: 0.5 }, same: 3 },
    pulldown: { label: "Pull-up or pulldown", credit: { back: 1, biceps: 0.5 }, same: 2 },
    backiso: { label: "Shrug or pullover", credit: { back: 1 }, same: 3 },
    curl: { label: "Biceps curl", credit: { biceps: 1 }, same: 3 }, triceps: { label: "Triceps extension or pushdown", credit: { triceps: 1 }, same: 3 },
    squat: { label: "Squat or leg press", credit: SQUAT, same: 3 }, lunge: { label: "Lunge or split squat", credit: SQUAT, same: 2 },
    quadiso: { label: "Leg extension", credit: { quads: 1 }, same: 2 },
    hinge: { label: "Romanian deadlift", credit: { hamstrings: 1, glutes: 0.5 }, same: 2 },
    floor: { label: "Deadlift", credit: { glutes: 1, hamstrings: 0.5 }, same: 2 },
    legcurl: { label: "Leg curl", credit: { hamstrings: 1 }, same: 2 }, glute: { label: "Hip thrust or glute work", credit: { glutes: 1 }, same: 2 },
    calves: { label: "Calf raise", credit: { calves: 1 }, same: 3 }, core: { label: "Abs and core", credit: { core: 1 }, same: 4 },
    olympic: { label: "Olympic lift", credit: { glutes: 1, quads: 0.5, frontShoulders: 0.5 }, same: 3 },
    skip: { label: "Don't count it", credit: {}, same: 99 }
  };
  // First match wins, so the particular comes before the general.
  var RULES = [
    [/adduct|farmer|suitcase carr|\bcarry\b|\bcarries\b|wrist|forearm|grip (?:train|strength|work|crush)|gripper|\bneck\b|external rotation|internal rotation/, "skip"],
    [/leg curl|hamstring curl|ham curl|nordic|glute ham|\bghr\b/, "legcurl"],
    [/leg extension|leg ext\b|knee extension|sissy/, "quadiso"],
    [/copenhagen|plank|dead bug|bird dog|hollow|ab wheel|rollout|crunch|sit up|situp|leg raise|knee raise|toes to bar|russian twist|woodchop|wood chop|pallof|l sit|v up|flutter|mountain climber|oblique|side bend|\babs?\b|\bcore\b/, "core"],
    [/calf|calves/, "calves"],
    [/hip thrust|glute bridge|glute kick|kickback.*glute|donkey kick|hip abduct|abductor|abduction|clamshell|pull through|hip extension/, "glute"],
    [/romanian|\brdls?\b|stiff leg|straight leg deadlift|\bsldl\b|good morning/, "hinge"],
    [/snatch grip deadlift|deadlift snatch grip|snatch deadlift|clean deadlift|clean grip deadlift/, "olympic"],
    [/deadlift|\bdl\b|rack pull|block pull|kettlebell swing|\bswings?\b|back extension|hyperextension|reverse hyper/, "floor"],
    [/face pull|rear delt|rear fly|reverse (?:\w+ )?fly|reverse pec|pull apart|rear raise|rear lateral/, "rear"],
    [/snatch|\bcleans?\b|\bjerk\b|overhead squat/, "olympic"],
    [/lateral raise|side raise|lat raise|side lateral|upright row/, "side"],
    [/front raise|front delt/, "front"],
    [/pullover|straight arm|\bshrugs?\b/, "backiso"],
    [/split squat|lunge|step up|bulgarian|\brfess\b|single leg squat|pistol/, "lunge"],
    [/tricep|pushdown|push down|pressdown|skull ?crusher|kickback|overhead extension|\bjm press|lying extension/, "triceps", /close grip/],
    [/preacher|curl/, "curl"],
    [/squat|leg press|hack|\bpendulum\b/, "squat"],
    [/incline|low to high/, "incline", /curl|row|fly/],
    [/pec deck|pec dec|\bfly(e|es)?\b|\bflies\b|\bflys\b|crossover|cross over/, "fly"],
    [/pulldown|pull down|pull ?up|chin ?up|dead hang|\bpullups\b|lat pull/, "pulldown"],
    [/push press|overhead press|\bohp\b|shoulder press|military|strict press|arnold|pike push|handstand|landmine press|seated press|standing press|z press|viking press/, "overhead"],
    [/\brows?\b|\bpendlay\b/, "row"],
    [/bench|chest press|push ?up|floor press|spoto|pin press|\bdips?\b|decline|board press|\bpress up/, "flat"],
    [/\bpress\b/, "flat"], [/extension/, "triceps"], [/bicep/, "curl"], [/\bpull\b.*\blat|\blats?\b/, "pulldown"]
  ];
  var MAIN = [/^(?:low bar |high bar |back |barbell |front |olympic )*squats?(?: barbell)?$/, /^(?:flat |barbell |competition )*bench(?: press)?(?: barbell)?$/,
    /^(?:barbell |conventional |sumo )*deadlifts?(?: barbell)?$/, /^(?:standing |barbell |strict )*(?:overhead press|ohp|military press|strict press)(?: barbell)?$/, /^(?:barbell shoulder press|shoulder press barbell)$/];

  function clean(s) {
    return (" " + String(s).toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, " ") + " ")
      .replace(/ (?:db|dbs|dumbbells) /g, " dumbbell ").replace(/ (?:bb|barbells) /g, " barbell ").replace(/ kb /g, " kettlebell ")
      .replace(/ squats /g, " squat ").replace(/ presses /g, " press ").replace(/ raises /g, " raise ").replace(/ extensions /g, " extension ")
      .replace(/ rows /g, " row ").replace(/ ups /g, " up ").replace(/ pulldowns /g, " pulldown ").replace(/\s+/g, " ").trim();
  }
  function kindOf(name) {
    var n = clean(name);
    for (var i = 0; i < RULES.length; i++) if (RULES[i][0].test(n) && !(RULES[i][2] && RULES[i][2].test(n))) return RULES[i][1];
    return null;
  }
  function isMain(name, kind) {
    var n = clean(name);
    return MAIN.some(function (r) { return r.test(n); }) || (kind === "olympic" && !/pull|deadlift|balance|overhead|muscle|dip|power jerk|push jerk|push press/.test(n));
  }

  // MARK: Reading the text
  var WEEKDAY = [/\bsun(?:day)?s?\b/i, /\bmon(?:day)?s?\b/i, /\btue(?:s|sday)?s?\b/i, /\bwed(?:s|nesday)?s?\b/i, /\bthu(?:r|rs|rsday)?s?\b/i, /\bfri(?:day)?s?\b/i, /\bsat(?:urday)?s?\b/i];
  var DAYNAME = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  var HEAD = /^(?:push|pull|legs?|upper|lower|full|total|body|chest|back|shoulders?|delts?|arms?|biceps?|triceps?|bis?|tris?|quads?|hams?|hamstrings?|glutes?|calves|core|abs|posterior|anterior|chain|torso|limbs?|and|or|with|day|days|workout|session|training|gym|heavy|light|medium|hypertrophy|strength|power|volume|intensity|focus|focused|dominant|emphasis|routine|split|week|twice|a|b|c|d|e|x|x?\d+x?|one|two|three|four|five|six|per)$/;
  var REP = "\\d{1,3}(?:\\s*(?:-|–|—|to)\\s*\\d{1,3})?";

  function weekdays(s) { var out = []; WEEKDAY.forEach(function (r, i) { if (r.test(s)) out.push(i); }); return out; }
  function headWords(s) {
    var t = s; WEEKDAY.forEach(function (r) { t = t.replace(r, " "); });
    var w = t.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().split(" ").filter(Boolean);
    return w.length <= 9 && w.every(function (x) { return HEAD.test(x); });
  }

  // "4x8-10", "3 sets of 12", "5x5x225", "135x5x3", "10/8/6", "1x5, 3x5+": how many sets, whether the reps are a range,
  // and the text with all that taken out. sets is null when nothing in the line says.
  function readSets(line) {
    var sets = 0, found = false, range = false, rest = line;
    function reps(r) { if (r && /\d\s*(?:-|–|—|to)\s*\d/.test(r)) range = true; }
    rest = rest.replace(/(\d{2,3}(?:\.\d+)?)\s*(?:lbs?|kgs?|#)?\s*[x×*]\s*(\d{1,2})\s*[x×*]\s*(\d{1,2})(?!\d)/gi, function (all, w, r, s) {
      if (+w < 20) return all; found = true; sets += +s; return " ";
    });
    rest = rest.replace(new RegExp("(\\d{1,2})\\s*(?:working |work |hard |total )?sets?\\b\\s*(?:of|x|×|,|:|-|@|for)?\\s*(" + REP + ")?\\s*(?:reps?)?", "gi"), function (all, s, r) {
      found = true; sets += +s; reps(r); return " ";
    });
    rest = rest.replace(new RegExp("(\\d{1,3})\\s*[x×*]\\s*(" + REP + "|amrap|max|failure|f\\b)(?:\\s*[x×*]\\s*\\d+(?:\\.\\d+)?)?\\+?", "gi"), function (all, a, r) {
      var s = +a, n = parseInt(r, 10); found = true; reps(r);
      if (s > 20) s = 1;                       // "135 x 5" is one set at a weight
      else if (s > 8 && n <= 6) s = n;         // "12 x 3": twelve reps, three sets
      sets += s; return " ";
    });
    if (!found) {
      rest = rest.replace(/\b\d{1,2}(?:\s*[\/,]\s*\d{1,2}){1,7}\b/, function (all) { found = true; sets = all.split(/[\/,]/).length; return " "; });
    }
    if (!found) {   // "Bench press   4   8-10", a row copied from a spreadsheet
      var m = rest.match(new RegExp("^(.*?[a-z)][^\\d]*)\\s(\\d{1,2})[\\s|,]+(" + REP + ")\\b(.*)$", "i"));
      if (m && +m[2] <= 10) { found = true; sets = +m[2]; reps(m[3]); rest = m[1] + " " + m[4]; }
    }
    return { sets: found ? Math.min(20, Math.max(1, sets)) : null, range: range, rest: rest };
  }
  function tidy(s) {
    // In a table row, the name is the first cell with words in it.
    if (s.indexOf("|") >= 0) s = s.split("|").filter(function (c) { return /[a-z]{2}/i.test(c); })[0] || "";
    return s.replace(/^[\s\-–—*•·>#|]+/, "").replace(/^(?:\d{1,2}[.)]|[a-h]\d?[.)]|[a-h]\d\b)\s*/i, "").replace(/\(\s*\)|\[\s*\]/g, " ")
      .replace(/@.*$/, "").replace(/\b\d+(?:\.\d+)?\s*(?:lbs?|kgs?|%|sec(?:onds?)?|s|mins?|minutes?|reps?|rpe|rir)\b.*$/i, "").replace(/\b(?:rpe|rir|amrap|each side|each leg|each arm|per side|per leg|per arm|each|reps?|rest|secs?|seconds?|mins?|minutes?)\b.*$/i, "")
      .replace(/\([^)]*$/, "").replace(/[|\t]+/g, " ").replace(/\s+/g, " ").replace(/[\s:,;.\/+–—-]+$/, "").trim();
  }
  // One line can hold several exercises: "Bench 4x8 / Row 4x8", "bench 4x8, incline 3x10, dips 3x12".
  function pieces(line) {
    var out = [], letters = /[a-z]{2}/i;
    line.split(/;|\s\+\s|\s\/\s|\bsuper ?set(?:ted)? with\b|\bss\b/i).forEach(function (p) {
      if (letters.test(p.replace(/\b(?:sets?|reps?|of|amrap|rpe|rir|sec|min|lbs?|kgs?|max|each|per|side|leg|arm|to)\b/gi, "")) || !out.length) out.push(p);
      else out[out.length - 1] += " " + p;
    });
    var all = [];
    out.forEach(function (p) {
      var c = p.split(/,(?!\s*or\b)/), named = c.filter(function (x) { return kindOf(tidy(readSets(x).rest)); });
      if (c.length > 1 && named.length > 1) {
        c.forEach(function (x) { if (kindOf(tidy(readSets(x).rest)) || !all.length) all.push(x); else all[all.length - 1] += "," + x; });
      } else all.push(p);
    });
    return all;
  }

  function parse(text) {
    var days = [], day = null, notes = [], ignored = [], stopped = false, weeks = 0, restSeen = false;
    function open(title, wd, times) { day = { title: title, weekdays: wd || [], times: times || 1, exercises: [], restBefore: restSeen }; restSeen = false; days.push(day); }
    var lines = String(text).slice(0, 20000).split(/\r?\n/);
    // "Day A: squat and bench" is a title when real exercises follow it, and the workout itself when they don't.
    function titleOnly(after, i) {
      if (readSets(after).sets) return false;
      for (var j = i + 1; j < lines.length; j++) if (/[a-z]/i.test(lines[j]) && !/\bsets?\b/i.test(lines[j].replace(/\d+\s*sets?/gi, ""))) return !/^\W*(?:day|workout|session)\s*(?:\d|[a-h]\b)/i.test(lines[j]) && !weekdays(lines[j]).length && !!kindOf(tidy(readSets(lines[j].replace(/\t/g, " | ")).rest));
      return false;
    }
    lines.forEach(function (raw, index) {
      var line = raw.replace(/\*\*|__/g, "").replace(/\t/g, " | ").trim();
      if (!line || stopped || !/[a-z0-9]/i.test(line)) return;
      if (/^\W*week\s*#?\d+\W*$/i.test(line)) { weeks++; if (weeks > 1) stopped = true; return; }
      if (/^\W*(?:exercise|movement|lift)s?\b.*\bsets?\b/i.test(line) && !/\d/.test(line)) return;
      var bare = line.replace(/^[\s\-–—*•#>]+/, "");
      // "Wednesday: rest", "Rest day", "Off". Not "Rest 90 seconds".
      if (/\b(?:rest|off|recovery)\b/i.test(bare) && !/\d\s*(?:s|sec|m|min)/i.test(bare) && !readSets(bare.replace(/^day\s*\d+/i, "")).sets && !kindOf(bare.replace(/rest|off|recovery/gi, "")) && bare.split(/\s+/).length <= 5) { restSeen = true; day = null; return; }
      var cut = bare.match(/^([^:]{2,48}):\s*(.*)$/), head = cut ? cut[1] : bare.replace(/[:\-–—\s]+$/, ""), after = cut ? cut[2] : "";
      if (!cut) { var dash = bare.match(/^((?:day|workout|session)\s*(?:\d+|[a-h])|(?:mon|tues?|wed(?:nes)?|thu(?:rs?)?|fri|sat(?:ur)?|sun)(?:day)?)\s*[-–—|]\s*(.+)$/i); if (dash && !headWords(dash[2])) { head = dash[1]; after = dash[2]; } }
      var wd = weekdays(head), startsDay = /^(?:day|workout|session)\s*(?:\d+|[a-h])\b/i.test(head);
      if ((headWords(head) || wd.length || startsDay) && !readSets(head.replace(/^(?:day|workout|session)\s*\d+/i, "").replace(/\bx\s*[23]\b|\b[23]\s*x\b/gi, "")).sets && (!kindOf(head) || headWords(head) || startsDay || (wd.length && !/\d/.test(head)))) {
        var twice = /\b(?:x\s*2|2\s*x|twice)\b/i.test(bare) && !wd.length;
        // A second header straight after an empty one names the same day ("Day 1" then "Push").
        if (day && !day.exercises.length && !wd.length && !startsDay) { day.title += ", " + head.trim(); if (twice) day.times = 2; }
        else open(head.replace(/^[#\s]+|[*_\s]+$/g, "").trim(), wd, twice ? 2 : 1);
        if (!after || headWords(after) || titleOnly(after, index)) { if (after && after.trim().split(/\s+/).length <= 3) day.title += ", " + after.trim(); return; }
        line = after;
      } else line = bare;
      if (/^\W*(?:warm ?-?up|cool ?-?down|notes?|progression|tempo|rest)\b/i.test(line)) { notes.push(line); return; }
      var got = [];
      pieces(line).forEach(function (p) {
        var s = readSets(p), name = tidy(s.rest), kind = name ? kindOf(name) : null;
        if (!name) return;
        if (!kind && /treadmill|cardio|stretch|foam|\brun\b|running|\bjog|\bbike|cycling|\bwalk|elliptical|stair|rower|rowing|swim|yoga|mobility|jump rope|sprint|hiit|conditioning/i.test(name)) { ignored.push(name); return; }
        if (!s.sets && (!kind || name.split(" ").length > 7)) { notes.push(p.trim()); return; }
        got.push({ name: name.slice(0, 60), kind: kind, sets: s.sets, range: s.range });
      });
      var shared = got.filter(function (g) { return g.sets; })[0];
      got.forEach(function (g) {
        g.assumed = !g.sets; if (!g.sets) g.sets = got.length > 1 && shared ? shared.sets : 3;
        g.main = isMain(g.name, g.kind);
        if (!day) open("Day " + (days.length + 1), [], 1);
        day.exercises.push(g);
      });
    });
    days = days.filter(function (d) { return d.exercises.length; });
    return { days: days, notes: notes, ignored: ignored, moreWeeks: stopped, text: String(text) };
  }

  // MARK: Checking it
  var BASE = { new: [6, 10], mid: [10, 16], adv: [12, 20] }, REAR = { new: 0, mid: 2, adv: 5 };
  // The weekly range for a muscle, [low, high]. Low 0 means no number of its own: other lifts fill it.
  function range(m, level, goal) {
    var b = BASE[level], big = m === "chest" || m === "back" || m === "quads", small = [Math.round(b[0] * 0.7), Math.round(b[1] * 0.7)];
    if (goal === "strength") return [big || m === "hamstrings" ? 4 : m === "rearShoulders" ? 0 : 2, big ? b[1] : small[1]];
    if (big) return b.slice();
    if (m === "rearShoulders") return [REAR[level], small[1]];
    if (m === "frontShoulders" || m === "glutes") return [2, b[1]];
    return small;
  }
  function minutes(ex) {
    return ex.reduce(function (t, e) { return e.kind === "skip" ? t : t + (e.main ? 4 + e.sets * 3.5 : e.sets * 2.25); }, 0);
  }
  function round5(n) { return Math.max(5, Math.round(n / 5) * 5); }
  function dayCredit(d, direct) {
    var c = {};
    d.exercises.forEach(function (e) { var k = (KINDS[e.kind] || KINDS.skip).credit; Object.keys(k).forEach(function (m) { if (!direct || k[m] === 1) c[m] = (c[m] || 0) + k[m] * e.sets; }); });
    return c;
  }
  var ADD = { chest: "dumbbell bench press", back: "seated cable rows", frontShoulders: "overhead press", sideShoulders: "lateral raises", rearShoulders: "face pulls",
    biceps: "dumbbell curls", triceps: "triceps pushdowns", quads: "leg press", hamstrings: "leg curls", glutes: "hip thrusts", calves: "calf raises", core: "cable crunches" };
  var NEAR = { chest: ["flat", "incline", "fly", "overhead"], back: ["row", "pulldown"], frontShoulders: ["overhead", "flat"], sideShoulders: ["overhead", "flat", "incline"], rearShoulders: ["row", "pulldown"],
    biceps: ["row", "pulldown", "curl"], triceps: ["flat", "incline", "overhead"], quads: ["squat", "lunge", "quadiso"], hamstrings: ["hinge", "floor", "legcurl", "squat"], glutes: ["squat", "floor", "hinge"],
    calves: ["squat", "lunge", "hinge", "floor"], core: ["squat", "floor", "row"] };

  function list(a) { return a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + (a.length > 2 ? "," : "") + " and " + a[a.length - 1]; }
  function low(s) { return s.charAt(0).toLowerCase() + s.slice(1); }
  function one(id) { return id === "chest" || id === "back" || id === "core"; }
  function n1(x) { return String(Math.round(x * 10) / 10); }
  function setsWord(n) { return n1(n) + (n === 1 ? " set" : " sets"); }

  function analyze(p, opt) {
    var level = opt.level || "mid", goal = opt.goal || "muscle", times = +opt.times || 1;
    var named = p.days.length > 0 && p.days.every(function (d) { return d.weekdays.length; });
    if (named) times = 1;
    // The week in order: [{day, at}] with `at` the weekday, or the place in line when the days have no names.
    var week = [], at = 0;
    function turn(d) { return named ? d.weekdays.length : times * d.times; }
    if (named) p.days.forEach(function (d) { d.weekdays.forEach(function (w) { week.push({ day: d, at: w }); }); });
    else for (var r = 0; r < Math.ceil(times); r++) p.days.forEach(function (d) { if (d.restBefore) at++; week.push({ day: d, at: at++ }); });
    if (!named) week = week.slice(0, Math.max(1, Math.ceil(times * p.days.length)));
    week.sort(function (a, b) { return a.at - b.at; });
    var visits = p.days.reduce(function (t, d) { return t + turn(d); }, 0);

    var total = {}, freq = {}, most = {};
    p.days.forEach(function (d) {
      var c = dayCredit(d), t = turn(d);
      Object.keys(c).forEach(function (m) { total[m] = (total[m] || 0) + c[m] * t; if (c[m] >= 2) freq[m] = (freq[m] || 0) + t; if (!most[m] || c[m] > most[m].sets) most[m] = { sets: c[m], day: d }; });
    });
    var muscles = MUSCLES.map(function (m) {
      var id = m[0], have = total[id] || 0, g = range(id, level, goal), judged = have;
      if (goal === "strength" && id === "hamstrings") judged = Math.max(have, total.glutes || 0);   // deadlifts count
      var s = judged < g[0] - 1 || (g[0] > 0 && judged < Math.min(g[0], 2)) ? (judged <= g[0] * 0.4 ? "gap" : "low") : have > g[1] + 2 ? "high" : "ok";
      return { id: id, name: m[1], sets: have, days: freq[id] || 0, low: g[0], high: g[1], state: s };
    });
    function where(s) { return muscles.filter(function (m) { return m.state === s; }); }
    var gaps = where("gap"), lows = where("low"), highs = where("high"), checks = [], fixes = [];
    function check(id, title, ok, text) { checks.push({ id: id, title: title, ok: ok, text: text }); }

    check("volume", "Weekly sets", !lows.length && !highs.length,
      (!lows.length && !highs.length ? (gaps.length ? "Apart from the gaps below, " : "") + "every muscle you train gets a sensible number of sets for the week." :
        [lows.length ? "On the light side: " + list(lows.map(function (m) { return low(m.name) + " (" + n1(m.sets) + ", aim for " + m.low + " or more)"; })) + "." : "",
          highs.length ? "Above our range for your level: " + list(highs.map(function (m) { return low(m.name) + " (" + n1(m.sets) + ", we suggest " + m.low + " to " + m.high + ")"; })) + "." : ""].filter(Boolean).join(" ")));

    var crowded = muscles.filter(function (m) { return most[m.id] && (most[m.id].sets > 12 || (most[m.id].sets > 10 && m.days < 2)); });
    var once = goal === "strength" ? muscles.filter(function (m) { return ["chest", "back", "quads"].indexOf(m.id) >= 0 && m.sets > 0 && m.days < 2; }) : [];
    check("frequency", "How often", !crowded.length && !once.length,
      crowded.length ? list(crowded.map(function (m) { return m.name + " (" + n1(most[m.id].sets) + " sets on " + most[m.id].day.title + ")"; })) + ". That's a lot for one day, and you may be tired by the last few. We'd spread them out." :
        once.length ? "You train " + list(once.map(function (m) { return low(m.name); })) + " once a week. For strength, aim for twice." :
          "You lift " + n1(visits) + (visits === 1 ? " day" : " days") + " a week, and no muscle has too much crammed into one of them.");

    var repeats = [];
    p.days.forEach(function (d) {
      var by = {}; d.exercises.forEach(function (e) { if (e.kind && e.kind !== "skip") (by[e.kind] = by[e.kind] || []).push(e); });
      Object.keys(by).forEach(function (k) { if (by[k].length >= KINDS[k].same) repeats.push({ day: d, kind: k, ex: by[k] }); });
    });
    check("redundancy", "Exercises that repeat", !repeats.length, repeats.length ?
      repeats.slice(0, 3).map(function (r) { return r.day.title + ": " + list(r.ex.map(function (e) { return e.name; })) + " do much the same job."; }).join(" ") + " It isn't wrong, but one of them could make room for something you're missing." :
      "No workout leans too hard on the same kind of exercise.");

    check("gaps", "Muscles left out", !gaps.length, gaps.length ?
      list(gaps.map(function (m) { return m.name + " (" + (m.sets ? n1(m.sets) : "no") + (m.sets === 1 ? " set" : " sets") + ")"; })) + ". " + (goal === "strength" ? "Even for strength, a little keeps you balanced." : "That's probably too little for much growth.") :
      "Nothing is left out.");

    var lengths = p.days.map(function (d) { return { day: d, min: round5(minutes(d.exercises)) }; }), long = lengths.filter(function (l) { return l.min > 90; });
    var sorted = lengths.map(function (l) { return l.min; }).sort(function (a, b) { return a - b; });
    check("time", "Time in the gym", !long.length, long.length ? list(long.map(function (l) { return l.day.title + " runs about " + l.min + " minutes"; })) + ". That's a lot to keep up on a busy week." :
      (sorted[0] === sorted[sorted.length - 1] ? "About " + sorted[0] + " minutes" : sorted[0] + " to " + sorted[sorted.length - 1] + " minutes") + " a workout, with normal rests.");

    var clashes = [], seen = {};
    function pair(a, b) {
      if (a.day === b.day && p.days.length > 1) return;
      var key = a.day.title + "|" + b.day.title; if (seen[key]) return; seen[key] = 1;
      var x = dayCredit(a.day, true), y = dayCredit(b.day, true);
      var both = MUSCLES.filter(function (m) { return m[0] !== "core" && m[0] !== "calves" && (x[m[0]] || 0) >= 4 && (y[m[0]] || 0) >= 4; }).map(function (m) { return low(m[1]); });
      function sets(d, ks) { return d.exercises.reduce(function (t, e) { return ks.indexOf(e.kind) >= 0 && !/extension|hyper|swing/.test(clean(e.name)) ? t + e.sets : t; }, 0); }
      if (both.length) clashes.push({ a: a.day, b: b.day, why: list(both) });
      else if (sets(a.day, ["floor", "hinge"]) >= 3 && sets(b.day, ["floor", "squat"]) >= 3 && b.day.exercises.some(function (e) { return e.kind === "floor" || (e.kind === "squat" && !/leg press|hack|belt|goblet|bodyweight|pendulum/.test(clean(e.name))); })) clashes.push({ a: a.day, b: b.day, why: "lower back" });
    }
    for (var i = 0; i + 1 < week.length; i++) if (week[i + 1].at - week[i].at <= 1) pair(week[i], week[i + 1]);
    if (named && week.length > 1 && week[0].at === 0 && week[week.length - 1].at === 6) pair(week[week.length - 1], week[0]);
    var noRest = visits >= 7;
    check("recovery", "Recovery", !clashes.length && !noRest, clashes.length ?
      clashes.slice(0, 2).map(function (c) { return c.a.title + " and " + c.b.title + " both work your " + c.why + " hard."; }).join(" ") +
        (named ? " There's no day off in between." : " Don't do them on back-to-back days.") :
      noRest ? "You're lifting every day. Take at least one day off." : "Hard work for the same muscles isn't stacked on back-to-back days.");

    var t = p.text, exs = []; p.days.forEach(function (d) { exs = exs.concat(d.exercises); });
    var rule = p.moreWeeks || /\b(?:add|increase|go up|bump)\b[^.\n]{0,40}(?:\d|weight|load|reps?)|double progression|linear progress|progressive overload|progress(?:ion)?\s*[:=]|5\s*\/\s*3\s*\/\s*1|\+\s*\d+(?:\.\d+)?\s*(?:lb|kg)|\d{2}\s*%/i.test(t);
    var ranges = exs.filter(function (e) { return e.range; }).length, room = ranges >= exs.length / 2 && ranges > 0, effort = /\brpe\b|\brir\b|amrap|\d\s*\+(?:\s|$)|to failure/im.test(t);
    check("progress", "A way to progress", rule, rule ? "Your plan says how the work gets harder over time. Good." :
      room ? "You have rep ranges, which is half of it. Write down the rule too: when to add weight." :
        effort ? "You note how hard sets should feel, but not when to add weight." : "Nothing here says when to add weight or reps. It's the easiest thing to fix.");

    // MARK: What to change, most useful first
    var used = {};
    gaps.concat(lows).sort(function (a, b) { return (b.low - b.sets) / b.low - (a.low - a.sets) / a.low; }).slice(0, 3).forEach(function (m) {
      var need = Math.max(2, Math.ceil(m.low - m.sets)), best = null, score = -1e9;
      p.days.forEach(function (d) {
        var near = d.exercises.some(function (e) { return NEAR[m.id].indexOf(e.kind) >= 0; }) ? 60 : 0, s = near - minutes(d.exercises) - (used[d.title] || 0) * 20;
        if (s > score) { score = s; best = d; }
      });
      var t = turn(best), per = Math.max(2, Math.min(5, Math.ceil(need / t))), enough = per * t >= need - 1;
      used[best.title] = (used[best.title] || 0) + 1;
      fixes.push({ id: m.id, text: "Add " + per + " sets of " + ADD[m.id] + " to " + best.title + (enough ? "." : ", and " + Math.min(5, Math.max(2, need - per * t)) + " more on another day."), why: m.name + (m.sets ? (one(m.id) ? " only gets " : " only get ") + setsWord(m.sets) + " a week." : (one(m.id) ? " gets" : " get") + " nothing right now.") });
    });
    if (!rule) fixes.push({ id: "progress", text: "Use this rule: when you hit the top of your reps on every set, go up by the smallest jump you can next time.", why: "That's about 5 pounds (2.5 kilos) on barbell lifts, and less on small ones like side raises." });
    repeats.slice(0, 1).forEach(function (r) {
      var drop = r.ex.filter(function (e) { return !e.main; }).pop() || r.ex[r.ex.length - 1], c = KINDS[r.kind].credit, safe = Object.keys(c).every(function (m) {
        var g = muscles.filter(function (x) { return x.id === m; })[0]; return g.sets - c[m] * drop.sets * turn(r.day) >= g.low - 1; });
      fixes.push({ id: "repeat", text: safe ? "Drop " + drop.name + " from " + r.day.title + "." : "On " + r.day.title + ", keep one of " + list(r.ex.map(function (e) { return e.name; })) + " and give it the other's sets, or swap one for a different angle.", why: "It repeats work you're already doing" + (safe ? ", and saves about " + round5(minutes([drop])) + " minutes." : ".") });
    });
    if (highs.length && !repeats.length) fixes.push({ id: "high", text: "Cut " + Math.ceil(highs[0].sets - highs[0].high) + " sets of " + low(highs[0].name) + " work a week.", why: "Each extra set adds less than the one before, and fewer sets are easier to recover from." });
    if (clashes.length) fixes.push({ id: "clash", text: "Put a rest day, or a day that trains something else, between " + clashes[0].a.title + " and " + clashes[0].b.title + ".", why: "Both hit your " + clashes[0].why + "." });
    if (long.length) fixes.push({ id: "time", text: "Take one or two of the last exercises off " + long[0].day.title + ", or do small ones back to back.", why: "It's about " + long[0].min + " minutes now." });

    var good = checks.filter(function (c) { return c.ok; }).length;
    return { muscles: muscles, checks: checks, good: good, fixes: fixes.slice(0, 5), lengths: lengths, visits: visits, named: named,
      headline: good === 7 ? "This is a balanced program." : good >= 5 ? "Solid program, with a few things to tidy up." : good >= 3 ? "Good start, but it has some holes." : "This one needs some work." };
  }

  var EXAMPLES = {
    ppl: "Push\nBench press 4x6-8\nDumbbell bench press 3x10\nOverhead press 3x8\nTriceps pushdown 3x12\n\nPull\nDeadlift 3x5\nLat pulldown 3x10\nBarbell row 3x8\nDumbbell curl 3x12\n\nLegs\nSquat 4x6\nLeg press 3x10\nLeg extension 3x12\nCalf raise 4x15",
    full: "Monday\nSquat 3x5\nBench press 3x5\nBarbell row 3x5\n\nWednesday\nSquat 3x5\nOverhead press 3x5\nDeadlift 1x5\n\nFriday\nSquat 3x5\nBench press 3x5\nBarbell row 3x5\n\nAdd 5 lb every workout",
    upper: "Mon/Thu: Upper\nBench press 4x6-8\nCable row 4x8-10\nIncline dumbbell press 3x8-12\nLat pulldown 3x8-12\nLateral raise 3x12-15\nCurls 3x10-12\nTriceps pushdown 3x10-12\n\nTue/Fri: Lower\nSquat 4x6-8\nRomanian deadlift 3x8-10\nLeg press 3x10-12\nLeg curl 3x10-12\nCalf raise 4x10-15\nCable crunch 3x10-15"
  };
  var api = { MUSCLES: MUSCLES, parse: parse, analyze: analyze, kindOf: kindOf, isMain: isMain, readSets: readSets, KINDS: KINDS, EXAMPLES: EXAMPLES, minutes: minutes, range: range, dayCredit: dayCredit, list: list };
  if (typeof module !== "undefined" && module.exports) { module.exports = api; return; }
  root.kedgeRoutine = api;   // the workout generator checks its plans with this

  // MARK: The page
  var form = document.getElementById("wa"); if (!form) return;
  var $ = function (id) { return document.getElementById(id); }, started = false, completed = false, plan = null, daysPicked = false;
  function count(name) { if (root.kedgeCount) root.kedgeCount(name); }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }
  function picked(name) { var r = form.querySelector('input[name="' + name + '"]:checked'); return r ? r.value : ""; }

  function perPass() { return plan.days.reduce(function (t, d) { return t + d.times; }, 0); }
  function hasWeekdays() { return plan.days.length > 0 && plan.days.every(function (d) { return d.weekdays.length; }); }
  function groupOf(m) { return m.state === "gap" || m.state === "low" ? 0 : m.state === "high" ? 1 : 2; }
  function bar(m, top) {
    var li = el("li", "wa-" + m.state), track = el("div", "wa-track"), zone = el("i", "wa-zone"), fill = el("b", "wa-fill");
    zone.style.left = m.low / top * 100 + "%"; zone.style.width = (m.high - m.low) / top * 100 + "%"; fill.style.width = m.sets / top * 100 + "%";
    track.appendChild(zone); track.appendChild(fill);
    li.appendChild(el("span", "wa-name", m.name)); li.appendChild(el("span", "wa-num", n1(m.sets) + (m.sets === 1 ? " set" : " sets")));
    li.appendChild(track);
    li.appendChild(el("small", "", m.id === "glutes" ? "Your squats and deadlifts cover these" : m.id === "frontShoulders" ? "Your presses cover these" : m.low ? "Aim for " + m.low + " to " + m.high + " a week" : "Your rows cover these"));
    return li;
  }
  function show() {
    if (!plan.days[0].label) readBack();
    var r = analyze(plan, { level: picked("wa-level"), goal: picked("wa-goal"), times: +picked("wa-days") / perPass() });
    $("wa-head").textContent = r.headline;
    $("wa-score").textContent = r.good + " of 7 checks look good.";
    var top = Math.max.apply(null, r.muscles.map(function (m) { return Math.max(m.sets, m.high); })) * 1.05, bars = $("wa-bars"); bars.textContent = "";
    ["Need more work", "Above our range", "On target"].forEach(function (title, g) {
      var ms = r.muscles.filter(function (m) { return groupOf(m) === g; }); if (!ms.length) return;
      var ul = el("ul", "wa-bars"), box = bars; ms.forEach(function (m) { ul.appendChild(bar(m, top)); });
      if (g === 2) { box = el("details", "wa-ok"); var s = el("summary"), t = el("span"); t.appendChild(el("strong", "", title)); t.appendChild(el("span", "", ms.map(function (m) { return m.name; }).join(", "))); s.appendChild(t); box.appendChild(s); bars.appendChild(box); box.open = ms.length === r.muscles.length; }
      else { bars.appendChild(el("h4", "", title)); if (!bars.querySelector(".sub")) bars.appendChild(el("p", "sub", "Sets a week. The blue band is where you want to be.")); }
      box.appendChild(ul);
    });
    var checks = $("wa-checks"); checks.textContent = "";
    r.checks.slice().sort(function (a, b) { return a.ok - b.ok; }).forEach(function (c) {
      var d = el("details", c.ok ? "wa-pass" : "wa-fix"), h = el("summary", "", ""); h.appendChild(el("span", "", c.title)); h.appendChild(el("em", "", c.ok ? "Good" : "Needs a look"));
      d.appendChild(h); d.appendChild(el("p", "", c.text)); checks.appendChild(d);
    });
    var fixes = $("wa-fixes"), more = $("wa-fixes-more"), rest = r.fixes.length - 3; fixes.textContent = more.textContent = ""; $("wa-fix-part").hidden = !r.fixes.length;
    r.fixes.forEach(function (f, i) { var li = el("li"); li.appendChild(el("strong", "", f.text)); li.appendChild(document.createTextNode(" " + f.why)); (i < 3 ? fixes : more).appendChild(li); });
    $("wa-more").hidden = rest < 1; $("wa-more").firstChild.textContent = rest === 1 ? "1 more change" : rest + " more changes";
    r.lengths.forEach(function (l) { l.day.label.textContent = l.day.title + ", about " + l.min + " min"; });
    return r;
  }
  // As you type or paste: say what we found, and set the days to match.
  function look() {
    var text = $("wa-text").value; plan = parse(text);
    var n = plan.days.length, ex = plan.days.reduce(function (t, d) { return t + d.exercises.length; }, 0);
    $("wa-error").textContent = "";
    $("wa-seen").textContent = !text.trim() ? "" : !n ? "No exercises found yet. Put each one on its own line, like \"Bench press 4x8\"." :
      "Found " + n + (n === 1 ? " workout" : " workouts") + " and " + ex + (ex === 1 ? " exercise" : " exercises") + (n > 1 ? ": " + plan.days.slice(0, 7).map(function (d) { return d.title; }).join(", ") : "") + ".";
    $("wa-try").hidden = !!text.trim();
    $("wa-days-row").hidden = hasWeekdays();
    if (n && !daysPicked) days(Math.min(7, Math.round(perPass())));
  }
  function days(n) { form.querySelector('input[name="wa-days"][value="' + n + '"]').checked = true; }
  function readBack() {
    var box = $("wa-read"), ask = $("wa-ask"), unsure = 0, assumed = 0; box.textContent = ""; ask.textContent = "";
    plan.days.forEach(function (d) {
      d.label = el("h4", "", d.title); box.appendChild(d.label);
      d.exercises.forEach(function (e) {
        var row = el("div", "wa-row" + (e.kind ? "" : " wa-ask")), sel = el("select"), num = el("input");
        if (!e.kind) { unsure++; var o = el("option", "", "Pick what it's closest to"); o.value = ""; sel.appendChild(o); }
        if (e.assumed) assumed++;
        Object.keys(KINDS).forEach(function (k) { var o = el("option", "", KINDS[k].label); o.value = k; sel.appendChild(o); });
        sel.value = e.kind || ""; sel.setAttribute("aria-label", "What " + e.name + " is");
        num.type = "text"; num.inputMode = "numeric"; num.value = e.sets; num.setAttribute("aria-label", "Sets of " + e.name);
        sel.addEventListener("change", function () { e.kind = sel.value || null; row.className = "wa-row" + (e.kind ? "" : " wa-ask"); show(); });
        num.addEventListener("input", function () { var v = parseInt(num.value, 10); if (v >= 1 && v <= 20) { e.sets = v; show(); } });
        row.appendChild(el("span", "", e.name)); row.appendChild(num); row.appendChild(sel); (e.kind ? box : ask).appendChild(row);
      });
    });
    var say = [];
    if (unsure) say.push(unsure === 1 ? "We didn't recognize one exercise. Pick what it's closest to and the results update." : "We didn't recognize " + unsure + " exercises. Pick what they're closest to and the results update.");
    if (assumed) say.push("Where you didn't write the sets, we used 3.");
    if (plan.ignored.length) say.push("Not counted: " + list(plan.ignored.slice(0, 4)) + ".");
    if (plan.moreWeeks) say.push("Your plan has more than one week. We checked the first.");
    $("wa-say").textContent = say.join(" "); $("wa-details").open = false;
  }
  function run() {
    var text = $("wa-text").value; look();
    var ok = plan.days.length > 0;
    $("wa-error").textContent = ok ? "" : text.trim() ? "We couldn't find any exercises. Put each one on its own line, like \"Bench press 4x8\"." : "Paste your routine first, or try an example.";
    $("wa-out").hidden = !ok; if (!ok) { $("wa-text").focus(); return; }
    readBack(); show();
    if (!completed) { completed = true; count("tool-completed"); }
    $("wa-out").scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
    $("wa-head").focus({ preventScroll: true });
  }
  function start() { if (!started) { started = true; count("tool-started"); } }
  form.addEventListener("submit", function (e) { e.preventDefault(); start(); run(); });
  $("wa-text").addEventListener("input", function () { start(); look(); });
  form.addEventListener("change", function (e) {
    if (e.target.name === "wa-days") daysPicked = true;
    if (/^wa-(days|level|goal)$/.test(e.target.name) && plan && plan.days.length && !$("wa-out").hidden) show();
  });
  form.querySelectorAll("[data-example]").forEach(function (b) { b.addEventListener("click", function () { var k = b.getAttribute("data-example"); $("wa-text").value = EXAMPLES[k]; daysPicked = k === "ppl"; if (daysPicked) days(6); start(); run(); }); });
  if ($("wa-text").value) look();
})(typeof window !== "undefined" ? window : this);
