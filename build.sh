#!/bin/sh
# build.sh — assembles the static site into public/ for Vercel.
# Vercel project settings: install = "echo none", build = "sh build.sh", output = "public"
set -e

mkdir -p public

# 1) Baseline: full site snapshot (HTML/CSS/JS + images, fonts, music) from the
#    public Supabase "site" bucket. Pinned to v9 — the exact live version.
SNAPSHOT_URL="https://jyadicppfrxmilozpsoo.supabase.co/storage/v1/object/public/site/site-v9.tar.gz"
echo "Downloading site snapshot..."
curl -fsSL "$SNAPSHOT_URL" -o /tmp/site-snapshot.tar.gz
tar -xzf /tmp/site-snapshot.tar.gz -C public
rm -f /tmp/site-snapshot.tar.gz

# 2) Overlay: any source file tracked in this repo (site/...) wins over the
#    snapshot, so edits pushed to GitHub are what Vercel deploys.
if [ -d site ]; then
  echo "Overlaying repo source files from site/ ..."
  cp -R site/. public/
fi

echo "build.sh: public/ assembled."
ls -la public
