// Moderation tab: what the feed's automatic check or members' reports have hidden, the reports themselves, and the
// members who have strikes. Only Hunter sees this; the ops agents never read user text.
"use strict";
(() => {
  const E = (tag, attrs = {}, text) => {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    if (text !== undefined) n.textContent = text;
    return n;
  };
  const when = (iso) => (iso ? new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : "");
  let data = { posts: [], comments: [], reports: [], people: [], appeals: [] }, flash = "";

  function act(label, body, cls, confirmText) {
    const b = E("button", { type: "button", class: cls || "ghost" }, label);
    b.addEventListener("click", async () => {
      if (confirmText && !confirm(confirmText)) return;
      b.disabled = true;
      try { const r = await window.kedgeCall(body); flash = r.result || "Done."; await load(); }
      catch (e) { flash = e.message; b.disabled = false; render(); }
    });
    return b;
  }

  function face(url, name) {
    return E("img", { src: url, alt: `${name}'s profile photo`, style: "width:56px;height:56px;border-radius:50%;object-fit:cover;display:block;margin:6px 0" });
  }

  // Lists and cards start closed and remember what you opened. The search box filters every list at once, matching
  // any part of a name (or the text) in any order, and opens the lists and cards that match.
  const openCards = new Set(), openLists = new Set();
  const query = () => (document.getElementById("mod-q")?.value || "").trim().toLowerCase();
  const hit = (...parts) => { const words = query().split(/\s+/).filter(Boolean); const hay = parts.filter(Boolean).join(" ").toLowerCase(); return words.every((w) => hay.includes(w)); };
  document.getElementById("mod-q")?.addEventListener("input", () => render());

  function card(key, summaryBits, fill) {
    const c = E("details", { class: "item amb" });
    if (openCards.has(key) || query()) c.open = true;
    c.addEventListener("toggle", () => { c.open ? openCards.add(key) : openCards.delete(key); });
    const sum = E("summary", { class: "ambsum" });
    sum.append(...summaryBits);
    c.append(sum);
    fill(c);
    return c;
  }
  function list(key, title, rows, empty) {
    const s = E("details", { class: "amblist" });
    s.open = query() ? rows.length > 0 : openLists.has(key);
    s.addEventListener("toggle", () => { if (query()) return; s.open ? openLists.add(key) : openLists.delete(key); });
    const sum = E("summary"); sum.append(E("h2", {}, `${title} (${rows.length})`)); s.append(sum);
    if (!rows.length) s.append(E("p", { class: "empty" }, empty));
    return s;
  }

  function item(kind, x) {
    return card(`${kind}:${x.id}`, [E("b", {}, x.name), E("span", {}, kind === "post" ? `Post · ${x.kind}` : "Comment"), E("span", { class: "spacer" }), E("span", {}, when(x.at))], (c) => {
      if (kind === "post") {
        c.append(E("p", { class: "small muted" }, `Post (${x.kind}): ${x.summary}`));
        if (x.caption) c.append(E("p", {}, x.caption));
        if (x.mediaUrl && x.mediaKind === "photo") c.append(E("img", { src: x.mediaUrl, alt: "The hidden photo", style: "max-width:260px;border-radius:8px;display:block;margin:6px 0" }));
        if (x.mediaUrl && x.mediaKind === "video") c.append(E("video", { src: x.mediaUrl, controls: "", preload: "none", style: "max-width:260px;border-radius:8px;display:block;margin:6px 0" }));
      } else {
        c.append(E("p", {}, x.text));
      }
      c.append(E("p", { class: "warnline" }, "Hidden: " + (x.reason || "no reason recorded")));
      const btns = E("div", { class: "row" });
      btns.append(
        act("Show it again", { action: "modRestore", kind, id: x.id }, "", "Show this to other members again?"),
        // Dec 22: for a post that was hidden by mistake (lifting videos before Dec 18), the strike goes back too.
        ...(kind === "post" ? [act("Show it again and take the strike back", { action: "modRestore", kind, id: x.id, strike: "true" }, "", "Show this post again and take back the strike it cost?")] : []),
        act("Delete for good", { action: "modDelete", kind, id: x.id }, "ghost", "Delete this for good? It can't be brought back."),
      );
      c.append(btns);
    });
  }

  const STATUS = { open: "Being checked by the agent", needs_you: "Waiting for your call", valid: "Confirmed by you", ok: "Closed: within the rules" };

  // Reports the agent wasn't sure about, or may not read. One card per reported thing, oldest first; the answer goes to
  // everyone who reported it.
  function waiting() {
    const seen = new Map();
    for (const r of data.reports.filter((x) => x.status === "needs_you")) {
      const key = r.what + r.targetId, at = seen.get(key);
      if (at) { at.count++; if (r.at < at.at) at.at = r.at; if (r.reason) at.reasons.push(r.reason); }
      else seen.set(key, { ...r, count: 1, reasons: r.reason ? [r.reason] : [] });
    }
    return [...seen.values()].sort((a, b) => (a.at < b.at ? -1 : 1));
  }
  function needsYou() {
    const rows = waiting(), box = E("section");
    box.append(E("h2", {}, `Needs your call (${rows.length})`));
    if (!rows.length) { box.append(E("p", { class: "empty" }, "Nothing is waiting. The agent confirms clear breaks of the rules; anything it isn't sure of shows up here.")); return box; }
    box.append(E("p", { class: "muted small" }, "Does this break the community rules? Please answer within 24 hours of the report."));
    for (const r of rows) {
      const c = E("div", { class: "item", style: "margin-top:10px" }), hours = Math.floor((Date.now() - new Date(r.at)) / 3600000);
      c.append(E("p", {}, `${r.what[0].toUpperCase() + r.what.slice(1)} · ${r.about || "someone"}`));
      c.append(E("p", { class: hours >= 16 ? "warnline" : "small muted" }, `${r.count === 1 ? "1 report" : `${r.count} reports`} · ${hours < 1 ? "just now" : `${hours} h ago`}`));
      if (r.said) c.append(E("p", {}, r.said));
      if (r.mediaUrl && r.mediaKind === "photo") c.append(E("img", { src: r.mediaUrl, alt: "The reported photo", style: "max-width:260px;border-radius:8px;display:block;margin:6px 0" }));
      if (r.mediaUrl && r.mediaKind === "video") c.append(E("video", { src: r.mediaUrl, controls: "", playsinline: "", preload: "metadata", style: "max-width:260px;border-radius:8px;display:block;margin:6px 0" }));
      if (r.what === "person" && r.aboutPhotoUrl) c.append(face(r.aboutPhotoUrl, r.about || "this member"));
      if (r.reasons.length) c.append(E("p", { class: "small muted" }, `They said: ${r.reasons.join(" / ")}`));
      if (r.note) c.append(E("p", { class: "small muted" }, `Agent: ${r.note}`));
      const btns = E("div", { class: "row" });
      btns.append(
        act("Breaks the rules", { action: "reportDecide", id: r.id, breaks: "true" }, "", r.what === "person" ? "Give this member a strike and thank whoever reported them?" : "Take it down, give its writer a strike and thank whoever reported it?"),
        act("Within the rules", { action: "reportDecide", id: r.id, breaks: "false" }, "ghost", "Close it and tell whoever reported it that it's within the rules?"),
      );
      c.append(btns);
      box.append(c);
    }
    return box;
  }

  function render() {
    const host = document.getElementById("mod");
    if (!host) return;
    host.replaceChildren();
    if (flash) { host.append(E("p", { class: "okline" }, flash)); flash = ""; }
    host.append(E("p", { class: "muted small" }, "The feed's automatic check hides anything that breaks the rules. First time, the member gets a warning; second time, they lose commenting and posting until you give it back here. Two members reporting the same thing also hides it."));

    host.append(needsYou());

    // Appeals (Dec 19): a member whose posting is off says why it was a mistake. Open ones first.
    const appeals = (data.appeals || []).filter((a) => hit(a.name, a.said));
    const open = appeals.filter((a) => a.status === "open");
    const al = list("appeals", "Appeals", appeals, query() ? "No match." : "No appeals.");
    if (open.length && !query()) al.open = true;
    for (const a of appeals) {
      al.append(card(`appeal:${a.id}`, [E("b", {}, a.name), E("span", { class: a.status === "open" ? "warnline small" : "small muted" }, a.status === "open" ? "waiting on you" : (a.status === "granted" ? "posting given back" : "kept off")), E("span", { class: "spacer" }), E("span", {}, when(a.at))], (c) => {
        c.append(E("p", {}, a.said));
        c.append(E("p", { class: "small muted" }, "What they flagged for is under Hidden posts and Hidden comments below."));
        if (a.status === "open") {
          const btns = E("div", { class: "row" });
          btns.append(
            act("Give posting back", { action: "appealDecide", id: a.id, grant: "true" }, "", `Give ${a.name} posting and commenting back? Their strikes are cleared and they're emailed.`),
            act("Keep it off", { action: "appealDecide", id: a.id, grant: "false" }, "ghost", `Keep posting off for ${a.name}? They're emailed that you looked.`),
          );
          c.append(btns);
        }
      }));
    }
    host.append(al);

    const people = data.people.filter((p) => hit(p.name));
    const pl = list("people", "Members with strikes", people, query() ? "No match." : "Nobody has a strike.");
    for (const p of people) {
      pl.append(card(`person:${p.id}`, [E("b", {}, p.name), E("span", {}, `${p.strikes} ${p.strikes === 1 ? "strike" : "strikes"}`), E("span", { class: "spacer" }),
        E("span", { class: p.canPost ? "" : "warnline small" }, p.canPost ? "warned" : "posting off")], (c) => {
        c.append(E("p", { class: p.canPost ? "small muted" : "warnline" }, p.canPost ? "Warned. Can still comment and post." : "Commenting and posting are off."));
        if (p.photoUrl) c.append(face(p.photoUrl, p.name));
        const btns = E("div", { class: "row" });
        btns.append(act(p.canPost ? "Clear the strike" : "Give commenting and posting back", { action: "modRestorePerson", id: p.id }, "", `Clear ${p.name}'s strikes?`));
        if (p.photoUrl) btns.append(act("Remove profile photo", { action: "modRemovePhoto", id: p.id }, "", `Take down ${p.name}'s profile photo?`));
        c.append(btns);
      }));
    }
    host.append(pl);

    const posts = data.posts.filter((x) => hit(x.name, x.summary, x.caption, x.reason));
    const hp = list("posts", "Hidden posts", posts, query() ? "No match." : "No hidden posts.");
    for (const x of posts) hp.append(item("post", x));
    host.append(hp);

    const comments = data.comments.filter((x) => hit(x.name, x.text, x.reason));
    const hc = list("comments", "Hidden comments", comments, query() ? "No match." : "No hidden comments.");
    for (const x of comments) hc.append(item("comment", x));
    host.append(hc);

    const reports = data.reports.filter((r) => hit(r.by, r.about, r.reason, r.what, r.said));
    const rl = list("reports", "All reports", reports, query() ? "No match." : "No reports.");
    reports.forEach((r, i) => {
      rl.append(card(`report:${r.at}:${i}`, [E("b", {}, r.about || "someone"), E("span", {}, `reported by ${r.by}`), E("span", { class: "spacer" }), E("span", {}, when(r.at))], (c) => {
        c.append(E("p", { class: "small" }, `${r.by} reported ${r.what === "person" ? "" : "a " + r.what + " by "}${r.about || "someone"}` + (r.reason ? ` · "${r.reason}"` : "")));
        if (r.said) c.append(E("p", {}, r.said));
        if (STATUS[r.status]) c.append(E("p", { class: "small muted" }, (r.status === "valid" && r.decidedBy === "agent" ? "Confirmed by the agent" : STATUS[r.status]) + (r.note ? `: ${r.note}` : "")));
        // The reported member's profile photo, when they have one, with a way to take it down.
        if (r.aboutPhotoUrl && r.aboutId) {
          const row = E("div", { class: "row" });
          row.append(face(r.aboutPhotoUrl, r.about || "this member"));
          row.append(act("Remove profile photo", { action: "modRemovePhoto", id: r.aboutId }, "", `Take down ${r.about || "this member"}'s profile photo?`));
          c.append(row);
        }
      }));
    });
    host.append(rl);

    const count = document.getElementById("modcount");
    const n = (data.appeals || []).filter((a) => a.status === "open").length + waiting().length + data.posts.length + data.comments.length + data.people.filter((p) => !p.canPost).length;
    if (count) count.textContent = n ? String(n) : "";
  }

  async function load() {
    try { data = await window.kedgeCall({ action: "moderation" }); }
    catch (e) { const host = document.getElementById("mod"); if (host) host.replaceChildren(E("p", { class: "empty" }, "Couldn't load moderation: " + e.message)); return; }
    render();
  }
  window.loadModeration = load;
})();
