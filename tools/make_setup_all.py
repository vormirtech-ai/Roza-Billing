"""Joins 001, 002 and 003 into supabase/setup-all.sql (one paste in the SQL Editor) and sets this project's push URL."""
import os
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
REF = 'fpmdyylujdjkwjbyxpxy'
parts = ['-- Roza Perfumes billing: complete database setup in one file (001 to 005).',
         '-- Paste all of it into Supabase -> SQL Editor -> Run. Safe to run more than once.', '']
for f in ['001-setup.sql', '002-push.sql', '003-products.sql', '004-categories.sql', '005-passwords.sql']:
    parts += [f'-- ===================================================== {f}', open(os.path.join(root, 'supabase', f), encoding='utf-8').read()]
parts.append(f"""-- ===================================================== this project
update public.settings set data = data || jsonb_build_object('pushUrl', 'https://{REF}.supabase.co/functions/v1/bill-push')
 where id = 1 and coalesce(data->>'pushUrl', '') = '';

-- Owner: if there is no owner yet, the login that is NOT shop@rozaperfumes.app (the oldest one) becomes the owner.
update public.profiles set role = 'admin'
 where not exists (select 1 from public.profiles where role = 'admin')
   and id = (select id from public.profiles where email <> 'shop@rozaperfumes.app' order by created_at limit 1);

-- Check: shows each login and its role
select email, role from public.profiles order by role, email;
""")
open(os.path.join(root, 'supabase/setup-all.sql'), 'w', encoding='utf-8', newline='\n').write('\n'.join(parts))
