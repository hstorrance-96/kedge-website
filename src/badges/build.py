"""Build one page per badge at kedge.fit/b/<badge>/ from src/badges/catalog.json (exported from the app's
Badges.swift). Shared links look like kedge.fit/b/<badge>/?from=CODE; the button carries the code to the home page,
where the normal referral rules give a free month. Run: python3 src/badges/build.py"""
import html, json, pathlib, re
ROOT = pathlib.Path(__file__).resolve().parents[2]
base = (ROOT / "ambassadors" / "index.html").read_text()
head = base[:base.index("</style>")]
foot = base[base.index("<footer>"):base.index("<script>")]
catalog = json.loads((pathlib.Path(__file__).parent / "catalog.json").read_text())

# The app's symbols are Apple's own; on the web each badge gets the closest emoji.
EMOJI = {
    "flame.fill": "🔥", "scalemass.fill": "🏋️", "dumbbell.fill": "🏋️", "rosette": "🏵️", "medal.fill": "🏅",
    "trophy.fill": "🏆", "crown.fill": "👑", "seal.fill": "🎖️", "checkmark.seal.fill": "✅", "checkmark.shield.fill": "🛡️",
    "flag.checkered": "🏁", "flag.2.crossed.fill": "🏁", "target": "🎯", "bolt.fill": "⚡", "leaf.circle.fill": "🥦",
    "leaf.fill": "🦃", "fork.knife": "🍽️", "cup.and.saucer.fill": "🥤", "takeoutbag.and.cup.and.straw.fill": "🌮",
    "sunrise.fill": "🍳", "sun.horizon.fill": "🌅", "moon.stars.fill": "🦉", "moon.zzz.fill": "😴", "bed.double.fill": "🛏️",
    "snowflake": "❄️", "sparkles": "✨", "party.popper.fill": "🎉", "birthday.cake.fill": "🎂", "calendar": "📅",
    "calendar.badge.plus": "📅", "clock.fill": "⏰", "m.square.fill": "📆", "figure.run": "🏃", "figure.cooldown": "🧘",
    "figure.strengthtraining.functional": "🦵", "tortoise.fill": "🐢", "wind": "🌬️", "arrow.uturn.up": "↩️",
    "arrow.triangle.2.circlepath": "🔄", "arrow.triangle.turn.up.right.diamond.fill": "🔀", "square.stack.3d.up.fill": "🧱",
    "graduationcap.fill": "🎓", "plusminus.circle.fill": "🧮", "video.fill": "🎥", "camera.aperture": "🎬", "mic.fill": "🎙️",
    "waveform": "🗣️", "house.fill": "🏠", "car.fill": "🚗", "person.2.fill": "🤝", "person.badge.plus": "🙋",
    "hands.clap.fill": "👏", "eye.fill": "👀", "testtube.2": "🧪",
    # Badge revamp (Dec 13, 2026)
    "building.2.fill": "🏗️", "calendar.badge.checkmark": "🗓️", "figure.strengthtraining.traditional": "💪", "film.stack.fill": "🎞️",
    "fork.knife.circle.fill": "🍽️", "gift.fill": "🎁", "heart.circle.fill": "💙", "person.2.badge.plus": "🧲", "person.3.fill": "👥",
}
CSS = """.badge-art { display: block; width: 160px; height: 160px; margin: 24px 0 8px; }
.badge { display: grid; place-items: center; width: 140px; height: 140px; margin: 24px 0 8px; border-radius: 50%;
  background: linear-gradient(#6E95FF, #3D6BF5); box-shadow: inset 0 0 0 8px rgba(255,255,255,.22); font-size: 64px; }
.cta { display: inline-flex; align-items: center; height: 54px; padding: 0 28px; margin-top: 22px; border-radius: 10px; background: var(--blue); color: #fff; font: 700 18px var(--body); text-decoration: none; }
.cta:hover { background: var(--blue-dark); }
"""
SCRIPT = """var m = (location.search.match(/[?&]from=([A-Za-z0-9]{4,12})(&|$)/) || [])[1];
var a = document.getElementById("cta");
if (m) { a.href = "/?ref=" + encodeURIComponent(m.toUpperCase()); document.getElementById("gift").hidden = false; }"""

def page(bid, b):
    name, how = html.escape(b["name"]), html.escape(b["how"])
    title = f"{b['name']}: a Kedge badge"
    h = head.replace("<title>Kedge ambassadors: earn for every member you bring</title>", f"<title>{html.escape(title)}</title>")
    desc = html.escape(f"{b['how']} Earned on Kedge, the strength coach for iPhone and Apple Watch.")
    url = f"https://kedge.fit/b/{bid}/"
    h = re.sub(r'<meta (name="description"|property="og:(url|title|description)"|name="twitter:(title|description)")[^>]*>\n', "", h)
    h = re.sub(r'<link rel="canonical"[^>]*>\n', "", h)
    h = h.replace('<meta property="og:type"', f'<meta name="description" content="{desc}">\n<link rel="canonical" href="{url}">\n<meta name="robots" content="noindex, follow">\n'
                  f'<meta property="og:url" content="{url}">\n<meta property="og:title" content="{html.escape(title)}">\n'
                  f'<meta property="og:description" content="{desc}">\n<meta property="og:type"', 1)
    body = f"""<main class="wrap">
  {art(bid, b)}
  <h1>{name}</h1>
  <p class="lede">{how}</p>
  <p>Earned on Kedge, the strength coach for iPhone and Apple Watch. Your plan changes around missed reps, bad sleep and busy days, with programming, nutrition and form coaching in one app.</p>
  <p id="gift" hidden><b>You were invited by a member: your first month is free.</b></p>
  <a id="cta" class="cta" href="https://apps.apple.com/app/id6843314894">Get Kedge on the App Store</a>
</main>"""
    return (h + CSS + "</style>\n</head>\n<body>\n" + base[base.index('<header class="top">'):base.index("<main")] + body + "\n"
            + foot + "<script>\n" + SCRIPT + "\n</script>\n</body>\n</html>\n")

def art(bid, b):
    """The app's own badge art (Dec 13, 2026) when there is one, else the old emoji disc."""
    if (ROOT / "b" / "art" / f"{bid}.svg").exists():
        return f'<img class="badge-art" src="/b/art/{bid}.svg" width="160" height="160" alt="">'
    return f'<div class="badge" aria-hidden="true">{EMOJI.get(b["symbol"], "★")}</div>'


for bid, b in catalog.items():
    out = ROOT / "b" / bid
    out.mkdir(parents=True, exist_ok=True)
    (out / "index.html").write_text(page(bid, b))
print(f"built {len(catalog)} badge pages")
