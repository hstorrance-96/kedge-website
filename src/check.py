"""Checks the built site before it goes out:  python3 src/check.py     (publish.sh runs it and stops on a problem)
Plain Python, no installs. Looks at the files on disk, not the live site."""
import collections, html, json, pathlib, re, sys

ROOT = pathlib.Path(__file__).parent.parent
SITE = "https://kedge.fit"
bad, notes = [], []


def read(path):
    f = ROOT / path.strip("/")
    f = f / "index.html" if f.is_dir() else f
    return f.read_text() if f.is_file() else None


def exists(path):
    f = ROOT / path.strip("/")
    return f.is_file() or (f / "index.html").is_file()


def one(pattern, text):
    m = re.search(pattern, text, re.S | re.I)
    return html.unescape(m[1]).strip() if m else ""


urls = re.findall(r"<loc>(.*?)</loc>", (ROOT / "sitemap.xml").read_text())
paths = [u.replace(SITE, "", 1) for u in urls]
for p, n in collections.Counter(paths).items():
    if n > 1:
        bad.append(f"{p}: in the sitemap {n} times")
seen, linked = {"title": {}, "description": {}}, collections.Counter()
for p in paths:
    t = read(p)
    if t is None:
        bad.append(f"{p}: in the sitemap but there is no page")
        continue
    body = re.sub(r"<(script|style|svg)\b.*?</\1>", " ", t.split("<body", 1)[-1], flags=re.S)
    title, desc = one(r"<title>(.*?)</title>", t), one(r'<meta name="description" content="([^"]*)"', t)
    if one(r'<link rel="canonical" href="([^"]*)"', t) != SITE + p:
        bad.append(f"{p}: its canonical address isn't itself")
    if "noindex" in one(r'<meta name="robots" content="([^"]*)"', t):
        bad.append(f"{p}: hidden from search (noindex) but in the sitemap")
    if len(re.findall(r"<h1\b", body)) != 1:
        bad.append(f"{p}: needs exactly one main heading (h1)")
    for kind, text in (("title", title), ("description", desc)):
        if not text:
            bad.append(f"{p}: no {kind}")
        elif text in seen[kind]:
            bad.append(f"{p}: same {kind} as {seen[kind][text]}")
        seen[kind][text] = p
    if len(desc) > 165:
        notes.append(f"{p}: description is {len(desc)} characters; Google usually cuts it near 155")
    for image in re.findall(r"<img\b[^>]*>", body):
        if "alt=" not in image:
            bad.append(f"{p}: an image has no alt text")
    for ld in re.findall(r'<script type="application/ld\+json">(.*?)</script>', t, re.S):
        try:
            data = json.loads(ld)
        except ValueError:
            bad.append(f"{p}: broken structured data")
            continue
        for item in data.get("@graph", [data]):
            if item.get("@type") == "BreadcrumbList":
                trail = [html.unescape(re.sub(r"<[^>]+>", "", x)) for x in re.findall(r"<li[^>]*>(.*?)</li>", one(r'<nav class="crumbs"[^>]*>(.*?)</nav>', t) or "", re.S)]
                if trail != [x["name"] for x in item["itemListElement"]]:
                    bad.append(f"{p}: the breadcrumb on the page doesn't match the one for Google")
    for link in set(re.findall(r'href="(/[^"]*)"', t)):
        target = re.split(r"[?#]", link)[0]
        if target != p:
            linked[target] += 1
        if not exists(target):
            bad.append(f"{p}: broken link to {link}")
        elif not target.endswith("/") and "." not in target.rsplit("/", 1)[-1]:
            bad.append(f"{p}: link to {link} is missing its last slash")
for p in paths:
    if p != "/" and not linked[p]:
        notes.append(f"{p}: no other listed page links to it")
for f in ROOT.glob("src/library/*/*.md"):
    p = f"/{f.parent.name}/{f.stem}/"
    live = re.search(r"^status:\s*live\s*$", f.read_text(), re.M)
    if live and p not in paths:
        bad.append(f"{p}: live but not in the sitemap (rebuild)")
    if not live and (p in paths or (ROOT / p.strip("/") / "index.html").exists()):
        bad.append(f"{p}: a draft is on the site (rebuild without KEDGE_DRAFTS)")
# The research standard (src/RESEARCH.md; Hunter, Dec 23, 2026)
NOT_SOURCES = re.compile(r"//(www\.|m\.|old\.|en\.)*(google|bing|wikipedia|reddit|quora|medium|youtube|chatgpt|healthline|verywellfit|menshealth|scribd)\.", re.I)
for f in [*ROOT.glob("src/guides/*.md"), *ROOT.glob("src/library/*/*.md")]:
    kind = "guides" if f.parent.name == "guides" else f.parent.name
    parts = f.read_text().split("---\n", 2)
    if kind == "features" or len(parts) < 3 or re.search(r"^status:\s*draft", parts[1], re.M):
        continue
    page = f"/{kind}/{f.stem}/"
    day = lambda key: (re.search(rf"^{key}:\s*(\S+)", parts[1], re.M) or [None, ""])[1]
    links = [u.strip().rstrip("/") for u in re.findall(r"^  - .*\|(.*)$", parts[1], re.M)]
    changed, faults = max(day("date"), day("updated")), []
    if not day("researched"):
        faults.append("no research pass")
    elif day("researched") < changed:
        faults.append("changed since its research pass")
    need = 1 if kind == "tools" else 3
    if len(links) < need or len(links) != len(re.findall(r"^  - ", parts[1], re.M)):
        faults.append(f"needs at least {need} source(s), each with a link")
    if need == 3 and sum(u in parts[2] for u in links) < 2:
        faults.append("fewer than 2 sources linked in the text")
    faults += [f"not a real source: {u}" for u in links if NOT_SOURCES.search(u)]
    if faults and changed > "2026-12-23":
        bad.append(f"{page}: {'; '.join(faults)} (see src/RESEARCH.md)")
    elif faults:
        notes.append(f"{page}: {'; '.join(faults)}")
# After launch (cta.json points at the App Store) nothing may ask people to join the waitlist or the beta, or say Kedge
# is still coming (Hunter, Dec 23). Pages about data we hold (privacy) and the FAQ for waitlist members are fine.
if json.loads((ROOT / "src/cta.json").read_text())["destination"] == "app-store":
    OLD = re.compile(r"(get|claim|reserve) (my|your|a) free (first )?month|join the (waitlist|beta)|kedge launches (january|when|on january)"
                     r"|when does kedge launch|when kedge launches|<form class=\"signup\"|href=\"/?#join\"|launching (in|on) january", re.I)
    for f in ROOT.rglob("*.html"):
        rel = f.relative_to(ROOT).as_posix()
        if rel.startswith(("src/", "admin/", ".git", "node_modules/")):
            continue
        body = re.sub(r"<style.*?</style>", "", f.read_text(errors="ignore"), flags=re.S)
        for hit in sorted({m.group(0).lower() for m in OLD.finditer(body)}):
            bad.append(f"/{rel}: still says \"{hit}\" after launch")
# Links between pages (src/RESEARCH.md; Hunter, Dec 27, 2026): every guide, comparison, calculator, workout and exercise names at
# least 3 pages to read next, and at least 2 other pages of that kind link to it. The menu, footer and list pages don't count.
ARTICLE = re.compile(r"^/(guides|compare|tools|workouts|exercises|features)/[^/]+/$")
articles = [p for p in paths if ARTICLE.match(p)]
ways_in = {p: set() for p in articles}
for p in articles:
    for target in re.findall(r'href="(/[^"?#]*)', one(r"<main\b[^>]*>(.*?)</main>", read(p) or "")):
        if target in ways_in and target != p:
            ways_in[target].add(p)
for p in articles:
    _, kind, slug, _ = p.split("/")
    f = ROOT / "src" / (kind if kind in ("guides", "compare") else f"library/{kind}") / f"{slug}.md"
    named = [w for w in one(r"\nrelated:([^\n]*)", "\n" + f.read_text().split("---\n", 2)[1]).split(",") if w.strip()] if f.is_file() else []
    if len(named) < 3:
        bad.append(f"{p}: name at least 3 pages on its related: line, it has {len(named)} (see src/RESEARCH.md)")
    if len(ways_in[p]) < 2:
        bad.append(f"{p}: only {len(ways_in[p])} other page(s) link to it; add it to the related: line of at least 2 that fit (see src/RESEARCH.md)")
missing = (ROOT / "404.html").read_text() if (ROOT / "404.html").exists() else ""
if "noindex" not in missing:
    bad.append("404.html: missing, or not hidden from search")
if f"Sitemap: {SITE}/sitemap.xml" not in (ROOT / "robots.txt").read_text():
    bad.append("robots.txt: doesn't point to the sitemap")

# This repo is public. Only what a visitor may see belongs in it; the rest lives in the private repo.
import subprocess
OURS = {"info@kedge.fit", "support@kedge.fit", "press@kedge.fit", "privacy@kedge.fit", "legal@kedge.fit", "you@example.com", "sam@example.com"}
PRIVATE_NAME = re.compile(r"(^|/)(notes?|todo|plan|draft|drafts|private|internal|agreement|contract|cases-[a-z])([-_.][^/]*)?$|\.(pdf|docx?|xlsx?|pem|key|env)$", re.I)
SECRET = re.compile(r"sk-ant-|sk_live_|xkeysib-|ghp_[A-Za-z0-9]{20}|github_pat_|AKIA[0-9A-Z]{16}|BEGIN [A-Z ]*PRIVATE KEY|service_role|eyJ[A-Za-z0-9_-]{30,}\.[A-Za-z0-9_-]{20,}")
EMAIL = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[a-z]{2,}")
PUBLIC_ANYWAY = {"src/ambassadors/agreement.md"}   # the ambassador terms, shown on the site
tracked = subprocess.run(["git", "ls-files", "-co", "--exclude-standard"], cwd=ROOT, capture_output=True, text=True).stdout.split("\n")
for name in filter(None, tracked):
    f = ROOT / name
    if not f.is_file():
        continue
    if name in PUBLIC_ANYWAY:
        pass
    elif PRIVATE_NAME.search(name):
        bad.append(f"{name}: looks private (notes, drafts, agreements and documents belong in the private repo)")
        continue
    if f.suffix.lower() not in (".html", ".md", ".js", ".json", ".py", ".txt", ".css", ".sh", ".xml", ".csv", ".svg"):
        continue
    text = f.read_text(errors="replace")
    if name != "src/check.py" and SECRET.search(text):
        bad.append(f"{name}: holds something that looks like a key or token")
    others = {e.lower() for e in EMAIL.findall(text)} - OURS
    others = {e for e in others if not e.endswith((".png", ".jpg", ".webp", ".svg", ".js", ".css"))}
    if others:
        bad.append(f"{name}: holds an email address that isn't Kedge's ({len(others)}); personal details stay out of this repo")

for n in notes:
    print("note:", n)
for b in bad:
    print("PROBLEM:", b)
print(f"checked {len(paths)} pages: {len(bad)} problems, {len(notes)} notes")
sys.exit(1 if bad else 0)
