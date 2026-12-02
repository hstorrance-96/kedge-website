// Kedge's own visit counter. Records the page, the site that sent the visitor, how long the page was on screen and
// which page came next, under random IDs. No name, email or IP address is stored.
//   visit   : random ID kept for this browser tab only (sessionStorage).
//   visitor : random ID in one first-party cookie, kept 90 days, so a return visit can be told from a new one.
//             Not set when the browser sends Global Privacy Control or Do Not Track; visitors whose clock is on
//             European or UK time are asked first and counted cookie-free until they answer.
(function () {
  "use strict";
  var API = "https://jkaszobhblvpupaayyoy.supabase.co/functions/v1/hit";
  var path = location.pathname;
  if (location.hostname !== "kedge.fit" || /^\/(preview|new|admin|review-)/.test(path) || navigator.webdriver) return;

  // The owner's own browsers are not counted. Opening the admin dashboard marks a browser; so does visiting
  // kedge.fit/?count=off once (kedge.fit/?count=on turns counting back on). Umami honours the same switch.
  try {
    var sw = new URLSearchParams(location.search).get("count");
    if (sw === "off") { localStorage.setItem("kskip", "1"); localStorage.setItem("umami.disabled", "1"); }
    if (sw === "on") { localStorage.removeItem("kskip"); localStorage.removeItem("umami.disabled"); }
    if (localStorage.getItem("kskip") === "1") { document.cookie = "kvid=; Max-Age=0; Path=/; SameSite=Lax; Secure"; return; }
  } catch (e) { /* storage off: count as usual */ }

  function rid() {
    var a = new Uint8Array(12); crypto.getRandomValues(a);
    return Array.prototype.map.call(a, function (b) { return ("0" + b.toString(16)).slice(-2); }).join("");
  }
  function uuid() {
    if (crypto.randomUUID) return crypto.randomUUID();
    var h = rid() + rid();
    return h.slice(0, 8) + "-" + h.slice(8, 12) + "-4" + h.slice(13, 16) + "-a" + h.slice(17, 20) + "-" + h.slice(20, 32);
  }
  function store(kind, key, value) {
    try { var s = window[kind]; if (value === undefined) return s.getItem(key); s.setItem(key, value); } catch (e) { /* storage off */ }
    return value === undefined ? null : value;
  }
  function send(body) {
    var text = JSON.stringify(body);
    try { if (navigator.sendBeacon && navigator.sendBeacon(API, new Blob([text], { type: "text/plain" }))) return; } catch (e) { /* fall through */ }
    try { fetch(API, { method: "POST", body: text, headers: { "Content-Type": "text/plain" }, keepalive: true, credentials: "omit" }); } catch (e) { /* offline */ }
  }

  var visit = store("sessionStorage", "kv") || store("sessionStorage", "kv", rid()) || rid();

  // ── The 90-day cookie ──
  var optedOut = navigator.globalPrivacyControl === true || navigator.doNotTrack === "1" || window.doNotTrack === "1";
  var tz = ""; try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch (e) { /* unknown */ }
  var askFirst = /^Europe\//.test(tz) || /^(Atlantic\/(Reykjavik|Canary|Madeira|Azores|Faroe)|Africa\/Ceuta|Asia\/(Nicosia|Famagusta)|Arctic\/Longyearbyen)$/.test(tz) || !tz;
  var answer = store("localStorage", "kcookie");           // "yes" | "no" | null
  function readCookie() { var m = /(?:^|; )kvid=([A-Za-z0-9]{8,40})/.exec(document.cookie); return m ? m[1] : null; }
  function setCookie() {
    var id = readCookie() || rid();
    document.cookie = "kvid=" + id + "; Max-Age=" + 90 * 86400 + "; Path=/; SameSite=Lax; Secure";
    return id;
  }
  function dropCookie() { document.cookie = "kvid=; Max-Age=0; Path=/; SameSite=Lax; Secure"; }
  var visitor = null;
  if (optedOut || answer === "no") dropCookie();
  else if (!askFirst || answer === "yes") visitor = setCookie();

  // ── This page view ──
  var id = uuid(), q = new URLSearchParams(location.search), ref = "";
  try { if (document.referrer) ref = new URL(document.referrer).hostname; } catch (e) { /* none */ }
  // Apps often hide where a tap came from, but the big networks add their own marker to the link. Use it when
  // there is no source tag and no referring site.
  var us = q.get("utm_source") || "";
  if (!us && !ref) us = q.has("fbclid") ? "meta" : q.has("twclid") ? "x" : q.has("li_fat_id") ? "linkedin" : (q.has("gclid") || q.has("gbraid")) ? "google" : q.has("msclkid") ? "bing" : "";
  var view = { k: "v", id: id, visit: visit, path: path, ref: ref, us: us, um: q.get("utm_medium") || "", uc: q.get("utm_campaign") || "" };
  if (visitor) view.visitor = visitor;
  send(view);

  // Actions (sign-ups, applications). Pages call window.kedgeEvent("waitlist-signup").
  window.kedgeEvent = function (name) {
    var e = { k: "e", visit: visit, path: path, name: String(name) };
    if (visitor) e.visitor = visitor;
    send(e);
  };

  // ── Time on screen: counted only while the tab is visible, reported every 15 seconds and on leaving ──
  var seconds = 0, sent = 0, since = document.visibilityState === "visible" ? Date.now() : 0;
  function tally() { if (since) { seconds += (Date.now() - since) / 1000; since = document.visibilityState === "visible" ? Date.now() : 0; } }
  function report() { tally(); var s = Math.round(seconds); if (s > sent) { sent = s; send({ k: "p", id: id, s: s }); } }
  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "visible") since = Date.now(); else report();
  });
  window.addEventListener("pagehide", report);
  setInterval(function () { if (document.visibilityState === "visible" && seconds < 1800) report(); }, 15000);

  // ── Ask first (European and UK time zones only) ──
  if (askFirst && !optedOut && !answer) {
    var show = function () {
      var bar = document.createElement("div");
      bar.setAttribute("role", "region"); bar.setAttribute("aria-label", "Cookie choice");
      bar.style.cssText = "position:fixed;left:12px;right:12px;bottom:12px;z-index:9999;max-width:560px;margin:0 auto;padding:14px 16px;border-radius:14px;background:#12151c;color:#eef1f6;border:1px solid #2a2f3a;font:14px/1.5 system-ui,-apple-system,Segoe UI,sans-serif;box-shadow:0 8px 30px rgba(0,0,0,.35)";
      var p = document.createElement("p"); p.style.cssText = "margin:0 0 12px";
      p.textContent = "May we set one cookie to tell a return visit from a new one? It holds a random ID for 90 days. No ads, and it doesn't follow you to other sites.";
      var row = document.createElement("div"); row.style.cssText = "display:flex;gap:8px;flex-wrap:wrap";
      var btn = function (label, primary, value) {
        var b = document.createElement("button"); b.type = "button"; b.textContent = label;
        b.style.cssText = "min-height:40px;padding:8px 16px;border-radius:10px;font:inherit;font-weight:600;cursor:pointer;border:1px solid " + (primary ? "#3d6bf5;background:#3d6bf5;color:#fff" : "#2a2f3a;background:transparent;color:#eef1f6");
        b.addEventListener("click", function () {
          store("localStorage", "kcookie", value);
          if (value === "yes") visitor = setCookie(); else dropCookie();
          bar.remove();
        });
        return b;
      };
      row.appendChild(btn("OK", true, "yes")); row.appendChild(btn("No thanks", false, "no"));
      bar.appendChild(p); bar.appendChild(row); document.body.appendChild(bar);
    };
    if (document.body) show(); else document.addEventListener("DOMContentLoaded", show);
  }
})();
