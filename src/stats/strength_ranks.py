"""Recounts every number on /guides/how-strong-are-powerlifters/ and rebuilds tools/strength-rank/ranks.js, plain Python.
Run: python3 -I src/stats/strength_ranks.py <openpowerlifting-*.csv> [ranks.js]
Rows: raw (no wraps or suits), full-power meets, adults 18+, men and women, since 2021, disqualified and no-shows left out,
a good lift on all three. Each name counts once, at the meet with their best total."""
import csv, json, sys
from collections import defaultdict
LB = 0.45359237
best = {}
with open(sys.argv[1], newline="", encoding="utf-8") as f:
    for r in csv.DictReader(f):
        if r["Event"] != "SBD" or r["Equipment"] != "Raw" or r["Date"] < "2021-01-01" or r["Sex"] not in ("M", "F") or r["Place"] in ("DQ", "DD", "NS"): continue
        try: age, bw, s, b, d, t = (float(r[k]) for k in ("Age", "BodyweightKg", "Best3SquatKg", "Best3BenchKg", "Best3DeadliftKg", "TotalKg"))
        except ValueError: continue
        if age < 18 or bw <= 30 or min(s, b, d) <= 0: continue
        k = (r["Name"], r["Sex"]); v = (-t, r["Date"], bw, age, s, b, d)
        if k not in best or v < best[k]: best[k] = v
P = [(k[1], v[3], v[2], v[4:7]) for k, v in best.items()]
def q(x, p):
    x = sorted(x); i = (len(x) - 1) * p; lo = int(i)
    return x[lo] + (x[min(lo + 1, len(x) - 1)] - x[lo]) * (i - lo)
lb = lambda kg: round(kg / LB)
print("lifters", len(P), {s: sum(p[0] == s for p in P) for s in "MF"}, "dates", min(v[1] for v in best.values()), max(v[1] for v in best.values()))
for s in "MF":
    A = [p for p in P if p[0] == s]
    print(s, "median body weight", lb(q([p[2] for p in A], .5)), "median lifts", [lb(q([p[3][i] for p in A], .5)) for i in range(3)])
    for i, marks in enumerate(((315, 405, 500) if s == "M" else (135, 225, 315), (225, 315, 405) if s == "M" else (95, 135, 185), (405, 495, 600) if s == "M" else (225, 315, 405))):
        print("  at least", ("squat", "bench", "deadlift")[i], {m: f"{100 * sum(p[3][i] / LB >= m - .75 for p in A) / len(A):.1f}%" for m in marks})
    print("  bench/squat", round(q([p[3][1] / p[3][0] for p in A], .5), 3), "deadlift/squat", round(q([p[3][2] / p[3][0] for p in A], .5), 3), "deadlift is best lift", round(sum(p[3][2] > p[3][0] for p in A) / len(A), 3))
    for lo, hi in ((18, 24), (24, 40), (40, 50), (50, 60), (60, 200)):
        a = [p for p in A if lo <= p[1] < hi]; print("  age", lo, len(a), "body weight", lb(q([p[2] for p in a], .5)), [lb(q([p[3][i] for p in a], .5)) for i in range(3)])
    for w in range(100, 320, 20):
        a = [p for p in A if 24 <= p[1] < 40 and abs(p[2] / LB - w) < 10]
        if len(a) >= 300: print("  24-39 at", w, len(a), "median", [lb(q([p[3][i] for p in a], .5)) for i in range(3)], "top 10%", [lb(q([p[3][i] for p in a], .9)) for i in range(3)])
if len(sys.argv) > 2:
    out = {}
    for s in "MF":
        out[s] = {}
        for lo, hi in ((18, 24), (24, 40), (40, 50), (50, 60), (60, 200)):
            rows = []
            for w in range(45, 165, 5):
                a = [p for p in P if p[0] == s and lo <= p[1] < hi and w - 5 <= p[2] < w + 5]
                if len(a) >= 150: rows.append([w, len(a)] + [[round(q([p[3][i] for p in a], x / 100), 1) for x in [1, *range(5, 100, 5), 99]] for i in range(3)])
            out[s][lo] = rows
    open(sys.argv[2], "w").write("/* Made by src/stats/strength_ranks.py from OpenPowerlifting (public domain). [body weight kg, lifters, squat, bench, deadlift]; percentiles 1, 5, 10 ... 95, 99 in kg. */\n(typeof window!==\"undefined\"?window:globalThis).KEDGE_RANKS=" + json.dumps(out, separators=(",", ":")) + ";\n")
