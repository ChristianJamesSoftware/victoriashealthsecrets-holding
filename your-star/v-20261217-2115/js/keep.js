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
  function showDone() {
    form.hidden = true; msg.textContent = ""; done.hidden = false;
    try { localStorage.setItem("keptAt", new Date().toISOString()); } catch (e) {}
  }
  form.addEventListener("submit", function (ev) {
    ev.preventDefault();
    var email = (input.value || "").trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { msg.textContent = "Please add a valid email address."; input.focus(); return; }
    msg.textContent = "";
    form.classList.add("busy");
    var auto = "Here's your star.\n\nYour website preview: " + snap + "\n\nYour brand pack: " + pack + "\n(Download your brand pack, a PDF of your brand guidelines, from the link above.)" +
      "\n\nKeep this email and come back to it whenever you like. Nothing is final until you say so.\n\nWith love";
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
