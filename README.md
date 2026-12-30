# kedge.fit

**This repository is public.** Put only what a visitor to kedge.fit is meant to see in it, on any branch: finished pages
and the code that builds them. Notes, plans, drafts, documents, anyone's contact details and anything not yet announced
live elsewhere. Commit messages and comments are public too, so they say what changed on the site and nothing more.
`src/check.py` stops a publish when it finds a document, a draft, a key or an outside email address.

The Kedge website and waitlist, served by GitHub Pages.

Edit `src/template.html` or `src/legal/*.md`, then run `python3 src/build.py` to rebuild `index.html`.

## Design rule: heading spacing (Hunter, Nov 30)

Big display headings are set tight (line-height around .95) on the home page, where they rarely wrap. On any page people
read (guides, legal pages, anything new), headings that wrap to two lines need room: h1 about 1.08, h2 about 1.15,
h3 about 1.2. `.doc` pages already have this; give any new kind of page the same.

## Adding a page

Guides go in `src/guides/`. Workouts, exercises, features and tools go in `src/library/<section>/`, one file each. The
file's name is the address: `src/library/exercises/bench-press.md` becomes `kedge.fit/exercises/bench-press/`.

1. Copy an existing file in the same folder and change the lines between the `---` marks. All of these are needed:
   `title` (the heading on the page), `description` (what Google shows, about 150 characters), `card` (one line for
   lists), `question` (the search it answers), `date`, `status`, `crumb` (short name) and `related` (whole paths,
   separated by commas). Optional: `seo_title`, `updated`, `checked`, `author` (a page Hunter puts his name to), `sources`, and `reviewed_by`, only once that
   trainer has read and signed off on the page.
2. Do the research pass in `src/RESEARCH.md` and set `researched:`. Publishing stops without it.
   Then write the page under the marks. The last paragraph is the Kedge line; it gets the button under it.
3. Keep `status: draft` while it's unfinished. Drafts are never put on the site.
4. Look at it: `KEDGE_DRAFTS=1 python3 src/build.py`, then `python3 -m http.server` and open
   `localhost:8000/exercises/bench-press/`. Run `python3 src/build.py` again afterwards to take drafts back out.
5. When it's approved, change it to `status: live`, commit on `main` and run `./publish.sh`. It rebuilds, runs
   `src/check.py` (missing titles, broken links, drafts in the sitemap) and stops before publishing if anything is wrong.

To take a page down, set it back to `draft` and publish. Calculator tests: `node --test src/tests/*.test.js`.

## The button on every page (change this on launch day)

`src/cta.json` holds the button on guides, comparisons and library pages: where it goes, its words and the price line.
At launch, set `destination` to `app-store`, `href` to the App Store link, and the new `label` and `fine_print`. The home
page (`src/template.html`), the founder page and the launch wording in the feature page are changed by hand.
