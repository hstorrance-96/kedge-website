const test = require("node:test"), assert = require("node:assert/strict");
const g = require("../../tools/workout-generator/generator.js"), w = require("../../tools/workout-analyzer/analyzer.js");
const every = []; for (const gear of ["gym", "barbell", "dumbbell", "none"]) for (const goal of ["muscle", "strength"]) for (const level of ["new", "mid", "adv"]) for (const minutes of [30, 45, 60, 75]) for (const days of [2, 3, 4, 5, 6]) every.push({ gear, goal, level, minutes, days });
const name = (o) => Object.values(o).join(" "), only = (r, ids) => r.checks.filter((c) => !c.ok && !ids.includes(c.id)).map((c) => c.text);
test("every plan: right days, fits the time, no repeats, no clashes, nothing overloaded", () => {
  for (const o of every) {
    const p = g.make(o), r = g.check(p); assert.equal(p.days.length, o.days);
    assert.deepEqual(only(r, ["volume", "gaps", ...(o.minutes === 30 && o.days === 2 ? ["frequency"] : [])]), [], name(o));
    assert.deepEqual(r.muscles.filter((m) => m.state === "high").map((m) => m.id), [], name(o));
    for (const d of p.days) {
      assert.ok(w.minutes(d.exercises) <= o.minutes + 2, name(o)); assert.ok(d.exercises.length >= 3, name(o) + " " + d.title);
      assert.equal(new Set(d.exercises.map((e) => e.name)).size, d.exercises.length); for (const e of d.exercises) { assert.ok(e.kind, e.name); assert.ok(e.sets >= 2 && e.sets <= 5, e.name); }
    }
  }
});
test("enough time means nothing is short", () => {
  for (const o of every) if (o.gear !== "none" && ((o.days >= 4 && o.minutes >= 60) || (o.days >= 3 && o.minutes >= 60 && o.level !== "adv") || (o.level === "new" && o.days >= 3 && o.minutes >= 45))) assert.equal(g.check(g.make(o)).good, 7, name(o));
});
test("a copied plan reads back the same in the analyzer", () => {
  for (const o of every) {
    const p = g.make(o), q = w.parse(g.text(p)); assert.deepEqual(q.days.map((d) => d.exercises.map((e) => [e.kind, e.sets, !!e.main])), p.days.map((d) => d.exercises.map((e) => [e.kind, e.sets, e.main])), name(o) + "\n" + g.text(p));
    assert.deepEqual(w.analyze(q, o).checks.map((c) => c.ok), g.check(p).checks.map((c) => c.ok), name(o));
  }
});
test("swaps keep the job and the sets, and only use what they have", () => {
  for (const o of every.filter((x) => x.minutes === 60)) {
    const p = g.make(o); p.days.forEach((d, i) => { for (let n = 0; n < d.exercises.length; n++) { const e = d.exercises[n], x = g.swap(p, i, e); if (!x) continue; assert.equal(x.sets, e.sets); assert.ok(g.POOL[o.gear][e.job].includes(x.name)); assert.equal(new Set(d.exercises.map((y) => y.name)).size, d.exercises.length); } });
  }
});
test("pull-ups only where there may be a bar, and never as a new lifter's start", () => { for (const o of every) if (o.level === "new" || o.gear === "dumbbell") for (const d of g.make(o).days) for (const e of d.exercises) assert.doesNotMatch(e.name, /pull-up|chin-up/i, name(o)); });
test("no equipment never needs a bar", () => { for (const o of every) if (o.gear === "none") for (const d of g.make(o).days) for (const e of d.exercises) assert.doesNotMatch(e.name, /pull-up|inverted|dumbbell|barbell/i); });
