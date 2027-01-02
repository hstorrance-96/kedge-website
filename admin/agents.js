// Agents tab (Hunter, Dec 17): every Kedge agent on the API, when it runs, its last run, cost this month and anything
// it has waiting for him. Numbers come from the admin function ("agents"), which reads what the Agents workflow records.
"use strict";
(() => {
  const E = (tag, attrs = {}, text) => {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    if (text !== undefined) n.textContent = text;
    return n;
  };
  const NAMES = { brief: "Chief of staff (daily brief)", ops: "App keeper (ops)", school: "Coach school", inbox: "Inbox",
    website: "Website keeper", trainer: "Trainer", growth: "Growth", newsletter: "Newsletter", support: "Support",
    comments: "Comment replies", experience: "App experience", search: "Search and guides", marketing: "Marketing pipeline", books: "Compliance and books", engage: "Engage list" };
  const money = (n) => "$" + Number(n || 0).toFixed(2);
  function ago(iso) {
    const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
    if (m < 60) return m + " min ago";
    if (m < 48 * 60) return Math.round(m / 60) + " h ago";
    return Math.round(m / 1440) + " days ago";
  }
  // Movement of the month (Hunter, Dec 23): in or out, and the ratings by month.
  async function loadMovements() {
    const host = document.getElementById("movements");
    if (!host) return;
    let out;
    try { out = await call({ action: "movements" }); } catch (e) { host.replaceChildren(E("p", { class: "msg" }, "Couldn't load: " + e.message)); return; }
    const table = E("table", { class: "agents-table" });
    const head = E("tr");
    for (const h of ["Month", "Got it", "Love it", "It was fine", "Not for me", "Swapped out"]) head.append(E("th", {}, h));
    table.append(head);
    for (const m of out.months) {
      const tr = E("tr"), name = E("td");
      name.append(E("div", {}, m.title), E("div", { class: "muted small" }, m.month + (m.ready ? "" : " · not ready yet")));
      tr.append(name);
      for (const n of [m.given, m.love, m.fine, m.notForMe, m.swappedOut]) tr.append(E("td", {}, String(n)));
      table.append(tr);
    }
    host.replaceChildren(E("p", {}, `${out.optedIn} in, out of ${out.asked} asked.`), table);
  }
  async function loadAgents() {
    const host = document.getElementById("agents");
    host.replaceChildren(E("p", { class: "muted small" }, "Loading…"));
    let out;
    try { out = await call({ action: "agents" }); } catch (e) { host.replaceChildren(E("p", { class: "msg" }, "Couldn't load: " + e.message)); return; }
    const top = E("div", { class: "cards" });
    const t = E("div", { class: "card" });
    t.append(E("b", {}, money(out.totalThisMonth)), E("span", {}, `API spend this month (cap $${out.cap})`));
    const w = E("div", { class: "card" });
    w.append(E("b", {}, String(out.agents.reduce((a, r) => a + r.waiting, 0))), E("span", {}, "Waiting for you"));
    top.append(t, w);
    const table = E("table", { class: "agents-table" });
    const head = E("tr");
    for (const h of ["Agent", "When", "Last run", "This month", "Waiting"]) head.append(E("th", {}, h));
    table.append(head);
    for (const r of out.agents) {
      const tr = E("tr");
      tr.append(E("td", {}, NAMES[r.agent] || r.agent), E("td", { class: "muted small" }, r.schedule));
      const last = E("td");
      if (!r.last) last.append(E("span", { class: "muted small" }, "No runs yet"));
      else {
        const dot = E("span", { class: r.last.ok ? "ok" : "bad" }, r.last.ok ? "● " : "● ");
        const when = r.last.runUrl ? E("a", { href: r.last.runUrl, target: "_blank", rel: "noopener" }, ago(r.last.at)) : E("span", {}, ago(r.last.at));
        last.append(dot, when);
        if (r.last.summary) last.append(E("div", { class: "muted small" }, r.last.summary));
      }
      tr.append(last, E("td", {}, `${money(r.costThisMonth)} · ${r.runsThisMonth} runs`), E("td", {}, r.waiting ? String(r.waiting) : "–"));
      table.append(tr);
    }
    host.replaceChildren(top, table);
  }
  window.loadAgents = loadAgents;
  window.loadMovements = loadMovements;
})();
