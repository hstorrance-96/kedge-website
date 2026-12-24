// Posts tab (Hunter, Dec 23): the posts waiting for him, as a feed. He schedules them, sends them back with notes, or saves
// the ones only he can post (TikTok, LinkedIn, normal reels). Clicks go to the admin function ("postsOrder"), which saves
// them on GitHub; the Social workflow carries them out within about a minute. Text is always set as text, never as HTML.
"use strict";
(() => {
  const $ = (id) => document.getElementById(id);
  const E = (tag, attrs = {}, ...kids) => {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) if (v !== undefined && v !== null) n.setAttribute(k, v);
    for (const k of kids) n.append(k);
    return n;
  };
  const NAME = { instagram: "Instagram", facebook: "Facebook", x: "X", linkedin: "LinkedIn", tiktok: "TikTok", youtube: "YouTube", threads: "Threads", guide: "Guide" };
  const HANDLE = { instagram: "kedgefit", facebook: "Kedge", x: "@KedgeFitness", linkedin: "Kedge Fit", tiktok: "@kedgefit", youtube: "@kedgefit", guide: "kedge.fit" };
  const VIEWS = [["ready", "Ready"], ["hand", "Post yourself"], ["scheduled", "Scheduled"], ["redoing", "Being redone"], ["pages", "Guides and tools"]];
  let feed = null, view = "ready", channel = "all", working = new Map(), picked = new Set(), media = new Map(), blobs = new Map(), pages = null, timer = null, watcher = null;

  const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Detroit" });
  const nice = (day, time) => {
    if (!day) return "";
    const d = new Date(`${day}T12:00:00`).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
    if (!time) return d;
    const [h, m] = time.split(":").map(Number);
    return `${d}, ${h % 12 || 12}:${String(m).padStart(2, "0")} ${h > 11 ? "PM" : "AM"}`;
  };
  const say = (text, bad) => { const m = $("posts-msg"); m.textContent = text; m.classList.toggle("fine", !bad); };
  const shown = () => (feed?.items ?? []).filter((i) => i.state === view && (channel === "all" || (channel === "test" ? i.test : i.channel === channel)));

  async function load(quiet) {
    if (!quiet) $("posts-feed").replaceChildren(E("p", { class: "muted small" }, "Loading…"));
    try { feed = await call({ action: "posts" }); } catch (e) { say("Couldn't load your posts: " + e.message, true); if (!quiet) $("posts-feed").replaceChildren(); return; }
    if (feed.connected === false) { say("GitHub isn't connected, so the posts can't be read.", true); return; }
    for (const [key, w] of [...working]) {                                     // a click is done once its result is on the post, or the post has left
      const i = feed.items.find((x) => x.key === key);
      if (!i || (i.order === w.id && !feed.working.includes(key))) { working.delete(key); if (i?.result) say(i.result); else if (!i) say("Done."); }
      else if (Date.now() - w.at > 8 * 60000) { working.delete(key); say("That's taking longer than usual. It's saved and will go through within the hour.", true); }
    }
    for (const key of feed.working) if (!working.has(key)) working.set(key, { id: "", at: Date.now() });
    picked = new Set([...picked].filter((k) => feed.items.some((i) => i.key === k && i.state === "ready") && !working.has(k)));
    draw(); poll();
  }
  function poll() {
    clearTimeout(timer);
    if (working.size && !$("page-posts").hidden) timer = setTimeout(() => (document.activeElement?.matches("#posts-feed textarea") ? poll() : load(true)), 9000);
  }

  async function order(what, items, extra = {}) {
    const real = items.filter((i) => !working.has(i.key));
    if (!real.length) return false;
    for (const i of real) working.set(i.key, { id: "", at: Date.now() });
    picked.clear(); draw();
    try {
      const out = await call({ action: "postsOrder", do: what, items: real.map(({ campaign, post, words }) => ({ campaign, post, words })), ...extra });
      for (const i of real) working.set(i.key, { id: out.id, at: Date.now() });
      say(out.slow ? "Saved. It goes through at the next hourly run." : "Saved. It takes about a minute to go through.");
      poll(); return true;
    } catch (e) {
      for (const i of real) working.delete(i.key);
      say("Not saved: " + e.message, true); draw(); return false;
    }
  }

  // ── Pictures and videos: the repo is private, so links are asked for as posts come into view ──
  function links(i) {
    const k = `${i.folder}|${i.video}`;
    if (!media.has(k)) media.set(k, call({ action: "postsMedia", folder: i.folder, video: i.video }).catch(() => { media.delete(k); return { files: {} }; }));
    return media.get(k);
  }
  async function file(url, name) {                                            // the bytes, once, for showing and saving
    if (!blobs.has(name)) {
      const type = /\.(mp4|mov)$/i.test(name) ? "video/mp4" : /\.png$/i.test(name) ? "image/png" : "image/jpeg";
      blobs.set(name, fetch(url).then((r) => { if (!r.ok) throw new Error("not found"); return r.arrayBuffer(); }).then((b) => new File([b], name, { type })).catch((e) => { blobs.delete(name); throw e; }));
    }
    return blobs.get(name);
  }
  async function save(files) {                                                // a phone's share sheet has "Save Video"; a computer downloads
    if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files })) {
      try { await navigator.share({ files }); return; } catch (e) { if (e.name === "AbortError") return; }
    }
    for (const f of files) {
      const a = E("a", { href: URL.createObjectURL(f), download: f.name });
      document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    }
  }
  function mediaBox(i) {
    if (!i.folder || (!i.images.length && !i.video)) return null;
    const box = E("div", { class: "p-media" + (i.images.length > 1 ? " many" : "") });
    const strip = E("div", { class: "p-strip", tabindex: i.images.length > 1 ? "0" : undefined });
    box.append(strip);
    if (i.video) strip.append(E("div", { class: "p-wait tall" }, "Loading video…"));
    else for (const _ of i.images) strip.append(E("div", { class: "p-wait" }));
    box.fill = async () => {
      const out = await links(i);
      if (i.video) {
        const url = out.files[i.video];
        if (!url) { strip.replaceChildren(E("div", { class: "p-wait tall" }, out.direct ? "Too big to preview here. Save it to watch it." : "The video isn't ready yet.")); return; }
        try { strip.replaceChildren(E("video", { src: URL.createObjectURL(await file(url, i.video)), controls: "", playsinline: "", loop: "" })); }
        catch { strip.replaceChildren(E("div", { class: "p-wait tall" }, "The video didn't load. Refresh to try again.")); }
        return;
      }
      strip.replaceChildren(...i.images.map((name, n) => out.files[name] ? E("img", { src: out.files[name], alt: i.alt[n] || "", loading: "lazy" }) : E("div", { class: "p-wait" }, "Picture not ready yet")));
      if (i.images.length > 1) {
        const dots = E("div", { class: "p-dots", "aria-hidden": "true" }, ...i.images.map((_, n) => E("i", { class: n ? "" : "on" })));
        const step = (by) => strip.scrollBy({ left: by * strip.clientWidth, behavior: "smooth" });
        const prev = E("button", { type: "button", class: "p-arrow left", "aria-label": "Previous picture" }, "‹"), next = E("button", { type: "button", class: "p-arrow right", "aria-label": "Next picture" }, "›");
        prev.addEventListener("click", () => step(-1)); next.addEventListener("click", () => step(1));
        strip.addEventListener("scroll", () => { const at = Math.round(strip.scrollLeft / strip.clientWidth); [...dots.children].forEach((d, n) => d.classList.toggle("on", n === at)); }, { passive: true });
        box.append(prev, next, dots);
      }
    };
    return box;
  }

  // ── Words ──
  function linked(text) {                                                     // links become links; tracking tags are hidden, not removed
    const p = E("p", { class: "p-text" });
    let last = 0;
    for (const m of text.matchAll(/https?:\/\/[^\s)]+|(?<![\w/.@])kedge\.fit\/[\w/-]+/g)) {
      p.append(text.slice(last, m.index));
      const url = m[0].startsWith("http") ? m[0] : `https://${m[0]}`;
      p.append(E("a", { href: url, target: "_blank", rel: "noopener" }, m[0].replace(/^https?:\/\//, "").replace(/\?.*$/, "")));
      last = m.index + m[0].length;
    }
    p.append(text.slice(last)); return p;
  }
  function guideBody(md) {
    const box = E("div", { class: "p-guide" });
    for (const block of md.replace(/^---[\s\S]*?\n---\n/, "").split(/\n{2,}/)) {
      const rows = block.trim().split("\n");
      if (rows.length > 2 && rows.every((l) => l.startsWith("|"))) {
        const cells = (l) => l.replace(/^\||\|\s*$/g, "").split("|").map((c) => c.trim().replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").replace(/\*\*(.+?)\*\*/g, "$1"));
        box.append(E("table", {}, E("tr", {}, ...cells(rows[0]).map((c) => E("th", {}, c))), ...rows.slice(2).map((l) => E("tr", {}, ...cells(l).map((c) => E("td", {}, c))))));
        continue;
      }
      const h = /^#+\s+(.*)/.exec(block);
      const plain = (h ? h[1] : block).replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").replace(/\*\*(.+?)\*\*/g, "$1").replace(/<!--[\s\S]*?-->/g, "[picture goes here]");
      box.append(E(h ? "h4" : "p", {}, plain));
    }
    return box;
  }
  const button = (label, cls, fn) => { const b = E("button", { type: "button", class: cls }, label); b.addEventListener("click", () => fn(b)); return b; };
  async function copy(b, text) {
    try { await navigator.clipboard.writeText(text); const was = b.textContent; b.textContent = "Copied"; setTimeout(() => { b.textContent = was; }, 1500); }
    catch { say("Couldn't copy. Press and hold the words instead.", true); }
  }

  function card(i) {
    const busy = working.has(i.key);
    const c = E("article", { class: "p-card" + (busy ? " busy" : ""), "aria-label": `${NAME[i.channel] || i.channel} post` });
    const head = E("header", {}, E("img", { class: "p-face", src: "/favicon.svg", alt: "" }),
      E("div", { class: "p-who" }, E("b", {}, HANDLE[i.channel] || "Kedge"), E("span", { class: "muted small" }, i.state === "scheduled" ? nice(i.day, i.time) : i.day ? `Planned for ${nice(i.day, "")}` : "No date yet")),
      ...(i.test ? [E("span", { class: "p-ch test" }, "Test reel")] : []), E("span", { class: "p-ch " + i.channel }, NAME[i.channel] || i.channel));
    if (i.state === "ready") {
      const box = E("input", { type: "checkbox", "aria-label": "Select this post" });
      box.checked = picked.has(i.key); box.disabled = busy;
      box.addEventListener("change", () => { box.checked ? picked.add(i.key) : picked.delete(i.key); bar(); });
      head.prepend(E("label", { class: "p-pick" }, box));
    }
    c.append(head);
    if (i.changed || (i.state === "ready" && i.note)) c.append(E("p", { class: "p-note" }, E("b", {}, "New version. "), i.changed || "", E("span", { class: "muted" }, ` You said: “${i.note || ""}”`)));
    if (i.state === "redoing") c.append(E("p", { class: "p-note" }, E("b", {}, "You said: "), i.note || ""));
    const pic = mediaBox(i);
    if (pic) { c.append(pic); if (watcher) watcher.observe(Object.assign(c, { fill: pic.fill })); else pic.fill(); }
    if (i.channel === "guide") {
      c.append(E("h3", {}, i.heading)); const g = guideBody(i.text); c.append(g);
      c.append(button("Read the whole guide", "more", (b) => { g.classList.toggle("open"); b.textContent = g.classList.contains("open") ? "Show less" : "Read the whole guide"; }));
    } else c.append(linked(i.text));
    const page = /https:\/\/kedge\.fit\/((?:guides|tools|workouts|exercises|features|compare)\/[\w/-]*)/.exec(i.text + " " + i.link);
    if (page) c.append(E("a", { class: "p-page", href: `https://kedge.fit/${page[1]}`, target: "_blank", rel: "noopener" }, E("span", { class: "muted small" }, "kedge.fit"), E("b", {}, pageName(page[1]))));
    if (busy) { c.append(E("p", { class: "p-busy" }, "Working on it…")); return c; }
    if (i.result && i.state !== "scheduled" && i.state !== "redoing") c.append(E("p", { class: "muted small" }, "Last time: " + i.result));
    if (i.readOnly) { c.append(E("p", { class: "muted small" }, "Set up before this tab existed. Ask Claude to change it.")); return c; }
    if (i.state !== "redoing") c.append(actions(i));
    return c;
  }
  function actions(i) {
    const wrap = E("div", { class: "p-actions" }), row = E("div", { class: "row" });
    const note = E("form", { class: "p-back", hidden: "" }), words = E("textarea", { rows: "3", maxlength: "4000", placeholder: "What should change?", "aria-label": "What should change?" });
    note.append(words, E("div", { class: "row" }, E("button", { type: "submit" }, "Send back"), button("Close", "ghost", () => { note.hidden = true; })));
    note.addEventListener("submit", (e) => { e.preventDefault(); if (words.value.trim()) order("revise", [i], { note: words.value }); else words.focus(); });
    if (i.test !== undefined && (i.state === "ready" || i.state === "hand")) {  // Instagram videos: a test reel, or a normal one he posts
      const on = E("input", { type: "checkbox" }); on.checked = i.test;
      on.addEventListener("change", () => order(on.checked ? "test" : "normal", [i]));
      wrap.append(E("label", { class: "p-test" }, on, E("span", {}, E("b", {}, "Test reel"), E("span", { class: "muted small" }, i.test ? "Only people who don't follow you see it. Kedge posts it and adds a song from Instagram." : "Off: a normal reel for everyone, posted by you."))));
    }
    const back = button("Give feedback", "ghost", () => { note.hidden = !note.hidden; if (!note.hidden) words.focus(); });
    if (i.state === "ready" && i.channel === "guide") {
      row.append(button("Approve guide", "", () => order("approve", [i])), back);
      wrap.append(E("p", { class: "muted small" }, i.alsoApproves ? i.alsoApproves === 1 ? "Also approves the post that goes with it." : `Also approves the ${i.alsoApproves} posts that go with it.` : "It goes on kedge.fit on its planned day."));
    } else if (i.state === "ready") {
      const day = E("input", { type: "date", min: today(), "aria-label": "Date (leave blank for the best open day)" }), time = E("input", { type: "time", "aria-label": "Time (leave blank for the usual time)" });
      const go = button("Schedule on best day", "", () => order("approve", [i], { date: day.value, time: time.value }));
      const label = () => { go.textContent = !day.value ? (i.test && i.day >= today() ? `Schedule ${nice(i.day, i.time)}` : "Schedule on best day") : day.value === today() && !time.value ? "Post today" : `Schedule ${nice(day.value, "")}`; };
      day.addEventListener("input", label); label();
      wrap.append(E("div", { class: "p-when" }, E("label", {}, "Date", day), E("label", {}, "Time", time)));
      row.append(go, back, button("Don't use", "ghost", () => order("skip", [i])));
    } else if (i.state === "hand") {
      const get = button(i.video ? "Save video" : i.images.length > 1 ? "Save pictures" : "Save picture", "", async (b) => {
        const was = b.textContent; b.disabled = true; b.textContent = "Getting it…";
        try {
          const out = await links(i), names = i.video ? [i.video] : i.images;
          if (i.video && !out.files[i.video] && out.direct) location.href = out.direct;
          else await save(await Promise.all(names.map((n) => { if (!out.files[n]) throw new Error("it isn't ready yet"); return file(out.files[n], n); })));
        } catch (e) { say("Couldn't save: " + e.message, true); }
        b.disabled = false; b.textContent = was;
      });
      if (i.video || i.images.length) row.append(get);
      row.append(button("Copy words", "ghost", (b) => copy(b, i.text)), button("I posted it", "ghost", () => order("posted", [i])), back);
    } else if (i.state === "scheduled") {
      row.append(button("Take off schedule", "ghost", () => order("cancel", [i])), back);
    }
    wrap.append(row, note); return wrap;
  }

  // ── Everything on the site that a post can point to, read from the site's own list pages ──
  const pageName = (path) => { for (const g of pages ?? []) for (const p of g.list) if (p.href === `/${path}`) return p.name; const s = path.split("/").filter(Boolean).pop() || path; return s.replace(/-/g, " ").replace(/^./, (x) => x.toUpperCase()); };
  async function loadPages() {
    if (pages) return;
    const one = async ([title, url]) => {
      try {
        const doc = new DOMParser().parseFromString(await (await fetch(url)).text(), "text/html");
        const list = [...doc.querySelectorAll(".guide-list li, .guides li")].map((li) => ({ href: li.querySelector("a")?.getAttribute("href") || "", name: li.querySelector("a")?.textContent.trim() || "", about: li.querySelector("p")?.textContent.trim() || "" })).filter((p) => p.href.startsWith("/"));
        return { title, list };
      } catch { return { title, list: [] }; }
    };
    pages = await Promise.all([["Tools", "/tools/"], ["Guides", "/guides/"], ["Workout plans", "/workouts/"], ["Lifts", "/exercises/"], ["Comparisons", "/compare/"]].map(one));
    pages.push({ title: "Features", list: [{ href: "/features/adaptive-workouts/", name: "How Kedge adjusts your week", about: "What Kedge changes, when it changes it, and one real week before and after." }] });
    draw();
  }
  function drawPages(host) {
    if (!pages) { host.replaceChildren(E("p", { class: "muted small" }, "Loading…")); return; }
    host.replaceChildren(...pages.filter((g) => g.list.length).map((g) => E("section", { class: "p-pages" }, E("h3", {}, `${g.title} (${g.list.length})`),
      ...g.list.map((p) => E("a", { class: "p-page", href: `https://kedge.fit${p.href}`, target: "_blank", rel: "noopener" }, E("b", {}, p.name), E("span", { class: "muted small" }, p.about))))));
  }

  function chips(host, list, on, pick) {
    host.replaceChildren(...list.map(([k, label]) => { const b = E("button", { type: "button", "aria-pressed": String(on === k) }, label); b.addEventListener("click", () => pick(k)); return b; }));
  }
  function bar() {
    const b = $("posts-bar"); b.hidden = !picked.size || view !== "ready";
    $("posts-picked").textContent = `${picked.size} selected`;
    $("posts-go").textContent = $("posts-date").value ? `Schedule ${nice($("posts-date").value, "")}` : "Schedule on best days";
  }
  function draw() {
    if (!feed) return;
    const count = (s) => feed.items.filter((i) => i.state === s && !i.readOnly).length;
    $("postcount").textContent = count("ready") || "";
    chips($("posts-views"), VIEWS.map(([k, l]) => [k, k === "pages" ? l : `${l} ${feed.items.filter((i) => i.state === k).length}`]), view, (k) => { view = k; picked.clear(); say(""); draw(); if (k === "pages") loadPages(); });
    const have = [...new Set(feed.items.filter((i) => i.state === view).map((i) => i.channel))];
    const tests = feed.items.filter((i) => i.state === view && i.test).length;
    if (channel !== "all" && !(channel === "test" ? tests : have.includes(channel))) channel = "all";
    $("posts-channels").hidden = (have.length < 2 && !tests) || view === "pages";
    chips($("posts-channels"), [["all", "All"], ...have.map((c) => [c, NAME[c] || c]), ...(tests ? [["test", `Test reels ${tests}`]] : [])], channel, (k) => { channel = k; draw(); });
    const host = $("posts-feed");
    watcher?.disconnect();
    watcher = "IntersectionObserver" in window ? new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) { watcher.unobserve(e.target); e.target.fill(); } }, { rootMargin: "800px 0px" }) : null;
    if (view === "pages") drawPages(host);
    else {
      const list = shown();
      const none = { ready: "Nothing waiting for you.", hand: "Nothing to post yourself right now. TikToks show up here, ready to save.", scheduled: "Nothing scheduled.", redoing: "Nothing being redone." };
      host.replaceChildren(...(list.length ? list.map(card) : [E("p", { class: "empty" }, none[view])]));
      if (view === "ready" && feed.writing) host.append(E("p", { class: "muted small" }, `${feed.writing} more ${feed.writing === 1 ? "is" : "are"} being written.`));
    }
    bar();
  }
  $("posts-date").addEventListener("input", bar);
  $("posts-go").addEventListener("click", () => order("approve", feed.items.filter((i) => picked.has(i.key)), { date: $("posts-date").value, time: "" }));
  $("posts-none").addEventListener("click", () => { picked.clear(); draw(); });
  $("posts-refresh").addEventListener("click", () => { media.clear(); load(); });
  $("posts-date").min = today();
  window.loadPosts = () => { if (!pages) loadPages(); return load(!!feed); };
})();
