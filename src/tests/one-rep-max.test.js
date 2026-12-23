// node --test src/tests/
const test = require("node:test"), assert = require("node:assert");
const c = require("../../tools/one-rep-max/calc.js");
const near = (a, b) => assert.ok(Math.abs(a - b) < 0.01, `${a} is not ${b}`);
test("100 for 6 is 120 (Epley)", () => near(c.oneRepMax(100, 6, 0), 120));
test("one all-out rep is the max itself", () => assert.equal(c.oneRepMax(315, 1, 0), 315));
test("one rep with 2 left counts as 3, as in the app", () => near(c.oneRepMax(300, 1, 2), 330));
test("reps left count as reps", () => near(c.oneRepMax(100, 6, 2), c.oneRepMax(100, 8, 0)));
test("the same in kilograms", () => near(c.oneRepMax(60, 5, 0), 70));
test("working weight undoes the estimate", () => near(c.weightFor(c.oneRepMax(100, 6, 0), 6, 0), 100));
test("rounds down to the plate step", () => { assert.equal(c.roundDown(109.09, 5), 105); assert.equal(c.roundDown(61.9, 2.5), 60); assert.equal(c.roundDown(100, 5), 100); });
test("good sets pass", () => { for (const r of [1, 6, 12]) assert.equal(c.check(100, r, 0, "lb"), ""); assert.equal(c.check(62.5, 5, 1, "kg"), ""); });
test("bad entries are refused", () => {
  for (const [w, r, l] of [[0, 5, 0], [-100, 5, 0], [NaN, 5, 0], [100, 0, 0], [100, -3, 0], [100, 5.5, 0], [100, 13, 0], [100, NaN, 0], [2001, 5, 0], [100, 5, 5]])
    assert.notEqual(c.check(w, r, l, "lb"), "", `${w} x ${r} left ${l}`);
  assert.notEqual(c.check(901, 5, 0, "kg"), "");
});
test("reads what people type", () => { assert.equal(c.parse(" 62.5 "), 62.5); assert.equal(c.parse("62,5"), 62.5); for (const t of ["", "abc", "1e3", "5 lb"]) assert.ok(Number.isNaN(c.parse(t))); });
