# Roza Perfumes — Billing app

A phone-first billing app for the Roza Perfumes counter: products in three categories (**Perfume, Attar, Essential Oil**) with prices, bills shared on WhatsApp or as an image, bill history, settling payments, reports, AI help (Google Gemini), and a push notification on the owner's phone for every new bill.

- **Front end:** static web app in `web/` (plain HTML/CSS/JS, no build step), installable to the home screen (PWA), hosted on GitHub Pages.
- **Database and logins:** Supabase (Postgres, Auth, Realtime, Row Level Security, one Edge Function).
- **Rules live in the database:** prices, discounts, totals, bill numbers and who-can-do-what are enforced by a trigger and RLS, not just by the screens.

## Logins

| Login | Username on the login screen | Can do |
|---|---|---|
| Shop Admin (owner) | `shopadmin` (= `shopadmin@rozaperfumes.app`) | everything: bills, settle, edit, delete, products, reports, settings, AI, notifications |
| Shop Billing (counter) | `shopbilling` (= `shopbilling@rozaperfumes.app`) | new bills at the owner's prices, view and re-share history, AI |

The owner can set a new password for any login (shop or owner, their own too) in **Settings → Logins → Password**.

The shop login can change price or give a discount only if the owner turns on **Settings → Shop login can change price and discount** (off by default).

## Repository

```
web/                       the app (index.html, app.js, config.js, sw.js, manifest, icons, vendored supabase-js 2.120.1)
supabase/001-setup.sql     tables, bill trigger, RLS, grants, realtime
supabase/002-push.sql      push tables + trigger that calls the bill-push function
supabase/003-products.sql  the 52 products from the shop list
supabase/004-categories.sql  categories for existing products and old bill lines
supabase/setup-all.sql     001-004 joined into one file for the SQL Editor (made by tools/make_setup_all.py)
supabase/functions/bill-push/index.ts   Web Push Edge Function
supabase/functions/set-password/index.ts   owner changes any login's password
supabase/005-passwords.sql  lets set-password sign a login out on other devices
supabase/ai-master-prompt.txt           default AI master prompt (copied into web/ai-prompt.js)
tools/                     products.tsv + scripts that generate 003-products.sql and web/ai-prompt.js
test/                      local tests (not deployed)
.github/workflows/pages.yml             deploys web/ to GitHub Pages on push to main
```

## Setup (one time)

### 1. Supabase project
1. Create a project at supabase.com (region: Mumbai `ap-south-1` is closest for India).
2. **SQL Editor** → paste and run `supabase/setup-all.sql` (or 001, 002, 003, 004 in that order). It can be run again safely; run it again after every update of this repo.
3. **Authentication → Sign In / Providers → Email:** turn **off** "Allow new users to sign up". (Keep the Email provider itself on.) You may also turn off "Confirm email".
4. **Authentication → Users → Add user → Create new user** (tick *Auto confirm user*):
   - your owner email, with a password you type yourself
   - `shop@rozaperfumes.app`, with the shop password
5. **SQL Editor** → make yourself the owner (put your email):
   ```sql
   update public.profiles set role = 'admin' where email = 'YOUR_ADMIN_EMAIL';
   ```

### 2. Push function (`bill-push`)
- Dashboard: **Edge Functions → Deploy a new function → Via Editor**, name it `bill-push`, paste `supabase/functions/bill-push/index.ts`, deploy. Then open the function's **Details** and turn **Verify JWT off**.
- Or with the CLI:
  ```bash
  supabase functions deploy bill-push --no-verify-jwt --project-ref YOUR-PROJECT-REF
  ```
- Check: open `https://YOUR-PROJECT-REF.supabase.co/functions/v1/bill-push` in a browser. It should show `{"publicKey":"B..."}`.
- No secrets to set: the function makes its own VAPID keys on first use and keeps them in `app_secrets`, which no login can read.
- The app fills in the function URL (`settings.pushUrl`) by itself the first time the owner signs in.

### 2b. Password function (`set-password`)
Same way as `bill-push`: deploy `supabase/functions/set-password/index.ts` with **Verify JWT off** (the function itself checks that the caller is the owner). Then the owner can use **Settings → Logins → Password** to set a new password for any login, their own included, and optionally sign that login out on other devices.

### 3. App config
Edit `web/config.js` with **Project Settings → API**: the Project URL and the **publishable / anon** key (never the service or secret key). Then bump the `?v=` numbers on the script tags in `web/index.html` so phones load the new files.

If `config.js` is left empty, the app shows a one-time "Connect database" screen on each device instead.

### 4. GitHub Pages
Repository **Settings → Pages → Source: GitHub Actions**. Every push to `main` that changes `web/` deploys the site to `https://<owner>.github.io/<repo>/`.

### 5. AI (optional)
Get a free key at aistudio.google.com → **Settings → AI assistant**: paste the key, **Load list** to pick a model (default `gemini-flash-latest`), **Save & test AI**. The master prompt can be edited there; **Reset to default** brings back `supabase/ai-master-prompt.txt`. Note: the key is stored in the settings table, which every signed-in login can read (so the shop phone can use AI too).

## On the phones

**Owner phone**
1. Open the site in Chrome (Android) or Safari (iPhone) → sign in → **Add to Home screen / Install app**.
2. Open the app from the home screen → tap **Allow** on "Turn on bill notifications?" → a test notification arrives.
3. Android: Settings → Apps → Chrome → Battery → **Unrestricted** (otherwise notifications can be late).
4. iPhone: push works only from the home-screen app, iOS 16.4 or newer.
5. **Set prices:** Products → "products without price" → set 6 ml / 12 ml prices (for all, per brand group, or one by one).

**Shop phone**
1. Open the site → sign in with `shop` → install to the home screen. It stays signed in.

## Product list notes

The list had **names only, no prices**, so every product starts with 6 ml and 12 ml at **"Price not set"**; the shop login cannot bill a product until the owner sets its price. Names are kept exactly as written (only extra spaces removed). I added a brand group and "inspired by" (the original) to help search and the AI — check and edit them in Products:

- Groups: *Designer Inspired*, *Arabian*, *Attars*, *House Blends* (names I could not match to a known original).
- Spellings kept as in your list, with the original spelled correctly in "inspired by": Dior Suavage (Sauvage), Lcosta White (Lacoste), Varsache Eros (Versace), Tamdao (Diptyqui → Diptyque), Davidof (Davidoff), Latafa Khamrah (Lattafa), Wood-Oud (Tomford → Tom Ford Oud Wood).
- Not sure which original, left blank: Khalisi, Balmain Paris, Bin-Sheikh, Black Oud, Cigar, Creation, Mercury, Dark Chocolate, Hurain, Green Leather, Hazel, Lumina, Medina, Messytara, Emotion, Pal Pal, Red Velvet, Glam, Shanaya Gold, Turkish Oud, Gulab, Mysore Sandal, Ruh Khash.
- No duplicates or blank rows found.

To regenerate `003-products.sql` after editing `tools/products.tsv`: `python3 tools/make_products_sql.py`.

## Billing on a phone

Tap products to add them; the bar at the bottom shows the items and total with **View bill**. View bill is where the bill is checked and changed before saving: quantity, remove, price per line (owner), discount, payment, customer name, phone and WhatsApp number, **Add more items**, then **Save & share bill**. The phone's back button (or Esc on a computer) closes the open screen instead of leaving the app. Signing out clears the unsaved bill and AI chat on that device. On a wide screen the bill stays beside the products.

## Categories and customer details

- **Categories:** every product is a *Perfume*, *Attar* or *Essential Oil* (edit the list in **Settings → Product categories**). New bill and Products have category tabs; brand chips show the brands of the chosen category. Each bill line keeps its category, the bill and the WhatsApp message group lines by category, and **Reports → Sales by category** shows sales (after discount, before GST) and pieces per category. The CSV has a Category column.
- **Customer:** name, phone number, and WhatsApp number. "WhatsApp on the same number" is on by default; turn it off to type a different WhatsApp number. **Send on WhatsApp** opens WhatsApp to that number with the bill text. History search finds bills by phone or WhatsApp number.
- Essential oils are usually sold in other sizes (for example 10 ml, 30 ml): set them per product in Products → sizes.

## Defaults (change in Settings)

Shop name *Roza Perfumes* · sizes 6 ml, 12 ml · currency ₹ · GST 0% · bill prefix `RZ-` · country code 91 · payment modes Cash, UPI, Card · footer "Thank you for shopping with Roza Perfumes!". Address, phone and GSTIN are empty until you fill them in.

## Running the tests

Needs Postgres 16, Node 20+, a PostgREST binary, Playwright with Chromium, and (for the function test) Deno.

```bash
# a local Postgres on port 5433 with a database "roza", then:
psql -h localhost -p 5433 -U postgres -d roza -f test/supabase-mimic.sql
for f in supabase/001-setup.sql supabase/002-push.sql supabase/003-products.sql supabase/004-categories.sql; do psql -h localhost -p 5433 -U postgres -d roza -f $f; done
cd test && npm install
node sql-tests.mjs                                   # 39 database rule checks
POSTGREST=/path/to/postgrest node e2e.mjs           # 54 browser checks, both logins, Gemini mocked
DENO=/path/to/deno POSTGREST=/path/to/postgrest node push-fn.mjs   # 11 push-function checks
```

`test/supabase-mimic.sql` provides the parts of Supabase the SQL uses (auth schema with `auth.uid()`, roles, publication, a stub `net.http_post`). `test/server.mjs` stands in for Supabase's auth, REST (via PostgREST, so RLS applies), realtime and the function.
