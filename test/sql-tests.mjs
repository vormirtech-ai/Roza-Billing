// Proves the database rules on a local Postgres that mimics Supabase.
// Setup: see README "Running the tests". Uses PGURL or postgres://postgres@localhost:5433/roza
import pg from 'pg';
const url = process.env.PGURL || 'postgres://postgres@localhost:5433/roza';
const db = new pg.Client({ connectionString: url });
await db.connect();

let fails = 0, passes = 0;
const ok = (cond, msg) => { if (cond) { passes++; console.log('  ok  ', msg); } else { fails++; console.log('  FAIL', msg); } };

// run fn inside a transaction as a given user (null = superuser). Always rolls back unless keep=true.
async function as(uid, fn, keep = false) {
  await db.query('begin');
  try {
    if (uid) {
      await db.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ sub: uid, role: 'authenticated' })]);
      await db.query('set local role authenticated');
    }
    const r = await fn();
    await db.query(keep ? 'commit' : 'rollback');
    return r;
  } catch (e) { await db.query('rollback'); throw e; }
}
async function denied(uid, sql, params = []) {
  try { const r = await as(uid, () => db.query(sql, params)); return r.rowCount === 0 ? 'no rows' : false; }
  catch (e) { return e.message; }
}

// fresh users
await db.query(`delete from public.bills; delete from net.calls; delete from auth.users where email like '%@test.local'`);
const mk = async (email) => (await db.query(`insert into auth.users(email, pw) values ($1,'x') returning id`, [email])).rows[0].id;
const ADMIN = await mk('owner@test.local');
const SHOP = await mk('shop@test.local');
await db.query(`update public.profiles set role='admin' where id=$1`, [ADMIN]);
const prof = await db.query(`select role from public.profiles where id=$1`, [SHOP]);
ok(prof.rows[0]?.role === 'cashier', 'new user gets a cashier profile from the auth trigger');

// a product with real prices
await db.query(`update public.products set sizes='[{"ml":6,"price":250},{"ml":12,"price":450}]' where name='Dior Suavage'`);
const P = (await db.query(`select id from public.products where name='Dior Suavage'`)).rows[0].id;
await db.query(`update public.settings set data = data || '{"cashierPrice":false,"gst":5,"prefix":"RZ-","pushUrl":"https://example.supabase.co/functions/v1/bill-push"}' where id=1`);

console.log('Cashier bills');
const fake = JSON.stringify([{ pid: P, name: 'Hacked', ml: 12, qty: 2, price: 1 }]);
const b1 = await as(SHOP, () => db.query(
  `insert into public.bills(cust, items, disc_type, disc_val, sub, total, status, no, gst_pct)
   values ('Ali', $1, 'pct', 50, 2, 2, 'settled', 'FAKE-1', 0) returning *`, [fake]), true);
const bill = b1.rows[0];
ok(Number(bill.items[0].price) === 450, `fake price 1 replaced by owner price 450 (got ${bill.items[0].price})`);
ok(bill.items[0].name === 'Dior Suavage', 'item name taken from the product');
ok(Number(bill.disc) === 0 && Number(bill.disc_val) === 0, 'cashier discount forced to 0');
ok(Number(bill.sub) === 900 && Number(bill.gst) === 45 && Number(bill.total) === 945, `totals from database: sub 900, gst 45, total 945 (got ${bill.sub}/${bill.gst}/${bill.total})`);
ok(/^RZ-\d{4}$/.test(bill.no) && bill.no !== 'FAKE-1', `bill number from database: ${bill.no}`);
ok(bill.status === 'unsettled' && !bill.settled_at, 'cashier cannot create a settled bill');
ok(bill.created_by === SHOP && bill.cashier_name === 'shop', 'created_by and cashier_name set by database');
ok(bill.admin_seen === false, 'cashier bill starts unseen');
ok(Number(bill.gst_pct) === 5, 'GST % taken from settings');

let r = await denied(SHOP, `update public.bills set status='settled' where id=$1 returning id`, [bill.id]);
ok(r, `cashier cannot settle (${r})`);
r = await denied(SHOP, `update public.bills set cust='X' where id=$1 returning id`, [bill.id]);
ok(r, `cashier cannot edit (${r})`);
r = await denied(SHOP, `delete from public.bills where id=$1 returning id`, [bill.id]);
ok(r, `cashier cannot delete (${r})`);
r = await denied(SHOP, `update public.products set sizes='[]' where id=$1 returning id`, [P]);
ok(r, `cashier cannot change products (${r})`);
r = await denied(SHOP, `insert into public.products(name) values ('Cashier product') returning id`);
ok(r, `cashier cannot add products (${r})`);
r = await denied(SHOP, `delete from public.products where id=$1 returning id`, [P]);
ok(r, `cashier cannot delete products (${r})`);
r = await denied(SHOP, `update public.settings set data = data || '{"cashierPrice":true}' returning id`);
ok(r, `cashier cannot change settings (${r})`);
r = await denied(SHOP, `update public.profiles set role='admin' where id=$1 returning id`, [SHOP]);
ok(r, `cashier cannot make itself admin (${r})`);
r = await as(SHOP, () => db.query(`insert into public.bills(items, created_by) values ($1, $2) returning created_by`, [fake, ADMIN]));
ok(r.rows[0].created_by === SHOP, 'cashier cannot insert a bill as someone else (created_by forced to the caller)');
r = await as(SHOP, () => db.query(`select count(*)::int n from public.profiles`));
ok(r.rows[0].n === 1, 'cashier sees only its own profile');

r = await denied(SHOP, `insert into public.bills(items) values ($1) returning id`,
  [JSON.stringify([{ pid: P, name: 'x', ml: 30, qty: 1, price: 999 }])]);
ok(r && /not sold/.test(r), `cashier cannot bill a size that does not exist (${r})`);
const P0 = (await db.query(`select id from public.products where name='Gulab'`)).rows[0].id;
r = await denied(SHOP, `insert into public.bills(items) values ($1) returning id`,
  [JSON.stringify([{ pid: P0, name: 'Gulab', ml: 6, qty: 1, price: 100 }])]);
ok(r && /Price not set/.test(r), `cashier cannot bill a product without price (${r})`);

console.log('Cashier with price changes allowed');
await db.query(`update public.settings set data = data || '{"cashierPrice":true}' where id=1`);
const b2 = (await as(SHOP, () => db.query(`insert into public.bills(items, disc_type, disc_val) values ($1,'amt',5000) returning *`,
  [JSON.stringify([{ pid: P, name: 'Dior Suavage', ml: 12, qty: 1, price: 400 }])]))).rows[0];
ok(Number(b2.items[0].price) === 400 && Number(b2.disc) === 400 && Number(b2.total) === 0, 'when allowed: cashier price kept, discount capped at subtotal');
await db.query(`update public.settings set data = data || '{"cashierPrice":false}' where id=1`);

console.log('Admin');
const b3 = (await as(ADMIN, () => db.query(`insert into public.bills(items, disc_type, disc_val, pay, status) values ($1,'pct',150,'UPI','settled') returning *`,
  [JSON.stringify([{ pid: P, name: 'Dior Suavage', ml: 6, qty: 3, price: 300 }])]), true)).rows[0];
ok(Number(b3.sub) === 900 && Number(b3.disc) === 900 && Number(b3.total) === 0, 'percent discount capped at 100');
ok(b3.status === 'settled' && b3.settled_by === ADMIN && b3.admin_seen === true, 'admin can create a settled bill; own bill is seen');
r = await as(ADMIN, () => db.query(`update public.bills set status='settled', pay='UPI', settle_note='ref 123', admin_seen=true where id=$1 returning *`, [bill.id]), true);
ok(r.rows[0]?.status === 'settled' && r.rows[0].settled_by === ADMIN && r.rows[0].settled_at, 'admin can settle');
r = await as(ADMIN, () => db.query(`update public.bills set items=$2, disc_type='amt', disc_val=100, no='X', total=1 where id=$1 returning *`,
  [bill.id, JSON.stringify([{ pid: P, name: 'Dior Suavage', ml: 12, qty: 1, price: 450 }])]), true);
const e = r.rows[0];
ok(e.no === bill.no && Number(e.total) === 367.5 && e.edited_at, `admin edit keeps number, recomputes total (${e.total}), sets edited_at`);
r = await as(ADMIN, () => db.query(`update public.products set sizes='[{"ml":6,"price":260},{"ml":12,"price":460}]' where id=$1 returning id`, [P]));
ok(r.rowCount === 1, 'admin can change products');
const old = (await db.query(`select items from public.bills where id=$1`, [bill.id])).rows[0];
ok(Number(old.items[0].price) === 450, 'price change does not alter saved bills (rolled back anyway)');
r = await as(ADMIN, () => db.query(`update public.settings set data = data || '{"shop":"Roza Perfumes"}' returning id`));
ok(r.rowCount === 1, 'admin can change settings');
r = await as(ADMIN, () => db.query(`select count(*)::int n from public.profiles`));
ok(r.rows[0].n >= 2, 'admin sees all profiles');
r = await as(ADMIN, () => db.query(`delete from public.bills where id=$1 returning id`, [b3.id]), true);
ok(r.rowCount === 1, 'admin can delete');

console.log('Secrets and push');
await db.query(`insert into public.app_secrets(k,v) values ('vapid_private','secret') on conflict do nothing`);
for (const [who, uid] of [['cashier', SHOP], ['admin', ADMIN]]) {
  r = await denied(uid, `select * from public.app_secrets`);
  ok(r, `${who} cannot read app_secrets (${r})`);
  r = await denied(uid, `select * from public.push_log`);
  ok(r, `${who} cannot read push_log (${r})`);
}
r = await denied(SHOP, `insert into public.push_subs(user_id, endpoint, subscription) values ($1,'https://x','{}') returning id`, [SHOP]);
ok(r, `cashier cannot register for push (${r})`);
r = await as(ADMIN, () => db.query(`insert into public.push_subs(user_id, endpoint, subscription) values ($1,'https://push.test/1','{}') returning id`, [ADMIN]));
ok(r.rowCount === 1, 'admin can register its own phone for push');
const calls = (await db.query(`select * from net.calls order by id`)).rows;
ok(calls.length >= 2 && calls.every(c => c.url.endsWith('/functions/v1/bill-push')) && calls.some(c => c.body.bill_id === bill.id),
  `every inserted bill called the push URL (${calls.length} calls)`);

await db.query(`delete from public.bills; delete from net.calls; delete from public.push_subs; delete from auth.users where email like '%@test.local'`);
await db.query(`update public.products set sizes='[{"ml":6,"price":0},{"ml":12,"price":0}]' where name='Dior Suavage'`);
await db.query(`update public.settings set data = data || '{"gst":0,"pushUrl":""}' where id=1`);
await db.end();
console.log(`\n${passes} passed, ${fails} failed`);
process.exit(fails ? 1 : 0);
