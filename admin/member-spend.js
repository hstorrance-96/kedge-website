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
  // Most days cost pennies, so small amounts read in cents.
  const money = (n) => { n = Number(n || 0); return n === 0 ? "0" : n < 0.001 ? "under 0.1\u00a2" : n < 1 ? (n * 100).toFixed(1) + "\u00a2" : "$" + n.toFixed(2); };
  const sum = (days, from) => days.reduce((a, d) => a + (d.day >= from ? Number(d.usd) : 0), 0);
  const back = (today, n) => new Date(Date.parse(today + "T12:00:00Z") - n * 86400000).toISOString().slice(0, 10);
  const nice = (day) => new Date(day + "T12:00:00Z").toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });

  function dayTable(m) {
    const used = GROUPS.filter(([, keys]) => m.days.some((d) => keys.some((k) => d.features[k])));
    const known = GROUPS.flatMap(([, keys]) => keys);
    const rest = (d) => Object.entries(d.features).filter(([k]) => !known.includes(k)).reduce((a, [, v]) => a + Number(v.usd), 0);
    const other = m.days.some((d) => rest(d) > 0), t = E("table", { class: "agents-table" }), head = E("tr");
    for (const h of ["Day", "Total", ...used.map(([n]) => n), ...(other ? [m.isTest ? "Test runs" : "Other"] : [])]) head.append(E("th", {}, h));
    t.append(head);
    for (const d of m.days) {
      const tr = E("tr"); tr.append(E("td", {}, nice(d.day)), E("td", {}, money(d.usd)));
      for (const [, keys] of used) tr.append(E("td", {}, money(keys.reduce((a, k) => a + Number(d.features[k]?.usd || 0), 0))));
      if (other) tr.append(E("td", {}, money(rest(d))));
      t.append(tr);
    }
    const wrap = E("div", { class: "ms-days" }); wrap.append(t); return wrap;
  }

  async function loadMemberSpend() {
    const host = document.getElementById("member-spend");
    if (!host) return;
    let out;
    try { out = await call({ action: "memberSpend" }); } catch (e) { host.replaceChildren(E("p", { class: "msg" }, "Couldn't load: " + e.message)); return; }
    if (!Array.isArray(out.members)) { host.replaceChildren(E("p", { class: "msg" }, "Couldn't load: " + (out.error || "no answer"))); return; }
    if (!out.members.length) { host.replaceChildren(E("p", { class: "empty" }, "Nobody has used the AI yet.")); return; }
    host.replaceChildren(...out.members.map((m) => {
      const box = E("details", { class: "ms" }), top = E("summary"), who = E("span", { class: "ms-who" });
      who.append(E("b", {}, m.isTest ? "Kedge's own tests" : m.name || m.email || "No name"),
        E("span", { class: "muted small" }, m.isTest ? "Not a member" : PLANS[m.plan] || m.plan));
      const nums = E("span", { class: "ms-nums" });
      const add = (label, value, cls) => { const s = E("span", cls ? { class: cls } : {}); s.append(E("b", {}, value), E("span", { class: "muted small" }, label)); nums.append(s); };
      add("Today", money(sum(m.days, out.today)));
      add("7 days", money(sum(m.days, back(out.today, 6))));
      add("Per day used", money(m.usd / m.days.length));
      const part = m.capUsd > 0 ? Math.round(100 * m.countedUsd / m.capUsd) : null;
      add("Limit used", part == null ? "\u2013" : part + "%", part >= 100 ? "bad" : part >= 80 ? "warn" : "");
      top.append(who, nums); box.append(top, dayTable(m)); return box;
    }));
  }
  window.loadMemberSpend = loadMemberSpend;
})();
