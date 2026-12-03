# Missing Link website

Static site for Missing Link, integrated marketing communications, Hyderabad.

- `index.html`, `css/styles.css`, `js/main.js`: the page
- `js/story.js`: the hero, a sum with a blank in it (Strategy + Brand + ____ = Growth). The usual fixes are pencilled into the blank and crossed out, then the Missing Link mark is sketched and inked in. A click, scroll or key press skips to the end. The guesses are the `.tried` list in `index.html`.
- `404.html`, `robots.txt`, `sitemap.xml`, `site.webmanifest`: hosting extras
- `dist/missing-link.html`: the whole site bundled into one file

## Run locally

```bash
python3 -m http.server 4321
```

Then open http://localhost:4321.

## Rebuild the single file

```bash
python3 tools/build_single_file.py
```

## Before launch

- Add logo files for Eiliant Advisors, IMRT and Intelligroup (shown as names for now).
- Confirm the domain (`https://mlinkm.com/` is used in the canonical link, social tags, sitemap and robots).
- The diagnostic form opens the visitor's email app; connect a form service to receive submissions directly.
