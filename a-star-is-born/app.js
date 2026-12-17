(function () {
  "use strict";

  var RINGS = window.VHS_COLOURS;
  var QS = window.VHS_QUESTIONS;
  var TOTAL = QS.length + 1; // colours count as question 1
  var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  var ALL_COLOURS = [];
  RINGS.forEach(function (ring) { ring.forEach(function (c) { ALL_COLOURS.push(c); }); });

  var $ = function (id) { return document.getElementById(id); };
  var stage = $("stage"), palette = $("palette"), qScreen = $("questions"), sumScreen = $("summary");
  var pauseScreen = $("pause"), finaleScreen = $("finale");

  /* ---------- State ----------
     Saved to the device when storage.js finds browser storage available
     (the real domain). Otherwise held in memory, and the downloaded file is
     the save mechanism, which can be loaded back in. */
  var KEY = "vhs-discovery-v1";
  var store = window.VHS_STORE || null;
  var saveOk = !!store;
  function blank() { return { colours: [], answers: {}, step: 0, updated: null, muted: false }; }
  function loadSaved() {
    if (!store) return null;
    var s = store.get(KEY);
    if (!s || typeof s !== "object") return null;
    s.colours = Array.isArray(s.colours) ? s.colours : [];
    s.answers = s.answers && typeof s.answers === "object" ? s.answers : {};
    s.step = typeof s.step === "number" ? s.step : 0;
    s.muted = !!s.muted;
    return s;
  }
  var state = loadSaved() || blank();
  var hadSaved = state.step > 0;
  function save() {
    state.updated = new Date().toISOString();
    if (store) { saveOk = store.set(KEY, state); }
  }
  function hasAnything() {
    return state.colours.length > 0 || Object.keys(state.answers).some(function (k) {
      var a = state.answers[k];
      return (a.text && a.text.trim()) || (a.chips && a.chips.length) || (a.words && a.words.some(function (w) { return w && w.trim(); }));
    });
  }
  window.addEventListener("beforeunload", function (e) {
    if (!saveOk && hasAnything() && !state.downloaded && !sentNow()) { e.preventDefault(); e.returnValue = ""; }
  });
  function ans(id) {
    if (!state.answers[id]) state.answers[id] = { text: "", chips: [], words: ["", "", ""] };
    var a = state.answers[id];
    if (!Array.isArray(a.chips)) a.chips = [];
    if (!Array.isArray(a.words)) a.words = ["", "", ""];
    if (typeof a.text !== "string") a.text = "";
    return a;
  }

  document.querySelectorAll("[data-total]").forEach(function (el) { el.textContent = TOTAL; });

  /* ---------- Palette build + layout ---------- */
  var TICK = '<svg class="tick" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.2 4.2L19 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var swatches = [];
  RINGS.forEach(function (ring, r) {
    ring.forEach(function (c, i) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "swatch";
      b.style.setProperty("--c", c.hex);
      b.setAttribute("aria-label", c.name);
      b.setAttribute("aria-pressed", state.colours.indexOf(c.hex) > -1 ? "true" : "false");
      b.dataset.hex = c.hex;
      b.dataset.name = c.name;
      b.dataset.ring = r;
      b.dataset.idx = i;
      b.tabIndex = -1;
      b.innerHTML = TICK;
      b.style.color = lum(c.hex) > 0.55 ? "#2F2B28" : "#F7F4EE";
      b.addEventListener("click", function () { toggleColour(b); });
      palette.appendChild(b);
      swatches.push(b);
    });
  });

  // Decorative halo rings beyond the three interactive rings
  var HALO = [24, 30, 36, 42];
  var halos = [];
  HALO.forEach(function (count, h) {
    for (var i = 0; i < count; i++) {
      var c = ALL_COLOURS[(i * 7 + h * 5) % ALL_COLOURS.length];
      var d = document.createElement("span");
      d.className = "halo";
      d.setAttribute("aria-hidden", "true");
      d.style.setProperty("--c", c.hex);
      d.dataset.ring = h; d.dataset.idx = i; d.dataset.count = count;
      palette.insertBefore(d, palette.firstChild);
      halos.push(d);
    }
  });

  function lum(hex) {
    var n = parseInt(hex.slice(1), 16);
    var r = (n >> 16) & 255, g = (n >> 8) & 255, bl = n & 255;
    return (0.299 * r + 0.587 * g + 0.114 * bl) / 255;
  }

  function layout() {
    var vw = window.innerWidth, vh = window.innerHeight;
    var headH = $("colourHead").offsetHeight;
    var trayH = $("tray").offsetHeight;
    var reserve = Math.max(headH, trayH) + 12;
    var avail = Math.min(vw - 20, vh - reserve * 2);
    // outer diameter = 6r + s, with s = 0.86r
    var r = avail / 6.86;
    r = Math.max(46, Math.min(r, 120));
    var s = Math.min(r * 0.86, 84);
    swatches.forEach(function (b) {
      var ring = +b.dataset.ring, idx = +b.dataset.idx;
      var count = RINGS[ring].length;
      var radius = r * (ring + 1);
      var offset = ring === 1 ? Math.PI / 12 : (ring === 2 ? Math.PI / 18 : 0);
      var ang = -Math.PI / 2 + offset + (idx / count) * Math.PI * 2;
      b.style.setProperty("--x", (Math.cos(ang) * radius).toFixed(1) + "px");
      b.style.setProperty("--y", (Math.sin(ang) * radius).toFixed(1) + "px");
      b.style.setProperty("--s", s.toFixed(1) + "px");
      var delay = reduceMotion ? ring * 120 : 350 + ring * 1050 + idx * (520 / count);
      b.style.setProperty("--d", Math.round(delay) + "ms");
    });
    halos.forEach(function (d) {
      var h = +d.dataset.ring, idx = +d.dataset.idx, count = +d.dataset.count;
      var radius = r * (4.15 + h * 1.25);
      var ang = -Math.PI / 2 + (h % 2 ? Math.PI / count : 0) + (idx / count) * Math.PI * 2;
      d.style.setProperty("--x", (Math.cos(ang) * radius).toFixed(1) + "px");
      d.style.setProperty("--y", (Math.sin(ang) * radius).toFixed(1) + "px");
      d.style.setProperty("--s", (s * (0.8 + h * 0.14)).toFixed(1) + "px");
      d.style.setProperty("--o", (0.2 - h * 0.035).toFixed(2));
      d.style.setProperty("--d", Math.round(reduceMotion ? 300 : 3200 + h * 500 + idx * (400 / count)) + "ms");
    });
  }
  layout();
  window.addEventListener("resize", layout);

  /* ---------- Sound: a soft, warm ambient pad with the odd chime ----------
     Made entirely with Web Audio. Starts on the star tap (browsers need a
     tap before sound). Very quiet, slow fade in, mute toggle throughout. */
  var Sound = (function () {
    var ctx = null, master = null, chimeBus = null, started = false, chimeTimer = null;
    var LEVEL = 0.08;
    var btn = $("soundBtn");
    function setBtn() {
      btn.setAttribute("aria-pressed", state.muted ? "true" : "false");
      btn.setAttribute("aria-label", state.muted ? "Turn sound on" : "Mute sound");
      btn.classList.toggle("muted", !!state.muted);
    }
    function build() {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      try { ctx = new AC(); } catch (e) { return false; }
      master = ctx.createGain();
      master.gain.value = 0;
      master.connect(ctx.destination);

      // gentle echo for space
      var delay = ctx.createDelay(2.0); delay.delayTime.value = 0.42;
      var fb = ctx.createGain(); fb.gain.value = 0.38;
      var wet = ctx.createGain(); wet.gain.value = 0.45;
      var lp2 = ctx.createBiquadFilter(); lp2.type = "lowpass"; lp2.frequency.value = 1800;
      delay.connect(lp2); lp2.connect(fb); fb.connect(delay); delay.connect(wet); wet.connect(master);

      // pad
      var padFilter = ctx.createBiquadFilter();
      padFilter.type = "lowpass"; padFilter.frequency.value = 900; padFilter.Q.value = 0.4;
      var padGain = ctx.createGain(); padGain.gain.value = 0.55;
      padFilter.connect(padGain); padGain.connect(master); padGain.connect(delay);
      var notes = [146.83, 220.0, 293.66, 329.63, 369.99]; // D, A, D, E, F sharp: open and warm
      notes.forEach(function (f, i) {
        [-5, 5].forEach(function (det) {
          var o = ctx.createOscillator();
          o.type = i < 2 ? "sine" : "triangle";
          o.frequency.value = f; o.detune.value = det;
          var g = ctx.createGain(); g.gain.value = 0.05;
          var lfo = ctx.createOscillator(); lfo.frequency.value = 0.04 + Math.random() * 0.08;
          var lg = ctx.createGain(); lg.gain.value = 0.035;
          lfo.connect(lg); lg.connect(g.gain);
          o.connect(g); g.connect(padFilter);
          o.start(); lfo.start();
        });
      });

      chimeBus = ctx.createGain(); chimeBus.gain.value = 0.5;
      chimeBus.connect(master); chimeBus.connect(delay);
      return true;
    }
    function chime(strength) {
      if (!ctx || state.muted) return;
      var scale = [587.33, 659.25, 739.99, 880.0, 987.77, 1174.66];
      var f = scale[Math.floor(Math.random() * scale.length)];
      var t = ctx.currentTime + 0.02;
      [[1, 0.09], [2.0, 0.025], [3.01, 0.01]].forEach(function (p) {
        var o = ctx.createOscillator(); o.type = "sine"; o.frequency.value = f * p[0];
        var g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(p[1] * (strength || 1), t + 0.03);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 4.5);
        o.connect(g); g.connect(chimeBus);
        o.start(t); o.stop(t + 4.7);
      });
    }
    function loop() {
      clearTimeout(chimeTimer);
      chimeTimer = setTimeout(function () { chime(0.8 + Math.random() * 0.4); loop(); }, 7000 + Math.random() * 7000);
    }
    function fadeTo(v, secs) {
      if (!ctx) return;
      var now = ctx.currentTime;
      master.gain.cancelScheduledValues(now);
      master.gain.setValueAtTime(master.gain.value, now);
      master.gain.linearRampToValueAtTime(v, now + secs);
    }
    function start() {
      btn.hidden = false;
      setBtn();
      requestAnimationFrame(function () { btn.classList.add("in"); });
      if (started) return;
      started = true;
      if (!build()) { btn.hidden = true; return; }
      if (ctx.state === "suspended") ctx.resume();
      if (!state.muted) { fadeTo(LEVEL, 9); setTimeout(function () { chime(0.7); }, 3500); }
      loop();
    }
    btn.addEventListener("click", function () {
      state.muted = !state.muted;
      save();
      setBtn();
      if (!ctx) return;
      if (state.muted) { fadeTo(0, 0.8); }
      else { if (ctx.state === "suspended") ctx.resume(); fadeTo(LEVEL, 2.5); }
    });
    return { start: start, chime: chime };
  })();

  /* ---------- Opening: blank pause, typed line, then the emblem ---------- */
  var LINE = "A star is born";
  var hintTimer, introTimers = [], arrived = false;
  function later(fn, ms) { var t = setTimeout(fn, ms); introTimers.push(t); return t; }
  function addChar(ch) {
    var sp = document.createElement("span");
    sp.className = "ch";
    sp.textContent = ch;
    sp.style.setProperty("--ink", (0.74 + Math.random() * 0.24).toFixed(2));
    sp.style.setProperty("--jy", ((Math.random() - 0.5) * 1.4).toFixed(2) + "px");
    sp.style.setProperty("--jr", ((Math.random() - 0.5) * 1.2).toFixed(2) + "deg");
    $("typedText").appendChild(sp);
  }
  function arrive() {
    if (arrived) return;
    arrived = true;
    introTimers.forEach(clearTimeout);
    var t = $("typedText");
    if (t.textContent !== LINE) { t.innerHTML = ""; LINE.split("").forEach(addChar); }
    $("typed").classList.add("caret-off");
    stage.classList.add("arrived");
    $("starBtn").tabIndex = 0;
    hintTimer = setTimeout(function () { $("hint").classList.add("show"); }, reduceMotion ? 2500 : 4200);
  }
  function intro() {
    if (reduceMotion) {
      later(function () { LINE.split("").forEach(addChar); }, 1200);
      later(arrive, 2400);
      return;
    }
    var t = 5000;
    later(function () { $("typed").classList.add("typing"); }, t - 900);
    LINE.split("").forEach(function (ch, i) {
      var prev = LINE[i - 1];
      t += (i === 0 ? 0 : 95 + Math.random() * 150) + (prev === " " ? 120 + Math.random() * 120 : 0);
      if (i > 0 && Math.random() < 0.15) t += 160; // the odd hesitation
      later(function () { addChar(ch); }, t);
    });
    later(function () { $("typed").classList.add("caret-off"); }, t + 1500);
    later(arrive, t + 1900);
  }
  intro();
  var bloomStarted = false;
  var noteStarted = false;
  function onStar() {
    if (!arrived) { arrive(); return; }
    if (noteStarted) return;
    noteStarted = true;
    clearTimeout(hintTimer);
    Sound.start();
    // A note from Chris, then the bloom
    stage.classList.add("noting");
    var fadeIn = reduceMotion ? 600 : 1800, hold = 5200, fadeOut = reduceMotion ? 500 : 1500;
    setTimeout(function () { $("note").classList.add("show"); }, reduceMotion ? 300 : 1000);
    setTimeout(function () { $("note").classList.remove("show"); }, (reduceMotion ? 300 : 1000) + fadeIn + hold);
    setTimeout(function () {
      stage.classList.remove("noting");
      stage.classList.add("noted");
      setTimeout(bloom, reduceMotion ? 300 : 1400);
    }, (reduceMotion ? 300 : 1000) + fadeIn + hold + fadeOut);
  }
  function bloom() {
    if (bloomStarted) return;
    bloomStarted = true;
    layout();
    stage.classList.add("blooming");
    stage.setAttribute("aria-label", "Choose the colours that you like");
    var total = reduceMotion ? 900 : 5600;
    setTimeout(function () {
      stage.classList.add("ready");
      setTimeout(function () {
        stage.classList.remove("blooming");
        stage.classList.add("bloomed");
        swatches.forEach(function (b) { b.tabIndex = 0; });
        if (hadSaved) $("carryBtn").hidden = false;
        layout();
      }, reduceMotion ? 300 : 1200);
    }, total);
  }
  $("starBtn").addEventListener("click", onStar);
  $("emblemWrap").addEventListener("click", function (e) { if (e.target !== $("starBtn")) onStar(); });

  /* ---------- Colour choice ---------- */
  function toggleColour(b) {
    if (!stage.classList.contains("bloomed") && !stage.classList.contains("ready")) return;
    var hex = b.dataset.hex;
    var i = state.colours.indexOf(hex);
    if (i > -1) { state.colours.splice(i, 1); b.setAttribute("aria-pressed", "false"); }
    else { state.colours.push(hex); b.setAttribute("aria-pressed", "true"); }
    save();
    state.downloaded = false;
    renderTray();
  }
  function colourByHex(hex) {
    for (var i = 0; i < ALL_COLOURS.length; i++) if (ALL_COLOURS[i].hex === hex) return ALL_COLOURS[i];
    return { name: hex, hex: hex };
  }
  function renderTray() {
    var wrap = $("trayPicks");
    wrap.querySelectorAll(".tray-dot, .tray-count").forEach(function (n) { n.remove(); });
    var n = state.colours.length;
    $("trayEmpty").hidden = n > 0;
    var maxDots = window.innerWidth < 420 ? 6 : 12;
    state.colours.slice(-maxDots).forEach(function (hex) {
      var d = document.createElement("span");
      d.className = "tray-dot";
      d.style.setProperty("--c", hex);
      d.title = colourByHex(hex).name;
      wrap.appendChild(d);
    });
    if (n) {
      var c = document.createElement("span");
      c.className = "tray-count";
      c.textContent = n === 1 ? "1 colour" : n + " colours";
      wrap.appendChild(c);
    }
  }
  renderTray();

  $("colourNext").addEventListener("click", function () { leaveStage(0); });
  $("carryBtn").addEventListener("click", function () { leaveStage(state.step); });
  /* ---------- Load a previously downloaded JSON file ---------- */
  var fileInput = document.createElement("input");
  fileInput.type = "file";
  fileInput.accept = ".json,application/json";
  fileInput.hidden = true;
  document.body.appendChild(fileInput);
  $("resumeBtn").addEventListener("click", function () { fileInput.value = ""; fileInput.click(); });
  fileInput.addEventListener("change", function () {
    var f = fileInput.files && fileInput.files[0];
    if (!f) return;
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var d = JSON.parse(reader.result);
        restore(d);
      } catch (e) {
        flashResume("That file could not be read. Please choose the JSON file you downloaded.");
      }
    };
    reader.readAsText(f);
  });
  function flashResume(t) {
    var n = $("resumeNote"); n.textContent = t;
    clearTimeout(n._t); n._t = setTimeout(function () { n.textContent = ""; }, 5000);
  }
  function restore(d) {
    if (!d || !Array.isArray(d.answers)) throw new Error("bad file");
    var known = {};
    ALL_COLOURS.forEach(function (c) { known[c.hex.toUpperCase()] = c.hex; });
    state.colours = (d.colours || []).map(function (c) { return known[String(c.hex || c).toUpperCase()]; }).filter(Boolean);
    state.answers = {};
    d.answers.forEach(function (a) {
      if (!a || !a.id) return;
      var q = QS.filter(function (x) { return x.id === a.id; })[0];
      if (!q) return;
      var t = ans(q.id);
      if (q.type === "three") { var w = (a.words || []).slice(0, 3); while (w.length < 3) w.push(""); t.words = w; }
      else t.text = String(a.answer || "");
      if (q.chips) t.chips = (a.chosen_words || []).filter(function (x) { return q.chips.indexOf(x) > -1; });
    });
    swatches.forEach(function (b) { b.setAttribute("aria-pressed", state.colours.indexOf(b.dataset.hex) > -1 ? "true" : "false"); });
    renderTray();
    state.downloaded = true;
    var firstOpen = 0;
    for (var i = 0; i < QS.length; i++) { if (!hasAnswer(QS[i])) { firstOpen = i + 1; break; } }
    flashResume("Welcome back. Your colours and answers are restored.");
    setTimeout(function () {
      if (firstOpen) leaveStage(firstOpen);
      else { stage.classList.add("leaving"); setTimeout(function () { openSummary(); }, reduceMotion ? 200 : 800); }
    }, 1400);
  }

  function leaveStage(step) {
    stage.classList.add("leaving");
    setTimeout(function () {
      stage.hidden = true;
      if (step === 0) openPause();
      else if (step > QS.length) openSummary();
      else go(step);
    }, reduceMotion ? 200 : 800);
  }
  function openPause() {
    var reveal = function () { show(pauseScreen); window.scrollTo(0, 0); setTimeout(function () { $("pauseTitle").focus({ preventScroll: true }); }, 60); };
    if (!qScreen.hidden) hide(qScreen, reveal); else reveal();
  }
  $("pauseNext").addEventListener("click", function () { hide(pauseScreen, function () { go(1); }); });
  $("pauseBack").addEventListener("click", function () { backToStage(pauseScreen); });
  function backToStage(from) {
    hide(from || qScreen, function () {
      stage.hidden = false;
      // ensure bloom is in its settled state
      bloomStarted = true;
      stage.classList.add("blooming", "ready", "bloomed");
      stage.classList.remove("blooming");
      swatches.forEach(function (b) { b.tabIndex = 0; });
      layout();
      requestAnimationFrame(function () { stage.classList.remove("leaving"); });
      state.step = 0; save();
    });
  }

  /* ---------- Screen helpers ---------- */
  function show(el) {
    el.hidden = false;
    requestAnimationFrame(function () { requestAnimationFrame(function () { el.classList.add("in"); }); });
  }
  function hide(el, cb) {
    el.classList.remove("in");
    setTimeout(function () { el.hidden = true; if (cb) cb(); }, reduceMotion ? 150 : 600);
  }

  /* ---------- Questions ---------- */
  var current = 1;
  var returnToSummary = false;

  function go(step) {
    if (step < 1) step = 1;
    if (step > QS.length) { openFinale(); return; }
    current = step;
    state.step = step; save();
    if (qScreen.hidden) {
      renderQuestion();
      show(qScreen);
      focusTitle();
    } else {
      var inner = $("qInner");
      inner.classList.add("out");
      setTimeout(function () {
        renderQuestion();
        window.scrollTo(0, 0);
        inner.classList.remove("out");
        focusTitle();
      }, reduceMotion ? 80 : 420);
    }
  }
  function focusTitle() { setTimeout(function () { $("qTitle").focus({ preventScroll: true }); }, 50); }

  function renderQuestion() {
    var q = QS[current - 1];
    var a = ans(q.id);
    var n = current + 1;
    $("progressLabel").textContent = n + " of " + TOTAL;
    $("progressBar").style.width = (n / TOTAL * 100) + "%";
    $("qTitle").textContent = q.title;
    $("qPrompt").textContent = q.prompt;
    $("nextBtn").textContent = returnToSummary ? "Back to summary" : (current === QS.length ? "Finish" : "Continue");
    $("skipBtn").hidden = returnToSummary;

    var chips = $("qChips");
    chips.innerHTML = "";
    if (q.chips) {
      q.chips.forEach(function (word) {
        var c = document.createElement("button");
        c.type = "button";
        c.className = "chip";
        c.textContent = word;
        c.setAttribute("aria-pressed", a.chips.indexOf(word) > -1 ? "true" : "false");
        c.addEventListener("click", function () {
          var i = a.chips.indexOf(word);
          if (i > -1) a.chips.splice(i, 1); else a.chips.push(word);
          c.setAttribute("aria-pressed", i > -1 ? "false" : "true");
          autosave();
        });
        chips.appendChild(c);
      });
      var note = document.createElement("p");
      note.className = "chip-note";
      note.textContent = "Optional. These are only gentle starting points.";
      chips.appendChild(note);
    }

    var field = $("qField");
    field.innerHTML = "";
    if (q.type === "three") {
      var wrap = document.createElement("div");
      wrap.className = "three";
      [0, 1, 2].forEach(function (k) {
        var lab = document.createElement("label");
        var num = document.createElement("span");
        num.className = "num"; num.textContent = String(k + 1); num.setAttribute("aria-hidden", "true");
        var inp = document.createElement("input");
        inp.type = "text";
        inp.autocomplete = "off";
        inp.setAttribute("autocapitalize", "sentences");
        inp.maxLength = 60;
        inp.placeholder = ["First word", "Second word", "Third word"][k];
        inp.setAttribute("aria-label", q.title + " " + ["First", "Second", "Third"][k] + " word");
        inp.value = a.words[k] || "";
        inp.addEventListener("input", function () { a.words[k] = inp.value; autosave(); });
        lab.appendChild(num); lab.appendChild(inp);
        wrap.appendChild(lab);
      });
      field.appendChild(wrap);
    } else {
      var ta = document.createElement("textarea");
      ta.id = "qText";
      ta.rows = 6;
      ta.placeholder = q.chips ? "Or in your own words..." : "Write freely...";
      ta.setAttribute("aria-labelledby", "qTitle");
      ta.setAttribute("aria-describedby", "qPrompt");
      ta.value = a.text;
      ta.addEventListener("input", function () { a.text = ta.value; autosave(); });
      field.appendChild(ta);
    }
  }

  var saveTimer, noteTimer;
  function autosave() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      save();
      state.downloaded = false;
      if (store) {
        var note = $("savedNote");
        note.textContent = saveOk ? "Saved on this device" : "";
        clearTimeout(noteTimer);
        noteTimer = setTimeout(function () { note.textContent = ""; }, 2400);
      }
    }, 500);
  }

  $("qForm").addEventListener("submit", function (e) {
    e.preventDefault();
    save();
    if (returnToSummary) { returnToSummary = false; openSummary(); return; }
    go(current + 1);
  });
  $("skipBtn").addEventListener("click", function () { save(); go(current + 1); });
  $("backBtn").addEventListener("click", function () {
    save();
    if (returnToSummary) { returnToSummary = false; openSummary(); return; }
    if (current <= 1) openPause(); else go(current - 1);
  });

  /* ---------- Summary ---------- */
  function hasAnswer(q) {
    var a = state.answers[q.id];
    if (!a) return false;
    return (a.text && a.text.trim()) || (a.chips && a.chips.length) || (a.words && a.words.some(function (w) { return w && w.trim(); }));
  }

  function openSummary() {
    state.step = QS.length + 1; save();
    renderSummary();
    var reveal = function () { show(sumScreen); window.scrollTo(0, 0); setTimeout(function () { $("sumTitle").focus({ preventScroll: true }); }, 60); };
    if (!qScreen.hidden) hide(qScreen, reveal);
    else if (!finaleScreen.hidden) hide(finaleScreen, reveal);
    else if (!stage.hidden) { stage.hidden = true; reveal(); }
    else reveal();
  }

  /* ---------- Finale: her colours gather back to the V ---------- */
  function hexRgb(hex) {
    var n = parseInt(hex.slice(1), 16);
    return ((n >> 16) & 255) + ", " + ((n >> 8) & 255) + ", " + (n & 255);
  }
  function openFinale() {
    state.step = QS.length + 1; save();
    var dots = $("finaleDots");
    dots.innerHTML = "";
    finaleScreen.classList.remove("gather", "lit", "spoken", "done");
    var fav = state.colours[0] || "#B8976A";
    finaleScreen.style.setProperty("--fav", fav);
    finaleScreen.style.setProperty("--fav-rgb", hexRgb(fav));
    var vw = window.innerWidth, vh = window.innerHeight;
    var R = Math.min(vw, vh) * 0.34;
    var eh = $("finaleEmblem").offsetHeight || 64;
    var tx = eh * (172 / 220) * 0.07, ty = -eh * 0.24; // star offset from emblem centre
    // A full field of her colours, repeated in rotation (brass tones if none chosen)
    var picked = state.colours.length ? state.colours.slice() : ["#B8976A", "#D8C7A8", "#A88B66", "#E6DCCB", "#C9B08A"];
    var n = picked.length;
    var RINGS_F = [{ count: Math.max(36, n), r: 1 }, { count: 24, r: 0.72 }];
    var size = Math.max(10, Math.min(26, R * 0.12));
    var k = 0;
    RINGS_F.forEach(function (ring, h) {
      for (var i = 0; i < ring.count; i++) {
        var d = document.createElement("span");
        d.className = "fdot";
        var frac = i / ring.count;
        var ang = -Math.PI / 2 + (h ? Math.PI / ring.count : 0) + frac * Math.PI * 2;
        var rad = R * ring.r;
        var sz = h ? size * 0.82 : size;
        d.style.setProperty("--c", picked[k % n]); k++;
        d.style.setProperty("--s", sz.toFixed(1) + "px");
        d.style.setProperty("--x", (Math.cos(ang) * rad).toFixed(1) + "px");
        d.style.setProperty("--y", (Math.sin(ang) * rad).toFixed(1) + "px");
        d.style.setProperty("--tx", tx.toFixed(1) + "px");
        d.style.setProperty("--ty", ty.toFixed(1) + "px");
        d.style.setProperty("--d", Math.round(reduceMotion ? 0 : frac * 1100 + h * 160) + "ms");
        dots.appendChild(d);
      }
    });
    var reveal = function () {
      show(finaleScreen);
      window.scrollTo(0, 0);
      var t0 = reduceMotion ? 300 : 1800;
      setTimeout(function () { finaleScreen.classList.add("gather"); }, t0);
      setTimeout(function () { finaleScreen.classList.add("lit"); Sound.chime(1.4); }, t0 + (reduceMotion ? 400 : 2600));
      setTimeout(function () { finaleScreen.classList.add("spoken"); $("finaleText").focus({ preventScroll: true }); }, t0 + (reduceMotion ? 800 : 4000));
      setTimeout(function () { finaleScreen.classList.add("done"); }, t0 + (reduceMotion ? 1400 : 6000));
    };
    if (!qScreen.hidden) hide(qScreen, reveal); else reveal();
  }
  $("finaleNext").addEventListener("click", openSummary);

  function renderSummary() {
    if (store && saveOk) $("sumNote").textContent = "Your answers are saved on this device as you go. Send them to Chris whenever you are ready, or download a copy to keep.";
    refreshSend();
    var ul = $("sumColours");
    ul.innerHTML = "";
    if (!state.colours.length) {
      var p = document.createElement("li");
      p.className = "sum-empty"; p.style.gridColumn = "1 / -1";
      p.textContent = "No colours chosen yet.";
      ul.appendChild(p);
    }
    state.colours.forEach(function (hex) {
      var c = colourByHex(hex);
      var li = document.createElement("li");
      li.innerHTML = '<span class="sw" aria-hidden="true"></span><span class="nm"></span><span class="hx"></span>';
      li.querySelector(".sw").style.setProperty("--c", hex);
      li.querySelector(".nm").textContent = c.name;
      li.querySelector(".hx").textContent = hex;
      ul.appendChild(li);
    });

    var ol = $("sumList");
    ol.innerHTML = "";
    QS.forEach(function (q, i) {
      var a = ans(q.id);
      var li = document.createElement("li");
      var h = document.createElement("p"); h.className = "sq"; h.textContent = q.title;
      li.appendChild(h);
      if (a.chips.length) {
        var tags = document.createElement("div"); tags.className = "tags";
        a.chips.forEach(function (w) { var s = document.createElement("span"); s.textContent = w; tags.appendChild(s); });
        li.appendChild(tags);
      }
      var body = document.createElement("p"); body.className = "sa";
      var txt = q.type === "three" ? a.words.filter(function (w) { return w && w.trim(); }).join(", ") : a.text.trim();
      if (txt) body.textContent = txt;
      else if (!a.chips.length) { body.textContent = "Left for now"; body.classList.add("none"); }
      if (txt || !a.chips.length) li.appendChild(body);
      var ed = document.createElement("button");
      ed.type = "button"; ed.className = "btn-link edit";
      ed.textContent = hasAnswer(q) ? "Change this answer" : "Answer this";
      ed.setAttribute("aria-label", (hasAnswer(q) ? "Change answer: " : "Answer: ") + q.title);
      ed.addEventListener("click", function () {
        returnToSummary = true;
        hide(sumScreen, function () { current = i + 1; renderQuestion(); show(qScreen); window.scrollTo(0, 0); focusTitle(); });
      });
      li.appendChild(ed);
      ol.appendChild(li);
    });
  }

  $("editBtn").addEventListener("click", function () {
    returnToSummary = false;
    hide(sumScreen, function () { current = QS.length; renderQuestion(); show(qScreen); window.scrollTo(0, 0); focusTitle(); });
  });

  /* ---------- Export ---------- */
  function exportData() {
    return {
      title: "Victoria's Health Secrets: brand discovery answers",
      exported: new Date().toISOString(),
      colours: state.colours.map(function (hex) { return { name: colourByHex(hex).name, hex: hex }; }),
      answers: QS.map(function (q) {
        var a = ans(q.id);
        var o = { id: q.id, question: q.title };
        if (q.type === "three") o.words = a.words.filter(function (w) { return w && w.trim(); });
        else o.answer = a.text.trim();
        if (q.chips) o.chosen_words = a.chips.slice();
        return o;
      })
    };
  }
  function exportText() {
    var d = exportData();
    var lines = ["# Victoria's Health Secrets", "## Brand discovery answers", "", "Saved " + new Date().toLocaleString("en-GB"), "", "## Colours chosen", ""];
    if (!d.colours.length) lines.push("None chosen yet.");
    d.colours.forEach(function (c) { lines.push("- " + c.name + " (" + c.hex + ")"); });
    lines.push("", "## Answers", "");
    d.answers.forEach(function (a, i) {
      lines.push("### " + (i + 2) + ". " + a.question, "");
      if (a.chosen_words && a.chosen_words.length) lines.push("Words chosen: " + a.chosen_words.join(", "), "");
      if (a.words) lines.push(a.words.length ? a.words.join(", ") : "(left for now)", "");
      else lines.push(a.answer ? a.answer : (a.chosen_words && a.chosen_words.length ? "" : "(left for now)"), "");
    });
    return lines.join("\n").replace(/\n{3,}/g, "\n\n");
  }
  function stamp() { return new Date().toISOString().slice(0, 10); }
  function download(name, content, type) {
    try {
      var blob = new Blob([content], { type: type });
      var url = URL.createObjectURL(blob);
      var a = document.createElement("a");
      a.href = url; a.download = name; a.rel = "noopener";
      document.body.appendChild(a); a.click();
      setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 1500);
      state.downloaded = true;
      note("Your download has started: " + name);
    } catch (e) {
      note("The download could not start here. Please use Copy my answers instead.");
    }
  }
  function note(t) { var n = $("dlNote"); n.textContent = t; clearTimeout(n._t); n._t = setTimeout(function () { n.textContent = ""; }, 5000); }

  $("dlTxt").addEventListener("click", function () { download("vicky-brand-discovery-" + stamp() + ".txt", exportText(), "text/plain;charset=utf-8"); });
  $("dlJson").addEventListener("click", function () { download("vicky-brand-discovery-" + stamp() + ".json", JSON.stringify(exportData(), null, 2), "application/json"); });
  $("copyBtn").addEventListener("click", function () {
    var text = exportText();
    var fallback = function () {
      var ta = document.createElement("textarea");
      ta.value = text; ta.setAttribute("readonly", ""); ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta); ta.select();
      var ok = false; try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
      ta.remove();
      note(ok ? "Copied. You can paste your answers into a message or email." : "Copying is not available here. Please use the download instead.");
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { note("Copied. You can paste your answers into a message or email."); }, fallback);
    } else fallback();
  });


  /* ---------- Send to Chris (FormSubmit AJAX) ---------- */
  var SEND_URL = "https://formsubmit.co/ajax/chris@urney.co.uk";
  var sending = false;
  function sendPayload() {
    var d = exportData();
    var data = {
      _subject: "Vicky's answers: Victoria's Health Secrets",
      _template: "table",
      _captcha: "false",
      _cc: "chris@totalvaleting.co.uk",
      name: "Vicky",
      colours: d.colours.length ? d.colours.map(function (c) { return c.name + " (" + c.hex + ")"; }).join(", ") : "None chosen yet"
    };
    d.answers.forEach(function (a, i) {
      var parts = [];
      if (a.chosen_words && a.chosen_words.length) parts.push("Words chosen: " + a.chosen_words.join(", "));
      if (a.words) { if (a.words.length) parts.push(a.words.join(", ")); }
      else if (a.answer) parts.push(a.answer);
      data[(i + 2) + ". " + a.question] = parts.length ? parts.join("\n\n") : "(left for now)";
    });
    data.summary = exportText();
    return data;
  }
  function fingerprint() {
    var d = exportData(); delete d.exported;
    return JSON.stringify(d);
  }
  function sentNow() { return !!state.sentPrint && state.sentPrint === fingerprint(); }
  function setSend(label, msg, cls) {
    var b = $("sendBtn"), n = $("sendNote");
    b.textContent = label;
    n.textContent = msg || "";
    n.className = "send-note" + (cls ? " " + cls : "");
  }
  function refreshSend() {
    if (sending) return;
    $("sendBtn").disabled = false;
    $("sendBtn").removeAttribute("aria-busy");
    if (sentNow()) setSend("Send again", "Sent to Chris. Thank you.", "ok");
    else if (state.sentPrint) setSend("Send to Chris", "You have changed something since you last sent your answers. Send again whenever you are ready.", "");
    else setSend("Send to Chris", "", "");
  }
  $("sendBtn").addEventListener("click", function () {
    if (sending) return;
    sending = true;
    var b = $("sendBtn");
    b.disabled = true; b.setAttribute("aria-busy", "true");
    setSend("Sending\u2026", "Sending your answers to Chris\u2026", "");
    var print = fingerprint();
    var ctrl = typeof AbortController === "function" ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, 25000);
    var done = function (ok) {
      clearTimeout(timer); sending = false;
      b.disabled = false; b.removeAttribute("aria-busy");
      if (ok) { state.sentPrint = print; save(); setSend("Send again", "Sent to Chris. Thank you.", "ok"); }
      else setSend("Send to Chris", "That didn't send. Please try again, or use Download my answers.", "err");
    };
    try {
      fetch(SEND_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Accept": "application/json" },
        body: JSON.stringify(sendPayload()),
        signal: ctrl ? ctrl.signal : undefined
      }).then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (j) {
          done(r.ok && (j.success === true || j.success === "true"));
        });
      }, function () { done(false); });
    } catch (e) { done(false); }
  });

  /* ---------- Reset ---------- */
  var dialog = $("dialog");
  $("resetBtn").addEventListener("click", function () { dialog.hidden = false; $("dlgCancel").focus(); });
  $("dlgCancel").addEventListener("click", function () { dialog.hidden = true; $("resetBtn").focus(); });
  dialog.addEventListener("click", function (e) { if (e.target === dialog) dialog.hidden = true; });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !dialog.hidden) dialog.hidden = true; });
  $("dlgOk").addEventListener("click", function () {
    if (store) store.remove(KEY);
    state = blank();
    state.downloaded = true;
    window.location.reload();
  });
})();
