// The front page (Hunter, Jan 1, 2027): what needs him, money, the path from visitor to paying member, members worth a look,
// the App Store and whether everything works. Numbers come from the admin function ("home"); anything that couldn't be read
// says so instead of showing a zero.
"use strict";
(() => {
  const E = (tag, attrs = {}, ...kids) => {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    n.append(...kids.filter((x) => x != null));
    return n;
  };
  const host = (id) => document.getElementById(id);
  const n0 = (v) => (v == null ? "–" : Number(v).toLocaleString("en-US"));
  const usd = (v) => (v == null ? "–" : "$" + Number(v).toLocaleString("en-US", { minimumFractionDigits: v % 1 ? 2 : 0, maximumFractionDigits: 2 }));
  const day = (d) => new Date(/^\d{4}-\d\d-\d\d$/.test(d) ? d + "T12:00:00" : d).toLocaleDateString("en-US", { month: "short", day: "numeric" });
  const daysSince = (d) => Math.floor((Date.now() - Date.parse(d)) / 86400000);
  const s = (n, one, many) => `${n} ${n === 1 ? one : many}`;

  /** A line that opens a page when tapped. */
  function go(label, value, page, cls) {
    const b = E("button", { type: "button", class: "line" }, E("span", {}, label), E("span", { class: "val " + (cls || "") }, value));
    b.addEventListener("click", () => window.showPage(page));
    return b;
  }
  /** A line that opens in place to show what's in it. */
  function fold(label, value, kids, cls) {
    if (!kids.length) return E("div", { class: "line" }, E("span", {}, label), E("span", { class: "val muted" }, value));
    return E("details", { class: "fold" }, E("summary", { class: "line" }, E("span", {}, label), E("span", { class: "val " + (cls || "") }, value)), E("div", { class: "inside" }, ...kids));
  }
  const person = (p, text) => E("div", { class: "person" }, E("b", {}, p.name), E("span", { class: "muted small" }, text));

  function needs(d, h, card) {
    const box = host("needs"), rows = [];
    for (const r of (d.expiries || []).filter((x) => x.days <= 7)) {
      rows.push(go(r.label, r.days < 0 ? `${s(-r.days, "day", "days")} late` : r.days === 0 ? "Today" : day(r.expires_on), "deadlines", r.days <= 3 ? "bad" : "warn"));
    }
    for (const it of window.openApprovals(d)) rows.push(fold(it.title, "Your OK", [card(it)], "warn"));
    const replies = (d.reports || []).length;
    if (replies) rows.push(go("Coach replies members flagged", n0(replies), "replies", "bad"));
    const mod = h?.members ? h.members.reports_waiting + h.members.appeals_waiting : 0;
    if (mod) rows.push(go("Reports and appeals to decide", n0(mod), "mod", "bad"));
    for (const g of h?.giveawayTodo || []) rows.push(go(g, "", "give", "warn"));
    const count = rows.length;
    if (!count) rows.push(E("p", { class: "empty" }, h ? "Nothing right now." : "Loading…"));
    box.replaceChildren(...rows);
    for (const id of ["needcount", "maincount-home"]) host(id).textContent = count ? String(count) : "";
  }

  function money(h) {
    const m = h.members, rc = h.subscriptions?.metrics;
    const tile = (v, label) => E("div", { class: "card" }, E("b", {}, v), E("span", {}, label));
    host("home-money").replaceChildren(
      tile(usd(rc?.revenue), "Revenue"), tile(usd(m?.ai_28d_usd), "AI cost"),
      tile(n0(rc?.active_subscriptions ?? m?.paying), "Paying members"), tile(n0(m?.on_trial ?? rc?.active_trials), "On free trial"));
    host("home-money-note").textContent = (rc ? "Real payments only, from RevenueCat." : "RevenueCat couldn't be read just now.")
      + (rc?.mrr ? ` Paying members add up to ${usd(rc.mrr)} a month.` : "") + (m?.free_month ? ` ${s(m.free_month, "person is", "people are")} on a free month.` : "")
      + " AI cost includes Kedge's own tests.";
  }

  function funnel(h) {
    const m = h.members, d = h.downloads, top = h.site?.visitors || 0;
    const steps = [["Site visitors", h.site?.visitors], ["Tapped an App Store button", h.site?.storeTaps],
      ["Downloads", d?.ready ? d.week : null, d?.ready ? `through ${day(d.through)}` : "waiting on an Apple key"],
      ["New accounts", m?.new_accounts], ["Did a first workout", m?.first_workout], ["Started a trial or plan", m?.trials_started], ["Started paying", m?.started_paying]];
    const rows = steps.map(([label, v, note]) => {
      const share = top && v != null ? Math.max(v ? 1.5 : 0, Math.min(100, (v / top) * 100)) : 0;
      const fill = E("i"); fill.style.width = share + "%";
      return E("div", { class: "step" }, E("div", { class: "line" }, E("span", {}, label, note ? E("small", { class: "muted" }, " " + note) : null), E("b", {}, n0(v))), E("div", { class: "bar" }, fill));
    });
    host("home-funnel").replaceChildren(...rows,
      E("p", { class: "muted small note" }, "People can find Kedge in the App Store without visiting the site, so a step can be bigger than the one above it. Free Coach Pro and Apple's test purchases are left out."));
  }

  function keep(h) {
    const m = h.members, box = host("home-keep");
    if (!m) { box.replaceChildren(E("p", { class: "empty" }, "Couldn't be read just now. Tap Refresh to try again.")); return; }
    // Someone who started today hasn't had a chance to train yet.
    const none = m.no_workout.filter((p) => !p.at || daysSince(p.at) >= 1);
    const what = (p) => (p.kind === "trial" ? "Trial" : p.kind === "free" ? "Free month" : "Plan");
    box.replaceChildren(
      fold("Done a first workout", `${m.with_workout} of ${m.with_plan}`, none.map((p) => person(p, `No workout yet, started ${p.at ? day(p.at) : "recently"}`))),
      fold("Trials ending in 3 days", n0(m.ending.length), m.ending.map((p) => person(p, `${what(p)} ends ${day(p.at)}${p.renews === false ? ", cancelled" : ", set to continue"}`)), "warn"),
      fold("Cancelled, still has time left", n0(m.cancelled.length), m.cancelled.map((p) => person(p, `${what(p)} ends ${day(p.at)}`)), "bad"),
      fold("No workout in 10 days", n0(m.quiet.length), m.quiet.map((p) => person(p, `Last trained ${day(p.at)}`)), "warn"),
      fold("Payment didn't go through", n0(m.billing.length), m.billing.map((p) => person(p, `Since ${day(p.at)}`)), "bad"));
  }

  function store(h) {
    const r = h.store?.rating, list = h.store?.reviews;
    host("home-store").replaceChildren(
      go("Rating", r == null ? "Couldn't be read" : r.count ? `${r.stars} stars from ${n0(r.count)}` : "No ratings yet", "reviews"),
      go("Written reviews", list == null ? "Couldn't be read" : n0(list.length), "reviews"));
    const box = host("reviews");
    box.replaceChildren(...(list || []).map((x) => E("article", { class: "item" },
      E("header", {}, E("span", { class: "agent" }, `${x.stars} of 5 stars`), E("time", {}, x.at ? day(x.at) : "")), E("h3", { class: "title" }, x.title), E("p", {}, x.text))));
    if (!list?.length) box.append(E("p", { class: "empty" }, list ? "No written reviews yet." : "Apple's review list couldn't be read just now."));
  }

  function health(d) {
    const c = (d.health?.checks || []).filter((x) => x.state === "bad" || x.state === "warn").filter((x) => x.name !== "Deadlines");
    const rows = c.map((x) => go(x.name, x.state === "bad" ? "Problem" : "Needs a look", "health", x.state));
    if (!rows.length) rows.push(go("Everything is working", "See all", "health", "good"));
    host("home-health").replaceChildren(...rows);
  }

  let home = null;
  window.renderHome = (d, card) => { needs(d, home, card); health(d); };
  window.loadHome = async (d, card) => {
    let out;
    try { out = await call({ action: "home" }); }
    catch (e) { if (e.locked) throw e; for (const id of ["home-funnel", "home-keep", "home-store"]) host(id).replaceChildren(E("p", { class: "msg" }, "Couldn't load: " + e.message)); return; }
    home = out;
    needs(d, home, card); money(home); funnel(home); keep(home); store(home);
    // The Giveaway page goes away on its own once nothing is left of it.
    window.hideGiveaway(Array.isArray(home.giveawayTodo) && !home.giveawayTodo.length);
  };
})();
