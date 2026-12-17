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
  var lastFocus = null;
  function openLetter() {
    if (!window.VHSLetter) return;
    var ov = document.getElementById("letterOverlay");
    if (!ov) {
      ov = document.createElement("div"); ov.id = "letterOverlay"; ov.className = "letter-overlay"; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-modal", "true"); ov.setAttribute("aria-label", "A letter from Christian");
      var x = document.createElement("button"); x.className = "lt-x"; x.type = "button"; x.setAttribute("aria-label", "Close the letter"); x.textContent = "\u00D7";
      var stage = document.createElement("div"); stage.className = "letter-stage";
      ov.appendChild(x); ov.appendChild(stage); document.body.appendChild(ov);
      function close() { ov.classList.remove("show"); setTimeout(function () { ov.hidden = true; if (lastFocus) lastFocus.focus(); }, 500); document.removeEventListener("keydown", onKey); }
      function onKey(e) { if (e.key === "Escape") close(); if (e.key === "Tab") { var f = ov.querySelectorAll("button, a[href]"); if (!f.length) return; var first = f[0], last = f[f.length - 1]; if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); } } }
      x.addEventListener("click", close);
      ov.addEventListener("click", function (e) { if (e.target === ov || e.target === stage) close(); });
      ov._onKey = onKey;
    }
    lastFocus = document.activeElement;
    var art = VHSLetter.render(ov.querySelector(".letter-stage"), snap, hasFilm);
    ov.hidden = false; document.addEventListener("keydown", ov._onKey);
    requestAnimationFrame(function () { ov.classList.add("show"); art.classList.add("open"); ov.querySelector(".lt-x").focus(); });
  }
  function showDone() {
    form.hidden = true; msg.textContent = ""; done.hidden = false;
    var again = document.getElementById("keepLetter"); if (again) { again.href = VHSLetter.urls(snap).letter; again.hidden = false; }
    try { localStorage.setItem("keptAt", new Date().toISOString()); } catch (e) {}
    openLetter();
  }
  form.addEventListener("submit", function (ev) {
    ev.preventDefault();
    var email = (input.value || "").trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { msg.textContent = "Please add a valid email address."; input.focus(); return; }
    msg.textContent = "";
    form.classList.add("busy");
    var auto = window.VHSLetter ? VHSLetter.plain(snap, hasFilm) : "";
    var body = {
      _subject: "Vicky kept her vision: Victoria's Health Secrets",
      _cc: "chris@totalvaleting.co.uk",
      _template: "table",
      _captcha: "false",
      _autoresponse: auto,
      email: email,
      page: location.href,
      snapshot: snap,
      brandpack: pack
    };
    fetch(ENDPOINT, { method: "POST", headers: { "Content-Type": "application/json", "Accept": "application/json" }, body: JSON.stringify(body) })
      .then(function (r) {
        return r.text().then(function (t) {
          var data = null; try { data = JSON.parse(t); } catch (e) {}
          if (!r.ok && data && (data.success === false || data.success === "false")) throw new Error("rejected");
          if (!r.ok && !data) { showDone(); return; }
          if (data && (data.success === false || data.success === "false")) throw new Error("rejected");
          showDone();
        });
      })
      .catch(function () {
        form.classList.remove("busy");
        msg.textContent = "That didn't go through. Please try again in a moment.";
      });
  });
})();
