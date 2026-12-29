"""Calculators other websites can put on their own pages (Hunter, Dec 28, 2026).

/embed/          the page where a gym, trainer, blogger or shop picks a calculator and copies the code
/embed/<tool>/   the calculator on its own: what the copied code shows inside their page

The calculators are the same files as /tools/ (src/widgets/*.html and tools/*/*.js), so a fix there fixes every copy.
The frames are hidden from search (the full page is the one to rank), set no cookies, load no outside fonts and never
load t.js. Umami, which is cookie-free, counts how often a frame opens. The Kedge link sits inside the frame, is marked
nofollow and can be turned off: nobody has to link to us to use a calculator."""
import html, json, pathlib, re

SITE = "https://kedge.fit"
HERE = pathlib.Path(__file__).parent
# address: (name on the picker, widget file, height in pixels before the frame measures itself, other unit, extra line)
TOOLS = {
    "one-rep-max": ("One-rep max", "one-rep-max.html", 640, "kg", ""),
    "strength-rank": ("Strength percentile", "strength-rank.html", 760, "kg", "Based on public meet results from OpenPowerlifting."),
    "plate-calculator": ("Plate calculator", "plate-calculator.html", 720, "kg", ""),
    "meet-attempts": ("Meet attempt picker", "meet-attempts.html", 660, "kg", ""),
    "hyrox-planner": ("Hyrox time planner", "hyrox-planner.html", 1520, "mi", "Not affiliated with Hyrox."),
    "warm-up-calculator": ("Warm-up sets", "warm-up-calculator.html", 580, "kg", ""),
}

FRAME_CSS = """
:root { --paper: #F4F4F0; --ink: #15171A; --graphite: #4A4E55; --rule: #C6C8C1; --blue: #2450E0; --red: #B81F27; --field: #fff; --line: #8A8E94;
  --accent: #15171A; --on-accent: #fff; --body: system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif; --display: var(--body); color-scheme: light; }
:root[data-theme="dark"] { --paper: #15171A; --ink: #F2F4F0; --graphite: #B4B8BF; --rule: #3A3E45; --blue: #9DB4FF; --red: #FF8F8F; --field: #22252A; --line: #777C85;
  --accent: #F2F4F0; --on-accent: #15171A; color-scheme: dark; }
* { box-sizing: border-box; }
html, body { margin: 0; background: transparent; }
body { color: var(--ink); font: 400 17px/1.5 var(--body); -webkit-text-size-adjust: 100%; }
[hidden] { display: none !important; }
.doc { padding: 0; }
.doc p { margin: 0 0 12px; }
.doc table { width: 100%; border-collapse: collapse; }
.doc th, .doc td { text-align: left; vertical-align: top; padding: 9px 8px; border-bottom: 1px solid var(--rule); }
.doc thead th { border-bottom: 2px solid var(--ink); font-size: 15px; }
.doc .calc { margin: 0; border-width: 1px; border-color: var(--line); }
.doc .calc h2 { margin: 0 0 16px; font-size: 21px; line-height: 1.2; }
.calc input[type="text"], .calc select { background: var(--field); border-color: var(--line); }
.calc fieldset span { background: var(--field); border-color: var(--line); }
.calc fieldset input:checked + span { background: var(--accent); border-color: var(--accent); color: var(--on-accent); }
.calc input[type="text"]:focus-visible, .calc select:focus-visible { outline: 3px solid var(--blue); outline-offset: 2px; }
.calc .bar-pic i { background: var(--accent); color: var(--on-accent); }
.doc .calc-max strong { font-size: 46px; font-weight: 800; }
.doc .calc-list li { border-color: var(--rule); }
.credit { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 4px 16px; margin: 16px 0 0; padding-top: 12px; border-top: 1px solid var(--rule); font-size: 14px; color: var(--graphite); }
.credit a { color: var(--blue); font-weight: 600; }
.about { margin: 8px 0 0 !important; font-size: 13px; color: var(--graphite); }
"""

# Runs before the calculator's own script. Reads the choices in the address, and nothing the visitor types.
FRAME_JS = """
(function () {
  var q = new URLSearchParams(location.search), root = document.documentElement, c = q.get("color") || "", from = "";
  if (q.get("theme") === "dark") root.setAttribute("data-theme", "dark");
  if (/^[0-9a-f]{6}$/i.test(c)) {
    var l = [0, 2, 4].map(function (i) { var v = parseInt(c.substr(i, 2), 16) / 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); });
    root.style.setProperty("--accent", "#" + c);
    root.style.setProperty("--on-accent", .2126 * l[0] + .7152 * l[1] + .0722 * l[2] > .179 ? "#15171A" : "#fff");
  }
  if (q.get("credit") === "0") document.getElementById("credit").hidden = true;
  try { from = new URL(document.referrer).hostname.slice(0, 60); } catch (e) { /* no referrer */ }
  var link = document.querySelector("#credit a");
  if (from && from !== "kedge.fit") link.href += "&utm_content=" + encodeURIComponent(from);
  link.addEventListener("click", function () { try { window.umami.track("embed-link-click"); } catch (e) { /* blocked */ } });
  var sent = 0;
  function tell() {
    var h = Math.ceil(document.querySelector(".doc").getBoundingClientRect().height);
    if (h && h !== sent && window.parent !== window) { sent = h; window.parent.postMessage({ kedgeEmbedHeight: h }, "*"); }
  }
  window.addEventListener("load", function () {
    var unit = document.querySelector('input[type="radio"][name$="-unit"][value="' + (/^(lb|kg|km|mi)$/.test(q.get("unit")) ? q.get("unit") : "none") + '"]');
    if (unit && !unit.checked) unit.click();
    tell();
    if (window.ResizeObserver) new ResizeObserver(tell).observe(document.querySelector(".doc")); else setInterval(tell, 500);
  });
})();
"""

EMBED_JS = """// Fits Kedge calculators to their height on the page they're placed on. https://kedge.fit/embed/
// It only listens for a height from a kedge.fit frame. It reads nothing on the page, stores nothing and sends nothing.
(function () {
  "use strict";
  if (window.kedgeEmbed) return;
  window.kedgeEmbed = true;
  window.addEventListener("message", function (e) {
    var h = e.origin === "https://kedge.fit" && e.data && Number(e.data.kedgeEmbedHeight);
    if (!h || h < 100 || h > 4000) return;
    var frames = document.getElementsByTagName("iframe");
    for (var i = 0; i < frames.length; i++) if (frames[i].contentWindow === e.source) frames[i].style.height = h + "px";
  });
})();
"""

PAGE_CSS = """<style>
.emb { margin: 28px 0; }
.emb fieldset { border: 0; margin: 0 0 22px; padding: 0; min-width: 0; }
.emb legend, .emb .lab { display: block; padding: 0; margin: 0 0 8px; font-weight: 700; font-size: 17px; }
.emb .pick { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
.emb .opts { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; }
.emb .pick label { position: relative; display: block; }
.emb .pick input { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; opacity: 0; cursor: pointer; }
.emb .pick span { display: flex; align-items: center; justify-content: center; text-align: center; min-height: 54px; height: 100%; padding: 6px 10px; line-height: 1.2; font-size: 16px; font-weight: 600; border: 1px solid #8A8E94; border-radius: 10px; background: #fff; }
.emb .pick input:checked + span { background: var(--ink); border-color: var(--ink); color: #fff; }
.emb .pick input:focus-visible + span { outline: 3px solid var(--blue); outline-offset: 3px; }
.emb select, .emb input[type="color"] { display: block; width: 100%; height: 50px; padding: 0 12px; border: 1px solid #8A8E94; border-radius: 10px; background: #fff; color: var(--ink); font: 600 17px var(--body); }
.emb input[type="color"] { padding: 6px; cursor: pointer; }
.emb .tick { display: flex; gap: 10px; align-items: center; margin: 0 0 24px; font-size: 17px; cursor: pointer; }
.emb .tick input { width: 22px; height: 22px; accent-color: var(--blue); }
.emb iframe { display: block; width: 100%; border: 0; }
.emb .stagebox { margin: 0 0 24px; padding: 16px; border-radius: 14px; border: 1px dashed #8A8E94; }
.emb .stagebox.dark { background: #0B0D12; }
.emb textarea { display: block; width: 100%; height: 170px; padding: 14px; border: 1px solid #8A8E94; border-radius: 10px; background: #0B0D12; color: #F2F4F8; font: 14px/1.5 ui-monospace, Menlo, Consolas, monospace; resize: vertical; overflow-wrap: anywhere; }
.emb button { margin-top: 12px; height: 52px; padding: 0 26px; border: 0; border-radius: 999px; background: var(--blue); color: #fff; font: 700 17px var(--body); cursor: pointer; }
.emb button:hover { background: var(--blue-dark); }
.emb .said { margin-left: 14px; font-weight: 600; color: #1F6B38; }
@media (max-width: 620px) { .emb .pick { grid-template-columns: 1fr 1fr; } .emb .opts { grid-template-columns: 1fr; gap: 12px; } .emb .stagebox { padding: 8px; } }
</style>"""

# No backslashes in here: page() puts the text through re.sub, which would act on them.
PAGE_JS = """<script data-page="embed">
(function () {
  var T = /*TOOLS*/, form = document.getElementById("emb"), $ = function (id) { return document.getElementById(id); }, plain = "#15171a", picked = false;
  var want = location.hash.slice(1), box = want && form.querySelector('input[name="tool"][value="' + want.replace(/[^a-z-]/g, "") + '"]'); if (box) box.checked = true;
  function tool() { return form.querySelector('input[name="tool"]:checked').value; }
  function units() {
    var hy = tool() === "hyrox-planner", u = $("emb-unit"), second = u.selectedIndex === 1; u.textContent = "";
    (hy ? [["km", "Kilometers"], ["mi", "Miles"]] : [["lb", "Pounds"], ["kg", "Kilos"]]).forEach(function (o) { var e = document.createElement("option"); e.value = o[0]; e.textContent = o[1]; u.appendChild(e); });
    if (second) u.selectedIndex = 1;
  }
  function make() {
    var t = T[tool()], q = [];
    if ($("emb-unit").selectedIndex === 1) q.push("unit=" + $("emb-unit").value);
    if ($("emb-theme").value === "dark") q.push("theme=dark");
    if (picked) q.push("color=" + $("emb-color").value.slice(1));
    if (!$("emb-credit").checked) q.push("credit=0");
    var path = "/embed/" + tool() + "/" + (q.length ? "?" + q.join("&") : "");
    $("emb-code").value = '<iframe src="https://kedge.fit' + path.replace(/&/g, "&amp;") + '" title="' + t[0] + '" width="100%" height="' + t[1] + '" style="border:0" loading="lazy"></iframe>' + String.fromCharCode(10) + '<script async src="https://kedge.fit/embed.js"><' + '/script>';
    $("emb-stage").className = "stagebox" + ($("emb-theme").value === "dark" ? " dark" : "");
    var f = $("emb-frame"); if (f.getAttribute("src") !== path) { f.title = t[0]; f.style.height = t[1] + "px"; f.src = path; }
    $("emb-said").textContent = "";
  }
  window.addEventListener("message", function (e) {
    var h = e.origin === location.origin && e.source === $("emb-frame").contentWindow && e.data && Number(e.data.kedgeEmbedHeight);
    if (h) $("emb-frame").style.height = h + "px";
  });
  form.addEventListener("change", function (e) {
    if (e.target.name === "tool") units();
    if (e.target.id === "emb-color") picked = e.target.value.toLowerCase() !== plain;
    make();
  });
  $("emb-copy").addEventListener("click", function () {
    var c = $("emb-code"); function ok() { $("emb-said").textContent = "Copied"; if (window.kedgeCount) window.kedgeCount("embed-code-copied", { tool: tool() }); }
    function old() { c.focus(); c.select(); if (document.execCommand("copy")) ok(); else $("emb-said").textContent = "Select the code and copy it"; }
    if (navigator.clipboard) navigator.clipboard.writeText(c.value).then(ok, old); else old();
  });
  units(); make();
})();
</script>"""


def frame(slug, title, calc_css, umami):
    name, widget, _, _, extra = TOOLS[slug]
    body = (HERE / "widgets" / widget).read_text()
    body, scripts = re.sub(r'<script defer src="[^"]*"></script>\n?', "", body), re.findall(r'<script defer src="[^"]*"></script>', body)
    full = f"{SITE}/tools/{slug}/?utm_source=embed&utm_medium=widget&utm_campaign={slug}"
    body = re.sub(r"<noscript>.*?</noscript>", f'<noscript><p>This calculator needs JavaScript. <a href="{SITE}/tools/{slug}/" target="_blank" rel="nofollow noopener">Open it on kedge.fit</a>.</p></noscript>', body, flags=re.S)
    body = re.sub(r"(<form [^>]*>)", lambda m: f"{m[1]}\n  <h2>{html.escape(title)}</h2>", body, count=1)
    foot = (f'  <p class="credit" id="credit"><span>Free calculator by Kedge</span><a href="{html.escape(full, quote=True)}" target="_blank" rel="nofollow noopener">Open the full version</a></p>\n'
            + (f'  <p class="about">{html.escape(extra)}</p>\n' if extra else ""))
    body = body.replace("</form>", foot + "</form>", 1)
    return (f'<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n'
            f'<title>{html.escape(title)} | Kedge</title>\n<meta name="robots" content="noindex">\n<link rel="canonical" href="{SITE}/tools/{slug}/">\n'
            f'<style>{calc_css}</style>\n<style>{FRAME_CSS}</style>\n'
            f'<script defer src="https://cloud.umami.is/script.js" data-website-id="{umami}" data-exclude-search="true" data-do-not-track="true"></script>\n</head>\n'
            f'<body>\n<div class="doc">\n{body.strip()}\n</div>\n<script>{FRAME_JS}</script>\n' + "\n".join(scripts) + "\n</body>\n</html>\n")


def build(root, page, shell, crumbs, org, css, calc_css, umami, live):
    """Writes the frames, embed.js and /embed/. `live`: {slug: page title} for the calculators that are live."""
    out, tools = root.parent, {s: t for s, t in TOOLS.items() if s in live}
    calc_css = re.sub(r"</?style>", "", calc_css)
    for slug in TOOLS:
        f = out / "embed" / slug / "index.html"
        if slug in tools:
            f.parent.mkdir(parents=True, exist_ok=True)
            f.write_text(frame(slug, live[slug], calc_css, umami))
        elif f.exists():
            f.unlink()
    (out / "embed.js").write_text(EMBED_JS)
    first = "plate-calculator" if "plate-calculator" in tools else next(iter(tools))
    picks = "".join(f'<label><input type="radio" name="tool" value="{s}"{" checked" if s == first else ""}><span>{html.escape(t[0])}</span></label>' for s, t in tools.items())
    trail, trail_ld = crumbs([("Kedge", "/"), ("Tools", "/tools/"), ("For your website", "/embed/")])
    full = " ".join(f'<li><a href="/tools/{s}/">{html.escape(live[s])}</a></li>' for s in tools)
    body = f"""{trail}<h1>Free lifting calculators for your website</h1>
<p class="lede">For gyms, trainers, fitness writers and equipment shops. Pick one, match it to your site and paste two lines of code. No account and no cost.</p>
<form class="emb" id="emb">
  <fieldset><legend>1. Pick a calculator</legend><div class="pick">{picks}</div></fieldset>
  <fieldset><legend>2. Match your site</legend><div class="opts">
    <label for="emb-unit">Starts in<select id="emb-unit"><option value="lb">Pounds</option><option value="kg">Kilos</option></select></label>
    <label for="emb-theme">Background<select id="emb-theme"><option value="light">Light</option><option value="dark">Dark</option></select></label>
    <label for="emb-color">Button color<input id="emb-color" type="color" value="#15171a"></label>
  </div></fieldset>
  <label class="tick" for="emb-credit"><input id="emb-credit" type="checkbox" checked> Show "Free calculator by Kedge" (optional)</label>
  <p class="lab">Preview</p>
  <div class="stagebox" id="emb-stage"><iframe id="emb-frame" title="Calculator preview"></iframe></div>
  <label class="lab" for="emb-code">3. Copy the code</label>
  <textarea id="emb-code" readonly spellcheck="false"></textarea>
  <button type="button" id="emb-copy">Copy code</button><span class="said" id="emb-said" role="status"></span>
</form>
<h2>Where to paste it</h2>
<p>Look for the block that takes HTML. It's usually called Custom HTML, Embed or Code. If your site builder doesn't allow scripts, leave out the second line. The calculator still works at a fixed height, and longer results scroll inside it.</p>
<h2>What it does on your site</h2>
<ul>
<li><strong>Your visitors stay with you.</strong> The calculator runs inside your page.</li>
<li><strong>Nothing they type is sent anywhere.</strong> It sets no cookies. We count how many times each calculator is opened and on which site.</li>
<li><strong>It stays up to date.</strong> When we fix or improve a calculator, yours updates too.</li>
<li><strong>The Kedge line is up to you.</strong> Leave it on or turn it off. It sits inside the calculator and is marked nofollow, so it isn't a search ranking link from your site.</li>
</ul>
<h2>The rules</h2>
<p>Use them free on any site, including one that makes money. Please don't sell the calculators themselves, or present them as advice from a doctor. They're estimates for training, not medical advice, and we can change or retire one.</p>
<p>Want a different calculator, or stuck on the code? Email <a href="mailto:info@kedge.fit">info@kedge.fit</a>.</p>
<h2>See the full versions</h2>
<ul>{full}</ul>
{PAGE_JS.replace("/*TOOLS*/", json.dumps({s: [live[s], t[2]] for s, t in tools.items()}))}"""
    title, desc = "Free Lifting Calculators for Your Website | Kedge", "Put a free plate, one-rep max, warm-up, strength percentile, meet attempt or Hyrox calculator on your gym or fitness site. Copy two lines of code."
    ld = {"@context": "https://schema.org", "@graph": [{"@type": "WebPage", "name": "Free lifting calculators for your website", "description": desc, "url": f"{SITE}/embed/", "publisher": {"@id": f"{SITE}/#org"}}, org, trail_ld]}
    f = out / "embed" / "index.html"
    f.write_text(page(shell, title, desc, "/embed/", body, ld, "website", css + PAGE_CSS))
