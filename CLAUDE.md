# Personal page of Victor Magnani

Static site: `index.html`, `projects.html`, `cv.html`. Plain HTML, CSS and JavaScript. No build step, no dependencies. Keep it that way. README.md says what each file does.

Run it with `python3 -m http.server` in this folder, then open http://localhost:8000.

## Design rules

- It is a blackprint: a black and white technical drawing, minimal, with small animations. It must not look AI-generated.
- Two greys only, `--paper` and `--ink` in `css/site.css`, plus `--soft` and `--rule`. No accent colour. The Invert button swaps them, so check every change in both.
- Hairline rules and the 12-column grid do the layout. No cards, shadows, gradients, rounded boxes or pill tags.
- One typeface, Bai Jamjuree, in sentence case. Headings are plain text and modest in size: no banner titles.
- Keep the project videos small (one text column). They are 720p and look soft when stretched.
- Drawings must show something true about the project they sit next to.
- No fade-in on scroll or hover effects on everything. Respect `prefers-reduced-motion`.
- Copy is short and plain. Do not invent facts, numbers or dates about Victor.

## Good to know

- The landing page is only a short intro, contact links and Victor's bonsai growing on a faint grid. Nothing else goes there: he rejected circuits, neural nets, falling leaves and feature lists.
- `js/schematic.js` allows up to 32 parts per drawing (`MAX`).
- After a change, check at 1440 px and 390 px wide.
