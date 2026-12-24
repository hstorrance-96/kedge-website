const test = require("node:test"), assert = require("node:assert"), fs = require("node:fs");
const h = require("../../tools/hyrox-planner/planner.js");
const read = (p) => fs.readFileSync(__dirname + "/../" + p, "utf8");
test("typing", () => {
  assert.equal(h.parse("6:00"), 360); assert.equal(h.parse("6"), 360); assert.equal(h.parse("1:30:00", true), 5400);
  assert.equal(h.parse("1:30", true), 5400); assert.equal(h.parse("85:00", true), 5100); assert.ok(isNaN(h.parse("6:75")) && isNaN(h.parse("abc")));
  assert.equal(h.show(3599.6), "1:00:00"); assert.equal(h.show(65), "1:05");
});
test("runs slow evenly, and goal mode undoes the plan", () => {
  for (const f of [0, 0.1, 0.19, 0.3]) for (let p = 200; p < 600; p += 37) {
    const st = [290, 130, 155, 300, 300, 160, 290, 345], x = h.plan(p, f, st, 360), r = h.runs(p, f);
    assert.ok(Math.abs(r[7] / r[0] - 1 - f) < 1e-9 && Math.abs(h.firstFor(x.total, 1970 + 360, f) - p) < 1e-6 && Math.abs(x.rows[7][2] - x.total) < 1e-9);
  }
});
test("cost tables on both pages", () => {
  const tool = [...read("library/tools/hyrox-planner.md").matchAll(/^\| (\d+)% \| ([\d:]+) \| ([\d:]+) \|$/gm)]; assert.equal(tool.length, 4);
  for (const [, f, last, cost] of tool) { assert.equal(h.show(h.runs(360, f / 100)[7]), last); assert.equal(h.show(1440 * f / 100), cost); }
  const g = [...read("guides/hyrox-pacing.md").matchAll(/^\| (\d:\d\d) per km \| ([\d:]+) \| ([\d:]+) \| ([\d:]+) \|$/gm)]; assert.equal(g.length, 3);
  for (const m of g) [0.1, 0.19, 0.3].forEach((f, i) => assert.equal(h.show(4 * f * h.parse(m[1])), m[i + 2]));
});
test("the example stations add up to what the page says", () => {
  const v = [...read("widgets/hyrox-planner.html").matchAll(/id="hx-(?:ski|push|pull|burpee|row|carry|lunge|wall)"[^>]*value="([\d:]+)"/g)].map((m) => h.parse(m[1]));
  assert.equal(v.length, 8); assert.equal(h.show(v.reduce((a, b) => a + b)), "32:50");
});
