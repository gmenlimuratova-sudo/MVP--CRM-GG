# BiDiBi CRM platform

This directory contains the authenticated CRM under development. The repository root remains the December 14 presentation demo. Never put real customer data in the root demo.

## Current capabilities

- Supabase Auth login and organization-scoped row-level security (RLS)
- Accounts, contacts, deals, follow-up tasks, and manual inquiry intake
- Manual inquiries from personal staff accounts, including past contact time, source, customer, reply method, next action, due date, and resolution
- Paginated inquiry history and audit records
- Guarded WhatsApp and Telegram **message** webhooks; each accepted event becomes an inquiry without storing message bodies
- A dedicated CRM Supabase project; no commerce payment tables or keys in this app
- Protected **재고 입고** page: explicit worker authorization, Telegram one-time code, session-bound 10-minute access, inventory RLS, append-only receiving records, and audit events
- ERP monthly sales planner: product prices, monthly revenue targets, required and additional units, and manual sold-unit entries. Product cost is kept in a separate CEO-only table and is never queried for staff.

Browser voice calling, number onboarding, provider accounts, staff invitations, and a live deployment are not configured. Telegram Bot API messaging does not supply a general voice-call inbox.

## Activate ERP sales planning

1. Apply `supabase/migrations/20261214000200_erp_sales_planning.sql` after the core and inventory migrations in the dedicated CRM project. This adds the `ceo` membership role. Assign that role to the CEO's Auth user only after the real account is created; no email or contact is hardcoded.
2. The CEO adds products, selling prices, and monthly targets at `/erp`. Staff can record confirmed sold units. For a KRW target and KRW product, required units are the ceiling of target revenue divided by unit selling price. Additional units use the remaining target after recorded estimated revenue. These entries are planning estimates, not payment or settled sales records.
3. The CEO alone can enter and read product cost. Cost has its own table with CEO-only RLS; staff queries and the monthly summary do not join it. Verify this with a real staff account before production use.
4. When the company opens its corporate account, the CEO selects its one partner bank and official HTTPS rate source. This stores bank metadata only. A reviewed server-side connector for that bank must then fetch, normalize, verify, and store exact-date rates from its official source. No connector is active yet. Foreign-currency planning and sales entries fail closed when that day's rate is absent; no manual or guessed rate is substituted.

The bank's published rate type and quote units must be defined when its connector is built. Use one consistent official rate basis for the organization, preserve the source and fetch time, and verify any bank API terms and credentials. Do not expose provider credentials to the browser.

## Activate inventory receiving

1. Apply `supabase/migrations/20261214000100_inventory_receiving.sql` **after** the core migration, in the dedicated CRM project only. This inventory module stores item and incoming quantity records; it does not use commerce payment data or calculate available stock after outgoing shipments.
2. Create a company Telegram bot with BotFather. A worker must open a **private** chat and press Start; bots cannot initiate a conversation from a phone number. Set `CRM_INVENTORY_TELEGRAM_BOT_TOKEN` in the CRM server environment only. Generate `CRM_INVENTORY_OTP_SECRET` as a random secret of at least 32 characters; do not commit either value.
3. Create the worker's Supabase Auth account and CRM organization membership first. An administrator must verify the worker's identity and private Telegram chat ID out of band. Then grant access in the CRM project SQL editor (replace the three sample values):

   ```sql
   insert into public.crm_inventory_authorizations
     (organization_id, user_id, telegram_chat_id, granted_by)
   values (
     'REPLACE_ORGANIZATION_UUID'::uuid,
     'REPLACE_WORKER_AUTH_UUID'::uuid,
     REPLACE_POSITIVE_PRIVATE_CHAT_ID,
     'REPLACE_ADMIN_AUTH_UUID'::uuid
   );
   ```

4. Sign in as that worker, open `/inventory`, request the 8-digit code, and enter it within five minutes. Only the approved private chat receives the message. A correct code can be used once, with at most five failed attempts and a one-minute send cooldown. The same Supabase session can read and append inventory for ten minutes. RLS also checks current authorization on every query, so removing the authorization row revokes access immediately.
5. Test a staff user without authorization and an authorized worker before/after code verification. Neither should see inventory rows until permitted. Check the admin audit log for item and receipt inserts.

The bot token and approved worker chat IDs are not configured in this repository, so no Telegram message is sent by a checkout alone. Do not enable this page on the public static presentation demo: local browser storage cannot enforce employee-only access.

## Set up the dedicated CRM database

1. Create a **new Supabase project** for CRM. Do not run the migration in the BiDiBi commerce project.
2. Apply `supabase/migrations/20261212000100_crm_core.sql` in the CRM project's SQL editor.
3. Create staff users through Supabase Auth. Disable open signups and configure the approved invitation flow before production use.
4. In the CRM project's SQL editor, create the first organization and admin membership. Replace the sample UUID with the actual Auth user ID:

   ```sql
   with org as (
     insert into public.crm_organizations (name)
     values ('BiDiBi CRM') returning id
   )
   insert into public.crm_memberships (organization_id, user_id, role)
   select id, 'REPLACE_WITH_AUTH_USER_UUID'::uuid, 'admin' from org;
   ```

5. Put the CRM project's URL and publishable key in local `.env.local` or Vercel environment variables. Keep the secret key server side. `env.example` lists keys; it contains no actual credentials.

## Run

```powershell
pnpm install --frozen-lockfile
pnpm dev
```

The repo root's `vercel.json` deploys only the static presentation demo. Deploy this directory as a separate Vercel project with `platform` as Root Directory after the database and Auth flow are verified. Do not point it at the commerce Supabase project.

## Channel configuration

The webhook endpoints fail closed until the CRM organization and owner IDs and provider verification secrets are configured. WhatsApp requires a verified Meta app, WhatsApp Business Account and approved number. Telegram requires a bot with a webhook secret. Register the exact HTTPS endpoint in each provider only after testing signature verification and retry behavior. These endpoints ingest metadata for messages; they do not receive audio or answer calls.

See [production plan](../docs/PRODUCTION_PLAN.md) for release gates and integration decisions.
