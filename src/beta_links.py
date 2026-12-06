"""Short beta links with a proper link preview, for the comment auto-replies' DMs (Hunter, Dec 6).

kedge.fit/beta/ig/ (and fb, ig-es, fb-es, ...) is a tiny page with the beta page's preview (picture, title and
line, in the DM's language) that sends the browser on to kedge.fit/beta/ in that language with the channel tags.
Link previews come from these tags (preview crawlers don't run the script); people land on the real page.
Run from the repo root: python3 src/beta_links.py (publish.sh runs it).
"""
import html, json, pathlib, re

ROOT = pathlib.Path(__file__).resolve().parent.parent
SITE = "https://kedge.fit"
IMAGE = "https://kedge.fit/og.png?v=7"
LINKS = [("ig", "instagram", "en"), ("fb", "facebook", "en"),
         ("ig-es", "instagram", "es"), ("fb-es", "facebook", "es"), ("ig-pt", "instagram", "pt"), ("fb-pt", "facebook", "pt"),
         ("ig-fr", "instagram", "fr"), ("fb-fr", "facebook", "fr"), ("ig-ja", "instagram", "ja"), ("ig-ko", "instagram", "ko")]
TAG = {"en": "en", "es": "es", "pt": "pt-BR", "fr": "fr-CA", "ja": "ja", "ko": "ko"}

page = (ROOT / "beta" / "index.html").read_text(encoding="utf-8")
words = {"en": {"title": re.search(r'<meta property="og:title" content="([^"]*)"', page)[1],
                "desc": re.search(r'<meta property="og:description" content="([^"]*)"', page)[1]}}
for lang, h1, lede in re.findall(r'\n(es|pt|fr|ja|ko): \{ title: "[^"]*", h1: "([^"]*)",\s*lede: "([^"]*)"', page):
    first = re.split(r"(?<=[.。!?])\s*", lede, maxsplit=1)[0]
    words[lang] = {"title": h1, "desc": first}
missing = {l for _, _, l in LINKS} - set(words)
if missing:
    raise SystemExit(f"beta page words not found for: {sorted(missing)}")

for code, channel, lang in LINKS:
    query = ([f"lang={lang}"] if lang != "en" else []) + [f"utm_source={channel}", "utm_medium=social",
                                                          "utm_campaign=comment-dm", f"utm_content={code}"]
    target = "/beta/?" + "&".join(query)
    w, here = words[lang], f"{SITE}/beta/{code}/"
    t, d = html.escape(w["title"], quote=True), html.escape(w["desc"], quote=True)
    out = f"""<!DOCTYPE html>
<html lang="{TAG[lang]}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{t}</title>
<meta name="description" content="{d}">
<meta name="robots" content="noindex, follow">
<link rel="canonical" href="{SITE}/beta/">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Kedge">
<meta property="og:url" content="{here}">
<meta property="og:title" content="{t}">
<meta property="og:description" content="{d}">
<meta property="og:image" content="{IMAGE}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="{t}">
<meta name="twitter:description" content="{d}">
<meta name="twitter:image" content="{IMAGE}">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<script>location.replace({json.dumps(target)});</script>
</head>
<body style="font:18px/1.5 -apple-system,Helvetica,Arial,sans-serif;padding:40px 24px">
<p><a href="{html.escape(target, quote=True)}">{t}</a></p>
</body>
</html>
"""
    dest = ROOT / "beta" / code / "index.html"
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_text(out, encoding="utf-8")
print(f"wrote {len(LINKS)} short beta links")
