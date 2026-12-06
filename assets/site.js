// Hero photo switcher: "Another photo" cycles through places I've been.
(function () {
  var photos = [
    { src: "images/aerial/cove-2880.jpg", small: "images/aerial/cove-1200.jpg", cap: "Sayulita, Mexico", alt: "Aerial view of a rocky cove and beach in Sayulita, Mexico" },
    { src: "images/hero-2880.jpg", small: "images/hero-1600.jpg", cap: "La Jolla Shores, San Diego", alt: "Surfers and a breaking wave at La Jolla Shores, seen from above" },
    { src: "images/GreatSandDunes.jpeg", cap: "Great Sand Dunes, Colorado", alt: "Sand dunes under tall clouds with mountains behind" },
    { src: "images/IMG_011.jpeg", cap: "Arches, Utah", alt: "A long sandstone arch in Arches National Park" },
    { src: "images/aerial/night-mountain-2400.jpg", small: "images/aerial/night-mountain-1200.jpg", cap: "Banff, during a Keystone Symposia conference", alt: "A snowy mountain at night framed by pine trees, Banff" },
    { src: "images/Colorado_Morning.jpeg", cap: "Morning fog, Colorado", alt: "Morning fog filling a forested valley in Colorado" }
  ];

  function init() {
    var img = document.getElementById("ph");
    var cap = document.getElementById("cap");
    var btn = document.getElementById("next");
    if (!img || !cap || !btn) return;
    var i = 0;

    btn.addEventListener("click", function () {
      i = (i + 1) % photos.length;
      var p = photos[i];
      // checked per click, so rotating the phone picks the right size
      var narrow = window.matchMedia("(max-width: 900px)").matches;
      var url = narrow && p.small ? p.small : p.src;
      btn.disabled = true;
      img.style.opacity = 0;
      var pre = new Image();
      pre.onload = pre.onerror = function () {
        img.removeAttribute("srcset");
        img.src = url;
        img.alt = p.alt;
        cap.textContent = p.cap;
        img.style.opacity = 1;
        btn.disabled = false;
      };
      pre.src = url;
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();

// The About map: pans and zooms to each stop on the timeline as it scrolls past.
(function () {
  function init() {
    var map = document.querySelector(".map");
    var zoomed = document.querySelector(".mapz");
    var stops = Array.prototype.slice.call(document.querySelectorAll(".steps li[data-city]"));
    if (!map || !zoomed || !stops.length) return;

    var W = parseFloat(map.getAttribute("data-w"));
    var H = parseFloat(map.getAttribute("data-h"));
    var labels = Array.prototype.slice.call(document.querySelectorAll(".lab"));
    var pins = {};
    Array.prototype.forEach.call(document.querySelectorAll(".pin"), function (p) {
      pins[p.getAttribute("data-city")] = p;
    });
    var segs = Array.prototype.slice.call(document.querySelectorAll(".route .seg"));
    segs.forEach(function (s) {
      s._len = s.getTotalLength();     // in map units
    });

    var order = ["home", "dickinson", "uva", "kaleido", "ucsd"];
    var current = null;
    var youPin = document.querySelector(".pin.you");
    var youLab = document.querySelector(".lab.you");
    var asked = false;

    // the map's projection, so any latitude and longitude can be placed on it
    var PR = {
      minx: parseFloat(map.getAttribute("data-minx")), maxx: parseFloat(map.getAttribute("data-maxx")),
      miny: parseFloat(map.getAttribute("data-miny")), maxy: parseFloat(map.getAttribute("data-maxy")),
      k: parseFloat(map.getAttribute("data-k"))
    };
    function project(lon, lat) {
      return { x: (lon * PR.k - PR.minx) / (PR.maxx - PR.minx) * W,
               y: (-lat - PR.miny) / (PR.maxy - PR.miny) * H };
    }

    // When the last stop comes up, ask where the reader is and, if they are on
    // this map, finish there instead of in La Jolla. Quietly skipped if the
    // lookup is blocked, fails, or lands outside the lower 48.
    function findReader(i) {
      if (asked || i !== stops.length - 1 || !youPin || !window.fetch) return;
      asked = true;
      var stop = false;
      var done = setTimeout(function () { stop = true; }, 4000);
      fetch("https://get.geojs.io/v1/ip/geo.json").then(function (r) {
        return r.ok ? r.json() : null;
      }).then(function (d) {
        clearTimeout(done);
        if (stop || !d) return;
        var lat = parseFloat(d.latitude), lon = parseFloat(d.longitude);
        if (!isFinite(lat) || !isFinite(lon)) return;
        var p = project(lon, lat);
        if (p.x < 40 || p.x > W - 40 || p.y < 25 || p.y > H - 25) return;  // not on this map
        var where = d.city || d.region || "";
        youPin.querySelector(".halo").setAttribute("cx", p.x);
        youPin.querySelector(".halo").setAttribute("cy", p.y);
        youPin.querySelector(".dot").setAttribute("cx", p.x);
        youPin.querySelector(".dot").setAttribute("cy", p.y);
        youLab.setAttribute("data-x", p.x);
        youLab.setAttribute("data-y", p.y);
        youLab.querySelector(".l1").textContent = where;
        var last = stops[stops.length - 1];
        last.setAttribute("data-city", "you");
        last.setAttribute("data-zoom", "3.2");
        var line = last.querySelector("p");
        if (line) line.textContent = "Looking for what\u2019s next \u2014 maybe near you.";
        if (current === stops.length - 1) { current = null; show(stops.length - 1); }
      }).catch(function () {});
    }

    function show(i) {
      if (i === current) return;
      current = i;
      var li = stops[i];
      var city = li.getAttribute("data-city");
      var k = parseFloat(li.getAttribute("data-zoom")) || 1;
      // a phone is portrait, so the map is cropped to a sliver at desktop zooms:
      // pull back to keep a sensible amount of country in frame
      if (window.innerWidth < 860) k *= 0.62;
      var pin = pins[city];
      if (!pin) return;
      var dot = pin.querySelector(".dot");
      var cx = parseFloat(dot.getAttribute("cx"));
      var cy = parseFloat(dot.getAttribute("cy"));
      // keep the city in the middle of the frame at this zoom
      zoomed.style.transform = "translate(" + (W / 2 - k * cx).toFixed(1) + "px," +
                               (H / 2 - k * cy).toFixed(1) + "px) scale(" + k + ")";
      // pins keep their size however far in the map is zoomed
      zoomed.style.setProperty("--inv", (1 / k).toFixed(4));
      map.classList.toggle("close", k >= 3);
      // labels sit on the map but keep their size, and the second line
      // only earns its place once the map is in close
      // the svg covers the stage, so work out how many screen px one map unit is,
      // and size the labels against that rather than against the map
      var vs = Math.max((map.clientWidth || W) / W, (map.clientHeight || H) / H);
      var ls = 22 / (34 * k * vs);
      // the legs are drawn with non-scaling-stroke, so their dash pattern lives in
      // screen pixels: the length that hides a leg has to be measured there too
      segs.forEach(function (s) {
        if (s._len > 0) s.style.setProperty("--len", (s._len * k * vs).toFixed(1));
      });
      labels.forEach(function (l) {
        l.setAttribute("transform", "translate(" + l.getAttribute("data-x") + " " +
          l.getAttribute("data-y") + ") scale(" + ls.toFixed(5) + ")");
        var mine = l.getAttribute("data-city") === city;
        l.classList.toggle("on", mine);
        l.classList.toggle("deep", mine && k >= 3);
      });
      var reached = city === "you" ? order.length - 1 : order.indexOf(city);
      if (youPin) youPin.classList.toggle("on", city === "you");
      order.forEach(function (id, n) {
        var p = pins[id];
        if (!p) return;
        p.classList.toggle("seen", n <= reached);
        p.classList.toggle("on", city !== "you" && n === reached);
      });
      segs.forEach(function (s, n) {
        s.classList.toggle("on", n < reached);
        s.classList.toggle("latest", n === reached - 1);
      });
      stops.forEach(function (el, n) { el.classList.toggle("on", n === i); });
      findReader(i);
    }

    if (!("IntersectionObserver" in window)) { show(0); return; }

    var seen = {};
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { seen[stops.indexOf(e.target)] = e.isIntersecting; });
      for (var i = 0; i < stops.length; i++) {
        if (seen[i]) { show(i); break; }
      }
    }, { rootMargin: "-50% 0px -50% 0px" });

    stops.forEach(function (li) { io.observe(li); });
    requestAnimationFrame(function () { map.classList.add("ready"); });
    window.addEventListener("resize", function () { var c = current; current = null; show(c || 0); });
    show(0);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
