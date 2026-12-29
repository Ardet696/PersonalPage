/* Projects page: one drawing for each project, showing the idea it is built on. */
(function () {
  "use strict";
  var S = window.Schematic;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    document.querySelectorAll("video").forEach(function (v) { v.autoplay = false; v.pause(); });
  }
  var figures = document.querySelectorAll(".figure");
  if (!S.supported()) { figures.forEach(function (f) { f.hidden = true; }); return; }

  /* Pin HTML labels to points in the drawing */
  function labels(figure, points) {
    return function (project) {
      Object.keys(points).forEach(function (key) {
        var p = points[key](), at = project(p[0], p[1]);
        figure.querySelector('[data-label="' + key + '"]').style.transform =
          "translate(" + at[0] + "px," + at[1] + "px) translate(" + (p[2] || "-50%,-100%") + ")";
      });
    };
  }

  /* Leader: from the end of a bullet title, down the gutter, into the side of its drawing */
  document.querySelectorAll("[data-points-to]").forEach(function (item) {
    var stage = document.querySelector("#" + item.dataset.pointsTo + " .figure-stage");
    var grid = item.closest(".grid"), ns = "http://www.w3.org/2000/svg";
    var svg = document.createElementNS(ns, "svg"), text = document.createRange();
    var line = svg.appendChild(document.createElementNS(ns, "path"));
    var head = svg.appendChild(document.createElementNS(ns, "path"));
    svg.setAttribute("class", "leader");
    svg.setAttribute("aria-hidden", "true");
    line.setAttribute("pathLength", "1");
    text.selectNodeContents(item.querySelector("b"));
    grid.appendChild(svg);
    function place() {
      var g = grid.getBoundingClientRect(), t = text.getBoundingClientRect(), f = stage.getBoundingClientRect();
      var style = getComputedStyle(grid);
      var gutter = Math.min(parseFloat(style.columnGap), parseFloat(style.paddingRight)) / 2;
      var x0 = t.right - g.left + 10, y0 = t.top - g.top + t.height / 2;
      var x1 = f.right - g.left + gutter, y1 = f.top - g.top + f.height / 2;
      /* The ring is 4.6 units in radius, in a view of 11.4 by 8.6 */
      var x2 = f.left - g.left + f.width / 2 + 5 * Math.min(f.width / 11.4, f.height / 8.6);
      line.setAttribute("d", "M" + x0 + " " + y0 + "H" + x1 + "V" + y1 + "H" + x2);
      head.setAttribute("d", "M" + (x2 + 9) + " " + (y1 - 5) + "L" + x2 + " " + y1 + "l9 5");
    }
    new ResizeObserver(place).observe(grid);
    if (document.fonts) document.fonts.ready.then(place);
  });

  /* ---------- Ring buffer: one writer, one reader, no lock ---------- */
  (function () {
    var figure = document.getElementById("ring-buffer");
    if (!figure) return;
    var m = new S.Model(), N = 16, i, k;
    for (i = 0; i < N; i++) {
      var part = m.part("slot" + i), pts = [], a0 = (i + 0.06) / N * 2 * Math.PI, a1 = (i + 0.94) / N * 2 * Math.PI;
      pts.push([2.9 * Math.cos(a0), 2.9 * Math.sin(a0)], [4.6 * Math.cos(a0), 4.6 * Math.sin(a0)]);
      pts.push([4.6 * Math.cos(a1), 4.6 * Math.sin(a1)], [2.9 * Math.cos(a1), 2.9 * Math.sin(a1)]);
      m.prism(part, pts, 0, 0.7, { weight: 1.2 });
    }
    /* Heads: downward pointers */
    ["write", "read"].forEach(function (name) {
      var p = m.part(name), r = 0.42, top = [[-r, -r], [r, -r], [r, r], [-r, r]];
      for (k = 0; k < 4; k++) {
        var a = top[k], b = top[(k + 1) % 4];
        m.tri(p, [a[0], 0.95, a[1]], [b[0], 0.95, b[1]], [0, 0, 0]);
        m.line(p, [a[0], 0.95, a[1]], [b[0], 0.95, b[1]], { weight: 1.3 });
        m.line(p, [a[0], 0.95, a[1]], [0, 0, 0], { weight: 1.3 });
      }
      m.quad(p, [-r, 0.95, -r], [r, 0.95, -r], [r, 0.95, r], [-r, 0.95, r]);
    });
    var W = m.names.write, R = m.names.read;
    var write = 9, read = 0, wPos = 9, rPos = 0, wClock = 0, rClock = 0, burst = false;
    function place(s, part, pos) {
      var a = (pos + 0.5) / N * 2 * Math.PI;
      s.off[part * 3] = 3.75 * Math.cos(a);
      s.off[part * 3 + 1] = 1.05;
      s.off[part * 3 + 2] = 3.75 * Math.sin(a);
    }
    var d = S.draw(figure.querySelector("canvas"), {
      model: m, yaw: 0.35, pitch: 0.62, bounds: { w: 11.4, h: 8.6, x: 0, y: 0.7 },
      update: function (s, dt) {
        s.draw = s.still ? 1 : Math.min(1, s.time / 1.2);
        if (!s.still && s.time > 1.2) {
          /* The audio callback drains at a steady rate. The decoder refills in bursts. */
          rClock += dt; wClock += dt;
          if (rClock > 0.42) { rClock = 0; if (read < write) read++; }
          if (write - read <= 4) burst = true;
          if (write - read >= N - 2) burst = false;
          if (burst && wClock > 0.13) { wClock = 0; write++; }
        }
        wPos = s.still ? write : S.approach(wPos, write, dt, 16);
        rPos = s.still ? read : S.approach(rPos, read, dt, 12);
        for (i = 0; i < N; i++) {
          var full = ((i - read) % N + N) % N < write - read ? 1 : 0;
          s.fill[i] = s.still ? full : S.approach(s.fill[i], s.time > 1 ? full : 0, dt, 18);
          s.level[i] = 0.7;
        }
        s.level[W] = s.level[R] = 1;
        place(s, W, wPos); place(s, R, rPos);
      }
    });
    if (d.state.still) d.step(0);
  })();

  /* ---------- Layers: presentation, business, persistence ---------- */
  (function () {
    var figure = document.getElementById("layers");
    if (!figure) return;
    var m = new S.Model(), i;
    var store = m.part("persistence"), low = m.part("lowInterface"), logic = m.part("business"),
        high = m.part("highInterface"), view = m.part("presentation");
    function plate(p) { m.prism(p, S.chamfer(8, 5.4, 0.4), -0.18, 0, { weight: 1.3 }); }
    function dashed(p) {
      var pts = S.chamfer(8, 5.4, 0.4);
      pts.forEach(function (a, j) {
        var b = pts[(j + 1) % pts.length];
        m.line(p, [a[0], 0, a[1]], [b[0], 0, b[1]], { dashed: true, quiet: true });
      });
    }
    plate(store); plate(logic); plate(view); dashed(low); dashed(high);

    m.cylinder(store, -1.9, 0, 0, 1.05, 0.3); m.cylinder(store, -1.9, 0.3, 0, 1.05, 0.3); m.cylinder(store, -1.9, 0.6, 0, 1.05, 0.3);
    m.box(store, 0.8, 0, -1.2, 2.2, 0.25, 2.4);
    m.box(logic, -2.9, 0, -1.5, 1.7, 0.55, 1.3); m.box(logic, -2.9, 0, 0.4, 1.7, 0.55, 1.3); m.box(logic, 0.4, 0, -1.2, 2.3, 0.8, 2.4);
    m.trace(logic, [[-1.2, 0.01, -0.85], [-0.6, 0.01, -0.85], [0, 0.01, -0.4], [0.4, 0.01, -0.4]], null);
    m.trace(logic, [[-1.2, 0.01, 1.05], [-0.6, 0.01, 1.05], [0, 0.01, 0.5], [0.4, 0.01, 0.5]], null);
    /* Caffeine falling through the day, as on the app's dashboard */
    for (i = 0; i < 12; i++) m.box(view, -3.2 + i * 0.54, 0, -0.6, 0.38, 0.15 + 1.5 * Math.pow(0.84, i), 1.1);

    /* A call goes down through both interfaces */
    var stops = [view, high, logic, low, store], total = 8;
    [[3.4, 2.1], [-3.4, 2.1]].forEach(function (c, side) {
      for (i = 0; i < 4; i++) {
        var a = side ? stops[4 - i] : stops[i], b = side ? stops[3 - i] : stops[i + 1];
        m.line(a, [c[0], 0, c[1]], [c[0], 0, c[1]], {
          partB: b, quiet: true, order: 0, run: [i * 2, i * 2 + 2, total, side ? 6.5 : 0]
        });
      }
    });

    var open = 0, bounds = { w: 13.2, h: 12.6, x: 1.6, y: 0.35 };
    function anchor(part) { return function () { return [[4, 0, 2.3], part, "10px,-50%"]; }; }
    var d = S.draw(figure.querySelector("canvas"), {
      model: m, yaw: -0.6, pitch: 0.5, bounds: bounds,
      update: function (s, dt) {
        /* Narrow screens: make room for the labels on the right */
        var narrow = figure.clientWidth < 480;
        bounds.w = narrow ? 15.5 : 13.2;
        bounds.x = narrow ? 2.7 : 1.6;
        s.draw = s.still ? 1 : Math.min(1, s.time / 1.2);
        open = s.still ? 1 : S.ease((s.time - 1) / 1.4);
        stops.forEach(function (p, j) { s.off[p * 3 + 1] = (2 - j) * (0.5 + 1.45 * open); });
        s.level[store] = s.level[logic] = s.level[view] = 0.78;
        s.level[low] = s.level[high] = 0.55;
      },
      after: labels(figure, { presentation: anchor(view), business: anchor(logic), persistence: anchor(store) })
    });
    if (d.state.still) d.step(0);
  })();
})();
