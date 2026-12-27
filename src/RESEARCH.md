# The research standard for every guide, workout and exercise page

Hunter, Dec 23, 2026: every guide and article gets the same research pass before it goes out. This is that pass.
`src/check.py` blocks publishing when a new or updated page hasn't had it.

## Before writing

1. List the questions the page answers and every claim it will probably make.
2. For each claim, look for the evidence, best kind first: position stands and systematic reviews or meta-analyses, then
   controlled trials, then lab studies (muscle activity, forces). Look for the newest review, and for one that disagrees.
3. Open each source and read what it found: who was studied, how many, how long, and what was measured. A search
   snippet, a blog, an app's website, a news story or an AI answer is never the source. If only the abstract opens, use
   only what the abstract says.

## While writing

- Link the claim itself, in the sentence that makes it, to the study. List the same study under `sources:` with
  authors, year, a plain title, the journal and a direct link (PubMed, PMC, DOI or the journal).
- Say what kind of evidence it is when that matters: muscle activity in one session isn't muscle growth over months; a
  study of 10 trained men isn't everyone; "no clear difference" isn't "proven the same".
- When studies disagree, or a newer review changed the advice, say so on the page.
- Coaching advice with no study behind it is fine. Write it as advice ("start with", "we suggest"), never as a finding.
- Anything that could hurt someone (grips, spotting, pain, heavy singles) gets its risk checked and stated.
- No numbers without a source, unless it's arithmetic shown on the page or a plain example.

## Before it goes out

A second reader, who didn't write it, goes line by line with the sources open:
- Does each linked study say what the sentence says? Fix or cut whatever doesn't match.
- Is any claim stated as fact with no source? Source it, turn it into advice, or cut it.
- Does the page give a lifter something to do, and something the usual articles leave out? If not, rewrite it.

Then set `researched: YYYY-MM-DD` in the front matter: the day this check was finished, on or after the page's `date` or
`updated` day unless the later change was wording only (then keep `updated` as it was). Never set it without doing the check.

## Links to other pages (Hunter, Dec 27, 2026)

Every new guide, comparison, calculator, workout or exercise page gets this before it goes out:
- **Out:** a `related:` line with 3 to 5 pages picked by hand, the ones this reader would want next. Mix the kinds: a guide can
  name a calculator, a workout or a comparison. Link other Kedge pages in the text too, where a sentence is already about them.
- **In:** add the new page to the `related:` line of at least 2 pages that fit (3 is better), and link it in the text of one of
  them if a sentence already covers its topic. Adding a link isn't an update: leave `updated` and `researched` alone.
- Link only to live pages, and only where the topic really fits. Never add a link just to pass the check.
- Comparison pages can name other comparisons, but at least one link should go to a guide, a feature or a calculator.

## What the checker enforces (pages dated or updated after Dec 23, 2026)

- Guides, workouts and exercises: `researched:` set, at least 3 sources, and at least 2 of them linked in the text.
- Tools: `researched:` set and at least 1 source.
- Every source has a direct link, and none is a search page, a blog, a forum, Wikipedia or an AI tool.
- Links, on every page whatever its date: at least 3 on the `related:` line, and at least 2 other pages linking in.
Older pages show as a note until they get their pass.
