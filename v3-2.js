// Burst illustration: thin lines fanning up from a point below the frame, a dot at each tip
(function () {
  var cv = document.querySelector('canvas.burst'); if (!cv || !cv.getContext) return;
  var ctx = cv.getContext('2d'), W = 0, H = 0, dpr = 1, lines = [], running = false, t0 = performance.now();
  var still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function build() {
    lines = [];
    var n = W < 600 ? 200 : 380;
    for (var i = 0; i < n; i++) {
      // angle measured from straight up; spread wider at the base of the fan
      var u = (i + Math.random()) / n * 2 - 1, a = u * 1.42;            // evenly spread, with a little jitter
      var reach = 1 - Math.pow(Math.abs(u), 2.2) * 0.5;               // shorter towards the sides
      lines.push({
        a: a,
        len: rnd(0.62, 1) * reach,
        w: rnd(0.4, 0.9),
        tone: rnd(0.25, 0.85),
        dot: rnd(0.8, 1.7),
        ph: rnd(0, Math.PI * 2),
        sp: rnd(0.25, 0.6),
        pulse: Math.random() < 0.18 ? rnd(0, 1) : -1
      });
    }
  }
  function size() {
    var r = cv.getBoundingClientRect(); dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = r.width; H = r.height; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    build(); draw(performance.now());
  }
  function draw(now) {
    var t = (now - t0) / 1000;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    var ox = W / 2, oy = H + H * 0.12, R = H * 1.02, SX = Math.min(1.9, (W * (W < 600 ? 0.62 : 0.5)) / R);
    for (var i = 0; i < lines.length; i++) {
      var L = lines[i];
      var k = still ? 1 : 0.9 + 0.1 * Math.sin(t * L.sp + L.ph);
      var len = R * L.len * k;
      var x = ox + Math.sin(L.a) * len * SX, y = oy - Math.cos(L.a) * len;
      var g = ctx.createLinearGradient(ox, oy, x, y);
      g.addColorStop(0, 'rgba(27,26,27,0)');
      g.addColorStop(0.35, 'rgba(27,26,27,' + (0.05 * L.tone) + ')');
      g.addColorStop(1, 'rgba(27,26,27,' + (0.45 * L.tone) + ')');
      ctx.strokeStyle = g; ctx.lineWidth = L.w;
      ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(x, y); ctx.stroke();
      ctx.fillStyle = 'rgba(27,26,27,' + (0.3 + 0.55 * L.tone) + ')';
      ctx.beginPath(); ctx.arc(x, y, L.dot, 0, Math.PI * 2); ctx.fill();
      if (L.pulse >= 0 && !still) {                                    // a bright bead travelling out along some lines
        var p = (t * 0.18 + L.pulse) % 1, pe = p * p;
        var px = ox + Math.sin(L.a) * len * SX * (0.35 + 0.65 * pe), py = oy - Math.cos(L.a) * len * (0.35 + 0.65 * pe);
        ctx.fillStyle = 'rgba(27,26,27,' + (0.7 * Math.sin(p * Math.PI)) + ')';
        ctx.beginPath(); ctx.arc(px, py, 1.4, 0, Math.PI * 2); ctx.fill();
      }
    }
  }
  function loop(now) { if (!running) return; draw(now); requestAnimationFrame(loop); }
  size();
  window.addEventListener('resize', function () { clearTimeout(size.t); size.t = setTimeout(size, 120); });
  if (still) return;
  var io = 'IntersectionObserver' in window ? new IntersectionObserver(function (es) {
    var on = es[0].isIntersecting;
    if (on && !running) { running = true; requestAnimationFrame(loop); } else if (!on) running = false;
  }) : null;
  if (io) io.observe(cv); else { running = true; requestAnimationFrame(loop); }
})();

// Footer horizon: a grainy light field. The same slow-moving horizon (dark sky, glowing rim, a dark lens
// in the middle) is drawn as a smooth tone, then film grain is laid over it, strongest in the mid-tones.
(function () {
  var cv = document.querySelector('canvas.mf__glow'); if (!cv || !cv.getContext) return;
  var ctx = cv.getContext('2d');
  var still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var INK = [26, 26, 26], PAPER = [243, 243, 243];
  var G = 4, cw = 0, ch = 0, fw = 0, fh = 0, F = null, img = null, running = false, t0 = performance.now(), last = 0;
  // pointer: the horizon swells up towards the cursor and a soft glow follows it, easing in and out
  var M = { x: 0.5, y: 0.5, tx: 0.5, ty: 0.5, k: 0, tk: 0 };
  var host = cv.closest('.mf') || cv;
  function aim(e) {
    var r = cv.getBoundingClientRect(); if (!r.width) return;
    var p = e.touches ? e.touches[0] : e;
    M.tx = (p.clientX - r.left) / r.width; M.ty = (p.clientY - r.top) / r.height;
    M.tk = (M.ty > -0.8 && M.ty < 1.3) ? 1 : 0;
  }
  host.addEventListener('pointermove', aim, { passive: true });
  host.addEventListener('touchmove', aim, { passive: true });
  host.addEventListener('pointerleave', function () { M.tk = 0; });
  // a tile of grain, reused at a new offset each frame
  var NS = 256, N = new Float32Array(NS * NS);
  for (var i = 0; i < N.length; i++) N[i] = (Math.random() + Math.random() + Math.random()) / 1.5 - 1;   // soft, centred grain in -1..1
  function sm(e0, e1, v) { var t = (v - e0) / (e1 - e0); t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); }
  function size() {
    var r = cv.getBoundingClientRect(); if (!r.width) return;
    var k = Math.min(window.devicePixelRatio || 1, 1.5);
    cw = Math.ceil(r.width * k); ch = Math.ceil(r.height * k);
    cv.width = cw; cv.height = ch; img = ctx.createImageData(cw, ch);
    G = Math.max(3, Math.round(4 * k));
    fw = Math.ceil(cw / G) + 2; fh = Math.ceil(ch / G) + 2; F = new Float32Array(fw * fh);
    draw(performance.now());
  }
  function field(t) {
    var span = Math.min(1, (cw / ch) / 3.6), x0 = 0.5 - span / 2;               // narrow screens show the middle
    var breathe = 0.5 + 0.5 * Math.sin(t * 0.35);
    M.x += (M.tx - M.x) * 0.12; M.y += (M.ty - M.y) * 0.12; M.k += (M.tk - M.k) * 0.08;
    var mu = x0 + M.x * span, mv = Math.max(-0.4, Math.min(1.2, M.y)), mk = M.k;
    for (var j = 0, q = 0; j < fh; j++) {
      var v = Math.min(1, (j * G) / (ch - 1));
      for (var i = 0; i < fw; i++, q++) {
        var u = x0 + Math.min(1, (i * G) / (cw - 1)) * span, X = (u - 0.5) / 0.5;
        var lens = Math.exp(-X * X / 0.42);
        var h = 0.60 + (0.15 + 0.03 * breathe) * lens
              + 0.035 * Math.sin(u * 7.5 + t * 0.32) + 0.018 * Math.sin(u * 17 - t * 0.55 + 1.3);
        var du = (u - mu) / span, pull = mk * Math.exp(-du * du / 0.012);
        h -= 0.16 * pull;                                                         // the edge rises to meet the cursor
        var dd = v - h;
        var ramp = sm(-0.55, 0.0, dd);
        var b = 0.02 + 0.80 * (1 - 0.72 * lens) * ramp * ramp;
        b += 0.38 * Math.exp(-(dd * dd) / 0.0016);                               // the glowing rim
        b += (1 - b) * sm(-0.004, 0.07, dd);                                      // below the edge: paper
        var n = Math.sin(u * 13 + t * 0.7 + Math.sin(v * 9 - t * 0.45) * 1.6) * Math.sin(v * 15 - t * 0.5 + Math.sin(u * 6 + t * 0.3));
        b += 0.16 * n * 4 * b * (1 - b);                                          // smoke drifting through the glow
        var dv = v - mv; b += 0.22 * mk * Math.exp(-(du * du * 3 + dv * dv) / 0.02) * (1 - b);   // soft glow under the cursor
        b *= sm(0.0, 0.18, v);                                                    // top melts into the flat sky
        b = v > 0.93 ? b + (1 - b) * sm(0.93, 1, v) : b;                          // bottom melts into the paper
        F[q] = b < 0 ? 0 : b > 1 ? 1 : b;
      }
    }
  }
  function draw(now) {
    if (!img) return;
    field((now - t0) / 1000);
    var d = img.data, ox = (Math.random() * NS) | 0, oy = (Math.random() * NS) | 0;
    var dr = PAPER[0] - INK[0], dg = PAPER[1] - INK[1], db = PAPER[2] - INK[2];
    for (var y = 0, p = 0; y < ch; y++) {
      var fy = y / G, j = fy | 0, ty = fy - j, r0 = j * fw, r1 = r0 + fw, nr = ((y + oy) & 255) * NS;
      for (var x = 0; x < cw; x++, p += 4) {
        var fx = x / G, i = fx | 0, tx = fx - i;
        var a = F[r0 + i] + (F[r0 + i + 1] - F[r0 + i]) * tx;
        var c = F[r1 + i] + (F[r1 + i + 1] - F[r1 + i]) * tx;
        var b = a + (c - a) * ty;
        // grain: heaviest in the mid-tones, a faint tooth in the flat sky and paper
        b += N[nr + ((x + ox) & 255)] * (0.05 + 0.8 * b * (1 - b));
        b = b < 0 ? 0 : b > 1 ? 1 : b;
        d[p] = INK[0] + dr * b; d[p + 1] = INK[1] + dg * b; d[p + 2] = INK[2] + db * b; d[p + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  }
  function loop(now) {
    if (!running) return;
    if (now - last > 1000 / 24) { last = now; draw(now); }                     // grain reads best a touch slower than video
    requestAnimationFrame(loop);
  }
  size();
  window.addEventListener('resize', function () { clearTimeout(size.t); size.t = setTimeout(size, 150); });
  if (still) return;
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (es) {
      var on = es[0].isIntersecting;
      if (on && !running) { running = true; requestAnimationFrame(loop); } else if (!on) running = false;
    }).observe(cv);
  } else { running = true; requestAnimationFrame(loop); }
})();

// Criteria icons: play their pop-in when the card scrolls into view, replay on hover
(function () {
  var crits = [].slice.call(document.querySelectorAll('.crit')); if (!crits.length) return;
  function play(c) { c.classList.remove('is-playing'); void c.offsetWidth; c.classList.add('is-playing'); }
  if (!('IntersectionObserver' in window)) { crits.forEach(play); return; }
  var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { io.unobserve(e.target); play(e.target); } }); }, { threshold: 0.35 });
  crits.forEach(function (c) { io.observe(c); c.addEventListener('mouseenter', function () { if (c.classList.contains('is-playing')) play(c); }); });
})();

// Text reveal on scroll. Headings: each word rises out of a mask. Body text: words fade up in quick sequence.
(function () {
  if (!('IntersectionObserver' in window)) return;
  if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var HEAD = '.h-hero, .h-sec, .mf__title, .post__title, .art__title';
  var BODY = '.hero__lede p, .lede p, .step__title, .step__desc, .crit__title, .crit__desc, .sub, .post__ex, .mf__sub, .fund__pitch, .tl .step__desc';
  function split(el, mode) {
    var walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), nodes = [], n;
    while ((n = walker.nextNode())) if (n.nodeValue.trim() && !n.parentNode.closest('a, button')) nodes.push(n);
    var i = 0;
    nodes.forEach(function (tn) {
      var frag = document.createDocumentFragment();
      tn.nodeValue.split(/(\s+)/).forEach(function (part) {
        if (!part) return;
        if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(part)); return; }
        var w = document.createElement('span'); w.className = 'tx-w'; w.textContent = part;
        var step = mode === 'head' ? 0.06 : 0.018;
        if (mode === 'head') { var m = document.createElement('span'); m.className = 'tx-mask'; w.style.setProperty('--wd', (i * step) + 's'); m.appendChild(w); frag.appendChild(m); }
        else { w.classList.add('tx-fade'); w.style.setProperty('--wd', Math.min(i * step, 0.9) + 's'); frag.appendChild(w); }
        i++;
      });
      tn.parentNode.replaceChild(frag, tn);
    });
    el.classList.add('tx');
  }
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { io.unobserve(e.target); e.target.classList.add('is-in'); } });
  }, { threshold: 0.2, rootMargin: '0px 0px -6% 0px' });
  document.querySelectorAll(HEAD).forEach(function (el) { if (el.closest('.tx')) return; split(el, 'head'); io.observe(el); });
  document.querySelectorAll(BODY).forEach(function (el) { if (el.closest('.tx')) return; split(el, 'body'); io.observe(el); });
})();

// Funding hero: capital flow. Thin lines gather from many points on the left into one node,
// then fan out to the right; beads travel through, tips breathe. Same ink and line weight as the home burst.
(function () {
  var cv = document.querySelector('canvas.flow'); if (!cv || !cv.getContext) return;
  var ctx = cv.getContext('2d'), W = 0, H = 0, dpr = 1, ins = [], outs = [], running = false, t0 = performance.now();
  var still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function mk(n, side) {
    var arr = [];
    for (var i = 0; i < n; i++) {
      var u = (i + Math.random()) / n * 2 - 1;                      // -1..1 down the side
      arr.push({ u: u, reach: rnd(0.78, 1) * (1 - 0.18 * u * u), bend: rnd(0.25, 0.6), w: rnd(0.4, 0.85), tone: rnd(0.25, 0.85),
        dot: rnd(0.8, 1.6), ph: rnd(0, 6.28), sp: rnd(0.3, 0.7), bead: Math.random() < 0.22 ? rnd(0, 1) : -1, side: side });
    }
    return arr;
  }
  function size() {
    var r = cv.getBoundingClientRect(); if (!r.width) return; dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = r.width; H = r.height; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    var n = W < 500 ? 70 : 130; ins = mk(n, -1); outs = mk(n, 1); draw(performance.now());
  }
  function pt(L, k, t, cx, cy) {
    // end point on the side, control point pulled towards the centre line
    var spreadY = H * 0.46, ex = cx + L.side * (W * 0.47) * L.reach, ey = cy + L.u * spreadY * L.reach;
    var wob = still ? 0 : Math.sin(t * L.sp + L.ph) * 6;
    ey += wob; ex += (still ? 0 : Math.cos(t * L.sp * .8 + L.ph) * 3) * L.side;
    var qx = cx + (ex - cx) * L.bend, qy = cy;
    return { ex: ex, ey: ey, qx: qx, qy: qy };
  }
  function bez(cx, cy, p, s) { var a = 1 - s; return [a * a * cx + 2 * a * s * p.qx + s * s * p.ex, a * a * cy + 2 * a * s * p.qy + s * s * p.ey]; }
  function draw(now) {
    var t = (now - t0) / 1000; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    var cx = W * 0.5, cy = H * 0.5, all = ins.concat(outs);
    for (var i = 0; i < all.length; i++) {
      var L = all[i], p = pt(L, 1, t, cx, cy);
      var g = ctx.createLinearGradient(cx, cy, p.ex, p.ey);
      g.addColorStop(0, 'rgba(27,26,27,' + (0.22 * L.tone) + ')');
      g.addColorStop(0.5, 'rgba(27,26,27,' + (0.08 * L.tone) + ')');
      g.addColorStop(1, 'rgba(27,26,27,' + (0.42 * L.tone) + ')');
      ctx.strokeStyle = g; ctx.lineWidth = L.w;
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.quadraticCurveTo(p.qx, p.qy, p.ex, p.ey); ctx.stroke();
      ctx.fillStyle = 'rgba(27,26,27,' + (0.3 + 0.55 * L.tone) + ')';
      ctx.beginPath(); ctx.arc(p.ex, p.ey, L.dot, 0, 6.283); ctx.fill();
      if (L.bead >= 0 && !still) {                                   // beads run inward on the left, outward on the right
        var s = (t * 0.16 + L.bead) % 1; if (L.side < 0) s = 1 - s;
        var b = bez(cx, cy, p, s);
        ctx.fillStyle = 'rgba(27,26,27,' + (0.75 * Math.sin(s * Math.PI)) + ')';
        ctx.beginPath(); ctx.arc(b[0], b[1], 1.4, 0, 6.283); ctx.fill();
      }
    }
    // the node where it all passes through
    ctx.fillStyle = '#1b1a1b'; ctx.beginPath(); ctx.arc(cx, cy, 3.2, 0, 6.283); ctx.fill();
  }
  function loop(now) { if (!running) return; draw(now); requestAnimationFrame(loop); }
  size(); window.addEventListener('resize', function () { clearTimeout(size.t); size.t = setTimeout(size, 120); });
  if (still) return;
  if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { var on = es[0].isIntersecting; if (on && !running) { running = true; requestAnimationFrame(loop); } else if (!on) running = false; }).observe(cv);
  else { running = true; requestAnimationFrame(loop); }
})();

// Funding cards: build each dithered illustration as it scrolls in, replay on hover
(function () {
  var arts = [].slice.call(document.querySelectorAll('.fcard__art, .illo__art')); if (!arts.length) return;
  function play(a, base) { if (a._busy) return; a._busy = true; a.style.setProperty('--base', base + 's'); a.classList.remove('is-playing'); void a.getBoundingClientRect(); a.classList.add('is-playing'); setTimeout(function () { a._busy = false; }, 1500 + base * 1000); }
  arts.forEach(function (a) { a.parentNode.addEventListener('mouseenter', function () { if (a.classList.contains('is-playing')) play(a, 0); }); });
  if (!('IntersectionObserver' in window)) { arts.forEach(function (a) { play(a, 0); }); return; }
  var io = new IntersectionObserver(function (es) { var k = 0; es.forEach(function (e) { if (e.isIntersecting) { io.unobserve(e.target); play(e.target, 0.25 + 0.12 * k++); } }); }, { threshold: 0.4 });
  arts.forEach(function (a) { io.observe(a); });
})();

// Blog filter chips: show posts for one tag; the first one showing becomes the wide feature
(function () {
  var chips = [].slice.call(document.querySelectorAll('.chip[data-filter]')); if (!chips.length) return;
  var posts = [].slice.call(document.querySelectorAll('.blog-wrap .post'));
  function apply(f) {
    var first = true;
    posts.forEach(function (p) {
      var show = f === 'all' || (' ' + p.getAttribute('data-tags') + ' ').indexOf(' ' + f + ' ') >= 0;
      p.classList.toggle('is-hidden', !show);
      p.classList.toggle('post--feature', show && first);
      if (show) { first = false; p.classList.add('is-in'); }
    });
  }
  chips.forEach(function (c) {
    c.addEventListener('click', function () {
      chips.forEach(function (o) { var on = o === c; o.classList.toggle('is-on', on); o.setAttribute('aria-pressed', on ? 'true' : 'false'); });
      apply(c.getAttribute('data-filter'));
    });
  });
})();

// Approach steps: hovering anywhere on a card replays its illustration, not just the drawing itself
(function () {
  [].slice.call(document.querySelectorAll('#approach .step')).forEach(function (s) {
    var art = s.querySelector('.step__art'); if (!art) return;
    s.addEventListener('mouseenter', function (e) { if (e.target === s && !art.matches(':hover')) art.dispatchEvent(new Event('mouseenter')); });
  });
})();
