# kedge.fit

The Kedge website and waitlist, served by GitHub Pages.

Edit `src/template.html` or `src/legal/*.md`, then run `python3 src/build.py` to rebuild `index.html`.

## Design rule: heading spacing (Hunter, Nov 30)

Big display headings are set tight (line-height around .95) on the home page, where they rarely wrap. On any page people
read (guides, legal pages, anything new), headings that wrap to two lines need room: h1 about 1.08, h2 about 1.15,
h3 about 1.2. `.doc` pages already have this; give any new kind of page the same.
