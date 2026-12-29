"""Pages made from the built home page's shell (header, styles, footer): the legal pages at /privacy/, /terms/,
/health-data/ and /support/, the guides at /guides/<slug>/, the guides list, the library pages (workouts, exercises,
features and tools, from src/library/), the 404 page and sitemap.xml. How to add a page: README.md, "Adding a page".
Called by build.py after it writes index.html. Guides are markdown in src/guides/ with a small header:

    ---
    title: ...            (the heading on the page)
    seo_title: ...        (optional; the title Google shows, when it should differ from the heading)
    description: ...      (what Google shows under the title; about 150 characters)
    date: 2026-11-30
    updated: 2026-12-15   (optional; shows "Updated" and goes in the sitemap)
    crumb: ...            (optional; a short name for the trail at the top, when the heading is long)
    related: slug, slug   (optional; comparison pages take it too, with full paths; up to three for "Keep reading", newest guides fill the rest; a library page is
                          its whole path, such as /workouts/3-day-full-body/)
    author: Hunter Torrance  (optional; only on pages Hunter puts his name to, linked to /about/; otherwise "By Kedge")
    reviewed_by: John     (optional; only once that trainer has actually read and signed off on the guide)
    reviewer_title: ...   (optional; default "certified personal trainer")
    sources:              (optional; "label | url" per line)
      - Name (year), what it found | https://...
    ---
"""
import datetime, html, json, os, pathlib, re
import embeds

import markdown

SITE = "https://kedge.fit"
ORG = {"@type": "Organization", "@id": f"{SITE}/#org", "name": "Kedge Fit", "url": f"{SITE}/",
       "logo": f"{SITE}/apple-touch-icon.png"}
LEGAL = [("privacy", "privacy.md", "Privacy Policy"), ("terms", "terms.md", "Terms of Service"),
         ("health-data", "health-data.md", "Consumer Health Data Privacy Policy"),
         ("community-rules", "community-rules.md", "Community Rules"), ("support", "support.md", "Support"),
         ("press", "press.md", "Press"), ("about", "about.md", "About Kedge"),
         ("giveaway", "giveaway.md", "Free-Year Giveaway: Official Rules")]
LANG_TAG = {"es": "es", "pt": "pt-BR", "fr": "fr-CA", "ja": "ja"}
LEGAL_LANGS = [
    ("es", "Volver a Kedge", [
        ("privacy", "Política de privacidad", "Cómo Kedge recopila, usa y protege tus datos. Tus datos nunca se venden."),
        ("terms", "Términos del servicio", "Los términos para usar Kedge, el coach de fuerza para iPhone y Apple Watch.")]),
    ("pt", "Voltar ao Kedge", [
        ("privacy", "Política de Privacidade", "Como o Kedge coleta, usa e protege seus dados. Seus dados nunca são vendidos."),
        ("terms", "Termos de Serviço", "Os termos para usar o Kedge, o treinador de força para iPhone e Apple Watch.")]),
    ("fr", "Retour à Kedge", [
        ("privacy", "Politique de confidentialité", "Comment Kedge recueille, utilise et protège vos renseignements. Vos données ne sont jamais vendues."),
        ("terms", "Conditions d’utilisation", "Les conditions d’utilisation de Kedge, le coach de musculation pour iPhone et Apple Watch.")]),
    # Hunter, Dec 15: Japanese users get the privacy summary with the notice on transfers to the US (APPI art. 28).
    ("ja", "Kedgeに戻る", [
        ("privacy", "プライバシーポリシー", "Kedgeが取得するデータ、利用目的、米国への移転について。データを販売することはありません。")]),
]
GUIDE_CSS = """<style>
.doc .meta { color: var(--graphite); font-size: 15px; margin: 0 0 32px; }
.doc .lede { font-size: 21px; }
.doc .try { margin-top: 48px; padding: 28px; background: var(--paper); border: 1px solid var(--rule); border-radius: 14px; }
.doc .try p { margin: 0 0 16px; }
.doc .try a.btn { display: inline-flex; align-items: center; height: 48px; padding: 0 20px; border-radius: 10px; background: var(--blue); color: #fff; font-weight: 700; text-decoration: none; }
.doc .sources { margin-top: 40px; font-size: 15px; color: var(--graphite); }
.doc .sources li { color: var(--graphite); }
.doc .try .more { margin: 16px 0 0; font-size: 15px; }
.doc .related { margin-top: 48px; }
.doc .related ul { list-style: none; padding: 0; margin: 12px 0; }
.doc .related li { padding: 12px 0; border-top: 1px solid var(--rule); }
.doc .related li:last-child { border-bottom: 1px solid var(--rule); }
.doc .related li a { font-weight: 700; color: var(--ink); text-decoration: none; }
.doc .related li a:hover, .doc .related li a:focus-visible { color: var(--blue); }
.guide-list { list-style: none; padding: 0; margin: 32px 0 0; }
.guide-list li { padding: 22px 0; border-top: 1px solid var(--rule); }
.guide-list li:last-child { border-bottom: 1px solid var(--rule); }
.guide-list a { font: 800 26px/1.2 var(--body); color: var(--ink); text-decoration: none; }
.guide-list a:hover, .guide-list a:focus-visible { color: var(--blue); }
.guide-list p { margin: 6px 0 0; color: var(--graphite); }
</style>"""

COMPARE_CSS = """<style>
.doc table { width: 100%; border-collapse: collapse; margin: 24px 0 8px; font-size: 16px; }
.doc th, .doc td { text-align: left; vertical-align: top; padding: 12px 10px; border-bottom: 1px solid var(--rule); }
.doc thead th { font-weight: 800; border-bottom: 2px solid var(--ink); }
.doc tbody td:first-child { font-weight: 700; width: 34%; }
.doc td .y, .doc td .n { font-size: 22px; font-weight: 800; line-height: 1; }
.doc td .y { color: var(--blue); }
.doc td .n { color: var(--rule); }
.doc td small { display: block; color: var(--graphite); font-size: 13px; margin-top: 4px; }
.doc .cta-big { margin: 56px 0 24px; background: var(--ink); color: #fff; border-radius: 20px; padding: 36px 28px; }
.doc .cta-big h2 { color: #fff; font-size: clamp(30px, 6vw, 44px); line-height: 1.15; margin: 0 0 16px; }
.doc .cta-big p { color: #D9DBD5; font-size: 18px; margin: 0 0 24px; }
.doc .cta-big .btn { display: inline-block; background: var(--blue); color: #fff; font-size: 18px; padding: 16px 28px; border-radius: 999px; text-decoration: none; font-weight: 800; }
.doc .cta-big .btn:hover, .doc .cta-big .btn:focus-visible { background: var(--blue-dark); }
.doc .cta-big .small { font-size: 14px; color: #A9ACA4; margin: 14px 0 0; }
@media (max-width: 560px) { .doc table { font-size: 14px; } .doc th, .doc td { padding: 10px 6px; } }
</style>"""


LIBRARY_CSS = """<style>
.doc .crumbs { margin: 0 0 28px; font-size: 16px; }
.doc .crumbs ol { list-style: none; display: flex; flex-wrap: wrap; gap: 4px 0; margin: 0; padding: 0; }
.doc .crumbs li { color: var(--graphite); }
.doc .crumbs li + li::before { content: "/"; margin: 0 9px; color: #8A8E94; }
.doc .crumbs a { font-weight: 600; }
.doc .scroll { overflow-x: auto; margin: 20px 0 24px; }
.doc .scroll table { margin: 0; }
.doc .scroll tbody td:first-child { width: auto; }
.doc thead:has(th:empty) th { padding-top: 0; }
.doc ol:not(.crumbs ol) { padding-left: 24px; margin: 0 0 16px; }
.doc ol:not(.crumbs ol) li { margin-bottom: 6px; }
.doc .diagram { margin: 28px 0; }
.doc .diagram svg { display: block; width: 100%; max-width: 440px; height: auto; }
.doc .diagram figcaption { margin-top: 10px; font-size: 15px; color: var(--graphite); }
.calc { margin: 28px 0 8px; padding: 24px; background: var(--paper); border: 2px solid var(--ink); border-radius: 14px; }
.calc [hidden] { display: none; }
.calc-row { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 16px; }
.calc label, .calc legend { font-weight: 600; font-size: 16px; padding: 0; }
.calc fieldset { border: 0; margin: 0; padding: 0; min-width: 0; }
.calc input[type="text"], .calc select { display: block; width: 100%; height: 52px; margin-top: 6px; padding: 0 14px; border: 1px solid #8A8E94; border-radius: 10px; background: #fff; color: var(--ink); font: 600 20px var(--body); }
.calc .units { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 6px; }
.calc .units label { position: relative; display: block; }
.calc fieldset input { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; opacity: 0; cursor: pointer; }
.calc fieldset span { display: flex; align-items: center; justify-content: center; height: 52px; border: 1px solid #8A8E94; border-radius: 10px; background: #fff; }
.calc fieldset input:checked + span { background: var(--ink); border-color: var(--ink); color: #fff; }
.calc fieldset input:focus-visible + span { outline: 3px solid var(--blue); outline-offset: 3px; }
.calc .lift-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin-top: 8px; }
.calc .lift-grid label { position: relative; display: block; }
.calc .lift-grid span { text-align: center; line-height: 1.15; min-height: 52px; height: 100%; padding: 6px; }
.calc .wu-sets { margin: 4px 0 10px; }
.calc .wu-sets td { font-size: 16px; font-variant-numeric: tabular-nums; }
.calc .wu-sets td:nth-child(2) { font-weight: 700; white-space: nowrap; }
.calc .wu-sets tbody tr:last-child td { font-weight: 700; }
.calc .ma-in { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin-top: 16px; }
.calc .ma-in input { width: 100%; box-sizing: border-box; }
.calc .ma-sets td { font-weight: 700; }
.calc .ma-sets td small { display: block; font-weight: 400; white-space: nowrap; }
.calc .plate-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(64px, 1fr)); gap: 8px; margin-top: 8px; }
.calc .plate-grid label { position: relative; display: block; }
.calc .bar-pic { display: flex; align-items: center; gap: 3px; min-height: 124px; margin-top: 14px; padding-left: 28px; overflow-x: auto; background: linear-gradient(#8A8E94, #8A8E94) left center / 100% 10px no-repeat; }
.calc .bar-pic i { flex: none; display: flex; align-items: center; justify-content: center; width: 34px; border-radius: 6px; background: var(--ink); color: #fff; font: 700 14px/1 var(--body); }
.doc .muscles { margin: 32px 0; }
.doc .muscles img { display: block; width: 100%; max-width: 440px; height: auto; margin: 0 auto; }
.doc .muscles figcaption { margin: 18px auto 0; max-width: 440px; font-size: 15px; line-height: 1.7; color: var(--graphite); }
.doc .muscles .key { display: inline-block; width: 12px; height: 12px; margin-right: 8px; border-radius: 3px; background: #2450DE; }
.doc .muscles .key.help { background: #9DB4F5; }
.doc ul.guide-list { padding-left: 0; }
.doc .hub-more a { margin-right: 14px; }
.doc .calc-step { margin: 24px 0 12px; font-weight: 600; font-size: 16px; }
.doc .calc h3 { margin: 24px 0 8px; font: 700 19px/1.3 var(--body); }
.doc .calc-tip { margin: 12px 0 0; font-size: 16px; }
.doc .calc-warm { margin: 0; font-size: 17px; }
.doc .calc-warm .work { font-weight: 700; }
.doc .calc-list { list-style: none; margin: 0; padding: 0; }
.doc .calc-list li { display: flex; justify-content: space-between; gap: 16px; margin: 0; padding: 8px 0; border-bottom: 1px solid #C6C8C1; }
.doc .calc-error { margin: 0; color: var(--red); font-weight: 600; }
.doc .calc-max { margin: 8px 0 4px; font-size: 16px; }
.doc .calc-max strong { display: block; font: 900 64px/1.05 var(--display); color: var(--ink); }
.doc .calc-note { margin: 10px 0 0; font-size: 15px; color: var(--graphite); }
@media (max-width: 560px) { .calc .lift-grid { grid-template-columns: 1fr 1fr; } .calc { padding: 18px 16px; } .calc-row { gap: 12px; } }
</style>"""

# The one button on every inner page: where it goes, what it says and the price line under it. On launch day change
# src/cta.json (destination "app-store", the App Store link, the new label and price line) and rebuild.
CTA = json.loads((pathlib.Path(__file__).parent / "cta.json").read_text())

# Library pages: src/library/<section>/<slug>.md -> /<section>/<slug>/. "status: draft" pages aren't built at all,
# except with KEDGE_DRAFTS=1 for a local look (then hidden from search and left out of the sitemap).
SECTIONS = ("workouts", "exercises", "features", "tools")
# A section with enough pages gets its own list page at /<section>/: name, page title, description, heading, first line.
HUBS = {
    "exercises": ("Exercises", "Barbell Exercise Guides: Form, Cues and Mistakes",
                  "Step-by-step guides to the main lifts: squat, bench press, deadlift, overhead press, rows and pull-ups, with cues, common mistakes and swaps.",
                  "Exercise guides", "How to do each lift, what usually goes wrong, and what to do instead if you can't do it."),
    "workouts": ("Workouts", "Free Workout Plans: Full Body, Upper/Lower, Dumbbell",
                 "Free strength workout plans with every set, rep and rest time. Pick by the days you have: 3-day full body, 4-day upper/lower or dumbbells only.",
                 "Workout plans", "Complete weeks you can start today. Pick the one that matches the days and equipment you really have."),
    "tools": ("Tools", "Free Lifting Calculators: One-Rep Max, Warm-Up, Plates",
              "Free lifting calculators: estimate your one-rep max by lift, get working weights and warm-up sets, and see which plates to load on each side.",
              "Lifting calculators", "Quick answers for the gym floor. Free, no account, and nothing you type is sent anywhere."),
}
NEEDED = ("title", "description", "card", "question", "date", "status", "crumb", "related")
WIDGETS = {"<!--ONE_REP_MAX-->": "one-rep-max.html", "<!--INJURY_RATES-->": "injury-rates.html", "<!--SQUAT_DIAGRAM-->": "squat-diagram.html",
           "<!--MOMENT_BAG-->": "moment-bag.html", "<!--MOMENT_SQUAT-->": "moment-squat.html",
           "<!--MOMENT_DEADLIFT-->": "moment-deadlift.html", "<!--PLATES-->": "plate-calculator.html",
           "<!--WARMUP-->": "warm-up-calculator.html",
           "<!--ATTEMPTS-->": "meet-attempts.html",
           "<!--RANK-->": "strength-rank.html",
           "<!--HYROX-->": "hyrox-planner.html"}


def _widgets(body_html):
    for mark, name in WIDGETS.items():
        if mark in body_html:
            body_html = body_html.replace(mark, (pathlib.Path(__file__).parent / "widgets" / name).read_text())
    return body_html


UMAMI_ID = "c7f8feaa-1248-434c-9dfb-aab343dc529a"   # same public ID as src/template.html


def _meta(head, title, desc, url, kind="website"):
    t, d, u = html.escape(title), html.escape(desc, quote=True), html.escape(url, quote=True)
    head = re.sub(r"<title>.*?</title>", f"<title>{t}</title>", head, count=1, flags=re.S)
    head = re.sub(r'<meta name="description" content="[^"]*">', f'<meta name="description" content="{d}">', head, count=1)
    head = re.sub(r'<link rel="canonical" href="[^"]*">', f'<link rel="canonical" href="{u}">', head, count=1)
    head = re.sub(r'<meta property="og:type" content="[^"]*">', f'<meta property="og:type" content="{kind}">', head, count=1)
    head = re.sub(r'<meta property="og:url" content="[^"]*">', f'<meta property="og:url" content="{u}">', head, count=1)
    for k in ("og:title", "twitter:title"):
        head = re.sub(rf'<meta (property|name)="{k}" content="[^"]*">', rf'<meta \1="{k}" content="{t}">', head, count=1)
    for k in ("og:description", "twitter:description"):
        head = re.sub(rf'<meta (property|name)="{k}" content="[^"]*">', rf'<meta \1="{k}" content="{d}">', head, count=1)
    return re.sub(r'<script type="application/ld\+json">.*?</script>\n?', "", head, flags=re.S)


def page(shell, title, desc, path, body, ld=None, kind="website", css=""):
    """The home page with its <main> swapped for `body`, its own title, description and link, and no scripts."""
    url = SITE + path
    head, rest = shell.split("</head>", 1)
    head = _meta(head, title, desc, url, kind)
    if ld:
        head += '<script type="application/ld+json">' + json.dumps(ld, ensure_ascii=False, separators=(",", ":")) + "</script>\n"
    head += css
    # Count visits on every inner page too (same cookie-free Umami tag as the home page), so each guide shows up on its own.
    head += '<script defer src="https://cloud.umami.is/script.js" data-website-id="' + UMAMI_ID + '"></script>\n'
    rest = re.sub(r'<main id="home">.*?</main>', f'<main class="doc">\n  <div class="wrap">\n{body}\n  </div>\n</main>', rest, count=1, flags=re.S)
    rest = re.sub(r"<script>.*?</script>\n?", "", rest, flags=re.S)          # home-page behaviour only
    rest = rest.replace('<a class="mark" href="#">', '<a class="mark" href="/">').replace('href="#join"', 'href="/#join"')
    rest = re.sub(r'<a class="join" [^>]*>[^<]*</a>', lambda m: (
        f'<a class="join" href="{html.escape(CTA["href"], quote=True)}" data-cta="header" data-dest="{CTA["destination"]}">'
        f'{html.escape(CTA["header_label"])}</a>'), rest, count=1)
    return head + '<script defer src="/count.js?v=1"></script>\n</head>' + rest


def cta_button(placement):
    return (f'<a class="btn" href="{html.escape(CTA["href"], quote=True)}" data-cta="{placement}" '
            f'data-dest="{CTA["destination"]}">{html.escape(CTA["label"])}</a>')


def crumbs(items):
    """The visible trail at the top of a page and the same trail for Google. `items`: (name, path), this page last."""
    lis = "".join(f'<li><a href="{p}">{html.escape(n)}</a></li>' for n, p in items[:-1])
    nav = f'    <nav class="crumbs" aria-label="Breadcrumb"><ol>{lis}<li aria-current="page">{html.escape(items[-1][0])}</li></ol></nav>\n'
    ld = {"@type": "BreadcrumbList", "itemListElement": [
        {"@type": "ListItem", "position": i, "name": n, "item": SITE + p} for i, (n, p) in enumerate(items, 1)]}
    return nav, ld


def _md(text):
    """Markdown with tables; a table wider than a phone scrolls inside its own box."""
    out = markdown.markdown(text, extensions=["tables"])
    body = out.replace("<table>", '<div class="scroll"><table>').replace("</table>", "</table></div>")
    return re.sub(r">(\d+) (sec|min)</td>", ">\\1\u00a0\\2</td>", body)


def library(root, drafts=False):
    """The library pages as (header, path, text, section), checked: a page with something missing stops the build."""
    out, bad = [], []
    for section in SECTIONS:
        for f in sorted((root / "library" / section).glob("*.md")):
            meta, md = _front(f.read_text())
            missing = [k for k in NEEDED if not meta.get(k)]
            if missing:
                bad.append(f"{f.name}: missing {', '.join(missing)}")
                continue
            if not re.fullmatch(r"[a-z0-9]+(-[a-z0-9]+)*", f.stem):
                bad.append(f"{f.name}: use lower-case words joined by hyphens")
            if meta["status"] not in ("draft", "live"):
                bad.append(f"{f.name}: status must be draft or live")
            if meta["status"] == "live" or drafts:
                out.append((meta, f"/{section}/{f.stem}/", md, section))
    if bad:
        raise SystemExit("Library pages need fixing:\n  " + "\n  ".join(bad))
    return out


def _front(text):
    m = re.match(r"---\n(.*?)\n---\n", text, re.S)
    meta, sources, cur = {}, [], None
    for line in m.group(1).splitlines():
        if line.startswith("  - ") and cur == "sources":
            label, _, link = line[4:].partition(" | ")
            sources.append((label.strip(), link.strip()))
        elif ":" in line:
            k, _, v = line.partition(":")
            cur = k.strip()
            v = v.strip().strip('"')
            if v:
                meta[cur] = v
    meta["sources"] = sources
    return meta, text[m.end():]


def _guides(root):
    out = []
    for f in sorted((root / "guides").glob("*.md")):
        meta, _ = _front(f.read_text())
        out.append((meta, f"/guides/{f.stem}/", datetime.date.fromisoformat(meta["date"])))
    out.sort(key=lambda g: (g[2], g[0]["title"]), reverse=True)
    return out


def _live_compares(root):
    """Approved comparison pages, as (short name, path, description), alphabetical."""
    out = []
    for f in sorted((root / "compare").glob("*.md")) if (root / "compare").exists() else []:
        meta, _ = _front(f.read_text())
        if meta.get("status") == "live" and not meta.get("roundup"):
            out.append((meta.get("competitor") or f.stem.split("-vs-")[-1].replace("-", " ").title().replace("Stndrd", "STNDRD"), f"/compare/{f.stem}/", meta["description"]))
    return out


def compare_links(root):
    """The "How Kedge compares" line on the home page (empty until a comparison page is live)."""
    items = _live_compares(root)
    if not items:
        return ""
    links = "".join(f'<li><a href="{p}">Kedge vs {html.escape(n)}</a></li>' for n, p, _ in items)
    return (f'<nav class="compare-links" aria-label="How Kedge compares"><h3>Weighing other apps?</h3>'
            f'<ul>{links}</ul><a class="all" href="/compare/">All comparisons</a></nav>')


def guide_deck(root):
    """The swipeable guide cards under the home page's FAQ."""
    cards = []
    for i, (m, p, _) in enumerate(_guides(root), 1):
        blurb = m.get("card") or m["description"].split(". ")[0].rstrip(".") + "."
        cards.append(f'          <a class="gcard" href="{p}">'
                     f'<h4>{html.escape(m["title"])}</h4><p>{html.escape(blurb)}</p><span class="go">Read the guide</span></a>')
    if not cards:
        return ""
    return ('        <div class="deck">\n          <div class="deck-head"><h3>Guides for real weeks</h3><a href="/guides/">See all</a></div>\n'
            '          <div class="stack" aria-label="Strength training guides, one at a time">\n' + "\n".join(cards) +
            '\n          </div>\n          <div class="deck-nav"><button type="button" class="prev">Previous</button>'
            '<button type="button" class="next">Next guide</button><span class="count" aria-live="polite"></span></div>\n        </div>')


def _author(meta):
    """The author for Google: the person named in the header's `author:` line, or Kedge."""
    return {"@type": "Person", "@id": f"{SITE}/about/#hunter", "name": meta["author"], "url": f"{SITE}/about/"} if meta.get("author") else {"@id": f"{SITE}/#org"}


def _latest(meta):
    """The day a page last changed: the latest of when it came out, was updated or had its facts checked."""
    return max(meta[k] for k in ("date", "updated", "checked") if meta.get(k))


def _byline(meta, when=None):
    """The author's name, and under it the date (Hunter, Dec 24: no job title, and no separate "facts checked" date,
    because checking a page is updating it)."""
    who = f'<a href="/about/" rel="author">{html.escape(meta["author"])}</a>' if meta.get("author") else "Kedge"
    lines = [f"By {who}", f'Last updated {datetime.date.fromisoformat(_latest(meta)).strftime("%B %-d, %Y")}']
    if meta.get("reviewed_by"):
        lines.append(f'Reviewed by {html.escape(meta["reviewed_by"])}, '
                     f'{html.escape(meta.get("reviewer_title", "certified personal trainer"))}')
    return "<br>".join(lines)


def _related(path, meta, all_guides, lib, n=3, more=("/guides/", "All guides")):
    """Up to three other pages: the ones named in the header's `related:` line first, then the newest guides."""
    guides = [(m["title"], p) for m, p, _ in all_guides if p != path]
    pages = dict((p, n) for n, p in guides + [(m["title"], p) for m, p, _, _ in lib] + [("How Kedge compares", "/compare/")]
                 + [(m["title"], f"/compare/{f.stem}/") for f in sorted((pathlib.Path(__file__).parent / "compare").glob("*.md"))
                    for m in [_front(f.read_text())[0]] if m.get("status") == "live"])
    want = [w if w.startswith("/") else f"/guides/{w}/" for w in (w.strip() for w in meta.get("related", "").split(",")) if w]
    drafts = {f"/{f.parent.name}/{f.stem}/" for f in (pathlib.Path(__file__).parent / "library").glob("*/*.md")}
    want = [w for w in want if w in pages or w not in drafts]   # a page still in draft is left out until it's live
    missing = [w for w in want if w not in pages]
    if missing:
        raise SystemExit(f"{path}: related page not found: {', '.join(missing)}")
    picked = [(pages[w], w) for w in want]
    picked += [g for g in guides if g not in picked]
    items = "".join(f'<li><a href="{p}">{html.escape(t)}</a></li>' for t, p in picked[:max(n, len(want))])
    return (f'<nav class="related" aria-label="More guides"><h2>Keep reading</h2><ul>{items}</ul>'
            f'<p><a href="{more[0]}">{more[1]}</a></p></nav>') if items else ""


def _write(root, path, text):
    out = root.parent / path.strip("/") / "index.html"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(text)


def build(shell, root, fill, support_extra):
    urls = [(f"{SITE}/", None)]

    for slug, fn, title in LEGAL:
        if not (root / "legal" / fn).exists():  # Community Rules exist only where the follow feed does
            continue
        md = fill((root / "legal" / fn).read_text())
        if slug == "support":
            md = md.replace("We answer within 1–2 business days.", "We answer within 1–2 business days." + support_extra, 1)
        # The home page's #anchors become real pages here.
        for a in ("privacy", "terms", "health-data", "support", "community-rules"):
            md = md.replace(f"](#{a})", f"](/{a}/)")
        body = '    <a class="back" href="/">← Back to Kedge</a>\n' + markdown.markdown(md)
        desc = {"privacy": "How Kedge collects, uses and protects your data. Your data is never sold.",
                "terms": "The terms for using Kedge, the strength training coach for iPhone and Apple Watch.",
                "health-data": "How Kedge handles consumer health data under Washington's My Health My Data Act and similar laws.",
                "community-rules": "The rules for posting and commenting on Kedge's follow feed.",
                "support": "Get help with Kedge: email, phone and mail. We answer within 1–2 business days.",
                "press": "Kedge press kit: key facts, the founder, logos and the press contact for the strength coach for iPhone and Apple Watch.",
                "giveaway": "Official rules for Kedge's free-year giveaway on Instagram and TikTok: US residents 18+, ends December 31, 2026. No purchase necessary.",
                "about": "Why Kedge exists: a strength coach for iPhone and Apple Watch, started by a Detroit powerlifter, that plans your lifting around a busy life."}[slug]
        ld = None
        if slug == "about":
            ld = {"@context": "https://schema.org", "@graph": [
                {"@type": "AboutPage", "url": f"{SITE}/about/", "name": title, "mainEntity": {"@id": f"{SITE}/about/#hunter"}},
                {"@type": "Person", "@id": f"{SITE}/about/#hunter", "name": "Hunter Torrance", "url": f"{SITE}/about/",
                 "jobTitle": "Founder", "worksFor": {"@id": f"{SITE}/#org"}}, ORG]}
        _write(root, f"/{slug}/", page(shell, f"{title} | Kedge", desc, f"/{slug}/", body, ld))
        urls.append((f"{SITE}/{slug}/", None))

    # Founder price page (Hunter, Dec 18): src/founder-price.md -> /founder-price/. The offer ends January 19, 2027.
    # On launch day, change the button to the App Store offer link and reword the steps. Delete the .md after the offer.
    src = root / "founder-price.md"
    if src.exists():
        body = ('    <a class="back" href="/">← Back to Kedge</a>\n'
                + markdown.markdown(src.read_text(), extensions=["tables"]).replace("<p>", '<p class="lede">', 1)
                + '<section class="cta-big"><h2>Be there on day one.</h2><p>Leave your email on our home page and we\'ll send you the $99.99 link '
                  'when Kedge launches.</p><a class="btn" href="/#enter">Get the $99.99 link</a><p class="small">7-day free trial, '
                  'then $99.99 for your first year of Coach Pro, then $149.99 a year until you cancel. Sign up by January 19, 2027. '
                  'US price.</p></section>')
        out = page(shell, "Founder price: your first year for $99.99 | Kedge",
                   "Sign up by January 19, 2027 and your first year of Kedge Coach Pro is $99.99, then $149.99 a year. Open to everyone, after a 7-day free trial.",
                   "/founder-price/", body, css=GUIDE_CSS + COMPARE_CSS)
        _write(root, "/founder-price/", out)
        urls.append((f"{SITE}/founder-price/", None))

    # Translated Privacy Policy and Terms (Hunter, Dec 6: for Spanish, Brazilian Portuguese and Canadian French sign-ups).
    # src/legal/<lang>/<doc>.md -> /<lang>/privacy/ and /<lang>/terms/. The English pages control (each says so).
    for lang, back, texts in LEGAL_LANGS:
        for slug, title, desc in texts:
            src = root / "legal" / lang / f"{slug}.md"
            if not src.exists():
                continue
            md = fill(src.read_text())
            # Links between policies: the home page's #anchors become real pages (Health data is English only).
            md = md.replace("](#health-data)", "](/health-data/)").replace("](#privacy)", f"](/{lang}/privacy/)") \
                   .replace("](#terms)", f"](/{lang}/terms/)").replace("](#support)", "](/support/)")
            body = f'    <a class="back" href="/">← {back}</a>\n' + markdown.markdown(md)
            path = f"/{lang}/{slug}/"
            text = page(shell, f"{title} | Kedge", desc, path, body)
            text = re.sub(r'<html lang="[^"]*">', f'<html lang="{LANG_TAG[lang]}">', text, count=1)
            text = text.replace("</head>", f'<link rel="alternate" hreflang="en" href="{SITE}/{slug}/">\n'
                                           f'<link rel="alternate" hreflang="{LANG_TAG[lang]}" href="{SITE}{path}">\n</head>', 1)
            _write(root, path, text)
            urls.append((SITE + path, None))

    all_guides = _guides(root)
    lib = library(root, drafts=os.environ.get("KEDGE_DRAFTS") == "1")
    for section in SECTIONS:   # a page set back to draft, renamed or deleted leaves the site
        for old in (root.parent / section).glob("*/index.html"):
            if f"/{section}/{old.parent.name}/" not in [p for _, p, _, _ in lib]:
                old.unlink()
                if not any(old.parent.iterdir()):
                    old.parent.rmdir()
    guides = []
    for f in sorted((root / "guides").glob("*.md")):
        meta, md = _front(f.read_text())
        slug, path = f.stem, f"/guides/{f.stem}/"
        when = datetime.date.fromisoformat(meta["date"])
        paras = md.strip().split("\n\n")
        # The last paragraph is the Kedge line; it gets its own box with a link to try it.
        main_md, kedge = "\n\n".join(paras[:-1]), paras[-1]
        body_html = _widgets(_md(main_md))
        body_html = body_html.replace("<p>", '<p class="lede">', 1)
        src = ""
        if meta["sources"]:
            src = '<div class="sources"><h2>Sources</h2><ul>' + "".join(
                f'<li><a href="{html.escape(u, quote=True)}" rel="nofollow noopener">{html.escape(l)}</a></li>'
                for l, u in meta["sources"]) + "</ul></div>"
        trail, trail_ld = crumbs([("Kedge", "/"), ("Guides", "/guides/"), (meta.get("crumb") or meta["title"], path)])
        body = (f'{trail}<h1>{html.escape(meta["title"])}</h1>\n'
                f'<p class="meta">{_byline(meta, when)}</p>\n{body_html}\n'
                f'<div class="try">{markdown.markdown(kedge)}{cta_button("guide-end")}'
                f'<p class="more">{html.escape(CTA["fine_print"])} New here? <a href="/">See how Kedge plans around your week</a>.</p></div>\n'
                f'{_related(path, meta, all_guides, lib)}\n'
                f'{src}\n<p class="meta" style="margin-top:32px">General information, not medical advice.</p>')
        ld = {"@context": "https://schema.org", "@graph": [
            {"@type": "Article", "headline": meta["title"], "description": meta["description"],
             "datePublished": meta["date"], "dateModified": _latest(meta),
             "author": _author(meta), "publisher": {"@id": f"{SITE}/#org"},
             "mainEntityOfPage": SITE + path, "image": f"{SITE}/og.png",
             **({"reviewedBy": {"@type": "Person", "name": meta["reviewed_by"],
                                "jobTitle": meta.get("reviewer_title", "Certified personal trainer")}}
                if meta.get("reviewed_by") else {})}, ORG,
            trail_ld]}
        _write(root, path, page(shell, f'{meta.get("seo_title") or meta["title"]} | Kedge', meta["description"], path, body, ld, "article", GUIDE_CSS + COMPARE_CSS + LIBRARY_CSS))
        guides.append((meta, path, when))
        urls.append((SITE + path, _latest(meta)))

    # Comparison pages: src/compare/<slug>.md -> /compare/<slug>/. "status: draft" pages are built for Hunter to
    # review but hidden from search (noindex), left out of the sitemap and not linked from anywhere. Changing the
    # header to "status: live" (after he approves) indexes them and adds them to the sitemap.
    for f in sorted((root / "compare").glob("*.md")) if (root / "compare").exists() else []:
        meta, md = _front(f.read_text())
        path, live = f"/compare/{f.stem}/", meta.get("status") == "live"
        paras = md.strip().split("\n\n")
        body_html = markdown.markdown("\n\n".join(paras[:-1]), extensions=["tables"]).replace("<p>", '<p class="lede">', 1)
        src = ""
        if meta["sources"]:
            src = '<div class="sources"><h2>Where these facts come from</h2><ul>' + "".join(
                f'<li><a href="{html.escape(u, quote=True)}" rel="nofollow noopener">{html.escape(l)}</a></li>'
                for l, u in meta["sources"]) + "</ul></div>"
        rival = meta.get("competitor") or f.stem.split("-vs-")[-1].replace("-", " ").title().replace("Stndrd", "STNDRD")
        trail, trail_ld = crumbs([("Kedge", "/"), ("Compare apps", "/compare/"), (meta["crumb"] if meta.get("roundup") else f"Kedge vs {rival}", path)])
        body = (f'{trail}<h1>{html.escape(meta["title"])}</h1>\n'
                f'<p class="meta">{_byline(meta)}</p>\n{body_html}\n'
                f'<section class="cta-big"><h2>{html.escape(meta.get("cta_title", "Win a free year of Kedge."))}</h2>'
                f'{markdown.markdown(paras[-1])}{cta_button("compare-end")}'
                f'<p class="small">{html.escape(CTA["fine_print"])}</p></section>\n'
                f'{_related(path, meta, all_guides, lib, more=("/compare/", "All comparisons"))}\n'
                f'{src}\n<p class="meta" style="margin-top:32px">Other apps\' names belong to their owners. Kedge isn\'t '
                f'affiliated with them. Prices change, so check each app\'s own page before you buy.</p>')
        out = page(shell, f'{meta["title"]} | Kedge', meta["description"], path, body,
                   {"@context": "https://schema.org", **trail_ld}, "article", GUIDE_CSS + COMPARE_CSS + LIBRARY_CSS)
        if not live:
            out = out.replace("</title>", '</title>\n<meta name="robots" content="noindex, nofollow">', 1)
        _write(root, path, out)
        if live:
            urls.append((SITE + path, meta.get("updated", meta["checked"])))

    live = _live_compares(root)
    if live:
        rounds = ""   # roundups ("roundup: yes") list several apps, so they sit above the one-to-one pages
        for f in sorted((root / "compare").glob("*.md")):
            meta, _ = _front(f.read_text())
            if meta.get("roundup") and meta.get("status") == "live":
                rounds += f'<li><a href="/compare/{f.stem}/">{html.escape(meta["title"])}</a><p>{html.escape(meta["description"])}</p></li>\n'
        items = "\n".join(f'<li><a href="{p}">Kedge vs {html.escape(n)}</a><p>{html.escape(d)}</p></li>' for n, p, d in live)
        body = ('    <a class="back" href="/">← Back to Kedge</a>\n<h1>How Kedge compares</h1>\n'
                '<p class="lede">Side by side with the apps people ask us about, with every claim sourced and dated.</p>\n'
                f'<ul class="guide-list">\n{rounds}{items}\n</ul>')
        _write(root, "/compare/", page(shell, "Kedge vs other workout apps | Kedge",
                                        "Kedge side by side with other strength training apps on price, planning, food logging, form checks and coach chat. Every claim sourced and dated.",
                                        "/compare/", body, css=GUIDE_CSS))
        urls.append((f"{SITE}/compare/", None))

    for meta, path, md, section in lib:
        paras = md.strip().split("\n\n")
        body_html = _md("\n\n".join(paras[:-1])).replace("<p>", '<p class="lede">', 1)
        body_html = _widgets(body_html)
        src = ""
        if meta["sources"]:
            src = '<div class="sources"><h2>Sources</h2><ul>' + "".join(
                f'<li><a href="{html.escape(u, quote=True)}" rel="nofollow noopener">{html.escape(l)}</a></li>'
                for l, u in meta["sources"]) + "</ul></div>"
        trail, trail_ld = crumbs([("Kedge", "/")] + ([(HUBS[section][0], f"/{section}/")] if section in HUBS else []) + [(meta["crumb"], path)])
        body = (f'{trail}<h1>{html.escape(meta["title"])}</h1>\n'
                f'<p class="meta">{_byline(meta, None)}</p>\n{body_html}\n'
                + (f'<p>Run a gym or a fitness site? <a href="/embed/#{path.split("/")[2]}">Put this calculator on your own website</a>, free.</p>\n'
                   if section == "tools" and path.split("/")[2] in embeds.TOOLS else "") +
                f'<div class="try">{markdown.markdown(paras[-1])}{cta_button(section + "-end")}'
                f'<p class="more">{html.escape(CTA["fine_print"])}</p></div>\n'
                f'{_related(path, meta, all_guides, lib)}\n{src}\n'
                f'<p class="meta" style="margin-top:32px">General information, not medical advice.</p>')
        when = {"datePublished": meta["date"], "dateModified": _latest(meta)}
        if section == "tools":
            main = {"@type": "WebApplication", "name": meta["title"], "description": meta["description"], "url": SITE + path,
                    "applicationCategory": "HealthApplication", "operatingSystem": "Any", "isAccessibleForFree": True,
                    "publisher": {"@id": f"{SITE}/#org"}}
        elif section == "features":
            main = {"@type": "WebPage", "name": meta["title"], "description": meta["description"], "url": SITE + path,
                    "publisher": {"@id": f"{SITE}/#org"}, **when}
        else:
            main = {"@type": "Article", "headline": meta["title"], "description": meta["description"], **when,
                    "author": _author(meta), "publisher": {"@id": f"{SITE}/#org"},
                    "mainEntityOfPage": SITE + path, "image": f"{SITE}/og.png"}
        out = page(shell, f'{meta.get("seo_title") or meta["title"]} | Kedge', meta["description"], path, body,
                   {"@context": "https://schema.org", "@graph": [main, ORG, trail_ld]},
                   "website" if section in ("tools", "features") else "article", GUIDE_CSS + COMPARE_CSS + LIBRARY_CSS)
        if meta["status"] != "live":
            out = out.replace("</title>", '</title>\n<meta name="robots" content="noindex, nofollow">', 1)
        else:
            urls.append((SITE + path, _latest(meta)))
        _write(root, path, out)

    for section, (name, title, desc, h1, lede) in HUBS.items():
        live = [(m, p) for m, p, _, sec in lib if sec == section and m["status"] == "live"]
        if not live:
            continue
        trail, trail_ld = crumbs([("Kedge", "/"), (name, f"/{section}/")])
        lis = "\n".join(f'<li><a href="{p}">{html.escape(m["title"])}</a><p>{html.escape(m["card"])}</p></li>' for m, p in live)
        more = " ".join(f'<a href="/{o}/">{HUBS[o][0]}</a>' for o in HUBS if o != section)
        body = (f'{trail}<h1>{h1}</h1>\n<p class="lede">{lede}</p>\n<ul class="guide-list">\n{lis}\n</ul>\n'
                + ('<p><strong>Have a website?</strong> <a href="/embed/">Put these calculators on it</a>, free.</p>\n' if section == "tools" else "") +
                f'<p class="hub-more">Also on Kedge: {more} <a href="/guides/">Guides</a></p>\n'
                f'<div class="try"><p>Kedge, a strength coach app for iPhone and Apple Watch, puts all of this into one plan and changes it when your week does. '
                f'<a href="/features/adaptive-workouts/">See how Kedge adjusts your week</a>.</p>{cta_button(section + "-list")}'
                f'<p class="more">{html.escape(CTA["fine_print"])}</p></div>')
        ld = {"@context": "https://schema.org", "@graph": [
            {"@type": "CollectionPage", "name": h1, "description": desc, "url": f"{SITE}/{section}/", "publisher": {"@id": f"{SITE}/#org"},
             "mainEntity": {"@type": "ItemList", "itemListElement": [
                 {"@type": "ListItem", "position": i, "url": SITE + p, "name": m["title"]} for i, (m, p) in enumerate(live, 1)]}}, ORG, trail_ld]}
        _write(root, f"/{section}/", page(shell, f"{title} | Kedge", desc, f"/{section}/", body, ld, "website", GUIDE_CSS + COMPARE_CSS + LIBRARY_CSS))
        urls.append((f"{SITE}/{section}/", max(m.get("updated", m["date"]) for m, _ in live)))

    # Calculators for other people's websites: src/embeds.py -> /embed/
    embeds.build(root, page, shell, crumbs, ORG, GUIDE_CSS + COMPARE_CSS + LIBRARY_CSS, LIBRARY_CSS, UMAMI_ID,
                 {p.split("/")[2]: m["title"] for m, p, _, sec in lib if sec == "tools" and m["status"] == "live"})
    urls.append((f"{SITE}/embed/", None))

    guides.sort(key=lambda g: (g[2], g[0]["title"]), reverse=True)
    items = "\n".join(f'<li><a href="{p}">{html.escape(m["title"])}</a><p>{html.escape(m["description"])}</p></li>'
                      for m, p, _ in guides)
    body = ('    <a class="back" href="/">← Back to Kedge</a>\n<h1>Guides</h1>\n'
            '<p class="lede">Plain answers to the questions that come up when you lift around real life.</p>\n'
            f'<ul class="guide-list">\n{items}\n</ul>')
    extra = "\n".join(f'<li><a href="{p}">{html.escape(m["title"])}</a><p>{html.escape(m["card"])}</p></li>'
                      for m, p, _, _ in lib if m["status"] == "live")
    if extra:
        body += f'\n<h2>Workouts, exercises and tools</h2>\n<ul class="guide-list">\n{extra}\n</ul>'
    _write(root, "/guides/", page(shell, "Strength training guides | Kedge",
                                  "Practical strength training guides: missed workouts, coming back after a break, "
                                  "progressive overload, training on bad sleep and home gyms.", "/guides/", body, css=GUIDE_CSS))
    urls.insert(1, (f"{SITE}/guides/", None))
    urls.append((f"{SITE}/ambassadors/", None))

    # A wrong address gets this page (GitHub Pages serves 404.html with a real 404 status).
    body = ('<h1>That page isn\'t here.</h1>\n<p class="lede">The link may be old, or the address has a typo.</p>\n'
            '<ul>\n<li><a href="/">Kedge home</a></li>\n<li><a href="/guides/">Strength training guides</a></li>\n'
            '<li><a href="/compare/">How Kedge compares</a></li>\n<li><a href="/support/">Support</a></li>\n</ul>')
    out = page(shell, "Page not found | Kedge", "This page doesn't exist. Find Kedge's guides, app comparisons and support.", "/404.html", body)
    out = re.sub(r'<link rel="canonical"[^>]*>\n', "", out, count=1)
    (root.parent / "404.html").write_text(out.replace("</title>", '</title>\n<meta name="robots" content="noindex">', 1))

    sm = ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
    for u, mod in urls:
        # A date only where a page has a real one: Google ignores dates it finds to be wrong.
        sm.append(f"  <url><loc>{u}</loc>" + (f"<lastmod>{mod}</lastmod>" if mod else "") + "</url>")
    sm.append("</urlset>")
    (root.parent / "sitemap.xml").write_text("\n".join(sm) + "\n")
    n_legal = sum((root / "legal" / f).exists() for _, f, _ in LEGAL)
    print(f"built {n_legal} legal pages, {len(guides)} guides, {len(lib)} library pages, the guides list and sitemap.xml ({len(urls)} links)")
