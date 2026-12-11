# BiDiBi CRM platform

This directory contains the authenticated CRM under development. The repository root remains the December 14 presentation demo. Never put real customer data in the root demo.

## Current capabilities

- Supabase Auth login and organization-scoped row-level security (RLS)
- Accounts, contacts, deals, follow-up tasks, and manual inquiry intake
- Manual inquiries from personal staff accounts, including past contact time, source, customer, reply method, next action, due date, and resolution
- Paginated inquiry history and audit records
- Guarded WhatsApp and Telegram **message** webhooks; each accepted event becomes an inquiry without storing message bodies
- A dedicated CRM Supabase project; no commerce payment tables or keys in this app

Browser voice calling, number onboarding, provider accounts, staff invitations, and a live deployment are not configured. Telegram Bot API messaging does not supply a general voice-call inbox.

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
