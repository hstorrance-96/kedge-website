#!/usr/bin/env bash
# Builds and publishes kedge.fit: main first, then the held follow-feed branch (merge main, rebuild, push).
# Usage, from the repo root, with your changes already committed on main:  ./publish.sh
# Stops on any merge conflict instead of pushing it (fix it by hand, then run again).
set -euo pipefail
cd "$(dirname "$0")"
GIT=(git -c user.name="Hunter Torrance" -c user.email="info@kedge.fit")
build() {
  python3 src/ambassadors/build.py >/dev/null
  python3 src/build.py
  python3 src/thisishunter.py || echo "note: /thisishunter/ was not rebuilt, the last version stays up"
  KEDGE_TEMPLATE=template-v1.html KEDGE_OUT=v1/index.html python3 src/build.py >/dev/null
  KEDGE_TEMPLATE=template-v2.html KEDGE_OUT=v2/index.html python3 src/build.py >/dev/null
  python3 src/badges/build.py >/dev/null
  python3 src/beta_links.py >/dev/null
  rm -rf src/__pycache__
  python3 src/check.py   # stops here, before anything is pushed, if a page is broken
}
[ "$(git branch --show-current)" = main ] || { echo "run this on main"; exit 1; }
git pull -q --rebase origin main
build
"${GIT[@]}" add -A
"${GIT[@]}" diff --cached --quiet || "${GIT[@]}" commit -qm "Rebuild pages"
git -c push.negotiate=true push -q origin main
git checkout -q follow-feed
git pull -q --rebase origin follow-feed
if ! "${GIT[@]}" merge -q --no-edit main; then
  # sitemap.xml is rebuilt below anyway, so a clash there alone is not a real conflict (Dec 18).
  # sitemap.xml and the pages built from src/legal are rebuilt below anyway, so a clash in those alone is not a real
  # conflict (Dec 18; legal pages added Jan 1, 2027, when every Privacy Policy change stopped this script here).
  built='^(sitemap\.xml|((es|fr|pt|ja)/)?(privacy|terms|health-data|support|about|press|giveaway)/index\.html)$'
  clashes="$(git diff --name-only --diff-filter=U)"
  if [ -n "$clashes" ] && ! echo "$clashes" | grep -Evq "$built"; then
    echo "$clashes" | xargs git checkout -q --ours -- && echo "$clashes" | xargs git add -- && "${GIT[@]}" commit -q --no-edit
  else
    echo "merge conflict on follow-feed: fix by hand"; exit 1
  fi
fi
if grep -rlq "^<<<<<<<" --include=*.html --include=*.py --include=*.js --include=*.md .; then
  echo "conflict markers found on follow-feed: fix by hand"; exit 1
fi
build
"${GIT[@]}" add -A
"${GIT[@]}" diff --cached --quiet || "${GIT[@]}" commit -qm "Rebuild pages"
git -c push.negotiate=true push -q origin follow-feed
git checkout -q main
echo "published"
