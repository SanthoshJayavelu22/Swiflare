/*!
 * Swiflare Hero FX v1.0
 * Premium 3D flying-bird mascot, bird-synchronised services pill and subtle 3D ambience
 * for the existing hero section (section.banner-one) of swiflare.com.
 *
 * INSTALL — upload this file to /assets/js/ and add ONE line in index.html,
 * just before </body> (after the existing scripts):
 *
 *     <script src="assets/js/swiflare-hero-fx.js" defer></script>
 *
 * Nothing in the existing HTML or CSS is edited. Delete that line to switch it all off.
 *  - Real-time 3D bird (Three.js, lazy-loaded after the page has loaded)
 *  - 2D canvas bird on phones, low-power devices, or when WebGL is unavailable
 *  - Flight path is planned around the heading, paragraph, buttons and avatars
 *  - Pauses when the hero is off-screen or the tab is hidden
 *  - Honours prefers-reduced-motion (no bird / particles; simple text change only)
 *  Debug overlay: add ?sfxdebug to the URL.
 */
(function () {
  'use strict';
  if (window.SwiflareHeroFX && window.SwiflareHeroFX.alive) return;

  /* ------------------------------------------------------------------ config */
  var CONFIG = {
    services: [
      'Website Development',
      'Web App Development',
      'Mobile App Development',
      'SEO',
      'Social Media Management',
      'AI-Powered Solutions'
    ],
    threeUrl: 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js',
    wipeMs: 720,               // services text transition
    fallbackIntervalMs: 3800,  // pill rotation when the bird is not flying
    firstFlightDelay: 0.6      // seconds after start-up
  };

  var section = document.querySelector('section.banner-one');
  if (!section) return;

  var REDUCED = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  var DEBUG = /[?&]sfxdebug/.test(location.search) || window.SFX_DEBUG === true;
  var HOVER = !!(window.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches);
  var nav = navigator;
  var LOW_POWER = !!((nav.connection && nav.connection.saveData) ||
    (nav.deviceMemory && nav.deviceMemory <= 2) ||
    (nav.hardwareConcurrency && nav.hardwareConcurrency <= 2));

  /* ------------------------------------------------------------------- utils */
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  var lerp = function (a, b, t) { return a + (b - a) * t; };
  var rnd = function (a, b) { return a + Math.random() * (b - a); };
  var smooth = function (e0, e1, x) { var t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };
  var damp = function (a, b, k, dt) { return lerp(a, b, 1 - Math.exp(-k * dt)); };
  var mk = function (x, y, w, h) { return { x: x, y: y, w: w, h: h, r: x + w, b: y + h }; };
  function el(tag, cls, parent) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (parent) parent.appendChild(e);
    return e;
  }
  var cleanups = [];
  function on(t, ev, fn, opt) { t.addEventListener(ev, fn, opt); cleanups.push(function () { t.removeEventListener(ev, fn, opt); }); }

  var digitalEl = section.querySelector('.banner-one__big-title-one');
  var solutionEl = section.querySelector('.banner-one__big-title-two');
  var badge = section.querySelector('.banner-hero-dynamic-badge');

  /* --------------------------------------------------------------------- css */
  var css = [
    '.sfx-layer{position:absolute;left:0;top:0;width:100%;height:100%;z-index:-1;pointer-events:none;overflow:hidden}',
    '.sfx-blob{position:absolute;border-radius:50%;pointer-events:none;animation:sfx-blob var(--t,26s) ease-in-out infinite alternate}',
    '@keyframes sfx-blob{0%{transform:translate3d(0,0,0) scale(1)}100%{transform:translate3d(var(--dx,40px),var(--dy,24px),0) scale(1.12)}}',
    '.sfx-dot{position:absolute;border-radius:50%;background:#3E8BFF;opacity:0;box-shadow:0 0 6px rgba(62,139,255,.55);animation:sfx-dot var(--t,13s) linear var(--d,0s) infinite}',
    '@keyframes sfx-dot{0%{opacity:0;transform:translate3d(0,0,0)}20%{opacity:var(--o,.35)}80%{opacity:var(--o,.35)}100%{opacity:0;transform:translate3d(var(--dx,10px),var(--dy,-70px),0)}}',
    '.sfx-shape{position:absolute;left:0;top:0;pointer-events:none}',
    '.sfx-paused .sfx-blob,.sfx-paused .sfx-dot,.sfx-paused .banner-one__review-list{animation-play-state:paused!important}',
    '.sfx-fx{position:absolute;left:0;top:0;pointer-events:none;z-index:4}',
    '.sfx-bird{position:absolute;left:0;top:0;pointer-events:none;z-index:5;opacity:0;transition:opacity .2s linear;transform-origin:50% 50%}',
    '.sfx-bird.is-on{opacity:1}',
    /* oversized typography: depth + entrance (colour, font, size and position untouched) */
    '.sfx-on .banner-one__big-title-one,.sfx-on .banner-one__big-title-two{text-shadow:0 1px 0 rgba(255,255,255,.6),0 18px 36px rgba(6,27,99,.10),0 4px 10px rgba(6,27,99,.05)}',
    '.sfx-enter .banner-one__big-title-one{animation:sfx-rise 1.25s cubic-bezier(.22,1,.36,1) .05s both}',
    '.sfx-enter .banner-one__big-title-two{animation:sfx-rise 1.25s cubic-bezier(.22,1,.36,1) .3s both}',
    '@keyframes sfx-rise{from{opacity:0;translate:0 26px;filter:blur(6px)}to{opacity:1;translate:0 0;filter:blur(0)}}',
    /* CTA buttons: lift, shadow, press */
    '.sfx-motion .banner-one__text-box-one a{transition:transform .35s cubic-bezier(.2,.8,.2,1),box-shadow .35s ease,background-color .3s ease,color .3s ease,border-color .3s ease}',
    '.sfx-motion .banner-one__text-box-one a:hover{transform:translateY(-3px)}',
    '.sfx-motion .banner-one__text-box-one a:first-child:hover{box-shadow:0 14px 30px rgba(6,27,99,.28),0 4px 10px rgba(6,27,99,.12)}',
    '.sfx-motion .banner-one__text-box-one a:last-child:hover{box-shadow:0 12px 26px rgba(6,27,99,.10)}',
    '.sfx-motion .banner-one__text-box-one a:active{transform:translateY(-1px) scale(.97);transition-duration:.12s}',
    /* social proof: gentle float */
    '.sfx-motion .banner-one__review-list{animation:sfx-float 6s ease-in-out infinite}',
    '@keyframes sfx-float{0%,100%{translate:0 0}50%{translate:0 -6px}}',
    /* services pill: horizontal light-bar wipe (pill design untouched) */
    '.sfx-slider .sfx-item{opacity:0;transform:none!important;transition:none!important;clip-path:inset(0 100% 0 0)}',
    '.sfx-slider .sfx-item.is-active{opacity:1;clip-path:inset(0 0 0 0)}',
    '.sfx-wipebar{position:absolute;left:0;top:10%;height:80%;width:2px;margin-left:-1px;border-radius:2px;pointer-events:none;opacity:0;' +
      'background:linear-gradient(180deg,rgba(220,232,255,0),#fff 30%,#DCE8FF 55%,#3E8BFF 85%,rgba(62,139,255,0));' +
      'box-shadow:0 0 12px 2px rgba(62,139,255,.8),0 0 3px rgba(255,255,255,.9)}',
    '.sfx-glint{position:absolute;left:0;top:0;width:100%;height:100%;border-radius:inherit;overflow:hidden;pointer-events:none}',
    '.sfx-glint::after{content:"";position:absolute;top:-20%;bottom:-20%;width:26%;left:-40%;transform:skewX(-18deg);' +
      'background:linear-gradient(100deg,rgba(255,255,255,0),rgba(220,232,255,.20),rgba(255,255,255,0))}',
    '.sfx-glint.go::after{animation:sfx-glint .95s cubic-bezier(.4,0,.2,1)}',
    '@keyframes sfx-glint{to{left:125%}}',
    '.sfx-reduced .sfx-slider .sfx-item{transition:opacity .4s ease!important;clip-path:none}'
  ].join('\n');
  var styleEl = el('style', '', document.head);
  styleEl.id = 'sfx-style';
  styleEl.textContent = css;

  section.classList.add('sfx-on');
  if (REDUCED) section.classList.add('sfx-reduced');
  else {
    section.classList.add('sfx-motion');
    if (performance.now() < 2500 && (window.scrollY || 0) < 80) {
      section.classList.add('sfx-enter');
      setTimeout(function () { section.classList.remove('sfx-enter'); }, 2200);
    }
  }

  /* ------------------------------------------------------------ services pill */
  var Pill = (function () {
    var orig = badge && badge.querySelector('.hero-dynamic-text-slider');
    if (!orig) return { ok: false, last: 0, next: function () {}, fit: function () {}, destroy: function () {} };

    // Fresh slider node: the site's own setInterval keeps a reference to the old
    // (now detached) items, so it can no longer interfere with our timing.
    var slider = orig.cloneNode(false);
    slider.classList.add('sfx-slider');
    var items = CONFIG.services.map(function (txt, i) {
      var s = el('span', 'hero-dynamic-text sfx-item' + (i === 0 ? ' is-active' : ''), slider);
      s.textContent = txt;
      return s;
    });
    var bar = el('span', 'sfx-wipebar', slider);
    bar.setAttribute('aria-hidden', 'true');
    orig.parentNode.replaceChild(slider, orig);
    var glint = el('span', 'sfx-glint');
    glint.setAttribute('aria-hidden', 'true');
    badge.insertBefore(glint, badge.firstChild);

    var cur = 0, busy = false;
    var api = { ok: true, last: performance.now(), next: next, fit: fit, destroy: destroy };

    function textW(n) { var rg = document.createRange(); rg.selectNodeContents(n); return rg.getBoundingClientRect().width; }
    function fit() {
      var sw = slider.clientWidth;
      if (!sw) return;
      items.forEach(function (it) {
        it.style.fontSize = '';
        var tw = textW(it);
        if (tw > sw - 4) {
          var fs = parseFloat(getComputedStyle(it).fontSize);
          it.style.fontSize = Math.max(fs * 0.72, fs * (sw - 6) / tw).toFixed(2) + 'px';
        }
      });
    }
    function next() {
      if (busy) return false;
      var a = items[cur], ni = (cur + 1) % items.length, b = items[ni];
      api.last = performance.now();
      if (REDUCED || !a.animate) {
        a.classList.remove('is-active'); b.classList.add('is-active'); cur = ni;
        return true;
      }
      busy = true;
      var sw = slider.clientWidth;
      var span = Math.min(sw, Math.max(textW(a), textW(b)) + 14);
      var opts = { duration: CONFIG.wipeMs, easing: 'cubic-bezier(.65,0,.35,1)', fill: 'both' };
      b.classList.add('is-active');
      var A1 = b.animate([
        { clipPath: 'inset(0px ' + sw + 'px 0px 0px)', filter: 'brightness(1.9)' },
        { clipPath: 'inset(0px ' + (sw - span) + 'px 0px 0px)', filter: 'brightness(1)' }
      ], opts);
      var A2 = a.animate([
        { clipPath: 'inset(0px 0px 0px 0px)', opacity: 1 },
        { clipPath: 'inset(0px 0px 0px ' + span + 'px)', opacity: 0.55 }
      ], opts);
      var A3 = bar.animate([
        { transform: 'translateX(0px)', opacity: 0 },
        { transform: 'translateX(' + (span * 0.12) + 'px)', opacity: 1, offset: 0.12 },
        { transform: 'translateX(' + (span * 0.85) + 'px)', opacity: 1, offset: 0.85 },
        { transform: 'translateX(' + span + 'px)', opacity: 0 }
      ], opts);
      glint.classList.remove('go'); void glint.offsetWidth; glint.classList.add('go');
      A1.finished.then(function () {
        a.classList.remove('is-active');
        A1.cancel(); A2.cancel(); A3.cancel();
        cur = ni; busy = false;
      }).catch(function () { busy = false; });
      return true;
    }
    function destroy() {
      if (slider.parentNode) slider.parentNode.replaceChild(orig, slider);
      glint.remove();
    }
    return api;
  })();

  /* ------------------------------------------------------------------ layout */
  var L = null;
  function measure() {
    var S = section.getBoundingClientRect();
    var W = section.clientWidth, H = section.clientHeight;
    function R(r) { return mk(r.left - S.left, r.top - S.top, r.width, r.height); }
    function tRect(n) {
      if (!n) return null;
      var rg = document.createRange(); rg.selectNodeContents(n);
      var r = rg.getBoundingClientRect();
      return r.width ? R(r) : R(n.getBoundingClientRect());
    }
    function bRect(n) { return n ? R(n.getBoundingClientRect()) : null; }
    var q = function (s) { return section.querySelector(s); };
    var keep = [];
    function add(r) { if (r && r.w > 0 && r.h > 0) keep.push(r); }
    add(tRect(q('.banner-one__sub-title-box h1')));
    add(tRect(q('.banner-one__sub-title-box p')));
    add(tRect(q('.banner-one__text-box-one p')));
    Array.prototype.forEach.call(section.querySelectorAll('.banner-one__text-box-one a'), function (a) { add(bRect(a)); });
    add(bRect(q('.banner-one__review-list') || q('.banner-one__review-box')));
    var pill = bRect(badge);
    add(pill);
    var dig = tRect(digitalEl) || mk(W * 0.1, H * 0.25, W * 0.4, H * 0.3);
    var sol = tRect(solutionEl);
    var wing = W >= 1200 ? clamp(W * 0.065, 80, 110) : W >= 768 ? 74 : 50;   // bird wingspan in px
    var birdR = wing * 0.42;
    return {
      W: W, H: H, keep: keep, pill: pill || mk(W * 0.1, H * 0.7, W * 0.4, 60), dig: dig, sol: sol,
      wing: wing, birdR: birdR, clr: birdR * 0.85, mobile: W < 768,
      speed: clamp(W * 0.27, 170, 440)
    };
  }
  function clearOK(x, y, clr) {
    for (var i = 0; i < L.keep.length; i++) {
      var r = L.keep[i];
      var dx = Math.max(r.x - x, 0, x - r.r), dy = Math.max(r.y - y, 0, y - r.b);
      if (dx * dx + dy * dy < clr * clr) return false;
    }
    return true;
  }

  /* ------------------------------------------------- flight-path planner (A*) */
  function Heap() { this.k = []; this.p = []; }
  Heap.prototype.push = function (key, pr) {
    var k = this.k, p = this.p, i = k.length;
    k.push(key); p.push(pr);
    while (i > 0) { var pa = (i - 1) >> 1; if (p[pa] <= pr) break; k[i] = k[pa]; p[i] = p[pa]; i = pa; }
    k[i] = key; p[i] = pr;
  };
  Heap.prototype.pop = function () {
    var k = this.k, p = this.p, top = k[0], lk = k.pop(), lp = p.pop(), n = k.length;
    if (n) {
      var i = 0;
      for (;;) {
        var l = 2 * i + 1, r = l + 1, m = i, mp = lp;
        if (l < n && p[l] < mp) { m = l; mp = p[l]; }
        if (r < n && p[r] < mp) { m = r; mp = p[r]; }
        if (m === i) break;
        k[i] = k[m]; p[i] = p[m]; i = m;
      }
      k[i] = lk; p[i] = lp;
    }
    return top;
  };
  var DX = [1, -1, 0, 0, 1, 1, -1, -1], DY = [0, 0, 1, -1, 1, -1, 1, -1];

  function makePlanner() {
    var cell = L.mobile ? 10 : 14;
    var M = Math.ceil(L.wing * 1.6 + 40);
    var x0 = -M, y0 = -M;
    var cols = Math.ceil((L.W + 2 * M) / cell), rows = Math.ceil((L.H + 2 * M) / cell), N = cols * rows;
    var blocked = new Uint8Array(N), cost = new Float32Array(N);
    var pad = L.birdR + 8;
    for (var j = 0; j < rows; j++) {
      for (var i = 0; i < cols; i++) {
        var x = x0 + (i + 0.5) * cell, y = y0 + (j + 0.5) * cell, k = j * cols + i;
        cost[k] = (x >= 0 && x <= L.W && y >= 0 && y <= L.H) ? 1 : 3.5;
        for (var q = 0; q < L.keep.length; q++) {
          var r = L.keep[q];
          if (x > r.x - pad && x < r.r + pad && y > r.y - pad && y < r.b + pad) { blocked[k] = 1; break; }
        }
      }
    }
    var ci = function (x) { return clamp(Math.floor((x - x0) / cell), 0, cols - 1); };
    var cj = function (y) { return clamp(Math.floor((y - y0) / cell), 0, rows - 1); };
    var center = function (c) { return { x: x0 + (c % cols + 0.5) * cell, y: y0 + (((c / cols) | 0) + 0.5) * cell }; };
    function isBlocked(x, y) { return blocked[cj(y) * cols + ci(x)] === 1; }
    function snap(p) {
      var i = ci(p.x), j = cj(p.y);
      if (!blocked[j * cols + i]) return { x: p.x, y: p.y };
      for (var rr = 1; rr < 40; rr++) {
        var best = -1, bd = 1e9;
        for (var dj = -rr; dj <= rr; dj++) for (var di = -rr; di <= rr; di++) {
          if (Math.max(Math.abs(di), Math.abs(dj)) !== rr) continue;
          var a = i + di, b = j + dj;
          if (a < 0 || b < 0 || a >= cols || b >= rows || blocked[b * cols + a]) continue;
          var d = di * di + dj * dj;
          if (d < bd) { bd = d; best = b * cols + a; }
        }
        if (best >= 0) return center(best);
      }
      return null;
    }
    function los(a, b) {
      var dx = b.x - a.x, dy = b.y - a.y, n = Math.ceil(Math.hypot(dx, dy) / (cell * 0.4));
      for (var k = 0; k <= n; k++) { var t = n ? k / n : 0; if (isBlocked(a.x + dx * t, a.y + dy * t)) return false; }
      return true;
    }
    function astar(a, b) {
      var sa = snap(a), sb = snap(b);
      if (!sa || !sb) return null;
      var s = cj(sa.y) * cols + ci(sa.x), g = cj(sb.y) * cols + ci(sb.x);
      var G = new Float32Array(N).fill(Infinity), came = new Int32Array(N).fill(-1), closed = new Uint8Array(N);
      var gx = g % cols, gy = (g / cols) | 0;
      var h = new Heap(); G[s] = 0; h.push(s, 0);
      var found = s === g;
      while (h.k.length && !found) {
        var cur = h.pop();
        if (closed[cur]) continue;
        closed[cur] = 1;
        if (cur === g) { found = true; break; }
        var cx = cur % cols, cy = (cur / cols) | 0;
        for (var d = 0; d < 8; d++) {
          var ddx = DX[d], ddy = DY[d], nx = cx + ddx, ny = cy + ddy;
          if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
          var n = ny * cols + nx;
          if (blocked[n] || closed[n]) continue;
          if (ddx && ddy && (blocked[cy * cols + nx] || blocked[ny * cols + cx])) continue;
          var ng = G[cur] + (ddx && ddy ? 1.4142 : 1) * cost[n];
          if (ng < G[n]) {
            G[n] = ng; came[n] = cur;
            var ex = Math.abs(nx - gx), ey = Math.abs(ny - gy);
            h.push(n, ng + ex + ey - 0.5858 * Math.min(ex, ey));
          }
        }
      }
      if (!found) return null;
      var path = [];
      for (var c = g; c !== -1 && c !== s; c = came[c]) path.push(c);
      path.reverse();
      var pts = [sa];
      for (var z = 0; z < path.length - 1; z++) pts.push(center(path[z]));
      pts.push(sb);
      return pts;
    }
    function pull(pts) {
      if (pts.length < 3) return pts.slice();
      var out = [pts[0]], i = 0;
      while (i < pts.length - 1) {
        var j = pts.length - 1;
        while (j > i + 1 && !los(pts[i], pts[j])) j--;
        out.push(pts[j]); i = j;
      }
      return out;
    }
    // Route through waypoints; returns { pulled, dense } or null.
    function route(pts) {
      var pulled = [], dense = [];
      for (var k = 0; k < pts.length - 1; k++) {
        var seg = astar(pts[k], pts[k + 1]);
        if (!seg) return null;
        var p = pull(seg);
        if (pulled.length) { p.shift(); seg.shift(); }
        pulled = pulled.concat(p); dense = dense.concat(seg);
      }
      return { pulled: pulled, dense: dense };
    }
    return { route: route, isBlocked: isBlocked };
  }

  /* curves */
  function catmull(pts, step) {
    var n = pts.length;
    if (n < 2) return pts.slice();
    var P = [{ x: 2 * pts[0].x - pts[1].x, y: 2 * pts[0].y - pts[1].y }].concat(pts,
      [{ x: 2 * pts[n - 1].x - pts[n - 2].x, y: 2 * pts[n - 1].y - pts[n - 2].y }]);
    var out = [];
    var kd = function (a, b) { return Math.max(1e-3, Math.sqrt(Math.hypot(b.x - a.x, b.y - a.y))); };
    var mix = function (a, b, ta, tb, t) { var u = (tb - t) / (tb - ta), v = (t - ta) / (tb - ta); return { x: u * a.x + v * b.x, y: u * a.y + v * b.y }; };
    for (var i = 1; i < P.length - 2; i++) {
      var p0 = P[i - 1], p1 = P[i], p2 = P[i + 1], p3 = P[i + 2];
      var t0 = 0, t1 = t0 + kd(p0, p1), t2 = t1 + kd(p1, p2), t3 = t2 + kd(p2, p3);
      var m = Math.max(1, Math.ceil(Math.hypot(p2.x - p1.x, p2.y - p1.y) / step));
      for (var k = 0; k < m; k++) {
        var t = t1 + (t2 - t1) * k / m;
        var A1 = mix(p0, p1, t0, t1, t), A2 = mix(p1, p2, t1, t2, t), A3 = mix(p2, p3, t2, t3, t);
        var B1 = mix(A1, A2, t0, t2, t), B2 = mix(A2, A3, t1, t3, t);
        out.push(mix(B1, B2, t1, t2, t));
      }
    }
    out.push({ x: pts[n - 1].x, y: pts[n - 1].y });
    return out;
  }
  function chaikin(pts, it) {
    var p = pts;
    for (var k = 0; k < it; k++) {
      var o = [p[0]];
      for (var i = 0; i < p.length - 1; i++) {
        var a = p[i], b = p[i + 1];
        o.push({ x: a.x * 0.75 + b.x * 0.25, y: a.y * 0.75 + b.y * 0.25 }, { x: a.x * 0.25 + b.x * 0.75, y: a.y * 0.25 + b.y * 0.75 });
      }
      o.push(p[p.length - 1]);
      p = o;
    }
    return p;
  }
  function validPath(pts) {
    for (var i = 0; i < pts.length; i++) if (!clearOK(pts[i].x, pts[i].y, L.clr)) return false;
    return true;
  }
  function smoothLeg(r) {
    var c = catmull(r.pulled, 6);
    if (validPath(c)) return c;
    c = chaikin(r.dense, 3);
    return validPath(c) ? c : null;
  }

  /* the flourish loop next to the services pill */
  function chooseLoop() {
    var P = L.pill, clr = L.clr, R0 = clamp(L.wing * 0.42, 18, 40);
    var cands = [];
    [R0, R0 * 0.8].forEach(function (R) {
      var xMin = R + clr + 6, xMax = L.W - R - clr - 6;
      var add = function (x, y) { cands.push({ x: clamp(x, xMin, xMax), y: y, R: R }); };
      add(P.r - R * 0.4, P.y - clr - 6);              // above the right end of the pill
      add(P.r - R * 1.2, P.b + clr + 6 + 2 * R);      // below the right end
      add(P.x + P.w * 0.62, P.y - clr - 6);           // above the middle
      add(P.r + clr + R + 10, P.y + P.h / 2 + R);     // right of the pill
    });
    for (var i = 0; i < cands.length; i++) {
      var c = cands[i], R = c.R, cx = c.x, cy = c.y - R;
      var k = Math.max(L.wing * 0.6, R * 1.4);
      var pre = { x: c.x - k, y: c.y }, post = { x: c.x + k, y: c.y };
      if (c.y - 2 * R < clr || c.y > L.H - clr) continue;
      var ok = true;
      for (var a = 0; ok && a < 6.3; a += 0.2) ok = clearOK(cx + R * Math.sin(a), cy + R * Math.cos(a), clr);
      for (var t = 0; ok && t <= 1.0001; t += 0.1) ok = clearOK(lerp(pre.x, post.x, t), c.y, clr);
      if (ok) return { Lb: { x: c.x, y: c.y }, cx: cx, cy: cy, R: R, pre: pre, post: post };
    }
    return null;
  }

  var planner = null, loopSpec = null, trackCache = {};
  function buildTrack(variant) {
    if (trackCache[variant] !== undefined) return trackCache[variant];
    var res = null;
    try { res = buildTrackRaw(variant); } catch (e) { res = null; }
    trackCache[variant] = res;
    return res;
  }
  function buildTrackRaw(variant) {
    if (!loopSpec) return null;
    var D = L.dig, W = L.W, H = L.H, off = L.wing * 0.9 + 24;
    var entry, wps, goal;
    switch (variant) {
      case 0: entry = { x: -off, y: D.y - 10 }; wps = [{ x: D.x + D.w * 0.38, y: D.y + D.h * 0.45 }]; break;
      case 1: entry = { x: D.x + D.w * 0.2, y: -off }; wps = [{ x: D.x + D.w * 0.3, y: D.y + D.h * 0.72 }]; break;
      case 2: entry = { x: -off, y: H * 0.92 }; wps = []; break;
      default: entry = { x: -off, y: D.y + D.h * 0.5 };
        wps = [{ x: D.x + D.w * 0.45, y: D.y + D.h * 0.18 }, { x: D.x + D.w * 0.78, y: D.y + D.h * 0.62 }];
    }
    // drop waypoints that sit inside a no-fly zone or left of the entry
    wps = wps.filter(function (p) { return p.x > 0 && p.x < W && !planner.isBlocked(p.x, p.y); });
    if (L.mobile) goal = { x: W + off, y: loopSpec.Lb.y };
    else goal = { x: W + off, y: (variant % 2) ? H * 0.94 : H * 0.06 };

    var ra = planner.route([entry].concat(wps, [loopSpec.pre]));
    if (!ra) return null;
    ra.pulled.push(loopSpec.Lb); ra.dense.push(loopSpec.Lb);
    var A = smoothLeg(ra);
    if (!A) return null;

    var re = planner.route([loopSpec.post, goal]);
    if (!re) return null;
    re.pulled.unshift(loopSpec.Lb); re.dense.unshift(loopSpec.Lb);
    var E = smoothLeg(re);
    if (!E) return null;

    var lp = [], R = loopSpec.R, n = Math.ceil(2 * Math.PI * R / 4);
    for (var i = 0; i <= n; i++) {
      var a = (i / n) * Math.PI * 2;
      lp.push({ x: loopSpec.cx + R * Math.sin(a), y: loopSpec.cy + R * Math.cos(a) });
    }
    var pts = A.slice(0, -1).concat(lp.slice(0, -1), E);
    var cum = new Float32Array(pts.length), loopA = 0;
    for (var j = 1; j < pts.length; j++) {
      cum[j] = cum[j - 1] + Math.hypot(pts[j].x - pts[j - 1].x, pts[j].y - pts[j - 1].y);
      if (j === A.length - 1) loopA = cum[j];
    }
    var loopLen = 2 * Math.PI * R;
    return { pts: pts, cum: cum, len: cum[pts.length - 1], loopA: loopA, loopB: loopA + loopLen, evt: loopA + loopLen * 0.5 };
  }
  function posAt(tr, s) {
    var c = tr.cum, lo = 0, hi = c.length - 1;
    if (s <= 0) return tr.pts[0];
    if (s >= c[hi]) return tr.pts[hi];
    while (hi - lo > 1) { var mid = (lo + hi) >> 1; if (c[mid] < s) lo = mid; else hi = mid; }
    var t = (s - c[lo]) / ((c[hi] - c[lo]) || 1), a = tr.pts[lo], b = tr.pts[hi];
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
  }

  /* ------------------------------------------------------- ambient 3D layer */
  var layer = null, fx = null, fxCtx = null, fxDpr = 1, shapes = [];
  var POLY = (function () {
    var g = (1 + Math.sqrt(5)) / 2, ico = [];
    [[0, 1, g], [0, -1, g], [0, 1, -g], [0, -1, -g]].forEach(function (v) { ico.push(v, [v[1], v[2], v[0]], [v[2], v[0], v[1]]); });
    var cube = [];
    for (var i = 0; i < 8; i++) cube.push([(i & 1) ? 1 : -1, (i & 2) ? 1 : -1, (i & 4) ? 1 : -1]);
    return { oct: [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]], cube: cube, ico: ico };
  })();
  function polyData(v) {
    var len = Math.hypot(v[0][0], v[0][1], v[0][2]);
    var vs = v.map(function (p) { return [p[0] / len, p[1] / len, p[2] / len]; });
    var min = Infinity, e = [], i, j, d;
    for (i = 0; i < vs.length; i++) for (j = i + 1; j < vs.length; j++) { d = Math.hypot(vs[i][0] - vs[j][0], vs[i][1] - vs[j][1], vs[i][2] - vs[j][2]); if (d < min) min = d; }
    for (i = 0; i < vs.length; i++) for (j = i + 1; j < vs.length; j++) { d = Math.hypot(vs[i][0] - vs[j][0], vs[i][1] - vs[j][1], vs[i][2] - vs[j][2]); if (d < min * 1.01) e.push([i, j]); }
    return { v: vs, e: e };
  }
  function buildAmbient() {
    if (!layer) { layer = el('div', 'sfx-layer'); layer.setAttribute('aria-hidden', 'true'); section.insertBefore(layer, section.firstChild); }
    layer.innerHTML = '';
    shapes = [];
    var D = L.dig, P = L.pill, W = L.W, H = L.H, m = L.mobile ? 0.6 : 1;
    // soft blue ambient light
    [
      { x: D.x - 140 * m, y: D.y - 160 * m, s: 540 * m, c: 'rgba(62,139,255,.075)', dx: '60px', dy: '30px', t: '28s' },
      { x: W * 0.6, y: H * 0.18, s: 480 * m, c: 'rgba(220,232,255,.55)', dx: '-50px', dy: '40px', t: '34s' },
      { x: P.x + P.w * 0.35 - 190 * m, y: P.y - 150 * m, s: 400 * m, c: 'rgba(62,139,255,.06)', dx: '70px', dy: '-30px', t: '24s' }
    ].forEach(function (b) {
      var d = el('div', 'sfx-blob', layer);
      d.style.cssText = 'left:' + b.x + 'px;top:' + b.y + 'px;width:' + b.s + 'px;height:' + b.s + 'px;' +
        'background:radial-gradient(closest-side,' + b.c + ',rgba(255,255,255,0));--dx:' + b.dx + ';--dy:' + b.dy + ';--t:' + b.t;
    });
    // digital particles
    var n = L.mobile ? 10 : 22;
    for (var i = 0; i < n; i++) {
      var s = rnd(2, 3.6), dot = el('div', 'sfx-dot', layer);
      dot.style.cssText = 'left:' + rnd(0, W).toFixed(0) + 'px;top:' + rnd(H * 0.05, H * 0.98).toFixed(0) + 'px;width:' + s.toFixed(1) + 'px;height:' + s.toFixed(1) + 'px;' +
        '--o:' + rnd(0.18, 0.45).toFixed(2) + ';--t:' + rnd(10, 18).toFixed(1) + 's;--d:' + (-rnd(0, 18)).toFixed(1) + 's;--dx:' + rnd(-24, 24).toFixed(0) + 'px;--dy:' + (-rnd(40, 95)).toFixed(0) + 'px';
    }
    // small floating wireframe solids, placed in empty space only
    var S = L.mobile ? 34 : 50, kinds = ['oct', 'cube', 'ico'];
    var obs = L.keep.concat([L.dig, L.sol, L.pill].filter(Boolean));
    var cands = [];
    for (var y = S; y < H - S; y += 22) for (var x = S; x < W - S; x += 22) {
      var dmin = 1e9;
      for (var q = 0; q < obs.length; q++) {
        var r = obs[q], ddx = Math.max(r.x - x, 0, x - r.r), ddy = Math.max(r.y - y, 0, y - r.b);
        dmin = Math.min(dmin, Math.hypot(ddx, ddy));
      }
      if (dmin > S * 0.9) cands.push({ x: x, y: y, d: dmin });
    }
    var chosen = [];
    for (var k = 0; k < (L.mobile ? 2 : 3); k++) {
      var best = null, bs = -1;
      cands.forEach(function (c) {
        var sc = Math.min(c.d, 150) + Math.random() * 8;
        chosen.forEach(function (o) { sc = Math.min(sc, Math.hypot(c.x - o.x, c.y - o.y) * 0.45); });
        if (sc > bs) { bs = sc; best = c; }
      });
      if (!best || bs < S * 0.6) break;
      chosen.push(best);
    }
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    chosen.forEach(function (c, i) {
      var cv = el('canvas', 'sfx-shape', layer);
      cv.width = cv.height = Math.round(S * dpr);
      cv.style.width = cv.style.height = S + 'px';
      var pd = polyData(POLY[kinds[i % 3]]);
      shapes.push({ cv: cv, ctx: cv.getContext('2d'), S: S, dpr: dpr, x: c.x - S / 2, y: c.y - S / 2, v: pd.v, e: pd.e,
        sx: rnd(0.25, 0.45) * (Math.random() < 0.5 ? -1 : 1), sy: rnd(0.18, 0.35), ph: rnd(0, 6), depth: rnd(5, 12) });
    });
  }
  function drawShape(s, t) {
    var c = s.ctx, S = s.S;
    c.setTransform(s.dpr, 0, 0, s.dpr, 0, 0);
    c.clearRect(0, 0, S, S);
    var a = t * s.sx + s.ph, b = t * s.sy + s.ph * 0.5;
    var ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), R = S * 0.33;
    var P = s.v.map(function (p) {
      var x1 = p[0] * ca + p[2] * sa, z1 = -p[0] * sa + p[2] * ca;
      var y1 = p[1] * cb - z1 * sb, z2 = p[1] * sb + z1 * cb, k = 3 / (3 - z2);
      return [S / 2 + x1 * R * k, S / 2 + y1 * R * k, z2];
    });
    c.lineWidth = 1; c.lineCap = 'round';
    s.e.forEach(function (e) {
      var z = (P[e[0]][2] + P[e[1]][2]) / 2;
      c.strokeStyle = 'rgba(62,139,255,' + (0.16 + 0.34 * (z + 1) / 2).toFixed(3) + ')';
      c.beginPath(); c.moveTo(P[e[0]][0], P[e[0]][1]); c.lineTo(P[e[1]][0], P[e[1]][1]); c.stroke();
    });
    P.forEach(function (p) {
      c.fillStyle = 'rgba(6,27,99,' + (0.2 + 0.35 * (p[2] + 1) / 2).toFixed(3) + ')';
      c.beginPath(); c.arc(p[0], p[1], 1.3, 0, 6.2832); c.fill();
    });
  }

  /* ---------------------------------------------------- trail / sparks canvas */
  var trail = [], sparks = [], fxDirty = false;
  function sizeFx() {
    if (!fx) {
      fx = el('canvas', 'sfx-fx', section); fx.setAttribute('aria-hidden', 'true');
      fxCtx = fx.getContext('2d');
    }
    fxDpr = Math.min(window.devicePixelRatio || 1, 1.5);
    fx.width = Math.round(L.W * fxDpr); fx.height = Math.round(L.H * fxDpr);
    fx.style.width = L.W + 'px'; fx.style.height = L.H + 'px';
  }
  function burst(x, y) {
    for (var i = 0; i < 14; i++) {
      var a = rnd(0, 6.283), v = rnd(35, 110);
      sparks.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, life: rnd(0.5, 0.95), r: rnd(1, 2.4) });
    }
  }
  function drawFx(dt, now) {
    var need = trail.length > 1 || sparks.length || (bird && bird.kind === '2d' && F.mode === 'fly') || DEBUG;
    if (!need && !fxDirty) return;
    var c = fxCtx, k;
    c.setTransform(fxDpr, 0, 0, fxDpr, 0, 0);
    c.clearRect(0, 0, L.W, L.H);
    fxDirty = need;
    var life = 0.6, sc = L.wing / 90;
    while (trail.length && now - trail[0].t > life) trail.shift();
    if (trail.length > 1) {
      c.lineCap = 'round'; c.lineJoin = 'round';
      for (var pass = 0; pass < 2; pass++) {
        for (var i = 1; i < trail.length; i++) {
          var p = trail[i - 1], q = trail[i];
          k = 1 - (now - q.t) / life;
          if (k <= 0) continue;
          c.strokeStyle = pass ? 'rgba(62,139,255,' + (0.42 * k * k).toFixed(3) + ')' : 'rgba(62,139,255,' + (0.07 * k).toFixed(3) + ')';
          c.lineWidth = (pass ? 2.4 : 9) * k * sc;
          c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(q.x, q.y); c.stroke();
        }
      }
    }
    for (var j = sparks.length - 1; j >= 0; j--) {
      var s = sparks[j];
      s.t += dt;
      if (s.t >= s.life) { sparks.splice(j, 1); continue; }
      s.x += s.vx * dt; s.y += s.vy * dt; s.vx *= 0.96; s.vy = s.vy * 0.96 + 12 * dt;
      k = 1 - s.t / s.life;
      c.fillStyle = 'rgba(' + (j % 3 ? '62,139,255' : '220,232,255') + ',' + (0.75 * k).toFixed(3) + ')';
      c.beginPath(); c.arc(s.x, s.y, s.r * (0.6 + 0.4 * k), 0, 6.2832); c.fill();
    }
    if (bird && bird.kind === '2d' && F.mode === 'fly') drawBird2D(c, F);
    if (DEBUG) drawDebug(c);
  }
  function drawDebug(c) {
    c.save();
    c.strokeStyle = 'rgba(255,0,60,.7)'; c.lineWidth = 1;
    L.keep.forEach(function (r) { c.strokeRect(r.x, r.y, r.w, r.h); c.strokeRect(r.x - L.clr, r.y - L.clr, r.w + 2 * L.clr, r.h + 2 * L.clr); });
    if (F.track) {
      c.strokeStyle = 'rgba(0,160,90,.8)'; c.beginPath();
      F.track.pts.forEach(function (p, i) { if (i) c.lineTo(p.x, p.y); else c.moveTo(p.x, p.y); });
      c.stroke();
    }
    c.restore();
  }

  /* ------------------------------------------------------------- 2D bird */
  function drawBird2D(c, f) {
    var Lw = L.wing * f.scale;
    c.save();
    c.translate(f.x, f.y);
    c.rotate(f.heading);
    var span = Lw * 0.5, flap = Math.sin(f.phase) * f.amp, kk = Math.cos(flap * 1.15);
    var sweep = -Math.sin(f.phase - 0.6) * f.amp * 0.08 * Lw;
    c.shadowColor = 'rgba(62,139,255,.35)'; c.shadowBlur = 8;
    [-1, 1].forEach(function (side) {
      var tip = side * span * (0.25 + 0.75 * kk);
      var g = c.createLinearGradient(0, 0, 0, tip);
      g.addColorStop(0, '#0B2A8A'); g.addColorStop(1, '#3E8BFF');
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(Lw * 0.10, side * Lw * 0.04);
      c.bezierCurveTo(Lw * 0.13, tip * 0.45, Lw * 0.03 + sweep, tip * 0.9, -Lw * 0.12 + sweep, tip);
      c.bezierCurveTo(-Lw * 0.10 + sweep, tip * 0.7, -Lw * 0.17, tip * 0.35, -Lw * 0.10, side * Lw * 0.05);
      c.closePath(); c.fill();
      c.shadowBlur = 0;
      c.strokeStyle = 'rgba(220,232,255,.6)'; c.lineWidth = Math.max(0.8, Lw * 0.012);
      c.beginPath();
      c.moveTo(Lw * 0.10, side * Lw * 0.04);
      c.bezierCurveTo(Lw * 0.13, tip * 0.45, Lw * 0.03 + sweep, tip * 0.9, -Lw * 0.12 + sweep, tip);
      c.stroke();
    });
    c.fillStyle = '#0A2378';
    c.beginPath(); c.moveTo(-Lw * 0.2, 0); c.lineTo(-Lw * 0.42, -Lw * 0.09); c.lineTo(-Lw * 0.34, 0); c.lineTo(-Lw * 0.42, Lw * 0.09); c.closePath(); c.fill();
    var bg = c.createLinearGradient(0, -Lw * 0.09, 0, Lw * 0.09);
    bg.addColorStop(0, '#6FA9FF'); bg.addColorStop(0.45, '#3E8BFF'); bg.addColorStop(1, '#061B63');
    c.fillStyle = bg;
    c.beginPath(); c.ellipse(0, 0, Lw * 0.27, Lw * 0.085, 0, 0, 6.2832); c.fill();
    c.beginPath(); c.ellipse(Lw * 0.25, 0, Lw * 0.075, Lw * 0.068, 0, 0, 6.2832); c.fill();
    c.fillStyle = '#DCE8FF';
    c.beginPath(); c.moveTo(Lw * 0.31, -Lw * 0.018); c.lineTo(Lw * 0.39, 0); c.lineTo(Lw * 0.31, Lw * 0.018); c.closePath(); c.fill();
    c.fillStyle = 'rgba(255,255,255,.55)';
    c.beginPath(); c.ellipse(Lw * 0.05, -Lw * 0.035, Lw * 0.14, Lw * 0.018, -0.05, 0, 6.2832); c.fill();
    c.restore();
  }
  var Bird2D = { kind: '2d', show: function () {}, draw: function () {}, resize: function () {}, destroy: function () {} };

  /* ------------------------------------------------------------- 3D bird */
  function hasWebGL() {
    try { var c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; }
  }
  function createBird3D() {
    return import(/* webpackIgnore: true */ CONFIG.threeUrl).then(function (T) {
      var canvas = el('canvas', 'sfx-bird');
      canvas.setAttribute('aria-hidden', 'true');
      var renderer;
      try { renderer = new T.WebGLRenderer({ canvas: canvas, alpha: true, antialias: true, powerPreference: 'low-power' }); }
      catch (e) { return null; }
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setClearColor(0x000000, 0);
      renderer.outputColorSpace = T.SRGBColorSpace;
      renderer.toneMapping = T.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 0.92;
      var scene = new T.Scene();
      var cam = new T.PerspectiveCamera(26, 1, 0.1, 100);

      // in-code studio environment for glossy reflections (no texture downloads)
      var pm = new T.PMREMGenerator(renderer), env = new T.Scene();
      var sky = new T.SphereGeometry(20, 32, 16), colors = [];
      var cTop = new T.Color('#ffffff'), cMid = new T.Color('#DCE8FF'), cBot = new T.Color('#061B63'), tmp = new T.Color();
      var sp = sky.attributes.position;
      for (var i = 0; i < sp.count; i++) {
        var yy = sp.getY(i) / 20;
        if (yy > 0) tmp.copy(cMid).lerp(cTop, Math.pow(yy, 0.6)); else tmp.copy(cMid).lerp(cBot, Math.pow(-yy, 0.5));
        colors.push(tmp.r, tmp.g, tmp.b);
      }
      sky.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
      env.add(new T.Mesh(sky, new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide })));
      var softbox = function (w, h, x, y, z, col, k) {
        var m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(col).multiplyScalar(k), side: T.DoubleSide }));
        m.position.set(x, y, z); m.lookAt(0, 0, 0); env.add(m);
      };
      softbox(14, 6, 0, 14, 6, '#ffffff', 3.2);
      softbox(6, 10, -14, 2, -4, '#3E8BFF', 2.4);
      softbox(6, 6, 12, 3, 10, '#DCE8FF', 1.6);
      scene.environment = pm.fromScene(env, 0.03).texture;
      pm.dispose();

      scene.add(new T.HemisphereLight(0xDCE8FF, 0x061B63, 0.6));
      var key = new T.DirectionalLight(0xffffff, 1.6); key.position.set(2, 5, 6); scene.add(key);
      var rim = new T.DirectionalLight(0x3E8BFF, 2.2); rim.position.set(-4, 1.5, -5); scene.add(rim);

      var royal = new T.Color('#061B63'), elec = new T.Color('#3E8BFF'), soft = new T.Color('#DCE8FF');
      function paint(geo, fn) {
        var p = geo.attributes.position, arr = new Float32Array(p.count * 3), c = new T.Color();
        for (var i = 0; i < p.count; i++) { fn(c, p.getX(i), p.getY(i), p.getZ(i)); arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
        geo.setAttribute('color', new T.BufferAttribute(arr, 3));
        return geo;
      }
      var mat = new T.MeshPhysicalMaterial({ vertexColors: true, metalness: 0.45, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 0.95 });

      // body (forward = +X, up = +Y, left = +Z)
      var prof = [[0, -0.62], [0.045, -0.57], [0.1, -0.45], [0.16, -0.25], [0.2, -0.04], [0.2, 0.12], [0.175, 0.26], [0.152, 0.35],
        [0.158, 0.42], [0.14, 0.5], [0.095, 0.575], [0.035, 0.62], [0, 0.632]].map(function (p) { return new T.Vector2(p[0], p[1]); });
      var bodyG = new T.LatheGeometry(prof, 40);
      bodyG.rotateZ(-Math.PI / 2);
      bodyG.scale(1, 0.95, 0.88);
      paint(bodyG, function (c, x, y) {
        c.copy(royal).lerp(elec, smooth(-0.16, 0.14, y + 0.05 * x));
        if (y > 0.08) c.lerp(soft, smooth(0.1, 0.19, y) * 0.25);
      });
      var beakG = new T.ConeGeometry(0.038, 0.17, 16);
      beakG.rotateZ(-Math.PI / 2); beakG.translate(0.69, -0.005, 0);
      paint(beakG, function (c) { c.copy(soft); });

      var bird = new T.Group();
      scene.add(bird);
      bird.add(new T.Mesh(bodyG, mat), new T.Mesh(beakG, mat));
      var eyeMat = new T.MeshBasicMaterial({ color: new T.Color('#DCE8FF').multiplyScalar(1.5), toneMapped: false });
      [1, -1].forEach(function (s) {
        var e = new T.Mesh(new T.SphereGeometry(0.024, 12, 8), eyeMat);
        e.position.set(0.5, 0.05, 0.105 * s); bird.add(e);
      });

      // wings: shapes drawn as (chord, span) then laid flat (span -> +Z)
      var ext = { depth: 0.014, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.008, bevelSegments: 2, curveSegments: 14 };
      function flat(shape) { var g = new T.ExtrudeGeometry(shape, ext); g.rotateX(Math.PI / 2); g.translate(0, 0.007, 0); return g; }
      var inS = new T.Shape();
      inS.moveTo(0.15, 0); inS.quadraticCurveTo(0.19, 0.26, 0.12, 0.52); inS.lineTo(-0.15, 0.52);
      inS.quadraticCurveTo(-0.22, 0.26, -0.24, 0); inS.closePath();
      var outS = new T.Shape();
      outS.moveTo(0.12, 0); outS.bezierCurveTo(0.14, 0.24, 0.06, 0.5, -0.14, 0.74);
      [[-0.21, 0.62], [-0.17, 0.58], [-0.23, 0.47], [-0.18, 0.43], [-0.22, 0.31], [-0.17, 0.28], [-0.2, 0.15], [-0.15, 0]]
        .forEach(function (p) { outS.lineTo(p[0], p[1]); });
      outS.closePath();
      var innerG = paint(flat(inS), function (c, x, y, z) {
        c.copy(royal).lerp(elec, 0.35 + 0.4 * clamp(z / 0.52, 0, 1));
        c.lerp(soft, 0.12 * smooth(0.06, 0.16, x));
      });
      var outerG = paint(flat(outS), function (c, x, y, z) {
        c.copy(royal).lerp(elec, 0.6 + 0.4 * clamp(z / 0.74, 0, 1));
        c.lerp(soft, 0.1 * smooth(0.5, 0.74, z) + 0.1 * smooth(0.04, 0.12, x));
      });
      var tailS = new T.Shape();
      tailS.moveTo(0, -0.07); tailS.lineTo(-0.36, -0.16); tailS.lineTo(-0.27, 0); tailS.lineTo(-0.36, 0.16); tailS.lineTo(0, 0.07); tailS.closePath();
      var tailG = paint(flat(tailS), function (c, x) { c.copy(royal).lerp(elec, 0.25 + 0.3 * clamp(-x / 0.36, 0, 1)); });
      var tail = new T.Mesh(tailG, mat);
      tail.position.set(-0.5, 0.03, 0);
      bird.add(tail);

      var glowMat = new T.MeshBasicMaterial({ color: new T.Color('#7FB2FF').multiplyScalar(1.4), toneMapped: false, transparent: true, opacity: 0.9 });
      function edge(pts) {
        return new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(function (p) { return new T.Vector3(p[0], 0.017, p[1]); })), 24, 0.0055, 6), glowMat);
      }
      var wings = [1, -1].map(function (sign) {
        var shoulder = new T.Group(); shoulder.position.set(0.06, 0.07, 0.11 * sign);
        var holder = new T.Group(); if (sign < 0) holder.scale.z = -1; shoulder.add(holder);
        holder.add(new T.Mesh(innerG, mat), edge([[0.15, 0], [0.175, 0.2], [0.16, 0.38], [0.12, 0.52]]));
        var elbow = new T.Group(); elbow.position.set(0, 0, 0.5); holder.add(elbow);
        elbow.add(new T.Mesh(outerG, mat), edge([[0.12, 0], [0.12, 0.2], [0.07, 0.42], [-0.02, 0.6], [-0.14, 0.74]]));
        bird.add(shoulder);
        return { shoulder: shoulder, elbow: elbow, sign: sign };
      });

      var size = 100;
      function resize() {
        size = Math.ceil(L.wing * 1.9);
        renderer.setSize(size, size, false);
        canvas.style.width = canvas.style.height = size + 'px';
        var Hv = size * 2.74 / L.wing;
        cam.position.set(0, 0, (Hv / 2) / Math.tan(13 * Math.PI / 180));
        cam.lookAt(0, 0, 0); cam.updateProjectionMatrix();
      }

      var f = new T.Vector3(), up = new T.Vector3(0, 1, 0), upT = new T.Vector3(), side = new T.Vector3(), M4 = new T.Matrix4(), qT = new T.Quaternion();
      var UP0 = new T.Vector3(0, 1, 1.35).normalize(), roll = 0, inited = false;
      function orient(st, dt) {
        f.set(st.vx, -st.vy, 0);
        if (f.lengthSq() < 1e-6) f.set(1, 0, 0);
        f.normalize();
        up.addScaledVector(f, -up.dot(f));                          // parallel transport (true loops)
        if (up.lengthSq() < 1e-6) up.copy(UP0).addScaledVector(f, -UP0.dot(f));
        up.normalize();
        if (!st.inLoop) {                                           // settle back to a 3/4 top view
          upT.copy(UP0).addScaledVector(f, -UP0.dot(f));
          if (upT.lengthSq() > 1e-6) up.lerp(upT.normalize(), 1 - Math.exp(-dt * 5)).normalize();
        }
        roll = damp(roll, st.inLoop ? 0 : clamp(st.turn * 0.32, -0.75, 0.75), 6, dt);
        side.crossVectors(f, up).normalize();
        upT.copy(up).multiplyScalar(Math.cos(roll)).addScaledVector(side, -Math.sin(roll));
        side.crossVectors(f, upT).normalize();
        M4.makeBasis(f, upT, side);
        qT.setFromRotationMatrix(M4);
        if (!inited) { bird.quaternion.copy(qT); inited = true; }
        else bird.quaternion.slerp(qT, 1 - Math.exp(-dt * 14));
      }
      var api = {
        kind: '3d', canvas: canvas,
        show: function (v) { canvas.classList.toggle('is-on', !!v); if (!v) inited = false; },
        resize: resize,
        draw: function (st, dt) {
          var bob = -Math.cos(st.phase) * st.amp * L.wing * 0.03;
          canvas.style.transform = 'translate3d(' + (st.x - size / 2).toFixed(1) + 'px,' + (st.y - size / 2 + bob).toFixed(1) + 'px,0) scale(' + st.scale.toFixed(3) + ')';
          orient(st, dt);
          var lift = Math.sin(st.phase) * st.amp * 0.95 + 0.08, elb = Math.sin(st.phase - 0.75) * st.amp * 0.5 + 0.04;
          wings.forEach(function (w) {
            w.shoulder.rotation.x = -w.sign * lift;
            w.elbow.rotation.x = -elb;
            w.shoulder.rotation.y = w.sign * Math.cos(st.phase) * st.amp * 0.08;
          });
          tail.rotation.z = Math.sin(st.phase + 1.2) * st.amp * 0.05;
          renderer.render(scene, cam);
        },
        destroy: function () {
          renderer.dispose();
          scene.traverse(function (o) { if (o.geometry) o.geometry.dispose(); });
          canvas.remove();
        }
      };
      section.appendChild(canvas);
      resize();
      return api;
    });
  }

  /* ---------------------------------------------------------- flight control */
  var bird = null;
  var F = { mode: 'off', wait: CONFIG.firstFlightDelay, variant: 0, track: null, s: 0, fired: false, x: -999, y: -999,
    vx: 1, vy: 0, heading: 0, prevH: null, turn: 0, phase: 0, amp: 0.6, scale: 1, inLoop: false };

  function startCycle() {
    var tr = null, v = F.variant;
    for (var k = 0; k < 4 && !tr; k++) { v = (F.variant + k) % 4; tr = buildTrack(v); }
    if (!tr) { F.mode = 'off'; bird && bird.show(false); return; }
    F.variant = (v + 1) % 4;
    F.track = tr; F.s = 0; F.fired = false; F.mode = 'fly'; F.prevH = null; F.turn = 0;
    trail.length = 0;
  }
  function stepFlight(dt, now) {
    if (!bird || F.mode === 'off') return;
    if (F.mode === 'wait') { F.wait -= dt; if (F.wait <= 0) startCycle(); return; }
    var tr = F.track;
    var p1 = posAt(tr, Math.max(0, F.s - 3)), p2 = posAt(tr, Math.min(tr.len, F.s + 3));
    var vx = p2.x - p1.x, vy = p2.y - p1.y, vl = Math.hypot(vx, vy) || 1;
    vx /= vl; vy /= vl;
    var inLoop = F.s >= tr.loopA && F.s <= tr.loopB;
    F.s += L.speed * (inLoop ? 0.8 : 1) * (1 + 0.18 * vy) * dt;
    var p = posAt(tr, F.s);
    if (!F.fired && F.s >= tr.evt) { F.fired = true; Pill.next(); burst(p.x, p.y); }
    if (F.s >= tr.len) { F.mode = 'wait'; F.wait = rnd(0.5, 0.9); bird.show(false); return; }
    var h = Math.atan2(vy, vx);
    if (F.prevH === null) F.prevH = h;
    var dh = Math.atan2(Math.sin(h - F.prevH), Math.cos(h - F.prevH));
    F.prevH = h;
    F.turn = damp(F.turn, dh / Math.max(dt, 1e-3), 6, dt);
    var climb = -vy;
    var target = inLoop ? 1 : clamp(0.5 + climb * 0.55 + Math.abs(F.turn) * 0.05, 0.15, 1);
    if (!inLoop && climb < -0.3) target *= 0.5;                      // glide on descents
    F.amp = damp(F.amp, target, 2.5, dt);
    F.phase += dt * Math.PI * 2 * (2.1 + F.amp * 1.4);
    var lp = inLoop ? (F.s - tr.loopA) / (tr.loopB - tr.loopA) : 0;
    F.scale = inLoop ? 1 + 0.12 * Math.sin(Math.PI * lp) : 1 + 0.035 * Math.sin(F.s * 0.006);
    F.x = p.x; F.y = p.y; F.vx = vx; F.vy = vy; F.heading = h; F.inLoop = inLoop;
    trail.push({ x: p.x - vx * L.wing * 0.28, y: p.y - vy * L.wing * 0.28, t: now });
    if (Math.random() < dt * 9) sparks.push({ x: p.x - vx * L.wing * 0.3 + rnd(-4, 4), y: p.y - vy * L.wing * 0.3 + rnd(-4, 4), vx: -vx * 20, vy: -vy * 20 + 8, t: 0, life: rnd(0.5, 0.9), r: rnd(0.8, 1.6) });
    bird.show(true);
    bird.draw(F, dt);
  }

  /* --------------------------------------------------------------- main loop */
  var rafId = 0, running = false, lastT = 0, clock = 0, shapeAcc = 0, inView = true;
  var mx = 0, my = 0, tmx = 0, tmy = 0;
  var api = { alive: true, version: '1.0', destroy: destroy, state: F,
    get layout() { return L; }, get bird() { return bird; }, next: function () { Pill.next(); } };
  window.SwiflareHeroFX = api;

  function tick(dt, now) {
    clock += dt;
    mx = damp(mx, tmx, 3, dt); my = damp(my, tmy, 3, dt);
    if (digitalEl) digitalEl.style.transform = 'translate3d(' + (mx * 10).toFixed(2) + 'px,' + (Math.sin(clock * 0.9) * 3 + my * 6).toFixed(2) + 'px,0)';
    if (solutionEl) solutionEl.style.transform = 'translate3d(' + (-mx * 8).toFixed(2) + 'px,' + (Math.sin(clock * 0.8 + 1.7) * 3 - my * 5).toFixed(2) + 'px,0)';
    shapeAcc += dt;
    if (shapeAcc >= 1 / 30) {
      shapeAcc = 0;
      shapes.forEach(function (s, i) {
        drawShape(s, clock);
        s.cv.style.transform = 'translate3d(' + (s.x + mx * s.depth).toFixed(1) + 'px,' + (s.y + Math.sin(clock * 0.7 + i * 2) * 5 + my * s.depth).toFixed(1) + 'px,0)';
      });
    }
    if (L) {
      stepFlight(dt, now);
      drawFx(dt, now);
    }
    var flying = bird && F.mode !== 'off';
    if (Pill.ok && performance.now() - Pill.last > (flying ? 14000 : CONFIG.fallbackIntervalMs)) Pill.next();
  }
  function frame(t) {
    rafId = 0;
    if (!inView || document.hidden) { running = false; return; }
    rafId = requestAnimationFrame(frame);
    var dt = Math.min(0.1, (t - lastT) / 1000 || 0.016);
    lastT = t;
    tick(dt, t / 1000);
  }
  function wake() {
    var active = inView && !document.hidden;
    section.classList.toggle('sfx-paused', !active);
    if (!REDUCED && active && !running) { running = true; lastT = performance.now(); rafId = requestAnimationFrame(frame); }
  }

  /* ---------------------------------------------------------------- relayout */
  var lastSize = '';
  function relayout(force) {
    var key = section.clientWidth + 'x' + section.clientHeight;
    if (!force && key === lastSize) return;
    lastSize = key;
    L = measure();
    Pill.fit();
    if (REDUCED) return;
    planner = makePlanner();
    loopSpec = chooseLoop();
    trackCache = {};
    buildAmbient();
    sizeFx();
    fxDirty = true;
    trail.length = 0;
    if (bird) {
      bird.resize();
      bird.show(false);
      if (F.mode !== 'off' || loopSpec) { F.mode = 'wait'; F.wait = Math.max(F.wait, 0.4); }
    }
  }

  /* -------------------------------------------------------------------- boot */
  var fallbackTimer = 0, io = null, ro = null, resizeT = 0;
  function boot() {
    if (!api.alive) return;
    relayout(true);
    if (REDUCED) {
      fallbackTimer = setInterval(function () { if (!document.hidden && inView) Pill.next(); }, CONFIG.fallbackIntervalMs);
    } else {
      var use3D = !LOW_POWER && L.W >= 768 && hasWebGL();
      var ready = function (b) {
        if (!api.alive) { if (b && b.destroy) b.destroy(); return; }
        bird = b || Bird2D;
        F.mode = loopSpec ? 'wait' : 'off';
      };
      if (use3D) {
        var done = false;
        var to = setTimeout(function () { if (!done) { done = true; ready(Bird2D); } }, 6000);
        createBird3D().then(function (b) { if (done) { if (b) b.destroy(); return; } done = true; clearTimeout(to); ready(b); })
          .catch(function () { if (!done) { done = true; clearTimeout(to); ready(Bird2D); } });
      } else ready(Bird2D);
      if (HOVER) {
        on(window, 'pointermove', function (e) {
          var r = section.getBoundingClientRect();
          tmx = clamp((e.clientX - (r.left + r.width / 2)) / (r.width / 2), -1, 1);
          tmy = clamp((e.clientY - (r.top + r.height / 2)) / (r.height / 2), -1, 1);
        }, { passive: true });
      }
    }
    if ('IntersectionObserver' in window) {
      io = new IntersectionObserver(function (en) { inView = en[0].isIntersecting; wake(); }, { threshold: 0 });
      io.observe(section);
    }
    on(document, 'visibilitychange', wake);
    if ('ResizeObserver' in window) {
      ro = new ResizeObserver(function () { clearTimeout(resizeT); resizeT = setTimeout(function () { relayout(false); }, 200); });
      ro.observe(section);
    } else on(window, 'resize', function () { clearTimeout(resizeT); resizeT = setTimeout(function () { relayout(false); }, 200); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (api.alive) relayout(true); });
    wake();
  }
  function destroy() {
    api.alive = false;
    cancelAnimationFrame(rafId); running = false;
    clearInterval(fallbackTimer); clearTimeout(resizeT);
    cleanups.forEach(function (f) { f(); });
    if (io) io.disconnect();
    if (ro) ro.disconnect();
    if (bird && bird.destroy) bird.destroy();
    [layer, fx].forEach(function (n) { if (n) n.remove(); });
    Pill.destroy();
    styleEl.remove();
    section.classList.remove('sfx-on', 'sfx-motion', 'sfx-enter', 'sfx-paused', 'sfx-reduced');
    [digitalEl, solutionEl].forEach(function (e) { if (e) e.style.transform = ''; });
    window.SwiflareHeroFX = null;
  }

  function whenIdle(fn) {
    if (window.requestIdleCallback) requestIdleCallback(fn, { timeout: 1200 }); else setTimeout(fn, 200);
  }
  if (document.readyState === 'complete') whenIdle(boot);
  else window.addEventListener('load', function () { whenIdle(boot); }, { once: true });
})();
