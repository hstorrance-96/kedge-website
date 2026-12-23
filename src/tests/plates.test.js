const test = require("node:test"), assert = require("node:assert");
const p = require("../../tools/plate-calculator/plates.js");
const lb = [45, 35, 25, 10, 5, 2.5], kg = p.SETS.kg.plates;
test("the chart on the page", () => {
  const fs = require("node:fs"), md = fs.readFileSync(__dirname + "/../library/tools/plate-calculator.md", "utf8");
  const rows = [...md.matchAll(/^\| (\d+) lb.*?\| ([\d .+]+) \|$/gm)];
  assert.equal(rows.length, 12);
  for (const [, total, side] of rows) assert.deepEqual(p.load(+total, 45, lb), { side: side.split(" + ").map(Number), total: +total });
});
test("empty bar, and lighter than the bar", () => { assert.deepEqual(p.load(45, 45, lb), { side: [], total: 45 }); assert.equal(p.load(40, 45, lb), null); });
test("never goes over, and says what it really makes", () => assert.deepEqual(p.load(137, 45, lb), { side: [45], total: 135 }));
test("finds an exact load when biggest-first would miss it", () => assert.deepEqual(p.load(145, 45, [35, 25]), { side: [25, 25], total: 145 }));
test("no plates ticked", () => assert.deepEqual(p.load(200, 45, []), { side: [], total: 45 }));
test("kilos", () => assert.deepEqual(p.load(102.5, 20, kg), { side: [25, 15, 1.25], total: 102.5 }));
test("every 5 lb step is exact with standard plates", () => { for (let w = 45; w <= 1000; w += 5) assert.equal(p.load(w, 45, lb).total, w); });
