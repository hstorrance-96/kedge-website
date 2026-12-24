const test = require("node:test"), assert = require("node:assert"), fs = require("node:fs");
const a = require("../../tools/meet-attempts/attempts.js");
test("the guide's example", () => {
  const md = fs.readFileSync(__dirname + "/../guides/powerlifting-attempt-selection.md", "utf8");
  const rows = [...md.matchAll(/^\| (Squat|Bench press|Deadlift) \| ([\d.]+) \| ([\d.]+) \| ([\d.]+) \|$/gm)].map((r) => r.slice(2).map(Number));
  assert.deepEqual(rows, [180, 120, 220].map(a.pick));
  const sum = (i) => rows.reduce((t, r) => t + r[i], 0);
  assert.ok(md.includes(`${sum(0)} kg total`) && md.includes(`it's ${sum(2)}.`), `${sum(0)} ${sum(2)}`);
});
test("always climbs, in 2.5 kg steps, and never opens above the plan", () => {
  for (let m = 30; m <= 600; m += 0.5) {
    const [x, y, z] = a.pick(m);
    assert.ok(x < y && y < z && [x, y, z].every((k) => k % 2.5 === 0) && x <= m * 0.91 + 1e-9 && z <= m * 1.015 + 5, String(m));
  }
});
test("typing", () => { assert.equal(a.parse("102,5"), 102.5); assert.ok(isNaN(a.parse("abc"))); });
