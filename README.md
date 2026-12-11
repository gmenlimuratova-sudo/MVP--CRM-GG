# BiDiBi Sales CRM · 2026-12-14 demo

This is a presentation-safe, single-browser sales CRM for fictional B2B skincare opportunities. Open `index.html` directly or run `python -m http.server 8090` from this directory. No account, server, external code, or environment variable is needed.

The dashboard, pipeline, account list, follow-up queue, deal editor, search, filters, JSON export/import, and demo reset work in the browser. Records persist in local storage on that device. **Do not enter real customer information**: the demo has no login, access control, shared database, backup, or audit log.

The four files originally uploaded to [this GitHub repository](https://github.com/gmenlimuratova-sudo/MVP--CRM-GG) were reviewed on 2026-12-12. This is a presentation-ready continuation of that single-browser MVP. The original application remains in `legacy/original-index.html` for reference. This repository is public, so only fictional data belongs here.

## Files

- `index.html`, `style.css`, `app.js`: static application
- `vercel.json`: copies the three app files to Vercel's static output directory
- `docs/BRD.md`, `docs/PRD.md`, `docs/TRD.md`: business, product, and technical requirements
- `docs/MVP_OPTIONS.md`: three scope choices
- `docs/DEMO.md`: presentation runbook and acceptance checks

The Codex task inventory is retained in the local workspace and is not part of the public repository.

## Local verification

`node --check app.js` checks JavaScript syntax. Use a browser to confirm the flow in `docs/DEMO.md` and persistence after reload. This app intentionally has no package dependencies.
