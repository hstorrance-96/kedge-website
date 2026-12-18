"""Pages made from the built home page's shell (header, styles, footer): the legal pages at /privacy/, /terms/,
/health-data/ and /support/, the guides at /guides/<slug>/, the guides list, and sitemap.xml.
Called by build.py after it writes index.html. Guides are markdown in src/guides/ with a small header:

    ---
    title: ...
    description: ...      (what Google shows under the title; about 150 characters)
    date: 2026-11-30
    updated: 2026-12-15   (optional; shows "Updated" and goes in the sitemap)
    related: slug, slug   (optional; up to three guides for "Keep reading", newest fill the rest)
    reviewed_by: John     (optional; only once that trainer has actually read and signed off on the guide)
    reviewer_title: ...   (optional; default "certified personal trainer")
    sources:              (optional; "label | url" per line)
      - Name (year), what it found | https://...
    ---
"""
import datetime, html, json, pathlib, re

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
    return head + "</head>" + rest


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
        if meta.get("status") == "live":
            out.append((meta.get("competitor") or f.stem.split("-vs-")[-1].replace("-", " ").title(), f"/compare/{f.stem}/", meta["description"]))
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


def _byline(meta, when):
    """By Kedge · "Last updated" (Hunter, Dec 18; the publish date when never updated) · when the facts were checked · reviewer."""
    day = lambda d: datetime.date.fromisoformat(d).strftime("%B %-d, %Y")
    parts = [f"By Kedge · Last updated {day(meta.get('updated') or meta['date'])}"]
    if meta.get("checked"):
        parts.append(f"Facts checked {day(meta['checked'])}")
    if meta.get("reviewed_by"):
        parts.append(f'Reviewed by {html.escape(meta["reviewed_by"])}, '
                     f'{html.escape(meta.get("reviewer_title", "certified personal trainer"))}')
    return " · ".join(parts)


def _related(slug, meta, all_guides, n=3):
    """Up to three other guides: the ones named in the header's `related:` line first, then the newest."""
    others = [(m, p) for m, p, _ in all_guides if p != f"/guides/{slug}/"]
    want = [w.strip() for w in meta.get("related", "").split(",") if w.strip()]
    picked = [g for w in want for g in others if g[1] == f"/guides/{w}/"]
    picked += [g for g in others if g not in picked]
    items = "".join(f'<li><a href="{p}">{html.escape(m["title"])}</a></li>' for m, p in picked[:n])
    return (f'<nav class="related" aria-label="More guides"><h2>Keep reading</h2><ul>{items}</ul>'
            f'<p><a href="/guides/">All guides</a></p></nav>') if items else ""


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
                "giveaway": "Official rules for Kedge's free-year giveaway on Instagram: US residents 18+, ends December 31, 2026. No purchase necessary.",
                "about": "Why Kedge exists: a strength coach for iPhone and Apple Watch, started by a Detroit powerlifter, that plans your lifting around a busy life."}[slug]
        _write(root, f"/{slug}/", page(shell, f"{title} | Kedge", desc, f"/{slug}/", body))
        urls.append((f"{SITE}/{slug}/", None))

    # Founder price page (Hunter, Dec 18): src/founder-price.md -> /founder-price/. The offer ends January 19, 2027.
    # On launch day, change the button to the App Store offer link and reword the steps. Delete the .md after the offer.
    src = root / "founder-price.md"
    if src.exists():
        body = ('    <a class="back" href="/">← Back to Kedge</a>\n'
                + markdown.markdown(src.read_text(), extensions=["tables"]).replace("<p>", '<p class="lede">', 1)
                + '<section class="cta-big"><h2>Be there on day one.</h2><p>Join the waitlist and we\'ll email you the $99.99 link '
                  'when Kedge launches.</p><a class="btn" href="/#join">Join the waitlist</a><p class="small">7-day free trial, '
                  'then $99.99 for your first year of Coach Pro, then $149.99 a year until you cancel. Sign up by January 19, 2027. '
                  'US price.</p></section>')
        out = page(shell, "Founder price: your first year for $99.99 | Kedge",
                   "Sign up by January 19, 2027 and your first year of Kedge Coach Pro is $99.99, then $149.99 a year. Open to everyone, after a 7-day free trial.",
                   "/founder-price/", body, css=GUIDE_CSS + COMPARE_CSS)
        _write(root, "/founder-price/", out.replace(">Get my free month</a>", ">Join the waitlist</a>", 1))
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
    guides = []
    for f in sorted((root / "guides").glob("*.md")):
        meta, md = _front(f.read_text())
        slug, path = f.stem, f"/guides/{f.stem}/"
        when = datetime.date.fromisoformat(meta["date"])
        paras = md.strip().split("\n\n")
        # The last paragraph is the Kedge line; it gets its own box with a link to try it.
        main_md, kedge = "\n\n".join(paras[:-1]), paras[-1]
        body_html = markdown.markdown(main_md)
        body_html = body_html.replace("<p>", '<p class="lede">', 1)
        src = ""
        if meta["sources"]:
            src = '<div class="sources"><h2>Sources</h2><ul>' + "".join(
                f'<li><a href="{html.escape(u, quote=True)}" rel="nofollow noopener">{html.escape(l)}</a></li>'
                for l, u in meta["sources"]) + "</ul></div>"
        body = (f'    <a class="back" href="/guides/">← All guides</a>\n<h1>{html.escape(meta["title"])}</h1>\n'
                f'<p class="meta">{_byline(meta, when)}</p>\n{body_html}\n'
                f'<div class="try">{markdown.markdown(kedge)}<a class="btn" href="/#join">Get my free month</a>'
                f'<p class="more">Free first month for waitlist members who subscribe at launch. Then $19.99/mo or $149.99/yr. Cancel anytime. New here? <a href="/">See how Kedge plans around your week</a>.</p></div>\n'
                f'{_related(slug, meta, all_guides)}\n'
                f'{src}\n<p class="meta" style="margin-top:32px">General information, not medical advice.</p>')
        ld = {"@context": "https://schema.org", "@graph": [
            {"@type": "Article", "headline": meta["title"], "description": meta["description"],
             "datePublished": meta["date"], "dateModified": meta.get("updated", meta["date"]),
             "author": {"@id": f"{SITE}/#org"}, "publisher": {"@id": f"{SITE}/#org"},
             "mainEntityOfPage": SITE + path, "image": f"{SITE}/og.png",
             **({"reviewedBy": {"@type": "Person", "name": meta["reviewed_by"],
                                "jobTitle": meta.get("reviewer_title", "Certified personal trainer")}}
                if meta.get("reviewed_by") else {})}, ORG,
            {"@type": "BreadcrumbList", "itemListElement": [
                {"@type": "ListItem", "position": 1, "name": "Kedge", "item": f"{SITE}/"},
                {"@type": "ListItem", "position": 2, "name": "Guides", "item": f"{SITE}/guides/"},
                {"@type": "ListItem", "position": 3, "name": meta["title"], "item": SITE + path}]}]}
        _write(root, path, page(shell, f'{meta["title"]} | Kedge', meta["description"], path, body, ld, "article", GUIDE_CSS))
        guides.append((meta, path, when))
        urls.append((SITE + path, meta.get("updated", meta["date"])))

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
        checked = datetime.date.fromisoformat(meta["checked"]).strftime("%B %-d, %Y")
        # Optional "updated:" in the header shows when the page itself last changed (Hunter, Dec 18).
        stamp = f'Last updated {datetime.date.fromisoformat(meta["updated"]).strftime("%B %-d, %Y")} · ' if meta.get("updated") else ""
        body = (f'    <a class="back" href="/">← Back to Kedge</a>\n<h1>{html.escape(meta["title"])}</h1>\n'
                f'<p class="meta">By Kedge · {stamp}Prices and features checked {checked}</p>\n{body_html}\n'
                f'<section class="cta-big"><h2>{html.escape(meta.get("cta_title", "Your first month is free."))}</h2>'
                f'{markdown.markdown(paras[-1])}<a class="btn" href="/#join">Get my free month</a>'
                f'<p class="small">Join the waitlist now. Free first month for waitlist members who subscribe at launch. Then $19.99/mo or $149.99/yr. Cancel anytime.</p></section>\n'
                f'{src}\n<p class="meta" style="margin-top:32px">Other apps\' names belong to their owners. Kedge isn\'t '
                f'affiliated with them. Prices change, so check each app\'s own page before you buy.</p>')
        out = page(shell, f'{meta["title"]} | Kedge', meta["description"], path, body, None, "article", GUIDE_CSS + COMPARE_CSS)
        if not live:
            out = out.replace("</title>", '</title>\n<meta name="robots" content="noindex, nofollow">', 1)
        _write(root, path, out)
        if live:
            urls.append((SITE + path, meta.get("updated", meta["checked"])))

    live = _live_compares(root)
    if live:
        items = "\n".join(f'<li><a href="{p}">Kedge vs {html.escape(n)}</a><p>{html.escape(d)}</p></li>' for n, p, d in live)
        body = ('    <a class="back" href="/">← Back to Kedge</a>\n<h1>How Kedge compares</h1>\n'
                '<p class="lede">Side by side with the apps people ask us about, with every claim sourced and dated.</p>\n'
                f'<ul class="guide-list">\n{items}\n</ul>')
        _write(root, "/compare/", page(shell, "Kedge vs other workout apps | Kedge",
                                        "How Kedge compares with " + ", ".join(n for n, _, _ in live) +
                                        ": programming, adapting to your week, food logging, form checks and coach chat.",
                                        "/compare/", body, css=GUIDE_CSS))
        urls.append((f"{SITE}/compare/", None))

    guides.sort(key=lambda g: (g[2], g[0]["title"]), reverse=True)
    items = "\n".join(f'<li><a href="{p}">{html.escape(m["title"])}</a><p>{html.escape(m["description"])}</p></li>'
                      for m, p, _ in guides)
    body = ('    <a class="back" href="/">← Back to Kedge</a>\n<h1>Guides</h1>\n'
            '<p class="lede">Plain answers to the questions that come up when you lift around real life.</p>\n'
            f'<ul class="guide-list">\n{items}\n</ul>')
    _write(root, "/guides/", page(shell, "Strength training guides | Kedge",
                                  "Practical strength training guides: missed workouts, coming back after a break, "
                                  "progressive overload, training on bad sleep and home gyms.", "/guides/", body, css=GUIDE_CSS))
    urls.insert(1, (f"{SITE}/guides/", None))
    urls.append((f"{SITE}/ambassadors/", None))

    today = datetime.date.today().isoformat()
    sm = ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
    for u, mod in urls:
        sm.append(f"  <url><loc>{u}</loc><lastmod>{mod or today}</lastmod></url>")
    sm.append("</urlset>")
    (root.parent / "sitemap.xml").write_text("\n".join(sm) + "\n")
    n_legal = sum((root / "legal" / f).exists() for _, f, _ in LEGAL)
    print(f"built {n_legal} legal pages, {len(guides)} guides, the guides list and sitemap.xml ({len(urls)} links)")
