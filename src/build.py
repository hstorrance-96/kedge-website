"""Build index.html from template.html + legal/*.md."""
import html as html_mod, json, os, pathlib, re, markdown

ROOT = pathlib.Path(__file__).parent  # src/; writes ../index.html
EMAIL = "info@kedge.fit"
MAILTO = '<a href="mailto:info@kedge.fit">info@kedge.fit</a>'
ADDR_REQ = 'Detroit, Michigan'   # city only: the street address stays off the public site (Hunter, Dec 2)

REPL = [
    ("- **By mail:** [COMPANY NAME, LLC], [MAILING ADDRESS].\n", ""),
    ("{{APP}}", "Kedge"),
    ("[COMPANY NAME, LLC]", "Kedge Fit LLC"),
    ("[MAILING ADDRESS]", ADDR_REQ),
    ("[PRIVACY EMAIL]", MAILTO),
    ("[SUPPORT EMAIL]", MAILTO),
    ("cloud hosting and database ([PROVIDER])", "cloud hosting and database (Supabase)"),
    ("subscription management ([PROVIDER])", "subscription management (RevenueCat)"),
    ("crash reporting and analytics ([PROVIDER])", "crash reporting (Sentry)"),
    ("crash reporting ([PROVIDER])", "crash reporting (Sentry)"),
    ("email for support ([PROVIDER])", "email for support (Brevo)"),
    ("Effective date: [DATE]", "Effective date: November 19, 2026"),
    ("[30]", "30"),
    ("[35]", "35"),
]

SUPPORT_BTN = '\n\n**Phone:** (313) 546-0718\n'

DOCS = [("privacy", "privacy.md"), ("terms", "terms.md"), ("health-data", "health-data.md"),
        ("community-rules", "community-rules.md"), ("support", "support.md")]


def fill(text):
    for a, b in REPL:
        text = text.replace(a, b)
    return text


parts = []
for slug, fn in DOCS:
    md = (ROOT / "legal" / fn).read_text()
    if slug == "community-rules":
        md = md.replace("Effective date: [DATE]", "Effective date: November 29, 2026")
    md = fill(md)
    if slug == "support":
        md = md.replace("We answer within 1–2 business days.",
                        "We answer within 1–2 business days." + SUPPORT_BTN, 1)
    html = markdown.markdown(md)
    parts.append(f'<main class="doc" id="doc-{slug}" hidden>\n  <div class="wrap">\n'
                 f'    <a class="back" href="#">← Back to Kedge</a>\n{html}\n  </div>\n</main>')

TEMPLATE = os.environ.get("KEDGE_TEMPLATE", "template.html")
OUT = os.environ.get("KEDGE_OUT", "index.html")
MAIN = OUT == "index.html"
import pages
out = fill((ROOT / TEMPLATE).read_text()).replace("<!--LEGAL-->", "" if MAIN else "\n".join(parts))
out = out.replace("<!--GUIDE_DECK-->", pages.guide_deck(ROOT))
out = out.replace("<!--COMPARE_LINKS-->", pages.compare_links(ROOT))
# The FAQ's structured data, made from the FAQ itself so the two never disagree.
def _text(h):
    return re.sub(r"\s+", " ", html_mod.unescape(re.sub(r"<[^>]+>", "", h))).strip()
def faq_data(out):
    qas = re.findall(r'<details class="qa"><summary>(.*?)</summary><div class="a">(.*?)</div></details>', out, re.S)
    if not qas:
        return out
    ld = {"@context": "https://schema.org", "@type": "FAQPage", "mainEntity": [
        {"@type": "Question", "name": _text(q), "acceptedAnswer": {"@type": "Answer", "text": _text(a)}} for q, a in qas]}
    return out.replace("<!--FAQLD-->", '<script type="application/ld+json">' + json.dumps(ld, ensure_ascii=False, separators=(",", ":")) + "</script>", 1)
out = faq_data(out)
left = sorted(set(re.findall(r"\[(?:[A-Z][A-Z ,]*|\d\d)\]|\{\{\w+\}\}|\(\[PROVIDER\]\)", out)) - {"[HEADLINE]"})
(ROOT.parent / OUT).parent.mkdir(parents=True, exist_ok=True)
(ROOT.parent / OUT).write_text(out)
print(f"built {OUT}; leftover placeholders:", left)

if MAIN:
    pages.build(out, ROOT, fill, SUPPORT_BTN)
    # The home page itself (Hunter, Dec 24): new-home.html. template.html above is now only the shell for the other pages.
    import make_new  # noqa: F401  (writes template-new.html)
    home = faq_data(fill((ROOT / "template-new.html").read_text()))
    if pages.CTA["destination"] == "app-store":
        home = home.replace("var LIVE = /*LIVE*/false;", "var LIVE = true;")
        for a, b in (("Kedge comes to the App Store on January 1, 2027.", "Kedge is on the App Store."), ("When can I get Kedge, and is it", "Where can I get Kedge, and is it"),
                     (" On iPhone January 1, 2027.", " On iPhone.")):
            assert a in home, a
            home = home.replace(a, b)
    (ROOT.parent / OUT).write_text(home)
    print("home page: new-home.html, app store " + ("live" if "var LIVE = true;" in home else "not live yet"))
