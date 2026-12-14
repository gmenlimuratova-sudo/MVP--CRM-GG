-- Apply only to the dedicated CRM Supabase project after crm_core.sql.
-- No commerce payment, invoice, or card data is stored here.
alter table public.crm_memberships drop constraint if exists crm_memberships_role_check;
alter table public.crm_memberships add constraint crm_memberships_role_check
  check (role in ('ceo', 'admin', 'manager', 'agent'));

create or replace function public.crm_can_write(p_organization_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.crm_memberships m
    where m.organization_id = p_organization_id
      and m.user_id = (select auth.uid())
      and m.role in ('ceo', 'admin', 'manager', 'agent')
  );
$$;

create or replace function public.crm_is_ceo(p_organization_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.crm_memberships m
    where m.organization_id = p_organization_id
      and m.user_id = (select auth.uid()) and m.role = 'ceo'
  );
$$;
revoke all on function public.crm_is_ceo(uuid) from public, anon;
grant execute on function public.crm_is_ceo(uuid) to authenticated;

-- Product selling price is shared with staff for target planning.
create table public.crm_erp_products (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.crm_organizations(id) on delete cascade,
  sku text not null check (char_length(sku) between 1 and 80),
  name text not null check (char_length(name) between 1 and 160),
  unit text not null default '개' check (char_length(unit) between 1 and 20),
  selling_price_amount numeric(20,2) not null check (selling_price_amount > 0 and selling_price_amount <= 1000000000),
  selling_currency text not null default 'KRW' check (selling_currency ~ '^[A-Z]{3}$'),
  active boolean not null default true,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, id),
  unique (organization_id, sku),
  foreign key (organization_id, created_by) references public.crm_memberships(organization_id, user_id)
);

-- Cost is isolated in a different table. No employee-visible view joins it.
create table public.crm_erp_product_costs (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.crm_organizations(id) on delete cascade,
  product_id uuid not null,
  unit_cost_amount numeric(20,2) not null check (unit_cost_amount between 0 and 1000000000),
  cost_currency text not null default 'KRW' check (cost_currency ~ '^[A-Z]{3}$'),
  updated_by uuid not null references auth.users(id),
  updated_at timestamptz not null default now(),
  unique (organization_id, product_id),
  foreign key (organization_id, product_id) references public.crm_erp_products(organization_id, id),
  foreign key (organization_id, updated_by) references public.crm_memberships(organization_id, user_id)
);

create table public.crm_erp_monthly_targets (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.crm_organizations(id) on delete cascade,
  product_id uuid not null,
  target_month date not null check (extract(day from target_month) = 1),
  target_amount numeric(20,2) not null check (target_amount between 0 and 1000000000000),
  target_currency text not null default 'KRW' check (target_currency ~ '^[A-Z]{3}$'),
  rate_date date not null,
  updated_by uuid not null references auth.users(id),
  updated_at timestamptz not null default now(),
  unique (organization_id, product_id, target_month),
  foreign key (organization_id, product_id) references public.crm_erp_products(organization_id, id),
  foreign key (organization_id, updated_by) references public.crm_memberships(organization_id, user_id)
);

-- One bank is selected by the CEO for the organization. The bank code cannot
-- change after selection; a new rate provider requires a reviewed migration.
create table public.crm_erp_bank_settings (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null unique references public.crm_organizations(id) on delete cascade,
  bank_code text not null check (bank_code ~ '^[a-z_]{2,40}$'),
  bank_name text not null check (char_length(bank_name) between 1 and 120),
  official_rates_url text not null check (official_rates_url ~ '^https://[^ ]+$' and char_length(official_rates_url) <= 300),
  selected_by uuid not null references auth.users(id),
  selected_at timestamptz not null default now(),
  foreign key (organization_id, selected_by) references public.crm_memberships(organization_id, user_id)
);

-- Rates are inserted only by a verified server-side bank connector. KRW is
-- implicitly 1 KRW per KRW and needs no row.
create table public.crm_erp_fx_rates (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.crm_organizations(id) on delete cascade,
  rate_date date not null,
  currency text not null check (currency ~ '^[A-Z]{3}$' and currency <> 'KRW'),
  krw_per_unit numeric(20,6) not null check (krw_per_unit > 0 and krw_per_unit <= 1000000000),
  bank_code text not null check (bank_code ~ '^[a-z_]{2,40}$'),
  source_reference text not null check (char_length(source_reference) between 1 and 300),
  fetched_at timestamptz not null default now(),
  unique (organization_id, rate_date, currency),
  foreign key (organization_id) references public.crm_erp_bank_settings(organization_id)
);

create or replace function public.crm_erp_validate_rate_bank()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.crm_erp_bank_settings b
    where b.organization_id = new.organization_id and b.bank_code = new.bank_code) then
    raise exception 'ERP rate bank does not match organization bank';
  end if;
  return new;
end;
$$;
create trigger crm_erp_rate_bank before insert or update on public.crm_erp_fx_rates
for each row execute function public.crm_erp_validate_rate_bank();

-- Staff enter sold units manually. The database captures the catalog price at insert time.
-- These entries are operational estimates, not settled revenue or payment records.
create table public.crm_erp_sales_entries (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.crm_organizations(id) on delete cascade,
  product_id uuid not null,
  sold_on date not null,
  quantity integer not null check (quantity between 1 and 1000000),
  unit_price_krw numeric(20,2) not null,
  selling_currency text not null check (selling_currency ~ '^[A-Z]{3}$'),
  selling_price_amount numeric(20,2) not null,
  rate_used numeric(20,6) not null,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  foreign key (organization_id, product_id) references public.crm_erp_products(organization_id, id),
  foreign key (organization_id, created_by) references public.crm_memberships(organization_id, user_id)
);

create or replace function public.crm_erp_capture_sales_price()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_price numeric(20,2); v_currency text; v_rate numeric(20,6);
begin
  select selling_price_amount, selling_currency into v_price, v_currency from public.crm_erp_products
    where organization_id = new.organization_id and id = new.product_id and active = true;
  if v_price is null then raise exception 'ERP product is unavailable'; end if;
  if v_currency = 'KRW' then v_rate := 1;
  else
    select krw_per_unit into v_rate from public.crm_erp_fx_rates
      where organization_id = new.organization_id and rate_date = new.sold_on and currency = v_currency;
  end if;
  if v_rate is null then raise exception 'ERP bank rate is missing for the sale date'; end if;
  new.unit_price_krw := round(v_price * v_rate, 2);
  new.selling_currency := v_currency;
  new.selling_price_amount := v_price;
  new.rate_used := v_rate;
  return new;
end;
$$;
create trigger crm_erp_sales_price before insert on public.crm_erp_sales_entries
for each row execute function public.crm_erp_capture_sales_price();

create index crm_erp_products_org_active_idx on public.crm_erp_products(organization_id, active, name);
create index crm_erp_rates_org_date_idx on public.crm_erp_fx_rates(organization_id, rate_date desc);
create index crm_erp_sales_org_date_idx on public.crm_erp_sales_entries(organization_id, sold_on desc);
create index crm_erp_sales_product_date_idx on public.crm_erp_sales_entries(organization_id, product_id, sold_on);

-- SECURITY INVOKER keeps the underlying sales-entry RLS in force.
create view public.crm_erp_monthly_sales_summary with (security_invoker = true) as
select organization_id, product_id, date_trunc('month', sold_on)::date as target_month,
  sum(quantity)::bigint as sold_units,
  sum(quantity::numeric * unit_price_krw)::numeric(24,2)::text as estimated_revenue_krw
from public.crm_erp_sales_entries
group by organization_id, product_id, date_trunc('month', sold_on)::date;

alter table public.crm_erp_products enable row level security;
alter table public.crm_erp_product_costs enable row level security;
alter table public.crm_erp_bank_settings enable row level security;
alter table public.crm_erp_fx_rates enable row level security;
alter table public.crm_erp_monthly_targets enable row level security;
alter table public.crm_erp_sales_entries enable row level security;
revoke all on public.crm_erp_products, public.crm_erp_product_costs,
  public.crm_erp_monthly_targets, public.crm_erp_sales_entries,
  public.crm_erp_fx_rates, public.crm_erp_bank_settings from anon, authenticated;
grant select on public.crm_erp_products, public.crm_erp_monthly_targets,
  public.crm_erp_fx_rates, public.crm_erp_bank_settings,
  public.crm_erp_sales_entries to authenticated;
grant insert, update on public.crm_erp_products, public.crm_erp_monthly_targets to authenticated;
grant insert on public.crm_erp_bank_settings to authenticated;
grant insert on public.crm_erp_sales_entries to authenticated;
grant select, insert, update on public.crm_erp_product_costs to authenticated;
revoke all on public.crm_erp_monthly_sales_summary from anon, authenticated;
grant select on public.crm_erp_monthly_sales_summary to authenticated;

create policy crm_erp_products_read on public.crm_erp_products for select to authenticated
using (public.crm_can_read(organization_id));
create policy crm_erp_products_insert on public.crm_erp_products for insert to authenticated
with check (public.crm_is_ceo(organization_id) and created_by = (select auth.uid()));
create policy crm_erp_products_update on public.crm_erp_products for update to authenticated
using (public.crm_is_ceo(organization_id)) with check (public.crm_is_ceo(organization_id));

create policy crm_erp_costs_ceo_read on public.crm_erp_product_costs for select to authenticated
using (public.crm_is_ceo(organization_id));
create policy crm_erp_costs_ceo_insert on public.crm_erp_product_costs for insert to authenticated
with check (public.crm_is_ceo(organization_id) and updated_by = (select auth.uid()));
create policy crm_erp_costs_ceo_update on public.crm_erp_product_costs for update to authenticated
using (public.crm_is_ceo(organization_id))
with check (public.crm_is_ceo(organization_id) and updated_by = (select auth.uid()));

create policy crm_erp_bank_read on public.crm_erp_bank_settings for select to authenticated
using (public.crm_can_read(organization_id));
create policy crm_erp_bank_ceo_insert on public.crm_erp_bank_settings for insert to authenticated
with check (public.crm_is_ceo(organization_id) and selected_by = (select auth.uid()));

create policy crm_erp_rates_read on public.crm_erp_fx_rates for select to authenticated
using (public.crm_can_read(organization_id));

create policy crm_erp_targets_read on public.crm_erp_monthly_targets for select to authenticated
using (public.crm_can_read(organization_id));
create policy crm_erp_targets_insert on public.crm_erp_monthly_targets for insert to authenticated
with check (public.crm_is_ceo(organization_id) and updated_by = (select auth.uid()));
create policy crm_erp_targets_update on public.crm_erp_monthly_targets for update to authenticated
using (public.crm_is_ceo(organization_id))
with check (public.crm_is_ceo(organization_id) and updated_by = (select auth.uid()));

create policy crm_erp_sales_read on public.crm_erp_sales_entries for select to authenticated
using (public.crm_can_read(organization_id));
create policy crm_erp_sales_insert on public.crm_erp_sales_entries for insert to authenticated
with check (public.crm_can_write(organization_id) and created_by = (select auth.uid()));

create trigger crm_erp_products_audit after insert or update on public.crm_erp_products
for each row execute function public.crm_audit_change();
create trigger crm_erp_costs_audit after insert or update on public.crm_erp_product_costs
for each row execute function public.crm_audit_change();
create trigger crm_erp_bank_audit after insert on public.crm_erp_bank_settings
for each row execute function public.crm_audit_change();
create trigger crm_erp_rates_audit after insert or update on public.crm_erp_fx_rates
for each row execute function public.crm_audit_change();
create trigger crm_erp_targets_audit after insert or update on public.crm_erp_monthly_targets
for each row execute function public.crm_audit_change();
create trigger crm_erp_sales_audit after insert on public.crm_erp_sales_entries
for each row execute function public.crm_audit_change();
