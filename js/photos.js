/* Pictures behind words: <span class="photos" data-photos="folder">word</span>
   Hover, tap or focus the word and the pictures of assets/photos/folder play once, then hide. */
(function () {
  "use strict";
  var FRAME_MS = 300;
  var sets = window.PHOTOS || {}, loaded = {};
  var still = window.matchMedia("(prefers-reduced-motion: reduce)");
  var frame = document.createElement("div"), word = null, timer = 0, run = 0;
  frame.className = "photo-frame";
  frame.setAttribute("aria-hidden", "true");
  frame.hidden = true;
  document.body.appendChild(frame);

  document.querySelectorAll("[data-photos]").forEach(function (el) {
    if (!sets[el.dataset.photos]) return; /* no pictures yet: plain text */
    el.classList.add("is-live");
    el.tabIndex = 0;
    el.setAttribute("role", "button");
  });

  function load(name, i) {
    var set = loaded[name] = loaded[name] || [];
    if (!set[i]) {
      var img = new Image();
      img.alt = "";
      img.src = "assets/photos/" + name + "/" + String(i + 1).padStart(2, "0") + ".webp";
      set[i] = img.decode().then(function () { return img; }, function () { return null; });
    }
    return set[i];
  }

  function place() {
    var w = word.getBoundingClientRect(), f = frame.getBoundingClientRect(), gap = 10;
    var x = Math.max(gap, Math.min(window.innerWidth - f.width - gap, w.left + w.width / 2 - f.width / 2));
    var above = w.top - gap - f.height, below = w.bottom + gap;
    var y = above >= gap || w.top > window.innerHeight - w.bottom ? above : below;
    frame.style.transform = "translate(" + Math.round(x) + "px," + Math.round(y) + "px)";
  }

  function hide() {
    run++;
    clearTimeout(timer);
    word = null;
    frame.hidden = true;
    frame.replaceChildren();
  }

  function play(el) {
    hide();
    word = el;
    var name = el.dataset.photos, count = sets[name], me = run;
    for (var k = 0; k < count; k++) load(name, k);
    (function show(i) {
      if (i === count) { hide(); return; }
      load(name, i).then(function (img) {
        if (me !== run) return;
        if (!img) { show(i + 1); return; }
        frame.hidden = false;
        frame.replaceChildren(img);
        place();
        timer = setTimeout(show, still.matches ? FRAME_MS * 5 : FRAME_MS, i + 1);
      });
    })(0);
  }

  function live(e) { return e.target.closest ? e.target.closest(".photos.is-live") : null; }
  document.addEventListener("pointerover", function (e) {
    var el = live(e);
    if (e.pointerType === "mouse" && el && !el.contains(e.relatedTarget)) play(el);
  });
  document.addEventListener("pointerout", function (e) {
    var el = live(e);
    if (e.pointerType === "mouse" && el && !el.contains(e.relatedTarget)) hide();
  });
  document.addEventListener("click", function (e) {
    var el = live(e);
    if (el && el !== word) play(el);
    else if (!el && word) hide();
  });
  document.addEventListener("keydown", function (e) {
    var el = live(e);
    if (e.key === "Escape") hide();
    else if (el && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); play(el); }
  });
  window.addEventListener("scroll", function () { if (word) hide(); }, { passive: true });

  /* The first pictures load early so that a hover answers at once */
  window.addEventListener("load", function () {
    document.querySelectorAll(".photos.is-live").forEach(function (el) {
      for (var i = 0; i < Math.min(3, sets[el.dataset.photos]); i++) load(el.dataset.photos, i);
    });
  });
})();
