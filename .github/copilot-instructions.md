# Copilot instructions for this repository

This repo auto-deploys a live website (https://will-she-say-yes.vercel.app) from
`main` via Vercel. `brain.md` is the source of truth — read it before proposing
changes. Hard rules:

- Never modify files under `site/` unless the user explicitly requested that
  exact change. Never edit `build.sh` or the pinned snapshot URL
  (`site-v9.tar.gz`) unless explicitly requested.
- If a `site/` change is requested: after editing, run
  `sh scripts/update-brain.sh` and `sh scripts/verify.sh` (must pass), and
  commit `MANIFEST.sha256` + `brain.md` together with the change.
- Never hand-edit `MANIFEST.sha256` or the `AUTO-MANIFEST` block in `brain.md`.
- Never commit secrets or large binaries (images/fonts/music live in the
  Supabase snapshot by design, not in git).
- Never weaken `.github/workflows/guard.yml`.
