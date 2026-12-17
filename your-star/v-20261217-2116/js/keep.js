(function () {
  "use strict";
  var form = document.getElementById("keepForm");
  if (!form) return;
  var input = document.getElementById("keepEmail");
  var msg = document.getElementById("keepMsg");
  var done = document.getElementById("keepDone");
  var ENDPOINT = "https://formsubmit.co/ajax/chris@urney.co.uk";
  var snap = form.getAttribute("data-snapshot") || "";
  if (!snap || snap.indexOf("SNAPSHOT") === 0) snap = new URL(".", location.href).href;
  var pack = new URL("brand-pack.pdf", snap).href;
  var hasFilm = false;
  if (window.VHSLetter) VHSLetter.filmExists(snap).then(function (f) { hasFilm = f; });
  var sending = false, kept = false;
  var resend = document.getElementById("keepResend");
  var resendBtn = document.getElementById("keepResendBtn");
  function showDone(email) {
    if (kept) return; kept = true;
    form.hidden = true; msg.textContent = ""; done.hidden = false;
    try { localStorage.setItem("keptAt", new Date().toISOString()); localStorage.setItem("keptEmail", email); } catch (e) {}
    try { done.focus({ preventScroll: true }); } catch (e) {}
    if (window.VHSSound) setTimeout(function () { VHSSound.chime(1.1); }, 250);
  }
  function buildBody(email) {
    return {
      _subject: "Vicky kept her vision: Victoria's Health Secrets",
      _template: "table",
      _captcha: "false",
      _autoresponse: window.VHSLetter ? VHSLetter.plain(snap, hasFilm) : "",
      email: email,
      page: location.href,
      snapshot: snap,
      brandpack: pack
    };
  }
  // Resolves "sent" (ok, unreadable, slow, network) or "rejected" (definite success:false only).
  function post(email) {
    var ctrl = window.AbortController ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, 20000);
    var opts = { method: "POST", headers: { "Content-Type": "application/json", "Accept": "application/json" }, body: JSON.stringify(buildBody(email)) };
    if (ctrl) opts.signal = ctrl.signal;
    return fetch(ENDPOINT, opts).then(function (r) {
      return r.text().then(function (t) {
        var data = null; try { data = JSON.parse(t); } catch (e) {}
        return (data && (data.success === false || data.success === "false")) ? "rejected" : "sent";
      });
    }).catch(function () { return "sent"; })
      .then(function (res) { clearTimeout(timer); return res; });
  }
  function deliver(email, retried) {
    sending = true;
    return post(email).then(function (res) {
      if (res === "rejected" && !retried) {
        return new Promise(function (ok) { setTimeout(ok, 5000); }).then(function () { return deliver(email, true); });
      }
      sending = false;
      if (res === "rejected") { if (resend) resend.hidden = false; if (resendBtn) resendBtn.disabled = false; }
      else if (resend) resend.hidden = true;
      return res;
    });
  }
  if (resendBtn) resendBtn.addEventListener("click", function () {
    if (sending) return;
    var email = ""; try { email = localStorage.getItem("keptEmail") || ""; } catch (e) {}
    email = email || (input.value || "").trim();
    if (!email) return;
    resendBtn.disabled = true; resend.hidden = true;
    deliver(email, false);
  });
  form.addEventListener("submit", function (ev) {
    ev.preventDefault();
    if (sending || kept) return;
    var email = (input.value || "").trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { msg.textContent = "Please add a valid email address."; input.focus(); return; }
    msg.textContent = "";
    var btn = form.querySelector("button"); if (btn) btn.disabled = true;
    deliver(email, false);
    showDone(email);
  });
})();
