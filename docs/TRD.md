# Technical requirements document

**Architecture:** Static HTML, CSS and browser JavaScript. Vercel may host the static assets; the browser owns demo state.

## Data model

`Deal`: `id`, `title`, `company`, `contact`, `owner`, `amountKRW`, `stage`, `nextAction`, `dueDate` (ISO date or empty), `taskDone`, `notes`, `updatedAt`. Stage is one of `inquiry`, `sample`, `quote`, `won`, `lost`. IDs are random UUIDs when available. Every imported field is checked before rendering. Text is inserted through DOM text nodes or escaped strings to prevent HTML injection.

## Storage and migration

The browser key is `bidibi.crm.demo.v1`. Only an array of validated deals is accepted. If parsing fails, the app starts with fictional seed data and displays a storage notice. Writes are caught; if browser storage is unavailable, the session continues in memory with a visible warning. Export uses a versioned JSON envelope; import accepts only version 1 and a bounded number of valid records.

## Runtime and deployment

The app has no package dependencies or runtime network dependency. `index.html` loads same-origin `style.css` and `app.js`. The repository root is the single deployment folder. Vercel Framework Preset should be **Other**, with Root Directory set to the repository root; `vercel.json` copies the three app files into `dist` during deployment. Keep the static CRM separate from the existing Next.js commerce application; its payment and customer systems have a different risk profile.

## Quality gates

Run `node --check app.js`. Manually exercise create, edit, stage change, task completion, search, stage filter, reload, export/import and reset at desktop and narrow mobile widths. Check that inserted HTML-like text appears as text. Confirm the Vercel URL on a presentation device and keep a local copy of the HTML/CSS/JS for offline fallback.

## Security and production path

The demo must never be treated as a production CRM. Before real data: authenticated identities; organization scoped row-level authorization; encrypted transport; server validation; audit trail; backups and restore drill; defined retention and deletion policy; least privilege integration tokens; secret storage; rate limits; and privacy notice aligned to actual processing. Review any third-party source license before adopting code. [Twenty](https://github.com/twentyhq/twenty) and [EspoCRM](https://github.com/espocrm/espocrm) are AGPL projects, so their source is used as architectural reference only. NAVER WORKS provides [APIs](https://developers.worksmobile.com/kr/docs/api) and no private application source is included.
