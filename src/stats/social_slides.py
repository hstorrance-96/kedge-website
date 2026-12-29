"""Slides for the State of the Plates posts, in the story's look. Run from the repo root: python3 src/stats/social_slides.py OUTDIR
Makes feed-01.jpg.. (1080 x 1350), story-01.jpg.. (1080 x 1920, words kept out of the areas Instagram covers), wide-01.jpg.. (1600 x 900, for X)
and slides.pdf (LinkedIn)."""
import base64, pathlib, re, sys
from playwright.sync_api import sync_playwright
from PIL import Image
ROOT, OUT = pathlib.Path(__file__).parents[2], pathlib.Path(sys.argv[1]); OUT.mkdir(parents=True, exist_ok=True)
B, R, Y, G = "#3D6BF5", "#D2262F", "#E8B31C", "#2D8A4B"
URL = "kedge.fit/stateofplate"
S = [(B, "Kedge's 2026", "State of<br>the Plates", "Everything the lifting world put on the bar this year.", "", 1),
     (R, "The haul", "383M lb", "went up at meets this year. At least.", "135,359 people lifted it. That's about 17 Eiffel Towers.", 0),
     (Y, "Crowd favorite", "441 lb", "is the world's favorite deadlift.", "That's 200 kilos on the nose, made 8,521 times this year. The favorite bench is 265.", 0),
     (G, "The weight that said no", "309 lb", "is the most missed weight in the world.", "It's a 140 kilo bench, and it beat somebody 2,926 times this year.", 0),
     (B, "Good news", "82%", "of returning lifters set a personal record.", "Four in five left the meet with a new best on at least one lift.", 0),
     (R, "The three plate club", "1 in 3", "men who compete bench 315.", "Four plates is another story. That's 1 in 18.", 0),
     (Y, "Unicorns", "1 in 89", "men benched as much as they squatted.", "If that's you, please go say hi to the squat rack.", 0),
     (G, "The glow-up", "+38 lb", "on the typical man's squat since 2016.", "The typical woman's went up 34. Men's bench? Five pounds. In ten years.", 0),
     (B, "Everything's bigger", "29,170", "people lifted at Texas meets.", "That's 8 times as many as California, in second.", 0),
     (R, "Your turn", "Where do<br>you rank?", "See where you rank at", f'<b class="url">{URL}</b>', 1)]
WIDE = [1, 2, 6, 9]
d = lambda n: base64.b64encode((ROOT / "thisishunter" / f"{n}.woff2").read_bytes()).decode()
FONT = "".join(f'@font-face{{font-family:"{f}";font-weight:{w};src:url(data:font/woff2;base64,{d(n)})}}' for f, w, n in (("BS", "800 900", "display"), ("Barlow", "400", "body-400"), ("Barlow", "600", "body-600"), ("Barlow", "700", "body-700")))
DISC = re.search(r'<svg viewBox="0 0 400 400".*?</svg>', (ROOT / "src/widgets/plates-2026.html").read_text(), re.S)[0].replace("Big Shoulders Display,", "BS,")
CSS = FONT + """*{box-sizing:border-box;margin:0}body{position:relative;overflow:hidden;background:#0B0D12;color:#fff;width:100vw;height:100vh}
.disc{position:absolute}.disc svg{display:block;width:100%;height:100%}.c{position:absolute;z-index:2}
.k{font:700 14px/1.3 Barlow;letter-spacing:.09em;text-transform:uppercase;color:#A3AAB8}.n{font:900 92px/.98 BS;margin:8px 0 10px}.n.s{font-size:66px}
.l{font:800 28px/1.16 BS}.d{font:400 17px/1.42 Barlow;color:#C9CEDA;margin-top:10px}.url{display:inline-block;background:#fff;color:#15171A;border-radius:12px;padding:12px 16px;font:700 23px/1 Barlow;margin-top:4px}
.f{position:absolute;z-index:2;font:600 13px/1 Barlow;color:#fff}
body.feed .c{left:30px;right:30px;top:34px}body.feed .disc{width:400px;height:400px;left:-20px;top:318px}
body.story .c{left:30px;right:30px;top:98px}body.story .disc{width:460px;height:460px;left:-50px;top:384px}
body.wide .c{left:34px;width:290px;top:50%;transform:translateY(-50%)}body.wide .disc{width:360px;height:360px;right:-165px;top:-22px}body.wide .n{font-size:84px}body.wide .n.s{font-size:62px}body.wide .l{font-size:24px;max-width:270px}body.wide .d{font-size:15px;max-width:265px}
"""
def html(kind, i):
    c, k, n, l, t, s = S[i]
    turn = (0, 120, 240)[i % 3]
    return f'<style>{CSS}</style><body class="{kind}"><div class="disc" style="color:{c};transform:rotate({turn}deg)">{DISC}</div><div class="c"><p class="k">{k}</p><p class="n{" s" if s else ""}">{n}</p><p class="l">{l}</p><p class="d">{t}</p></div></body>'
with sync_playwright() as p:
    b = p.chromium.launch()
    for kind, w, h, x, which in (("feed", 360, 450, 3, range(len(S))), ("story", 360, 640, 3, range(len(S))), ("wide", 534, 300, 3, WIDE)):
        g = b.new_page(viewport={"width": w, "height": h}, device_scale_factor=x)
        for j, i in enumerate(which):
            g.set_content(html(kind, i)); g.evaluate("document.fonts.ready"); g.wait_for_timeout(120)
            f = OUT / f"{kind}-{j + 1:02d}.png"; g.screenshot(path=str(f)); Image.open(f).convert("RGB").save(f.with_suffix(".jpg"), quality=93); f.unlink()
    b.close()
ims = [Image.open(OUT / f"feed-{j + 1:02d}.jpg") for j in range(len(S))]
ims[0].save(OUT / "slides.pdf", save_all=True, append_images=ims[1:], resolution=150)
