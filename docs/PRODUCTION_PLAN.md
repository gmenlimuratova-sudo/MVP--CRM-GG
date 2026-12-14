# Production CRM plan — 2026-12-12

## Business requirement

All customer inquiries must be recorded, regardless of whether they arrive through a company channel, a staff member's personal account, email, a meeting, or a website. Staff need a shared follow-up queue and history. Commerce payment data must remain in a separate system.

## Priority 1 — Secure foundation

**Implemented in code:** a separate `platform` application, Supabase Auth session handling, organization membership, RLS on every CRM table, audit events, and a CRM-only database migration. **Activation gate:** create the dedicated CRM Supabase project, run the migration there, configure Auth invitations, and test cross-organization access with real users. The existing commerce Supabase project must not receive these tables or the CRM secret key.

## Priority 2 — Working CRM records

**Implemented in code:** accounts, contacts, deals, tasks, and manual inquiries. Staff can enter a historical customer inquiry, its channel, contact method, next action, due date, and mark it resolved. Inquiry pages show all records through pagination. **Next:** customer deduplication, contact linking, staff assignment, search and filters, exports with role checks, and a full activity timeline. Measure inquiry-to-first-response time and overdue follow-ups.

## Priority 3 — Shared intake

**Implemented in code:** signed WhatsApp message webhook and Telegram bot message webhook, disabled until configured; provider event IDs prevent duplicate inquiries. Only event metadata and an external reference are stored. **Next:** secure email and website intake, verified provider onboarding, customer identity matching, and assignment rules. Personal account conversations remain staff-entered unless a provider explicitly supports an approved business integration. Staff must log those interactions promptly; a CRM cannot silently access private accounts.

## Priority 4 — Calls and contact center

Choose and verify a Korean mobile number and provider before promising a shared browser call queue. WhatsApp Business Calling may support in-app calls and provider routing after business onboarding, eligibility and number verification. Build agent availability, ringing/accept/reject, missed-call capture, consent-aware recording rules, fallback routing, and quality monitoring only against a provider contract and tested API. Telegram Bot API supports messages, not ordinary user voice calls delivered to this CRM. A Telegram account may accept app-to-app calls on a Korean mobile identity, but those calls currently require a human on Telegram; staff can log them manually. A customer abroad can use app data instead of an international cellular voice call when that app supports the specific call route.

## Priority 5 — Release and operations

Create a separate Vercel project for `platform`, with CRM-only environment variables. Add migration CI, backups and restore drills, monitoring, error alerting, retention and deletion policy, staff onboarding/offboarding, and a short pilot with real consented customers. Do not launch live customer intake until the database migration, RLS isolation, webhook signatures, user roles, and incident recovery pass. Keep the static presentation demo available independently for December 14.

## Data boundary

The CRM stores customer identity, inquiry, deal, task, and channel metadata. Commerce owns carts, orders, payment tokens, receipts, refunds, and settlement. If a sales view later needs order status, exchange only a minimal, read-only order summary through an authenticated server-to-server API with customer consent and an audit trail. Never put commerce payment credentials, card data, or raw payment payloads in CRM.

The authenticated CRM also has an **inventory receiving** module in code. It stores item identity and positive incoming quantities in dedicated CRM tables. It does not store invoices, card information, payments, or outgoing stock movements. Explicit worker authorization and an admin-approved private Telegram chat ID are required. A server-generated eight-digit one-time code expires in five minutes, is limited to five failed attempts, and opens a ten-minute session-bound window. RLS enforces the gate for direct database queries. The public static demo cannot provide this protection and does not expose the module.

## Acceptance checks before a real launch

- A user from organization A cannot read or change organization B's records, including via direct table API.
- A non-member cannot open the CRM or create an inquiry.
- A staff member can log an inquiry received yesterday on a personal account, set follow-up, and find it on a later page.
- A duplicate provider event creates one interaction and one inquiry.
- An unsigned webhook request is rejected; an unconfigured integration stays disabled.
- A revoked staff account loses access; backup restore is verified.
- A general CRM employee cannot read inventory via page or direct table API. An approved worker cannot read it before Telegram code verification, after the ten-minute window, or after permission revocation.
- An inventory code is never logged or stored in plaintext, cannot be reused, and is delivered only to the admin-approved private Telegram chat. Group chat IDs are rejected.

## Decisions needed to activate external services

1. Owner of the new Supabase project and the first CRM admin Auth user.
2. Business phone number type and provider eligibility for WhatsApp Business Calling.
3. Provider for browser voice routing, with Korean number and agent-seat availability confirmed.
4. Data retention, customer notice, recording consent, and approved staff use of personal accounts.
5. CRM Supabase project, company Telegram bot token, an inventory OTP secret, and the identity-verified private chat IDs of the workers to approve.
