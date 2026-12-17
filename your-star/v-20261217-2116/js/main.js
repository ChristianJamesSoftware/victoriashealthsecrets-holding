/* Victoria's Health Secrets, v2 premium draft. No dependencies other than optional Lenis. */
(function () {
  "use strict";
  var doc = document.documentElement;
  var body = document.body;
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  var isSmall = window.matchMedia("(max-width: 900px)").matches;
  if (reduced) doc.classList.add("reduced");

  var mouse = { x: -9999, y: -9999, has: false };
  window.addEventListener("pointermove", function (e) { mouse.x = e.clientX; mouse.y = e.clientY; mouse.has = true; }, { passive: true });
  window.addEventListener("pointerdown", function (e) { mouse.x = e.clientX; mouse.y = e.clientY; mouse.has = true; }, { passive: true });
  function snd(name, k) { if (window.VHSSound && VHSSound[name]) VHSSound[name](k); }

  /* ---------- Kinetic type: split headings into words ---------- */
  var kIndex;
  function splitNode(node, em) {
    var kids = Array.prototype.slice.call(node.childNodes);
    kids.forEach(function (n) {
      if (n.nodeType === 3) {
        var parts = n.textContent.split(/(\s+)/);
        var frag = document.createDocumentFragment();
        parts.forEach(function (p) {
          if (!p) return;
          if (/^\s+$/.test(p)) { frag.appendChild(document.createTextNode(" ")); return; }
          var s = document.createElement("span");
          s.className = "kw" + (em ? " em-word" : "");
          s.style.setProperty("--i", kIndex++);
          s.textContent = p;
          frag.appendChild(s);
        });
        node.replaceChild(frag, n);
      } else if (n.nodeType === 1) {
        splitNode(n, em || n.tagName === "EM");
      }
    });
  }
  document.querySelectorAll(".kinetic").forEach(function (el) {
    el.setAttribute("aria-label", el.textContent.replace(/\s+/g, " ").trim());
    kIndex = 0;
    splitNode(el, false);
    el.querySelectorAll(".kw").forEach(function (w) { w.setAttribute("aria-hidden", "true"); });
    /* keep punctuation that follows an <em> on the same line as it */
    el.querySelectorAll("em").forEach(function (em) {
      var nx = em.nextSibling;
      if (nx && nx.nodeType === 1 && nx.classList.contains("kw") && /^[,.;:]/.test(nx.textContent)) {
        var kws = em.querySelectorAll(".kw"), last = kws[kws.length - 1];
        var nw = document.createElement("span"); nw.className = "nw";
        last.parentNode.insertBefore(nw, last); nw.appendChild(last); nw.appendChild(nx);
        nx.classList.add("punct");
      }
    });
  });

  /* ---------- Reveals ---------- */
  var revealEls = document.querySelectorAll(".reveal, .kinetic:not(h1)");
  var wordsEl = document.getElementById("words");
  if (reduced || !("IntersectionObserver" in window)) {
    revealEls.forEach(function (e) { e.classList.add("in"); });
    wordsEl.classList.add("lit");
  } else {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } });
    }, { threshold: 0.15, rootMargin: "0px 0px -8% 0px" });
    revealEls.forEach(function (e) { io.observe(e); });
    var wio = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { wordsEl.classList.add("lit"); wio.disconnect(); } });
    }, { threshold: 0.6 });
    wio.observe(wordsEl);
  }
  var h1 = document.querySelector("h1.kinetic");
  requestAnimationFrame(function () { requestAnimationFrame(function () { h1.classList.add("in"); body.classList.add("loaded"); }); });

  /* ---------- Smooth scroll ---------- */
  var lenis = null;
  if (!reduced && finePointer && window.Lenis) {
    lenis = new window.Lenis({ duration: 1.1, easing: function (t) { return Math.min(1, 1.001 - Math.pow(2, -10 * t)); }, smoothWheel: true });
    document.querySelectorAll('a[href^="#"]').forEach(function (a) {
      a.addEventListener("click", function (e) {
        var id = a.getAttribute("href");
        var target = id === "#top" ? 0 : document.querySelector(id);
        if (target === null) return;
        e.preventDefault();
        lenis.scrollTo(target, { offset: 0, duration: 1.8 });
      });
    });
  } else if (!reduced) {
    doc.style.scrollBehavior = "smooth";
  }

  /* ---------- Hero WebGL aurora + star ---------- */
  var hero = document.getElementById("hero");
  var canvas = document.getElementById("gl");
  var heroStar = document.getElementById("heroStar");
  var heroVisible = true;
  var gl = null, prog = null, U = {};
  var starOff = { x: 0, y: 0 }, near = 0;
  var dprCap = isSmall ? 1 : 1.5;
  var resScale = isSmall ? 0.6 : 0.7;

  var VS = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}";
  var FS = [
    "precision highp float;",
    "uniform vec2 uRes;uniform float uTime;uniform vec2 uStar;uniform float uNear;uniform float uRot;uniform float uPx;",
    "float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}",
    "float n(vec2 p){vec2 i=floor(p),f=fract(p);vec2 u=f*f*(3.-2.*f);",
    "return mix(mix(h(i),h(i+vec2(1.,0.)),u.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),u.x),u.y);}",
    "float fbm(vec2 p){float v=0.,a=.5;mat2 m=mat2(1.6,1.2,-1.2,1.6);",
    "for(int i=0;i<OCT;i++){v+=a*n(p);p=m*p;a*=.5;}return v;}",
    "void main(){",
    " vec2 uv=gl_FragCoord.xy/uRes;float asp=uRes.x/uRes.y;vec2 p=vec2(uv.x*asp,uv.y);",
    " float t=uTime*.03;",
    " vec2 q=vec2(fbm(p*1.1+vec2(0.,t)),fbm(p*1.1+vec2(5.2,1.3)-vec2(t*.8,0.)));",
    " vec2 r=vec2(fbm(p*1.3+1.9*q+vec2(1.7,9.2)+t*.6),fbm(p*1.3+1.9*q+vec2(8.3,2.8)-t*.5));",
    " float f=fbm(p*.9+2.1*r);",
    " vec3 night=vec3(.118,.149,.11);vec3 deep=vec3(.31,.41,.263);vec3 fern=vec3(.431,.545,.369);",
    " vec3 sea=vec3(.749,.851,.812);vec3 hea=vec3(.86,.68,.64);vec3 brass=vec3(.722,.592,.416);vec3 warm=vec3(1.,.93,.8);",
    " vec3 col=night;",
    " col=mix(col,deep,smoothstep(.28,.78,f)*.85);",
    " col=mix(col,fern,smoothstep(.5,.9,r.y)*.55);",
    " col=mix(col,sea,smoothstep(.5,.9,f*r.x*1.75)*.7);",
    " col=mix(col,hea,smoothstep(.45,.85,q.x)*smoothstep(.3,.75,f)*.78);",
    " col=mix(col,vec3(.945,.902,.824),smoothstep(.7,.95,q.x*r.y*1.9)*.35);",
    " float s=sin((p.x*1.1+p.y*2.3+f*3.6+r.y*2.)*3.-uTime*.11);",
    " col+=sea*.11*pow(s*.5+.5,10.);",
    " col+=hea*.07*pow(sin((p.y*2.+r.x*3.)*2.4+uTime*.08)*.5+.5,12.);",
    " float m=smoothstep(0.,.95,uv.x*MASKX+uv.y*.35+.05);",
    " col=mix(night*.92,col,mix(.16,1.,m));",
    " col=mix(night,col,smoothstep(0.,.25,uv.y));",
    " col=mix(col,night,smoothstep(.86,1.,uv.y)*.55);",
    /* star */
    " vec2 d=(gl_FragCoord.xy-uStar)/uRes.y*SCL;float rr=length(d);",
    " float tw=.84+.1*sin(uTime*1.7)+.06*sin(uTime*3.1+1.);",
    " float gl1=pow(max(0.,sin(uTime*.42)),60.)+pow(max(0.,sin(uTime*.27+2.)),90.);",
    " float I=tw+gl1*1.1+uNear*.4;",
    " float core=exp(-rr*70.);float halo=.05/(rr+.05);",
    " float c=cos(uRot),sn=sin(uRot);vec2 e=mat2(c,-sn,sn,c)*d;",
    " float r4=exp(-abs(e.y)*520.)*exp(-abs(e.x)*(9.-gl1*4.))+exp(-abs(e.x)*520.)*exp(-abs(e.y)*(9.-gl1*4.));",
    " vec2 e2=mat2(.7071,-.7071,.7071,.7071)*e;",
    " float r8=(exp(-abs(e2.y)*700.)*exp(-abs(e2.x)*24.)+exp(-abs(e2.x)*700.)*exp(-abs(e2.y)*24.))*.5;",
    " float rays=(r4*(.5+gl1*.9)+r8*(.35+gl1))*I;",
    " float ca=cos(uTime*.02),sa=sin(uTime*.02);vec2 sp=mat2(ca,-sa,sa,ca)*d*16.;vec2 id=floor(sp);vec2 gv=fract(sp)-.5;",
    " float hs=h(id);vec2 off=vec2(h(id+3.1),h(id+7.7))-.5;vec2 gq=gv-off*.6;",
    " float life=pow(max(0.,sin(uTime*(.35+hs*.8)+hs*40.)),16.);",
    " float spk=(smoothstep(.07,0.,length(gq))+smoothstep(.02,0.,abs(gq.x))*smoothstep(.22,0.,abs(gq.y))*.5+smoothstep(.02,0.,abs(gq.y))*smoothstep(.22,0.,abs(gq.x))*.5)*life*step(.8,hs)*smoothstep(.45,.06,rr);",
    " col+=brass*halo*.3*I+warm*(core*1.2*I+rays*.95)+warm*spk*.8;",
    " col+=(h(gl_FragCoord.xy+fract(uTime))-.5)/255.;",
    " gl_FragColor=vec4(col,1.);",
    "}"
  ].join("\n");

  function initGL() {
    try {
      gl = canvas.getContext("webgl", { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: "low-power", preserveDrawingBuffer: false });
    } catch (e) { gl = null; }
    if (!gl) return false;
    var src = FS.replace("OCT", isSmall ? "4" : "5").replace("MASKX", isSmall ? ".25" : ".9").replace("SCL", isSmall ? "1.25" : "1.");
    if (!(gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT) || {}).precision) src = src.replace("highp", "mediump");
    function sh(type, s) { var o = gl.createShader(type); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) { console.warn(gl.getShaderInfoLog(o)); return null; } return o; }
    var vs = sh(gl.VERTEX_SHADER, VS), fs = sh(gl.FRAGMENT_SHADER, src);
    if (!vs || !fs) return false;
    prog = gl.createProgram(); gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return false;
    gl.useProgram(prog);
    var buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    var loc = gl.getAttribLocation(prog, "p"); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    ["uRes", "uTime", "uStar", "uNear", "uRot", "uPx"].forEach(function (k) { U[k] = gl.getUniformLocation(prog, k); });
    canvas.addEventListener("webglcontextlost", function (e) { e.preventDefault(); doc.classList.remove("gl-on"); doc.classList.add("no-gl"); gl = null; });
    return true;
  }
  var scaleNow = 1;
  function sizeGL() {
    if (!gl) return;
    var r = hero.getBoundingClientRect();
    scaleNow = Math.min(window.devicePixelRatio || 1, dprCap) * resScale;
    canvas.width = Math.max(2, Math.round(r.width * scaleNow));
    canvas.height = Math.max(2, Math.round(r.height * scaleNow));
    gl.viewport(0, 0, canvas.width, canvas.height);
  }
  var t0 = performance.now(), lastDraw = 0;
  function drawGL(now) {
    if (!gl) return;
    var hr = hero.getBoundingClientRect();
    var sr = heroStar.getBoundingClientRect();
    var cx = sr.left + sr.width / 2, cy = sr.top + sr.height / 2;
    var sx = (cx - hr.left) * scaleNow, sy = (hr.bottom - cy) * scaleNow;
    var time = reduced ? 6.0 : (now - t0) / 1000;
    var rot = reduced ? 0 : Math.sin(time * 0.1) * 0.04 + starOff.x * 0.004;
    gl.uniform2f(U.uRes, canvas.width, canvas.height);
    gl.uniform1f(U.uTime, time);
    gl.uniform2f(U.uStar, sx, sy);
    gl.uniform1f(U.uNear, near);
    gl.uniform1f(U.uRot, rot);
    gl.uniform1f(U.uPx, scaleNow);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  var glOk = initGL();
  if (glOk) { doc.classList.add("gl-on"); sizeGL(); drawGL(performance.now()); }
  else doc.classList.add("no-gl");
  if ("ResizeObserver" in window) new ResizeObserver(function () { sizeGL(); if (reduced) drawGL(performance.now()); }).observe(hero);
  if ("IntersectionObserver" in window) new IntersectionObserver(function (es) { heroVisible = es[0].isIntersecting; }).observe(hero);

  function updateStar() {
    if (reduced) return;
    var tx = 0, ty = 0, target = 0;
    if (mouse.has) {
      var sr = heroStar.parentNode.getBoundingClientRect();
      var cx = sr.left + sr.width * 0.5698, cy = sr.top + sr.height * 0.259;
      var dx = mouse.x - cx, dy = mouse.y - cy, dist = Math.sqrt(dx * dx + dy * dy);
      var k = Math.min(1, 380 / (dist + 1));
      tx = Math.max(-14, Math.min(14, dx * 0.035 * k));
      ty = Math.max(-14, Math.min(14, dy * 0.035 * k));
      target = Math.max(0, 1 - dist / 420);
    }
    starOff.x += (tx - starOff.x) * 0.05; starOff.y += (ty - starOff.y) * 0.05;
    near += (target - near) * 0.05;
    heroStar.style.transform = "translate(calc(-50% + " + starOff.x.toFixed(2) + "px), calc(-50% + " + starOff.y.toFixed(2) + "px)) scale(" + (1 + near * 0.12).toFixed(3) + ")";
    heroStar.style.setProperty("--gx", (starOff.x * 0.25).toFixed(2) + "px");
    heroStar.style.setProperty("--gy", (starOff.y * 0.25).toFixed(2) + "px");
    heroStar.style.setProperty("--gn", near.toFixed(3));
  }
  // occasional twinkle, with a faint shimmer when sound is on
  if (!reduced) (function twinkleLoop() {
    setTimeout(function () {
      if (heroVisible && !document.hidden) {
        heroStar.classList.remove("twinkling"); void heroStar.offsetWidth; heroStar.classList.add("twinkling");
        snd("shimmer");
        setTimeout(function () { heroStar.classList.remove("twinkling"); }, 1600);
      }
      twinkleLoop();
    }, 9000 + Math.random() * 8000);
  })();

  /* ---------- Golden thread ---------- */
  var main = document.querySelector("main");
  var svg = document.getElementById("thread");
  var pLine = svg.querySelector(".t-line"), pGlow = svg.querySelector(".t-glow"), pTrack = svg.querySelector(".t-track");
  var grad = document.getElementById("threadGrad");
  var tip = document.getElementById("tip");
  var endStar = document.getElementById("endStar");
  var ignite = Array.prototype.slice.call(document.querySelectorAll("[data-ignite]"));
  var total = 0, samples = [], ignAt = [], drawn = 0, drawnTarget = 0;

  function relRect(el) {
    var m = main.getBoundingClientRect(), r = el.getBoundingClientRect();
    return { x: r.left - m.left, y: r.top - m.top, w: r.width, h: r.height, cx: r.left - m.left + r.width / 2, cy: r.top - m.top + r.height / 2, b: r.bottom - m.top };
  }
  function pathFrom(pts) {
    var d = "M" + pts[0][0].toFixed(1) + "," + pts[0][1].toFixed(1);
    for (var i = 0; i < pts.length - 1; i++) {
      var p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
      var c1x = p1[0] + (p2[0] - p0[0]) / 6, c1y = p1[1] + (p2[1] - p0[1]) / 6;
      var c2x = p2[0] - (p3[0] - p1[0]) / 6, c2y = p2[1] - (p3[1] - p1[1]) / 6;
      d += "C" + c1x.toFixed(1) + "," + c1y.toFixed(1) + " " + c2x.toFixed(1) + "," + c2y.toFixed(1) + " " + p2[0].toFixed(1) + "," + p2[1].toFixed(1);
    }
    return d;
  }
  function buildThread() {
    var W = main.clientWidth, H = main.scrollHeight;
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("width", W); svg.setAttribute("height", H);
    var wrap = document.querySelector("#journey .wrap");
    var wr = relRect(wrap), pad = parseFloat(getComputedStyle(wrap).paddingLeft) || 24;
    var cL = wr.x + pad, cR = wr.x + wr.w - pad;
    var gR = cR + Math.min(64, (W - cR) / 2), gL = cL - Math.min(64, cL / 2);
    var star = relRect(heroStar), heroR = relRect(hero);
    var j = relRect(document.getElementById("journey"));
    var ap = relRect(document.getElementById("approach"));
    var dots = Array.prototype.slice.call(document.querySelectorAll(".layer .dot")).map(relRect);
    var feel = relRect(document.getElementById("feel"));
    var prom = relRect(document.querySelector(".promise-sec"));
    var react = relRect(document.getElementById("choices"));
    var made = relRect(document.getElementById("made"));
    var contact = relRect(document.getElementById("contact"));
    var es = (function () { // layout position, ignoring reveal transforms, so the thread ends on the star's resting place
      var x = 0, y = 0, el = endStar;
      while (el && el !== main) { x += el.offsetLeft; y += el.offsetTop; el = el.offsetParent; }
      if (el !== main) return relRect(endStar);
      return { cx: x + endStar.offsetWidth / 2, cy: y + endStar.offsetHeight / 2 };
    })();
    var pts = [[star.cx, star.cy]];
    var oneRow = dots.length === 4 && Math.abs(dots[0].cy - dots[3].cy) < 4;
    if (oneRow) {
      pts.push([star.cx + (gR - star.cx) * 0.6, star.cy + 14]);
      pts.push([gR, heroR.b + 40]);
      pts.push([gR, j.y + j.h * 0.7]);
      pts.push([gR, dots[0].cy - 130]);
      pts.push([dots[3].cx + 60, dots[3].cy - 20]);
      for (var i = 3; i >= 0; i--) pts.push([dots[i].cx, dots[i].cy]);
      pts.push([gL, dots[0].cy + 120]);
      pts.push([gL, ap.b - 40]);
      pts.push([gL, feel.y + feel.h * 0.5]);
      pts.push([gL, prom.y + prom.h * 0.5]);
      pts.push([gL, made.y + made.h * 0.5]);
      pts.push([gL, react.y + react.h * 0.6]);
      pts.push([gL, contact.y + contact.h * 0.5]);
      pts.push([gL, es.cy - 70]);
      pts.push([gL + (es.cx - gL) * 0.45, es.cy - 4]);
      pts.push([es.cx, es.cy]);
    } else {
      pts.push([gR, Math.min(star.cy + 120, heroR.b - 80)]);
      pts.push([gR, heroR.b]);
      pts.push([gR, j.b]);
      pts.push([gR, ap.b]);
      pts.push([gR, feel.b]);
      pts.push([gR, prom.b]);
      pts.push([gR, made.b]);
      pts.push([gR, react.b]);
      pts.push([gR, Math.max(react.b + 60, es.cy - 64)]); // never double back above the star
      pts.push([es.cx + (gR - es.cx) * 0.4, es.cy - 4]);
      pts.push([es.cx, es.cy]);
    }
    var d = pathFrom(pts);
    pLine.setAttribute("d", d); pGlow.setAttribute("d", d); pTrack.setAttribute("d", d);
    grad.setAttribute("y2", Math.round(window.innerHeight * 1.2));
    total = pLine.getTotalLength();
    pLine.style.strokeDasharray = pGlow.style.strokeDasharray = total + " " + total;
    var N = Math.max(200, Math.round(total / 12)), maxY = -1e9;
    samples = [];
    for (var s = 0; s <= N; s++) {
      var L = total * s / N, pt = pLine.getPointAtLength(L);
      maxY = Math.max(maxY, pt.y);
      samples.push({ L: L, x: pt.x, y: pt.y, my: maxY });
    }
    ignAt = ignite.map(function (el) {
      var r = relRect(el), best = 0, bd = 1e12;
      samples.forEach(function (sm) { var dd = (sm.x - r.cx) * (sm.x - r.cx) + (sm.y - r.cy) * (sm.y - r.cy); if (dd < bd) { bd = dd; best = sm.L; } });
      return best;
    });
    drawnTarget = computeTarget();
    if (reduced) drawn = total;
    applyThread(true);
  }
  function computeTarget() {
    var mTop = main.getBoundingClientRect().top;
    var vh = window.innerHeight;
    var maxScroll = doc.scrollHeight - vh;
    var sy = window.scrollY || window.pageYOffset;
    if (sy >= maxScroll - 4) return total;
    var y = -mTop + vh * 0.62;
    var lo = 0, hi = samples.length - 1;
    if (!samples.length) return 0;
    if (y <= samples[0].my) return 0;
    while (lo < hi) { var mid = (lo + hi) >> 1; if (samples[mid].my < y) lo = mid + 1; else hi = mid; }
    return samples[lo].L;
  }
  function pointAt(L) {
    if (!samples.length) return { x: 0, y: 0 };
    var f = (L / total) * (samples.length - 1), i = Math.floor(f), k = f - i;
    var a = samples[Math.max(0, Math.min(samples.length - 1, i))], b = samples[Math.min(samples.length - 1, i + 1)];
    return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
  }
  var lastDrawn = -1, lastSparkL = 0;
  function applyThread(force) {
    if (!force && Math.abs(drawn - lastDrawn) < 0.3) return;
    lastDrawn = drawn;
    var off = Math.max(0, total - drawn);
    pLine.style.strokeDashoffset = off; pGlow.style.strokeDashoffset = off;
    var p = pointAt(drawn);
    tip.style.transform = "translate(" + p.x.toFixed(1) + "px," + p.y.toFixed(1) + "px)";
    tip.classList.toggle("on", drawn > 30 && drawn < total - 8);
    for (var i = 0; i < ignite.length; i++) {
      var was = ignite[i].classList.contains("lit"), now = drawn >= ignAt[i] - 6;
      ignite[i].classList.toggle("lit", now);
      if (now && !was && ignite[i] === endStar && !force) snd("chime", 1);
    }
    // short sparkle trail behind the tip as the thread draws
    if (!reduced && !force && drawn > lastSparkL + 34 && drawn < total - 8) {
      lastSparkL = drawn;
      if (main.querySelectorAll(".spark").length < 14) {
        var sp = document.createElement("i"); sp.className = "spark"; sp.setAttribute("aria-hidden", "true");
        sp.style.setProperty("--sx", (p.x + (Math.random() * 8 - 4)).toFixed(1) + "px");
        sp.style.setProperty("--sy", (p.y + (Math.random() * 8 - 4)).toFixed(1) + "px");
        sp.style.setProperty("--dx", (Math.random() * 16 - 8).toFixed(1) + "px");
        sp.style.setProperty("--dy", (Math.random() * 14 + 4).toFixed(1) + "px");
        main.appendChild(sp); setTimeout(function () { if (sp.parentNode) sp.parentNode.removeChild(sp); }, 1150);
      }
    } else if (drawn < lastSparkL) lastSparkL = drawn;
  }

  var rebuildT;
  function scheduleBuild() { clearTimeout(rebuildT); rebuildT = setTimeout(buildThread, 120); }
  window.addEventListener("resize", function () { scheduleBuild(); sizeDust(); }, { passive: true });
  if ("ResizeObserver" in window) new ResizeObserver(scheduleBuild).observe(main);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(buildThread);
  window.addEventListener("load", buildThread);
  buildThread();

  /* ---------- Star-dust cursor trail (desktop only) ---------- */
  var dust = document.getElementById("dust"), dctx = null, parts = [], lastPX = null, lastPY = null;
  var dustOn = finePointer && !reduced && !isSmall;
  function sizeDust() {
    if (!dctx) return;
    var r = Math.min(window.devicePixelRatio || 1, 1.5);
    dust.width = Math.round(window.innerWidth * r); dust.height = Math.round(window.innerHeight * r);
    dctx.setTransform(r, 0, 0, r, 0, 0);
  }
  if (dustOn) {
    dctx = dust.getContext("2d");
    doc.classList.add("dust-on");
    sizeDust();
    var palette = ["244,228,193", "232,210,164", "191,217,207", "211,199,218"];
    window.addEventListener("pointermove", function (e) {
      if (lastPX === null) { lastPX = e.clientX; lastPY = e.clientY; return; }
      var dx = e.clientX - lastPX, dy = e.clientY - lastPY, dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < 6) return;
      var n = Math.min(3, Math.floor(dist / 14) + 1);
      for (var i = 0; i < n && parts.length < 90; i++) {
        parts.push({ x: e.clientX - dx * Math.random() * 0.6 + (Math.random() - .5) * 6, y: e.clientY - dy * Math.random() * 0.6 + (Math.random() - .5) * 6,
          vx: (Math.random() - .5) * 0.25, vy: Math.random() * 0.25 + 0.08, life: 0, max: 50 + Math.random() * 40,
          r: Math.random() * 1.4 + 0.5, c: palette[(Math.random() * palette.length) | 0], star: Math.random() < 0.18 });
      }
      lastPX = e.clientX; lastPY = e.clientY;
    }, { passive: true });
  }
  function drawDust() {
    if (!dctx) return;
    if (!parts.length && !dust._dirty) return;
    dctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    dust._dirty = parts.length > 0;
    for (var i = parts.length - 1; i >= 0; i--) {
      var p = parts[i];
      p.life++; p.x += p.vx; p.y += p.vy;
      var k = 1 - p.life / p.max;
      if (k <= 0) { parts.splice(i, 1); continue; }
      var a = Math.sin(k * Math.PI) * 0.85;
      dctx.fillStyle = "rgba(" + p.c + "," + a.toFixed(3) + ")";
      if (p.star) {
        var s = p.r * 3.2;
        dctx.beginPath();
        dctx.moveTo(p.x, p.y - s); dctx.quadraticCurveTo(p.x, p.y, p.x + s, p.y); dctx.quadraticCurveTo(p.x, p.y, p.x, p.y + s);
        dctx.quadraticCurveTo(p.x, p.y, p.x - s, p.y); dctx.quadraticCurveTo(p.x, p.y, p.x, p.y - s); dctx.fill();
      } else {
        dctx.beginPath(); dctx.arc(p.x, p.y, p.r, 0, 6.2832); dctx.fill();
      }
    }
  }

  /* ---------- Main loop ---------- */
  var running = true;
  document.addEventListener("visibilitychange", function () { running = !document.hidden; if (running) { lastNow = 0; requestAnimationFrame(loop); } });
  var lastNow = 0;
  function loop(now) {
    if (!running) return;
    var dt = lastNow ? Math.min(0.25, (now - lastNow) / 1000) : 0.016; lastNow = now;
    if (lenis) lenis.raf(now);
    drawnTarget = computeTarget();
    if (reduced) drawn = total; else drawn += (drawnTarget - drawn) * (1 - Math.exp(-dt / 0.2));
    applyThread(false);
    if (gl && heroVisible && !reduced) {
      updateStar();
      var frameGap = isSmall ? 33 : 0;
      if (now - lastDraw >= frameGap) { drawGL(now); lastDraw = now; }
    }
    drawDust();
    requestAnimationFrame(loop);
  }
  if (reduced) { buildThread(); if (gl) drawGL(performance.now()); }
  else requestAnimationFrame(loop);
})();
