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
