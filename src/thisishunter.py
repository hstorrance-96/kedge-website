#!/usr/bin/env python3
"""Builds /thisishunter/: the giveaway picture and form on top, then everything below the hero on the home page.
Made from the built index.html, so it stays the same as the home page. Runs in publish.sh after build.py.
Unlisted on purpose: noindex, not in the sitemap, not linked. Goes to the home page once the drawing closes."""
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
t = (ROOT / "index.html").read_text()


def swap(pattern, new, text, flags=re.S):
    out, n = re.subn(pattern, lambda m: new, text, count=1, flags=flags)
    if n != 1:
        raise SystemExit(f"thisishunter: the home page changed, can't find {pattern[:60]}")
    return out


logo = re.search(r'<a class="mark" href="/">(<svg.*?</svg>)</a>', t, re.S).group(1)
stage = re.search(r'<div class="stage">.*?(?=\n?</div></section>\s*<section class="sets">)', t, re.S).group(0).rstrip()

# Head: its own title and picture, hidden from search, fonts that don't hold up the first screen.
t = re.sub(r'<script type="application/ld\+json">.*?</script>\n?', "", t, flags=re.S)
t = re.sub(r'<link rel="canonical"[^>]*>\n?', "", t)
t = re.sub(r'<meta (?:property="og:|name="twitter:)[^>]*>\n?', "", t)
t = re.sub(r'<link rel="preload" as="image"[^>]*>\n?', "", t)
t = swap(r"<title>.*?</title>", "<title>Win a free year of Kedge</title>", t)
t = swap(r'<meta name="description"[^>]*>', '<meta name="description" content="Enter your email by December 31 for a chance to win a free year of Kedge, the strength coach for iPhone.">\n<meta name="robots" content="noindex">\n<link rel="canonical" href="https://kedge.fit/thisishunter/">\n<meta property="og:title" content="Win a free year of Kedge">\n<meta property="og:image" content="https://kedge.fit/thisishunter/hunter.jpg?v=3">\n<script>if (new Date() >= new Date("2027-01-01T00:00:00-05:00") && !/[?&]stay=1/.test(location.search)) location.replace("/" + location.search);</script>\n<link rel="preload" as="image" href="/thisishunter/hunter.webp?v=3">\n<link rel="preload" as="font" type="font/woff2" href="/thisishunter/display.woff2" crossorigin>', t)
t = swap(r'<link rel="stylesheet" (href="https://fonts\.googleapis[^"]*")>', re.search(r'<link rel="stylesheet" href="https://fonts\.googleapis[^"]*"', t).group(0) + ' media="print" onload="this.media=\'all\'">', t)
t = swap(r"</style>", """
/* This page only: the ad's last picture and the form, then the home page. */
@font-face { font-family: "Kedge Display"; src: url(/thisishunter/display.woff2) format("woff2"); font-weight: 900; font-display: swap; }
@font-face { font-family: "Kedge Body"; src: url(/thisishunter/body-400.woff2) format("woff2"); font-weight: 400; font-display: swap; }
@font-face { font-family: "Kedge Body"; src: url(/thisishunter/body-600.woff2) format("woff2"); font-weight: 600; font-display: swap; }
@font-face { font-family: "Kedge Body"; src: url(/thisishunter/body-700.woff2) format("woff2"); font-weight: 700; font-display: swap; }
:root { --body: "Barlow", "Kedge Body", "Helvetica Neue", Arial, sans-serif; --display: "Big Shoulders Display", "Kedge Display", "Arial Narrow", Impact, sans-serif; }
.top { position: fixed; left: 0; right: 0; opacity: 0; visibility: hidden; transition: opacity .2s, visibility .2s; } .top.past { opacity: 1; visibility: visible; background: rgba(230, 231, 226, .86); -webkit-backdrop-filter: blur(14px); backdrop-filter: blur(14px); }
.win-top { background: #C8B28A; } .win-in { max-width: 460px; margin: 0 auto; background: #F7F6F1; font: 400 17px/1.45 "Kedge Body", "Helvetica Neue", Arial, sans-serif; }
.pic { position: relative; background: #E3DBC4; aspect-ratio: 1080 / 1215; } .pic img { display: block; width: 100%; height: 100%; object-fit: cover; }
.pic .mark { position: absolute; left: 16px; top: 10px; } .pic .mark svg { display: block; width: 86px !important; height: 17px !important; }
.pic h1 { position: absolute; left: 0; right: 0; top: 7.4%; text-align: center; white-space: nowrap; font: 900 clamp(38px, 12.4vw, 57px)/1 "Kedge Display", "Arial Narrow", Impact, sans-serif; text-transform: uppercase; }
.pic h1 span { display: inline-block; background: #fff; padding: 3px 9px 4px; transform: rotate(-1.5deg); box-shadow: 0 2px 5px rgba(0,0,0,.28); } .pic h1 span + span { background: #3D66F0; color: #fff; transform: rotate(1deg); margin-left: -2px; }
.card { padding: 16px 20px 40px; } .card .enter { margin: 0; max-width: none; } .card .enter form { flex-direction: column; } .card .enter input[type=email] { flex: none; width: 100%; height: 54px; background: #fff; font-family: inherit; font-weight: 400; } .card .btn { width: 100%; min-height: 56px; font-family: inherit; font-size: 19px; }
.what { margin-top: 16px; font-size: 18px; } .card .fine { margin-top: 12px; } .card .note { font-size: 18px; }
@media (min-width: 861px) { .phone-slot .stage { padding: 70px 0; } }
</style>""", t)

# Body: the picture and form replace the hero; the phone carousel sits where phones already show it.
top = f"""<section class="win-top" id="enter"><span id="join" aria-hidden="true"></span><div class="win-in">
  <div class="pic">
    <picture><source srcset="/thisishunter/hunter.webp?v=3" type="image/webp"><img src="/thisishunter/hunter.jpg?v=3" width="1080" height="1215" alt="Paper cutout of Hunter with his real face, pressing a barbell overhead while his two kids cheer, his daughter standing on a stack of weight plates"></picture>
    <a class="mark" href="/" aria-label="Kedge home">{logo}</a>
    <h1 id="headline"><span>Win a</span> <span>free year.</span></h1>
  </div>
  <div class="card"><div class="enter">
    <form novalidate data-spot="adpage">
      <label class="v" for="e1">Email address</label>
      <input id="e1" name="email" type="email" autocomplete="email" inputmode="email" placeholder="you@example.com" required>
      <span class="hp" aria-hidden="true"><input name="_gotcha" type="text" tabindex="-1" autocomplete="off" aria-label="Leave this empty"></span>
      <button class="btn" type="submit">Enter to win a free year of Kedge</button>
    </form>
    <p class="note" role="status" aria-live="polite"></p>
    <p class="what"><b>Kedge is the strength coach I built when I decided I was going to get strong anyway.</b> <span id="lede">Miss reps, sleep badly or run short on time, and it changes your workout.</span> On iPhone January 1.</p>
    <p class="fine">Everyone who enters gets the $99.99 founder price link at launch.</p>
    <p class="fine">Enter by December 31, 11:59 PM ET. Winner drawn January 1. US residents 18+. No purchase necessary. <a href="/giveaway/">Official rules</a> · <a href="/privacy/">Privacy</a></p>
    <label class="tick"><input type="checkbox" name="newsletter"> <span>Also send me training tips and offers.</span></label>
  </div></div>
</div></section>

"""
t = swap(r'<section class="hero" id="enter">.*?(?=<section class="sets">)', top, t)
t = swap(r'<div class="phone-slot" id="slot"></div>\s*<script>.*?</script>', '<div class="phone-slot" id="slot">' + stage.replace("<img src=", '<img loading="lazy" src=') + "</div>\n<script></script>", t)
t = swap(r'document\.documentElement\.classList\.add\("js"\);', 'document.documentElement.classList.add("js");\n(function () { var h = document.getElementById("top"), w = document.querySelector(".win-top"); function f() { h.classList.toggle("past", w.getBoundingClientRect().bottom < 60); } addEventListener("scroll", f, { passive: true }); f(); })();', t)
t = t.replace('data-spot="clips"', 'data-spot="adpageclips"').replace('data-spot="bottom"', 'data-spot="adpagebottom"')
if t.count('class="stage"') != 1 or 'data-spot="adpage"' not in t:
    raise SystemExit("thisishunter: the page didn't come together, check it against the home page")
(ROOT / "thisishunter/index.html").write_text(t)
print("built thisishunter/index.html from the home page")
