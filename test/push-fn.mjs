// Runs supabase/functions/bill-push with Deno against the local stand-in and checks its logic.
// Needs DENO (path to deno binary) and POSTGREST in env.
import { spawn } from 'node:child_process';
import pg from 'pg';
process.env.PORT = 8792;
const srv = await import('./server.mjs');
const db = new pg.Client({ connectionString: process.env.PGURL || 'postgres://postgres@localhost:5433/roza' }); await db.connect();
let fails = 0, passes = 0; const ok = (c, m) => { c ? passes++ : fails++; console.log(c ? '  ok  ' : '  FAIL', m); };
await db.query(`delete from public.app_secrets; delete from public.push_log; delete from public.push_subs; delete from public.bills`);
const fn = spawn(process.env.DENO, ['run', '--allow-net', '--allow-env', '--allow-read', '--allow-sys', 'index.ts'], {
  cwd: new URL('../supabase/functions/bill-push/', import.meta.url).pathname,
  env: { ...process.env, PORT: '8793', SUPABASE_URL: 'http://localhost:8792', SUPABASE_SERVICE_ROLE_KEY: srv.sign({ role: 'service_role', exp: 9999999999 }) },
  stdio: ['ignore', 'pipe', 'pipe'] });
let log = ''; fn.stdout.on('data', (d) => (log += d)); fn.stderr.on('data', (d) => (log += d));
const F = 'http://localhost:8000';
for (let i = 0; i < 100; i++) { try { await fetch(F, { method: 'OPTIONS' }); break; } catch { await new Promise((r) => setTimeout(r, 300)); } }
const k1 = await (await fetch(F)).json(), k2 = await (await fetch(F)).json();
ok(k1.publicKey && k1.publicKey === k2.publicKey && k1.publicKey.length > 80, 'GET makes VAPID keys once and returns the public key');
const sec = (await db.query(`select count(*)::int n from public.app_secrets`)).rows[0].n;
ok(sec === 2, 'keys stored in app_secrets');
const ids = Object.fromEntries((await db.query(`select email, id from auth.users where email in ('owner@rozaperfumes.app','shop@rozaperfumes.app')`)).rows.map((r) => [r.email.split('@')[0], r.id]));
const P = (await db.query(`select id from public.products where name='Dior Suavage'`)).rows[0].id;
const mkBill = async (uid) => { await db.query('begin'); await db.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ sub: uid })]);
  const r = await db.query(`insert into public.bills(items) values ($1) returning id`, [JSON.stringify([{ pid: P, name: 'x', ml: 12, qty: 1, price: 450 }])]); await db.query('commit'); return r.rows[0].id; };
const shopBill = await mkBill(ids.shop), ownerBill = await mkBill(ids.owner);
const post = async (body, h = {}) => { const r = await fetch(F, { method: 'POST', headers: { 'Content-Type': 'application/json', ...h }, body: JSON.stringify(body) }); return [r.status, await r.json()]; };
let [s, j] = await post({ bill_id: shopBill });
ok(s === 200 && j.skipped === 'no phones registered', `shop bill with no phones: ${JSON.stringify(j)}`);
[s, j] = await post({ bill_id: shopBill });
ok(j.skipped === 'already sent', 'same bill is never pushed twice');
[s, j] = await post({ bill_id: ownerBill });
ok(j.skipped === 'made by the owner', "owner's own bills are not pushed");
await db.query(`insert into public.push_subs(user_id, endpoint, subscription) values ($1, 'https://localhost:9/gone', $2)`, [ids.owner,
  JSON.stringify({ endpoint: 'https://localhost:9/gone', keys: { p256dh: 'BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM', auth: 'tBHItJI5svbpez7KI4CCXg' } })]);
const third = await mkBill(ids.shop);
[s, j] = await post({ bill_id: third });
ok(s === 200 && j.failed === 1 && j.sent === 0, `push attempted to the registered phone (unreachable here): ${JSON.stringify(j)}`);
[s, j] = await post({ test: true });
ok(s === 401, 'test push needs a login token');
const shopTok = srv.sign({ sub: ids.shop, role: 'authenticated', exp: 9999999999 });
[s, j] = await post({ test: true }, { Authorization: 'Bearer ' + shopTok });
ok(s === 403, 'shop login cannot send a test push');
const ownTok = srv.sign({ sub: ids.owner, role: 'authenticated', exp: 9999999999 });
[s, j] = await post({ test: true }, { Authorization: 'Bearer ' + ownTok });
ok(s === 200 && j.failed === 1, `owner test push goes to its own phone: ${JSON.stringify(j)}`);
[s, j] = await post({ bill_id: 'not-a-uuid' });
ok(s === 400, 'bad bill id refused');
const kp = (await db.query(`select v from public.app_secrets where k='vapid_private'`)).rows[0].v;
ok(!log.includes(kp) && !JSON.stringify(j).includes(kp), 'private key never appears in output');
await db.query(`delete from public.push_subs; delete from public.bills; delete from public.push_log`);
fn.kill(); await db.end(); srv.stop();
console.log(`\n${passes} passed, ${fails} failed`); process.exit(fails ? 1 : 0);
