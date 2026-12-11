# Product requirements document

**Release:** Presentation MVP, 2026-12-14  
**Primary persona:** Founder managing B2B skincare distributor opportunities

## User journey

1. Open the dashboard and see open deals, estimated pipeline value, sample reviews, and due follow-ups.
2. Open Pipeline, search for an account, select a card and change stage, owner, next action and due date.
3. Open Follow-ups and mark the promised action complete.
4. Reload the page and verify the state remains on this browser.

## Functional requirements

| ID | Function | Acceptance condition |
| --- | --- | --- |
| P-01 | Dashboard | Counts exclude closed-lost deals; value sums open deals only |
| P-02 | Pipeline | Five stages: inquiry, sample review, quote, won, lost; cards show company, owner, amount and next action |
| P-03 | Account directory | Groups deals by company and shows associated contacts and opportunity count |
| P-04 | Deal editor | Create, edit and delete; required title/company/owner; amount cannot be negative |
| P-05 | Follow-ups | Incomplete actions sort by due date; completion can be undone |
| P-06 | Search/filter | Searches title/company/contact; stage filter narrows board |
| P-07 | Persistence | A valid edit survives reload in the same browser; malformed stored data falls back safely to demo records |
| P-08 | Demo reset | Requires an explicit in-app confirmation and restores fictional seed records |
| P-09 | Export/import | JSON export supports a presentation backup; import validates schema and replaces current demo records only after confirmation |

## Interaction and content

Korean is the primary interface language. The screen must label fictional data as demo data. Empty lists explain what action is available. Desktop board must remain usable on mobile with horizontal scrolling. Keyboard focus must be visible; buttons and form fields need text labels.

## Exclusions for this release

No login, team sync, live customer contact details, messaging, NAVER WORKS connection, quotes/PDF, payment, AI automation, or claim of production readiness. Those items require a shared backend and explicit data handling design.

## Next release candidates

Shared PostgreSQL data with organization scoped authorization; audit events; contact and company records separate from opportunities; consent and retention controls; import mapping; task notifications; consultation intake; NAVER WORKS API integration through its [public developer API](https://developers.worksmobile.com/kr/docs/api) after credentials and permissions are approved.
