/* The gene on the front of my card, unfurling.
   Ring -> three rows -> read codon by codon -> the sentence it spells.
   Pure 2D canvas, so it can play over a camera feed or on its own. */
(function (root) {
  "use strict";

  var SEQ = "ATGGACGAGTTCATCAACATCACCGAGCTGTACCACATCCGCGAGTGCCACGCCCGCCTGATCGAGTGA";
  var B = "TCAG";
  var AA = "FFLLSSSSYY**CC*WLLLLPPPPHHQQRRRRIIIMTTTTNNKKSSRRVVVVAAAADDEEGGGG";
  var CY = "#36b6d1", AM = "#f2b24c", INK = "#eef3f8", DIM = "#7489a0";
  var LINE = "DEFINITELY HIRE CHARLIE";

  function aa(c) {
    var i = B.indexOf(c[0]), j = B.indexOf(c[1]), k = B.indexOf(c[2]);
    return (i < 0 || j < 0 || k < 0) ? "" : AA[16 * i + 4 * j + k];
  }

  var PROT = [];
  for (var q = 0; q + 3 <= SEQ.length; q += 3) PROT.push(aa(SEQ.slice(q, q + 3)));

  // ATG starts the gene, so its M is punctuation rather than message;
  // the last codon is the stop and codes for nothing at all.
  var START = 0, STOP = PROT.length - 1;
  function speaks(k) { return k !== START && k !== STOP; }

  // timeline, in seconds
  var T = {
    ring:   [0.0, 0.9],   // sitting on the card
    unwind: [0.7, 3.1],   // opens at ATG, straightens, folds into three rows
    read:   [3.2, 6.4],   // each codon is read in turn, and gives up its letter
    mark:   [6.5, 7.2],   // the start codon is struck out
    gather: [7.3, 8.8]    // what is left closes up into the sentence
  };
  var END = 11.0;

  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function ease(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function span(now, k) { var s = T[k]; return clamp((now - s[0]) / (s[1] - s[0]), 0, 1); }
  function lerp(a, b, t) { return a + (b - a) * t; }

  function roundRect(cx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    cx.beginPath();
    cx.moveTo(x + r, y);
    cx.arcTo(x + w, y, x + w, y + h, r);
    cx.arcTo(x + w, y + h, x, y + h, r);
    cx.arcTo(x, y + h, x, y, r);
    cx.arcTo(x, y, x + w, y, r);
    cx.closePath();
  }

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
    this._line = null;           // measured against the width, so it has to go
  };

  Unfurl.prototype.start = function (anchor) {
    this.anchor = anchor || null;
    this.t0 = performance.now();
    this.running = true;
    this.lift = 0;
  };

  Unfurl.prototype.setAnchor = function (a) { this.anchor = a; };

  // where base i lives once the ring has opened: three rows of whole
  // codons, the last row short if the gene does not divide by three
  Unfurl.prototype.layout = function () {
    var rows = 3, perCodons = Math.ceil(SEQ.length / 3 / rows), perRow = perCodons * 3;
    var pad = Math.min(this.w, 620) * 0.06;
    var usable = Math.min(this.w, 620) - pad * 2;
    var gap = usable * 0.012;                       // between codons
    var cell = (usable - gap * (perCodons - 1)) / perRow;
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

  // where each character of the finished sentence sits, and which of them
  // are letters the gene actually spells
  Unfurl.prototype.lineAt = function (L) {
    if (this._line) return this._line;
    var cx = this.cx;
    var fs = Math.min(this.w * 0.072, 38);
    cx.save();
    cx.font = '400 ' + fs + 'px Fraunces, Georgia, serif';
    var widths = [], total = 0, i;
    for (i = 0; i < LINE.length; i++) {
      var cw = cx.measureText(LINE[i]).width;
      widths.push(cw); total += cw;
    }
    cx.restore();
    // and shrink it, if it would run off the edges of a narrow screen
    var fit = Math.min(1, this.w * 0.88 / total);
    fs *= fit; total *= fit;
    for (i = 0; i < widths.length; i++) widths[i] *= fit;
    var x = this.w / 2 - total / 2, items = [], letters = [];
    for (i = 0; i < LINE.length; i++) {
      var it = { ch: LINE[i], x: x + widths[i] / 2 };
      items.push(it);
      if (/[A-Z]/.test(it.ch)) letters.push(it);
      x += widths[i];
    }
    this._line = { fs: fs, items: items, letters: letters,
                   y: L.y0 + L.rowGap * 2 + L.size * 3.6 };
    return this._line;
  };

  // The ring opens at ATG and unrolls. The break stays put while the rest of
  // the strand swings out, the arc it still subtends closing from a full turn
  // to nothing, so at u = 1 it is a straight line of the same letters.
  Unfurl.prototype.strandPos = function (i, n, now, u, L) {
    var a = this.anchor;
    var cx = a ? a.x : this.w / 2;
    var cy = a ? a.y : this.h / 2;
    var r0 = a ? a.r : Math.min(this.w, this.h) * 0.3;

    var lineLen = Math.min(this.w * 0.88, n * L.cell * 0.62);
    // The strand draws in early. A half-open arc of the ring's full
    // circumference is twice as tall as the ring was, which is taller than
    // the screen, so it cannot keep its length all the way round.
    var sh = clamp(u / 0.45, 0, 1);
    var len = lerp(2 * Math.PI * r0, lineLen, sh * sh * (3 - 2 * sh));
    var theta = 2 * Math.PI * (1 - u);              // what it still subtends
    var s = ((i + 0.5) / n) * len;                  // how far along the strand
    var fold = L.y0 + L.rowGap;                     // the middle row
    var x, y, rot;

    if (theta < 0.002) {
      x = cx + s; y = cy; rot = 0;
    } else {
      var R = len / theta;
      var al = s / R + span(now, "ring") * 0.22 * (1 - u);
      // how tall the arc stands, so it can be held in the middle of the frame
      var extent = 2 * R * Math.pow(Math.sin(Math.min(theta, Math.PI) / 2), 2);
      x = cx + R * Math.sin(al);
      // R - R cos(al) loses its precision as R runs away; this does not
      y = cy - extent / 2 + 2 * R * Math.pow(Math.sin(al / 2), 2);
      rot = al;
    }

    // and the straightening strand slides to where it is going to fold.
    // It has to stay put while it is still a wide loop, or on a narrow screen
    // the loop swings off the left edge on its way round.
    var slide = clamp((u - 0.35) / 0.65, 0, 1);
    slide = slide * slide * (3 - 2 * slide);
    x -= slide * len / 2;
    y += slide * (fold - cy);
    return { x: x, y: y, rot: rot, scale: lineLen / (n * L.cell) };
  };

  // how far through being read codon k is: 0 untouched, 1 done
  function readAt(p, k, n) { return clamp((p * (n + 1) - k) / 1.6, 0, 1); }

  Unfurl.prototype.draw = function (nowMs) {
    var now = (nowMs - this.t0) / 1000;
    var cx = this.cx, L = this.layout(), n = SEQ.length, nC = PROT.length;
    cx.clearRect(0, 0, this.w, this.h);

    var pUnwind = span(now, "unwind");
    var pRead = span(now, "read");
    var pMark = span(now, "mark");
    var pGather = span(now, "gather");
    this.lift = pUnwind;

    var line = this.lineAt(L);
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

    // the reading head, and the bracket it leaves behind
    var c, a0, a2, x1, x2, lc;
    for (c = 0; c < nC; c++) {
      var raw = pRead * (nC + 1) - c;
      lc = clamp(raw / 1.6, 0, 1);
      if (lc <= 0) continue;
      a0 = this.target(c * 3, L);
      a2 = this.target(c * 3 + 2, L);
      x1 = a0.x - L.cell * 0.5;
      x2 = a2.x + L.cell * 0.5;

      var glow = raw < 1.6 ? Math.sin(clamp(raw, 0, 1.6) / 1.6 * Math.PI) : 0;
      if (glow > 0.01) {
        cx.globalAlpha = glow * 0.24;
        cx.fillStyle = CY;
        roundRect(cx, x1, a0.y - L.size * 0.9, x2 - x1, L.size * 1.8, L.size * 0.34);
        cx.fill();
      }

      cx.globalAlpha = 0.4 * lc * (1 - ease(pGather) * 0.8);
      cx.strokeStyle = PROT[c] === "*" ? AM : CY;
      cx.lineWidth = 1.4;
      var yb = a0.y + L.size * 0.95;
      cx.beginPath();
      cx.moveTo(x1, yb - 4); cx.lineTo(x1, yb); cx.lineTo(x2, yb); cx.lineTo(x2, yb - 4);
      cx.stroke();
    }
    cx.globalAlpha = 1;

    // the sequence itself: off the ring, straight, then folded into rows
    var uRoll = ease(clamp(pUnwind / 0.55, 0, 1));
    var fold = clamp((pUnwind - 0.55) / 0.45, 0, 1);
    cx.font = mono;
    for (var i = 0; i < n; i++) {
      var tg = this.target(i, L);
      var sp = this.strandPos(i, n, now, uRoll, L);
      // top row settles first, so the line stacks instead of sliding as one
      var uFold = ease(clamp(fold * 1.3 - Math.floor(i / L.perRow) * 0.15, 0, 1));
      var sz = lerp(lerp(0.62, sp.scale, uRoll), 1, uFold);

      cx.save();
      cx.translate(lerp(sp.x, tg.x, uFold), lerp(sp.y, tg.y, uFold));
      cx.rotate(sp.rot * (1 - uFold));
      cx.scale(sz, sz);
      var lit = readAt(pRead, Math.floor(i / 3), nC);
      var dim = lerp(1, lerp(0.4, 1, lit), uFold);
      cx.globalAlpha = (1 - ease(pGather) * 0.82) * lerp(0.78, 1, uFold) * dim;
      cx.fillStyle = INK;
      cx.fillText(SEQ[i], 0, 0);
      cx.restore();
    }
    cx.globalAlpha = 1;

    // the start codon struck out: its M starts the gene, it does not speak
    if (pMark > 0) {
      var em = ease(pMark);
      var s0 = this.target(0, L), s2 = this.target(2, L);
      var bx1 = s0.x - L.cell * 0.5, bx2 = s2.x + L.cell * 0.5;
      var by1 = s0.y - L.size * 0.95, by2 = s0.y + L.size * 0.95;
      cx.save();
      cx.globalAlpha = Math.min(1, em * 2) * (1 - pGather * 0.4);
      cx.strokeStyle = AM;
      cx.lineWidth = 2.2;
      cx.lineCap = "round";
      var d1 = clamp(em * 1.9, 0, 1);
      cx.beginPath();
      cx.moveTo(bx1, by1);
      cx.lineTo(lerp(bx1, bx2, d1), lerp(by1, by2, d1));
      cx.stroke();
      var d2 = clamp(em * 1.9 - 0.9, 0, 1);
      if (d2 > 0) {
        cx.beginPath();
        cx.moveTo(bx2, by1);
        cx.lineTo(lerp(bx2, bx1, d2), lerp(by1, by2, d2));
        cx.stroke();
      }
      cx.restore();
    }

    // the amino acids: each rises as its codon is read, then the ones that
    // are part of the message close up into the sentence
    var li = 0;
    for (var k = 0; k < nC; k++) {
      var lk = readAt(pRead, k, nC);
      if (lk <= 0) { if (speaks(k)) li++; continue; }
      var ek = ease(clamp(lk * 1.5 - 0.3, 0, 1));
      var mid = this.target(k * 3 + 1, L);
      var ax = mid.x;
      var ay = mid.y - lerp(L.size * 0.8, L.size * 2.5, ek);
      var asz = lerp(0.5, 1, ek) * L.size * 1.5;
      var alpha = ek, eg = 0;

      if (speaks(k)) {
        if (pGather > 0) {
          var tgt = line.letters[li];
          eg = ease(clamp(pGather * 2 - (k / nC), 0, 1));
          ax = lerp(ax, tgt.x, eg);
          ay = lerp(ay, line.y, eg);
          asz = lerp(asz, line.fs, eg);
        }
        li++;
      } else if (pMark > 0) {
        // struck out, then let go of
        alpha *= (1 - ease(pMark) * 0.55) * (1 - pGather);
      }

      cx.save();
      cx.translate(ax, ay);
      cx.font = '400 ' + asz.toFixed(1) + 'px Fraunces, Georgia, serif';
      if (eg < 1) {
        cx.globalAlpha = alpha * (1 - eg);
        cx.fillStyle = PROT[k] === "*" ? AM : CY;
        cx.fillText(PROT[k] === "*" ? "■" : PROT[k], 0, 0);
      }
      if (eg > 0) {
        cx.globalAlpha = alpha * eg;
        cx.fillStyle = INK;
        cx.fillText(PROT[k], 0, 0);
      }
      cx.restore();
    }
    cx.globalAlpha = 1;

    // the punctuation is mine, not the gene's, so it arrives last
    if (pGather > 0.45) {
      var ep = ease(clamp((pGather - 0.45) / 0.55, 0, 1));
      cx.save();
      cx.font = '400 ' + line.fs + 'px Fraunces, Georgia, serif';
      cx.fillStyle = DIM;
      cx.globalAlpha = ep * 0.7;
      for (var m = 0; m < line.items.length; m++) {
        if (line.items[m].ch === ",") cx.fillText(",", line.items[m].x, line.y);
      }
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
  Unfurl.LINE = LINE;
  root.Unfurl = Unfurl;
})(window);
