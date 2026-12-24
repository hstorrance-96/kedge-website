const test = require("node:test"), assert = require("node:assert"), fs = require("node:fs");
const w = require("../../tools/warm-up-calculator/warmup.js");
const text = (s) => s.map((x) => `${x.weight} × ${x.reps}`).join(", ");
test("the chart on the page", () => {
  const md = fs.readFileSync(__dirname + "/../library/tools/warm-up-calculator.md", "utf8");
  const rows = [...md.matchAll(/^\| (\d+) lb \| (.+) \|$/gm)];
  assert.equal(rows.length, 10);
  for (const [, work, sets] of rows) assert.equal(text(w.ramp(+work, 45, 5)), sets, work);
});
test("the warm-up guide's table", () => {
  const md = fs.readFileSync(__dirname + "/../guides/warm-up-before-lifting.md", "utf8").replace(/\u00a0/g, " ");
  const rows = [...md.matchAll(/^\| (\d+) \| Bar × 8 \| (\d+ × \d) \| (\d+ × \d)? ?\|$/gm)];
  assert.equal(rows.length, 5);
  for (const [, work, a, b] of rows) assert.equal(text(w.ramp(+work, 45, 5)), ["45 × 8", a, b].filter(Boolean).join(", "), work);
});
test("the app's own cases", () => {
  assert.deepEqual(w.ramp(50, 45, 5), []); assert.deepEqual(w.ramp(55, 45, 5), []);
  assert.ok(w.ramp(60, 45, 5).length); assert.equal(text(w.ramp(100, 20, 2.5)), "20 × 8, 60 × 5, 85 × 2");
});
test("dumbbells", () => { assert.equal(text(w.ramp(50, 0, 5)), "25 × 8, 40 × 3"); assert.deepEqual(w.ramp(5, 0, 5), []); });
test("sets climb and stay under the working weight", () => {
  for (const [bar, step] of [[45, 5], [35, 5], [15, 5], [20, 2.5], [0, 5]]) for (let x = 5; x < 800; x += 2.5) {
    const s = w.ramp(x, bar, step).map((y) => y.weight); s.push(x);
    for (let i = 1; i < s.length; i++) assert.ok(s[i] > s[i - 1], `${bar} ${x}`);
  }
});
test("every warm-up can be loaded with standard plates", () => {
  for (const u of ["lb", "kg"]) for (const bar of w.UNITS[u].bars) for (let x = bar; x < 600; x += w.UNITS[u].step)
    for (const s of w.ramp(x, bar, w.UNITS[u].step)) assert.ok(w.side(s.weight, bar, w.UNITS[u].plates), `${u} ${bar} ${s.weight}`);
});
test("plates", () => { assert.deepEqual(w.side(185, 45, w.UNITS.lb.plates), [45, 25]); assert.equal(w.side(137, 45, w.UNITS.lb.plates), null); });
