-- Roza Perfumes billing: database setup
-- Run in Supabase -> SQL Editor. Safe to run more than once.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------- tables
create table if not exists public.profiles (
  id         uuid primary key references auth.users(id) on delete cascade,
  email      text,
  name       text,
  role       text not null default 'cashier' check (role in ('admin','cashier')),
  created_at timestamptz not null default now()
);

create table if not exists public.settings (
  id         int primary key default 1 check (id = 1),
  data       jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.products (
  id          uuid primary key default gen_random_uuid(),
  name        text not null unique,
  brand       text,
  inspired    text,
  perfumer    text,
  category    text,
  gender      text,
  family      text,
  top         text,
  heart       text,
  base        text,
  description text,
  best_for    text,
  longevity   text,
  ai          boolean not null default false,
  sizes       jsonb not null default '[]'::jsonb,
  active      boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create sequence if not exists public.bill_no_seq;

create table if not exists public.bills (
  id           uuid primary key default gen_random_uuid(),
  no           text unique,
  created_at   timestamptz not null default now(),
  created_by   uuid references auth.users(id) on delete set null,
  cashier_name text,
  cust         text,
  phone        text,
  items        jsonb not null default '[]'::jsonb,
  sub          numeric(12,2) not null default 0,
  disc_type    text not null default 'amt' check (disc_type in ('amt','pct')),
  disc_val     numeric(12,2) not null default 0,
  disc         numeric(12,2) not null default 0,
  gst_pct      numeric(5,2) not null default 0,
  gst          numeric(12,2) not null default 0,
  total        numeric(12,2) not null default 0,
  pay          text,
  status       text not null default 'unsettled' check (status in ('unsettled','settled')),
  settled_at   timestamptz,
  settled_by   uuid references auth.users(id) on delete set null,
  settle_note  text,
  admin_seen   boolean not null default false,
  edited_at    timestamptz
);
alter table public.bills add column if not exists wa text;  -- customer WhatsApp number (phone = calling number)
create index if not exists bills_created_at_idx on public.bills (created_at desc);
create index if not exists bills_unseen_idx on public.bills (admin_seen) where not admin_seen;

-- ---------------------------------------------------------------- default settings
insert into public.settings (id, data) values (1, '{}'::jsonb) on conflict (id) do nothing;
-- add any missing keys, never overwrite what the owner already saved
update public.settings set data = jsonb_build_object(
  'shop',  'Roza Perfumes',
  'addr',  '',
  'phone', '',
  'gstin', '',
  'gst',   0,
  'prefix','RZ-',
  'sizes', '[6,12]'::jsonb,
  'cc',    '91',
  'cats',  '["Perfume","Attar","Essential Oil"]'::jsonb,
  'footer','Thank you for shopping with Roza Perfumes!',
  'waapp', '',
  'pays',  '["Cash","UPI","Card"]'::jsonb,
  'gkey',  '',
  'gmodel','gemini-flash-latest',
  'gprompt','',
  'cashierPrice', false,
  'notify', true,
  'sound',  true,
  'pushUrl',''
) || data
where id = 1;

-- ---------------------------------------------------------------- helpers
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, name)
  values (new.id, new.email, split_part(coalesce(new.email,''), '@', 1))
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- backfill users that already exist
insert into public.profiles (id, email, name)
select id, email, split_part(coalesce(email,''), '@', 1) from auth.users
on conflict (id) do nothing;

create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;

drop trigger if exists products_touch on public.products;
create trigger products_touch before update on public.products
  for each row execute function public.touch_updated_at();
drop trigger if exists settings_touch on public.settings;
create trigger settings_touch before update on public.settings
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------- bill rules
create or replace function public.bills_before_write()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  s        jsonb;
  admin    boolean := public.is_admin();
  it       jsonb;
  prod     record;
  sz       jsonb;
  newitems jsonb := '[]'::jsonb;
  q        numeric;
  pr       numeric;
  v_sub    numeric := 0;
  dv       numeric;
  pcat     text;
begin
  select data into s from public.settings where id = 1;
  s := coalesce(s, '{}'::jsonb);

  if tg_op = 'INSERT' then
    new.no           := coalesce(s->>'prefix','') || lpad(nextval('public.bill_no_seq')::text, 4, '0');
    new.created_at   := now();
    new.created_by   := auth.uid();
    new.cashier_name := (select coalesce(nullif(name,''), email) from public.profiles where id = auth.uid());
    new.admin_seen   := admin;
    new.gst_pct      := coalesce((s->>'gst')::numeric, 0);
    new.edited_at    := null;
    if not admin then
      new.status := 'unsettled';
      new.settled_at := null; new.settled_by := null; new.settle_note := null;
    elsif new.status = 'settled' then
      new.settled_at := now(); new.settled_by := auth.uid();
    end if;
  else
    new.no := old.no; new.created_at := old.created_at;
    new.created_by := old.created_by; new.cashier_name := old.cashier_name;
    new.gst_pct := old.gst_pct;
    if new.items is distinct from old.items or new.disc_type is distinct from old.disc_type
       or new.disc_val is distinct from old.disc_val or new.cust is distinct from old.cust
       or new.phone is distinct from old.phone or new.wa is distinct from old.wa then
      new.edited_at := now();
    end if;
    if new.status = 'settled' and old.status <> 'settled' then
      new.settled_at := coalesce(new.settled_at, now());
      new.settled_by := coalesce(new.settled_by, auth.uid());
    elsif new.status = 'unsettled' then
      new.settled_at := null; new.settled_by := null;
    end if;
  end if;

  if jsonb_typeof(new.items) <> 'array' or jsonb_array_length(new.items) = 0 then
    raise exception 'A bill needs at least one item';
  end if;

  for it in select * from jsonb_array_elements(new.items) loop
    q := floor(coalesce((it->>'qty')::numeric, 0));
    if q < 1 or q > 999 then raise exception 'Quantity must be between 1 and 999'; end if;
    pr := round(coalesce((it->>'price')::numeric, 0), 2);
    if not admin and not coalesce((s->>'cashierPrice')::boolean, false) then
      select * into prod from public.products where id = (it->>'pid')::uuid and active;
      if not found then raise exception 'Product not available: %', it->>'name'; end if;
      select e into sz from jsonb_array_elements(prod.sizes) e
        where (e->>'ml')::numeric = (it->>'ml')::numeric limit 1;
      if sz is null then raise exception 'Size % ml not sold for %', it->>'ml', prod.name; end if;
      pr := round(coalesce((sz->>'price')::numeric, 0), 2);
      if pr <= 0 then raise exception 'Price not set for % %ml', prod.name, it->>'ml'; end if;
      it := it || jsonb_build_object('name', prod.name);
    end if;
    if pr < 0 then raise exception 'Price cannot be negative'; end if;
    pcat := null;
    if coalesce(it->>'pid', '') ~ '^[0-9a-fA-F-]{36}$' then
      select category into pcat from public.products where id = (it->>'pid')::uuid;
    end if;
    newitems := newitems || jsonb_build_object(
      'pid', it->'pid', 'name', it->>'name', 'ml', (it->>'ml')::numeric, 'qty', q, 'price', pr,
      'cat', coalesce(nullif(pcat, ''), nullif(it->>'cat', ''), 'Perfume'));
    v_sub := v_sub + q * pr;
  end loop;
  new.items := newitems;

  if not admin and not coalesce((s->>'cashierPrice')::boolean, false) then
    new.disc_type := 'amt'; new.disc_val := 0;
  end if;

  new.sub := round(v_sub, 2);
  dv := greatest(coalesce(new.disc_val, 0), 0);
  if new.disc_type = 'pct' then
    dv := least(dv, 100);
    new.disc := round(new.sub * dv / 100, 2);
  else
    new.disc := round(least(dv, new.sub), 2);
  end if;
  new.disc_val := dv;
  new.gst   := round((new.sub - new.disc) * coalesce(new.gst_pct, 0) / 100, 2);
  new.total := round(new.sub - new.disc + new.gst, 2);
  return new;
end $$;

drop trigger if exists bills_before_write on public.bills;
create trigger bills_before_write before insert or update on public.bills
  for each row execute function public.bills_before_write();

-- ---------------------------------------------------------------- row level security
alter table public.profiles enable row level security;
alter table public.settings enable row level security;
alter table public.products enable row level security;
alter table public.bills    enable row level security;

drop policy if exists profiles_read on public.profiles;
create policy profiles_read on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_admin());
drop policy if exists profiles_update on public.profiles;
create policy profiles_update on public.profiles for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists settings_read on public.settings;
create policy settings_read on public.settings for select to authenticated using (true);
drop policy if exists settings_update on public.settings;
create policy settings_update on public.settings for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists products_read on public.products;
create policy products_read on public.products for select to authenticated using (true);
drop policy if exists products_insert on public.products;
create policy products_insert on public.products for insert to authenticated with check (public.is_admin());
drop policy if exists products_update on public.products;
create policy products_update on public.products for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
drop policy if exists products_delete on public.products;
create policy products_delete on public.products for delete to authenticated using (public.is_admin());

drop policy if exists bills_read on public.bills;
create policy bills_read on public.bills for select to authenticated using (true);
drop policy if exists bills_insert on public.bills;
create policy bills_insert on public.bills for insert to authenticated with check (created_by = auth.uid());
drop policy if exists bills_update on public.bills;
create policy bills_update on public.bills for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
drop policy if exists bills_delete on public.bills;
create policy bills_delete on public.bills for delete to authenticated using (public.is_admin());

-- ---------------------------------------------------------------- grants
grant usage on schema public to authenticated, service_role;
grant select, insert, update, delete on public.profiles, public.settings, public.products, public.bills to authenticated;
grant all on public.profiles, public.settings, public.products, public.bills to service_role;
grant usage, select on sequence public.bill_no_seq to authenticated, service_role;
grant execute on function public.is_admin() to authenticated, service_role;
revoke all on public.profiles, public.settings, public.products, public.bills from anon;

-- ---------------------------------------------------------------- realtime
alter table public.bills replica identity full;
do $$
declare t text;
begin
  foreach t in array array['bills','products','settings'] loop
    begin
      execute format('alter publication supabase_realtime add table public.%I', t);
    exception when duplicate_object then null;
              when undefined_object then raise notice 'publication supabase_realtime not found';
    end;
  end loop;
end $$;

-- ---------------------------------------------------------------- make yourself admin
-- After you add your user in Authentication -> Users, run (with your email):
--   update public.profiles set role = 'admin' where email = 'YOUR_ADMIN_EMAIL';
