/* Shared by every page: the invert button. */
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
})();
