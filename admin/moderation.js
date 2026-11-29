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
  let data = { posts: [], comments: [], reports: [], people: [] }, flash = "";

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

  function item(kind, x) {
    const c = E("div", { class: "item amb" });
    c.append(E("p", {}, `${x.name} · ${when(x.at)}`));
    if (kind === "post") {
      c.append(E("p", { class: "small muted" }, `Post (${x.kind}): ${x.summary}`));
      if (x.caption) c.append(E("p", {}, x.caption));
      if (x.mediaUrl && x.mediaKind === "photo") { const img = E("img", { src: x.mediaUrl, alt: "The hidden photo", style: "max-width:260px;border-radius:8px;display:block;margin:6px 0" }); c.append(img); }
      if (x.mediaUrl && x.mediaKind === "video") { const v = E("video", { src: x.mediaUrl, controls: "", preload: "none", style: "max-width:260px;border-radius:8px;display:block;margin:6px 0" }); c.append(v); }
    } else {
      c.append(E("p", {}, x.text));
    }
    c.append(E("p", { class: "warnline" }, "Hidden: " + (x.reason || "no reason recorded")));
    const btns = E("div", { class: "row" });
    btns.append(
      act("Show it again", { action: "modRestore", kind, id: x.id }, "", "Show this to other members again?"),
      act("Delete for good", { action: "modDelete", kind, id: x.id }, "ghost", "Delete this for good? It can't be brought back."),
    );
    c.append(btns);
    return c;
  }

  function render() {
    const host = document.getElementById("mod");
    if (!host) return;
    host.replaceChildren();
    if (flash) { host.append(E("p", { class: "okline" }, flash)); flash = ""; }
    host.append(E("p", { class: "muted small" }, "The feed's automatic check hides anything that breaks the rules. First time, the member gets a warning; second time, they lose commenting and posting until you give it back here. Two members reporting the same thing also hides it."));

    host.append(E("h2", {}, `Members with strikes (${data.people.length})`));
    if (!data.people.length) host.append(E("p", { class: "empty" }, "Nobody has a strike."));
    for (const p of data.people) {
      const c = E("div", { class: "item amb" });
      c.append(E("p", {}, `${p.name} · ${p.strikes} ${p.strikes === 1 ? "strike" : "strikes"}`));
      c.append(E("p", { class: p.canPost ? "small muted" : "warnline" }, p.canPost ? "Warned. Can still comment and post." : "Commenting and posting are off."));
      const btns = E("div", { class: "row" });
      if (p.photoUrl) c.append(face(p.photoUrl, p.name));
      btns.append(act(p.canPost ? "Clear the strike" : "Give commenting and posting back", { action: "modRestorePerson", id: p.id }, "", `Clear ${p.name}'s strikes?`));
      if (p.photoUrl) btns.append(act("Remove profile photo", { action: "modRemovePhoto", id: p.id }, "", `Take down ${p.name}'s profile photo?`));
      c.append(btns);
      host.append(c);
    }

    host.append(E("h2", {}, `Hidden posts (${data.posts.length})`));
    if (!data.posts.length) host.append(E("p", { class: "empty" }, "No hidden posts."));
    for (const p of data.posts) host.append(item("post", p));

    host.append(E("h2", {}, `Hidden comments (${data.comments.length})`));
    if (!data.comments.length) host.append(E("p", { class: "empty" }, "No hidden comments."));
    for (const c of data.comments) host.append(item("comment", c));

    host.append(E("h2", {}, `Reports (${data.reports.length})`));
    if (!data.reports.length) host.append(E("p", { class: "empty" }, "No reports."));
    for (const r of data.reports) {
      host.append(E("p", { class: "small" }, `${when(r.at)} · ${r.by} reported ${r.what === "person" ? "" : "a " + r.what + " by "}${r.about || "someone"}` + (r.reason ? ` · "${r.reason}"` : "")));
      // The reported member's profile photo, when they have one, with a way to take it down.
      if (r.aboutPhotoUrl && r.aboutId) {
        const row = E("div", { class: "row" });
        row.append(face(r.aboutPhotoUrl, r.about || "this member"));
        row.append(act("Remove profile photo", { action: "modRemovePhoto", id: r.aboutId }, "", `Take down ${r.about || "this member"}'s profile photo?`));
        host.append(row);
      }
    }

    const count = document.getElementById("modcount");
    const n = data.posts.length + data.comments.length + data.people.filter((p) => !p.canPost).length;
    if (count) count.textContent = n ? String(n) : "";
  }

  async function load() {
    try { data = await window.kedgeCall({ action: "moderation" }); }
    catch (e) { const host = document.getElementById("mod"); if (host) host.replaceChildren(E("p", { class: "empty" }, "Couldn't load moderation: " + e.message)); return; }
    render();
  }
  window.loadModeration = load;
})();
