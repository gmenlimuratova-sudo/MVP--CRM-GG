-- Run in a dedicated CRM Supabase project. Never apply this to the commerce project.
create extension if not exists pgcrypto;

create table public.crm_organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 120),
  created_at timestamptz not null default now()
);

create table public.crm_memberships (
  organization_id uuid not null references public.crm_organizations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('admin', 'manager', 'agent')),
  created_at timestamptz not null default now(),
  primary key (organization_id, user_id)
);

create or replace function public.crm_can_read(p_organization_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.crm_memberships m
    where m.organization_id = p_organization_id and m.user_id = (select auth.uid())
  );
$$;

create or replace function public.crm_can_write(p_organization_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.crm_memberships m
    where m.organization_id = p_organization_id
      and m.user_id = (select auth.uid())
      and m.role in ('admin', 'manager', 'agent')
  );
$$;

create or replace function public.crm_is_admin(p_organization_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.crm_memberships m
    where m.organization_id = p_organization_id
      and m.user_id = (select auth.uid()) and m.role = 'admin'
  );
$$;

revoke all on function public.crm_can_read(uuid), public.crm_can_write(uuid), public.crm_is_admin(uuid) from public;
grant execute on function public.crm_can_read(uuid), public.crm_can_write(uuid), public.crm_is_admin(uuid) to authenticated;

create table public.crm_accounts (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.crm_organizations(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 160),
  website text check (website is null or char_length(website) <= 300),
  created_at timestamptz not null default now(),
  unique (organization_id, id)
);

create table public.crm_contacts (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.crm_organizations(id) on delete cascade,
  account_id uuid,
  name text not null check (char_length(name) between 1 and 160),
  email text check (email is null or char_length(email) <= 320),
  phone_e164 text check (phone_e164 is null or phone_e164 ~ '^[+][1-9][0-9]{6,14}$'),
  created_at timestamptz not null default now(),
  unique (organization_id, id),
  foreign key (organization_id, account_id) references public.crm_accounts(organization_id, id)
);

create table public.crm_deals (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.crm_organizations(id) on delete cascade,
  account_id uuid not null,
  title text not null check (char_length(title) between 1 and 180),
  stage text not null default 'inquiry' check (stage in ('inquiry', 'sample', 'quote', 'won', 'lost')),
  amount_krw bigint not null default 0 check (amount_krw between 0 and 100000000000),
  owner_id uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, id),
  foreign key (organization_id, account_id) references public.crm_accounts(organization_id, id)
);

create table public.crm_tasks (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.crm_organizations(id) on delete cascade,
  deal_id uuid,
  title text not null check (char_length(title) between 1 and 240),
  due_on date,
  owner_id uuid references auth.users(id),
  done_at timestamptz,
  created_at timestamptz not null default now(),
  foreign key (organization_id, deal_id) references public.crm_deals(organization_id, id)
);

create table public.crm_inquiries (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.crm_organizations(id) on delete cascade,
  contact_id uuid,
  source text not null check (source in ('personal_call', 'business_phone', 'whatsapp', 'telegram', 'email', 'web', 'meeting', 'other')),
  customer_label text check (customer_label is null or char_length(customer_label) <= 160),
  contact_method text check (contact_method is null or char_length(contact_method) <= 160),
  summary text not null check (char_length(summary) between 1 and 2000),
  status text not null default 'new' check (status in ('new', 'working', 'resolved')),
  next_action text check (next_action is null or char_length(next_action) <= 240),
  due_on date,
  owner_id uuid not null references auth.users(id),
  received_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  foreign key (organization_id, contact_id) references public.crm_contacts(organization_id, id)
);

create table public.crm_interactions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.crm_organizations(id) on delete cascade,
  contact_id uuid,
  provider text not null check (provider in ('whatsapp', 'telegram', 'phone', 'email', 'web')),
  provider_event_id text not null check (char_length(provider_event_id) between 1 and 200),
  kind text not null check (kind in ('message', 'call', 'missed_call', 'inquiry')),
  external_contact_ref text check (external_contact_ref is null or char_length(external_contact_ref) <= 100),
  occurred_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (organization_id, provider, provider_event_id),
  foreign key (organization_id, contact_id) references public.crm_contacts(organization_id, id)
);

create table public.crm_audit_events (
  id bigint generated always as identity primary key,
  organization_id uuid not null references public.crm_organizations(id) on delete cascade,
  actor_id uuid,
  entity text not null,
  entity_id uuid not null,
  action text not null check (action in ('INSERT', 'UPDATE', 'DELETE')),
  occurred_at timestamptz not null default now()
);

create or replace function public.crm_validate_owner_membership()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.owner_id is not null and not exists (
    select 1 from public.crm_memberships m
    where m.organization_id = new.organization_id and m.user_id = new.owner_id
  ) then
    raise exception 'CRM owner must belong to the same organization';
  end if;
  return new;
end;
$$;
create trigger crm_deals_owner before insert or update on public.crm_deals
for each row execute function public.crm_validate_owner_membership();
create trigger crm_tasks_owner before insert or update on public.crm_tasks
for each row execute function public.crm_validate_owner_membership();
create trigger crm_inquiries_owner before insert or update on public.crm_inquiries
for each row execute function public.crm_validate_owner_membership();

create or replace function public.crm_audit_change()
returns trigger language plpgsql security definer set search_path = '' as $$
declare row_id uuid; org_id uuid;
begin
  if tg_op = 'DELETE' then row_id := old.id; org_id := old.organization_id;
  else row_id := new.id; org_id := new.organization_id; end if;
  insert into public.crm_audit_events (organization_id, actor_id, entity, entity_id, action)
  values (org_id, (select auth.uid()), tg_table_name, row_id, tg_op);
  if tg_op = 'DELETE' then return old; else return new; end if;
end;
$$;

create trigger crm_accounts_audit after insert or update or delete on public.crm_accounts
for each row execute function public.crm_audit_change();
create trigger crm_contacts_audit after insert or update or delete on public.crm_contacts
for each row execute function public.crm_audit_change();
create trigger crm_deals_audit after insert or update or delete on public.crm_deals
for each row execute function public.crm_audit_change();
create trigger crm_tasks_audit after insert or update or delete on public.crm_tasks
for each row execute function public.crm_audit_change();
create trigger crm_inquiries_audit after insert or update or delete on public.crm_inquiries
for each row execute function public.crm_audit_change();

create index crm_accounts_org_name_idx on public.crm_accounts (organization_id, name);
create index crm_contacts_org_phone_idx on public.crm_contacts (organization_id, phone_e164);
create index crm_deals_org_stage_idx on public.crm_deals (organization_id, stage);
create index crm_tasks_org_due_idx on public.crm_tasks (organization_id, due_on) where done_at is null;
create index crm_inquiries_org_status_idx on public.crm_inquiries (organization_id, status, received_at desc);
create index crm_interactions_org_time_idx on public.crm_interactions (organization_id, occurred_at desc);

alter table public.crm_organizations enable row level security;
alter table public.crm_memberships enable row level security;
alter table public.crm_accounts enable row level security;
alter table public.crm_contacts enable row level security;
alter table public.crm_deals enable row level security;
alter table public.crm_tasks enable row level security;
alter table public.crm_inquiries enable row level security;
alter table public.crm_interactions enable row level security;
alter table public.crm_audit_events enable row level security;

revoke all on public.crm_organizations, public.crm_memberships, public.crm_accounts,
  public.crm_contacts, public.crm_deals, public.crm_tasks, public.crm_inquiries, public.crm_interactions,
  public.crm_audit_events from anon, authenticated;
grant select on public.crm_organizations, public.crm_memberships, public.crm_accounts,
  public.crm_contacts, public.crm_deals, public.crm_tasks, public.crm_inquiries, public.crm_interactions,
  public.crm_audit_events to authenticated;
grant insert, update, delete on public.crm_accounts, public.crm_contacts,
  public.crm_deals, public.crm_tasks, public.crm_inquiries to authenticated;

create policy crm_org_read on public.crm_organizations for select to authenticated
using (public.crm_can_read(id));
create policy crm_membership_own on public.crm_memberships for select to authenticated
using (user_id = (select auth.uid()));

create policy crm_accounts_read on public.crm_accounts for select to authenticated
using (public.crm_can_read(organization_id));
create policy crm_accounts_insert on public.crm_accounts for insert to authenticated
with check (public.crm_can_write(organization_id));
create policy crm_accounts_update on public.crm_accounts for update to authenticated
using (public.crm_can_write(organization_id)) with check (public.crm_can_write(organization_id));
create policy crm_accounts_delete on public.crm_accounts for delete to authenticated
using (public.crm_is_admin(organization_id));

create policy crm_contacts_read on public.crm_contacts for select to authenticated
using (public.crm_can_read(organization_id));
create policy crm_contacts_insert on public.crm_contacts for insert to authenticated
with check (public.crm_can_write(organization_id));
create policy crm_contacts_update on public.crm_contacts for update to authenticated
using (public.crm_can_write(organization_id)) with check (public.crm_can_write(organization_id));
create policy crm_contacts_delete on public.crm_contacts for delete to authenticated
using (public.crm_is_admin(organization_id));

create policy crm_deals_read on public.crm_deals for select to authenticated
using (public.crm_can_read(organization_id));
create policy crm_deals_insert on public.crm_deals for insert to authenticated
with check (public.crm_can_write(organization_id));
create policy crm_deals_update on public.crm_deals for update to authenticated
using (public.crm_can_write(organization_id)) with check (public.crm_can_write(organization_id));
create policy crm_deals_delete on public.crm_deals for delete to authenticated
using (public.crm_is_admin(organization_id));

create policy crm_tasks_read on public.crm_tasks for select to authenticated
using (public.crm_can_read(organization_id));
create policy crm_tasks_insert on public.crm_tasks for insert to authenticated
with check (public.crm_can_write(organization_id));
create policy crm_tasks_update on public.crm_tasks for update to authenticated
using (public.crm_can_write(organization_id)) with check (public.crm_can_write(organization_id));
create policy crm_tasks_delete on public.crm_tasks for delete to authenticated
using (public.crm_is_admin(organization_id));

create policy crm_inquiries_read on public.crm_inquiries for select to authenticated
using (public.crm_can_read(organization_id));
create policy crm_inquiries_insert on public.crm_inquiries for insert to authenticated
with check (public.crm_can_write(organization_id) and owner_id = (select auth.uid()));
create policy crm_inquiries_update on public.crm_inquiries for update to authenticated
using (public.crm_can_write(organization_id)) with check (public.crm_can_write(organization_id));
create policy crm_inquiries_delete on public.crm_inquiries for delete to authenticated
using (public.crm_is_admin(organization_id));

create policy crm_interactions_read on public.crm_interactions for select to authenticated
using (public.crm_can_read(organization_id));
create policy crm_audit_admin_read on public.crm_audit_events for select to authenticated
using (public.crm_is_admin(organization_id));

-- One transaction for deduplicating a provider event and creating its inquiry.
-- Only the server-side CRM secret key may call this function.
create or replace function public.crm_ingest_inbound_event(
  p_organization_id uuid, p_owner_id uuid, p_provider text,
  p_event_id text, p_kind text, p_external_ref text
) returns boolean language plpgsql security definer set search_path = '' as $$
declare v_interaction_id uuid;
begin
  if not exists (select 1 from public.crm_memberships
    where organization_id = p_organization_id and user_id = p_owner_id) then
    raise exception 'Inbound owner is not a CRM member';
  end if;
  insert into public.crm_interactions
    (organization_id, provider, provider_event_id, kind, external_contact_ref)
  values (p_organization_id, p_provider, p_event_id, p_kind, p_external_ref)
  on conflict (organization_id, provider, provider_event_id) do nothing
  returning id into v_interaction_id;
  if v_interaction_id is null then return false; end if;
  insert into public.crm_inquiries
    (organization_id, source, customer_label, contact_method, summary, owner_id)
  values (p_organization_id, p_provider, '확인 필요', p_external_ref,
    case when p_kind = 'missed_call' then '부재중 통화 확인 필요'
         when p_kind = 'call' then '수신 통화 내용 확인 필요'
         else '신규 메시지 내용 확인 필요' end,
    p_owner_id);
  return true;
end;
$$;
revoke all on function public.crm_ingest_inbound_event(uuid, uuid, text, text, text, text) from public, anon, authenticated;
grant execute on function public.crm_ingest_inbound_event(uuid, uuid, text, text, text, text) to service_role;
