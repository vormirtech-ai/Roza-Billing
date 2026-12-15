// End-to-end test: shop phone + owner browser against the local Supabase stand-in, Gemini mocked.
// Needs: local Postgres with test/supabase-mimic.sql + supabase/*.sql loaded, POSTGREST binary path in env.
import pg from 'pg';
import fs from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const PGURL = process.env.PGURL || 'postgres://postgres@localhost:5433/roza';
const db = new pg.Client({ connectionString: PGURL }); await db.connect();
// clean state
await db.query(`delete from public.bills; delete from public.push_subs; delete from net.calls;
  insert into auth.users(email,pw) values ('owner@rozaperfumes.app','test1234'),('shop@rozaperfumes.app','test1234') on conflict (email) do nothing;
  update public.profiles set role='admin', name='Owner' where email='owner@rozaperfumes.app';
  update public.profiles set role='cashier', name='Shop' where email='shop@rozaperfumes.app';
  update public.products set sizes='[{"ml":6,"price":0},{"ml":12,"price":0}]', description=null, ai=false, family=null;
  update public.products set sizes='[{"ml":6,"price":250},{"ml":12,"price":450}]' where name in ('Dior Suavage','Bleu De Chanel');
  update public.settings set data = data || '{"gst":0,"cashierPrice":false,"gkey":"","pushUrl":"","prefix":"RZ-"}'::jsonb;
  alter sequence public.bill_no_seq restart with 1;`);

const PORT = 8790; process.env.PORT = PORT;
const srv = await import('./server.mjs');
const BASE = `http://localhost:${PORT}/`;

let fails = 0, passes = 0;
const ok = (c, m) => { if (c) { passes++; console.log('  ok  ', m); } else { fails++; console.log('  FAIL', m); } };
const q1 = async (sql, p) => (await db.query(sql, p)).rows[0];
const OUT = new URL('./out/', import.meta.url).pathname; fs.mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch();
const geminiCalls = [];
async function mockGemini(ctx) {
  await ctx.route('https://generativelanguage.googleapis.com/**', async (route) => {
    const req = route.request(); const url = req.url();
    if (url.includes('/models?')) return route.fulfill({ json: { models: [{ name: 'models/gemini-flash-latest', supportedGenerationMethods: ['generateContent'] }, { name: 'models/gemini-2.5-pro', supportedGenerationMethods: ['generateContent'] }] } });
    const body = JSON.parse(req.postData() || '{}'); geminiCalls.push({ url, body, key: req.headers()['x-goog-api-key'] });
    if (body.generationConfig && body.generationConfig.responseMimeType === 'application/json') {
      return route.fulfill({ json: { candidates: [{ content: { parts: [{ text: JSON.stringify({ family: 'Woody Aromatic', gender: 'Men', top: 'Bergamot, Pepper', heart: 'Lavender, Geranium', base: 'Ambroxan, Cedar', desc: 'Fresh spicy woody scent inspired by a famous blue fragrance.', bestFor: 'Daily, office, evenings', longevity: '6-8 hours', confidence: 'known' }) }] } }] } });
    }
    return route.fulfill({ json: { candidates: [{ content: { parts: [{ text: '## Suggestion\n- **Fresh choice:** [[Dior Suavage]] — inspired by Dior Sauvage\n- Also try [[Bleu De Chanel]]\n- Not in store: [[Imaginary Scent]]' }] } }] } });
  });
}
async function fakePush(ctx) {
  await ctx.grantPermissions(['notifications', 'clipboard-read', 'clipboard-write'], { origin: BASE.slice(0, -1) });
  await ctx.addInitScript(() => {
    if (!window.PushManager) return;
    let sub = null;
    const mk = (opts) => ({ endpoint: 'https://push.example/test-' + Math.random().toString(36).slice(2), options: opts, toJSON() { return { endpoint: this.endpoint, keys: { p256dh: 'x', auth: 'y' } }; }, unsubscribe: async () => { sub = null; return true; } });
    PushManager.prototype.subscribe = async function (opts) { sub = mk(opts); return sub; };
    PushManager.prototype.getSubscription = async function () { return sub; };
    let perm = 'default';
    Object.defineProperty(Notification, 'permission', { get: () => perm });
    Notification.requestPermission = async () => (perm = 'granted');
    window.__opened = []; window.open = (u) => { window.__opened.push(u); return null; };
  });
}

// ---------------------------------------------------------------- owner logs in
console.log('Owner login and push');
const actx = await browser.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true });
await fakePush(actx); await mockGemini(actx);
const A = await actx.newPage();
A.on('pageerror', (e) => { fails++; console.log('  FAIL owner page error:', e.message); });
await A.goto(BASE);
await A.fill('#lu', 'owner'); await A.fill('#lp', 'test1234'); await A.click('#lgo');
await A.waitForSelector('text=Turn on bill notifications?', { timeout: 10000 });
ok(true, 'owner sees "Turn on bill notifications?" after sign-in');
await A.click('#pa');
await A.waitForFunction(() => document.querySelector('#toasts')?.textContent.includes('Test notification sent'), null, { timeout: 8000 }).catch(() => {});
const sub = await q1(`select count(*)::int n from public.push_subs p join public.profiles f on f.id=p.user_id where f.email='owner@rozaperfumes.app'`);
ok(sub.n === 1, 'Allow saves this phone in push_subs');
const fc = await (await fetch(BASE + '__calls')).json();
ok(fc.push.some((c) => c.body.test && c.auth.startsWith('Bearer ey')), 'test push sent with the owner login token');
const pu = await q1(`select data->>'pushUrl' u from public.settings`);
ok(pu.u === `http://localhost:${PORT}/functions/v1/bill-push`, 'pushUrl filled in automatically from config');
ok(await A.isVisible('#tabs >> text=Products') && await A.isVisible('#tabs >> text=Settings'), 'owner sees all tabs');

// ---------------------------------------------------------------- shop phone
console.log('Shop phone billing');
const sctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, acceptDownloads: true });
await fakePush(sctx); await mockGemini(sctx);
const B = await sctx.newPage();
B.on('pageerror', (e) => { fails++; console.log('  FAIL shop page error:', e.message); });
await B.goto(BASE);
await B.fill('#lu', 'shop'); await B.fill('#lp', 'test1234'); await B.click('#lgo');
await B.waitForSelector('#grid .pc');
ok(!(await B.isVisible('#tabs >> text=Products')) && !(await B.isVisible('#tabs >> text=Settings')) && !(await B.isVisible('#bell')), 'shop sees only New bill, History, AI');
ok(!(await B.isVisible('text=Turn on bill notifications?')), 'shop is not asked for notifications');
await B.fill('#q', 'cigar'); await B.waitForTimeout(300);
await B.click('#grid .pc'); await B.waitForSelector('.sheet');
ok(await B.isDisabled('#padd') && (await B.textContent('#padd')).includes('Price not set'), 'shop cannot add a product without price');
await B.click('[data-close]');
await B.fill('#q', 'suavage'); await B.waitForTimeout(300);
await B.click('#grid .pc'); await B.waitForSelector('#psz');
await B.click('#psz button[data-ml="12"]');
ok(await B.getAttribute('#ppr', 'readonly') !== null, 'price is read-only for the shop');
await B.click('#qp'); await B.click('#padd');
ok(await B.isHidden('#dv'), 'discount hidden for the shop');
ok((await B.textContent('#gtotal')) === '₹900', 'cart total ₹900 for 12 ml ×2');
// tamper with the cart as a dishonest client would
await B.evaluate(() => { S.cart.items[0].price = 1; S.cart.discVal = 500; S.cart.discType = 'amt'; });
await B.fill('#cust', 'Ali'); await B.fill('#phone', '98765 43210x');
ok((await B.inputValue('#phone')) === '9876543210', 'phone keeps 10 digits only');
await B.click('#pays [data-pay="UPI"]');
await B.click('#save');
await B.waitForSelector('#rcpt');
const rc = await B.textContent('#rcpt');
ok(rc.includes('RZ-0001') && rc.includes('₹900') && !rc.includes('Discount'), 'saved at owner price with no discount (₹900, RZ-0001)');
const bill = await q1(`select * from public.bills where no='RZ-0001'`);
ok(bill && Number(bill.total) === 900 && bill.phone === '919876543210' && bill.pay === 'UPI' && bill.cust === 'Ali', 'database bill correct (total, phone with country code, payment)');
ok(!(await B.isVisible('[data-a="settle"]')) && !(await B.isVisible('[data-a="edit"]')) && !(await B.isVisible('[data-a="del"]')), 'shop gets no Settle / Edit / Delete');
await B.click('[data-a="wa"]');
const wa = await B.evaluate(() => window.__opened.at(-1));
ok(wa.startsWith('https://wa.me/919876543210?text=') && decodeURIComponent(wa).includes('Total: ₹900'), 'WhatsApp link has number and bill text');
await B.click('[data-a="copy"]');
const clip = await B.evaluate(() => navigator.clipboard.readText());
ok(clip.includes('RZ-0001') && clip.includes('Dior Suavage 12 ml × 2 = ₹900'), 'bill text copied');
const [dl] = await Promise.all([B.waitForEvent('download', { timeout: 8000 }), B.click('[data-a="img"]')]);
await dl.saveAs(OUT + 'receipt.png');
ok(dl.suggestedFilename() === 'RZ-0001.png' && fs.statSync(OUT + 'receipt.png').size > 10000, 'bill image made (download fallback)');
await B.click('.sheet [data-close]');

// ---------------------------------------------------------------- owner gets the alert
console.log('Owner alert, bell, settle, edit');
await A.waitForFunction(() => document.querySelector('#toasts')?.textContent.includes('New bill RZ-0001'), null, { timeout: 8000 }).then(() => ok(true, 'owner gets a live toast for the new bill'), () => ok(false, 'owner gets a live toast for the new bill'));
await A.waitForFunction(() => document.querySelector('#bcount')?.textContent === '1', null, { timeout: 5000 }).then(() => ok(true, 'bell shows 1 unseen'), () => ok(false, 'bell shows 1 unseen'));
ok((await A.textContent('#today')).includes('₹900'), "header shows today's sales ₹900");
const nc = await q1(`select count(*)::int n from net.calls where body->>'bill_id' = $1`, [bill.id]);
ok(nc.n === 1, 'database trigger called the push function for the bill');
await A.click('#bell'); await A.waitForSelector('#allseen');
await A.click('.sheet .bl'); await A.waitForSelector('#rcpt');
await A.waitForFunction(() => document.querySelector('#bcount')?.classList.contains('hidden'), null, { timeout: 5000 }).then(() => ok(true, 'opening the bill marks it seen'), () => ok(false, 'opening the bill marks it seen'));
await A.click('[data-a="settle"]'); await A.waitForSelector('#sgo');
await A.click('#sp button[data-p="Cash"]'); await A.fill('#sn', 'paid at counter'); await A.click('#sgo');
await A.waitForSelector('#rcpt >> text=Settled');
const st = await q1(`select status, pay, settle_note, settled_by is not null s from public.bills where id=$1`, [bill.id]);
ok(st.status === 'settled' && st.pay === 'Cash' && st.settle_note === 'paid at counter' && st.s, 'owner settles with payment mode and note');
await A.click('[data-a="edit"]'); await A.waitForSelector('.editing');
await A.click('#lines [data-m="0"]');
await A.fill('#dv', '10'); await A.click('[data-dt="pct"]');
await A.click('#save'); await A.waitForSelector('#rcpt');
const ed = await q1(`select total, disc, edited_at, no from public.bills where id=$1`, [bill.id]);
ok(Number(ed.total) === 405 && Number(ed.disc) === 45 && ed.edited_at && ed.no === 'RZ-0001', `owner edit: qty 1, 10% off → ₹405 (got ${ed.total})`);
await A.click('.sheet [data-close]');

// ---------------------------------------------------------------- history on the shop phone
console.log('History');
await B.click('#tabs >> text=History'); await B.waitForSelector('.bl');
ok((await B.textContent('#hlist')).includes('RZ-0001') && (await B.textContent('#hlist')).includes('Settled'), 'shop history shows the bill as Settled');
await B.fill('#hq', 'ali'); await B.waitForTimeout(600);
ok((await B.locator('.bl').count()) === 1, 'search by customer works');
await B.fill('#hq', 'zzz'); await B.waitForTimeout(600);
ok(await B.isVisible('text=No bills found'), 'empty state when nothing matches');
await B.fill('#hq', '');

// ---------------------------------------------------------------- products and bulk prices
console.log('Products');
await A.click('#tabs >> text=Products'); await A.waitForSelector('#plist .li');
ok((await A.textContent('#npf')).includes('50 products without price'), 'count of products without price (50)');
await A.fill('#pq', 'cigar'); await A.waitForTimeout(300); await A.click('#plist .li');
await A.waitForSelector('#pf');
await A.fill('.szr:nth-child(1) [data-k=price]', '300'); await A.fill('.szr:nth-child(2) [data-k=price]', '550');
await A.click('#pfai'); await A.waitForSelector('#pferr:not(.hidden)');
ok((await A.textContent('#pferr')).includes('Gemini key'), 'Fill with AI without a key shows a clear error');
await db.query(`update public.settings set data = data || '{"gkey":"test-gemini-key"}'`);
await A.waitForFunction(() => S.set.gkey === 'test-gemini-key', null, { timeout: 5000 });
await A.click('#pfai'); await A.waitForFunction(() => document.querySelector('#pf [name=family]').value === 'Woody Aromatic');
ok(await A.isChecked('#pf [name=ai]'), 'Fill with AI fills notes and marks them "please check"');
await A.click('[data-ap="noprice"]'); await A.click('[data-yes]');
await A.waitForFunction(() => document.querySelector('#toasts')?.textContent.includes('Prices set for'));
await A.click('#pf button[type=submit]');
await A.waitForSelector('#pf', { state: 'detached' });
const np = await q1(`select count(*)::int n from public.products where not exists (select 1 from jsonb_array_elements(sizes) e where (e->>'price')::numeric > 0)`);
ok(np.n === 0, 'Apply to products without price sets every product');
const cg = await q1(`select sizes, family, ai from public.products where name='Cigar'`);
ok(cg.sizes[1].price === 550 && cg.family === 'Woody Aromatic' && cg.ai, 'product saved with prices and AI notes');
await A.click('#pbulk'); await A.waitForSelector('#bt');
await A.selectOption('#bt', 'b:Attars');
await A.fill('.sheet .szr:nth-child(1) [data-k=price]', '199'); await A.fill('.sheet .szr:nth-child(2) [data-k=price]', '349');
await A.click('#bgo'); await A.click('[data-yes]');
await A.waitForSelector('#bt', { state: 'detached' });
const at = await q1(`select count(*)::int n from public.products where brand='Attars' and sizes->1->>'price' = '349'`);
ok(at.n === 5, 'bulk prices for brand Attars (5 products)');
// shop phone gets live product changes
await B.click('#tabs >> text=New bill'); await B.fill('#q', 'gulab');
await B.waitForFunction(() => document.querySelector('#grid')?.textContent.includes('₹349'), null, { timeout: 8000 }).then(() => ok(true, 'shop phone shows new prices live'), () => ok(false, 'shop phone shows new prices live'));

// ---------------------------------------------------------------- settings: allow shop price changes, AI key
console.log('Settings');
await A.click('#tabs >> text=Settings'); await A.waitForSelector('#sf');
await A.check('#sf [name=cashierPrice]'); await A.fill('#sf [name=gst]', '5'); await A.fill('#sf [name=gkey]', 'test-gemini-key');
await A.click('#gload'); await A.waitForFunction(() => document.querySelectorAll('#gmodel option').length === 2);
ok(true, 'Load list fills the model choices');
await A.click('#gtest'); await A.waitForSelector('#gout >> text=AI works');
ok(geminiCalls.at(-1).key === 'test-gemini-key', 'Save & test AI calls Gemini with the key header');
await B.waitForSelector('#dv', { timeout: 8000 }).then(() => ok(true, 'shop phone shows discount once the owner allows it (live)'), () => ok(false, 'shop phone shows discount once the owner allows it (live)'));
ok((await A.textContent('#logins')).includes('shop@rozaperfumes.app'), 'logins list shows the shop login');
const [bk] = await Promise.all([A.waitForEvent('download'), A.click('#bk')]);
await bk.saveAs(OUT + 'backup.json');
const bj = JSON.parse(fs.readFileSync(OUT + 'backup.json', 'utf8'));
ok(bj.products.length === 52 && bj.bills.length === 1, 'JSON backup has products and bills');

// shop bill with GST and allowed discount
await B.fill('#q', 'gulab'); await B.waitForTimeout(300); await B.click('#grid .pc'); await B.waitForSelector('#psz');
ok(await B.getAttribute('#ppr', 'readonly') === null, 'shop can edit price once allowed');
await B.fill('#ppr', '320'); await B.click('#padd');
await B.fill('#dv', '20'); await B.click('#save'); await B.waitForSelector('#rcpt');
const b2 = await q1(`select * from public.bills where no='RZ-0002'`);
ok(b2 && Number(b2.sub) === 320 && Number(b2.disc) === 20 && Number(b2.gst) === 15 && Number(b2.total) === 315, `GST 5% on (320−20) → ₹315 (got ${b2 && b2.total})`);
await B.click('.sheet [data-close]');

// ---------------------------------------------------------------- AI chat on the shop phone
console.log('AI');
await B.click('#tabs >> text=AI'); await B.waitForSelector('#qp button');
await B.click('#qp button >> nth=0');
await B.waitForSelector('.msg.a .pchip');
const call = geminiCalls.at(-1);
const sys = call.body.systemInstruction.parts[0].text;
ok(sys.includes('[[Dior Suavage]]') && sys.includes('LIVE STORE DATA') && sys.includes('sold 30d: 1') && sys.includes('inspired by'), 'AI gets the master prompt plus live store data');
ok((await B.locator('.pchip[data-pid]').count()) === 2 && (await B.locator('.pchip.x').count()) === 1, 'store products become + chips, unknown names do not');
await B.click('.pchip[data-pid] >> nth=0'); await B.waitForSelector('#psz');
ok((await B.textContent('.sheet h2')) === 'Dior Suavage', 'chip opens the size sheet');
await B.click('#padd');
await B.waitForSelector('#cart');
ok((await B.textContent('#cart')).includes('Dior Suavage'), 'chip adds the product to the bill');
await B.click('#tabs >> text=AI');
ok((await B.locator('.msg').count()) === 2, 'chat kept on the device');
await B.click('[data-ma="wa"]');
ok((await B.evaluate(() => window.__opened.at(-1))).startsWith('https://wa.me/?text='), 'AI answer WhatsApp button');
await B.click('#newchat'); ok((await B.locator('.msg').count()) === 0, 'New chat clears');

// ---------------------------------------------------------------- reports
console.log('Reports');
await A.click('#tabs >> text=Reports'); await A.waitForSelector('.kpi');
const kp = await A.textContent('.kpis');
ok(kp.includes('₹720') && kp.includes('Bills2'), `today: sales ₹720 over 2 bills (${kp.replace(/\s+/g, ' ')})`);
ok((await A.textContent('#rout')).includes('Dior Suavage') && (await A.textContent('#rout')).includes('Shop'), 'bars show top products and staff');
const [csv] = await Promise.all([A.waitForEvent('download'), A.click('#csv')]);
await csv.saveAs(OUT + 'sales.csv');
const lines = fs.readFileSync(OUT + 'sales.csv', 'utf8').trim().split('\n');
ok(lines.length === 3 && lines[1].startsWith('RZ-0001'), 'CSV has one row per bill line');
await A.screenshot({ path: OUT + 'owner-reports.png' });

// ---------------------------------------------------------------- delete
console.log('Delete');
await A.click('#tabs >> text=History'); await A.click('#hf [data-f="all"]'); await A.waitForSelector('.bl');
await A.click('.bl >> text=RZ-0002'); await A.click('[data-a="del"]'); await A.click('[data-yes]');
await A.waitForFunction(() => document.querySelector('#toasts')?.textContent.includes('deleted'));
ok(!(await q1(`select 1 x from public.bills where no='RZ-0002'`)), 'owner deletes a bill');

// ---------------------------------------------------------------- sign out
await B.click('#logout'); await B.click('[data-yes]'); await B.waitForSelector('#lf');
ok(true, 'sign out returns to the login screen');
await B.screenshot({ path: OUT + 'login.png' });

await browser.close(); await db.end(); srv.stop();
console.log(`\n${passes} passed, ${fails} failed`);
process.exit(fails ? 1 : 0);
