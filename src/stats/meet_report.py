"""Recounts every number in Kedge's yearly State of the Plates report and redraws its charts and downloads.
Run: python3 src/stats/meet_report.py <openpowerlifting-*.csv> <out folder> <folder with Barlow and Big Shoulders .ttf>
Needs duckdb, pandas, matplotlib. Data: OpenPowerlifting (public domain).
Results counted: raw (no wraps or suits), full meets, adults 18+, a good lift on all three, no disqualifications or no-shows."""
import json, pathlib, sys, textwrap
import duckdb, matplotlib, numpy as np, pandas as pd
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib import font_manager as fm
SRC, OUT, FONTS = sys.argv[1], pathlib.Path(sys.argv[2]), pathlib.Path(sys.argv[3]); OUT.mkdir(parents=True, exist_ok=True)
LB, SINCE, NOW, THEN = .45359237, 2021, 2026, 2016
c = duckdb.connect(); c.execute("set threads=1")   # one thread, so ties always break the same way
cols = "Name,Sex,Event,Equipment,TRY_CAST(Age AS DOUBLE) age,TRY_CAST(BodyweightKg AS DOUBLE) bw,Place,TRY_CAST(Dots AS DOUBLE) dots,State,Federation fed,Date dt,MeetCountry,MeetState,MeetName,TRY_CAST(TotalKg AS DOUBLE) t"
for l, k in (("Squat", "s"), ("Bench", "b"), ("Deadlift", "d")):
    cols += f",TRY_CAST(Best3{l}Kg AS DOUBLE) {k}" + "".join(f",TRY_CAST({l}{i}Kg AS DOUBLE) {k}{i}" for i in (1, 2, 3))
c.execute(f"create table r0 as select {cols} from read_csv('{SRC}',all_varchar=true,header=true)")
# One performance entered in several divisions is listed once per division. Count it once.
c.execute("create table r as select * exclude kk from (select *,row_number() over(partition by Name,Sex,dt,fed,MeetName,MeetState,Event,Equipment,s1,s2,s3,b1,b2,b3,d1,d2,d3,s,b,d,t order by Place,age,bw) kk from r0) where kk=1")
c.execute("create table m as select *,year(dt::date) y from r where Event='SBD' and Equipment='Raw' and Sex in('M','F') and Place not in('DQ','DD','NS') and age>=18 and bw>30 and s>0 and b>0 and d>0 and t>0")
c.execute(f"create table best as select * from (select *,row_number() over(partition by Name,Sex order by t desc,dt,MeetName,age,bw) rn from m where y>={SINCE}) where rn=1")
df = lambda q: c.execute(q).fetchdf()
N = dict(zip(("entries", "meets"), c.execute(f"select count(*),count(distinct (dt,fed,MeetName,MeetState)) from m where y>={SINCE}").fetchone()))
N["lifters"] = c.execute("select count(*) from best").fetchone()[0]; N["last"] = str(c.execute("select max(dt) from r").fetchone()[0])
save = lambda d, n: d.to_csv(OUT / f"{n}.csv", index=False)
# 1. Bench clubs, at each lifter's best meet
best = df("select Sex,age,bw,dots,s,b,d,State,MeetCountry from best order by Name,Sex"); best["g"] = pd.cut(best.age, [18, 24, 40, 50, 60, 200], right=False, labels=["18-23", "24-39", "40-49", "50-59", "60+"])
rows = []
for sx in "MF":
    for g in ["All ages", *best.g.cat.categories]:
        z = best[(best.Sex == sx) & ((best.g == g) | (g == "All ages"))]
        rows.append([{"M": "Men", "F": "Women"}[sx], g, len(z)] + [round(100 * (z.b / LB >= w - .75).mean(), 2) for w in (135, 225, 315, 405)])
clubs = pd.DataFrame(rows, columns=["sex", "age", "lifters", "pct_bench_135", "pct_bench_225", "pct_bench_315", "pct_bench_405"]); save(clubs, "bench-clubs")
# 2. Strength by age: median Dots, five-year smoothing
rows = []
for sx in "MF":
    z = best[best.Sex == sx]; g = z.groupby(np.floor(z.age)).dots.agg(["median", "size"]); g = g[g["size"] >= 100]
    sm = g["median"].rolling(5, center=True, min_periods=3).mean()
    rows += [[{"M": "Men", "F": "Women"}[sx], int(a), int(g["size"][a]), round(g["median"][a], 1), round(sm[a], 1)] for a in g.index]; N["peak_" + sx] = int(sm.idxmax())
age = pd.DataFrame(rows, columns=["sex", "age", "lifters", "median_dots", "smoothed"]); save(age, "strength-by-age")
# 3. The same lifter a year later: 3+ years after their first meet, best lifts in back-to-back years, 2013 on.
#    Don't use the by-lift rows to say which lift fades fastest: everyone's squat rose about 9% in ten years, and that hides aging in the squat.
w = df("""with a as(select *,min(dt::date) over(partition by Name,Sex) f from m where Name not like '%#%') select Name,Sex,y,max(s) s,max(b) b,max(d) d,max(t) t,max(age) age,min(year(f)) f from a group by 1,2,3 order by 1,2,3""")
p = w.groupby(["Name", "Sex"]).shift(1); ok = (w.y - p.y == 1) & (p.y - p.f >= 3) & (w.y >= 2013) & (w.age - p.age).between(0, 2.1); z = w[ok].copy(); L = ["s", "b", "d", "t"]
for k in L: z["g" + k] = np.log(w[ok][k] / p[ok][k]) * 100
z["mid"] = (w.age + p.age)[ok] / 2; rng = np.random.default_rng(7); rows = []
for sx in "MF":
    for lo, hi in ((18, 30), (30, 40), (40, 50), (50, 60), (60, 70), (70, 80)):
        v = z[(z.Sex == sx) & (z.mid >= lo) & (z.mid < hi)]; ids, inv = np.unique(v.Name.values, return_inverse=True); G = v[["g" + k for k in L]].values
        o = np.array([(G * k[:, None]).sum(0) / k.sum() for k in (rng.poisson(1, len(ids))[inv] for _ in range(1000))])
        for i, k in enumerate(("squat", "bench", "deadlift", "total")): rows.append([{"M": "Men", "F": "Women"}[sx], f"{lo}-{hi - 1}", k, len(ids), len(v), *(round(x, 2) for x in (G[:, i].mean(), *np.quantile(o[:, i], [.025, .975])))])
fade = pd.DataFrame(rows, columns=["sex", "age", "lift", "lifters", "year_pairs", "pct_change_per_year", "low95", "high95"]); save(fade, "same-lifter-change"); N["pairs"] = int(ok.sum()); N["pair_lifters"] = int(z.groupby(["Name", "Sex"]).ngroups)
span = w.groupby(["Name", "Sex"]).agg(a=("age", "min"), z=("age", "max"), n=("y", "size")); sel = span[(span.a <= 30) & (span.z >= 38) & (span.n >= 5)].index
lw = w.set_index(["Name", "Sex"]).loc[sel].reset_index(); pk = lw.loc[lw.groupby(["Name", "Sex"]).t.idxmax()]; N["long"] = {s: [int(n), float(a)] for s, n, a in pk.groupby("Sex").age.agg(["size", "median"]).reset_index().values}
# 3b. Different people: median lift by age against ages 25-34 at the same body weight (5 kg steps)
best["wb"] = best.bw // 5; young = best[best.age.between(25, 34.99)].groupby(["Sex", "wb"])[["s", "b", "d"]]; ref = young.median()[young.size() >= 100]
j = best.join(ref, on=["Sex", "wb"], rsuffix="0").dropna(subset=["s0"]); v = j[(j.Sex == "M") & (j.age >= 60) & (j.age < 65)]; N["men_60_64_vs_25_34"] = {k: round(float((v[k] / v[k + "0"]).median() * 100), 1) for k in "sbd"}
# 4. Attempts
rows = []
for k, n in zip("sbd", ("squat", "bench", "deadlift")):
    for i in (1, 2, 3):
        a, q = c.execute(f"select count(*),100*avg(({k}{i}<0)::int) from r where {k}{i}<>0 and Event='SBD' and Equipment='Raw' and age>=18 and Sex in('M','F') and Place not in('DD','NS') and dt>='{SINCE}-01-01'").fetchone(); rows.append([n, i, a, round(q, 1)])
att = pd.DataFrame(rows, columns=["lift", "attempt", "attempts_taken", "pct_missed"]); save(att, "missed-attempts")
N["nine"] = round(c.execute(f"select 100*avg((s1>0 and s2>0 and s3>0 and b1>0 and b2>0 and b3>0 and d1>0 and d2>0 and d3>0)::int) from m where y>={SINCE} and s1<>0 and b1<>0 and d1<>0").fetchone()[0], 1)
# 5. The decade: each lifter's best meet of the year
dec = df(f"select case Sex when 'M' then 'Men' else 'Women' end sex,y as year,count(*) lifters,round(median(s)/{LB}) squat_lb,round(median(b)/{LB}) bench_lb,round(median(d)/{LB}) deadlift_lb,round(median(bw)/{LB}) body_weight_lb,round(median(dots),1) median_dots from (select *,row_number() over(partition by Name,Sex,y order by t desc,dt,MeetName,age,bw) k from m where y>=2013) where k=1 group by 1,2 order by 1,2"); save(dec, "by-year")
# 6. States: where each lifter ranks among US lifters of the same sex and age group, by Dots
ST = "AL AK AZ AR CA CO CT DE FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY DC".split()
us = best[(best.MeetCountry == "USA") & best.State.isin(ST)].copy(); us["pc"] = us.groupby(["Sex", "g"], observed=True).dots.rank(pct=True) * 100; rows = []
for s, g in us.groupby("State"):
    bs = np.median(rng.choice(g.pc.values, (1000, len(g))), 1); rows.append([s, len(g), *(round(x, 1) for x in (g.pc.median(), *np.quantile(bs, [.025, .975]))), "yes" if len(g) >= 300 else "too few to rank"])
st = pd.DataFrame(rows, columns=["state", "lifters", "median_percentile", "low95", "high95", "ranked"]).sort_values("median_percentile", ascending=False); save(st, "states"); N["us"] = len(us)
# 7. The year: every meet, any age, any gear. Weight moved = each good attempt once, or the best lifts where a meet didn't publish attempts (a floor).
YR = f"dt>='{NOW}-01-01' and dt<'{NOW + 1}-01-01'"; who = "count(distinct (Name,Sex))"; Y = N["year"] = {}
one = lambda q: c.execute(q).fetchone()
Y["lifters"], Y["meets"], Y["countries"] = one(f"select {who},count(distinct (dt,fed,MeetName,MeetState)),count(distinct MeetCountry) from r where {YR} and Place<>'NS'")
legs = " union ".join(f"select Name,Sex,dt,MeetName,'{k}' l,{i} n,{k}{i} w from r where {YR} and {k}{i}<>0" for k in "sbd" for i in (1, 2, 3))
c.execute(f"create table tries as {legs}")   # union drops repeats, such as the same bench entered in two events
c.execute("create table bests as " + " union ".join(f"select Name,Sex,dt,MeetName,'{k}' l,0 n,{k} w from r where {YR} and {k}>0 and {k}1 is null and {k}2 is null and {k}3 is null" for k in "sbd"))
Y["attempts"], Y["good"], a = one("select count(*),count(*) filter(w>0),sum(w) filter(w>0) from tries"); Y["best_only"], b_ = one("select count(*),sum(w) from bests x where not exists(select 1 from tries t where t.Name=x.Name and t.Sex=x.Sex and t.dt=x.dt and t.l=x.l)")
Y["million_lb"] = round((a + b_) / LB / 1e6, 1); Y["tonnes"] = round((a + b_) / 1000)
Y["favorite"] = {k: [float(w), round(w / LB), n] for k, w, n in c.execute("select l,w,n from (select l,w,count(*) n,row_number() over(partition by l order by count(*) desc,w) z from tries where w>0 group by 1,2) where z=1 order by 1").fetchall()}
Y["most_missed"] = [[k, float(w), round(w / LB), n] for k, w, n in c.execute("select l,-w,count(*) n from tries where w<0 group by 1,2 order by n desc,2 limit 3").fetchall()]
Y["big_day"] = [str(x) for x in one(f"select dt,{who} n,count(distinct (fed,MeetName,MeetState)) from r where {YR} and Place<>'NS' group by 1 order by n desc limit 1")]
Y["pct_saturday"] = round(one(f"select 100*avg((dayofweek(dt::date)=6)::int) from r where {YR} and Place<>'NS'")[0], 1)
Y["states"] = c.execute(f"select MeetState,{who} n from r where {YR} and MeetCountry='USA' and Place<>'NS' group by 1 order by n desc limit 3").fetchall()
Y["pct_first_meet"] = round(one(f"with f as(select Name,Sex,min(dt) f from r where Place<>'NS' group by 1,2) select 100*avg((f>='{NOW}-01-01')::int) from f where exists(select 1 from r where r.Name=f.Name and r.Sex=f.Sex and {YR} and Place<>'NS')")[0], 1)
pr = " ".join(f"max({k}) filter(y<{NOW}) o{k},max({k}) filter(y={NOW}) n{k}," for k in "sbdt").rstrip(",")
Y["returning"], Y["pct_any_pr"], Y["pct_total_pr"] = (round(float(x), 1) for x in one(f"with b as(select Name,Sex,{pr} from m where y<={NOW} group by 1,2) select count(*),100*avg((ns>os or nb>ob or nd>od)::int),100*avg((nt>ot)::int) from b where ot is not null and nt is not null"))
c.execute(f"create table by26 as select * from (select *,row_number() over(partition by Name,Sex order by t desc,dt,MeetName,age,bw) z from m where y={NOW}) where z=1")
Y["club"] = {x[0]: [x[1]] + [round(v, 1) for v in x[2:]] for x in c.execute(f"select Sex,count(*),100*avg((b>=s)::int),100*avg((s>d)::int),100*avg((d>=3*bw)::int),100*avg((d>=2*bw)::int),100*avg((b>=bw)::int),100*avg((t>={999.25 * LB})::int) from by26 group by 1 order by 1").fetchall()}
json.dump(N, open(OUT / "numbers.json", "w"), indent=1)

# ---- charts ----
for f in FONTS.glob("*.ttf"): fm.fontManager.addfont(str(f))
BG, INK, SOFT, RULE = "#F4F4F0", "#15171A", "#4A4E55", "#C6C8C1"; COL = {"squat": "#2450E0", "bench": "#C9591A", "deadlift": "#1F8F78"}
plt.rcParams.update({"font.family": "Barlow", "font.size": 17, "text.color": INK, "axes.edgecolor": RULE, "axes.labelcolor": SOFT, "xtick.color": SOFT, "ytick.color": SOFT, "figure.facecolor": BG, "axes.facecolor": BG, "savefig.facecolor": BG, "axes.spines.top": False, "axes.spines.right": False, "axes.spines.left": False, "ytick.major.size": 0, "xtick.major.size": 0})
D = dict(fontproperties=fm.FontProperties(fname=str(FONTS / "display.ttf")))
FOOT = f"Kedge's {NOW} State of the Plates  ·  kedge.fit  ·  Data: OpenPowerlifting, {SINCE} to Dec {NOW}"
def fig(title, sub, h=8.4, bottom=.13, left=.06, foot=FOOT, top=.72):
    f = plt.figure(figsize=(8, h), dpi=200); a = f.add_axes([left, bottom, .96 - left, top - bottom]); f.text(.045, 1 - .4 / h, title, fontsize=29, va="top", **D); f.text(.045, 1 - 1.0 / h, textwrap.fill(sub, 64), fontsize=16.5, color=SOFT, va="top", linespacing=1.3); f.text(.045, .25 / h, foot, fontsize=11.5, color=SOFT); return f, a
def done(f, n): f.savefig(OUT / f"{n}.png"); plt.close(f)
def key(f, h, items, x=.045, y=None):
    y = y or 1 - 1.93 / h
    for n, col in items: f.text(x, y, "■", color=col, fontsize=18, va="center", fontfamily="DejaVu Sans"); f.text(x + .034, y, n, fontsize=17, va="center"); x += .055 + .0155 * len(n)
A = clubs[clubs.age == "All ages"].set_index("sex")
f, a = fig("Who can bench 2, 3 or 4 plates?", f"Share of competitive lifters who made each weight at their best meet, {SINCE} to {NOW}", bottom=.17); X = np.arange(3)
for i, (sx, col) in enumerate((("Men", COL["squat"]), ("Women", COL["bench"]))):
    v = [A.loc[sx, f"pct_bench_{k}"] for k in (225, 315, 405)]; a.bar(X + (i - .5) * .3, v, .28, color=col)
    for x, q in zip(X, v): a.text(x + (i - .5) * .3, q + 1.5, "0%" if q == 0 else "<0.1%" if q < .1 else f"{q:.1f}%" if q < 10 else f"{q:.0f}%", ha="center", fontsize=20, fontweight="semibold")
a.set_xticks(X, ["2 plates\n225 lb", "3 plates\n315 lb", "4 plates\n405 lb"], fontsize=20); a.set_yticks([]); a.set_ylim(0, 96); key(f, 8.4, (("Men", COL["squat"]), ("Women", COL["bench"]))); done(f, "bench-clubs")
f, a = fig("Strongest in the mid to late 20s", "Median Dots score at each age (total, adjusted for body weight). Different people at each age")
for sx, col in (("Men", COL["squat"]), ("Women", COL["bench"])):
    g = age[age.sex == sx]; a.plot(g.age, g.smoothed, color=col, lw=2.6); i = g.smoothed.idxmax(); x, q = g.age[i], g.smoothed[i]; a.plot(x, q, "o", ms=11, color=col, mec=BG, mew=2); a.text(max(x, 25), q + 8, f"{sx} peak: {x}", ha="center", fontsize=18, fontweight="semibold")
a.grid(axis="y", color=RULE, lw=.8); a.set_axisbelow(True); a.set_ylim(200, 410); a.tick_params(axis="y", pad=2); a.set_position([.115, .15, .845, .59]); a.set_xlabel("Age", labelpad=2); done(f, "strength-by-age")
f, a = fig("Keep competing, keep your total", "Average yearly change in the same lifter's total, starting 3 years after their first meet", bottom=.14, foot=FOOT.replace(f"{SINCE} to", "2013 to")); G = ["30-39", "40-49", "50-59", "60-69", "70-79"]
for i, (sx, col) in enumerate((("Men", COL["squat"]), ("Women", COL["bench"]))):
    v = fade[(fade.sex == sx) & (fade.lift == "total")].set_index("age").loc[G]; x = np.arange(5) + (i - .5) * .36; a.bar(x, v.pct_change_per_year, .34, color=col); a.vlines(x, v.low95, v.high95, color=INK, lw=1.3)
    for q, u, l, h in zip(x, v.pct_change_per_year, v.low95, v.high95): a.text(q, h + .06 if u >= -.1 else l - .06, "0" if abs(u) < .05 else f"{u:+.1f}".replace("-", "\u2212"), ha="center", va="bottom" if u >= -.1 else "top", fontsize=16)
a.axhline(0, color=INK, lw=1.2); a.set_xticks(range(5), ["30s", "40s", "50s", "60s", "70s"], fontsize=20); a.set_yticks([]); a.set_ylim(-2.5, 2.5); key(f, 8.4, (("Men", COL["squat"]), ("Women", COL["bench"]))); f.text(.955, 1 - 1.93 / 8.4, "% per year. Lines: 95% range", fontsize=13.5, color=SOFT, ha="right", va="center"); done(f, "same-lifter-change")
f, a = fig("The third bench is a coin flip", f"Share of attempts missed, by lift and attempt, {SINCE} to {NOW}")
for i, k in enumerate(COL):
    v = att[att.lift == k].set_index("attempt").pct_missed; x = np.arange(3) + (i - 1) * .27; a.bar(x, v, .25, color=COL[k])
    for q, u in zip(x, v): a.text(q, u + .9, f"{u:.0f}%", ha="center", fontsize=18, fontweight="semibold")
a.set_xticks(range(3), ["First attempt", "Second", "Third"], fontsize=20); a.set_yticks([]); a.set_ylim(0, 57); key(f, 8.4, [(k.title(), v) for k, v in COL.items()]); done(f, "missed-attempts")
f, a = fig("Squats grew. Men's bench barely moved.", f"Median lift at meets in {THEN} (hollow) and {NOW} (solid), in pounds", left=.265, foot=FOOT.replace(f"{SINCE} to", f"{THEN} and")); yy, lab = 0, []
for sx in ("Women", "Men"):
    u, v = (dec[(dec.sex == sx) & (dec.year == q)].iloc[0] for q in (THEN, NOW))
    for k in ("deadlift", "bench", "squat"):
        p0, p1 = u[k + "_lb"], v[k + "_lb"]; a.plot([p0, p1], [yy, yy], color=COL[k], lw=5, solid_capstyle="round", alpha=.45); a.plot(p0, yy, "o", ms=13, mfc=BG, mec=COL[k], mew=2.6); a.plot(p1, yy, "o", ms=13, color=COL[k]); a.text(p0 - 14, yy, f"{p0:.0f}", ha="right", va="center", fontsize=17, color=SOFT); a.text(p1 + 14, yy, f"{p1:.0f}  (+{p1 - p0:.0f} lb)", va="center", fontsize=18, fontweight="semibold"); lab.append((yy, f"{sx}: {k}")); yy += 1
    yy += .5
a.set_yticks([l[0] for l in lab], [l[1] for l in lab], fontsize=19, color=INK); a.set_xlim(75, 690); a.set_xticks([]); a.set_ylim(-.6, yy - .9); a.spines["bottom"].set_visible(False); done(f, "decade")
R = st[st.ranked == "yes"].reset_index(drop=True); T = R.head(20)
f, a = fig("The strongest states, pound for pound", "Where a state's typical lifter ranks among US lifters of the same sex and age. 50 is average.", h=12, bottom=.105, left=.09, top=.86)
a.hlines(range(20), T.low95, T.high95, color=COL["squat"], lw=6, alpha=.3); a.plot(T.median_percentile, range(20), "o", ms=12, color=COL["squat"], mec=BG, mew=2)
for i, r in T.iterrows(): a.text(65.3, i, f"{r.lifters:,}", va="center", ha="right", fontsize=15, color=SOFT)
a.text(65.3, -1.05, "Lifters", ha="right", fontsize=15, color=SOFT); a.axvline(50, color=INK, lw=1, ls=(0, (4, 4))); a.set_yticks(range(20), T.state, fontsize=17, color=INK); a.set_ylim(19.6, -1.4); a.set_xlim(44, 65.5); a.set_xticks([45, 50, 55, 60]); a.set_xlabel("Percentile. Bars: 95% range. Where they overlap, order could flip.", fontsize=14.5); a.grid(axis="x", color=RULE, lw=.8); a.set_axisbelow(True); done(f, "states")
print(json.dumps(N)); print(clubs.to_string()); print(att.to_string()); print(dec[dec.year.isin([THEN, NOW])].to_string()); print(fade[fade.lift == "total"].to_string()); print(R.head(10).to_string()); print(R.tail(4).to_string())
