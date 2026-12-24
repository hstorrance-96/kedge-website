const test = require("node:test"), assert = require("node:assert"), fs = require("node:fs");
const r = require("../../tools/strength-rank/rank.js"); require("../../tools/strength-rank/ranks.js");
const D = globalThis.KEDGE_RANKS, lb = (n) => n * r.LB;
test("every row climbs and has enough lifters", () => {
  for (const s of "MF") for (const a of [18, 24, 40, 50, 60]) for (const x of D[s][a]) {
    assert.ok(x[1] >= 150 && x.length === 5);
    for (const q of x.slice(2)) { assert.equal(q.length, 21); q.forEach((v, i) => assert.ok(!i || v >= q[i - 1])); }
  }
});
test("more weight never ranks lower", () => {
  for (const s of "MF") for (const a of [18, 24, 40, 50, 60]) for (let bw = 35; bw < 200; bw += 3.3) for (const q of r.row(D[s][a], bw).q) {
    let last = -1; for (let k = 10; k < 500; k += 5) { const p = r.percent(q, k); assert.ok(p >= last && p <= 100); last = p; }
  }
});
test("the middle lifter in the page's table ranks near 50%", () => {
  const md = fs.readFileSync(__dirname + "/../library/tools/strength-rank.md", "utf8");
  const rows = [...md.matchAll(/^\| (Man|Woman), (\d+) lb \| (\d+) \| (\d+) \| (\d+) \|$/gm)];
  assert.equal(rows.length, 7);
  for (const m of rows) { const q = r.row(D[m[1][0] === "M" ? "M" : "F"][24], lb(+m[2])).q;
    [3, 4, 5].forEach((i, k) => { const p = r.percent(q[k], lb(+m[i])); assert.ok(p > 43 && p < 57, m[0] + " " + p); }); }
});
test("ends", () => {
  assert.equal(r.row(D.M[24], 40).edge, "light"); assert.equal(r.row(D.M[24], 220).edge, "heavy"); assert.equal(r.row(D.M[24], 90).edge, "");
  assert.equal(r.words(0), "Under 1%"); assert.equal(r.words(100), "Over 99%");
});
