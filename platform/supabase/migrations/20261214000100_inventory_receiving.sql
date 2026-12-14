-- Apply only to the dedicated CRM Supabase project, after crm_core.sql.
-- Inventory permissions are explicit per employee, separate from general CRM roles.
create table public.crm_inventory_authorizations (
  organization_id uuid not null references public.crm_organizations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  telegram_chat_id bigint unique check (telegram_chat_id > 0),
  granted_by uuid references auth.users(id),
  granted_at timestamptz not null default now(),
  primary key (organization_id, user_id),
  foreign key (organization_id, user_id) references public.crm_memberships(organization_id, user_id) on delete cascade
);

create table public.crm_inventory_challenges (
  organization_id uuid not null references public.crm_organizations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  requested_at timestamptz not null default now(),
  expires_at timestamptz not null,
  code_hash text not null check (code_hash ~ '^[0-9a-f]{64}$'),
  failed_attempts integer not null default 0 check (failed_attempts between 0 and 5),
  primary key (organization_id, user_id)
);

create table public.crm_inventory_access_grants (
  organization_id uuid not null references public.crm_organizations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  session_id uuid not null,
  verified_at timestamptz not null default now(),
  expires_at timestamptz not null,
  primary key (organization_id, user_id, session_id)
);
create index crm_inventory_grants_expiry_idx on public.crm_inventory_access_grants(expires_at);

create or replace function public.crm_inventory_authorized(p_organization_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.crm_inventory_authorizations a
    join public.crm_memberships m on m.organization_id = a.organization_id and m.user_id = a.user_id
    where a.organization_id = p_organization_id and a.user_id = (select auth.uid())
      and a.telegram_chat_id is not null
  );
$$;

create or replace function public.crm_inventory_verified(p_organization_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.crm_inventory_authorized(p_organization_id)
    and exists (
      select 1 from public.crm_inventory_access_grants g
      where g.organization_id = p_organization_id
        and g.user_id = (select auth.uid())
        and g.session_id::text = (select auth.jwt()->>'session_id')
        and g.expires_at > now()
    );
$$;
revoke all on function public.crm_inventory_authorized(uuid), public.crm_inventory_verified(uuid) from public, anon;
grant execute on function public.crm_inventory_authorized(uuid), public.crm_inventory_verified(uuid) to authenticated;

-- Service role only. Codes are generated with a CSPRNG and HMAC-hashed by the server.
-- Telegram delivery is permitted only after an admin records an approved chat ID.
create or replace function public.crm_inventory_begin_challenge(
  p_organization_id uuid, p_user_id uuid, p_code_hash text
)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_code_hash !~ '^[0-9a-f]{64}$' then raise exception 'Invalid code hash'; end if;
  if not exists (
    select 1 from public.crm_inventory_authorizations a
    join public.crm_memberships m on m.organization_id = a.organization_id and m.user_id = a.user_id
    where a.organization_id = p_organization_id and a.user_id = p_user_id
      and a.telegram_chat_id is not null
  ) then raise exception 'Inventory access denied'; end if;
  insert into public.crm_inventory_challenges
    (organization_id, user_id, requested_at, expires_at, code_hash, failed_attempts)
  values (p_organization_id, p_user_id, now(), now() + interval '5 minutes', p_code_hash, 0)
  on conflict (organization_id, user_id) do update
    set requested_at = excluded.requested_at, expires_at = excluded.expires_at,
      code_hash = excluded.code_hash, failed_attempts = 0
    where public.crm_inventory_challenges.requested_at <= now() - interval '60 seconds';
  if not found then raise exception 'Inventory code request rate limited'; end if;
end;
$$;

create or replace function public.crm_inventory_verify_challenge(
  p_organization_id uuid, p_user_id uuid, p_session_id uuid, p_code_hash text
) returns boolean language plpgsql security definer set search_path = '' as $$
declare v_challenge public.crm_inventory_challenges%rowtype;
begin
  select * into v_challenge from public.crm_inventory_challenges
    where organization_id = p_organization_id and user_id = p_user_id for update;
  if not found or v_challenge.expires_at <= now() or v_challenge.failed_attempts >= 5 then return false; end if;
  if not exists (
    select 1 from public.crm_inventory_authorizations a
    join public.crm_memberships m on m.organization_id = a.organization_id and m.user_id = a.user_id
    where a.organization_id = p_organization_id and a.user_id = p_user_id
  ) then return false; end if;
  if v_challenge.code_hash <> p_code_hash then
    update public.crm_inventory_challenges set failed_attempts = failed_attempts + 1
      where organization_id = p_organization_id and user_id = p_user_id;
    return false;
  end if;
  delete from public.crm_inventory_challenges
    where organization_id = p_organization_id and user_id = p_user_id;
  insert into public.crm_inventory_access_grants(organization_id, user_id, session_id, expires_at)
  values (p_organization_id, p_user_id, p_session_id, now() + interval '10 minutes')
  on conflict (organization_id, user_id, session_id) do update
    set verified_at = now(), expires_at = excluded.expires_at;
  return true;
end;
$$;
revoke all on function public.crm_inventory_begin_challenge(uuid, uuid, text),
  public.crm_inventory_verify_challenge(uuid, uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.crm_inventory_begin_challenge(uuid, uuid, text),
  public.crm_inventory_verify_challenge(uuid, uuid, uuid, text) to service_role;

create table public.crm_inventory_items (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.crm_organizations(id) on delete cascade,
  sku text not null check (char_length(sku) between 1 and 80),
  name text not null check (char_length(name) between 1 and 160),
  unit text not null default '개' check (char_length(unit) between 1 and 20),
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  unique (organization_id, id),
  unique (organization_id, sku),
  foreign key (organization_id, created_by) references public.crm_memberships(organization_id, user_id)
);

create table public.crm_inventory_receipts (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.crm_organizations(id) on delete cascade,
  item_id uuid not null,
  quantity integer not null check (quantity between 1 and 1000000),
  received_on date not null,
  reference text check (reference is null or char_length(reference) <= 100),
  notes text check (notes is null or char_length(notes) <= 1000),
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  foreign key (organization_id, item_id) references public.crm_inventory_items(organization_id, id),
  foreign key (organization_id, created_by) references public.crm_memberships(organization_id, user_id)
);
create index crm_inventory_receipts_org_date_idx on public.crm_inventory_receipts(organization_id, received_on desc);
create index crm_inventory_receipts_item_idx on public.crm_inventory_receipts(organization_id, item_id);

alter table public.crm_inventory_authorizations enable row level security;
alter table public.crm_inventory_challenges enable row level security;
alter table public.crm_inventory_access_grants enable row level security;
alter table public.crm_inventory_items enable row level security;
alter table public.crm_inventory_receipts enable row level security;
revoke all on public.crm_inventory_authorizations, public.crm_inventory_challenges,
  public.crm_inventory_access_grants, public.crm_inventory_items,
  public.crm_inventory_receipts from anon, authenticated;
grant select, insert on public.crm_inventory_items, public.crm_inventory_receipts to authenticated;

create policy crm_inventory_items_read on public.crm_inventory_items for select to authenticated
using (public.crm_inventory_verified(organization_id));
create policy crm_inventory_items_insert on public.crm_inventory_items for insert to authenticated
with check (public.crm_inventory_verified(organization_id) and created_by = (select auth.uid()));
create policy crm_inventory_receipts_read on public.crm_inventory_receipts for select to authenticated
using (public.crm_inventory_verified(organization_id));
create policy crm_inventory_receipts_insert on public.crm_inventory_receipts for insert to authenticated
with check (public.crm_inventory_verified(organization_id) and created_by = (select auth.uid()));

create trigger crm_inventory_items_audit after insert on public.crm_inventory_items
for each row execute function public.crm_audit_change();
create trigger crm_inventory_receipts_audit after insert on public.crm_inventory_receipts
for each row execute function public.crm_audit_change();
