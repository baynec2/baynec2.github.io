/* The gene on the front of my card, unfurling.
   Card art -> the ring unspools, base by base, into three rows -> the
   first codons are read slowly, the rest quickly -> the letters close up
   into the sentence, a word at a time. Pure 2D canvas. It starts as a
   drawn copy of the card front, so the photo lifted off the real card
   can hand over to it. */
(function (root) {
  "use strict";

  var SEQ = "ATGGACGAGTTCATCAACATCACCGAGCTGTACCACATCCGCGAGTGCCACGCCCGCCTGATCGAGTGA";
  var B = "TCAG";
  var AA = "FFLLSSSSYY**CC*WLLLLPPPPHHQQRRRRIIIMTTTTNNKKSSRRVVVVAAAADDEEGGGG";
  var CY = "#36b6d1", AM = "#f2b24c", INK = "#eef3f8", SOFT = "#aebdcb";
  var LINE = "DEFINITELY HIRE CHARLIE";

  // How the front of the card is laid out, so the drawn copy lands on the
  // photo of the real one. Clockwise from the top: 5′, a gap, the gene,
  // a gap, 3′, each in its own slot. Sizes are fractions of the ring's
  // radius (the centres of the letters).
  var CARD = {
    slots: SEQ.length + 6,
    first: 3,               // the slot ATG's A sits in
    font: 0.072,            // letter size
    mono: 0.00408,          // monogram units -> px, per px of radius
    monoC: [86, 120]        // the monogram's middle, in its own units
  };
  var MONO = [
    "M136 14 C110 4 84 6 76 30 C72 44 72 60 71 80 L66.1 233",
    "M130.16 107.00 A66 66 0 1 0 130.16 173.00",
    "M70 153 C94 136 152 130 162 180 C169 216 138 236 112 233 C98 231 88 228 84 222",
    "M44 122 L112 122"
  ];
  var SANS = "600 {px}px Helvetica, Arial, sans-serif";
  var SERIF = "400 {px}px Fraunces, Georgia, serif";
  var MONOF = "600 {px}px ui-monospace, SFMono-Regular, Menlo, monospace";
  function font(f, px) { return f.replace("{px}", px.toFixed(1)); }

  function aa(c) {
    var i = B.indexOf(c[0]), j = B.indexOf(c[1]), k = B.indexOf(c[2]);
    return (i < 0 || j < 0 || k < 0) ? "" : AA[16 * i + 4 * j + k];
  }

  var PROT = [];
  for (var q = 0; q + 3 <= SEQ.length; q += 3) PROT.push(aa(SEQ.slice(q, q + 3)));
  var nB = SEQ.length, nC = PROT.length;

  // ATG starts the gene, so its M is punctuation rather than message, and
  // shows as play; the last codon is the stop, and shows as stop.
  var START = 0, STOP = nC - 1;
  function speaks(k) { return k !== START && k !== STOP; }

  // ---- timeline, in seconds ------------------------------------------------

  var T = {
    art:    [0.0, 0.45],  // the drawn card fades in over the photo of it
    unwind: [1.0, 3.3]    // the ring unspools into the rows, from ATG on
  };
  // The first codons are read slowly, with a caption, so the rule is plain:
  // three letters, one amino acid. Then it picks up speed.
  var PACE = [0.95, 1.05, 0.95, 0.5, 0.3, 0.2];
  var STEP = 0.11;
  var GLOW = 1.6;              // how many of its steps each codon stays lit for
  var READ = [];               // when each codon starts being read, and its step
  (function () {
    var t = 3.45;
    for (var k = 0; k < nC; k++) {
      var d = k < PACE.length ? PACE[k] : STEP;
      READ.push({ at: t, d: d });
      t += d;
    }
  })();
  var READ_END = READ[nC - 1].at + READ[nC - 1].d * GLOW;
  var CAPTIONS = [
    { k: 0, codon: "ATG", say: "start" },
    { k: 1, codon: "GAC", say: "D" },
    { k: 2, codon: "GAG", say: "E" },
    { k: 3, line: "…you get the idea" }
  ];
  // the sentence comes together a word at a time, each word left to right
  var WORDS = LINE.split(" ");
  var GATHER = READ_END + 0.35;
  var WORD_GAP = 0.5, LETTER_GAP = 0.035, FLY = 0.75;
  var LONGEST = Math.max.apply(null, WORDS.map(function (w) { return w.length; }));
  var GATHER_END = GATHER + (WORDS.length - 1) * WORD_GAP + (LONGEST - 1) * LETTER_GAP + FLY;
  var END = GATHER_END + 0.3;

  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function ease(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function smooth(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }
  function span(now, k) { var s = T[k]; return clamp((now - s[0]) / (s[1] - s[0]), 0, 1); }
  function lerp(a, b, t) { return a + (b - a) * t; }

  // how far through being read codon k is: in its own steps, and 0..1
  function steps(now, k) { return (now - READ[k].at) / READ[k].d; }
  function readAt(now, k) { return clamp(steps(now, k) / GLOW, 0, 1); }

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

  // play and stop, drawn rather than typed, so no phone turns them into emoji
  function glyph(cx, k, hs) {
    cx.beginPath();
    if (k === START) {
      cx.moveTo(-hs * 0.8, -hs);
      cx.lineTo(hs * 1.05, 0);
      cx.lineTo(-hs * 0.8, hs);
    } else {
      cx.rect(-hs * 0.85, -hs * 0.85, hs * 1.7, hs * 1.7);
    }
    cx.closePath();
    cx.fill();
  }

  function Unfurl(canvas) {
    this.cv = canvas;
    this.cx = canvas.getContext("2d");
    this.t0 = 0;
    this.running = false;
    this.anchor = null;          // {x, y, r}: where the ring starts, css px
    this.reserve = 0;            // px kept clear at the bottom, for buttons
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
    this._line = null;           // measured against the size, so it has to go
  };

  Unfurl.prototype.start = function (anchor) {
    this.anchor = anchor || null;
    this.t0 = performance.now();
    this.running = true;
  };

  // straight to the last frame, for anyone who would rather not watch it move
  Unfurl.prototype.finish = function () {
    this.t0 = performance.now() - END * 1000;
  };

  // how far the drawn card has faded in, so the photo can go as it arrives
  Unfurl.prototype.artIn = function (nowMs) {
    return clamp(((nowMs - this.t0) / 1000 - T.art[0]) / (T.art[1] - T.art[0]), 0, 1);
  };

  Unfurl.prototype.ring = function () {
    var a = this.anchor;
    return {
      x: a ? a.x : this.w / 2,
      y: a ? a.y : this.h / 2,
      r: a ? a.r : Math.min(this.w * 0.42, this.h * 0.3)
    };
  };

  // where base i lives once the ring has opened: three rows of whole
  // codons, the last row short if the gene does not divide by three
  Unfurl.prototype.layout = function () {
    var rows = 3, perCodons = Math.ceil(nB / 3 / rows), perRow = perCodons * 3;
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

  // where each letter of the finished sentence sits: one word to a line,
  // each line centred, the block under the rows
  Unfurl.prototype.lineAt = function (L) {
    if (this._line) return this._line;
    var cx = this.cx;
    var fs = Math.min(this.w * 0.12, 54);
    cx.save();
    cx.font = font(SERIF, fs);
    var widths = WORDS.map(function (wd) {
      var ws = [];
      for (var i = 0; i < wd.length; i++) ws.push(cx.measureText(wd[i]).width);
      return ws;
    });
    cx.restore();
    // shrink, if the longest word would run off the edges of a narrow screen
    var widest = Math.max.apply(null, widths.map(function (ws) {
      return ws.reduce(function (a, b) { return a + b; }, 0);
    }));
    var fit = Math.min(1, this.w * 0.88 / widest);
    fs *= fit;
    var lead = fs * 1.12;
    var top = L.y0 + L.rowGap * 2 + L.size * 2.6 + fs * 0.5;
    // and lift the block, if it would run into the buttons on a short one;
    // then it sits over the rows, so they have to get out of its way
    var room = this.h - this.reserve - fs * 0.6 - lead * (WORDS.length - 1);
    var over = top > room;
    top = Math.min(top, room);
    var letters = [];
    for (var j = 0; j < WORDS.length; j++) {
      var ws = widths[j], total = 0, k;
      for (k = 0; k < ws.length; k++) total += ws[k] * fit;
      var x = this.w / 2 - total / 2;
      for (k = 0; k < ws.length; k++) {
        letters.push({ ch: WORDS[j][k], x: x + ws[k] * fit / 2, y: top + j * lead,
                       at: GATHER + j * WORD_GAP + k * LETTER_GAP });
        x += ws[k] * fit;
      }
    }
    this._line = { fs: fs, letters: letters, fade: over ? 0.97 : 0.82 };
    return this._line;
  };

  Unfurl.prototype.draw = function (nowMs) {
    var now = (nowMs - this.t0) / 1000;
    var cx = this.cx, L = this.layout(), rg = this.ring();
    cx.clearRect(0, 0, this.w, this.h);

    var pArt = span(now, "art");
    var pUnwind = span(now, "unwind");
    var pGather = clamp((now - GATHER) / 1.6, 0, 1);
    var line = this.lineAt(L);
    var rowsFade = 1 - ease(pGather) * line.fade;
    var mono = font(MONOF, L.size);
    var sans = font(SANS, L.size);
    var cardSz = (CARD.font * rg.r) / L.size;     // card letters, against L.size
    cx.textAlign = "center";
    cx.textBaseline = "middle";

    // ---- the reading head, and the bracket it leaves behind ----
    for (var c = 0; c < nC; c++) {
      var raw = steps(now, c);
      var lc = clamp(raw / GLOW, 0, 1);
      if (lc <= 0) continue;
      var a0 = this.target(c * 3, L), a2 = this.target(c * 3 + 2, L);
      var x1 = a0.x - L.cell * 0.5, x2 = a2.x + L.cell * 0.5;

      var glow = raw < GLOW ? Math.sin(clamp(raw, 0, GLOW) / GLOW * Math.PI) : 0;
      if (glow > 0.01) {
        cx.globalAlpha = glow * 0.24;
        cx.fillStyle = speaks(c) ? CY : AM;
        roundRect(cx, x1, a0.y - L.size * 0.9, x2 - x1, L.size * 1.8, L.size * 0.34);
        cx.fill();
      }

      cx.globalAlpha = 0.4 * lc * rowsFade;
      cx.strokeStyle = speaks(c) ? CY : AM;
      cx.lineWidth = 1.4;
      var yb = a0.y + L.size * 0.95;
      cx.beginPath();
      cx.moveTo(x1, yb - 4); cx.lineTo(x1, yb); cx.lineTo(x2, yb); cx.lineTo(x2, yb - 4);
      cx.stroke();
    }
    cx.globalAlpha = 1;

    // ---- the card's own furniture: the monogram, the 5′ and 3′ ----
    // They are the card's, not the gene's, so they go first: the monogram
    // before the first row has filled in over it.
    var gone = ease(clamp(pUnwind / 0.35, 0, 1));
    if (gone < 1 && pArt > 0) {
      if (!this._mono && root.Path2D) this._mono = MONO.map(function (d) { return new Path2D(d); });
      if (this._mono) {
        var ms = CARD.mono * rg.r * (1 - 0.12 * gone);
        cx.save();
        cx.globalAlpha = pArt * (1 - gone);
        cx.translate(rg.x, rg.y);
        cx.scale(ms, ms);
        cx.translate(-CARD.monoC[0], -CARD.monoC[1]);
        cx.strokeStyle = INK;
        cx.lineWidth = 7;
        cx.lineCap = "round";
        cx.lineJoin = "round";
        for (var mp = 0; mp < this._mono.length; mp++) cx.stroke(this._mono[mp]);
        cx.restore();
      }
    }
    var pa = pArt * (1 - ease(clamp(pUnwind / 0.15, 0, 1)));
    if (pa > 0) {
      var primes = ["5", "′", "3", "′"], pSlot = [0, 1, nB + 4, nB + 5];
      cx.font = sans;
      cx.fillStyle = INK;
      for (var pi = 0; pi < 4; pi++) {
        var pang = 2 * Math.PI * pSlot[pi] / CARD.slots;
        cx.save();
        cx.translate(rg.x + rg.r * Math.sin(pang), rg.y - rg.r * Math.cos(pang));
        cx.rotate(pang);
        cx.scale(cardSz, cardSz);
        cx.globalAlpha = pa;
        cx.fillText(primes[pi], 0, 0);
        cx.restore();
      }
    }

    // ---- the bases: the ring unspools from ATG, each letter lifting off
    // in turn and flying to its place, so the rows fill in reading order ----
    for (var i = 0; i < nB; i++) {
      var ang = 2 * Math.PI * (CARD.first + i) / CARD.slots;
      var rx = rg.x + rg.r * Math.sin(ang), ry = rg.y - rg.r * Math.cos(ang);
      var tg = this.target(i, L);
      var qf = clamp((pUnwind - 0.6 * i / nB) / 0.4, 0, 1);
      var e = ease(qf);
      // it comes up off the ring before it heads for its row
      var up = Math.sin(Math.PI * e) * rg.r * 0.14;
      var x = lerp(rx, tg.x, e) + Math.sin(ang) * up;
      var y = lerp(ry, tg.y, e) - Math.cos(ang) * up;
      var rot = ang > Math.PI ? ang - 2 * Math.PI : ang;
      var sz = lerp(cardSz, 1, e);
      var face = smooth(qf / 0.6);           // card lettering -> reading font

      cx.save();
      cx.translate(x, y);
      cx.rotate(rot * (1 - e));
      cx.scale(sz, sz);
      var lit = readAt(now, Math.floor(i / 3));
      var dim = lerp(1, lerp(0.4, 1, lit), e);
      var al = pArt * rowsFade * dim;
      cx.fillStyle = INK;
      if (face < 1) {
        cx.font = sans;
        cx.globalAlpha = al * (1 - face);
        cx.fillText(SEQ[i], 0, 0);
      }
      if (face > 0) {
        cx.font = mono;
        cx.globalAlpha = al * face;
        cx.fillText(SEQ[i], 0, 0);
      }
      cx.restore();
    }
    cx.globalAlpha = 1;

    // ---- the caption over the slow codons ----
    this.caption(now, L);

    // ---- the amino acids: each rises as its codon is read, then the
    // ones that are part of the message close up into the sentence ----
    var li = 0;
    for (var k = 0; k < nC; k++) {
      var lk = readAt(now, k);
      if (lk <= 0) { if (speaks(k)) li++; continue; }
      var ek = ease(clamp(lk * 1.5 - 0.3, 0, 1));
      var mid = this.target(k * 3 + 1, L);
      var ax = mid.x;
      var ay = mid.y - lerp(L.size * 0.8, L.size * 2.5, ek);
      var asz = lerp(0.5, 1, ek) * L.size * 1.5;
      var alpha = ek, eg = 0;

      if (speaks(k)) {
        var tgt = line.letters[li];
        eg = ease(clamp((now - tgt.at) / FLY, 0, 1));
        if (eg > 0) {
          ax = lerp(ax, tgt.x, eg);
          ay = lerp(ay, tgt.y, eg);
          asz = lerp(asz, line.fs, eg);
        }
        li++;
      } else {
        // play and stop are the gene's punctuation, not its message:
        // they bow out as the letters close up
        alpha *= 1 - ease(clamp(pGather * 2, 0, 1));
      }

      cx.save();
      cx.translate(ax, ay);
      if (!speaks(k)) {
        cx.globalAlpha = alpha;
        cx.fillStyle = AM;
        glyph(cx, k, asz * 0.3);
      } else {
        cx.font = font(SERIF, asz);
        if (eg < 1) {
          cx.globalAlpha = alpha * (1 - eg);
          cx.fillStyle = CY;
          cx.fillText(PROT[k], 0, 0);
        }
        if (eg > 0) {
          cx.globalAlpha = alpha * eg;
          cx.fillStyle = INK;
          cx.fillText(PROT[k], 0, 0);
        }
      }
      cx.restore();
    }
    cx.globalAlpha = 1;

    if (now > END && this.running) {
      this.running = false;
      if (this.onDone) this.onDone();
    }
    return now;
  };

  // "GAC → D", centred above the rows, while that codon is read slowly
  Unfurl.prototype.caption = function (now, L) {
    var cx = this.cx;
    var y = L.y0 - L.size * 5.4, px = clamp(L.size * 1.25, 15, 20);
    for (var j = 0; j < CAPTIONS.length; j++) {
      var cp = CAPTIONS[j], r = READ[cp.k];
      var from = r.at, to = cp.line ? r.at + 1.3 : r.at + r.d;
      var a = Math.min(smooth((now - from) / 0.18), smooth((to - now) / 0.18));
      if (a <= 0) continue;
      cx.save();
      cx.globalAlpha = a;
      cx.textBaseline = "middle";
      if (cp.line) {
        cx.font = "italic " + font(SERIF, px * 1.05);
        cx.fillStyle = SOFT;
        cx.textAlign = "center";
        cx.fillText(cp.line, this.w / 2, y);
      } else {
        // the codon in the reading font, an arrow, then what it means
        var mf = font(MONOF, px), af = font(SERIF, px), sf = font(SERIF, px * 1.25);
        var itf = "italic " + font(SERIF, px * 1.02), arrow = "  →  ";
        var isStart = cp.say === "start";
        cx.font = mf; var w1 = cx.measureText(cp.codon).width;
        cx.font = af; var w2 = cx.measureText(arrow).width;
        var w3;
        if (isStart) { cx.font = itf; w3 = px * 0.9 + cx.measureText("start").width; }
        else { cx.font = sf; w3 = cx.measureText(cp.say).width; }
        var x = this.w / 2 - (w1 + w2 + w3) / 2;
        cx.textAlign = "left";
        cx.font = mf; cx.fillStyle = INK; cx.fillText(cp.codon, x, y); x += w1;
        cx.font = af; cx.fillStyle = SOFT; cx.fillText(arrow, x, y); x += w2;
        if (isStart) {
          cx.fillStyle = AM;
          cx.save(); cx.translate(x + px * 0.3, y); glyph(cx, START, px * 0.34); cx.restore();
          cx.font = itf;
          cx.fillText("start", x + px * 0.9, y);
        } else {
          cx.font = sf; cx.fillStyle = CY; cx.fillText(cp.say, x, y);
        }
      }
      cx.restore();
    }
  };

  Unfurl.END = END;
  Unfurl.SEQ = SEQ;
  Unfurl.PROT = PROT.join("");
  Unfurl.LINE = LINE;
  root.Unfurl = Unfurl;
})(window);
