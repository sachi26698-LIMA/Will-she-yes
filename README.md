# Will-she-yes

**Will she say yes?** — a live proposal-voting page: countdown, Haan/Naa votes,
courage hearts, proposal tips, lantern wishes, and a gift fund. Deployed on
[Vercel](https://will-she-say-yes.vercel.app) with data in Supabase.

## Repo layout

```
build.sh        # Vercel build command — assembles public/
site/           # source files tracked in git (overlay on top of the snapshot)
README.md
```

## How the build works

Vercel project settings: install `echo none`, build `sh build.sh`, output `public`.

1. `build.sh` downloads the pinned site snapshot
   `site-v9.tar.gz` from the **public Supabase `site` bucket** — this holds the
   full live site (pages, styles, scripts, images, fonts, `music.mp3`, and the
   vendored `lame.js` encoder) so binary assets never need to live in git.
2. It extracts everything into `public/`.
3. Anything present in the repo's `site/` folder is copied over the snapshot,
   so **files committed here are the source of truth** for text assets.

## Editing the site

Change or add files under `site/` using the same paths as the site root
(e.g. `site/index.html`, `site/app.js`), commit to `main`, and Vercel redeploys.

## Backend

- Supabase project: `jyadicppfrxmilozpsoo` (publishable key is public in `config.js`)
- Storage buckets: `site` (asset snapshots), `songs` (uploaded tracks)
- Live URL: https://will-she-say-yes.vercel.app

## Safety rails (brain + automatic guard)

- **`brain.md`** is the project brain — architecture, file inventory, deploy
  pipeline, AI-agent rules and a recovery playbook. Read it first.
- **`AGENTS.md` / `CLAUDE.md` / `.github/copilot-instructions.md`** — hard rules
  so AI agents working on this repo cannot break the live site.
- **`MANIFEST.sha256`** pins the sha256 of every file in `site/`.
- **`scripts/verify.sh`** and **`.github/workflows/guard.yml`** run automatically
  on every push, every PR, and weekly: integrity check + full build smoke test.
  A green check means the site is intact; a red check means something changed
  that was not acknowledged — follow the printed instructions, never bypass it.
- **`scripts/update-brain.sh`** regenerates the manifest + brain table after a
  deliberate, reviewed change to `site/`. The "Last verified by CI" stamp in
  `brain.md` is refreshed automatically after every green push to `main`.
