// Traffic tab: visits per page on kedge.fit and where they came from. The numbers come from Umami through the admin
// function, so the Umami key never reaches this browser.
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
  const EVENT = { "beta-signup": "Waitlist sign-ups", "ambassador-apply": "Ambassador applications", "headline-view": "Home page headline shown" };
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
    if (out.connected === false) {
      msg.textContent = "Not connected yet. Create an API key in Umami (Settings, then API keys) and save it in Supabase as the secret UMAMI_API_KEY. The numbers appear here after that.";
      return;
    }
    if (out.error) { msg.textContent = "Umami didn't answer (" + out.error + "). Check that the UMAMI_API_KEY secret is current."; return; }
    msg.textContent = "";
    const t = out.totals || {};
    kpis.append(tile(num(t.visitors), "Visitors"), tile(num(t.visits), "Visits"), tile(num(t.pageviews), "Page views"));

    pages.append(table(["Page", "Views", "Visits that started here"], (out.pages || []).map((p) => {
      const td = E("td"), b = E("button", { type: "button", class: "ghost small-btn" }, pageName(p.path));
      b.title = p.path;
      b.addEventListener("click", () => loadOne(p.path));
      td.append(b);
      return row([td, num(p.views), num(p.entries)]);
    }), "No visits counted in this range yet."));

    const src = (out.channels || []).length ? [E("p", { class: "muted small" }, "By type: " + out.channels.map((c) => c.name + " " + num(c.count)).join(", "))] : [];
    sources.append(...src, table(["Came from", "Visitors"], (out.sources || []).map((s) => row([sourceName(s.name), num(s.count)])),
      "No outside sources yet. Visits with no source are people who typed the address or tapped a link in an app that hides where it came from."));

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
      if (one.error) { body.append(E("p", { class: "msg" }, "Umami didn't answer (" + one.error + ").")); return; }
      const t = one.totals || {};
      const cards = E("div", { class: "cards" });
      cards.append(tile(num(t.visitors), "Visitors"), tile(num(t.pageviews), "Views"));
      body.append(cards, table(["Came from", "Visitors"], (one.sources || []).map((s) => row([sourceName(s.name), num(s.count)])),
        "No outside source recorded for this page in this range."));
    } catch (e) { body.replaceChildren(E("p", { class: "msg" }, e.message)); }
  }
  window.loadTraffic = load;
})();
