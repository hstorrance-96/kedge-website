// The drawings the calculators share: a loaded bar, plate colors, the strength curve, and the plus and minus buttons.
// Plain SVG, no outside files. Loaded before each calculator's own script.
(function (root) {
  "use strict";
  var NS = "http://www.w3.org/2000/svg";
  // Kilo plates in competition colors. Pound plates use the usual bumper colors. [color, text, height, width]
  var RED = "#C4202B", BLUE = "#1F52C4", YEL = "#EDB51A", GRN = "#1F8247", WHT = "#F4F5F3", BLK = "#2B3036", CHR = "#A7AFB7";
  var PLATES = {
    kg: { 25: [RED, "#fff", 150, 31], 20: [BLUE, "#fff", 150, 27], 15: [YEL, "#1C2126", 134, 25], 10: [GRN, "#fff", 110, 23], 5: [WHT, "#1C2126", 78, 21], 2.5: [BLK, "#fff", 64, 17], 1.25: [CHR, "#1C2126", 54, 14] },
    lb: { 45: [BLUE, "#fff", 150, 31], 35: [YEL, "#1C2126", 128, 28], 25: [GRN, "#fff", 106, 26], 10: [WHT, "#1C2126", 82, 22], 5: [RED, "#fff", 68, 19], 2.5: [BLK, "#fff", 58, 16], 1.25: [CHR, "#1C2126", 50, 13] }
  };
  function el(name, at, kids) {
    var e = document.createElementNS(NS, name); Object.keys(at || {}).forEach(function (k) { e.setAttribute(k, at[k]); });
    (kids || []).forEach(function (k) { e.appendChild(k); }); return e;
  }
  function look(unit, p) { return PLATES[unit][p] || [CHR, "#1C2126", 60, 14]; }
  // One end of a bar, seen from the side: the shaft runs in from the left, then the shoulder, the plates and the sleeve.
  // `was` = the plates before this change, so only the ones that changed slide on.
  function bar(side, unit, mini, was) {
    var kids = [], x = 0, start = 0, same = true;
    kids.push(el("rect", { x: -900, y: -5, width: 880, height: 10, fill: "var(--shaft)" }), el("rect", { x: -900, y: 1, width: 880, height: 4, fill: "var(--shaft-dk)" }));
    side.forEach(function (p, i) {
      var l = look(unit, p), h = l[2], w = l[3], g = [], text = String(p);
      if (was && was[i] !== p) same = false;
      g.push(el("rect", { x: x, y: -h / 2, width: w, height: h, rx: 3.5, fill: l[0] }));
      g.push(el("rect", { x: x, y: -h / 2, width: 4, height: h, rx: 2, fill: "#fff", "fill-opacity": .22 }), el("rect", { x: x + w - 5, y: -h / 2, width: 5, height: h, rx: 2, fill: "#000", "fill-opacity": .2 }));
      g.push(el("rect", { x: x + .5, y: -h / 2 + .5, width: w - 1, height: h - 1, rx: 3, fill: "none", stroke: "#000", "stroke-opacity": .28 }));
      if (!mini) {
        var t = el("text", { fill: l[1], "text-anchor": "middle", transform: "translate(" + (x + w / 2) + " " + (-h / 2 + (text.length > 2 ? 21 : 20)) + ")" + (text.length > 2 || w < 18 ? " rotate(-90)" : ""), dy: text.length > 2 || w < 18 ? 5 : 0 });
        t.textContent = text; g.push(t);
      }
      var group = el("g", {}, g); if (!mini && was && !same) { group.setAttribute("class", "on"); group.style.animationDelay = Math.min(i - start, 5) * 40 + "ms"; } else start = i + 1;
      kids.push(group); x += w + 1.5;
    });
    var body = [el("rect", { x: 0, y: -8, width: x + (mini ? 34 : 54), height: 16, rx: 2, fill: "var(--shaft)" }), el("rect", { x: 0, y: 2, width: x + (mini ? 34 : 54), height: 6, rx: 2, fill: "var(--shaft-dk)" })];
    var shoulder = [el("rect", { x: -20, y: -15, width: 19, height: 30, rx: 2, fill: "var(--shaft)" }), el("rect", { x: -20, y: 5, width: 19, height: 10, rx: 2, fill: "var(--shaft-dk)" })];
    var all = kids.slice(0, 2).concat(body, shoulder, kids.slice(2)), end = x + (mini ? 34 : 54), left = mini ? -46 : -60;
    if (mini) return el("svg", { "class": "mini", viewBox: left + " -76 " + Math.max(end - left, 250) + " 152", preserveAspectRatio: "xMinYMid meet", "aria-hidden": "true" }, all.map(function (n) { if (n.getAttribute("x") === "-900") { n.setAttribute("x", left); n.setAttribute("width", -left - 20); } return n; }));
    return el("svg", { "class": "bar", viewBox: left + " -78 " + (end - left) + " 156", preserveAspectRatio: "xMidYMid meet", "aria-hidden": "true" }, all);
  }
  // Heaviest plates first, with every size there is. For drawings only.
  function split(total, barWeight, unit) {
    var left = (total - barWeight) / 2, out = [];
    Object.keys(PLATES[unit]).map(Number).sort(function (a, b) { return b - a; }).forEach(function (p) { if (unit === "lb" && p < 2.5) return; while (left >= p - 1e-9) { out.push(p); left -= p; } });
    return out;
  }
  function draw(box, side, unit) {
    if (!box) return;
    var was = box._side && box._unit === unit ? box._side : null; box.textContent = ""; box.appendChild(bar(side, unit, false, was || (box._side ? [] : null))); box._side = side.slice(); box._unit = unit;
  }
  // The curve of everyone in the group from its percentiles, filled up to you. Smoothed, so it's a picture, not a reading.
  function hill(q, you, label, mid) {
    var W = 340, H = 74, span = q[19] - q[1], lo = q[0] - span * .14, hi = q[q.length - 1] + span * .14, bw = span / 7, pts = [], top = 0, i;
    for (i = 0; i <= 80; i++) { var v = lo + (hi - lo) * i / 80, d = 0; q.forEach(function (m) { d += Math.exp(-.5 * Math.pow((v - m) / bw, 2)); }); pts.push(d); top = Math.max(top, d); }
    var path = "M0 " + H + pts.map(function (d, n) { return "L" + (W * n / 80).toFixed(1) + " " + (H - d / top * (H - 8)).toFixed(1); }).join("") + "L" + W + " " + H + "Z";
    var at = function (kg) { return Math.max(3, Math.min(W - 3, W * (kg - lo) / (hi - lo))); }, x = at(you), m = at(q[10]), id = "h" + Math.random().toString(36).slice(2);
    var end = x > W - 60 ? "end" : x < 60 ? "start" : "middle", far = Math.abs(x - m) > 96;
    var t = el("text", { x: x, y: H + 17, "text-anchor": end, style: "font-weight:600" }); t.textContent = label;
    var kids = [el("clipPath", { id: id }, [el("rect", { x: 0, y: 0, width: x, height: H })]), el("path", { d: path, fill: "var(--line)" }), el("path", { d: path, fill: "var(--accent)", "clip-path": "url(#" + id + ")" }),
      el("line", { x1: m, x2: m, y1: 8, y2: H, stroke: "var(--card)", "stroke-width": 2, "stroke-dasharray": "4 4" }), el("line", { x1: x, x2: x, y1: -4, y2: H, stroke: "var(--iron)", "stroke-width": 4 }), t];
    if (far) { var n = el("text", { x: m, y: H + 17, "text-anchor": "middle", style: "fill:var(--rubber);font-weight:400" }); n.textContent = mid; kids.push(n); }
    return el("svg", { viewBox: "0 -6 " + W + " 100", "aria-hidden": "true" }, kids);
  }
  root.KedgeKit = { look: look, bar: bar, draw: draw, split: split, hill: hill };
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest(".kc [data-step]"); if (!b) return;
    var form = b.closest("form"), input = document.getElementById(b.getAttribute("data-for")), kg = form.querySelector('input[name$="-unit"]:checked').value === "kg", step = kg ? 2.5 : 5;
    var now = Number(String(input.value).replace(",", ".")), up = b.getAttribute("data-step") === "1"; if (!isFinite(now)) return;
    var next = up ? Math.floor(now / step + 1e-9) * step + step : Math.ceil(now / step - 1e-9) * step - step;
    input.value = String(Math.max(step, Math.round(next * 100) / 100)); input.dispatchEvent(new Event("input", { bubbles: true }));
  });
})(window);
