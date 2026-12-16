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
