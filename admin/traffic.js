// Traffic tab: visits per page on kedge.fit, where they came from, how long they stayed and where they went next.
// The numbers come from our own counter (/t.js on the site) through the admin function.
"use strict";
(() => {
  const E = (tag, attrs = {}, text) => {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    if (text !== undefined) n.textContent = text;
    return n;
  };
  const host = (id) => document.getElementById(id);
  const RANGES = [[1, "Today"], [7, "7 days"], [30, "30 days"], [90, "90 days"]];
  const EVENT = { "waitlist-signup": "Home page sign-ups", "beta-signup": "Beta sign-ups", "ambassador-apply": "Ambassador applications",
    "waitlist-unconfirmed": "Sign-ups our server didn't confirm", "waitlist-cta-click": "Taps on a waitlist button", "app-store-tap": "Taps on an App Store button",
    "tool-started": "Calculator started", "tool-completed": "Calculator result shown" };
  const time = (s) => (!s ? "–" : s < 60 ? s + " sec" : Math.floor(s / 60) + " min " + String(s % 60).padStart(2, "0") + " sec");
  const num = (n) => Number(n || 0).toLocaleString("en-US");
  let days = 30, out = null, open = "";

  function pageName(path) {
    if (path === "/") return "Home page";
    const parts = path.split("/").filter(Boolean);
    const words = (parts[parts.length - 1] || path).replace(/-/g, " ");
    const nice = words.charAt(0).toUpperCase() + words.slice(1);
    if (parts[0] === "guides") return parts.length === 1 ? "Guides list" : "Guide: " + nice;
    if (parts[0] === "compare") return parts.length === 1 ? "Comparisons list" : "Compare: " + nice;
    return nice;
  }
  function sourceName(name) {
    return name.replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/$/, "");
  }
  function tile(value, label) {
    const c = E("div", { class: "card" });
    c.append(E("b", {}, value), E("span", {}, label));
    return c;
  }
  function table(heads, rows, empty) {
    if (!rows.length) return E("p", { class: "empty" }, empty);
    const t = E("table"), h = E("tr");
    heads.forEach((x, i) => h.append(E("th", i ? { class: "num" } : {}, x)));
    t.append(h);
    for (const r of rows) t.append(r);
    return t;
  }
  function row(cells) {
    const tr = E("tr");
    cells.forEach((x, i) => tr.append(x instanceof Node ? x : E("td", i ? { class: "num" } : {}, String(x))));
    return tr;
  }

  function drawRange() {
    const chips = host("traffic-range"); chips.replaceChildren();
    for (const [d, label] of RANGES) {
      const b = E("button", { type: "button", "aria-pressed": String(d === days) }, label);
      b.addEventListener("click", () => { days = d; open = ""; load(); });
      chips.append(b);
    }
  }
  function draw() {
    drawRange();
    const msg = host("traffic-msg"), kpis = host("traffic-kpis"), pages = host("traffic-pages");
    const sources = host("traffic-sources"), events = host("traffic-events");
    for (const n of [kpis, pages, sources, events]) n.replaceChildren();
    host("traffic-one").hidden = true;
    if (!out) { msg.textContent = "Loading…"; return; }
    if (out.error) { msg.textContent = "The visit counts couldn't be read (" + out.error + ")."; return; }
    msg.textContent = "";
    const t = out.totals || {};
    kpis.append(tile(num(t.visitors), "Visitors"), tile(num(t.visits), "Visits"), tile(num(t.pageviews), "Page views"), tile(num(t.returning), "Came back another day"),
      tile(num(t.waitlist), "Home page sign-ups"), tile(num(t.beta), "Beta sign-ups"), tile((t.rate || 0) + "%", "Visitors who signed up"));

    pages.append(table(["Page", "Views", "Visits that started here", "Average time", "Sign-ups it led to"], (out.pages || []).map((p) => {
      const td = E("td"), b = E("button", { type: "button", class: "ghost small-btn" }, pageName(p.path));
      b.title = p.path;
      b.addEventListener("click", () => loadOne(p.path));
      td.append(b);
      return row([td, num(p.views), num(p.entries), time(p.avgSeconds), num(p.signups)]);
    }), "No visits counted in this range yet. Counting started December 2, 2026."));

    sources.append(table(["Came from", "Visits", "Sign-ups"], (out.sources || []).map((s) => row([sourceName(s.name), num(s.count), num(s.signups)])), "No visits yet."),
      E("p", { class: "muted small" }, "\"Direct or unknown\" is people who typed the address, or tapped a link in an app that hides where it came from. Links with a source tag are always named. A sign-up counts for the source and page that first brought that person in. Counting started December 2, 2026, so earlier waitlist sign-ups aren't here."));

    events.append(table(["Action", "Times"], (out.events || []).map((e) => row([EVENT[e.name] || e.name, num(e.count)])), "None in this range."));
  }
  async function load() {
    out = null; draw();
    try { out = await call({ action: "traffic", days: String(days) }); }
    catch (e) { if (e.locked) throw e; out = { connected: true, error: e.message }; }
    draw();
  }
  async function loadOne(path) {
    open = path;
    const box = host("traffic-one"), body = host("traffic-one-body");
    box.hidden = false; host("traffic-one-title").textContent = pageName(path) + " (" + path + ")";
    body.replaceChildren(E("p", { class: "muted small" }, "Loading…"));
    box.scrollIntoView({ block: "nearest" });
    try {
      const one = await call({ action: "traffic", days: String(days), path });
      if (open !== path) return;
      body.replaceChildren();
      if (one.error) { body.append(E("p", { class: "msg" }, "The visit counts couldn't be read (" + one.error + ").")); return; }
      const cards = E("div", { class: "cards" });
      cards.append(tile(num(one.views), "Views"), tile(time(one.avgSeconds), "Average time on page"));
      body.append(cards,
        E("h3", {}, "Where its visitors came from"),
        table(["Came from", "Visits"], (one.sources || []).map((s) => row([sourceName(s.name), num(s.count)])), "No visits to this page in this range."),
        E("h3", {}, "Where they went next"),
        table(["Next page", "Times"], (one.next || []).map((n) => row([n.name.startsWith("/") ? pageName(n.name) : n.name, num(n.count)])), "Nothing yet."));
    } catch (e) { body.replaceChildren(E("p", { class: "msg" }, e.message)); }
  }
  window.loadTraffic = load;
})();
