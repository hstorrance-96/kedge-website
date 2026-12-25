#!/usr/bin/env bash
# Launch day: puts the launch version of kedge.fit (the launch-site branch) live on main.
#   ./launch.sh rehearse   does everything except the push
#   ./launch.sh publish    pushes main, which puts it live
# Run by .github/workflows/launch-site.yml in kedge-app. It works out of a clean clone, stops on a real conflict or any
# failed check, and does nothing if the launch version is already live.
set -euo pipefail
mode="${1:?rehearse or publish}"
G=(git -c user.name="Hunter Torrance" -c user.email="info@kedge.fit")
git fetch -q origin
git checkout -q -B main origin/main
if git merge-base --is-ancestor origin/launch-site main; then echo "already live"; exit 0; fi
if ! "${G[@]}" merge -q --no-edit -m "Launch: App Store buttons across the site" origin/launch-site; then
  # Built pages are rebuilt below, so a clash there is not a real conflict. A clash in anything else is.
  while IFS= read -r f; do
    case "$f" in
      src/*|open/*|links/*|join/*|p/*|u/*|launch.sh|publish.sh|*.js) echo "real conflict in $f"; exit 1 ;;
      *.html|sitemap.xml) git checkout -q --theirs -- "$f"; git add -- "$f" ;;
      *) echo "real conflict in $f"; exit 1 ;;
    esac
  done < <(git diff --name-only --diff-filter=U)
  "${G[@]}" commit -q --no-edit
fi
python3 src/ambassadors/build.py >/dev/null
python3 src/build.py
KEDGE_TEMPLATE=template-v1.html KEDGE_OUT=v1/index.html python3 src/build.py >/dev/null
KEDGE_TEMPLATE=template-v2.html KEDGE_OUT=v2/index.html python3 src/build.py >/dev/null
python3 src/badges/build.py >/dev/null
python3 src/beta_links.py >/dev/null
rm -rf src/__pycache__
grep -q '"destination": "app-store"' src/cta.json || { echo "the shared button isn't the App Store one"; exit 1; }
grep -q "apps.apple.com/app/id6843314894" index.html || { echo "the home page has no App Store link"; exit 1; }
grep -q "var LIVE = true;" index.html || { echo "the home page isn't switched to the App Store version"; exit 1; }
python3 src/check.py
"${G[@]}" add -A
"${G[@]}" diff --cached --quiet || "${G[@]}" commit -qm "Rebuild pages for launch"
[ "$mode" = publish ] || { echo "rehearsal passed, nothing pushed"; exit 0; }
git push -q origin main
echo "published"
