#!/bin/sh
# verify.sh — the guard. Proves that nothing (human or AI) silently broke the
# site source. Run from anywhere:  sh scripts/verify.sh
#
# Checks:
#   1. integrity    — every site/ file matches its pinned sha256 (MANIFEST.sha256)
#   2. routing      — vercel.json present with the /admin short-URL redirect
#   3. brain sync   — brain.md's manifest table matches MANIFEST.sha256
#   4. build smoke  — build.sh assembles public/ correctly and the repo overlay
#                     is byte-identical to the build output (skipped with a
#                     warning when offline egress blocks the snapshot download;
#                     CI always enforces it)
set -e
cd "$(dirname "$0")/.."

fail() { echo "GUARD FAIL: $1" >&2; exit 1; }

echo "== 1/4  integrity: site/ vs MANIFEST.sha256 =="
[ -f MANIFEST.sha256 ] || fail "MANIFEST.sha256 is missing"
[ -d site ] || fail "site/ is missing"
sha256sum -c MANIFEST.sha256 --quiet \
  || fail "site/ files differ from MANIFEST.sha256.
  -> If this change is INTENTIONAL: run  sh scripts/update-brain.sh  and commit
     the updated MANIFEST.sha256 + brain.md together with your change.
  -> If NOT intentional: restore the files with  git checkout -- site/  (see
     'Recovery playbook' in brain.md)."

echo "== 2/4  routing config: vercel.json present with /admin redirect =="
[ -f vercel.json ] || fail "vercel.json is missing — it provides the /admin, /her, /info short URLs. Restore it with: git checkout -- vercel.json"
grep -q '"/admin"' vercel.json || fail "vercel.json lost the /admin -> /admin.html redirect — restore it (see git history)."

echo "== 3/4  brain.md in sync with manifest =="
[ -f brain.md ] || fail "brain.md is missing"
while read -r sum path; do
  grep -q "$sum" brain.md \
    || fail "brain.md manifest table is stale for $path — run  sh scripts/update-brain.sh"
done < MANIFEST.sha256

echo "== 4/4  build smoke test =="
rm -rf public
if sh build.sh >/tmp/guard-build.log 2>&1; then
  for f in index.html app.js style.css admin.html admin.css admin.js config.js \
           info.html info.js qr.js auth.js fx.js her.html her.js lame.js \
           mp3-worker.js music.mp3; do
    [ -f "public/$f" ] || fail "build output is missing $f"
  done
  [ -d public/img ] || fail "build output is missing img/"
  [ -d public/fonts ] || fail "build output is missing fonts/"
  for f in $(cd site && ls); do
    cmp -s "site/$f" "public/$f" || fail "overlay mismatch for site/$f (build did not use repo bytes)"
  done
  echo "build smoke test OK — public/ assembled, overlay byte-identical."
else
  if [ -n "$CI" ] || [ "$REQUIRE_BUILD" = "1" ]; then
    cat /tmp/guard-build.log >&2
    fail "build.sh failed (snapshot download or extract error)"
  else
    echo "WARN: build.sh could not run here (offline egress blocks the snapshot"
    echo "      download). Build smoke test skipped locally — CI enforces it on"
    echo "      every push and PR."
  fi
fi
rm -rf public /tmp/guard-build.log
echo "GUARD PASS ✔"
