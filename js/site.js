/* Shared by every page: the invert button and the heavy scroll. */
(function () {
  "use strict";

  /* ---------- Invert ---------- */
  var root = document.documentElement;
  var button = document.querySelector("[data-invert]");
  if (button) {
    button.addEventListener("click", function () {
      var next = root.dataset.print === "white" ? "black" : "white";
      root.dataset.print = next;
      try { localStorage.setItem("print", next); } catch (e) { /* private mode */ }
      window.dispatchEvent(new Event("printchange"));
    });
  }

  /* ---------- Heavy scroll ---------- */
  /* The mouse wheel pulls the page through a critically damped spring, so it starts and stops like
     something with mass. Touch, keyboard and scrollbar keep the browser's own scrolling. */
  var STIFFNESS = 7;   /* lower is heavier */
  var TRAVEL = 0.9;    /* share of the usual distance per wheel notch */
  var still = window.matchMedia("(prefers-reduced-motion: reduce)");
  var pos = 0, target = 0, speed = 0, last = 0, frame = 0;

  function limit() { return root.scrollHeight - window.innerHeight; }
  function stop() { cancelAnimationFrame(frame); frame = 0; speed = 0; }
  function step(now) {
    if (Math.abs(window.scrollY - pos) > 2) { stop(); return; } /* something else moved the page */
    var dt = Math.max(0, Math.min(0.05, (now - last) / 1000));
    last = now;
    target = Math.min(target, limit());
    var gap = pos - target, pull = (speed + STIFFNESS * gap) * dt, decay = Math.exp(-STIFFNESS * dt);
    pos = target + (gap + pull) * decay;
    speed = (speed - STIFFNESS * pull) * decay;
    if (Math.abs(pos - target) < 0.5 && Math.abs(speed) < 5) { pos = target; stop(); }
    else frame = requestAnimationFrame(step);
    window.scrollTo({ top: pos, behavior: "instant" });
  }

  window.addEventListener("wheel", function (e) {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.shiftKey || still.matches) return;
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY) || limit() <= 0) return;
    e.preventDefault();
    var unit = e.deltaMode === 1 ? 36 : e.deltaMode === 2 ? window.innerHeight : 1;
    if (!frame) { pos = target = window.scrollY; last = performance.now(); }
    target = Math.max(0, Math.min(limit(), target + e.deltaY * unit * TRAVEL));
    if (!frame && target !== pos) frame = requestAnimationFrame(step);
  }, { passive: false });
  window.addEventListener("pointerdown", stop);
  window.addEventListener("keydown", stop);
})();
