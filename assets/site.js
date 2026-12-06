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
    var stops = Array.prototype.slice.call(document.querySelectorAll(".path li[data-city]"));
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
      var len = s.getTotalLength();
      s.style.setProperty("--len", len.toFixed(1));
    });

    var order = ["home", "dickinson", "uva", "kaleido", "ucsd"];
    var current = null;

    function show(i) {
      if (i === current) return;
      current = i;
      var li = stops[i];
      var city = li.getAttribute("data-city");
      var k = parseFloat(li.getAttribute("data-zoom")) || 1;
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
      labels.forEach(function (l) {
        l.setAttribute("transform", "translate(" + l.getAttribute("data-x") + " " +
          l.getAttribute("data-y") + ") scale(" + (1 / k).toFixed(4) + ")");
        var mine = l.getAttribute("data-city") === city;
        l.classList.toggle("on", mine);
        l.classList.toggle("deep", mine && k >= 3);
      });
      var reached = order.indexOf(city);
      order.forEach(function (id, n) {
        var p = pins[id];
        if (!p) return;
        p.classList.toggle("seen", n <= reached);
        p.classList.toggle("on", n === reached);
      });
      segs.forEach(function (s, n) { s.classList.toggle("on", n < reached); });
    }

    if (!("IntersectionObserver" in window)) { show(0); return; }

    var seen = {};
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { seen[stops.indexOf(e.target)] = e.isIntersecting; });
      for (var i = 0; i < stops.length; i++) {
        if (seen[i]) { show(i); break; }
      }
    }, { rootMargin: "-45% 0px -45% 0px" });

    stops.forEach(function (li) { io.observe(li); });
    show(0);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
