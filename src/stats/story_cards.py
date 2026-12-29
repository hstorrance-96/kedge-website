"""Photographs the State of the Plates story: story-01.png and on (1080 x 1920) and share.png (1200 x 630).
Run from the repo root after build.py: python3 src/stats/story_cards.py 2026     Needs playwright."""
import base64, functools, http.server, pathlib, sys, threading
from playwright.sync_api import sync_playwright
ROOT, YEAR = pathlib.Path(__file__).parents[2], sys.argv[1]; OUT = ROOT / "reports" / YEAR
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
data = lambda n: base64.b64encode((ROOT / "thisishunter" / f"{n}.woff2").read_bytes()).decode()
CSS = "".join(f'@font-face{{font-family:"{f}";font-weight:{w};src:url(data:font/woff2;base64,{data(n)})}}' for f, w, n in (("Big Shoulders Display", "800 900", "display"), ("Barlow", "400", "body-400"), ("Barlow", "600", "body-600"), ("Barlow", "700", "body-700")))
CSS += "#sotp{position:fixed!important;z-index:99999;inset:0;width:360px;height:640px!important;max-width:none;margin:0;border-radius:0;outline:0}#sotp-at,#sotp-save,#sotp .pick,#sotp .end{display:none!important}#sotp .foot{justify-content:center;font-size:17px;padding-bottom:26px}#sotp .site{display:block}#sotp .card{padding-top:64px}"
with sync_playwright() as p:
    b = p.chromium.launch(); g = b.new_page(viewport={"width": 360, "height": 640}, device_scale_factor=3); g.emulate_media(reduced_motion="reduce")
    g.goto(f"http://127.0.0.1:{srv.server_port}/guides/state-of-the-plates-{YEAR}/"); g.add_style_tag(content=CSS); g.evaluate("document.querySelector('#sotp .site').hidden=false;document.fonts.ready"); g.wait_for_timeout(600)
    n = g.evaluate("document.querySelectorAll('#sotp .card').length")
    for i in range(n):
        g.evaluate(f"document.getElementById('sotp').sotpShow({i})"); g.wait_for_timeout(100); g.screenshot(path=str(OUT / f"story-{i + 1:02d}.png"))
    # The link preview: the cover, wide
    g.set_viewport_size({"width": 600, "height": 315}); g.evaluate("document.getElementById('sotp').sotpShow(0)")
    g.add_style_tag(content="#sotp{width:600px;height:315px!important;min-height:0}#sotp .foot,#sotp .d{display:none}#sotp .card{padding:50px 0 0 34px}#sotp .n.s{font-size:78px}#sotp .l{font-size:22px;max-width:270px!important}#sotp .disc{width:400px;left:auto;right:-170px;bottom:-50px;transform:none}")
    s = b.new_page(viewport={"width": 600, "height": 315}, device_scale_factor=2); g.wait_for_timeout(200)
    g.screenshot(path=str(OUT / "_wide.png")); s.set_content(f'<body style="margin:0"><img style="width:600px" src="data:image/png;base64,{base64.b64encode((OUT / "_wide.png").read_bytes()).decode()}">'); s.wait_for_timeout(200); s.screenshot(path=str(OUT / "share.png")); (OUT / "_wide.png").unlink(); b.close()
print(n, "cards")
