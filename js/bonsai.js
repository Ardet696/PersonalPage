(function () {
  const pre = document.getElementById("bonsai");
  const data = window.BONSAI;
  if (!pre || !data) return;

  const W = data.w;
  const H = data.h;
  const events = data.e;

  const GROW_MS = 3500;
  const FONT_FAMILY = 'ui-monospace, "Courier New", monospace';
  const FONT_WEIGHT = 700;
  const LINE_HEIGHT = 1.05;

  const reduceMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
  ).matches;

  const grid = Array.from({ length: H }, () => new Array(W).fill(null));

  // Original colour brightness becomes a tint of the page ink, so it follows the invert button.
  function tint(hex) {
    const n = parseInt(hex.slice(1), 16);
    const level = Math.max(n >> 16, (n >> 8) & 255, n & 255) / 255;
    const percent = Math.round((30 + 70 * level) / 10) * 10;
    return `color-mix(in srgb, var(--ink) ${percent}%, var(--paper))`;
  }

  function escapeChar(ch) {
    if (ch === "&") return "&amp;";
    if (ch === "<") return "&lt;";
    if (ch === ">") return "&gt;";
    return ch;
  }

  function fitFont() {
    const wrapW = pre.parentElement.clientWidth;
    if (!wrapW) return;
    const probe = document.createElement("span");
    probe.style.cssText =
      "position:absolute;visibility:hidden;white-space:pre;font-family:" +
      FONT_FAMILY +
      ";font-weight:" + FONT_WEIGHT +
      ";font-size:100px";
    probe.textContent = "M".repeat(20);
    document.body.appendChild(probe);
    const ratio = probe.getBoundingClientRect().width / 20 / 100; // char width per px of font
    document.body.removeChild(probe);

    const fontPx = wrapW / (W * ratio);
    pre.style.fontSize = fontPx + "px";
  }

  function render() {
    let html = "";
    for (let r = 0; r < H; r++) {
      const row = grid[r];
      let runColor = null;
      let runText = "";
      for (let c = 0; c < W; c++) {
        const cell = row[c];
        if (cell) {
          if (cell.color !== runColor) {
            if (runText) html += `<span style="color:${runColor}">${runText}</span>`;
            runColor = cell.color;
            runText = escapeChar(cell.char);
          } else {
            runText += escapeChar(cell.char);
          }
        } else {
          if (runText) html += `<span style="color:${runColor}">${runText}</span>`;
          runColor = null;
          runText = "";
          html += " ";
        }
      }
      if (runText) html += `<span style="color:${runColor}">${runText}</span>`;
      html += "\n";
    }
    pre.innerHTML = html;
  }

  function applyUpTo(index) {
    for (let i = applyUpTo.cursor; i < index; i++) {
      const ev = events[i];
      grid[ev[0]][ev[1]] = { char: ev[2], color: tint(ev[3]) };
    }
    applyUpTo.cursor = index;
  }
  applyUpTo.cursor = 0;

  pre.style.fontFamily = FONT_FAMILY;
  pre.style.fontWeight = FONT_WEIGHT;
  pre.style.lineHeight = LINE_HEIGHT;
  pre.style.whiteSpace = "pre";
  pre.style.margin = "0";
  fitFont();
  window.addEventListener("resize", fitFont);

  // Draws the tree as it was after a share of its growth
  let shown = 0;
  function show(share) {
    const index = Math.floor(share * events.length);
    shown = share;
    if (index === applyUpTo.cursor) return;
    if (index < applyUpTo.cursor) {
      grid.forEach((row) => row.fill(null));
      applyUpTo.cursor = 0;
    }
    applyUpTo(index);
    render();
  }

  let goal = 1;
  let speed = 1 / GROW_MS; // share per ms; quicker once the timeline takes over
  let last = 0;
  let running = 0;
  function frame(now) {
    const move = speed * Math.min(50, Math.max(0, now - last));
    last = now;
    show(goal > shown ? Math.min(goal, shown + move) : Math.max(goal, shown - move));
    running = shown === goal ? 0 : requestAnimationFrame(frame);
  }
  function run() {
    if (running) return;
    last = performance.now();
    running = requestAnimationFrame(frame);
  }

  window.growBonsai = function (share) {
    goal = Math.max(0, Math.min(1, share));
    speed = 1 / 700;
    if (reduceMotion) show(goal);
    else run();
  };

  if (reduceMotion) show(1);
  else run();
})();
