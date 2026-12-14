# Technical requirements document

**Architecture:** Static HTML, CSS and browser JavaScript. Vercel may host the static assets; the browser owns demo state.

## Data model

`Deal`: `id`, `title`, `company`, `contact`, `owner`, `amountKRW`, `stage`, `nextAction`, `dueDate`, `closedDate`, `buyerStatus`, `buyerMessage`, `buyerChannel`, `buyerReportedAt`, `buyerReference`, `taskDone`, `notes`, `updatedAt`. Dates are ISO dates or empty. Stage is one of `inquiry`, `sample`, `quote`, `won`, `lost`. Buyer status is `none`, `received`, `customs`, `missing`, `theft`, or `other`. IDs are random UUIDs when available. Every imported field is checked before rendering. Text is inserted through DOM text nodes or escaped strings to prevent HTML injection.

## Storage and migration

The browser key is `bidibi.crm.demo.v1`; language is stored separately under `bidibi.crm.demo.language`. Only an array of validated deals is accepted. Legacy records without buyer fields are normalized. If parsing fails, the app starts with fictional seed data and displays a storage notice. Writes are caught; if browser storage is unavailable, the session continues in memory with a visible warning. Export uses a version 3 JSON envelope; import accepts versions 1–3 and at most 500 valid records. Won deals without a `closedDate` are excluded from monthly totals and flagged in the report.

## Runtime and deployment

The app has no package dependencies or runtime network dependency. `index.html` loads same-origin `style.css`, `enhancements.css`, `i18n.js`, and `app.js`. The repository root is the single deployment folder. Vercel Framework Preset should be **Other**, with Root Directory set to the repository root; `vercel.json` copies the five app files into `dist` during deployment. The CRM report derives only from CRM deal data; commerce invoices and payments remain separate. Buyer message capture is manual and does not connect to WhatsApp, Telegram, or a carrier.

## Quality gates

Run `node --check app.js` and `node --check i18n.js`. Manually exercise create, edit, stage change, task completion, buyer update, month selection, CSV export, search, filters, language switching, reload, JSON export/import and reset at desktop and narrow mobile widths. Check that inserted HTML-like text appears as text. Confirm the Vercel URL on a presentation device and keep a local copy of the five static files for offline fallback.

## Security and production path

The demo must never be treated as a production CRM. Before real data: authenticated identities; organization scoped row-level authorization; encrypted transport; server validation; audit trail; backups and restore drill; defined retention and deletion policy; least privilege integration tokens; secret storage; rate limits; and privacy notice aligned to actual processing. Review any third-party source license before adopting code. [Twenty](https://github.com/twentyhq/twenty) and [EspoCRM](https://github.com/espocrm/espocrm) are AGPL projects, so their source is used as architectural reference only. NAVER WORKS provides [APIs](https://developers.worksmobile.com/kr/docs/api) and no private application source is included.
