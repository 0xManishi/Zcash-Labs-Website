// Plays each step illustration's assembly animation when it scrolls
// into view, and replays it on hover once it has finished.
(function () {
  var arts = Array.prototype.slice.call(document.querySelectorAll('.step__art'));
  // (funding.html has no step illustrations but uses the square-dot dither for its card art)
  if (!arts.length && !document.querySelector('[filter="url(#fx-squares)"]')) return;

  // ---- Brand dither: ordered (Bayer 4x4) 1-bit filter on the moving pieces ----
  // Every frame of the animations is dithered live. Ink #4d4d4d on the card's #f8f8f8.
  var SVGNS = 'http://www.w3.org/2000/svg';
  var CELL = 2; // one dither pixel = 2 CSS px
  var BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  // Paper tone: the card grey by default; a page can set <body data-dither-paper="ff"> for white.
  var PAPER_HEX = parseInt(document.body.getAttribute('data-dither-paper') || 'f8', 16);
  var INK = (0x4d / 255).toFixed(4), PAPER = (PAPER_HEX / 255).toFixed(4);
  var tile = '<svg xmlns="' + SVGNS + '" width="' + 4 * CELL + '" height="' + 4 * CELL + '" shape-rendering="crispEdges">' +
    BAYER.map(function (v, i) {
      var c = Math.round((v + 0.5) / 16 * 255);
      return '<rect x="' + (i % 4) * CELL + '" y="' + Math.floor(i / 4) * CELL + '" width="' + CELL + '" height="' + CELL +
        '" fill="rgb(' + c + ',' + c + ',' + c + ')"/>';
    }).join('') + '</svg>';
  var defs = document.createElement('div');
  defs.innerHTML =
    '<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false"><defs>' +
    '<filter id="fx-dither" filterUnits="userSpaceOnUse" x="-100" y="-120" width="520" height="480" color-interpolation-filters="sRGB">' +
      '<feFlood flood-color="#fff" result="white"/>' +
      '<feMerge result="opaque"><feMergeNode in="white"/><feMergeNode in="SourceGraphic"/></feMerge>' +
      '<feColorMatrix in="opaque" type="matrix" values=".2126 .7152 .0722 0 0 .2126 .7152 .0722 0 0 .2126 .7152 .0722 0 0 0 0 0 1 0" result="gray"/>' +
      '<feImage href="data:image/svg+xml,' + encodeURIComponent(tile) + '" x="0" y="0" width="' + 4 * CELL + '" height="' + 4 * CELL + '" preserveAspectRatio="none" result="cell"/>' +
      '<feTile in="cell" result="map"/>' +
      // gray - threshold + 1, clamped: exactly 1 where the pixel is lighter than its threshold
      '<feComposite in="gray" in2="map" operator="arithmetic" k1="0" k2="1" k3="-1" k4="1" result="diff"/>' +
      // push everything below 1 down to 0 -> a clean 1-bit mask
      '<feComponentTransfer in="diff" result="bit">' +
        '<feFuncR type="linear" slope="256" intercept="-255"/><feFuncG type="linear" slope="256" intercept="-255"/><feFuncB type="linear" slope="256" intercept="-255"/>' +
      '</feComponentTransfer>' +
      // 0 -> ink, 1 -> paper
      '<feComponentTransfer in="bit" result="toned">' +
        '<feFuncR type="table" tableValues="' + INK + ' ' + PAPER + '"/><feFuncG type="table" tableValues="' + INK + ' ' + PAPER + '"/><feFuncB type="table" tableValues="' + INK + ' ' + PAPER + '"/>' +
      '</feComponentTransfer>' +
      '<feComposite in="toned" in2="SourceAlpha" operator="in"/>' +
    '</filter></defs></svg>';
  document.body.appendChild(defs.firstChild);

  // ---- Square-dot dither (#fx-squares), used by v2.html's step illustrations ----
  // Works in screen px (the art inside is drawn at 1.5x): Bayer 8x8 ordered dither in 1px
  // #4d4d4d pixels on white; a soft top-left light so faces shade across; 1px edges.
  if (document.querySelector('[filter="url(#fx-squares)"]')) {
    // Bayer 8x8 ordered dither in 1px pixels: 64 tone steps
    var B8 = [[0]];
    while (B8.length < 8) {
      var n = B8.length, nb = [];
      for (var by = 0; by < 2 * n; by++) nb.push([]);
      for (var by2 = 0; by2 < n; by2++) for (var bx = 0; bx < n; bx++) {
        var b4 = 4 * B8[by2][bx];
        nb[by2][bx] = b4; nb[by2][bx + n] = b4 + 2; nb[by2 + n][bx] = b4 + 3; nb[by2 + n][bx + n] = b4 + 1;
      }
      B8 = nb;
    }
    // Threshold map as one PNG covering the whole filter region, drawn at device resolution.
    // (An SVG/data-URI tile gets rasterised at 1x and smoothed when scaled up on retina screens,
    // which smears the 1px thresholds; a device-pixel PNG maps 1:1 and stays crisp.)
    var DPR = Math.max(1, Math.round(window.devicePixelRatio || 1));
    var FX = -6, FY = -4, FW = 300, FH = 216, T = 8 * DPR;   // just around the art: a big region slows every repaint nearby
    var tileC = document.createElement('canvas'); tileC.width = tileC.height = T;
    var tctx = tileC.getContext('2d'), timg = tctx.createImageData(T, T);
    for (var ty = 0; ty < T; ty++) for (var tx = 0; tx < T; tx++) {
      var tv = Math.round((B8[Math.floor(ty / DPR)][Math.floor(tx / DPR)] + 0.5) / 64 * 255), ti = (ty * T + tx) * 4;
      timg.data[ti] = timg.data[ti + 1] = timg.data[ti + 2] = tv; timg.data[ti + 3] = 255;
    }
    tctx.putImageData(timg, 0, 0);
    var mapC = document.createElement('canvas'); mapC.width = FW * DPR; mapC.height = FH * DPR;
    var mctx = mapC.getContext('2d');
    mctx.fillStyle = mctx.createPattern(tileC, 'repeat'); mctx.fillRect(0, 0, mapC.width, mapC.height);
    var mapURL = mapC.toDataURL('image/png');
    var light = '<svg xmlns="' + SVGNS + '" width="282" height="204"><defs><radialGradient id="l" cx="22%" cy="8%" r="105%">' +
      '<stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="rgb(196,196,196)"/></radialGradient></defs>' +
      '<rect width="282" height="204" fill="url(#l)"/></svg>';
    var rgb = function (tag, attrs) { return '<feFunc' + 'R ' + attrs + '/><feFuncG ' + attrs + '/><feFuncB ' + attrs + '/>'; };
    var qdefs = document.createElement('div');
    qdefs.innerHTML =
      '<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false"><defs>' +
      '<filter id="fx-squares" filterUnits="userSpaceOnUse" x="' + FX + '" y="' + FY + '" width="' + FW + '" height="' + FH + '" color-interpolation-filters="sRGB">' +
        '<feFlood flood-color="#fff" result="white"/>' +
        '<feMerge result="opaque"><feMergeNode in="white"/><feMergeNode in="SourceGraphic"/></feMerge>' +
        '<feColorMatrix in="opaque" type="matrix" values=".2126 .7152 .0722 0 0 .2126 .7152 .0722 0 0 .2126 .7152 .0722 0 0 0 0 0 1 0" result="lum"/>' +
        '<feImage href="data:image/svg+xml,' + encodeURIComponent(light) + '" x="0" y="0" width="282" height="204" preserveAspectRatio="none" result="light"/>' +
        '<feComposite in="lum" in2="light" operator="arithmetic" k1="1.12" k2="0" k3="0" k4="0" result="lit"/>' +
        '<feComponentTransfer in="lit" result="gray">' + rgb('', 'type="gamma" exponent="1.3"') + '</feComponentTransfer>' +
        '<feImage href="' + mapURL + '" x="' + FX + '" y="' + FY + '" width="' + FW + '" height="' + FH + '" preserveAspectRatio="none" result="map"/>' +
        '<feComposite in="gray" in2="map" operator="arithmetic" k1="0" k2="1" k3="-1" k4="1" result="diff"/>' +
        '<feComponentTransfer in="diff" result="bit">' + rgb('', 'type="linear" slope="256" intercept="-255"') + '</feComponentTransfer>' +
        // 1px line on the darker side of every sharp change in tone
        '<feConvolveMatrix in="lum" order="3" kernelMatrix="0 1 0 1 -4 1 0 1 0" divisor="1" preserveAlpha="true" edgeMode="duplicate" result="lap"/>' +
        '<feComponentTransfer in="lap" result="keep">' + rgb('', 'type="linear" slope="-40" intercept="5"') + '<feFuncA type="linear" slope="0" intercept="1"/></feComponentTransfer>' +
        '<feBlend in="bit" in2="keep" mode="multiply" result="lined"/>' +
        '<feComponentTransfer in="lined" result="toned">' + rgb('', 'type="table" tableValues="' + INK + ' 1"') + '</feComponentTransfer>' +
        '<feComposite in="toned" in2="SourceAlpha" operator="in"/>' +
      '</filter></defs></svg>';
    document.body.appendChild(qdefs.firstChild);
  }

  // Offsets (whole px, so the dither grid stays crisp) that centre each
  // assembled illustration in its card. Measured from the finished state;
  // diagrams 2-4 are already centred to within a pixel.
  var CENTER = { 1: [5, -23], 2: [0, 0], 3: [0, 0], 4: [0, 0] };

  // Group each diagram's moving pieces so the filter covers them but not the card.
  Array.prototype.forEach.call(document.querySelectorAll('svg.diagram'), function (svg) {
    var pieces = svg.querySelectorAll(':scope > .d1-tile, :scope > .d2-step, :scope > .d3-slab, :scope > .d4-coin');
    if (!pieces.length) return;
    var g = document.createElementNS(SVGNS, 'g');
    g.setAttribute('class', 'pieces');
    var n = (svg.getAttribute('class').match(/diagram--(\d)/) || [])[1];
    var off = CENTER[n];
    if (off && (off[0] || off[1])) g.setAttribute('transform', 'translate(' + off[0] + ' ' + off[1] + ')');
    pieces[0].parentNode.insertBefore(g, pieces[0]);
    Array.prototype.forEach.call(pieces, function (p) { g.appendChild(p); });
  });

  // ---- Smooth playback: pre-dithered sprites ----
  // The dither filter is far too heavy to run on every animation frame (phones drop to a few
  // frames a second). So each moving piece is dithered once, at its finished position, into a
  // small image; while a diagram plays, those images move instead of the live-filtered shapes.
  // They match the live filter to the pixel at rest, so once built they stay in place for good:
  // no step illustration runs the filter again, playing or not.
  var SQ = document.getElementById('fx-squares');
  var FINAL = { 'd1-tile--drop': [0, 37.35] };            // end transform of each piece (default 0,0)
  var PIECE = '.d1-tile, .d2-step, .d3-slab, .d4-coin';
  var XMLS = window.XMLSerializer && new XMLSerializer();
  function finalOf(p) { for (var k in FINAL) if (p.classList.contains(k)) return FINAL[k]; return [0, 0]; }
  function staticCTM(svg, el) {
    var m = svg.createSVGMatrix();
    for (var n = el.parentNode; n && n !== svg; n = n.parentNode) {
      var t = n.transform && n.transform.baseVal.consolidate();
      if (t) m = t.matrix.multiply(m);
    }
    return m;
  }
  function cropMap(mx, my, mw, mh) {
    var c = document.createElement('canvas'); c.width = mw * DPR; c.height = mh * DPR;
    var x = c.getContext('2d'); x.fillStyle = x.createPattern(tileC, 'repeat'); x.fillRect(0, 0, c.width, c.height);
    return c.toDataURL('image/png');
  }
  function raster(str, pw, ph) {
    return new Promise(function (res, rej) {
      var url = URL.createObjectURL(new Blob([str], { type: 'image/svg+xml' }));
      var img = new Image();
      img.onload = function () {
        try {
          var c = document.createElement('canvas'); c.width = pw; c.height = ph;
          var x = c.getContext('2d');
          x.drawImage(img, 0, 0, pw, ph);
          // a browser that can't run the filter inside an image gives a blank: keep the live filter then
          var px = x.getImageData(0, 0, pw, ph).data, seen = 0;
          for (var i = 3; i < px.length && !seen; i += 16) seen = px[i];
          URL.revokeObjectURL(url);
          if (!seen) { rej(); return; }
          c.toBlob(function (b) { if (b) res(URL.createObjectURL(b)); else rej(); }, 'image/png');
        } catch (e) { URL.revokeObjectURL(url); rej(); }    // canvas refused: keep the live filter
      };
      img.onerror = function () { URL.revokeObjectURL(url); rej(); };
      img.src = url;
    });
  }
  function spritePiece(svg, piece, s) {
    var e = finalOf(piece), ctm = staticCTM(svg, piece), m = ctm.translate(e[0], e[1]);
    var b = piece.getBBox(), pts = [[b.x, b.y], [b.x + b.width, b.y], [b.x, b.y + b.height], [b.x + b.width, b.y + b.height]];
    var minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    pts.forEach(function (q) {
      var x = m.a * q[0] + m.c * q[1] + m.e, y = m.b * q[0] + m.d * q[1] + m.f;
      minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y);
    });
    var X0 = Math.floor((minX - 3) * s), X1 = Math.ceil((maxX + 3) * s), Y0 = Math.floor((minY - 3) * s), Y1 = Math.ceil((maxY + 3) * s);
    var bx = X0 / s, by = Y0 / s, bw = (X1 - X0) / s, bh = (Y1 - Y0) / s;
    // threshold map cropped to the piece, same phase as the live filter's
    var mx = FX + 8 * Math.floor((bx - FX) / 8), my = FY + 8 * Math.floor((by - FY) / 8);
    var mw = Math.ceil((bx + bw - mx) / 8) * 8, mh = Math.ceil((by + bh - my) / 8) * 8;
    var f = SQ.cloneNode(true);
    f.setAttribute('id', 'f'); f.setAttribute('x', bx); f.setAttribute('y', by); f.setAttribute('width', bw); f.setAttribute('height', bh);
    var mapImg = f.querySelectorAll('feImage')[1];
    mapImg.setAttribute("href", cropMap(mx, my, mw, mh));
    mapImg.setAttribute('x', mx); mapImg.setAttribute('y', my); mapImg.setAttribute('width', mw); mapImg.setAttribute('height', mh);
    var inner = Array.prototype.map.call(piece.children, function (k) { return k.classList && k.classList.contains('sprite') ? '' : XMLS.serializeToString(k); }).join('');
    var str = '<svg xmlns="' + SVGNS + '" width="' + (X1 - X0) + '" height="' + (Y1 - Y0) + '" viewBox="' + bx + ' ' + by + ' ' + bw + ' ' + bh + '">' +
      '<defs>' + XMLS.serializeToString(f) + '</defs><g filter="url(#f)"><g transform="matrix(' + [m.a, m.b, m.c, m.d, m.e, m.f].join(' ') + ')">' + inner + '</g></g></svg>';
    return raster(str, X1 - X0, Y1 - Y0).then(function (href) {
      var inv = ctm.inverse();
      var g = document.createElementNS(SVGNS, 'g');
      g.setAttribute('class', 'sprite');
      g.setAttribute('transform', 'translate(' + (-e[0]) + ' ' + (-e[1]) + ') matrix(' + [inv.a, inv.b, inv.c, inv.d, inv.e, inv.f].join(' ') + ')');
      var im = document.createElementNS(SVGNS, 'image');
      im.setAttribute('href', href); im.setAttributeNS('http://www.w3.org/1999/xlink', 'xlink:href', href);
      im.setAttribute('x', bx); im.setAttribute('y', by); im.setAttribute('width', bw); im.setAttribute('height', bh);
      im.setAttribute('preserveAspectRatio', 'none');
      g.appendChild(im);
      return g;
    });
  }
  // Builds (once per size) the sprites of one diagram; resolves true when they are in place.
  function sprites(svg) {
    if (!SQ || !XMLS || !window.Promise || !window.Blob || !svg) return Promise.resolve(false);
    // Layout width, not the on-screen box: the reveal animation scales the art (0.98) while
    // it fades in, and sprites built at that size would be resampled and look off.
    var w = parseFloat(getComputedStyle(svg).width) || svg.getBoundingClientRect().width, vb = svg.viewBox.baseVal;
    if (!w || !vb || !vb.width) return Promise.resolve(false);
    var s = w * (window.devicePixelRatio || 1) / vb.width;
    if (svg._sprites && Math.abs(svg._spriteScale - s) < 0.01) return svg._sprites;
    svg._spriteScale = s;
    var pieces = Array.prototype.slice.call(svg.querySelectorAll(PIECE));
    svg._sprites = Promise.resolve().then(function () {
      return Promise.all(pieces.map(function (p) { return spritePiece(svg, p, s); }));
    }).then(function (gs) {
      pieces.forEach(function (p, i) {
        Array.prototype.forEach.call(p.querySelectorAll(':scope > .sprite'), function (o) { o.remove(); });
        p.appendChild(gs[i]);
      });
      svg.classList.add('is-sprite');                       // from now on the images stand in for the filter
      return true;
    }).catch(function () { svg._sprites = null; return false; });
    return svg._sprites;
  }
  // Prepare them in the background, one diagram at a time, once the page has settled
  var idle = window.requestIdleCallback || function (fn) { return setTimeout(fn, 200); };
  function prepareAll() {
    var list = Array.prototype.slice.call(document.querySelectorAll('.step__art svg.diagram'));
    (function next() { var svg = list.shift(); if (svg) idle(function () { sprites(svg).then(next, next); }); })();
  }
  window.addEventListener('load', prepareAll);
  // A new window size changes how big the art is drawn: rebuild the sprites to match
  var resizeT;
  window.addEventListener('resize', function () { clearTimeout(resizeT); resizeT = setTimeout(prepareAll, 300); });

  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce || !('IntersectionObserver' in window)) {
    arts.forEach(function (a) { a.classList.add('is-playing'); });
    return;
  }

  // Longest animation per diagram (delay + duration), in ms.
  var LENGTH = { 1: 1800, 2: 1350, 3: 1500, 4: 1600 };

  function lengthOf(art) {
    var svg = art.querySelector('.diagram');
    var m = svg && svg.getAttribute('class').match(/diagram--(\d)/);
    return (m && LENGTH[m[1]]) || 1500;
  }

  function play(art, extraDelay) {
    if (art._busy) return;
    art._busy = true;
    var svg = art.querySelector('svg.diagram'), t0 = Date.now();
    clearTimeout(art._endT);
    sprites(svg).then(function (ok) {
      art.classList.remove('is-playing');
      void art.offsetWidth; // restart CSS animations
      var start = function () {
        art.classList.add('is-playing');
        art._endT = setTimeout(function () { art._busy = false; }, lengthOf(art));
      };
      var wait = Math.max(0, (extraDelay || 0) - (Date.now() - t0));
      if (wait) setTimeout(start, wait); else start();
    });
  }

  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (!e.isIntersecting) return;
      io.unobserve(e.target);
      // Let the card's own fade-in get going before assembling.
      play(e.target, 350);
    });
  }, { threshold: 0.45 });

  arts.forEach(function (art) {
    // Arts marked data-manual-play are started by the page (v2.html's pinned
    // stage plays each one as its step comes up) via a 'diagram:play' event.
    if (art.hasAttribute('data-manual-play')) {
      art.addEventListener('diagram:play', function () { art._busy = false; play(art, 150); });
    } else {
      io.observe(art);
    }
    art.addEventListener('mouseenter', function () {
      if (art.classList.contains('is-playing')) play(art, 0);
    });
  });
})();
