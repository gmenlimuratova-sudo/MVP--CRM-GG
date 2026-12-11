# BiDiBi Sales CRM · 2026-12-14 demo

This is a presentation-safe, single-browser sales CRM for fictional B2B skincare opportunities. Open `index.html` directly or run `python -m http.server 8090` from this directory. No account, server, external code, or environment variable is needed.

The dashboard, pipeline, account list, follow-up queue, deal editor, search, filters, JSON export/import, and demo reset work in the browser. Records persist in local storage on that device. **Do not enter real customer information**: the demo has no login, access control, shared database, backup, or audit log.

The four files originally uploaded to [this GitHub repository](https://github.com/gmenlimuratova-sudo/MVP--CRM-GG) were reviewed on 2026-12-12. This folder is the single source for the presentation MVP and its Vercel deployment. This repository is public, so only fictional data belongs here.

## Files

- `index.html`, `style.css`, `app.js`: static application
- `vercel.json`: copies the three app files to Vercel's static output directory
- `docs/BRD.md`, `docs/PRD.md`, `docs/TRD.md`: business, product, and technical requirements
- `docs/MVP_OPTIONS.md`: three scope choices
- `docs/DEMO.md`: presentation runbook and acceptance checks

The Codex task inventory is retained outside this repository in the local workspace as `Codex work history.md`.

A separate authenticated CRM application is being built in [`platform/`](platform/README.md). It includes manual inquiry capture for customers who contact staff personally. See [`docs/PRODUCTION_PLAN.md`](docs/PRODUCTION_PLAN.md) for deployment gates and channel integration limits. The root files remain the presentation demo.

## Local verification

`node --check app.js` checks JavaScript syntax. Use a browser to confirm the flow in `docs/DEMO.md` and persistence after reload. This app intentionally has no package dependencies.
