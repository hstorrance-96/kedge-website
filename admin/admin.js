// Kedge admin dashboard. Talks only to the admin edge function; the password never leaves this browser except in that call.
"use strict";
const API = "https://jkaszobhblvpupaayyoy.supabase.co/functions/v1/admin";
const AGENT = { ops: "App ops", trainer: "Trainer", marketing: "Marketing", brief: "Chief of staff", school: "Coach school",
  inbox: "Inbox", website: "Website keeper", growth: "Growth", newsletter: "Newsletter", support: "Support",
  comments: "Comment replies", experience: "App experience", search: "Search and guides", books: "Compliance and books", engage: "Engage list" };
const $ = (id) => document.getElementById(id);
// This browser belongs to the owner: leave its visits out of the website traffic counts (see /t.js).
try { localStorage.setItem("kskip", "1"); localStorage.setItem("umami.disabled", "1"); } catch { /* storage off */ }
let token = "";
let data = null;
let tab = "all";

function storedToken() {
  try { return sessionStorage.getItem("kedgeAdmin") || localStorage.getItem("kedgeAdmin") || ""; } catch { return ""; }
}
function saveToken(t, remember) {
  try {
    sessionStorage.setItem("kedgeAdmin", t);
    if (remember) localStorage.setItem("kedgeAdmin", t); else localStorage.removeItem("kedgeAdmin");
  } catch { /* private mode: keep it in memory only */ }
}
function clearToken() {
  try { sessionStorage.removeItem("kedgeAdmin"); localStorage.removeItem("kedgeAdmin"); } catch { /* ignore */ }
  token = "";
}

async function call(body) {
  const res = await fetch(API, {
    method: "POST", headers: { "Content-Type": "application/json", "x-admin-token": token }, body: JSON.stringify(body),
  });
  const out = await res.json().catch(() => ({}));
  if (res.status === 403) { const e = new Error("locked"); e.locked = true; throw e; }
  if (!res.ok) throw new Error(out.error || `Error ${res.status}`);
  return out;
}

function el(tag, attrs = {}, text) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  if (text !== undefined) n.textContent = text;
  return n;
}
const usd = (n) => (n == null ? "–" : `$${Number(n).toFixed(2)}`);
const num = (n) => (n == null ? "–" : Number(n).toLocaleString("en-US"));
const when = (iso) => new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

function showLocked(msg = "") {
  $("app").hidden = true; $("refresh").hidden = true; $("signout").hidden = true;
  $("locked").hidden = false; $("lockmsg").textContent = msg; $("token").focus();
}

async function load() {
  try {
    data = await call({ action: "overview" });
  } catch (e) {
    $("app").hidden = false; $("health-title").textContent = `Couldn't load: ${e.message}`; $("health-dot").className = "dot bad"; return;
    $("runmsg").textContent = e.message; return;
  }
  $("locked").hidden = true; $("app").hidden = false; $("refresh").hidden = false; $("signout").hidden = false;
  render();
  window.loadAmbassadors?.();
  loadComp();
  window.loadModeration?.();
}

// ── Rendering ─────────────────────────────────────────────────────
// Approved posts: open the right app's "new post" screen, filled in where the site allows it, with the text on the
// clipboard as well. Must run inside a tap (browsers block pop-ups and clipboard writes otherwise).
function redditParts(it) {
  const m = /^\s*Title:\s*(.+)\n+([\s\S]*)$/.exec(it.action.text || "");
  const title = m ? m[1].trim() : it.title.replace(/^Reddit\s*\([^)]*\):\s*/i, "");
  const body = m ? m[2].trim() : (it.action.text || "");
  const sub = (/\br\/([A-Za-z0-9_]{2,21})/.exec(it.title + " " + (it.body || "")) || [])[1];
  return { title, body, sub };
}
const CHANNELS = {
  reddit: { name: "Reddit", fill: "title and post", open: (it) => {
    const { title, body, sub } = redditParts(it);
    return { url: `https://www.reddit.com/${sub ? `r/${sub}/` : ""}submit?type=TEXT&selftext=true&title=${encodeURIComponent(title)}&text=${encodeURIComponent(body)}`, copy: body };
  } },
  x: { name: "X", fill: "post", open: (it) => ({ url: `https://x.com/intent/post?text=${encodeURIComponent(it.action.text)}`, copy: it.action.text }) },
  instagram: { name: "Instagram", fill: null, open: (it) => ({ url: "https://www.instagram.com/", copy: it.action.text }) },
  tiktok: { name: "TikTok", fill: null, open: (it) => ({ url: "https://www.tiktok.com/upload", copy: it.action.text }) },
};
const channelOf = (it) => it.action?.type === "post" ? CHANNELS[(it.action.channel || "").toLowerCase().replace(/^twitter$/, "x")] || null : null;
function openPost(it) {
  const ch = channelOf(it); if (!ch) return;
  const { url, copy } = ch.open(it);
  try { navigator.clipboard.writeText(copy).catch(() => {}); } catch { /* ignore */ }
  window.open(url, "_blank", "noopener");
}
const openHint = (ch) => ch.fill
  ? `Opens ${ch.name} with the ${ch.fill} filled in, and copies the text too. If anything's empty, tap it and paste.`
  : `${ch.name} doesn't let websites fill in a post, so this copies the caption and opens ${ch.name}. Add the photo or video, then paste the caption.`;

// Approved posts wait here until Hunter says he posted them (remembered on this device).
const postedIds = () => { try { return JSON.parse(localStorage.getItem("kedgePosted") || "[]"); } catch { return []; } };
function markPosted(id) { try { localStorage.setItem("kedgePosted", JSON.stringify([...postedIds(), id].slice(-300))); } catch { /* ignore */ } }
function renderReady(items) {
  const posted = new Set(postedIds());
  const ready = items.filter((i) => i.action?.type === "post" && ["approved", "done"].includes(i.status) && !posted.has(i.id));
  $("ready-section").hidden = !ready.length;
  const host = $("ready"); host.replaceChildren();
  for (const it of ready) {
    const c = el("article", { class: "item" });
    const h = el("header"); h.append(el("span", { class: "agent" }, `Post on ${it.action.channel}`), el("time", {}, `Approved ${it.decided_at ? when(it.decided_at) : ""}`));
    c.append(h, el("h3", { class: "title" }, it.title), el("pre", { class: "posttext" }, it.action.text));
    if (it.action.media) c.append(el("p", { class: "muted small" }, `Media: ${it.action.media}`));
    if (it.body_html) {
      const d = el("details", { class: "notes" }); d.append(el("summary", { class: "small" }, "Agent's notes (what to film, when to post)"));
      const b = el("div", { class: "body" }); b.innerHTML = it.body_html; d.append(b); c.append(d); // server-side escaped
    }
    if (it.decision_note) c.append(el("p", { class: "muted small" }, `Your note: ${it.decision_note}`));
    const row = el("div", { class: "row" });
    const copy = el("button", {}, "Copy text");
    copy.addEventListener("click", async () => {
      try { await navigator.clipboard.writeText(it.action.text); copy.textContent = "Copied"; }
      catch { copy.textContent = "Press and hold the text to copy"; }
      setTimeout(() => { copy.textContent = "Copy text"; }, 2000);
    });
    const done = el("button", { class: "ghost" }, "I posted it");
    done.addEventListener("click", () => { markPosted(it.id); render(); });
    const ch = channelOf(it);
    if (ch) {
      const open = el("button", {}, `Open in ${ch.name}`);
      open.addEventListener("click", () => openPost(it));
      copy.className = "ghost";
      row.append(open);
    }
    row.append(copy, done); c.append(row);
    if (ch) c.append(el("p", { class: "muted small" }, openHint(ch)));
    host.append(c);
  }
  return ready.length;
}

const prSettled = (i) => !!i.pr && (i.pr.state === "merged" || i.pr.state === "closed");

function render() {
  const n = data.numbers || {};
  const latest = (data.history || [])[0];
  $("asof").textContent = latest ? `Live now · nightly snapshot ${latest.day}` : "Live now";

  renderHealth(withConnections(data.health, data));
  renderExpiries(data.expiries || []);

  const snap = latest?.data || {};
  const crashes = snap.crashes || {};
  const subs = snap.subscriptions?.metrics || {};
  const cards = [
    ["Users", num(n.users_total)], ["New this week", num(n.users_new_7d)], ["Active, 7 days", num(n.active_7d)],
    ["Active, 28 days", num(n.active_28d)], ["Trials", num(n.plans?.trial ?? subs.active_trials)],
    ["Paid", num((n.plans?.monthly || 0) + (n.plans?.yearly || 0))], ["AI spend this month", usd(n.ai_spend_month_usd)],
    ["Near AI limit", num(n.near_limit_users), n.near_limit_users ? "warn" : ""],
    ["At AI limit", num(n.at_limit_users), n.at_limit_users ? "bad" : ""],
    ["Crashes, 24h", crashes.connected ? num(crashes.events_24h) : "not connected", crashes.events_24h ? "bad" : ""],
    ["Waitlist", snap.marketing?.connected ? num(snap.marketing.waitlist) : "not connected"],
  ];
  if (subs.mrr != null) cards.push(["Monthly revenue", usd(subs.mrr)]);
  const box = $("cards"); box.replaceChildren();
  for (const [label, value, cls] of cards) {
    const c = el("div", { class: `card ${cls || ""}` }); c.append(el("b", {}, value), el("span", {}, label)); box.append(c);
  }

  const hist = [...(data.history || [])].reverse();
  drawLine($("chart-users"), hist.map((h) => h.data?.business?.users_total ?? 0), hist.map((h) => h.day));
  drawLine($("chart-spend"), hist.map((h) => h.data?.business?.ai_spend_month_usd ?? 0), hist.map((h) => h.day));

  const t = $("spend"); t.replaceChildren();
  const head = el("tr"); ["Plan", "Users", "Average", "Highest", "Cap"].forEach((h, i) => head.append(el("th", i ? { class: "num" } : {}, h)));
  t.append(head);
  for (const [plan, s] of Object.entries(n.ai_spend_by_plan || {})) {
    const r = el("tr");
    r.append(el("td", {}, plan), el("td", { class: "num" }, num(s.users)), el("td", { class: "num" }, usd(s.avg_usd)),
      el("td", { class: "num" }, usd(s.max_usd)), el("td", { class: "num" }, usd(s.cap_usd)));
    t.append(r);
  }
  $("spend-note").textContent = n.ai_spend_tests_usd == null ? "" :
    `Not in this table: Kedge's own test runs (${usd(n.ai_spend_tests_usd)}) and extras members bought (${usd(n.ai_spend_extras_usd)}).`;
  loadMemberSpend();

  // Crashes sit in the status panel, under the Crash reports row; only shown when there are some.
  const cr = $("crashes"); cr.replaceChildren();
  if (crashes.connected && crashes.top?.length) cr.append(el("h3", {}, "Crashes, last 24 hours"));
  if (crashes.connected && crashes.top?.length) for (const c of crashes.top) {
    const p = el("p"); const a = el("a", { href: c.link || "#", target: "_blank", rel: "noopener" }, c.title);
    p.append(a, el("span", { class: "muted small" }, ` · ${c.events} events on ${c.devices} devices`)); cr.append(p);
  }

  const co = $("coaching"); co.replaceChildren();
  const groups = snap.coaching?.groups || [];
  if (!groups.length) co.append(el("p", { class: "empty" }, "Shown once 20 or more people are training. Small groups are never shown."));
  else {
    const ct = el("table"); const h = el("tr");
    ["Group", "People", "Adherence", "Workouts/wk", "Sets/workout", "Easy sets", "Hard sets", "Readiness", "Food logged"].forEach((x, i) => h.append(el("th", i ? { class: "num" } : {}, x)));
    ct.append(h);
    for (const g of groups) {
      const r = el("tr");
      r.append(el("td", {}, g.grp), ...[g.users, `${g.adherence_pct}%`, g.workouts_per_week, g.sets_per_workout, `${g.easy_set_pct ?? "–"}%`,
        `${g.hard_set_pct ?? "–"}%`, g.avg_readiness ?? "–", `${g.food_logging_pct}%`].map((v) => el("td", { class: "num" }, String(v))));
      ct.append(r);
    }
    co.append(ct);
  }

  const items = data.items || [];
  // A code change already merged or closed on GitHub needs nothing from Hunter, even if its card is still open.
  const waiting = items.filter((i) => i.status === "open" && i.kind === "approval" && !prSettled(i));
  // Deadlines within a week (or overdue) need Hunter too, so they count toward "Waiting for you".
  const dueSoon = (data.expiries || []).filter((r) => r.days <= 7);
  const readyCount = renderReady(items);
  const needsYou = waiting.length + dueSoon.length + readyCount;
  $("waitcount").textContent = needsYou ? String(needsYou) : "";
  $("deadlinecount").textContent = dueSoon.length ? String(dueSoon.length) : "";
  renderDueSoon(dueSoon);
  fillItems($("waiting"), waiting, "Nothing waiting. The agents will add things here.");
  // The feed shows only what's new. Anything read, approved or rejected folds into "Earlier" at the bottom.
  const feedAll = items.filter((i) => !window.isSchoolItem?.(i) && (tab === "all" || i.agent === tab));
  const fresh = feedAll.filter((i) => i.status === "open" && !prSettled(i));
  const earlier = feedAll.filter((i) => !fresh.includes(i));
  fillItems($("feed"), fresh, "All caught up. New reports from the agents show up here.");
  // One tap clears every unread report (approvals still need their own decision).
  const unread = fresh.filter((i) => i.kind === "report");
  if (unread.length > 1) {
    const all = el("button", { class: "ghost markall" }, `Mark all ${unread.length} reports read`);
    all.addEventListener("click", async () => {
      all.disabled = true;
      let n = 0;
      for (const it of unread) {
        all.textContent = `Marking read… ${++n} of ${unread.length}`;
        try { await call({ action: "decide", id: it.id, decision: "approve", note: "" }); } catch { /* skip it; it stays unread */ }
      }
      await load();
    });
    $("feed").prepend(all);
  }
  if (earlier.length) {
    const d = el("details", { class: "earlier" });
    d.append(el("summary", {}, `Earlier (${earlier.length})`));
    const box = el("div", { class: "items" });
    for (const it of earlier.slice(0, 40)) box.append(itemCard(it));
    d.append(box); $("feed").append(d);
  }
  window.renderSchool?.(items, itemCard);

  // Reported coach replies
  const reports = data.reports || [];
  $("reportcount").textContent = reports.length ? String(reports.length) : "";
  const rhost = $("reports");
  rhost.replaceChildren();
  if (!reports.length) rhost.append(el("p", { class: "empty" }, "Nothing reported."));
  const reasonText = { unsafe: "Could get someone hurt", wrong: "Wrong", unhelpful: "Didn't help", other: "Something else" };
  for (const r of reports) {
    const card = el("article", { class: "item" });
    card.append(el("h3", {}, `${reasonText[r.reason] || r.reason} · ${new Date(r.created_at).toLocaleString()}`));
    if (r.question) card.append(el("p", { class: "muted small" }, `Athlete asked: ${r.question}`));
    card.append(el("p", {}, `Coach said: ${r.reply}`));
    if (r.note) card.append(el("p", { class: "small" }, `Their note: ${r.note}`));
    const done = el("button", { class: "ghost" }, "Mark as handled");
    done.addEventListener("click", async () => {
      done.disabled = true;
      try { await call({ action: "closeReport", id: r.id }); card.remove(); }
      catch { done.disabled = false; done.textContent = "Couldn't save. Try again"; }
    });
    card.append(done);
    rhost.append(card);
  }
}

function drawLine(host, values, labels) {
  host.replaceChildren();
  if (values.length < 2) { host.append(el("p", { class: "empty" }, "Builds up after a few nights.")); return; }
  const w = 300, h = 90, max = Math.max(...values, 1), step = w / (values.length - 1);
  const pts = values.map((v, i) => `${(i * step).toFixed(1)},${(h - 6 - (v / max) * (h - 12)).toFixed(1)}`).join(" ");
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg"); svg.setAttribute("viewBox", `0 0 ${w} ${h}`); svg.setAttribute("class", "line");
  svg.setAttribute("preserveAspectRatio", "none"); svg.setAttribute("role", "img");
  svg.setAttribute("aria-label", `${labels[0]} to ${labels[labels.length - 1]}: ${values[0]} to ${values[values.length - 1]}`);
  const pl = document.createElementNS(ns, "polyline");
  pl.setAttribute("points", pts); pl.setAttribute("fill", "none"); pl.setAttribute("stroke", "#7C9DFF"); pl.setAttribute("stroke-width", "2");
  pl.setAttribute("vector-effect", "non-scaling-stroke");
  svg.append(pl); host.append(svg);
  host.append(el("div", { class: "muted small" }, `Now ${values[values.length - 1]} · high ${max}`));
}

function fillItems(host, items, emptyText) {
  host.replaceChildren();
  if (!items.length) { host.append(el("p", { class: "empty" }, emptyText)); return; }
  for (const it of items) host.append(itemCard(it));
}

function itemCard(it) {
  const node = $("item-tpl").content.firstElementChild.cloneNode(true);
  node.querySelector(".agent").textContent = AGENT[it.agent] || it.agent;
  const st = node.querySelector(".status");
  st.textContent = it.status === "open" ? (it.kind === "approval" ? "needs approval" : "new") : it.status;
  st.classList.add(it.status);
  node.querySelector("time").textContent = when(it.created_at);
  node.querySelector(".title").textContent = it.title;

  const pr = node.querySelector(".pr");
  if (it.pr_number) {
    const a = el("a", { href: it.pr?.url || `https://github.com/hstorrance-96/kedge-app/pull/${it.pr_number}`, target: "_blank", rel: "noopener" }, `Pull request #${it.pr_number}`);
    pr.append(a);
    if (it.pr) pr.append(` · tests ${it.pr.checks} · ${it.pr.state}`);
  }

  const body = node.querySelector(".body");
  body.innerHTML = it.body_html || ""; // server-side escaped markdown
  if ((it.body || "").length > 600) {
    const more = el("button", { class: "more" }, "Show all");
    more.addEventListener("click", () => { body.classList.toggle("open"); more.textContent = body.classList.contains("open") ? "Show less" : "Show all"; });
    body.after(more);
  }

  const act = node.querySelector(".action");
  if (it.action?.type === "post") {
    act.append(el("div", { class: "muted small" }, `Post for ${it.action.channel}`), el("pre", {}, it.action.text));
    const copy = el("button", { class: "ghost" }, "Copy text");
    copy.addEventListener("click", async () => { await navigator.clipboard.writeText(it.action.text); copy.textContent = "Copied"; });
    act.append(copy);
  } else if (it.action?.type === "guide") {
    act.append(el("div", { class: "muted small" }, `Guide for kedge.fit/guides/${it.action.slug}/ · what Google shows: ${it.action.description || ""}`));
    const frame = el("iframe", { sandbox: "", title: "Guide preview", referrerpolicy: "no-referrer" });
    frame.srcdoc = it.action.html;
    act.append(frame);
  } else if (it.action?.type === "email") {
    act.append(el("div", { class: "muted small" }, `Email to ${(it.action.audience === "waitlist" ? "everyone on the waitlist" : "newsletter subscribers (waitlist people who ticked the box)")} · subject: ${it.action.subject}`));
    const frame = el("iframe", { sandbox: "", title: "Email preview", referrerpolicy: "no-referrer" });
    frame.srcdoc = it.action.html;
    act.append(frame);
  }

  if (it.result) node.querySelector(".result").textContent = it.result;
  if (it.decision_note) node.querySelector(".result").append(el("div", {}, `Your note: ${it.decision_note}`));

  const decide = node.querySelector(".decide");
  if (it.status !== "open") decide.remove();
  else if (prSettled(it)) {
    decide.replaceWith(el("p", { class: "muted small" }, it.pr.state === "merged"
      ? "Already merged on GitHub. Nothing to do here."
      : "This pull request was closed on GitHub without merging. Nothing to do here."));
  }
  else {
    const approve = node.querySelector(".approve"), reject = node.querySelector(".reject"), note = node.querySelector("textarea");
    approve.textContent = it.kind === "report" ? "Mark read"
      : it.pr_number ? "Approve and merge" : it.action?.type === "email" ? (it.action.audience === "waitlist" ? "Approve and send to waitlist" : "Approve and send newsletter")
      : it.action?.type === "guide" ? "Approve and publish" : "Approve";
    if (it.kind === "report") {
      reject.remove();
      note.addEventListener("input", () => { approve.textContent = note.value.trim() ? "Send feedback and mark read" : "Mark read"; });
    }
    const go = async (decision) => {
      if (decision === "approve" && it.action?.type === "email" && !confirm(`Send "${it.action.subject}" to ${it.action.audience === "waitlist" ? "everyone on the waitlist" : "newsletter subscribers"} now?`)) return;
      approve.disabled = true; if (reject.isConnected) reject.disabled = true;
      try {
        const r = await call({ action: "decide", id: it.id, decision, note: note.value.trim() });
        node.querySelector(".result").textContent = r.result || r.error || r.status;
        await load();
      } catch (e) { node.querySelector(".result").textContent = e.message; approve.disabled = false; if (reject.isConnected) reject.disabled = false; }
    };
    approve.addEventListener("click", () => { if (channelOf(it)) openPost(it); go("approve"); });
    if (channelOf(it)) approve.textContent = `Approve and open ${channelOf(it).name}`;
    reject.addEventListener("click", () => go("reject"));
  }
  return node;
}

// ── Health line and expiries ──────────────────────────────────────
const HEALTH_TITLE = { ok: "Everything is working", warn: "Something needs a look", bad: "Something is broken" };
const STATE_WORD = { ok: "Working", warn: "Needs a look", bad: "Broken", off: "Not set up" };

// The connections that aren't health checks yet, as extra rows in the same list (Hunter, Dec 2: all in one place).
function withConnections(h, d) {
  if (!h) return h;
  const pool = d.offerCodesLeft || {};
  const extra = [
    d.connected?.waitlist
      ? { name: "Waitlist list", state: "ok", detail: "Brevo's waitlist list is connected." }
      : { name: "Waitlist list", state: "off", detail: "Brevo's waitlist list isn't connected." },
    { name: "Referral codes", state: (pool.friend > 0 && pool.referrer > 0) ? "ok" : "off",
      detail: `Free-month codes left: ${pool.friend ?? 0} for friends, ${pool.referrer ?? 0} for referrers.` },
    { name: "Ambassador codes", state: pool.ambassador > 0 ? "ok" : "off", detail: `Coach Pro codes left: ${pool.ambassador ?? 0}.` },
  ];
  const have = new Set(h.checks.map((c) => c.name));
  return { ...h, checks: [...h.checks, ...extra.filter((c) => !have.has(c.name))] };
}

function renderHealth(h) {
  const list = $("health-list"); list.replaceChildren();
  if (!h) { $("health-title").textContent = "No status yet"; $("health-dot").className = "dot"; return; }
  $("health-dot").className = `dot ${h.overall}`;
  $("health-title").textContent = HEALTH_TITLE[h.overall] || "Status";
  $("health-when").textContent = `Checked ${when(h.checked_at)}`;
  // Problems first, then what's working, then what isn't set up yet.
  const order = { bad: 0, warn: 1, ok: 2, off: 3 };
  for (const c of [...h.checks].sort((a, b) => order[a.state] - order[b.state])) {
    const li = el("li", { class: c.state });
    li.append(el("span", { class: "dot " + c.state }), el("b", {}, c.name), el("span", { class: "state" }, STATE_WORD[c.state] || c.state),
      el("span", { class: "muted" }, c.detail));
    list.append(li);
  }
  // Problems always show; the working and not-set-up checks hide behind one button. The choice is remembered.
  const fine = h.checks.filter((c) => c.state === "ok" || c.state === "off").length;
  let showAll = false;
  try { showAll = localStorage.getItem("kedgeShowAllChecks") === "1"; } catch { /* ignore */ }
  $("health").classList.toggle("all", showAll);
  const old = $("health").querySelector(".showall"); if (old) old.remove();
  if (fine) {
    const label = (all) => all ? "Hide working checks" : `Show ${fine} working check${fine === 1 ? "" : "s"}`;
    const b = el("button", { type: "button", class: "showall" }, label(showAll));
    b.addEventListener("click", () => {
      const all = $("health").classList.toggle("all");
      b.textContent = label(all);
      try { localStorage.setItem("kedgeShowAllChecks", all ? "1" : "0"); } catch { /* ignore */ }
    });
    $("health").append(b);
  }
}

const timeLeft = (r) => (r.days < 0 ? `${-r.days} days overdue` : r.days === 0 ? "Today" : r.days === 1 ? "1 day" : `${r.days} days`);
const niceDate = (d) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

function renderDueSoon(rows) {
  $("due-soon-section").hidden = !rows.length;
  const t = $("due-soon"); t.replaceChildren();
  if (!rows.length) return;
  const head = el("tr"); ["What", "Date", "Time left", "What to do"].forEach((h) => head.append(el("th", {}, h))); t.append(head);
  for (const r of rows) {
    const tr = el("tr");
    tr.append(el("td", {}, r.label), el("td", {}, niceDate(r.expires_on)), el("td", { class: "left " + r.state }, timeLeft(r)), el("td", { class: "muted" }, r.note || ""));
    t.append(tr);
  }
}

function renderExpiries(rows) {
  const t = $("expiries"); t.replaceChildren();
  if (!rows.length) { t.append(el("caption", { class: "empty" }, "No deadlines listed yet.")); return; }
  const head = el("tr"); ["What", "Next date", "Repeats", "Time left", "Note", ""].forEach((h) => head.append(el("th", {}, h))); t.append(head);
  for (const r of rows) {
    const tr = el("tr");
    const left = timeLeft(r), date = niceDate(r.expires_on);
    const cell = el("td"); const done = el("button", { class: "ghost small-btn", type: "button" }, "Remove");
    done.addEventListener("click", async () => {
      if (!confirm(`Remove "${r.label}" from the list?`)) return;
      done.disabled = true;
      try { await call({ action: "removeExpiry", id: r.id }); await load(); } catch (e) { $("expiry-msg").textContent = e.message; done.disabled = false; }
    });
    cell.append(done);
    const REP = { weekly: "Every week", monthly: "Every month", quarterly: "Every 3 months", yearly: "Every year" };
    tr.append(el("td", {}, r.label), el("td", {}, date), el("td", { class: "muted" }, REP[r.repeats] || "One time"), el("td", { class: "left " + r.state }, left), el("td", { class: "muted" }, r.note || ""), cell);
    t.append(tr);
  }
}

$("expiry-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  $("expiry-msg").textContent = "";
  try {
    await call({ action: "addExpiry", label: $("expiry-label").value, expires_on: $("expiry-date").value, repeats: $("expiry-repeats").value, note: $("expiry-note").value });
    $("expiry-form").reset();
    await load();
  } catch (err) { $("expiry-msg").textContent = err.message; }
});

// ── Wiring ────────────────────────────────────────────────────────
$("unlock").addEventListener("submit", async (e) => {
  e.preventDefault();
  token = $("token").value.trim();
  saveToken(token, $("remember").checked);
  $("token").value = "";
  await load();
});
$("signout").addEventListener("click", () => { clearToken(); showLocked(); });
$("refresh").addEventListener("click", load);
// Top-level pages: the dashboard, and "Waiting for you" on its own page with its count on the tab.
for (const b of document.querySelectorAll(".pages button")) {
  b.addEventListener("click", () => {
    for (const x of document.querySelectorAll(".pages button")) x.setAttribute("aria-selected", String(x === b));
    $("page-posts").hidden = b.dataset.page !== "posts";
    if (b.dataset.page === "posts") window.loadPosts?.();
    $("page-give").hidden = b.dataset.page !== "give";
    if (b.dataset.page === "give") window.loadGiveaway?.();
    $("page-cal").hidden = b.dataset.page !== "cal";
    if (b.dataset.page === "cal") loadCalendar();
    $("page-deadlines").hidden = b.dataset.page !== "deadlines";
    $("page-traffic").hidden = b.dataset.page !== "traffic";
    if (b.dataset.page === "traffic") window.loadTraffic?.();
    $("page-dash").hidden = b.dataset.page !== "dash";
    $("page-school").hidden = b.dataset.page !== "school";
    $("page-amb").hidden = b.dataset.page !== "amb";
    $("page-mod").hidden = b.dataset.page !== "mod";
    if (b.dataset.page === "amb") window.loadAmbassadors?.();
    if (b.dataset.page === "mod") window.loadModeration?.();
    $("page-agents").hidden = b.dataset.page !== "agents";
    if (b.dataset.page === "agents") window.loadAgents?.();
  });
}

for (const b of document.querySelectorAll(".tabs button")) {
  b.addEventListener("click", () => {
    tab = b.dataset.agent;
    for (const x of document.querySelectorAll(".tabs button")) x.setAttribute("aria-selected", String(x === b));
    if (data) render();
  });
}

window.kedgeCall = call;
window.kedgeReload = load;
token = storedToken();
if (token) load(); else showLocked();

// Review emails: the server sends each one to Hunter's inbox, numbered, about a second apart.


// Members: everyone in one sheet (app members, waitlist, beta sign-ups, ambassadors), search, filter by type,
// switch Beta tester, free Coach Pro and posting one at a time or in bulk. Switches only apply to app accounts.
let members = [];
let memType = "all";
const picked = new Set();
const KEYS = { beta: "betaTester", coach: "freeCoachPro", post: "canPost" };
const LABELS = { beta: "Beta tester", coach: "Free Coach Pro", post: "Posting and comments" };
const matchesType = (m) => memType === "all" || (memType === "member" ? m.member : memType === "ambassador" ? !!m.ambassador : m[memType]);
const shown = () => {
  const q = ($("mem-q")?.value || "").trim().toLowerCase();
  return members.filter((m) => matchesType(m) && (!q || `${m.name || ""} ${m.email || ""}`.toLowerCase().includes(q)));
};
async function loadComp() {
  if (!$("mem-rows")) return;
  try {
    const out = await call({ action: "members" });
    members = out.members;
    drawMembers();
    if (out.problems?.length) $("mem-msg").textContent = `Couldn't load everything: ${out.problems.join("; ")}`;
  } catch (e) { $("mem-msg").textContent = e.message; }
}
function memSwitch(m, field) {
  if (!m.id && field === "beta" && m.beta) return tfCell(m);
  if (!m.id) return el("span", { title: "Not in the app yet" }, "–");
  const key = KEYS[field];
  const b = el("button", { type: "button", class: "switch", role: "switch", "aria-checked": String(!!m[key]), "aria-label": `${LABELS[field]} for ${m.name || m.email || "this member"}` });
  b.addEventListener("click", () => setMembers([m.id], field, !m[key]));
  return b;
}
function tags(m) {
  const td = el("td", { class: "who" });
  td.append(el("span", { class: "nm" }, m.name || "No name"));
  const t = el("span", { class: "tags" }); td.append(t);
  if (m.member) t.append(el("span", { class: "tag member" }, "App"));
  if (m.beta) t.append(el("span", { class: "tag beta" }, "Beta sign-up"));
  if (m.waitlist) t.append(el("span", { class: "tag" }, "Waitlist"));
  if (m.ambassador) t.append(el("span", { class: "tag amb" }, m.ambassador === "active" ? "Ambassador" : `Ambassador (${m.ambassador})`));
  return td;
}
// Newsletter: the box on the kedge.fit waitlist forms (Dec 9). Yes = ticked, No = left unticked,
// "Not asked" = joined the waitlist before the box existed. Blank for people who aren't on the waitlist.
function newsCell(m) {
  if (!m.waitlist) return el("td", { class: "na" }, "–");
  if (m.newsletter === true) { const td = el("td"); td.append(el("span", { class: "tag news" }, "Yes")); return td; }
  if (m.newsletter === false) return el("td", {}, "No");
  return el("td", { class: "muted", title: "Joined before the newsletter box was on the form" }, "Not asked");
}
function drawMembers() {
  const body = $("mem-rows"); body.replaceChildren();
  const list = shown();
  $("mem-empty").hidden = members.length > 0;
  $("mem-total").textContent = members.length ? (list.length === members.length ? `${members.length} people` : `${list.length} of ${members.length}`) : "";
  document.querySelector("#members .mem-wrap").hidden = members.length === 0;
  for (const b of document.querySelectorAll("#mem-types button")) b.setAttribute("aria-pressed", String(b.dataset.type === memType));
  if (members.length && !list.length) {
    const tr = el("tr"); tr.append(el("td", { colspan: "10", class: "muted" }, "Nobody matches.")); body.append(tr);
  }
  for (const m of list) {
    const tr = el("tr", picked.has(m.key) ? { class: "picked" } : {});
    const box = el("input", { type: "checkbox", "aria-label": `Select ${m.name || m.email || "person"}` });
    box.checked = picked.has(m.key);
    box.addEventListener("change", () => { box.checked ? picked.add(m.key) : picked.delete(m.key); tr.classList.toggle("picked", box.checked); bulkBar(); });
    const first = el("td"); first.append(box);
    const sw = (f) => { const td = el("td"); td.append(memSwitch(m, f)); return td; };
    tr.append(first, tags(m), sw("beta"), sw("coach"), sw("post"),
      el("td", { class: "num" + (m.id ? "" : " na") }, m.id ? String(m.strikes) : "–"),
      el("td", { class: "email", title: m.email || "" }, m.email || "–"),
      newsCell(m),
      el("td", {}, m.subscription ? `Pays (${m.subscription})` : (m.freeCoachPro ? "Free Coach Pro" : (m.member ? "None" : "–"))),
      el("td", {}, m.joined ? new Date(m.joined).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }) : "–"));
    body.append(tr);
  }
  const all = $("mem-all");
  all.checked = list.length > 0 && list.every((m) => picked.has(m.key));
  all.indeterminate = !all.checked && list.some((m) => picked.has(m.key));
  bulkBar();
}
function bulkBar() {
  $("mem-bulk").hidden = picked.size === 0;
  const inApp = members.filter((m) => picked.has(m.key) && m.id).length;
  $("mem-count").textContent = `${picked.size} selected${inApp < picked.size ? ` (${inApp} in the app)` : ""}`;
  $("mem-note").hidden = inApp === picked.size;
  const invitable = tfPicked();
  $("mem-tf-row").hidden = invitable.length === 0;
  $("mem-tf-label").textContent = `TestFlight (${invitable.length} not in the app yet)`;
}

// TestFlight invites: for beta sign-ups who aren't in the app yet. The server starts the "TestFlight invite" workflow
// (it holds the App Store Connect key), then the row asks how it went until Apple answers.
const tfPicked = () => members.filter((m) => picked.has(m.key) && m.beta && !m.id && m.email);
const shortDate = (d) => new Date(d).toLocaleDateString(undefined, { month: "short", day: "numeric" });
const tfState = {};  // runId -> "running" | text
function tfCell(m) {
  if (m.invitedAt) {
    const s = m.inviteRun ? tfState[m.inviteRun] : null;
    const label = s === "running" ? "Inviting…" : `Invited ${shortDate(m.invitedAt)}`;
    const span = el("span", { class: "tf-done", title: typeof s === "string" && s !== "running" ? s : "Sent to Apple. Tap to invite again." }, label);
    span.style.cursor = "pointer";
    span.addEventListener("click", () => tfInvite([m]));
    return span;
  }
  const b = el("button", { type: "button", class: "tf-btn", "aria-label": `Invite ${m.name || m.email} to TestFlight` }, "Invite");
  b.addEventListener("click", () => tfInvite([m]));
  return b;
}
async function tfInvite(list) {
  const who = list.length === 1 ? (list[0].name || list[0].email) : `${list.length} people`;
  if (!confirm(`Invite ${who} to the TestFlight beta? Apple emails them the download link once the build is approved for outside testers.`)) return;
  $("mem-msg").textContent = "Asking Apple…";
  try {
    const out = await call({ action: "tfInvite", emails: list.map((m) => m.email) });
    const now = new Date().toISOString();
    for (const s of out.started || []) {
      const m = members.find((x) => x.email === s.email);
      if (m) { m.invitedAt = now; m.inviteRun = s.runId; }
      if (s.runId) { tfState[s.runId] = "running"; tfWatch(s.runId); }
    }
    $("mem-msg").textContent = out.error || `Invite started for ${out.started.length} ${out.started.length === 1 ? "person" : "people"}. Apple's answer shows here in about a minute.`;
    drawMembers();
  } catch (e) { $("mem-msg").textContent = e.message; }
}
async function tfWatch(runId, tries = 0) {
  await new Promise((r) => setTimeout(r, tries ? 15000 : 30000));
  try {
    const out = await call({ action: "tfInviteResult", runId });
    if (out.status !== "completed") { if (tries < 12) return tfWatch(runId, tries + 1); tfState[runId] = "Still waiting on GitHub."; }
    else {
      const text = (out.lines || []).join(" ") || (out.conclusion === "success" ? "Done." : "Something went wrong.");
      tfState[runId] = text;
      $("mem-msg").textContent = out.conclusion === "success" ? text : `Invite failed: ${text}`;
    }
  } catch (e) { tfState[runId] = e.message; }
  drawMembers();
}
async function setMembers(ids, field, on) {
  const what = LABELS[field];
  if (!ids.length) { $("mem-msg").textContent = "None of the people you picked have an app account yet."; return; }
  if (ids.length > 1 && !confirm(`Turn ${what} ${on ? "on" : "off"} for ${ids.length} people?`)) return;
  const apply = () => { for (const m of members) if (ids.includes(m.id)) { m[KEYS[field]] = on; if (field === "post" && on) m.strikes = 0; } };
  try {
    const out = await call({ action: "membersSet", ids, field, on, note: ids.length > 1 ? "Bulk from Members sheet" : "" });
    if (out.error) { $("mem-msg").textContent = out.error; return; }
    apply();
    $("mem-msg").textContent = `${what} ${on ? "on" : "off"} for ${out.changed} ${out.changed === 1 ? "person" : "people"}.`;
    drawMembers();
  } catch (e) { $("mem-msg").textContent = e.message; }
}
for (const b of document.querySelectorAll("#mem-types button")) b.addEventListener("click", () => { memType = b.dataset.type; drawMembers(); });
$("mem-q")?.addEventListener("input", drawMembers);
$("mem-all")?.addEventListener("change", (ev) => { for (const m of shown()) ev.target.checked ? picked.add(m.key) : picked.delete(m.key); drawMembers(); });
$("mem-clear")?.addEventListener("click", () => { picked.clear(); drawMembers(); });
$("mem-tf")?.addEventListener("click", () => tfInvite(tfPicked()));
for (const b of document.querySelectorAll("#mem-bulk button[data-field]")) {
  b.addEventListener("click", () => setMembers(members.filter((m) => picked.has(m.key) && m.id).map((m) => m.id), b.dataset.field, b.dataset.on === "true"));
}

// ── Calendar: a month heat map of every scheduled post (ops/social/scheduled.json) ──
const CAL_CHANNELS = { instagram: "Instagram", facebook: "Facebook", x: "X", linkedin: "LinkedIn", threads: "Threads", tiktok: "TikTok", reddit: "Reddit" };
const CH_COLOR = { instagram: "#E1306C", facebook: "#4C8DF6", x: "#EEF1F6", linkedin: "#38A0E8", threads: "#B07CFF", tiktok: "#4ED3C8", reddit: "#FF7A45" };
let calPosts = [], calMonth = null, calCh = "all", calSel = null;
const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
async function loadCalendar() {
  if (!calMonth) { const t = new Date(); calMonth = new Date(t.getFullYear(), t.getMonth(), 1); }
  try {
    const out = await call({ action: "calendar" });
    calPosts = (out.posts || []).filter((p) => p.date && p.status !== "cancelled");
    $("cal-msg").textContent = out.connected === false ? "GitHub isn't connected, so the schedule can't be read." : "";
  } catch (e) { $("cal-msg").textContent = e.message; }
  drawCalendar();
}
function calFor(day) { return calPosts.filter((p) => p.date === day && (calCh === "all" || p.channel === calCh)); }
function drawCalendar() {
  const chips = $("cal-ch"); chips.replaceChildren();
  for (const [k, label] of [["all", "All"], ...Object.entries(CAL_CHANNELS)]) {
    const b = el("button", { type: "button", "aria-pressed": String(calCh === k) }, label);
    b.addEventListener("click", () => { calCh = k; drawCalendar(); });
    chips.append(b);
  }
  $("cal-title").textContent = calMonth.toLocaleDateString(undefined, { month: "long", year: "numeric" });
  const grid = $("cal-grid"); grid.replaceChildren();
  for (const d of ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]) grid.append(el("div", { class: "dow" }, d));
  const first = new Date(calMonth); const start = new Date(first); start.setDate(1 - ((first.getDay() + 6) % 7));
  const today = ymd(new Date());
  let upcomingEmpty = 0;
  for (let i = 0; i < 42; i++) {
    const d = new Date(start); d.setDate(start.getDate() + i);
    if (i >= 35 && d.getMonth() !== calMonth.getMonth()) break;
    const key = ymd(d), posts = calFor(key), n = posts.length;
    const inMonth = d.getMonth() === calMonth.getMonth(), past = key < today;
    const cls = ["day", inMonth ? "" : "out", past ? "past" : "", key === today ? "today" : "", n ? `h${Math.min(n, 3)}` : (!past ? "gap" : ""), calSel === key ? "sel" : ""].filter(Boolean).join(" ");
    if (inMonth && !past && !n) upcomingEmpty++;
    const cell = el("button", { type: "button", class: cls, "aria-label": `${d.toDateString()}: ${n ? `${n} post${n === 1 ? "" : "s"}` : "nothing scheduled"}` });
    cell.append(el("span", { class: "n" }, String(d.getDate())));
    const dots = el("span", { class: "ch" });
    for (const p of posts) { const dot = el("i"); dot.style.background = CH_COLOR[p.channel] || "#fff"; dots.append(dot); }
    cell.append(dots);
    cell.addEventListener("click", () => { calSel = key; drawCalendar(); showDay(key); });
    cell.addEventListener("mouseenter", (ev) => tip(ev, key, posts));
    cell.addEventListener("mousemove", (ev) => moveTip(ev));
    cell.addEventListener("mouseleave", () => { $("cal-tip").hidden = true; });
    grid.append(cell);
  }
  $("calcount").textContent = "";
  if (calSel) showDay(calSel); else $("cal-day").replaceChildren();
  const where = calCh === "all" ? "" : ` on ${CAL_CHANNELS[calCh]}`;
  if (!$("cal-msg").textContent || $("cal-msg").dataset.auto) {
    $("cal-msg").dataset.auto = "1";
    $("cal-msg").textContent = upcomingEmpty ? `${upcomingEmpty} day${upcomingEmpty === 1 ? "" : "s"} left this month with nothing scheduled${where}.` : `Every day left this month has a post${where}.`;
  }
}
function postLine(p) {
  return `${p.time ? p.time + " · " : ""}${CAL_CHANNELS[p.channel] || p.channel}${p.status === "posted" ? " · posted" : ""}: ${p.title || (p.text || "").slice(0, 80)}`;
}
function tip(ev, key, posts) {
  const t = $("cal-tip"); t.replaceChildren();
  t.append(el("div", {}, new Date(`${key}T12:00:00`).toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" })));
  if (!posts.length) t.append(el("div", { class: "muted" }, "Nothing scheduled."));
  for (const p of posts) t.append(el("div", {}, postLine(p)));
  t.hidden = false; moveTip(ev);
}
function moveTip(ev) {
  const t = $("cal-tip"); const x = Math.min(ev.clientX + 14, window.innerWidth - 340);
  t.style.left = `${x}px`; t.style.top = `${ev.clientY + 14}px`;
}
function showDay(key) {
  const box = $("cal-day"); box.replaceChildren();
  const posts = calFor(key).sort((a, b) => (a.time || "").localeCompare(b.time || ""));
  box.append(el("h3", {}, new Date(`${key}T12:00:00`).toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })));
  if (!posts.length) box.append(el("p", { class: "empty" }, "Nothing scheduled. Ask Claude to queue something for this day."));
  for (const p of posts) {
    const card = el("div", { class: "cal-post" });
    const h = el("header"); const dot = el("i", { style: `display:inline-block;width:9px;height:9px;border-radius:50%;background:${CH_COLOR[p.channel] || "#fff"}` });
    h.append(dot, el("b", {}, CAL_CHANNELS[p.channel] || p.channel), el("span", {}, `${p.time || ""}${p.status === "posted" ? " · posted" : " · scheduled"}`));
    card.append(h);
    if (p.title) card.append(el("p", {}, p.title));
    if (p.text) card.append(el("p", { class: "muted" }, p.text));
    box.append(card);
  }
}
$("cal-prev")?.addEventListener("click", () => { calMonth = new Date(calMonth.getFullYear(), calMonth.getMonth() - 1, 1); calSel = null; drawCalendar(); });
$("cal-next")?.addEventListener("click", () => { calMonth = new Date(calMonth.getFullYear(), calMonth.getMonth() + 1, 1); calSel = null; drawCalendar(); });
