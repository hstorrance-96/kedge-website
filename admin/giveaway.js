// Giveaway tab (Hunter, Dec 24): who entered on kedge.fit, the three drawings, telling each winner, and the launch email
// to everyone who left an address on the home page. The server does the picking and the sending (admin/giveaway.ts).
"use strict";
(() => {
  const host = (id) => document.getElementById(id);
  const E = (tag, attrs = {}, ...kids) => { const n = document.createElement(tag); for (const [k, v] of Object.entries(attrs)) k === "on" ? n.addEventListener("click", v) : n.setAttribute(k, v); n.append(...kids.filter((x) => x != null)); return n; };
  const day = (iso) => new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  const NAME = { website: "kedge.fit", instagram: "Instagram", tiktok: "TikTok" };
  const HOW = {
    instagram: "Open the pinned giveaway reel, tap the likes, and paste the usernames here, one per line. After the pick, check they still follow @kedgefit.",
    tiktok: "Open the pinned giveaway video and paste everyone who commented, one per line. Repeats are counted once.",
  };
  const STATE = { drawn: "Picked, not told yet", told: "Told, waiting for an answer", accepted: "Claimed, code not sent", done: "Finished", passed: "Passed over" };
  let out = null, busy = false, filter = "giveaway", query = "", pasted = {}, sendNow = null;

  function say(text, bad) { const m = host("give-msg"); m.textContent = text || ""; m.style.color = bad ? "" : "var(--good)"; }
  async function ask(body, then) {
    if (busy) return; busy = true; say("Working…");
    try { const r = await call({ action: "giveaway", ...body }); if (r.error) say(r.error, true); else { say(r.result || ""); await then?.(r); } return r; }
    catch (e) { if (e.locked) throw e; say(e.message, true); }
    finally { busy = false; }
  }
  const act = (body) => ask(body, load.bind(null, true));
  const btn = (label, on, ghost) => E("button", { type: "button", class: (ghost ? "ghost " : "") + "small-btn", on }, label);
  const copy = (text, b) => navigator.clipboard.writeText(text).then(() => { const was = b.textContent; b.textContent = "Copied"; setTimeout(() => { b.textContent = was; }, 1500); }, () => say("Couldn't copy. Select the text instead.", true));
  const tile = (v, l) => E("div", { class: "card" }, E("b", {}, String(v)), E("span", {}, l));
  const muted = (t) => E("p", { class: "muted small" }, t);

  function preview(letter, title) {
    ask({ what: "preview", letter }, (r) => {
      const f = E("iframe", { title, sandbox: "", style: "width:100%;height:620px;border:1px solid var(--line);border-radius:10px;background:#fff" }); f.srcdoc = r.html;
      host("give-preview").replaceChildren(E("section", {}, E("h3", {}, `${title}: "${r.subject}"`), f, E("div", { class: "row", style: "margin-top:8px" },
        btn("Send a sample to info@kedge.fit", () => ask({ what: "preview", letter, toMe: true })), btn("Close", () => host("give-preview").replaceChildren(), true))));
      host("give-preview").scrollIntoView({ block: "nearest" });
    });
  }

  function drawing(source) {
    const mine = out.draws.filter((d) => d.source === source), d = mine.find((x) => x.state !== "passed"), web = source === "website";
    const box = E("div", { class: "item" }, E("h3", { style: "margin:0" }, NAME[source]));
    if (!d) {
      if (web) box.append(muted(`${out.canWin} ${out.canWin === 1 ? "entry" : "entries"} can win.`));
      else {
        const t = E("textarea", { rows: "4", placeholder: "username\nusername", "aria-label": NAME[source] + " usernames" }); t.value = pasted[source] || ""; t.addEventListener("input", () => { pasted[source] = t.value; });
        box.append(muted(HOW[source]), t);
      }
      const go = btn("Draw the winner", () => { if (confirm(`Draw the ${NAME[source]} winner now? The pick is kept on record.`)) act({ what: "draw", source, names: pasted[source] || "" }); });
      go.disabled = !out.closed; go.style.marginTop = "8px"; box.append(go);
      if (!out.closed) box.append(muted("Opens after entries close, December 31 at 11:59 PM Eastern."));
    } else {
      const who = web ? d.winner : "@" + d.winner, late = d.state === "told" && Date.now() > Date.parse(d.answer_by);
      box.append(E("p", { style: "margin:8px 0 2px;font-size:18px;font-weight:700;overflow-wrap:anywhere" }, who), muted(`${STATE[d.state]}. Picked ${day(d.drawn_at)} from ${d.eligible}.${d.state === "told" ? ` ${late ? "Their 72 hours ended" : "They have until"} ${day(d.answer_by)}.` : ""}`));
      const row = E("div", { class: "row", style: "margin-top:8px" }), stepTo = (to, extra) => act({ what: "step", id: d.id, to, extra });
      if (d.state === "drawn") {
        if (web) row.append(btn("Email them that they won", () => { if (confirm(`Email ${who} that they won? Their 72 hours start now.`)) stepTo("told"); }), btn("See the email", () => preview("winner", "Winner email"), true));
        else { const c = btn("Copy the message", () => copy(d.message, c), true); row.append(c, btn("I've sent it", () => stepTo("told"))); box.append(E("pre", { style: "white-space:pre-wrap;font:inherit;background:var(--panel2);border-radius:10px;padding:12px" }, d.message)); }
      }
      if (d.state === "told") row.append(btn("They claimed it", () => { if (confirm("Did they say they're 18 or older, in the US, with an iPhone? And they aren't family or in your household?")) stepTo("accepted"); }));
      if (d.state === "accepted") {
        const i = E("input", { type: "text", placeholder: "App Store code", "aria-label": "App Store code", autocomplete: "off", style: "max-width:240px" });
        row.append(i, btn(web ? "Email them the code" : "Make the message", async () => {
          if (!i.value.trim() || !confirm(web ? `Email the code ${i.value.trim()} to ${who}?` : "Mark this as finished and make the message with the code?")) return;
          const r = await stepTo("done", i.value); if (r?.message) sendNow = r.message, paint();
        }), web ? btn("See the email", () => preview("code", "Code email"), true) : null);
      }
      if (d.state !== "done") row.append(btn("Pass over, draw another", () => { const why = prompt("Why? (no answer in 72 hours, not eligible, turned it down)"); if (why !== null) stepTo("passed", why); }, true));
      box.append(row);
    }
    const old = mine.filter((x) => x.state === "passed");
    if (old.length) box.append(muted("Passed over: " + old.map((x) => `${x.winner} (${x.passed_why})`).join(", ")));
    return box;
  }

  function entries() {
    const list = out.entries.filter((e) => e.kind === filter && (!query || e.email.includes(query)));
    const t = E("table", {}, E("tr", {}, ...["Email", "When", "Form", "Tips and offers", ""].map((h) => E("th", {}, h))));
    for (const e of list.slice(0, 300)) {
      const can = e.kind === "giveaway";
      t.append(E("tr", {}, E("td", { style: "overflow-wrap:anywhere" }, e.email, e.excluded_why ? E("div", { class: "muted small" }, "Can't win: " + e.excluded_why) : null, e.unsubscribed_at ? E("div", { class: "muted small" }, "Unsubscribed") : null),
        E("td", {}, day(e.created_at)), E("td", {}, e.spot || "–"), E("td", {}, e.newsletter ? "Yes" : "No"),
        E("td", {}, !can ? "" : e.excluded_why ? btn("Allow", () => act({ what: "exclude", id: e.id, why: "" }), true) : btn("Rule out", () => { const why = prompt("Why can't this one win? (family, household, employee, not in the US)"); if (why) act({ what: "exclude", id: e.id, why }); }, true))));
    }
    return list.length ? E("div", { style: "overflow-x:auto" }, t, list.length > 300 ? muted(`Showing the newest 300 of ${list.length}.`) : null) : E("p", { class: "empty" }, "None yet.");
  }

  function paint() {
    if (!out) return;
    const c = out.counts, l = out.launch;
    host("give-kpis").replaceChildren(tile(c.giveaway, "Website entries"), tile(out.canWin, "Can win"), tile(c.launch, "Launch list"), tile(c.news, "Tips and offers list"), tile(l.sent, "Got the launch email"));
    host("give-draws").replaceChildren(...["instagram", "tiktok", "website"].map(drawing));
    const once = host("give-once"); once.replaceChildren();
    if (sendNow) { const text = sendNow, b = btn("Copy", () => copy(text, b)); once.append(E("div", { class: "item" }, E("h3", { style: "margin:0" }, "Send them this"), E("pre", { style: "white-space:pre-wrap;font:inherit" }, text), b, btn("Done", () => { sendNow = null; paint(); }, true))); }
    host("give-check").replaceChildren(btn("Run a practice draw", () => act({ what: "rehearse" }), true));
    const go = btn(l.on ? "Send the next batch now" : "Send the launch email", () => { if (confirm(`Email up to 200 people that Kedge is live, with the $99.99 link? ${l.waiting} haven't had it. First tap the FOUNDER link on your phone to check it works.`)) act({ what: "launch" }); });
    go.disabled = !out.inStore || !l.waiting;
    host("give-launch").replaceChildren(muted(`${l.waiting} waiting. ${out.inStore ? "Kedge is in the App Store." : "This unlocks when Kedge is in the US App Store."} Up to 200 go out at once; the rest follow a batch each night. The old waitlist isn't on this list and gets its own email.`),
      E("div", { class: "row" }, go, btn("See the email", () => preview("launch", "Launch email"), true)));
    const tabs = host("give-tabs"); tabs.replaceChildren(...[["giveaway", "Entries"], ["launch", "Launch list"], ["news", "Tips and offers"]].map(([k, n]) => E("button", { type: "button", "aria-selected": String(k === filter), on: () => { filter = k; paint(); } }, `${n} ${c[k]}`)));
    host("give-list").replaceChildren(entries());
  }
  async function load(quiet) {
    if (quiet !== true) say("Loading…");
    try { const r = await call({ action: "giveaway" }); if (r.error) throw new Error(r.error); out = r; if (quiet !== true) say(""); paint(); }
    catch (e) { if (e.locked) throw e; say("Couldn't load: " + e.message, true); }
  }
  host("give-q").addEventListener("input", (e) => { query = e.target.value.trim().toLowerCase(); if (out) host("give-list").replaceChildren(entries()); });
  host("give-refresh").addEventListener("click", () => load());
  window.loadGiveaway = load;
})();
