/* Timeline on the landing page. The entries are the list in index.html; this draws the scale,
   moves the pointer to the entry nearest the mouse and grows the bonsai to that date. */
(function () {
  "use strict";
  var root = document.getElementById("timeline");
  if (!root) return;
  var START = [2022, 7], END = [2027, 7], NS = "http://www.w3.org/2000/svg";

  function months(year, month) { return (year - START[0]) * 12 + month - START[1]; }
  var total = months(END[0], END[1]);
  var today = new Date();
  var now = Math.min(1, months(today.getFullYear(), today.getMonth() + 1 + today.getDate() / 31) / total);

  var entries = Array.from(root.querySelectorAll("li")).map(function (li) {
    var d = li.querySelector("time").getAttribute("datetime").split("-").map(Number);
    return { li: li, at: (months(d[0], d[1]) + 0.5) / total };
  });
  /* At rest: the last thing that has already happened */
  var rest = 0;
  entries.forEach(function (e, i) { if (e.at <= now) rest = i; });

  var scale = document.createElement("div");
  scale.className = "scale";
  scale.tabIndex = 0;
  scale.setAttribute("role", "slider");
  scale.setAttribute("aria-label", "Timeline");
  scale.setAttribute("aria-valuemin", "1");
  scale.setAttribute("aria-valuemax", String(entries.length));
  var svg = scale.appendChild(document.createElementNS(NS, "svg"));
  svg.setAttribute("aria-hidden", "true");
  function line(x1, y1, x2, y2, name) {
    var l = svg.appendChild(document.createElementNS(NS, "line"));
    l.setAttribute("x1", x1 * 100 + "%"); l.setAttribute("x2", x2 * 100 + "%");
    l.setAttribute("y1", y1); l.setAttribute("y2", y2);
    l.setAttribute("class", name);
    return l;
  }
  line(0, 40, now, 40, "done");
  line(now, 40, 1, 40, "ahead");
  for (var m = 0; m <= total; m++) {
    var january = (START[1] - 1 + m) % 12 === 0;
    line(m / total, 40, m / total, january ? 52 : 45, january ? "year" : "month");
    if (january) {
      var label = svg.appendChild(document.createElementNS(NS, "text"));
      label.setAttribute("x", m / total * 100 + "%");
      label.setAttribute("y", 72);
      label.textContent = START[0] + (START[1] - 1 + m) / 12;
    }
  }
  entries.forEach(function (e) { e.tick = line(e.at, 24, e.at, 40, "entry"); });
  scale.appendChild(document.createElement("i"));
  root.appendChild(scale);
  root.classList.add("is-ready");

  var current = -1;
  function select(i, growth) {
    if (growth !== undefined && window.growBonsai) window.growBonsai(growth);
    if (i === current) return;
    if (current >= 0) {
      entries[current].li.classList.remove("is-on");
      entries[current].tick.classList.remove("is-on");
    }
    current = i;
    var e = entries[i];
    e.li.classList.add("is-on");
    e.tick.classList.add("is-on");
    root.style.setProperty("--at", e.at * 100 + "%");
    scale.setAttribute("aria-valuenow", String(i + 1));
    scale.setAttribute("aria-valuetext", e.li.textContent.trim());
  }
  /* The tree is a seedling at the start and full today */
  function growth(at) { return Math.min(1, 0.12 + 0.88 * at / now); }
  function toEntry(i) { i = Math.max(0, Math.min(entries.length - 1, i)); select(i, growth(entries[i].at)); }
  function follow(e) {
    var box = scale.getBoundingClientRect(), at = (e.clientX - box.left) / box.width, best = 0;
    entries.forEach(function (entry, i) { if (Math.abs(entry.at - at) < Math.abs(entries[best].at - at)) best = i; });
    select(best, growth(Math.max(0, at)));
  }

  scale.addEventListener("pointermove", follow);
  scale.addEventListener("pointerdown", follow);
  root.addEventListener("pointerleave", function (e) { if (e.pointerType === "mouse") select(rest, 1); });
  scale.addEventListener("keydown", function (e) {
    var next = { ArrowLeft: current - 1, ArrowDown: current - 1, ArrowRight: current + 1, ArrowUp: current + 1, Home: 0, End: entries.length - 1 }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    toEntry(next);
  });
  select(rest);
})();
