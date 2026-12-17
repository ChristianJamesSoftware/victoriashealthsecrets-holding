(function () {
  "use strict";
  var NS = "http://www.w3.org/2000/svg";
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }
  function link(label, href, dl) {
    var p = el("p", "lt-link"); var s = el("span", "lt-label", label + ": "); var a = el("a", null, label === "Your brand pack" ? "Download your brand pack" : (label === "Your film" ? "Watch your film" : "Open your website preview"));
    a.href = href; if (dl) a.setAttribute("download", ""); p.appendChild(s); p.appendChild(a); return p;
  }
  function star() {
    var svg = document.createElementNS(NS, "svg"); svg.setAttribute("viewBox", "0 0 26 26"); svg.setAttribute("class", "lt-star"); svg.setAttribute("aria-hidden", "true");
    var path = document.createElementNS(NS, "path"); path.setAttribute("d", "M13,0 Q13.858,12.142 26,13 Q13.858,13.858 13,26 Q12.142,13.858 0,13 Q12.142,12.142 13,0Z"); path.setAttribute("fill", "#B8976A");
    svg.appendChild(path); return svg;
  }
  // base: absolute snapshot folder URL ending in "/"
  function urls(base) {
    return { base: base, site: base, pack: new URL("brand-pack.pdf", base).href, film: new URL("film.mp4", base).href, letter: new URL("letter.html", base).href };
  }
  function filmExists(base) {
    var u = urls(base).film;
    return fetch(u, { method: "HEAD", cache: "no-store" }).then(function (r) { return r.ok && !/text\/html/.test(r.headers.get("content-type") || ""); }).catch(function () { return false; });
  }
  function render(target, base, hasFilm) {
    var u = urls(base);
    var art = el("article", "letter"); art.setAttribute("aria-label", "A letter from Christian");
    var inner = el("div", "lt-inner");
    inner.appendChild(el("p", "lt-hello", "My darling Vicky,"));
    inner.appendChild(el("p", "lt-p", "Here it is, your vision, kept safe."));
    var links = el("div", "lt-links");
    links.appendChild(link("Your website preview", u.site));
    links.appendChild(link("Your brand pack", u.pack, true));
    if (hasFilm) links.appendChild(link("Your film", u.film));
    inner.appendChild(links);
    inner.appendChild(el("p", "lt-p", "Every colour, every word and every detail came from you. Come back to it whenever you like. Nothing is final until you say so."));
    inner.appendChild(el("p", "lt-p", "I am so proud of you. This is your time. Live the dream, and love every moment of it."));
    var sign = el("p", "lt-sign"); sign.appendChild(el("span", "lt-close", "All my love, always,")); var nm = el("span", "lt-name", "Christian"); nm.appendChild(star()); sign.appendChild(nm);
    inner.appendChild(sign);
    art.appendChild(inner);
    target.innerHTML = ""; target.appendChild(art);
    return art;
  }
  function plain(base, hasFilm) {
    var u = urls(base);
    return "Your letter is on its way from Christian.\n\nMy darling Vicky,\n\nHere it is, your vision, kept safe.\n\nYour website preview: " + u.site +
      "\nYour brand pack (download): " + u.pack + (hasFilm ? "\nYour film: " + u.film : "") +
      "\n\nEvery colour, every word and every detail came from you. Come back to it whenever you like. Nothing is final until you say so.\n\nI am so proud of you. This is your time. Live the dream, and love every moment of it.\n\nAll my love, always,\nChristian \u2726";
  }
  window.VHSLetter = { render: render, plain: plain, filmExists: filmExists, urls: urls };
})();
