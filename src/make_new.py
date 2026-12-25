"""Builds src/template-new.html (the home page since Dec 24, 2026) from new-home.html, borrowing the logo, plate and footer
from template.html, which still draws the header and footer of every other page. build.py runs this itself."""
import pathlib, re
R = pathlib.Path(__file__).parent
old = (R / "template.html").read_text()
page = (R / "new-home.html").read_text()
logo = re.search(r'<a class="mark" href="#">\s*(<svg.*?</svg>)', old, re.S).group(1)
plate = re.search(r'<svg class="plate-spin".*?</svg>', old, re.S).group(0)
org = re.search(r'<script type="application/ld\+json">\{"@context":"https://schema.org","@graph".*?</script>', old, re.S).group(0)
footer = re.search(r"<footer>.*?</footer>", old, re.S).group(0)
fcss = "\n".join(l for l in old.splitlines() if l.startswith("footer ") or l.startswith("footer{") or l.startswith(".fine-foot"))
for k, v in {"<!--ORGLD-->": org, "<!--LOGO-->": logo, "<!--PLATE-->": plate, "<!--FOOTER-->": footer, "/*FOOTER*/": fcss}.items():
    assert k in page, k
    page = page.replace(k, v)
(R / "template-new.html").write_text(page)
