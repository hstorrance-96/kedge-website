const test = require("node:test"), assert = require("node:assert"), fs = require("node:fs");
const w = require("../../tools/workout-analyzer/analyzer.js"), app = require("./app-exercises.json");
const day = (text) => w.parse(text).days[0].exercises.map((e) => `${e.name}|${e.kind}|${e.assumed ? "?" : e.sets}`);
const run = (text, o) => w.analyze(w.parse(text), { level: "mid", goal: "muscle", times: 1, ...o });
const of = (r, id) => r.muscles.find((m) => m.id === id), check = (r, id) => r.checks.find((c) => c.id === id);

test("every exercise the app knows is credited the same way here", () => {
  const by = Object.fromEntries(app.exercises.map((e) => [e.id, e])), flat = (c) => JSON.stringify(Object.entries(c).sort());
  const names = [...app.exercises.map((e) => [e.name, e.id]), ...Object.entries(app.aliases)];
  assert.ok(names.length > 300);
  for (const [name, id] of names) {
    const kind = w.kindOf(name); assert.ok(kind, name);
    assert.equal(flat(w.KINDS[kind].credit), flat(by[id].credit), name);
    // The app reads a trap bar deadlift typed by hand as its deadlift, and its own trap bar exercise as an accessory.
    if (name !== "trap bar deadlift") assert.equal(w.isMain(name, kind), by[id].main, name);
  }
});
test("everyday names", () => {
  const want = { "DB bench": "flat", "Incline DB press": "incline", "Pec deck": "fly", "Cable crossovers": "fly", "Weighted dips": "flat", "Lat pull downs": "pulldown", "Pullups": "pulldown", "Chin-ups": "pulldown",
    "Bent over rows": "row", "Machine row": "row", "Cable lateral raises": "side", "Upright rows": "side", "Arnold press": "overhead", "Seated DB shoulder press": "overhead", "Reverse pec deck": "rear", "Rear delt flyes": "rear",
    "Hammer curls": "curl", "Incline curls": "curl", "Rope pushdowns": "triceps", "Overhead tricep extension": "triceps", "Skullcrushers": "triceps", "Close grip bench press": "flat", "Lying leg curls": "legcurl", "Hamstring curls": "legcurl",
    "Leg extensions": "quadiso", "BSS (Bulgarian split squats)": "lunge", "RDLs": "hinge", "Hack squats": "squat", "Hip thrusts": "glute", "Seated calf raises": "calves", "Hanging leg raises": "core", "Russian twists": "core", "Shrugs": "backiso",
    "Smith machine incline press": "incline", "Farmer's carries": "skip", "Tricep kickbacks": "triceps", "Glute kickbacks": "glute", "Straight arm pulldown": "backiso", "Power cleans": "olympic", "Cable crunches": "core", "Back extensions": "floor" };
  for (const [n, k] of Object.entries(want)) assert.equal(w.kindOf(n), k, n);
  for (const n of ["Zottman thing", "Notes", "Bring water"]) assert.equal(w.kindOf(n), null, n);
});
test("ways people write sets", () => {
  const n = (s) => w.readSets(s).sets;
  const want = { "Bench 4x8": 4, "Bench 4 x 8-10": 4, "Bench 3 sets of 10": 3, "3 sets bench": 3, "Bench: 3×8–12 @ RPE 8": 3, "4x8 Bench": 4, "Bench 5x5x225": 5, "Bench 135x5x3": 3, "Bench 10/8/6": 3, "Bench 12, 10, 8, 6": 4,
    "Bench 1x5, 3x5+": 4, "Squat 5/3/1": 3, "Curls 12 x 3": 3, "Plank 3 x 30 sec": 3, "Pull-ups 3xAMRAP": 3, "Pull ups 3 x max": 3, "Bench | 4 | 8-10": 4, "Bench 225 x 5": 1, "Bench 3 sets x 10 reps": 3, "Bench press": null, "Plank 60s": null };
  for (const [s, k] of Object.entries(want)) assert.equal(n(s), k, s);
  assert.equal(w.readSets("Bench 4x8-10").range, true); assert.equal(w.readSets("Bench 4x8").range, false);
});
test("messy routines", () => {
  assert.deepEqual(day("Day 1 - Push\n1. Bench Press - 4 x 8 @ 185 lbs\n2) Incline DB Press: 3x10-12 (rest 90s)\n• Dips 3xAMRAP\n- Lateral raises"),
    ["Bench Press|flat|4", "Incline DB Press|incline|3", "Dips|flat|3", "Lateral raises|side|?"]);
  assert.deepEqual(day("Mon: bench 4x8, incline db 3x10, dips 3x12"), ["bench|flat|4", "incline db|incline|3", "dips|flat|3"]);
  assert.deepEqual(day("A1) Bench press 4x8 / Barbell row 4x8\nsuperset with curls 3x10"), ["Bench press|flat|4", "Barbell row|row|4", "curls|curl|3"]);
  assert.deepEqual(day("Upper A\nBench Press, Barbell / 5x5\nLat Pulldown, Cable / 3x8-12 @8"), ["Bench Press, Barbell|flat|5", "Lat Pulldown, Cable|pulldown|3"]);
  assert.deepEqual(day("Exercise\tSets\tReps\nBack squat\t4\t6-8\nLeg press\t3\t10"), ["Back squat|squat|4", "Leg press|squat|3"]);
  assert.deepEqual(day("**Day 1**\n| Exercise | Sets | Reps |\n|---|---|---|\n| Bench press | 4 | 8 |"), ["Bench press|flat|4"]);
  assert.deepEqual(day("Bench 3 sets of 8\nZottman things 3x10\nTreadmill 20 min\nRest 90 seconds between sets\nWarm up: bench with the bar 2x10"), ["Bench|flat|3", "Zottman things|null|3"]);
});
test("Kedge's own workout pages, pasted in", () => {
  const pages = { "3-day-full-body": [["squat", "flat", "row", "hinge", "core"], ["floor", "overhead", "pulldown", "lunge", "curl"], ["squat", "flat", "pulldown", "lunge", "calves"]],
    "4-day-upper-lower": [["flat", "row", "overhead", "pulldown", "triceps"], ["squat", "hinge", "lunge", "calves", "core"], ["overhead", "pulldown", "incline", "row", "curl"], ["floor", "squat", "lunge", "legcurl", "core"]],
    "dumbbell-only": [["squat", "flat", "row", "hinge", "core"], ["lunge", "overhead", "row", "flat", "curl"]] };
  for (const [f, want] of Object.entries(pages)) {
    let on = false; const out = [];
    for (const l of fs.readFileSync(`${__dirname}/../library/workouts/${f}.md`, "utf8").split("\n")) {
      if (/^## (Day|Workout) /.test(l)) { on = true; out.push(l.slice(3)); } else if (/^## /.test(l)) on = false; else if (on && /^\|/.test(l)) out.push(l.replace(/\]\([^)]*\)|\[/g, ""));
    }
    const p = w.parse(out.join("\n")); assert.deepEqual(p.days.map((d) => d.exercises.map((e) => e.kind)), want, f);
    for (const d of p.days) for (const e of d.exercises) { assert.ok(!e.assumed, e.name); assert.ok(!/\d|sec|min/.test(e.name), e.name); }
  }
  assert.deepEqual(day("Tue: squat\nWed: bench"), ["squat|squat|?"]);
});
test("days, weekdays and rest", () => {
  const t = (s) => w.parse(s).days.map((d) => `${d.title}|${d.weekdays}|${d.times}`);
  assert.deepEqual(t("Monday - Chest and triceps\nBench 4x8\nTuesday: Rest\nWednesday\nRows 4x8"), ["Monday - Chest and triceps|1|1", "Wednesday|3|1"]);
  assert.deepEqual(t("Mon/Thu: Upper\nBench 4x8\nTue & Fri - Lower\nSquat 4x8"), ["Mon/Thu, Upper|1,4|1", "Tue & Fri - Lower|2,5|1"]);
  assert.deepEqual(t("Push x2\nBench 4x8\nLegs\nLeg press 4x8"), ["Push x2||2", "Legs||1"]);
  assert.deepEqual(t("Day 1\nPush\nBench 4x8\nDay 2: Pull\nRows 4x8"), ["Day 1, Push||1", "Day 2, Pull||1"]);
  assert.deepEqual(t("Week 1\nDay 1\nBench 4x8\nWeek 2\nDay 1\nBench 5x8"), ["Day 1||1"]);
  assert.equal(t("bench 4x8\nsquat 4x8")[0], "Day 1||1");
  assert.equal(w.parse("hello there\nthis is not a workout").days.length, 0); assert.equal(w.parse("").days.length, 0);
});
test("weekly sets follow the week", () => {
  const upper = run(w.EXAMPLES.upper); assert.equal(of(upper, "chest").sets, 14); assert.equal(of(upper, "biceps").sets, 13); assert.equal(upper.visits, 4); assert.equal(upper.good, 6);
  const ppl = run(w.EXAMPLES.ppl, { times: 2 }); assert.equal(ppl.visits, 6); assert.equal(of(ppl, "core").state, "gap"); assert.equal(of(ppl, "hamstrings").state, "low");
  assert.equal(of(run(w.EXAMPLES.ppl, { times: 1.5 }), "chest").sets, 10.5);
});
test("the time matches the app's estimate", () => {
  // SessionFit.minutes: 4 + 3.5 a set for a main lift, 2.25 a set for the rest.
  assert.equal(w.minutes(w.parse("Squat 5x5\nLeg press 3x10").days[0].exercises), 4 + 17.5 + 6.75);
});
test("checks catch what they should, and leave good plans alone", () => {
  const r = run("Mon\nBench press 6x8\nIncline press 4x10\nChest fly 4x12\nTue\nDeadlift 5x5\nWed\nSquat 5x5\nDumbbell bench press 4x8");
  assert.equal(check(r, "frequency").ok, false, "14 chest sets, then 4");
  assert.match(check(r, "recovery").text, /Tue and Wed both work your lower back hard\. There's no day off/);
  assert.equal(check(r, "progress").ok, false);
  assert.equal(check(run("Push\nBench 4x8\nDumbbell bench press 4x8"), "redundancy").ok, false);
  assert.equal(check(run("Push\nBench 4x8\nIncline press 4x8\nFly 3x12"), "redundancy").ok, true);
  assert.equal(check(run("Bench 4x8\nWhen you get 8 on every set, add 5 lb"), "progress").ok, true);
  const full = run(w.EXAMPLES.full, { goal: "strength" }); assert.equal(check(full, "volume").text.includes("hamstrings"), false, "deadlifts count for strength");
});
test("nothing odd reaches the page", () => {
  const texts = [...Object.values(w.EXAMPLES), "Bench 4x8", "Zottman 3x10", "Mon: rest\nTue: squat", "Day 1\nDay 2\nDay 3", "x".repeat(30000), "Leg day\nsquat 20x20\nsquat 20x20\nsquat 20x20", "Farmer carry 3x40"];
  for (const text of texts) for (const level of ["new", "mid", "adv"]) for (const goal of ["muscle", "strength"]) for (const times of [1 / 3, 0.75, 1, 4 / 3, 1.5, 2, 7]) {
    const p = w.parse(text); if (!p.days.length) continue;
    const r = w.analyze(p, { level, goal, times }), all = JSON.stringify([r.headline, r.checks, r.fixes]);
    assert.ok(!/undefined|NaN|null|Infinity|\bi\b(?! )/.test(all), all); assert.equal(r.checks.length, 7); assert.ok(r.fixes.length <= 5);
  }
});
