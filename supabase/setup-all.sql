-- Roza Perfumes billing: complete database setup in one file (001 to 005).
-- Paste all of it into Supabase -> SQL Editor -> Run. Safe to run more than once.

-- ===================================================== 001-setup.sql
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

-- ===================================================== 002-push.sql
-- Roza Perfumes billing: push notifications to the owner's phone
-- Run after 001-setup.sql. Safe to run more than once.

do $$ begin
  create extension if not exists pg_net with schema extensions;
exception when others then
  raise notice 'pg_net is not available here: %', sqlerrm;
end $$;

-- server-only secrets (VAPID keys made by the bill-push function). RLS on, no policies.
create table if not exists public.app_secrets (
  k text primary key,
  v text not null
);
alter table public.app_secrets enable row level security;
revoke all on public.app_secrets from anon, authenticated;

-- one push per bill
create table if not exists public.push_log (
  bill_id uuid primary key,
  sent_at timestamptz not null default now()
);
alter table public.push_log enable row level security;
revoke all on public.push_log from anon, authenticated;

-- phones that receive bill notifications
create table if not exists public.push_subs (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users(id) on delete cascade,
  endpoint     text not null unique,
  subscription jsonb not null,
  device       text,
  created_at   timestamptz not null default now()
);
alter table public.push_subs enable row level security;

drop policy if exists push_subs_read on public.push_subs;
create policy push_subs_read on public.push_subs for select to authenticated using (user_id = auth.uid());
drop policy if exists push_subs_delete on public.push_subs;
create policy push_subs_delete on public.push_subs for delete to authenticated using (user_id = auth.uid());
drop policy if exists push_subs_insert on public.push_subs;
create policy push_subs_insert on public.push_subs for insert to authenticated
  with check (user_id = auth.uid() and public.is_admin());
drop policy if exists push_subs_update on public.push_subs;
create policy push_subs_update on public.push_subs for update to authenticated
  using (user_id = auth.uid() and public.is_admin()) with check (user_id = auth.uid() and public.is_admin());

grant select, insert, update, delete on public.push_subs to authenticated;
grant all on public.app_secrets, public.push_log, public.push_subs to service_role;
grant select on public.bills, public.profiles, public.settings to service_role;

-- Function URL. Replace YOUR-PROJECT-REF with your project's ref (Settings -> General),
-- or leave it: the app fills it in from config.js the first time the owner signs in.
update public.settings
   set data = data || jsonb_build_object('pushUrl', 'https://YOUR-PROJECT-REF.supabase.co/functions/v1/bill-push')
 where id = 1 and coalesce(data->>'pushUrl', '') = ''
   and 'YOUR-PROJECT-REF' <> 'YOUR-PROJECT-REF';  -- remove this line after replacing the ref

-- call the function for every new bill
create or replace function public.bills_after_insert_push()
returns trigger language plpgsql security definer set search_path = public as $$
declare url text;
begin
  select data->>'pushUrl' into url from public.settings where id = 1;
  if coalesce(url, '') = '' or url like '%YOUR-PROJECT-REF%' then return new; end if;
  begin
    perform net.http_post(
      url     := url,
      body    := jsonb_build_object('bill_id', new.id),
      headers := '{"Content-Type":"application/json"}'::jsonb
    );
  exception when others then
    raise warning 'bill push failed: %', sqlerrm;  -- never block a bill because of push
  end;
  return new;
end $$;

drop trigger if exists bills_after_insert_push on public.bills;
create trigger bills_after_insert_push after insert on public.bills
  for each row execute function public.bills_after_insert_push();

-- ===================================================== 003-products.sql
-- Roza Perfumes product list (generated by tools/make_products_sql.py). Safe to run more than once:
-- products that already exist are left alone, so prices you set in the app are never overwritten.
insert into public.products (name, brand, inspired, category, sizes) values
  ('Paco Rabanne 1 Million', 'Designer Inspired', 'Paco Rabanne 1 Million', 'Perfume', '[{"ml": 6, "price": 0}, {"ml": 12, "price": 0}]'::jsonb),
  ('9PM REBEL', 'Arabian', 'Afnan 9PM Rebel', 'Perfume', '[{"ml": 6, "price": 0}, {"ml": 12, "price": 0}]'::jsonb),
  ('Ajmal Black oud', 'Arabian', 'Ajmal Black Oud', 'Perfume', '[{"ml": 6, "price": 0}, {"ml": 12, "price": 0}]'::jsonb),
  ('Ajmal Musk Rizali', 'Arabian', 'Ajmal Musk Rizali', 'Perfume', '[{"ml": 6, "price": 0}, {"ml": 12, "price": 0}]'::jsonb),
  ('Ameerul Oud', 'Arabian', 'Lattafa Ameer Al Oudh', 'Perfume', '[{"ml": 6, "price": 0}, {"ml": 12, "price": 0}]'::jsonb),
  ('Khalisi', 'House Blends', null, 'Perfume', '[{"ml": 6, "price": 0}, {"ml": 12, "price": 0}]'::jsonb),
  ('Azzaro Most Wanted', 'Designer Inspired', 'Azzaro The Most Wanted', 'Perfume', '[{"ml": 6, "price": 0}, {"ml": 12, "price": 0}]'::jsonb),
  ('Balmain Paris', 'Designer Inspired', null, 'Perfume', '[{"ml": 6, "price": 0}, {"ml": 12, "price": 0}]'::jsonb),
  ('Bin-Sheikh', 'Arabian', null, 'Perfume', '[{"ml": 6, "price": 0}, {"ml": 12, "price": 0}]'::jsonb),
  ('Black Oud', 'Arabian', null, 'Perfume', '[{"ml": 6, "price": 0}, {"ml": 12, "price": 0}]'::jsonb),
  ('Bleu De Chanel', 'Designer Inspired', 'Chanel Bleu de Chanel', 'Perfume', '[{"ml": 6, "price": 0}, {"ml": 12, "price": 0}]'::jsonb),
  ('Cigar', 'House Blends', null, 'Perfume', '[{"ml": 6, "price": 0}, {"ml": 12, "price": 0}]'::jsonb),
  ('Creation', 'House Blends', null, 'Perfume', '[{"ml": 6, "price": 0}, {"ml": 12, "price": 0}]'::jsonb),
  ('Mercury', 'House Blends', null, 'Perfume', '[{"ml": 6, "price": 0}, {"ml": 12, "price": 0}]'::jsonb),
  ('Dark Chocolate', 'House Blends', null, 'Perfume', '[{"ml": 6, "price": 0}, {"ml": 12, "price": 0}]'::jsonb),
  ('Davidof Cool Water Man', 'Designer Inspired', 'Davidoff Cool Water (Men)', 'Perfume', '[{"ml": 6, "price": 0}, {"ml": 12, "price": 0}]'::jsonb),
  ('Davidof Cool Water Woman', 'Designer Inspired', 'Davidoff Cool Water Woman', 'Perfume', '[{"ml": 6, "price": 0}, {"ml": 12, "price": 0}]'::jsonb),
  ('Dior Suavage', 'Designer Inspired', 'Dior Sauvage', 'Perfume', '[{"ml": 6, "price": 0}, {"ml": 12, "price": 0}]'::jsonb),
  ('GoodGirl (Carolina Herrera)', 'Designer Inspired', 'Carolina Herrera Good Girl', 'Perfume', '[{"ml": 6, "price": 0}, {"ml": 12, "price": 0}]'::jsonb),
  ('Hurain', 'Attars', null, 'Attar', '[{"ml": 6, "price": 0}, {"ml": 12, "price": 0}]'::jsonb),
  ('Green Leather', 'House Blends', null, 'Perfume', '[{"ml": 6, "price": 0}, {"ml": 12, "price": 0}]'::jsonb),
  ('Gucci Flora ++', 'Designer Inspired', 'Gucci Flora', 'Perfume', '[{"ml": 6, "price": 0}, {"ml": 12, "price": 0}]'::jsonb),
  ('Gucci Rush', 'Designer Inspired', 'Gucci Rush', 'Perfume', '[{"ml": 6, "price": 0}, {"ml": 12, "price": 0}]'::jsonb),
  ('Gulab', 'Attars', null, 'Attar', '[{"ml": 6, "price": 0}, {"ml": 12, "price": 0}]'::jsonb),
  ('Hazel', 'House Blends', null, 'Perfume', '[{"ml": 6, "price": 0}, {"ml": 12, "price": 0}]'::jsonb),
  ('Lumina', 'House Blends', null, 'Perfume', '[{"ml": 6, "price": 0}, {"ml": 12, "price": 0}]'::jsonb),
  ('Ice Hawas (Rasasi)', 'Arabian', 'Rasasi Hawas Ice', 'Perfume', '[{"ml": 6, "price": 0}, {"ml": 12, "price": 0}]'::jsonb),
  ('Icon (Dunhill)', 'Designer Inspired', 'Dunhill Icon', 'Perfume', '[{"ml": 6, "price": 0}, {"ml": 12, "price": 0}]'::jsonb),
  ('Jaguar Black', 'Designer Inspired', 'Jaguar Classic Black', 'Perfume', '[{"ml": 6, "price": 0}, {"ml": 12, "price": 0}]'::jsonb),
  ('Latafa Khamrah', 'Arabian', 'Lattafa Khamrah', 'Perfume', '[{"ml": 6, "price": 0}, {"ml": 12, "price": 0}]'::jsonb),
  ('Lcosta White', 'Designer Inspired', 'Lacoste L.12.12 Blanc (White)', 'Perfume', '[{"ml": 6, "price": 0}, {"ml": 12, "price": 0}]'::jsonb),
  ('Medina', 'Arabian', null, 'Perfume', '[{"ml": 6, "price": 0}, {"ml": 12, "price": 0}]'::jsonb),
  ('Messytara', 'House Blends', null, 'Perfume', '[{"ml": 6, "price": 0}, {"ml": 12, "price": 0}]'::jsonb),
  ('Emotion', 'House Blends', null, 'Perfume', '[{"ml": 6, "price": 0}, {"ml": 12, "price": 0}]'::jsonb),
  ('Mysore Sandal', 'Attars', null, 'Attar', '[{"ml": 6, "price": 0}, {"ml": 12, "price": 0}]'::jsonb),
  ('POLO', 'Designer Inspired', 'Ralph Lauren Polo', 'Perfume', '[{"ml": 6, "price": 0}, {"ml": 12, "price": 0}]'::jsonb),
  ('Ombre Leather', 'Designer Inspired', 'Tom Ford Ombre Leather', 'Perfume', '[{"ml": 6, "price": 0}, {"ml": 12, "price": 0}]'::jsonb),
  ('Pal Pal', 'Attars', null, 'Attar', '[{"ml": 6, "price": 0}, {"ml": 12, "price": 0}]'::jsonb),
  ('Pasha', 'Designer Inspired', 'Cartier Pasha', 'Perfume', '[{"ml": 6, "price": 0}, {"ml": 12, "price": 0}]'::jsonb),
  ('Black Hawas (Rasasi)', 'Arabian', 'Rasasi Hawas Black', 'Perfume', '[{"ml": 6, "price": 0}, {"ml": 12, "price": 0}]'::jsonb),
  ('Red Tobacco', 'Designer Inspired', 'Mancera Red Tobacco', 'Perfume', '[{"ml": 6, "price": 0}, {"ml": 12, "price": 0}]'::jsonb),
  ('Red Velvet', 'House Blends', null, 'Perfume', '[{"ml": 6, "price": 0}, {"ml": 12, "price": 0}]'::jsonb),
  ('Ruh Khash', 'Attars', null, 'Attar', '[{"ml": 6, "price": 0}, {"ml": 12, "price": 0}]'::jsonb),
  ('Glam', 'House Blends', null, 'Perfume', '[{"ml": 6, "price": 0}, {"ml": 12, "price": 0}]'::jsonb),
  ('Shanaya Gold', 'House Blends', null, 'Perfume', '[{"ml": 6, "price": 0}, {"ml": 12, "price": 0}]'::jsonb),
  ('Tamdao (Diptyqui)', 'Designer Inspired', 'Diptyque Tam Dao', 'Perfume', '[{"ml": 6, "price": 0}, {"ml": 12, "price": 0}]'::jsonb),
  ('Titan Raw (SKINN)', 'Designer Inspired', 'SKINN by Titan Raw', 'Perfume', '[{"ml": 6, "price": 0}, {"ml": 12, "price": 0}]'::jsonb),
  ('Wood-Oud (Tomford)', 'Designer Inspired', 'Tom Ford Oud Wood', 'Perfume', '[{"ml": 6, "price": 0}, {"ml": 12, "price": 0}]'::jsonb),
  ('Turkish Oud', 'Arabian', null, 'Perfume', '[{"ml": 6, "price": 0}, {"ml": 12, "price": 0}]'::jsonb),
  ('Victoria''s Secret Bombshell', 'Designer Inspired', 'Victoria''s Secret Bombshell', 'Perfume', '[{"ml": 6, "price": 0}, {"ml": 12, "price": 0}]'::jsonb),
  ('Varsache Eros', 'Designer Inspired', 'Versace Eros', 'Perfume', '[{"ml": 6, "price": 0}, {"ml": 12, "price": 0}]'::jsonb),
  ('YSL Y', 'Designer Inspired', 'Yves Saint Laurent Y', 'Perfume', '[{"ml": 6, "price": 0}, {"ml": 12, "price": 0}]'::jsonb)
on conflict (name) do nothing;

-- ===================================================== 004-categories.sql
-- Roza Perfumes: product categories (Perfume, Attar, Essential Oil). Safe to run more than once.
-- Products with no category (or the old "Perfume oil") get one: the Attars group -> Attar, everything else -> Perfume.
update public.products
   set category = case when brand ilike 'attar%' then 'Attar' else 'Perfume' end
 where category is null or btrim(category) = '' or category = 'Perfume oil';

-- Old bill lines get the category of their product (bills keep their own copy, so later product changes don't alter them).
-- The bill trigger is switched off for this one update, so totals, prices, numbers, dates and the "edited" mark stay exactly as they were.
alter table public.bills disable trigger bills_before_write;
update public.bills b
   set items = (select jsonb_agg(
                  case when i ? 'cat' then i
                       else i || jsonb_build_object('cat', coalesce(
                              (select p.category from public.products p
                                where p.id::text = i->>'pid'), 'Perfume')) end)
                  from jsonb_array_elements(b.items) i)
 where exists (select 1 from jsonb_array_elements(b.items) i where not i ? 'cat');
alter table public.bills enable trigger bills_before_write;

-- ===================================================== 005-passwords.sql
-- 005: the owner can set a new password for any login (Settings -> Logins -> Change password).
-- The password itself is changed by the set-password Edge Function (it needs the server key).
-- This function lets it also sign that login out on other devices.
-- Only the server (service_role) may call it; signed-in users and visitors cannot.
create or replace function public.revoke_sessions(target uuid, keep uuid default null)
returns integer
language sql
security definer
set search_path = ''
as $$
  with d as (
    delete from auth.sessions
     where user_id = target and (keep is null or id <> keep)
    returning 1
  )
  select count(*)::int from d;
$$;
revoke all on function public.revoke_sessions(uuid, uuid) from public, anon, authenticated;
grant execute on function public.revoke_sessions(uuid, uuid) to service_role;

-- ===================================================== this project
update public.settings set data = data || jsonb_build_object('pushUrl', 'https://fpmdyylujdjkwjbyxpxy.supabase.co/functions/v1/bill-push')
 where id = 1 and coalesce(data->>'pushUrl', '') = '';

-- Owner: if there is no owner yet, the login that is NOT shop@rozaperfumes.app (the oldest one) becomes the owner.
update public.profiles set role = 'admin'
 where not exists (select 1 from public.profiles where role = 'admin')
   and id = (select id from public.profiles where email <> 'shop@rozaperfumes.app' order by created_at limit 1);

-- Check: shows each login and its role
select email, role from public.profiles order by role, email;
