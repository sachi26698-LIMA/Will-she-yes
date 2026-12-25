# CLAUDE.md

**Read `brain.md` (project brain / source of truth) and `AGENTS.md` (hard rules)
before doing anything in this repo.** This repository auto-deploys a live website
from `main` via Vercel — a mistake here goes straight to production.

The five non-negotiable rules:

1. Never touch `site/` unless the user explicitly asked for that exact change.
2. Never edit `build.sh` or the pinned snapshot URL unless explicitly asked.
3. After an approved `site/` change: run `sh scripts/update-brain.sh`, then
   `sh scripts/verify.sh` (must print `GUARD PASS`), and commit
   `MANIFEST.sha256` + `brain.md` together with the change.
4. Never hand-edit generated blocks (`MANIFEST.sha256`, `AUTO-MANIFEST` in brain.md).
5. After pushing to `main`, confirm the Vercel deployment is READY and
   https://will-she-say-yes.vercel.app still loads.

Full details, architecture and recovery playbook: see `brain.md`.
