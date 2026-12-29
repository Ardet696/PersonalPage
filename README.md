# PersonalPage

My personal site: home, projects and CV. Plain HTML, CSS and JavaScript, with no build step and no dependencies.

- `css/site.css`: the whole design. The colours are the variables at the top.
- `js/site.js`: the invert button and the heavy mouse wheel scroll.
- `js/bonsai.js`: grows the bonsai on the landing page from the recorded steps in `js/bonsai_snapshots.js`.
- `js/timeline.js`: the timeline on the landing page. Off for now, like `js/photos.js`: both are commented out in `index.html`. Its entries are the list in `index.html`.
- `js/photos.js`: pictures that play when you hover a word marked `<span class="photos" data-photos="folder">`. Put the originals in `photos/folder/` (not committed) and run `./photos.sh`, which needs ImageMagick. It writes small copies without location data to `assets/photos/folder/`.
- `js/schematic.js`: a small WebGL2 renderer for line drawings.
- `js/projects.js`: the ring buffer and layer drawings.
- `assets/logos/`: company, university and tool logos transparent. `name.svg` is the one-colour version for black paper, `name-color.svg` the original colours for white paper and print. They are trademarks of their owners.
- `assets/flags/`: flags for the languages.

Run it locally with `python3 -m http.server` and open http://localhost:8000.
