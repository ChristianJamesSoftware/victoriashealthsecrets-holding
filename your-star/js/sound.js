/* Sound and star life: a soft ambient pad, built with Web Audio, carried over from
   /a-star-is-born/ and voiced from her answers.
   Her picks are mostly light (Cream, Shell pink, Seafoam) with one earthy Fern, and her
   beliefs include Nature and Calm. So: an airy F major 9 pad (F, C, G, A, E) placed high
   and open, a quiet low F for the Fern, and a faint filtered "breeze" that swells slowly.
   Browsers block autoplay, so it starts on her first tap, key press or scroll (scrolling
   alone may not unlock audio in every browser, so the next tap finishes the job). It fades
   in over 3 s to a very low level. Never loud, never sudden. */
(function () {
  "use strict";
  var KEY = "vhsSound"; // "on" | "off"
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var AC = window.AudioContext || window.webkitAudioContext;
  var btn = document.getElementById("soundBtn");
  var LEVEL = 0.055;
  var ctx = null, master = null, fx = null, started = false, lastCue = 0;
  function pref() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function setPref(v) { try { localStorage.setItem(KEY, v); } catch (e) {} }
  // Reduced motion: never autostart; sound only if she turns it on.
  var on = pref() ? pref() === "on" : !reduced;

  function setBtn() {
    if (!btn) return;
    btn.setAttribute("aria-pressed", on ? "true" : "false");
    btn.setAttribute("aria-label", on ? "Turn sound off" : "Turn sound on");
    btn.classList.toggle("muted", !on);
  }
  function build() {
    if (!AC) return false;
    try { ctx = new AC(); } catch (e) { return false; }
    master = ctx.createGain(); master.gain.value = 0; master.connect(ctx.destination);
    // gentle echo for space
    var delay = ctx.createDelay(2.0); delay.delayTime.value = 0.48;
    var fb = ctx.createGain(); fb.gain.value = 0.34;
    var wet = ctx.createGain(); wet.gain.value = 0.42;
    var lp2 = ctx.createBiquadFilter(); lp2.type = "lowpass"; lp2.frequency.value = 2200;
    delay.connect(lp2); lp2.connect(fb); fb.connect(delay); delay.connect(wet); wet.connect(master);
    // airy pad
    var padF = ctx.createBiquadFilter(); padF.type = "lowpass"; padF.frequency.value = 1500; padF.Q.value = 0.3;
    var padG = ctx.createGain(); padG.gain.value = 0.5;
    padF.connect(padG); padG.connect(master); padG.connect(delay);
    var notes = [[87.31, 0.035], [261.63, 0.05], [392.0, 0.045], [440.0, 0.04], [659.25, 0.025]];
    notes.forEach(function (n, i) {
      [-6, 6].forEach(function (det) {
        var o = ctx.createOscillator(); o.type = i === 0 || i === 4 ? "sine" : "triangle";
        o.frequency.value = n[0]; o.detune.value = det;
        var g = ctx.createGain(); g.gain.value = n[1];
        var lfo = ctx.createOscillator(); lfo.frequency.value = 0.03 + Math.random() * 0.07;
        var lg = ctx.createGain(); lg.gain.value = n[1] * 0.7;
        lfo.connect(lg); lg.connect(g.gain); o.connect(g); g.connect(padF); o.start(); lfo.start();
      });
    });
    // breeze: soft noise through a slowly moving band-pass
    var len = ctx.sampleRate * 4, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0), last = 0;
    for (var i = 0; i < len; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 3.2; }
    var src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
    var bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = 900; bp.Q.value = 0.6;
    var bg = ctx.createGain(); bg.gain.value = 0.05;
    var bl = ctx.createOscillator(); bl.frequency.value = 0.045; var blg = ctx.createGain(); blg.gain.value = 0.035;
    bl.connect(blg); blg.connect(bg.gain);
    var bf = ctx.createOscillator(); bf.frequency.value = 0.02; var bfg = ctx.createGain(); bfg.gain.value = 380;
    bf.connect(bfg); bfg.connect(bp.frequency);
    src.connect(bp); bp.connect(bg); bg.connect(master); src.start(); bl.start(); bf.start();
    fx = ctx.createGain(); fx.gain.value = 0.55; fx.connect(master); fx.connect(delay);
    return true;
  }
  function fadeTo(v, secs) {
    if (!ctx) return;
    var now = ctx.currentTime;
    master.gain.cancelScheduledValues(now);
    master.gain.setValueAtTime(master.gain.value, now);
    master.gain.linearRampToValueAtTime(v, now + secs);
  }
  function ready() { return ctx && on && ctx.state === "running" && master.gain.value > 0.001; }
  function tone(f, peak, attack, decay, t) {
    var o = ctx.createOscillator(); o.type = "sine"; o.frequency.value = f;
    var g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
    o.connect(g); g.connect(fx); o.start(t); o.stop(t + decay + 0.1);
  }
  // faint shimmer: a few high, quiet partials rising like a twinkle
  function shimmer() {
    if (!ready()) return;
    var t = ctx.currentTime + 0.02, s = [1318.5, 1760, 1975.5, 2637];
    s.forEach(function (f, i) { tone(f, 0.012 - i * 0.002, 0.04, 1.6, t + i * 0.07); });
  }
  // soft chime: F major bell, gentle attack, long tail
  function chime(strength) {
    if (!ready()) return;
    var now = performance.now(); if (now - lastCue < 1200) return; lastCue = now;
    var k = strength || 1, t = ctx.currentTime + 0.02;
    [[698.46, 0.05], [1396.9, 0.014], [2095.4, 0.006]].forEach(function (p) { tone(p[0], p[1] * k, 0.03, 4.2, t); });
    tone(1046.5, 0.03 * k, 0.03, 3.6, t + 0.18);
  }
  function start() {
    if (!on) return;
    if (!started) { started = true; if (!build()) { if (btn) btn.hidden = true; return; } }
    var go = function () { if (ctx.state === "running" && on) fadeTo(LEVEL, 3); };
    if (ctx.state === "suspended") ctx.resume().then(go, function () {}); else go();
  }
  var wakeEvents = ["pointerdown", "keydown", "touchend", "wheel", "scroll"];
  function wake() {
    if (!on) return;
    start();
    if (ctx && ctx.state === "running") wakeEvents.forEach(function (ev) { window.removeEventListener(ev, wake, true); });
  }
  if (!reduced || on) wakeEvents.forEach(function (ev) { window.addEventListener(ev, wake, { capture: true, passive: true }); });
  if (btn) {
    btn.hidden = !AC; setBtn();
    requestAnimationFrame(function () { btn.classList.add("in"); });
    btn.addEventListener("click", function (e) {
      e.stopPropagation();
      on = !on; setPref(on ? "on" : "off"); setBtn();
      if (on) start(); else fadeTo(0, 0.8);
    });
  }
  // On small screens, tuck the toggle away while the Keep this vision section is in view
  var keep = document.getElementById("keep");
  if (btn && keep && "IntersectionObserver" in window) {
    var small = window.matchMedia("(max-width: 900px)");
    new IntersectionObserver(function (es) {
      btn.classList.toggle("tucked", small.matches && es[0].isIntersecting);
    }, { threshold: 0.01 }).observe(keep);
  }
  document.addEventListener("visibilitychange", function () {
    if (!ctx || !on) return;
    if (document.hidden) fadeTo(0, 0.4); else if (ctx.state === "running") fadeTo(LEVEL, 2);
  });
  window.VHSSound = { shimmer: shimmer, chime: chime, isOn: function () { return on; }, state: function () { return ctx ? ctx.state + ":" + master.gain.value.toFixed(3) : "none"; } };
})();
