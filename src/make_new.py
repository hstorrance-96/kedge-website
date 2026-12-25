"""Builds src/template-new.html (kedge.fit/new, Hunter Dec 24) from new-home.html, borrowing the logo, plate and footer
from the current home page's template so they never drift apart. Then: KEDGE_TEMPLATE=template-new.html
KEDGE_OUT=new/index.html python3 src/build.py"""
import pathlib, re
R = pathlib.Path(__file__).parent
old = (R / "template.html").read_text()
page = (R / "new-home.html").read_text()
logo = re.search(r'<a class="mark" href="#">\s*(<svg.*?</svg>)', old, re.S).group(1)
plate = re.search(r'<svg class="plate-spin".*?</svg>', old, re.S).group(0)
footer = re.search(r"<footer>.*?</footer>", old, re.S).group(0)
fcss = "\n".join(l for l in old.splitlines() if l.startswith("footer ") or l.startswith("footer{") or l.startswith(".fine-foot"))
for k, v in {"<!--LOGO-->": logo, "<!--PLATE-->": plate, "<!--FOOTER-->": footer, "/*FOOTER*/": fcss}.items():
    assert k in page, k
    page = page.replace(k, v)
(R / "template-new.html").write_text(page)
