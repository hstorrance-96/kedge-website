// AI cost by member (Hunter, Dec 29): what each person costs, by day and by feature. From the admin function
// ("memberSpend"), which sends dollars only. Bought extras don't count toward a member's limit.
"use strict";
(() => {
  const E = (tag, attrs = {}, text) => {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    if (text !== undefined) n.textContent = text;
    return n;
  };
  const GROUPS = [
    ["Coach chat", ["coach_chat", "memory_check", "memory_digest", "memory_tidy"]],
    ["Form checks", ["form_review", "form_setup", "form_spots"]],
    ["Bought extras", ["form_review_topup", "form_review_refilm", "coach_chat_boost"]],
    ["Meal photos", ["meal_estimate", "meal_estimate_check"]],
  ];
  const PLANS = { none: "No plan", trial: "Trial", free: "Free month", monthly: "Monthly", yearly: "Yearly" };
  // Always dollars and cents, so a column reads straight down (Hunter, Jan 2).
  const money = (n) => { n = Number(n || 0); return n > 0 && n < 0.005 ? "<$0.01" : "$" + n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }); };
  const sum = (days, from) => days.reduce((a, d) => a + (d.day >= from ? Number(d.usd) : 0), 0);
  const back = (today, n) => new Date(Date.parse(today + "T12:00:00Z") - n * 86400000).toISOString().slice(0, 10);
  const nice = (day) => new Date(day + "T12:00:00Z").toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });

  // One row per person, like a spreadsheet: tap a heading to sort, a row for its days (Hunter, Jan 2).
  const PAGE = 50;
  let rows = [], sortBy = "month", down = true, find = "", plan = "", shown = PAGE;
  const open = new Set();
  const spent = (m, keys) => m.days.reduce((a, d) => a + keys.reduce((b, k) => b + Number(d.features[k]?.usd || 0), 0), 0);
  const COLS = [["name", "Member"], ["plan", "Plan"], ["today", "Today"], ["week", "7 days"], ["month", "31 days"],
    ...GROUPS.map(([n]) => [n, n]), ["other", "Other"], ["limit", "Limit used"]];
  const isMoney = (k) => !["name", "plan", "limit"].includes(k);

  function toRow(m, today) {
    const r = { m, id: m.id, name: m.isTest ? "Kedge's own tests" : m.name || m.email || "No name", email: m.email || "", plan: m.isTest ? "Not a member" : PLANS[m.plan] || m.plan || "No plan",
      today: sum(m.days, today), week: sum(m.days, back(today, 6)), month: Number(m.usd), limit: m.capUsd > 0 ? Math.round(100 * m.countedUsd / m.capUsd) : null };
    let known = 0;
    for (const [n, keys] of GROUPS) { r[n] = spent(m, keys); known += r[n]; }
    r.other = Math.max(0, r.month - known); if (r.other < 0.001) r.other = 0; // rounding, not spend
    return r;
  }

  function draw() {
    const table = document.getElementById("ms-table"), q = find.trim().toLowerCase();
    const list = rows.filter((r) => (!plan || r.plan === plan) && (!q || (r.name + " " + r.email).toLowerCase().includes(q)));
    const text = sortBy === "name" || sortBy === "plan";
    // People with no limit go last either way.
    list.sort((a, b) => text ? a[sortBy].localeCompare(b[sortBy]) * (down ? -1 : 1)
      : a[sortBy] == null || b[sortBy] == null ? (a[sortBy] == null) - (b[sortBy] == null) : (a[sortBy] - b[sortBy]) * (down ? -1 : 1));
    const head = E("tr");
    for (const [k, label] of COLS) {
      const th = E("th", { scope: "col", class: k === "name" || k === "plan" ? "" : "num", "aria-sort": k === sortBy ? (down ? "descending" : "ascending") : "none" });
      const b = E("button", { type: "button" }, label + (k === sortBy ? (down ? " \u25BE" : " \u25B4") : ""));
      b.addEventListener("click", () => { if (sortBy === k) down = !down; else { sortBy = k; down = k !== "name" && k !== "plan"; } draw(); });
      th.append(b); head.append(th);
    }
    const body = E("tbody");
    const total = E("tr", { class: "total" });
    for (const [k] of COLS) total.append(E("td", isMoney(k) ? { class: "num" } : {}, k === "name" ? `Total (${list.length})` : isMoney(k) ? money(list.reduce((a, r) => a + r[k], 0)) : ""));
    if (list.length) body.append(total);
    for (const r of list.slice(0, shown)) {
      const tr = E("tr");
      for (const [k] of COLS) {
        if (k === "name") {
          const td = E("td"), b = E("button", { type: "button", "aria-expanded": String(open.has(r.id)), title: r.email }, r.name);
          b.addEventListener("click", () => { open.has(r.id) ? open.delete(r.id) : open.add(r.id); draw(); });
          td.append(b); tr.append(td);
        } else if (k === "plan") tr.append(E("td", {}, r.plan));
        else if (k === "limit") tr.append(E("td", { class: "num " + (r.limit >= 100 ? "bad" : r.limit >= 80 ? "warn" : "") }, r.limit == null ? "\u2013" : r.limit + "%"));
        else tr.append(E("td", { class: "num" + (r[k] ? "" : " zero") }, money(r[k])));
      }
      body.append(tr);
      // Each day sits under the same headings; its own total goes in the 31 days column.
      if (open.has(r.id)) for (const d of r.m.days) {
        const one = toRow({ ...r.m, usd: d.usd, days: [d] }, d.day), sub = E("tr", { class: "day" });
        for (const [k] of COLS) sub.append(E("td", isMoney(k) ? { class: "num" + (one[k] ? "" : " zero") } : {},
          k === "name" ? nice(d.day) : k === "today" || k === "week" || !isMoney(k) ? "" : money(one[k])));
        body.append(sub);
      }
    }
    const thead = E("thead"); thead.append(head);
    table.replaceChildren(thead, body);
    document.getElementById("ms-empty").hidden = !!list.length;
    const more = document.getElementById("ms-more"); more.hidden = list.length <= shown;
    more.textContent = `Show ${Math.min(PAGE, list.length - shown)} more of ${list.length}`;
  }

  async function loadMemberSpend() {
    const msg = document.getElementById("ms-msg"); msg.textContent = "";
    let out;
    try { out = await call({ action: "memberSpend" }); } catch (e) { msg.textContent = "Couldn't load: " + e.message; return; }
    if (!Array.isArray(out.members)) { msg.textContent = "Couldn't load: " + (out.error || "no answer"); return; }
    rows = out.members.map((m) => toRow(m, out.today));
    const pick = document.getElementById("ms-plan"), plans = [...new Set(rows.map((r) => r.plan))].sort();
    if (!plans.includes(plan)) plan = "";
    pick.replaceChildren(E("option", { value: "" }, "All plans"), ...plans.map((p) => E("option", { value: p }, p))); pick.value = plan;
    draw();
  }
  document.getElementById("ms-find").addEventListener("input", (e) => { find = e.target.value; shown = PAGE; draw(); });
  document.getElementById("ms-plan").addEventListener("change", (e) => { plan = e.target.value; shown = PAGE; draw(); });
  document.getElementById("ms-more").addEventListener("click", () => { shown += PAGE; draw(); });
  window.loadMemberSpend = loadMemberSpend;
})();
