/* The gene on the front of my card, unfurling.
   Ring -> three strands -> double helix -> codons -> protein.
   Pure 2D canvas, so it can play over a camera feed or on its own. */
(function (root) {
  "use strict";

  var SEQ = "ATGCACATCCGCGAGATGGAGATCGCCATGGCCAGCTGCATCGAGAACACCATCAGCACCTGA";
  var B = "TCAG";
  var AA = "FFLLSSSSYY**CC*WLLLLPPPPHHQQRRRRIIIMTTTTNNKKSSRRVVVVAAAADDEEGGGG";
  var COMP = { A: "T", T: "A", G: "C", C: "G" };
  var CY = "#36b6d1", AM = "#f2b24c", INK = "#eef3f8", DIM = "#7489a0";

  function aa(c) {
    var i = B.indexOf(c[0]), j = B.indexOf(c[1]), k = B.indexOf(c[2]);
    return (i < 0 || j < 0 || k < 0) ? "" : AA[16 * i + 4 * j + k];
  }

  var PROT = [];
  for (var q = 0; q + 3 <= SEQ.length; q += 3) PROT.push(aa(SEQ.slice(q, q + 3)));

  // timeline, in seconds
  var T = {
    ring:   [0.0, 1.1],   // sitting on the card
    unwind: [0.9, 3.0],   // the circle opens into three strands
    helix:  [2.9, 4.5],   // the second strand arrives
    codons: [4.4, 5.6],   // bases group into threes
    prot:   [5.5, 7.3],   // amino acids rise
    words:  [7.2, 8.6]    // the sentence resolves
  };
  var END = 10.5;

  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function ease(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function span(now, k) { var s = T[k]; return clamp((now - s[0]) / (s[1] - s[0]), 0, 1); }
  function lerp(a, b, t) { return a + (b - a) * t; }

  function Unfurl(canvas) {
    this.cv = canvas;
    this.cx = canvas.getContext("2d");
    this.t0 = 0;
    this.running = false;
    this.anchor = null;          // {x, y, r} in css px, while the card is tracked
    this.lift = 0;               // 0 = on the card, 1 = owned by the screen
    this.onDone = null;
    this.resize();
  }

  Unfurl.prototype.resize = function () {
    var d = Math.min(window.devicePixelRatio || 1, 2.5);
    this.w = this.cv.clientWidth || window.innerWidth;
    this.h = this.cv.clientHeight || window.innerHeight;
    this.cv.width = Math.round(this.w * d);
    this.cv.height = Math.round(this.h * d);
    this.cx.setTransform(d, 0, 0, d, 0, 0);
  };

  Unfurl.prototype.start = function (anchor) {
    this.anchor = anchor || null;
    this.t0 = performance.now();
    this.running = true;
    this.lift = 0;
  };

  Unfurl.prototype.setAnchor = function (a) { this.anchor = a; };

  // where base i lives once the ring has opened: three rows of 21
  Unfurl.prototype.layout = function () {
    var perRow = 21, rows = 3;
    var pad = Math.min(this.w, 620) * 0.06;
    var usable = Math.min(this.w, 620) - pad * 2;
    var gap = usable * 0.012;                       // between codons
    var cell = (usable - gap * 6) / perRow;
    var size = Math.min(cell * 0.95, 26);
    var rowGap = Math.max(size * 5.0, 82);
    var x0 = (this.w - usable) / 2;
    var y0 = this.h / 2 - rowGap * (rows - 1) / 2 - size * 0.6;
    return { perRow: perRow, rows: rows, cell: cell, gap: gap, size: size,
             rowGap: rowGap, x0: x0, y0: y0, usable: usable };
  };

  Unfurl.prototype.target = function (i, L) {
    var row = Math.floor(i / L.perRow), col = i % L.perRow;
    var codon = Math.floor(col / 3);
    return {
      x: L.x0 + col * L.cell + codon * L.gap + L.cell / 2,
      y: L.y0 + row * L.rowGap,
      row: row, col: col
    };
  };

  Unfurl.prototype.ringPos = function (i, n, now) {
    var a = this.anchor;
    var cx = a ? a.x : this.w / 2;
    var cy = a ? a.y : this.h / 2;
    var r = a ? a.r : Math.min(this.w, this.h) * 0.3;
    var spin = span(now, "ring") * 0.22;
    var th = -Math.PI / 2 + (i / n) * Math.PI * 2 + spin;
    return { x: cx + r * Math.cos(th), y: cy + r * Math.sin(th), th: th, r: r };
  };

  Unfurl.prototype.draw = function (nowMs) {
    var now = (nowMs - this.t0) / 1000;
    var cx = this.cx, L = this.layout(), n = SEQ.length;
    cx.clearRect(0, 0, this.w, this.h);

    var pUnwind = span(now, "unwind");
    var pHelix = span(now, "helix");
    var pCodon = span(now, "codons");
    var pProt = span(now, "prot");
    var pWords = span(now, "words");
    this.lift = pUnwind;

    var mono = '600 ' + L.size + 'px ui-monospace, SFMono-Regular, Menlo, monospace';
    cx.textAlign = "center";
    cx.textBaseline = "middle";

    // a soft wash so the letters hold up over a camera picture
    if (pUnwind > 0.05) {
      var wash = 0.55 * Math.min(1, pUnwind * 2);
      var g = cx.createRadialGradient(this.w / 2, this.h / 2, 0, this.w / 2, this.h / 2, Math.max(this.w, this.h) * 0.75);
      g.addColorStop(0, "rgba(5,14,24," + wash + ")");
      g.addColorStop(1, "rgba(5,14,24,0)");
      cx.fillStyle = g;
      cx.fillRect(0, 0, this.w, this.h);
    }

    // the second strand, drawn under the first
    if (pHelix > 0) {
      var amp = Math.sin(pHelix * Math.PI) * L.size * 0.85;   // swells, then settles flat
      cx.font = mono;
      for (var j = 0; j < n; j++) {
        var tj = this.target(j, L);
        var ph = tj.col * 0.62 + tj.row * 0.3;
        var dy = amp * Math.sin(ph);
        var app = clamp((pHelix * 1.7) - (j / n) * 0.5, 0, 1);
        if (app <= 0) continue;
        cx.globalAlpha = 0.42 * app * (1 - pCodon * 0.55);
        cx.strokeStyle = CY;
        cx.lineWidth = 1;
        cx.beginPath();
        cx.moveTo(tj.x, tj.y - dy * 0.5);
        cx.lineTo(tj.x, tj.y + dy + L.size * 0.1);
        cx.stroke();
        cx.globalAlpha = 0.78 * app * (1 - pCodon * 0.6);
        cx.fillStyle = DIM;
        cx.fillText(COMP[SEQ[j]], tj.x, tj.y + dy + L.size * 1.05);
      }
      cx.globalAlpha = 1;
    }

    // codon brackets
    if (pCodon > 0) {
      for (var c = 0; c < PROT.length; c++) {
        var a0 = this.target(c * 3, L), a2 = this.target(c * 3 + 2, L);
        var app2 = clamp(pCodon * 2 - c / PROT.length, 0, 1);
        if (app2 <= 0) continue;
        cx.globalAlpha = 0.33 * app2;
        cx.strokeStyle = PROT[c] === "*" ? AM : CY;
        cx.lineWidth = 1.4;
        var yb = a0.y + L.size * 0.95, x1 = a0.x - L.cell * 0.46, x2 = a2.x + L.cell * 0.46;
        cx.beginPath();
        cx.moveTo(x1, yb - 4); cx.lineTo(x1, yb); cx.lineTo(x2, yb); cx.lineTo(x2, yb - 4);
        cx.stroke();
      }
      cx.globalAlpha = 1;
    }

    // the sequence itself
    cx.font = mono;
    for (var i = 0; i < n; i++) {
      var tg = this.target(i, L);
      var stagger = clamp((pUnwind * 1.9) - (i / n) * 0.9, 0, 1);
      var e = ease(stagger);
      var rp = this.ringPos(i, n, now);
      var x = lerp(rp.x, tg.x, e);
      var y = lerp(rp.y, tg.y, e);

      if (pHelix > 0) {
        var amp2 = Math.sin(pHelix * Math.PI) * L.size * 0.85;
        y -= amp2 * Math.sin(tg.col * 0.62 + tg.row * 0.3) * 0.5;
      }

      var rot = lerp(rp.th + Math.PI / 2, 0, e);
      var sz = lerp(0.62, 1, e);
      var fade = pWords > 0 ? 1 - pWords * 0.62 : 1;

      cx.save();
      cx.translate(x, y);
      cx.rotate(rot);
      cx.scale(sz, sz);
      cx.globalAlpha = fade * lerp(0.75, 1, e);
      cx.fillStyle = e < 0.98 ? INK : (PROT[Math.floor(i / 3)] === "*" ? AM : INK);
      cx.fillText(SEQ[i], 0, 0);
      cx.restore();
    }
    cx.globalAlpha = 1;

    // amino acids rising out of their codons
    if (pProt > 0) {
      for (var k = 0; k < PROT.length; k++) {
        var app3 = clamp(pProt * 2.3 - (k / PROT.length) * 1.3, 0, 1);
        if (app3 <= 0) continue;
        var e3 = ease(app3);
        var mid = this.target(k * 3 + 1, L);
        var ya = mid.y - lerp(L.size * 0.8, L.size * 2.5, e3);
        cx.save();
        cx.globalAlpha = e3 * (pWords > 0 ? 1 - pWords * 0.55 : 1);
        cx.translate(mid.x, ya);
        cx.scale(lerp(0.5, 1, e3), lerp(0.5, 1, e3));
        cx.font = '600 ' + (L.size * 1.5) + 'px Fraunces, Georgia, serif';
        cx.fillStyle = PROT[k] === "*" ? AM : CY;
        cx.fillText(PROT[k] === "*" ? "■" : PROT[k], 0, 0);
        cx.restore();
      }
      cx.globalAlpha = 1;
    }

    // and the sentence it was all along
    if (pWords > 0) {
      var e4 = ease(pWords);
      var line = "HIRE ME, I AM A SCIENTIST";
      var fs = Math.min(this.w * 0.072, 38);
      cx.save();
      cx.globalAlpha = e4;
      cx.font = '400 ' + fs + 'px Fraunces, Georgia, serif';
      cx.fillStyle = INK;
      var yw = L.y0 + L.rowGap * 2 + L.size * 4.0;
      cx.fillText(line, this.w / 2, yw);
      cx.font = '500 ' + (fs * 0.38) + 'px Manrope, system-ui, sans-serif';
      cx.fillStyle = DIM;
      cx.globalAlpha = e4 * 0.85;
      cx.fillText("63 bases · 21 codons · the gene on my card", this.w / 2, yw + fs * 1.15);
      cx.restore();
    }

    if (now > END && this.running) {
      this.running = false;
      if (this.onDone) this.onDone();
    }
    return now;
  };

  Unfurl.SEQ = SEQ;
  Unfurl.PROT = PROT.join("");
  root.Unfurl = Unfurl;
})(window);
