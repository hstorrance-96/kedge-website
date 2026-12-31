"""Recounts every number on /guides/powerlifting-attempt-selection/ from the OpenPowerlifting CSV, with plain Python.
Run: python3 -I src/stats/meet_attempts.py <openpowerlifting-*.csv>
Rows: raw, full-power (SBD), adults 18+, men and women, meets since 2021, no-shows and doping disqualifications left out,
each lifter once per meet (first division alphabetically), first attempts recorded on all three lifts.
The opener table uses every counted entry, whether or not all three openers were recorded."""
import csv, sys
from collections import defaultdict
LIFTS = ("Squat", "Bench", "Deadlift")
best = {}
num = lambda s: float(s) if s else None
with open(sys.argv[1], newline="", encoding="utf-8") as f:
    for r in csv.DictReader(f):
        if r["Event"] != "SBD" or r["Equipment"] != "Raw" or r["Date"] < "2021-01-01" or r["Sex"] not in "MF" or r["Place"] in ("NS", "DD"): continue
        if not r["Age"] or float(r["Age"]) < 18: continue
        k = (r["Name"], r["Sex"], r["Date"], r["MeetName"])
        if k in best and best[k][0] <= r["Division"]: continue
        best[k] = (r["Division"], [[num(r[f"{l}{i}Kg"]) for i in (1, 2, 3)] for l in LIFTS])
rows = [v[1] for v in best.values() if all(a[0] is not None for a in v[1])]
print("entries", len(rows), "lifters", len({k[0] for k, v in best.items() if all(a[0] is not None for a in v[1])}))
for i, l in enumerate(LIFTS):
    made = [[0, 0] for _ in range(3)]; jump = defaultdict(lambda: [0, 0]); after = defaultdict(lambda: [0, 0]); out = [0, 0]
    for r in rows:
        a = r[i]
        for n, x in enumerate(a):
            if x: made[n][0] += x > 0; made[n][1] += 1
        if a[0] < 0: out[1] += 1; out[0] += not any(x and x > 0 for x in a)
        if a[1] and a[1] > 0 and a[2] and abs(a[2]) > a[1]:
            j = (abs(a[2]) - a[1]) / a[1]; b = "under 2.5" if j < .025 else "2.5-5" if j < .05 else "5-7.5" if j < .075 else "7.5-10" if j < .1 else "10+"
            jump[b][0] += a[2] > 0; jump[b][1] += 1
        if a[0] > 0 and a[1] and a[1] < 0 and a[2]:
            b = "same" if abs(a[2]) == abs(a[1]) else "more" if abs(a[2]) > abs(a[1]) else "less"
            after[b][0] += a[2] > 0; after[b][1] += 1
    pct = lambda p: f"{100 * p[0] / p[1]:.1f}% of {p[1]}"
    print(l, [pct(m) for m in made], "| third by jump", {k: pct(v) for k, v in sorted(jump.items())}, "| after a missed second", {k: pct(v) for k, v in after.items()}, "| missed opener, no lift", pct(out))
full = [sum(x > 0 for a in r for x in a) for r in rows if all(x for a in r for x in a)]
print("took all nine", len(full), "made nine", full.count(9) / len(full), "seven or more", sum(n >= 7 for n in full) / len(full))

# Openers against the lifter's best made lift at any counted meet in the 365 days before (the "What should you open with?" table).
from datetime import date
day = lambda d: date.fromisoformat(d).toordinal()
hist = defaultdict(dict)
for (name, sex, d, meet), v in best.items():
    h = hist[(name, sex)].setdefault(day(d), [0, 0, 0])
    for i, a in enumerate(v[1]): h[i] = max([h[i]] + [x for x in a if x and x > 0])
op = [defaultdict(lambda: [0, 0]) for _ in LIFTS]
for (name, sex, d, meet), v in best.items():
    t = day(d); past = [h for dd, h in hist[(name, sex)].items() if t - 365 <= dd < t]
    for i, a in enumerate(v[1]):
        old = max((h[i] for h in past), default=0)
        if not old or a[0] is None: continue
        z = abs(a[0]) / old; b = "1 under 88%" if z < .88 else "2 88-94%" if z < .94 else "3 94-100%" if z < 1 else "4 at or above"
        op[i][b][0] += a[0] > 0; op[i][b][1] += 1
for i, l in enumerate(LIFTS): print(l, "opener made, by share of past-year best", {k: pct(v) for k, v in sorted(op[i].items())})
