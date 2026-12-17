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
    s.sentAt = typeof s.sentAt === "number" ? s.sentAt : 0;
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
    if (!saveOk && hasAnything() && !state.downloaded && !sentNow() && !state.sentAt) { e.preventDefault(); e.returnValue = ""; }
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
    function resume() { if (ctx && ctx.state === "suspended" && !state.muted) ctx.resume(); }
    return { start: start, chime: chime, resume: resume };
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
    else if (!finaleScreen.hidden) { stopFlow(); hide(finaleScreen, reveal); }
    else if (!prepScreen.hidden) { stopPreparing(); stopFlow(); hide(prepScreen, reveal); }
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
    doSend(true); // quietly send her answers once she reaches the end
    var dots = $("finaleDots");
    dots.innerHTML = "";
    finaleScreen.classList.remove("gather", "lit", "spoken", "closing", "done", "leaving");
    finaleClosed = false;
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
      setTimeout(function () { startFlow(true); }, t0 + (reduceMotion ? 600 : 3000));
      setTimeout(function () { finaleScreen.classList.add("spoken"); $("finaleText").focus({ preventScroll: true }); }, t0 + (reduceMotion ? 800 : 4000));
      setTimeout(function () { finaleScreen.classList.add("closing"); redrawStill(); $("finaleClose").focus({ preventScroll: true }); }, t0 + (reduceMotion ? 1600 : 7400));
      setTimeout(function () { finaleClosed = true; afterFinale(); }, t0 + (reduceMotion ? 2600 : 11400));
    };
    if (!qScreen.hidden) hide(qScreen, reveal); else reveal();
  }
  var finaleClosed = false;
  // Once the closing line has had its moment: on to the preparing stage if her
  // answers reached Chris, otherwise offer the summary (where she can retry).
  function afterFinale() {
    if (!finaleClosed || finaleScreen.hidden) return;
    openPreparing(); // always the waiting page once she has finished
  }

  function renderSummary() {
    refreshSumNote();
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
  var sending = false, sendFailed = false;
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
  var SUM_NOTE_DEFAULT = null;
  function refreshSumNote() {
    var el = $("sumNote");
    if (SUM_NOTE_DEFAULT == null) SUM_NOTE_DEFAULT = el.textContent;
    el.classList.toggle("sent", sentNow());
    if (sentNow()) el.textContent = "Your answers have been sent, and your brand is now being shaped from your own words. You'll see the first ideas soon.";
    else if (store && saveOk) el.textContent = "Your answers are saved on this device as you go. Send them to Chris whenever you are ready, or download a copy to keep.";
    else el.textContent = SUM_NOTE_DEFAULT;
  }
  function setSend(label, msg, cls) {
    var b = $("sendBtn"), n = $("sendNote");
    b.textContent = label;
    n.textContent = msg || "";
    n.className = "send-note" + (cls ? " " + cls : "");
  }
  function refreshSend() {
    if (sending) return;
    var sb = $("sendBtn"), isSent = sentNow();
    sb.disabled = isSent;
    sb.removeAttribute("aria-busy");
    sb.classList.toggle("is-sent", isSent);
    if (isSent) setSend("Sent", "Sent to Chris. Thank you.", "ok");
    else if (sendFailed) setSend("Send to Chris", "That didn't send. Please try again, or use Download my answers.", "err");
    else if (state.sentPrint) setSend("Send to Chris", "You have changed something since you last sent your answers. Send again whenever you are ready.", "");
    else setSend("Send to Chris", "", "");
  }
  function doSend(silent) {
    if (sending) return;
    if (silent && sentNow()) return; // identical answers already sent
    sending = true;
    var b = $("sendBtn");
    b.disabled = true; b.setAttribute("aria-busy", "true");
    b.classList.remove("is-sent");
    setSend("Sending\u2026", silent ? "" : "Sending your answers to Chris\u2026", "");
    var print = fingerprint();
    // From the moment her answers go, she is held on the waiting page,
    // whatever the network says back (the email can arrive even when the
    // browser cannot read FormSubmit's reply).
    if (!state.sentAt) state.sentAt = Date.now();
    state.sendState = "pending"; save();
    var ctrl = typeof AbortController === "function" ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, 60000);
    // outcome: "ok", "failed" (FormSubmit answered and said no) or "unknown" (no readable reply)
    var done = function (outcome) {
      clearTimeout(timer); sending = false;
      var ok = outcome === "ok";
      sendFailed = !ok;
      if (ok) state.sentPrint = print;
      state.sendState = outcome;
      state.retryPrint = (outcome === "failed" || (outcome === "unknown" && navigator.onLine === false)) ? print : "";
      save();
      refreshSend();
      refreshSumNote();
      afterFinale();
    };
    try {
      fetch(SEND_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Accept": "application/json" },
        body: JSON.stringify(sendPayload()),
        signal: ctrl ? ctrl.signal : undefined
      }).then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (j) {
          var said = j && j.success;
          done(!r.ok || said === false || said === "false" ? "failed" : "ok");
        });
      }, function () { done("unknown"); });
    } catch (e) { done("unknown"); }
  }
  $("sendBtn").addEventListener("click", function () { doSend(false); });

  /* ---------- Preparing: her colours keep flowing while the preview is made ---------- */
  var prepScreen = $("preparing");
  var PREP_MINUTES = (function () {
    // hidden testing aid only: ?prepmins=1 shortens the wait
    var m = /[?&]prepmins=([0-9.]+)/.exec(location.search);
    var v = m ? parseFloat(m[1]) : NaN;
    return v > 0 && v <= 60 ? v : 30;
  })();
  var STATUS_URL = "/status.json";
  var prep = { tick: 0, poll: 0, ready: false, gather: 0 };
  function prepColours() {
    return state.colours.length ? state.colours.slice() : ["#B8976A", "#D8C7A8", "#A88B66", "#E6DCCB", "#C9B08A"];
  }
  function openPreparing() {
    var fav = state.colours[0] || "#B8976A";
    prepScreen.style.setProperty("--fav", fav);
    prepScreen.style.setProperty("--fav-rgb", hexRgb(fav));
    prepScreen.classList.remove("ready", "flowing");
    prep.ready = false; prep.gather = 0; prep.pending = null; prep.ffStart = 0; prep.pull = 0;
    clearInterval(prep.ff); prepScreen.classList.remove("hastening");
    var cEl = $("prepCount");
    if (cEl.classList.contains("late")) { cEl.classList.remove("late"); cEl.innerHTML = 'Your first preview will be ready in about <span class="prep-time" id="prepTime">30:00</span>'; }
    var reveal = function () {
      show(prepScreen);
      window.scrollTo(0, 0);
      startFlow(false);
      updateCountdown();
      clearInterval(prep.tick); prep.tick = setInterval(updateCountdown, 1000);
      clearInterval(prep.poll); prep.poll = setInterval(checkStatus, 20000);
      checkStatus();
      if (state.retryPrint && state.retryPrint === fingerprint() && !sending && (state.retries || 0) < 3) {
        state.retries = (state.retries || 0) + 1; save();
        setTimeout(function () { doSend(true); }, 4000);
      }
      setTimeout(function () { prepScreen.classList.add("flowing"); $("prepTitle").focus({ preventScroll: true }); }, 80);
    };
    if (!finaleScreen.hidden) {
      // one continuous movement: the words fade, the V and the colours stay, the new words arrive
      finaleScreen.classList.add("leaving");
      setTimeout(function () { reveal(); setTimeout(function () { hide(finaleScreen); }, 800); }, reduceMotion ? 300 : 1100);
    }
    else if (!sumScreen.hidden) hide(sumScreen, reveal);
    else if (!stage.hidden) { stage.hidden = true; reveal(); }
    else reveal();
  }
  function stopPreparing() {
    clearInterval(prep.tick); clearInterval(prep.poll);
  }
  function secsLeft() { return Math.round((state.sentAt + PREP_MINUTES * 60000 - Date.now()) / 1000); }
  function updateCountdown() {
    if (prep.ready || prep.ffStart) return;
    var left = secsLeft();
    var c = $("prepCount");
    if (left <= 0) {
      if (prep.pending) { showReady(prep.pending); return; }
      if (!c.classList.contains("late")) {
        c.classList.add("late"); c.textContent = "Almost there. Thank you for your patience.";
        checkStatus();
        // look a little more often once the countdown is done
        clearInterval(prep.poll); prep.poll = setInterval(checkStatus, 20000);
      }
      return;
    }
    var m = Math.floor(left / 60), sec = left % 60;
    $("prepTime").textContent = (m < 10 ? "0" : "") + m + ":" + (sec < 10 ? "0" : "") + sec;
  }
  function safeUrl(u) {
    if (typeof u !== "string" || !u) return null;
    if (u.charAt(0) === "/" && u.charAt(1) !== "/") return u;
    try { var x = new URL(u, location.href); if (x.origin === location.origin) return x.href; } catch (e) {}
    return null;
  }
  function checkStatus() {
    if (prep.ready || typeof fetch !== "function") return;
    fetch(STATUS_URL + "?t=" + Date.now(), { cache: "no-store", headers: { "Accept": "application/json" } })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) {
        if (!(j && j.ready === true && safeUrl(j.url))) return;
        if (secsLeft() <= 0) showReady(j);
        else fastForward(j); // ready early: glide the countdown down to zero, then reveal
      })
      .catch(function () {});
  }
  var FF_MS = 5000, PULL_MAX = 0.4;
  function fastForward(j) {
    if (prep.ready || prep.ffStart) return;
    clearInterval(prep.tick); clearInterval(prep.poll);
    var from = Math.max(1, secsLeft()), t0 = performance.now();
    prep.ffStart = t0;
    prepScreen.classList.add("hastening");
    var set = function (left) {
      var m = Math.floor(left / 60), sec = left % 60, el = $("prepTime");
      if (el) el.textContent = (m < 10 ? "0" : "") + m + ":" + (sec < 10 ? "0" : "") + sec;
    };
    prep.ff = setInterval(function () {
      var k = Math.min(1, (performance.now() - t0) / FF_MS);
      var e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2; // gentle in, gentle out
      set(Math.max(0, Math.round(from * (1 - e))));
      if (k >= 1) { clearInterval(prep.ff); setTimeout(function () { showReady(j); }, 500); }
    }, reduceMotion ? 250 : 50);
  }
  function showReady(j) {
    if (prep.ready) return;
    prep.ready = true;
    clearInterval(prep.tick); clearInterval(prep.poll);
    $("prepReadyBtn").href = safeUrl(j.url);
    $("prepReadySub").textContent = typeof j.title === "string" ? j.title : "";
    clearInterval(prep.ff);
    if (prep.ffStart) prep.pull = PULL_MAX;
    prep.gather = performance.now();
    if (reduceMotion) drawFlow(prep.gather);
    prepScreen.classList.add("ready");
    Sound.chime(1.4);
    setTimeout(function () { $("prepReadyTitle").focus({ preventScroll: true }); }, reduceMotion ? 400 : 2600);
  }

  /* ---------- Flow: her colours drifting around the V, from the finale through preparing ---------- */
  var cvs = $("flowCanvas"), cx2 = cvs && cvs.getContext ? cvs.getContext("2d") : null;
  var flow = { raf: 0, last: 0, parts: [], orbs: [], born: 0, on: false };
  function sizeCanvas() {
    if (!cx2) return;
    var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    cvs.width = Math.round(window.innerWidth * dpr); cvs.height = Math.round(window.innerHeight * dpr);
    cx2.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  function buildParts() {
    var cols = prepColours(), n = Math.max(48, cols.length), parts = [], orbs = [];
    var rnd = Math.random;
    for (var i = 0; i < n; i++) {
      parts.push({
        c: cols[i % cols.length],
        a: (i / n) * Math.PI * 2 + rnd() * 0.3,
        w: (0.018 + rnd() * 0.03) * (i % 5 === 0 ? -1 : 1),
        r: 0.64 + rnd() * 0.42,
        rw: 0.04 + rnd() * 0.07, rf: 0.05 + rnd() * 0.08, rp: rnd() * 6.3,
        jx: rnd() * 6.3, jy: rnd() * 6.3, jf: 0.07 + rnd() * 0.08,
        s: 5 + rnd() * 9,
        o: 0.55 + rnd() * 0.35,
        dl: rnd() * 1400
      });
    }
    // a few large, very soft orbs for depth
    for (var k = 0; k < 7; k++) {
      orbs.push({
        rgb: hexRgb(cols[k % cols.length]),
        a: (k / 7) * Math.PI * 2, w: (0.008 + rnd() * 0.01) * (k % 2 ? -1 : 1),
        r: 0.45 + rnd() * 0.5, rp: rnd() * 6.3, s: 0.16 + rnd() * 0.12, o: 0.16 + rnd() * 0.1,
        dl: 600 + rnd() * 1600
      });
    }
    flow.parts = parts; flow.orbs = orbs;
  }
  function textBox(el) {
    // the area the words actually cover, not their full-width line boxes
    var r = document.createRange(); r.selectNodeContents(el);
    var b = r.getBoundingClientRect();
    return b.width ? b : el.getBoundingClientRect();
  }
  function flowAnchor() {
    var inPrep = !prepScreen.hidden;
    var em = $(inPrep ? "prepEmblem" : "finaleEmblem").getBoundingClientRect();
    var txt;
    if (inPrep) txt = prep.ready ? $("prepReady").getBoundingClientRect() : textBox($("prepCopy"));
    else txt = textBox($(finaleScreen.classList.contains("closing") ? "finaleClose" : "finaleText"));
    return { em: em, tx: txt };
  }
  function easeOut(x) { return 1 - Math.pow(1 - x, 3); }
  function drawFlow(now) {
    if (!cx2) return 0;
    var vw = window.innerWidth, vh = window.innerHeight;
    var an = flowAnchor(), er = an.em, cr = an.tx;
    var cxp = er.left + er.width / 2 || vw / 2, cyp = er.top + er.height / 2 || vh * 0.46;
    var sx = vw * (vw < vh ? 0.56 : 0.47), sy = vh * 0.46;
    var starX = cxp + (er.width || 66) * 0.07, starY = cyp - (er.height || 84) * 0.24;
    var bx0 = Math.min(er.left, cr.left) - 22, bx1 = Math.max(er.right, cr.right) + 22;
    var by0 = er.top - 18, by1 = Math.max(er.bottom, cr.bottom) + 20;
    var t = now / 1000, still = reduceMotion;
    var g = 0;
    if (prep.gather) g = still ? 1 : Math.min(1, (now - prep.gather) / 2600);
    var ge = g < 0.5 ? 2 * g * g : 1 - Math.pow(-2 * g + 2, 2) / 2;
    // while the countdown glides to zero the colours begin to gather towards the star
    var pull = prep.gather ? prep.pull : (prep.ffStart && !still ? PULL_MAX * easeOut(Math.min(1, (now - prep.ffStart) / FF_MS)) : 0);
    ge = pull + (1 - pull) * ge;
    var clearAt = function (x, y, soft) {
      var dx = Math.max(bx0 - x, 0, x - bx1), dy = Math.max(by0 - y, 0, y - by1);
      return Math.min(1, soft + Math.sqrt(dx * dx + dy * dy) / 80);
    };
    cx2.clearRect(0, 0, vw, vh);
    var md = Math.min(vw, vh);
    flow.orbs.forEach(function (o) {
      var e = still ? 1 : easeOut(Math.max(0, Math.min(1, (now - flow.born - o.dl) / 5200)));
      if (!e) return;
      var ang = o.a + (still ? 0 : t * o.w) + (1 - e) * 0.8;
      var rr = o.r + (still ? 0 : Math.sin(t * 0.05 + o.rp) * 0.08);
      var x = starX + (cxp + Math.cos(ang) * rr * sx - starX) * e;
      var y = starY + (cyp + Math.sin(ang) * rr * sy - starY) * e;
      var rad = md * o.s * (0.4 + 0.6 * e);
      var al = o.o * e * (1 - ge) * clearAt(x, y, 0.35);
      if (al <= 0.005) return;
      var gr = cx2.createRadialGradient(x, y, 0, x, y, rad);
      gr.addColorStop(0, "rgba(" + o.rgb + "," + al.toFixed(3) + ")");
      gr.addColorStop(1, "rgba(" + o.rgb + ",0)");
      cx2.fillStyle = gr;
      cx2.beginPath(); cx2.arc(x, y, rad, 0, Math.PI * 2); cx2.fill();
    });
    flow.parts.forEach(function (p) {
      var e = still ? 1 : easeOut(Math.max(0, Math.min(1, (now - flow.born - p.dl) / 4200)));
      if (!e) return;
      var ang = p.a + (still ? 0 : t * p.w) + (1 - e) * 1.4; // a gentle spiral outwards as they emerge
      var rr = p.r + (still ? 0 : Math.sin(t * p.rf + p.rp) * p.rw);
      var x = cxp + Math.cos(ang) * rr * sx + (still ? 0 : Math.sin(t * p.jf + p.jx) * 14);
      var y = cyp + Math.sin(ang) * rr * sy + (still ? 0 : Math.cos(t * p.jf + p.jy) * 12);
      x = starX + (x - starX) * e; y = starY + (y - starY) * e;
      if (ge) { x += (starX - x) * ge; y += (starY - y) * ge; }
      var size = p.s * (0.3 + 0.7 * e) * (1 - ge * 0.85);
      cx2.globalAlpha = p.o * Math.min(1, e * 1.6) * (1 - ge) * clearAt(x, y, 0.1);
      cx2.fillStyle = p.c;
      cx2.beginPath(); cx2.arc(x, y, size, 0, Math.PI * 2); cx2.fill();
    });
    cx2.globalAlpha = 1;
    return g;
  }
  function startFlow(emerge) {
    if (!cx2) return;
    cvs.classList.add("on");
    if (flow.on) return; // already flowing: carry on, no restart
    flow.on = true;
    sizeCanvas(); buildParts();
    flow.born = emerge && !reduceMotion ? performance.now() : -1e9;
    cancelAnimationFrame(flow.raf); flow.raf = 0;
    if (reduceMotion) { drawFlow(performance.now()); return; }
    var loop = function (now) {
      flow.raf = requestAnimationFrame(loop);
      if (document.hidden || now - flow.last < 33) return; // about 30 frames a second is plenty
      flow.last = now;
      var g = drawFlow(now);
      if (g >= 1) { cancelAnimationFrame(flow.raf); flow.raf = 0; }
    };
    flow.raf = requestAnimationFrame(loop);
  }
  function stopFlow() {
    if (!cx2) return;
    cvs.classList.remove("on");
    flow.on = false;
    setTimeout(function () { if (!flow.on) { cancelAnimationFrame(flow.raf); flow.raf = 0; } }, 2500);
  }
  function redrawStill() { if (reduceMotion && flow.on) drawFlow(performance.now()); }
  window.addEventListener("resize", function () {
    if (!flow.on) return;
    sizeCanvas(); if (!flow.raf) drawFlow(performance.now());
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

  // Anyone who reached the finale has had their answers sent (earlier builds
  // did not always record it), so treat them the same way
  if (!state.sentAt && state.step > QS.length) {
    state.sentAt = Date.parse(state.updated) || Date.now(); save();
  }
  // Returning after her answers were sent: straight back to the waiting page
  if (state.sentAt) {
    introTimers.forEach(clearTimeout);
    arrived = true; noteStarted = true;
    openPreparing();
    Sound.start();
    var wake = function () { Sound.resume(); document.removeEventListener("pointerdown", wake); document.removeEventListener("keydown", wake); };
    document.addEventListener("pointerdown", wake); document.addEventListener("keydown", wake);
  }
})();
