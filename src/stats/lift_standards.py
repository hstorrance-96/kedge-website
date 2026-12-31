"""Every number on the bench, squat and deadlift standards guides. Plain Python, same lifters as strength_ranks.py.
Run: python3 -I src/stats/lift_standards.py <openpowerlifting-*.csv>
Rows: raw, full meets, adults 18+, since 2021, no disqualifications, a good lift on all three. Each name once, at the meet with their best total."""
import csv, json, sys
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
P = [(k[1], v[3], v[2] / LB, [x / LB for x in v[4:7]]) for k, v in best.items()]
def q(x, p):
    x = sorted(x); i = (len(x) - 1) * p; lo = int(i)
    return x[lo] + (x[min(lo + 1, len(x) - 1)] - x[lo]) * (i - lo)
row = lambda v: [round(q(v, p)) for p in (.1, .25, .5, .75, .9)]
print("lifters", len(P), {s: sum(p[0] == s for p in P) for s in "MF"})
for i, lift in enumerate(("SQUAT", "BENCH", "DEADLIFT")):
    print("=====", lift)
    for s in "MF":
        A = [p for p in P if p[0] == s]
        print(s, "all", row([p[3][i] for p in A]), "x body weight, median", round(q([p[3][i] / p[2] for p in A], .5), 2), "share at", {m: f"{100 * sum(p[3][i] / p[2] >= m for p in A) / len(A):.1f}" for m in (.5, .75, 1, 1.25, 1.5, 1.75, 2, 2.5, 3)})
        for lo, hi in ((18, 24), (24, 40), (40, 50), (50, 60), (60, 70), (70, 200)):
            a = [p for p in A if lo <= p[1] < hi]; print("  age", lo, len(a), row([p[3][i] for p in a]), "xbw", round(q([p[3][i] / p[2] for p in a], .5), 2))
        for w in range(100, 340, 10 if s == "F" else 20):
            h = 5 if s == "F" else 10
            a = [p for p in A if 24 <= p[1] < 40 and abs(p[2] - w) < h]
            if len(a) >= 300: print("  24-39 at", w, len(a), row([p[3][i] for p in a]), "xbw", round(q([p[3][i] / p[2] for p in a], .5), 2))
        marks = {"SQUAT": (135, 185, 225, 275, 315, 365, 405, 455, 495, 500, 600), "BENCH": (45, 65, 95, 115, 135, 155, 185, 200, 225, 275, 300, 315, 365, 405, 455, 495), "DEADLIFT": (135, 185, 225, 275, 315, 365, 405, 455, 495, 500, 585, 600, 700)}[lift]
        print("  at least", {m: f"{100 * sum(p[3][i] >= m - .75 for p in A) / len(A):.1f}" for m in marks})
        if s == "M" and lift == "BENCH":
            for m in (225, 315): print("  bench", m, "by body weight", {w: f"{100 * sum(p[3][1] >= m - .75 for p in a) / len(a):.0f}" for w in range(140, 281, 20) for a in [[p for p in A if abs(p[2] - w) < 10]] if len(a) >= 300})
        for m in {"SQUAT": (315, 405), "DEADLIFT": (405, 495, 500)}.get(lift, ()):
            if s == "M": print("  ", lift, m, "by body weight", {w: f"{100 * sum(p[3][i] >= m - .75 for p in a) / len(a):.0f}" for w in range(140, 281, 20) for a in [[p for p in A if abs(p[2] - w) < 10]] if len(a) >= 300})
