/* Roza Perfumes billing — single-page app. Plain JS, no build step. */
'use strict';

// ------------------------------------------------------------------ constants
const LOGIN_DOMAIN = 'rozaperfumes.app';
const APP_NAME = 'Roza Perfumes';
const DEFAULTS = {
  shop: APP_NAME, addr: '', phone: '', gstin: '', gst: 0, prefix: 'RZ-', sizes: [6, 12], cc: '91',
  footer: 'Thank you for shopping with Roza Perfumes!', waapp: '', pays: ['Cash', 'UPI', 'Card'], cats: ['Perfume', 'Attar', 'Essential Oil'],
  gkey: '', gmodel: 'gemini-flash-latest', gprompt: '', cashierPrice: false, notify: true, sound: true, pushUrl: ''
};
const GEMINI = 'https://generativelanguage.googleapis.com/v1beta';

// ------------------------------------------------------------------ icons (inline SVG)
const sv = (d, extra = '') => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${d}</svg>`;
const I = {
  bill: sv('<path d="M6 2h12v20l-3-2-3 2-3-2-3 2z"/><path d="M9 7h6M9 11h6M9 15h4"/>'),
  hist: sv('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
  prod: sv('<path d="M9 2h6v3H9z"/><path d="M7 8a2 2 0 0 1 2-3h6a2 2 0 0 1 2 3l1 3v9a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2v-9z"/><path d="M12 12c-1.5 2-1.5 3 0 4.5 1.5-1.5 1.5-2.5 0-4.5z"/>'),
  rep: sv('<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>'),
  ai: sv('<path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>'),
  set: sv('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>'),
  bell: sv('<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/>'),
  out: sv('<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>'),
  search: sv('<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>'),
  plus: sv('<path d="M12 5v14M5 12h14"/>'),
  minus: sv('<path d="M5 12h14"/>'),
  x: sv('<path d="M18 6L6 18M6 6l12 12"/>'),
  wa: sv('<path d="M3 21l1.6-5A8.5 8.5 0 1 1 8 19.4z"/><path d="M9 9.5c0 3 2.5 5.5 5.5 5.5l1.2-1.3-1.8-1-1 .8a4 4 0 0 1-2.4-2.4l.8-1-1-1.8z"/>'),
  share: sv('<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4"/>'),
  copy: sv('<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>'),
  edit: sv('<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>'),
  trash: sv('<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/>'),
  check: sv('<path d="M20 6L9 17l-5-5"/>'),
  dl: sv('<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>'),
  send: sv('<path d="M22 2L11 13M22 2l-7 20-4-9-9-4z"/>'),
  empty: sv('<path d="M6 2h12v20l-3-2-3 2-3-2-3 2z"/>'),
  refresh: sv('<path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/>'),
  tag: sv('<path d="M20.6 13.4l-7.2 7.2a2 2 0 0 1-2.8 0L2 12V2h10l8.6 8.6a2 2 0 0 1 0 2.8z"/><circle cx="7" cy="7" r="1.5"/>')
};

// ------------------------------------------------------------------ small helpers
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = (v) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
const r2 = (n) => Math.round(num(n) * 100) / 100;
const inr = (n) => { n = r2(n); return '₹' + n.toLocaleString('en-IN', { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 }); };
const fmtDate = (d) => new Date(d).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });
const fmtDay = (d) => new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
const startOfDay = (d = new Date()) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const html = (s) => { const t = document.createElement('template'); t.innerHTML = s.trim(); return t.content.firstElementChild; };
const ls = { get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (_) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) { /* full */ } } };
const sizeSort = (a) => [...(a || [])].map((s) => ({ ml: num(s.ml), price: num(s.price) })).sort((x, y) => x.ml - y.ml);
const hasPrice = (p) => sizeSort(p.sizes).some((s) => s.price > 0);
const errMsg = (e) => {
  const m = (e && (e.message || e.error_description || e.msg)) || String(e || 'Something went wrong');
  if (/Failed to fetch|NetworkError|Load failed/i.test(m)) return 'No internet connection. Please check and try again.';
  return m;
};

// ------------------------------------------------------------------ state
const S = {
  sb: null, cfg: null, user: null, me: null, isAdmin: false, set: { ...DEFAULTS }, products: [],
  cart: ls.get('rz_cart', null) || newCart(), editing: ls.get('rz_editing', null),
  tab: 'bill', q: '', brand: '', cat: '', unseen: 0, today: 0, pushOn: false,
  hist: { f: 'today', q: '', rows: [], from: 0, more: false },
  rep: { preset: 'today', from: '', to: '' },
  chat: ls.get('rz_chat', []), aiBusy: false, sold30: null, channel: null, booted: false
};
function newCart() { return { items: [], cust: '', phone: '', wa: '', waSame: true, discType: 'amt', discVal: 0, pay: '' }; }
// categories: the owner's list (Settings) plus any category a product already uses
const catsList = () => { const base = (S.set.cats && S.set.cats.length ? S.set.cats : DEFAULTS.cats); return [...base, ...[...new Set(S.products.map((p) => p.category).filter(Boolean))].filter((c) => !base.includes(c)).sort()]; };
const catOf = (p) => (p && p.category) || 'Perfume';
const itemCat = (i) => i.cat || catOf(S.products.find((p) => p.id === i.pid));
const custWa = (b) => b.wa || b.phone || '';
// keep only the 10-digit mobile: strips spaces, +91 / 91 and a leading 0
function tenDigits(v) { let d = String(v || '').replace(/\D/g, ''); const cc = String(S.set.cc || ''); if (d.length > 10 && cc && d.startsWith(cc)) d = d.slice(cc.length); if (d.length > 10 && d.startsWith('0')) d = d.replace(/^0+/, ''); return d.slice(0, 10); }
const saveCart = () => { ls.set('rz_cart', S.cart); ls.set('rz_editing', S.editing); };
const locked = () => !S.isAdmin && !S.set.cashierPrice;

// ------------------------------------------------------------------ toast, sound, confirm
function toast(msg, opts = {}) {
  const el = html(`<div class="toast ${opts.err ? 'e' : ''}">${esc(msg)}</div>`);
  if (opts.onClick) el.addEventListener('click', () => { opts.onClick(); el.remove(); });
  $('#toasts').appendChild(el);
  setTimeout(() => el.remove(), opts.ms || (opts.err ? 5000 : 3200));
}
let actx = null;
function unlockAudio() { try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); if (actx.state === 'suspended') actx.resume(); } catch (_) { /* none */ } }
document.addEventListener('pointerdown', unlockAudio, { once: true });
function chime() {
  if (ls.get('rz_sound', true) === false) return;
  try {
    unlockAudio(); if (!actx) return;
    const t = actx.currentTime;
    [[880, 0], [1320, 0.18]].forEach(([f, d]) => {
      const o = actx.createOscillator(), g = actx.createGain();
      o.type = 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t + d); g.gain.exponentialRampToValueAtTime(0.35, t + d + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.32);
      o.connect(g).connect(actx.destination); o.start(t + d); o.stop(t + d + 0.35);
    });
  } catch (_) { /* no audio */ }
}

// ------------------------------------------------------------------ sheets
function sheet(title, body, opts = {}) {
  const ov = html(`<div class="ov" role="dialog" aria-modal="true"><div class="sheet"><div class="grab"></div>
    <div class="sheet-h"><h2>${esc(title)}</h2><button class="ibtn" data-close aria-label="Close">${I.x}</button></div>
    <div class="sheet-b"></div></div></div>`);
  const b = $('.sheet-b', ov);
  if (typeof body === 'string') b.innerHTML = body; else if (body) b.appendChild(body);
  const close = () => { if (!ov.isConnected) return; ov.remove(); opts.onClose && opts.onClose(); };
  ov.__close = close;
  ov.addEventListener('click', (e) => { if (e.target === ov || e.target.closest('[data-close]')) close(); });
  document.body.appendChild(ov);
  backGuard();
  return { el: b, root: ov, close };
}
// One extra history entry while any sheet is open: the phone's back button (or Esc) closes the top sheet
// instead of leaving the app. A sheet closed by tapping leaves the entry; the next back press then does nothing.
let guarded = false;
function backGuard() { if (!guarded) { try { history.pushState({ rzSheet: 1 }, ''); guarded = true; } catch (_) { /* ignore */ } } }
function closeTopSheet() { const ovs = $$('.ov'); const top = ovs[ovs.length - 1]; if (!top) return false; if (top.__close) top.__close(); else top.remove(); return true; }
window.addEventListener('popstate', () => { guarded = false; if (closeTopSheet() && $$('.ov').length) backGuard(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && $$('.ov').length) { e.preventDefault(); closeTopSheet(); } });
// a mouse wheel over a focused number box must not change the amount
document.addEventListener('wheel', (e) => { const a = document.activeElement; if (a && a.type === 'number' && e.target === a) a.blur(); }, { passive: true });
function ask(msg, okText = 'Yes', danger = false) {
  return new Promise((res) => {
    const s = sheet('Please confirm', `<p>${esc(msg)}</p><div class="row" style="margin-top:14px"><button class="btn grow" data-no>Cancel</button><button class="btn grow ${danger ? 'dan' : 'pri'}" data-yes>${esc(okText)}</button></div>`, { onClose: () => res(false) });
    $('[data-no]', s.el).onclick = () => s.close();
    $('[data-yes]', s.el).onclick = () => { s.root.remove(); res(true); };
    s.root.__close = () => { if (s.root.isConnected) s.close(); };
  });
}

// ------------------------------------------------------------------ start
async function start() {
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  const c = window.APP_CONFIG || {};
  S.cfg = c.url && c.key ? { url: c.url, key: c.key } : ls.get('rz_cfg', null);
  if (!S.cfg || !S.cfg.url || !S.cfg.key) return showConnect();
  S.sb = window.supabase.createClient(S.cfg.url, S.cfg.key, { auth: { persistSession: true, autoRefreshToken: true, storageKey: 'rz_auth' } });
  S.sb.auth.onAuthStateChange((ev, session) => {
    setTimeout(() => {
      if (ev === 'SIGNED_OUT') { S.booted = false; showLogin(); }
      else if (session && !S.booted && (ev === 'SIGNED_IN' || ev === 'INITIAL_SESSION')) boot(session);
    }, 0);
  });
  const { data } = await S.sb.auth.getSession();
  if (!data.session) showLogin();
  else if (!S.booted) boot(data.session);
}

function showConnect() {
  $('#app').innerHTML = `<div class="login"><div class="lg"><img src="logo-256.jpg" alt="Roza Perfumes"></div><div class="box">
    <h2>Connect database</h2><p class="mute small">One-time setup on this device. Find these in Supabase → Project Settings → API.</p>
    <div class="err hidden" id="cerr"></div>
    <label class="fld"><span>Project URL</span><input class="inp" id="curl" placeholder="https://xxxx.supabase.co" autocomplete="off"></label>
    <label class="fld"><span>Publishable (anon) key</span><input class="inp" id="ckey" autocomplete="off"></label>
    <button class="btn pri block" id="cgo">Save and continue</button></div></div>`;
  $('#cgo').onclick = () => {
    const url = $('#curl').value.trim().replace(/\/+$/, ''), key = $('#ckey').value.trim();
    if (!/^https:\/\/.+/.test(url) || key.length < 20) { $('#cerr').textContent = 'Please paste the full project URL and key.'; $('#cerr').classList.remove('hidden'); return; }
    ls.set('rz_cfg', { url, key }); location.reload();
  };
}

function showLogin() {
  const fromLocal = !(window.APP_CONFIG && window.APP_CONFIG.url);
  $('#app').innerHTML = `<div class="login"><div class="lg"><img src="logo-256.jpg" alt="Roza Perfumes"></div>
    <form class="box" id="lf" autocomplete="on">
      <h2 style="text-align:center">Sign in</h2>
      <div class="err hidden" id="lerr" role="alert"></div>
      <label class="fld"><span>Username or email</span><input class="inp" id="lu" name="username" autocomplete="username" autocapitalize="none" placeholder="shopbilling" required></label>
      <label class="fld"><span>Password</span><input class="inp" id="lp" name="password" type="password" autocomplete="current-password" required></label>
      <button class="btn pri block" id="lgo" type="submit">Sign in</button>
      ${fromLocal ? '<p class="small mute" style="text-align:center;margin:12px 0 0"><a href="#" id="lreset">Change database</a></p>' : ''}
    </form></div>`;
  const lr = $('#lreset'); if (lr) lr.onclick = (e) => { e.preventDefault(); localStorage.removeItem('rz_cfg'); location.reload(); };
  $('#lf').onsubmit = async (e) => {
    e.preventDefault();
    let u = $('#lu').value.trim().toLowerCase();
    if (u && !u.includes('@')) u = `${u}@${LOGIN_DOMAIN}`;
    const btn = $('#lgo'); btn.disabled = true; btn.innerHTML = '<span class="spin"></span>';
    const { error } = await S.sb.auth.signInWithPassword({ email: u, password: $('#lp').value });
    btn.disabled = false; btn.textContent = 'Sign in';
    if (error) {
      const m = /invalid login|invalid credentials/i.test(error.message) ? 'Wrong username or password.' : errMsg(error);
      $('#lerr').textContent = m; $('#lerr').classList.remove('hidden');
    }
  };
}

async function boot(session) {
  S.booted = true; S.user = session.user;
  $('#app').innerHTML = '<div class="boot"><div class="spin"></div></div>';
  try {
    const [me, st] = await Promise.all([
      S.sb.from('profiles').select('*').eq('id', S.user.id).maybeSingle(),
      S.sb.from('settings').select('data').eq('id', 1).maybeSingle(),
      loadProducts()
    ]);
    if (me.error) throw me.error;
    S.me = me.data || { role: 'cashier', name: (S.user.email || '').split('@')[0] };
    S.isAdmin = S.me.role === 'admin';
    S.set = { ...DEFAULTS, ...((st.data && st.data.data) || {}) };
  } catch (e) {
    S.booted = false;
    $('#app').innerHTML = `<div class="login"><div class="box"><div class="err">${esc(errMsg(e))}</div><button class="btn pri block" onclick="location.reload()">Try again</button></div></div>`;
    return;
  }
  if (!S.cart.pay) S.cart.pay = S.set.pays[0] || 'Cash';
  renderShell();
  const params = new URLSearchParams(location.search);
  go('bill');
  live();
  if (S.isAdmin) { refreshCounters(); ensurePushUrl(); setTimeout(pushOnLogin, 700); }
  if (params.get('bill')) { openBill(params.get('bill')); history.replaceState(null, '', location.pathname); }
}

async function loadProducts() {
  const { data, error } = await S.sb.from('products').select('*').order('name').limit(5000);
  if (error) throw error;
  S.products = data || [];
}

// ------------------------------------------------------------------ shell
function tabsFor() {
  return S.isAdmin
    ? [['bill', 'New bill', I.bill], ['history', 'History', I.hist], ['products', 'Products', I.prod], ['reports', 'Reports', I.rep], ['ai', 'AI', I.ai], ['settings', 'Settings', I.set]]
    : [['bill', 'New bill', I.bill], ['history', 'History', I.hist], ['ai', 'AI', I.ai]];
}
function renderShell() {
  $('#app').innerHTML = `
  <header class="top"><div class="top-in">
    <div class="logo"><img src="logo-256.jpg" alt="" width="44" height="44"></div>
    <div class="brand"><b>${esc(S.set.shop || APP_NAME)}</b><small>${esc(S.me.name || S.user.email)} · ${S.isAdmin ? 'Owner' : 'Shop'}</small></div>
    ${S.isAdmin ? `<div class="today" id="today"><small>Today</small>${inr(S.today)}</div>
    <button class="ibtn" id="bell" aria-label="New bills">${I.bell}<span class="badge hidden" id="bcount">0</span></button>` : ''}
    <button class="ibtn" id="logout" aria-label="Sign out">${I.out}</button>
  </div><div class="stripe"></div></header>
  <main id="view"></main>
  <nav class="tabs" id="tabs">${tabsFor().map(([k, l, ic]) => `<button data-tab="${k}">${ic}<span>${l}</span></button>`).join('')}</nav>`;
  $$('#tabs button').forEach((b) => (b.onclick = () => go(b.dataset.tab)));
  $('#logout').onclick = async () => { if (await ask('Sign out from this phone?', 'Sign out')) signOut(); };
  if (S.isAdmin) $('#bell').onclick = openBell;
  if (navigator.serviceWorker) navigator.serviceWorker.addEventListener('message', (e) => { if (e.data && e.data.type === 'open-bill') openBill(e.data.id); });
}
async function signOut() {
  if (S.channel) S.sb.removeChannel(S.channel);
  S.channel = null; S.booted = false;
  closeBillView(); $$('.ov').forEach((o) => o.remove());
  S.cart = newCart(); S.editing = null; saveCart();
  S.chat = []; ls.set('rz_chat', []); S.sold30 = null;
  S.hist = { f: 'today', q: '', rows: [], from: 0, more: false };
  await S.sb.auth.signOut();
}
function go(tab) {
  if (!tabsFor().some((t) => t[0] === tab)) tab = 'bill';
  if (tab !== 'bill') closeBillView();
  S.tab = tab;
  $$('#tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === tab));
  const v = $('#view'); v.innerHTML = '';
  ({ bill: viewBill, history: viewHistory, products: viewProducts, reports: viewReports, ai: viewAI, settings: viewSettings })[tab](v);
  window.scrollTo(0, 0);
}

// ------------------------------------------------------------------ totals (same rules as the database)
function calc(items, discType, discVal, gstPct) {
  const sub = r2(items.reduce((a, i) => a + num(i.qty) * num(i.price), 0));
  const dv = Math.max(num(discVal), 0);
  const disc = discType === 'pct' ? r2(sub * Math.min(dv, 100) / 100) : r2(Math.min(dv, sub));
  const gst = r2((sub - disc) * num(gstPct) / 100);
  return { sub, disc, gst, total: r2(sub - disc + gst) };
}

// ------------------------------------------------------------------ NEW BILL
function brands() { return [...new Set(S.products.filter((p) => p.active && (!S.cat || catOf(p) === S.cat)).map((p) => p.brand).filter(Boolean))].sort(); }
function matches(p, q) {
  if (!q) return true;
  const hay = [p.name, p.brand, p.inspired, p.perfumer, p.family, p.top, p.heart, p.base, p.category].join(' ').toLowerCase();
  return q.toLowerCase().split(/\s+/).every((w) => hay.includes(w));
}
function viewBill(v) {
  v.innerHTML = `<div class="bill-wrap"><section class="shelf">
    ${S.editing ? `<div class="editing">${I.edit}<span class="grow">Editing bill ${esc(S.editing.no)}</span><button class="btn sm" id="edcancel">Cancel edit</button></div>` : ''}
    <div class="search sec">${I.search}<input class="inp" id="q" type="search" placeholder="Search perfume, brand, original, notes" value="${esc(S.q)}" autocomplete="off"></div>
    <div class="seg cats sec" id="cats"></div>
    <div class="chips" id="chips"></div>
    <div class="grid" id="grid"></div></section>
    <aside class="cart card pad" id="cart"></aside></div>
    <div class="sticky-tot" id="stot"></div>`;
  const ec = $('#edcancel'); if (ec) ec.onclick = () => { S.editing = null; S.cart = newCart(); S.cart.pay = S.set.pays[0]; saveCart(); go('bill'); };
  $('#q').oninput = debounce((e) => { S.q = e.target.value.trim(); renderGrid(); }, 120);
  renderCats(); renderChips(); renderGrid(); renderCart();
}
function renderCats() {
  const el = $('#cats'); if (!el) return;
  const act = S.products.filter((p) => p.active);
  el.innerHTML = [['', 'All', act.length], ...catsList().map((c) => [c, c, act.filter((p) => catOf(p) === c).length])]
    .map(([k, l, n]) => `<button data-c="${esc(k)}" class="${S.cat === k ? 'on' : ''}">${esc(l)} <small>${n}</small></button>`).join('');
  $$('button', el).forEach((b) => (b.onclick = () => { S.cat = b.dataset.c; S.brand = ''; renderCats(); renderChips(); renderGrid(); }));
}
function renderChips() {
  const el = $('#chips'); if (!el) return;
  const bs = brands();
  el.innerHTML = [['', 'All'], ...bs.map((b) => [b, b])].map(([k, l]) => `<button class="chip ${S.brand === k ? 'on' : ''}" data-b="${esc(k)}">${esc(l)}</button>`).join('');
  $$('.chip', el).forEach((c) => (c.onclick = () => { S.brand = c.dataset.b; renderChips(); renderGrid(); }));
}
function priceLine(p) {
  const sz = sizeSort(p.sizes);
  if (!sz.length || !hasPrice(p)) return '<span class="np-t">Price not set</span>';
  return sz.map((s) => `<span>${s.ml} ml <b>${s.price > 0 ? inr(s.price) : '—'}</b></span>`).join('');
}
function renderGrid() {
  const el = $('#grid'); if (!el) return;
  const list = S.products.filter((p) => p.active && (!S.cat || catOf(p) === S.cat) && (!S.brand || p.brand === S.brand) && matches(p, S.q));
  if (!list.length) { el.innerHTML = `<div class="empty" style="grid-column:1/-1">${I.search}<div>No products found${S.q ? ` for “${esc(S.q)}”` : ''}.</div></div>`; return; }
  el.innerHTML = list.map((p) => `<button class="pc ${hasPrice(p) ? '' : 'np'}" data-id="${p.id}">
    <span class="ctag">${esc(catOf(p))}</span><b>${esc(p.name)}</b>${p.inspired ? `<span class="insp">Inspired by ${esc(p.inspired)}</span>` : (p.brand ? `<span class="insp">${esc(p.brand)}</span>` : '')}
    <span class="pr">${priceLine(p)}</span></button>`).join('');
  $$('.pc', el).forEach((b) => (b.onclick = () => openProductSheet(S.products.find((p) => p.id === b.dataset.id))));
}
function openProductSheet(p) {
  if (!p) return;
  const sz = sizeSort(p.sizes);
  const lock = locked();
  let sel = sz.find((s) => s.price > 0) || sz[0] || { ml: S.set.sizes[0] || 6, price: 0 };
  let qty = 1;
  const notes = [['Inspired by', p.inspired], ['Family', p.family], ['Gender', p.gender], ['Top', p.top], ['Heart', p.heart], ['Base', p.base], ['Best for', p.best_for], ['Longevity', p.longevity]]
    .filter(([, v]) => v).map(([k, v]) => `<div><b>${k}:</b> ${esc(v)}</div>`).join('');
  const s = sheet(p.name, `
    ${notes || p.description ? `<div class="notes">${notes}${p.description ? `<div style="margin-top:6px">${esc(p.description)}</div>` : ''}${p.ai ? '<div style="margin-top:6px"><span class="tag warn">AI-written · please check</span></div>' : ''}</div>` : ''}
    <div class="fld"><span>Size</span><div class="sizes" id="psz">${sz.map((x) => `<button data-ml="${x.ml}" ${lock && !(x.price > 0) ? 'disabled' : ''}>${x.ml} ml<small>${x.price > 0 ? inr(x.price) : 'Price not set'}</small></button>`).join('') || '<span class="mute">No sizes set</span>'}</div></div>
    <div class="row" style="align-items:flex-end;gap:12px">
      <label class="fld grow"><span>Price (₹)</span><input class="inp" id="ppr" type="number" inputmode="decimal" min="0" step="1" ${lock ? 'readonly' : ''}></label>
      <div class="fld"><span>Quantity</span><div class="qty"><button id="qm" aria-label="Less">${I.minus}</button><span id="qv">1</span><button id="qp" aria-label="More">${I.plus}</button></div></div>
    </div>
    <div class="err hidden" id="perr"></div>
    <button class="btn pri block" id="padd">Add to bill</button>`);
  const pr = $('#ppr', s.el), add = $('#padd', s.el);
  const sync = () => {
    $$('#psz button', s.el).forEach((b) => b.classList.toggle('on', num(b.dataset.ml) === sel.ml));
    pr.value = sel.price > 0 ? sel.price : '';
    $('#qv', s.el).textContent = qty;
    const blocked = lock && !(sel.price > 0);
    add.disabled = blocked;
    add.innerHTML = blocked ? 'Price not set' : `Add to bill · ${inr(num(pr.value) * qty)}`;
  };
  $$('#psz button', s.el).forEach((b) => (b.onclick = () => { sel = sz.find((x) => x.ml === num(b.dataset.ml)); sync(); }));
  $('#qm', s.el).onclick = () => { qty = Math.max(1, qty - 1); sync(); };
  $('#qp', s.el).onclick = () => { qty = Math.min(999, qty + 1); sync(); };
  pr.oninput = () => { add.innerHTML = `Add to bill · ${inr(num(pr.value) * qty)}`; };
  add.onclick = () => {
    const price = lock ? sel.price : r2(pr.value);
    if (!(price > 0)) { const e = $('#perr', s.el); e.textContent = 'Enter a price for this size.'; e.classList.remove('hidden'); return; }
    addToCart({ pid: p.id, name: p.name, cat: catOf(p), ml: sel.ml, qty, price });
    s.close();
    if (narrow()) toast(`Added ${p.name} ${sel.ml} ml ×${qty} · tap to view bill`, { onClick: openBillView });
    else toast(`Added ${p.name} ${sel.ml} ml ×${qty}`);
  };
  sync();
}
function addToCart(it) {
  const ex = S.cart.items.find((i) => i.pid === it.pid && i.ml === it.ml && i.price === it.price);
  if (ex) ex.qty = Math.min(999, ex.qty + it.qty); else S.cart.items.push(it);
  saveCart();
  if (S.tab !== 'bill') go('bill'); else renderCart();
}
function cartTotals() {
  const lock = locked();
  const gst = S.editing ? S.editing.gst_pct : S.set.gst;
  return calc(S.cart.items, S.cart.discType, lock ? 0 : S.cart.discVal, gst);
}
// phones (narrow screens) review the bill on the View bill screen; wide screens show it beside the products
const narrow = () => window.matchMedia('(max-width: 819px)').matches;
let billView = null;
function openBillView() {
  if (billView) return;
  if (S.tab !== 'bill') go('bill');
  const inline = $('#cart'); if (inline) inline.innerHTML = '';
  billView = sheet(S.editing ? `Edit bill ${S.editing.no}` : 'View bill', '<div class="cart-v" id="cartv"></div>', {
    onClose: () => { billView = null; renderCart(); }
  });
  billView.root.classList.add('bill-ov');
  renderCart();
}
function closeBillView() { if (billView) { const b = billView; billView = null; b.root.remove(); } }
function renderCart() {
  const inSheet = !!billView;
  const el = inSheet ? $('#cartv', billView.el) : $('#cart'); if (!el) return;
  const c = S.cart, lock = locked(), t = cartTotals();
  const gstPct = S.editing ? S.editing.gst_pct : S.set.gst;
  const n = c.items.reduce((a, i) => a + i.qty, 0);
  if (inSheet) { const h = $('.sheet-h h2', billView.root); if (h) h.textContent = S.editing ? `Edit bill ${S.editing.no}` : 'View bill'; }
  el.innerHTML = `${inSheet ? '' : `<h2 style="margin-top:0">${S.editing ? 'Edit bill ' + esc(S.editing.no) : 'Bill'}</h2>`}
    ${c.items.length ? `<div class="small mute" style="margin-bottom:2px">${n} item${n === 1 ? '' : 's'}</div><div id="lines">${c.items.map((i, k) => `<div class="ln"><div class="grow"><b>${esc(i.name)}</b><div class="small mute">${esc(itemCat(i))} · ${i.ml} ml${lock ? ' · ' + inr(i.price) : ''}</div>${lock ? '' : `<label class="lpw small mute">₹ <input class="lp" data-pr="${k}" type="number" inputmode="decimal" min="0" value="${i.price}" aria-label="Price of ${esc(i.name)}"> each</label>`}</div>
      <div class="qty"><button data-m="${k}" aria-label="Less">${I.minus}</button><span>${i.qty}</span><button data-p="${k}" aria-label="More">${I.plus}</button></div>
      <div style="min-width:64px" class="right"><b>${inr(i.qty * i.price)}</b></div>
      <button class="ibtn" data-r="${k}" aria-label="Remove" style="color:var(--rose)">${I.x}</button></div>`).join('')}</div>`
    : `<div class="empty" style="padding:20px 8px">${I.bill}<div>Tap a perfume to add it to the bill.</div></div>`}
    ${inSheet ? `<button class="btn block" id="more" style="margin-top:10px">${I.plus} Add more items</button>` : ''}
    ${lock ? '' : `<div class="fld" style="margin-top:12px"><span>Discount</span><div class="row"><div class="seg" style="width:110px"><button data-dt="amt" class="${c.discType === 'amt' ? 'on' : ''}">₹</button><button data-dt="pct" class="${c.discType === 'pct' ? 'on' : ''}">%</button></div>
      <input class="inp grow" id="dv" type="number" inputmode="decimal" min="0" value="${c.discVal || ''}" placeholder="0"></div></div>`}
    <div class="fld" style="margin-top:12px"><span>Payment</span><div class="seg" id="pays">${S.set.pays.map((p) => `<button data-pay="${esc(p)}" class="${c.pay === p ? 'on' : ''}">${esc(p)}</button>`).join('')}</div></div>
    <div class="cust-box"><div class="small mute" style="margin-bottom:6px">Customer details</div>
    <label class="fld"><span>Customer name</span><input class="inp" id="cust" value="${esc(c.cust)}" autocomplete="off" placeholder="Optional"></label>
    <label class="fld"><span>Phone number</span><input class="inp" id="phone" type="tel" inputmode="numeric" value="${esc(c.phone)}" placeholder="10-digit mobile (optional)"></label>
    <label class="switch" style="margin:-2px 0 8px"><input type="checkbox" id="wasame" ${c.waSame !== false ? 'checked' : ''}><span>WhatsApp on the same number</span></label>
    <label class="fld ${c.waSame !== false ? 'hidden' : ''}" id="wafld"><span>WhatsApp number (bill is sent here)</span><input class="inp" id="wa" type="tel" inputmode="numeric" value="${esc(c.wa)}" placeholder="10-digit WhatsApp number"></label></div>
    ${c.items.length ? '<button class="btn block dan" id="clr" style="margin-top:4px">Clear bill</button>' : ''}
    <div class="save-bar"><div id="tots">${totalsHtml(t, gstPct)}</div>
    <div class="err hidden" id="serr" role="alert"></div>
    <button class="btn gold block" id="save" ${c.items.length ? '' : 'disabled'} style="margin-top:10px">${I.check} ${S.editing ? 'Save changes' : 'Save & share bill'}</button></div>`;
  $$('[data-m]', el).forEach((b) => (b.onclick = () => { const i = c.items[b.dataset.m]; i.qty = Math.max(1, i.qty - 1); saveCart(); renderCart(); }));
  $$('[data-p]', el).forEach((b) => (b.onclick = () => { const i = c.items[b.dataset.p]; i.qty = Math.min(999, i.qty + 1); saveCart(); renderCart(); }));
  $$('[data-r]', el).forEach((b) => (b.onclick = () => { c.items.splice(+b.dataset.r, 1); saveCart(); renderCart(); }));
  $$('[data-pr]', el).forEach((x) => (x.onchange = () => { c.items[+x.dataset.pr].price = Math.max(r2(x.value), 0); saveCart(); renderCart(); }));
  const more = $('#more', el); if (more) more.onclick = () => { closeBillView(); renderCart(); };
  $$('[data-dt]', el).forEach((b) => (b.onclick = () => { c.discType = b.dataset.dt; saveCart(); renderCart(); }));
  $$('[data-pay]', el).forEach((b) => (b.onclick = () => { c.pay = b.dataset.pay; saveCart(); $$('[data-pay]', el).forEach((x) => x.classList.toggle('on', x === b)); }));
  const dv = $('#dv', el); if (dv) dv.oninput = () => { c.discVal = num(dv.value); saveCart(); updTotals(); };
  $('#cust', el).oninput = (e) => { c.cust = e.target.value; saveCart(); };
  $('#phone', el).oninput = (e) => { e.target.value = c.phone = tenDigits(e.target.value); saveCart(); };
  $('#wa', el).oninput = (e) => { e.target.value = c.wa = tenDigits(e.target.value); saveCart(); };
  $('#wasame', el).onchange = (e) => { c.waSame = e.target.checked; $('#wafld', el).classList.toggle('hidden', c.waSame); if (!c.waSame) $('#wa', el).focus(); saveCart(); };
  $('#save', el).onclick = saveBill;
  const clr = $('#clr', el); if (clr) clr.onclick = async () => { if (await ask('Remove all items from this bill?', 'Clear')) { closeBillView(); S.cart = newCart(); S.cart.pay = S.set.pays[0]; S.editing = null; saveCart(); go('bill'); } };
  const stot = $('#stot');
  if (stot) {
    stot.classList.toggle('hidden', !c.items.length);
    stot.innerHTML = `<div class="grow small">${n} item${n === 1 ? '' : 's'}<br><b>${inr(t.total)}</b></div><button class="btn gold" id="sview">${I.bill} View bill</button>`;
    $('#sview').onclick = openBillView;
  }
}
function totalsHtml(t, gstPct) {
  return `<div class="tot"><span>Subtotal</span><span>${inr(t.sub)}</span></div>
    ${t.disc ? `<div class="tot"><span>Discount</span><span>−${inr(t.disc)}</span></div>` : ''}
    ${num(gstPct) ? `<div class="tot"><span>GST ${num(gstPct)}%</span><span>${inr(t.gst)}</span></div>` : ''}
    <div class="tot big"><span>Total</span><span id="gtotal">${inr(t.total)}</span></div>`;
}
function updTotals() {
  const t = cartTotals(); const el = $('#tots'); if (el) el.innerHTML = totalsHtml(t, S.editing ? S.editing.gst_pct : S.set.gst);
  const st = $('#stot b'); if (st) st.textContent = inr(t.total);
}
let saving = false;
async function saveBill() {
  if (saving) return;
  const c = S.cart;
  const show = (m) => { const err = $('#serr'); if (err) { err.textContent = m; err.classList.remove('hidden'); } toast(m, { err: true }); };
  if (!c.items.length) return show('Add at least one item.');
  if (c.phone && c.phone.length !== 10) return show('Phone number must have 10 digits.');
  const waNo = c.waSame !== false ? c.phone : c.wa;
  if (waNo && waNo.length !== 10) return show('WhatsApp number must have 10 digits.');
  const cc = String(S.set.cc || '');
  const row = {
    cust: c.cust.trim() || null, phone: c.phone ? cc + c.phone : null, wa: waNo ? cc + waNo : null,
    items: c.items.map((i) => ({ pid: i.pid, name: i.name, cat: itemCat(i), ml: i.ml, qty: i.qty, price: i.price })),
    disc_type: c.discType, disc_val: locked() ? 0 : num(c.discVal), pay: c.pay || S.set.pays[0]
  };
  saving = true; $$('#save').forEach((b) => (b.disabled = true));
  try {
    const q = S.editing ? S.sb.from('bills').update(row).eq('id', S.editing.id) : S.sb.from('bills').insert(row);
    const { data, error } = await q.select().single();
    if (error) throw error;
    S.cart = newCart(); S.cart.pay = S.set.pays[0]; S.editing = null; saveCart();
    closeBillView(); go('bill'); refreshCounters();
    openBill(data);
  } catch (e) {
    // the bill being edited was deleted meanwhile (e.g. by the owner on another phone): keep the items as a new bill
    if (S.editing && (e.code === 'PGRST116' || /0 rows|no rows|not found/i.test(errMsg(e)))) {
      S.editing = null; saveCart(); renderCart();
      return show('This bill was deleted on another device. Your items are kept: tap Save & share to save them as a new bill.');
    }
    show(errMsg(e));
  }
  finally { saving = false; $$('#save').forEach((b) => (b.disabled = false)); }
}

// ------------------------------------------------------------------ RECEIPT
function billText(b) {
  const L = [];
  L.push(`*${S.set.shop || APP_NAME}*`);
  if (S.set.addr) L.push(S.set.addr);
  if (S.set.phone) L.push(`Ph: ${S.set.phone}`);
  if (S.set.gstin) L.push(`GSTIN: ${S.set.gstin}`);
  L.push('');
  L.push(`Bill: *${b.no}*`);
  L.push(`Date: ${fmtDate(b.created_at)}`);
  if (b.cust) L.push(`Customer: ${b.cust}`);
  if (b.phone) L.push(`Phone: +${b.phone}`);
  L.push('--------------------');
  catGroups(b.items).forEach(([cat, its]) => { L.push(`_${cat}_`); its.forEach((i) => L.push(`${i.name} ${i.ml} ml × ${i.qty} = ${inr(i.qty * i.price)}`)); });
  L.push('--------------------');
  L.push(`Subtotal: ${inr(b.sub)}`);
  if (num(b.disc)) L.push(`Discount: −${inr(b.disc)}`);
  if (num(b.gst_pct)) L.push(`GST ${num(b.gst_pct)}%: ${inr(b.gst)}`);
  L.push(`*Total: ${inr(b.total)}*`);
  if (b.pay) L.push(`Payment: ${b.pay}`);
  L.push('');
  if (S.set.footer) L.push(S.set.footer);
  if (S.set.waapp) L.push(`WhatsApp us: ${S.set.waapp}`);
  return L.join('\n');
}
// bill lines grouped by category, in the order of the category list
function catGroups(items) {
  const order = catsList(), m = new Map();
  items.forEach((i) => { const c = itemCat(i); if (!m.has(c)) m.set(c, []); m.get(c).push(i); });
  return [...m.entries()].sort((a, b) => (order.indexOf(a[0]) + 1 || 99) - (order.indexOf(b[0]) + 1 || 99));
}
const custLine = (b) => [b.cust, b.phone && 'Ph +' + b.phone, b.wa && b.wa !== b.phone && 'WhatsApp +' + b.wa].filter(Boolean).join(' · ');
function receiptHtml(b) {
  const st = b.status === 'settled' ? '<span class="tag ok">Settled</span>' : '<span class="tag warn">Unsettled</span>';
  return `<div class="rcpt" id="rcpt"><div class="rh"><img src="logo-256.jpg" alt=""><b>${esc(S.set.shop || APP_NAME)}</b>
    ${S.set.addr ? `<div class="small">${esc(S.set.addr)}</div>` : ''}${S.set.phone ? `<div class="small">Ph: ${esc(S.set.phone)}</div>` : ''}${S.set.gstin ? `<div class="small">GSTIN: ${esc(S.set.gstin)}</div>` : ''}</div>
    <div class="row small"><div class="grow">Bill <b>${esc(b.no)}</b><br>${fmtDate(b.created_at)}</div><div class="right">${st}${b.cashier_name ? `<br><span class="mute">by ${esc(b.cashier_name)}</span>` : ''}</div></div>
    ${custLine(b) ? `<div class="small" style="margin-top:6px">Customer: <b>${esc(custLine(b))}</b></div>` : ''}
    <table style="margin-top:8px"><tbody>${catGroups(b.items).map(([cat, its]) => `<tr><td colspan="2" class="cat-h">${esc(cat)}</td></tr>` + its.map((i) => `<tr><td>${esc(i.name)}<div class="small mute">${i.ml} ml · ${i.qty} × ${inr(i.price)}</div></td><td class="right"><b>${inr(i.qty * i.price)}</b></td></tr>`).join('')).join('')}</tbody></table>
    <div style="border-top:1px dashed #cfc4ad;margin-top:8px;padding-top:6px">
      <div class="tot"><span>Subtotal</span><span>${inr(b.sub)}</span></div>
      ${num(b.disc) ? `<div class="tot"><span>Discount</span><span>−${inr(b.disc)}</span></div>` : ''}
      ${num(b.gst_pct) ? `<div class="tot"><span>GST ${num(b.gst_pct)}%</span><span>${inr(b.gst)}</span></div>` : ''}
      <div class="tot big"><span>Total</span><span>${inr(b.total)}</span></div>
      <div class="tot small mute"><span>Payment</span><span>${esc(b.pay || '')}${b.settle_note ? ' · ' + esc(b.settle_note) : ''}</span></div>
      ${b.edited_at ? `<div class="small mute">Edited ${fmtDate(b.edited_at)}</div>` : ''}
    </div>
    ${S.set.footer ? `<div class="ft small">${esc(S.set.footer)}${S.set.waapp ? `<br>WhatsApp: ${esc(S.set.waapp)}` : ''}</div>` : ''}</div>`;
}
async function openBill(bOrId) {
  let b = bOrId;
  if (typeof b === 'string') {
    const { data, error } = await S.sb.from('bills').select('*').eq('id', b).maybeSingle();
    if (error || !data) return toast(error ? errMsg(error) : 'Bill not found (maybe deleted).', { err: true });
    b = data;
  }
  if (S.isAdmin && !b.admin_seen) {
    b.admin_seen = true;
    S.sb.from('bills').update({ admin_seen: true }).eq('id', b.id).then(() => refreshCounters());
  }
  const s = sheet(`Bill ${b.no}`, `${receiptHtml(b)}
    <div class="acts">
      <button class="btn wa full" data-a="wa">${I.wa} Send on WhatsApp${custWa(b) ? ' to +' + esc(custWa(b)) : ''}</button>
      <button class="btn" data-a="img">${I.share} Share bill image</button>
      <button class="btn" data-a="copy">${I.copy} Copy bill text</button>
      ${S.isAdmin ? `${b.status !== 'settled' ? `<button class="btn ok" data-a="settle">${I.check} Settle</button>` : ''}
      <button class="btn" data-a="edit">${I.edit} Edit</button>
      <button class="btn dan" data-a="del">${I.trash} Delete</button>` : ''}
      <button class="btn pri full" data-close>New bill</button>
    </div>`);
  s.el.addEventListener('click', async (e) => {
    const a = e.target.closest('[data-a]'); if (!a) return;
    const act = a.dataset.a;
    if (act === 'wa') {
      const url = `https://wa.me/${custWa(b).replace(/\D/g, '')}?text=${encodeURIComponent(billText(b))}`;
      window.open(url, '_blank');
    } else if (act === 'copy') {
      try { await navigator.clipboard.writeText(billText(b)); toast('Bill text copied'); } catch (_) { toast('Could not copy on this phone', { err: true }); }
    } else if (act === 'img') shareImage(b);
    else if (act === 'settle') { s.close(); openSettle(b); }
    else if (act === 'edit') { s.close(); editBill(b); }
    else if (act === 'del') {
      if (!(await ask(`Delete bill ${b.no}? This cannot be undone.`, 'Delete', true))) return;
      const { error } = await S.sb.from('bills').delete().eq('id', b.id);
      if (error) return toast(errMsg(error), { err: true });
      s.close(); toast(`Bill ${b.no} deleted`); refreshCounters(); if (S.tab === 'history') loadHistory(true);
    }
  });
}
function loadImg(src) { return new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; }); }
async function drawReceipt(b) {
  const W = 600, P = 32, sc = 2;
  const logo = await loadImg('logo-256.jpg');
  const lines = [];
  const meas = document.createElement('canvas').getContext('2d');
  const wrap = (txt, font, max) => { meas.font = font; const out = []; let cur = ''; String(txt).split(' ').forEach((w) => { const t = cur ? cur + ' ' + w : w; if (meas.measureText(t).width > max && cur) { out.push(cur); cur = w; } else cur = t; }); if (cur) out.push(cur); return out; };
  const F = (w, s, fam = 'DM Sans, sans-serif') => `${w} ${s}px ${fam}`;
  const add = (o) => lines.push(o);
  add({ t: 'logo', h: logo ? 110 : 0 });
  add({ t: 'c', s: S.set.shop || APP_NAME, f: F(600, 26, 'Cinzel, Georgia, serif'), h: 36 });
  [S.set.addr, S.set.phone && 'Ph: ' + S.set.phone, S.set.gstin && 'GSTIN: ' + S.set.gstin].filter(Boolean).forEach((x) => wrap(x, F(400, 15), W - 2 * P).forEach((l) => add({ t: 'c', s: l, f: F(400, 15), h: 21, c: '#555' })));
  add({ t: 'rule', h: 22 });
  add({ t: 'lr', l: 'Bill ' + b.no, r: fmtDate(b.created_at), f: F(700, 16), h: 24 });
  if (custLine(b)) wrap('Customer: ' + custLine(b), F(400, 15), W - 2 * P).forEach((l) => add({ t: 'l', s: l, f: F(400, 15), h: 22 }));
  add({ t: 'rule', h: 22 });
  catGroups(b.items).forEach(([cat, its]) => { add({ t: 'l', s: cat.toUpperCase(), f: F(700, 13), h: 22, c: '#9a7a35' }); its.forEach((i) => {
    wrap(i.name, F(600, 16), W - 2 * P - 130).forEach((l, k) => add({ t: 'lr', l, r: k === 0 ? inr(i.qty * i.price) : '', f: F(600, 16), h: 22 }));
    add({ t: 'l', s: `${i.ml} ml · ${i.qty} × ${inr(i.price)}`, f: F(400, 14), h: 24, c: '#666' });
  }); });
  add({ t: 'rule', h: 22 });
  add({ t: 'lr', l: 'Subtotal', r: inr(b.sub), f: F(400, 16), h: 24 });
  if (num(b.disc)) add({ t: 'lr', l: 'Discount', r: '−' + inr(b.disc), f: F(400, 16), h: 24 });
  if (num(b.gst_pct)) add({ t: 'lr', l: `GST ${num(b.gst_pct)}%`, r: inr(b.gst), f: F(400, 16), h: 24 });
  add({ t: 'lr', l: 'Total', r: inr(b.total), f: F(700, 22), h: 34 });
  if (b.pay) add({ t: 'lr', l: 'Payment', r: b.pay, f: F(400, 15), h: 22, c: '#555' });
  add({ t: 'rule', h: 22 });
  [S.set.footer, S.set.waapp && 'WhatsApp: ' + S.set.waapp].filter(Boolean).forEach((x) => wrap(x, F(400, 15), W - 2 * P).forEach((l) => add({ t: 'c', s: l, f: F(400, 15), h: 21, c: '#555' })));
  const H = P * 2 + lines.reduce((a, l) => a + l.h, 0) + 8;
  const cv = document.createElement('canvas'); cv.width = W * sc; cv.height = H * sc;
  const g = cv.getContext('2d'); g.scale(sc, sc);
  g.fillStyle = '#fffdf8'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#c9a55c'; g.fillRect(0, 0, W, 6);
  let y = P;
  for (const l of lines) {
    g.fillStyle = l.c || '#15120d'; g.textBaseline = 'alphabetic';
    if (l.t === 'logo' && logo) {
      g.save(); g.beginPath(); g.arc(W / 2, y + 50, 50, 0, Math.PI * 2); g.clip(); g.drawImage(logo, W / 2 - 56, y - 6, 112, 112); g.restore();
      g.strokeStyle = '#c9a55c'; g.lineWidth = 2; g.beginPath(); g.arc(W / 2, y + 50, 50, 0, Math.PI * 2); g.stroke();
    } else if (l.t === 'c') { g.font = l.f; g.textAlign = 'center'; g.fillText(l.s, W / 2, y + l.h - 6); }
    else if (l.t === 'l') { g.font = l.f; g.textAlign = 'left'; g.fillText(l.s, P, y + l.h - 6); }
    else if (l.t === 'lr') { g.font = l.f; g.textAlign = 'left'; g.fillText(l.l, P, y + l.h - 6); g.textAlign = 'right'; g.fillText(l.r, W - P, y + l.h - 6); }
    else if (l.t === 'rule') { g.strokeStyle = '#cfc4ad'; g.setLineDash([5, 4]); g.lineWidth = 1; g.beginPath(); g.moveTo(P, y + l.h / 2); g.lineTo(W - P, y + l.h / 2); g.stroke(); g.setLineDash([]); }
    y += l.h;
  }
  return cv;
}
async function shareImage(b) {
  try {
    if (document.fonts && document.fonts.ready) await document.fonts.ready;
    const cv = await drawReceipt(b);
    const blob = await new Promise((r) => cv.toBlob(r, 'image/png'));
    const file = new File([blob], `${b.no}.png`, { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title: `Bill ${b.no}`, text: `${S.set.shop} bill ${b.no} · ${inr(b.total)}` }); return; }
      catch (e) { if (e && e.name === 'AbortError') return; }
    }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = file.name;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    toast('Bill image downloaded');
  } catch (e) { toast('Could not make the image: ' + errMsg(e), { err: true }); }
}
function openSettle(b) {
  let pay = b.pay || S.set.pays[0];
  const s = sheet(`Settle ${b.no}`, `<p>Total <b>${inr(b.total)}</b>${b.cust ? ' · ' + esc(b.cust) : ''}</p>
    <div class="fld"><span>Payment received by</span><div class="seg" id="sp">${S.set.pays.map((p) => `<button data-p="${esc(p)}">${esc(p)}</button>`).join('')}</div></div>
    <label class="fld"><span>Note (optional)</span><input class="inp" id="sn" placeholder="e.g. UPI ref 4521…" value="${esc(b.settle_note || '')}"></label>
    <button class="btn ok block" id="sgo">${I.check} Mark as settled</button>`);
  const mark = () => $$('#sp button', s.el).forEach((x) => x.classList.toggle('on', x.dataset.p === pay));
  $$('#sp button', s.el).forEach((x) => (x.onclick = () => { pay = x.dataset.p; mark(); }));
  mark();
  $('#sgo', s.el).onclick = async () => {
    const { data, error } = await S.sb.from('bills').update({ status: 'settled', pay, settle_note: $('#sn', s.el).value.trim() || null, admin_seen: true }).eq('id', b.id).select().single();
    if (error) return toast(errMsg(error), { err: true });
    s.close(); toast(`Bill ${b.no} settled`); refreshCounters();
    if (S.tab === 'history') loadHistory(true);
    openBill(data);
  };
}
function editBill(b) {
  S.editing = { id: b.id, no: b.no, gst_pct: num(b.gst_pct) };
  const ph = (b.phone || '').slice(-10), wa = (b.wa || '').slice(-10);
  S.cart = { items: b.items.map((i) => ({ pid: i.pid, name: i.name, cat: itemCat(i), ml: num(i.ml), qty: num(i.qty), price: num(i.price) })), cust: b.cust || '', phone: ph, wa, waSame: !wa || wa === ph, discType: b.disc_type || 'amt', discVal: num(b.disc_val), pay: b.pay || S.set.pays[0] };
  saveCart(); go('bill'); if (narrow()) openBillView();
}

// ------------------------------------------------------------------ HISTORY
function viewHistory(v) {
  const H = S.hist;
  v.innerHTML = `<h2>Bill history</h2>
    <div class="search sec">${I.search}<input class="inp" id="hq" type="search" placeholder="Bill no, customer, phone or WhatsApp" value="${esc(H.q)}"></div>
    <div class="chips" id="hf">${[['today', 'Today'], ['month', 'This month'], ['all', 'All'], ['unsettled', 'Unsettled']].map(([k, l]) => `<button class="chip ${H.f === k ? 'on' : ''}" data-f="${k}">${l}</button>`).join('')}</div>
    <div id="hlist"></div><div id="hmore" style="margin-top:12px"></div>`;
  $('#hq').oninput = debounce((e) => { H.q = e.target.value.trim(); loadHistory(true); }, 300);
  $$('#hf .chip').forEach((c) => (c.onclick = () => { H.f = c.dataset.f; $$('#hf .chip').forEach((x) => x.classList.toggle('on', x === c)); loadHistory(true); }));
  loadHistory(true);
}
let histSeq = 0;
async function loadHistory(reset) {
  const H = S.hist, el = $('#hlist'); if (!el) return;
  const seq = ++histSeq;
  if (reset) { H.rows = []; H.from = 0; el.innerHTML = '<div class="empty"><div class="spin" style="margin:auto"></div></div>'; }
  let q = S.sb.from('bills').select('*').order('created_at', { ascending: false }).range(H.from, H.from + 49);
  if (H.f === 'today') q = q.gte('created_at', startOfDay().toISOString());
  if (H.f === 'month') { const d = startOfDay(); d.setDate(1); q = q.gte('created_at', d.toISOString()); }
  if (H.f === 'unsettled') q = q.eq('status', 'unsettled');
  if (H.q) { const s = H.q.replace(/[^\p{L}\p{N} @.+-]/gu, ' ').trim(); if (s) q = q.or(`no.ilike.*${s}*,cust.ilike.*${s}*,phone.ilike.*${s}*,wa.ilike.*${s}*`); }
  const { data, error } = await q;
  if (seq !== histSeq || !$('#hlist')) return;
  if (error) { el.innerHTML = `<div class="err">${esc(errMsg(error))}</div>`; return; }
  H.rows = H.rows.concat(data); H.from += data.length; H.more = data.length === 50;
  renderHistory();
}
function renderHistory() {
  const H = S.hist, el = $('#hlist');
  if (!H.rows.length) { el.innerHTML = `<div class="empty">${I.hist}<div>No bills ${H.q ? 'found' : H.f === 'today' ? 'today yet' : H.f === 'unsettled' ? 'waiting to be settled' : 'found'}.</div></div>`; $('#hmore').innerHTML = ''; return; }
  el.innerHTML = `<div class="list">${H.rows.map((b) => `<div class="bl ${S.isAdmin && !b.admin_seen ? 'new' : ''}" data-id="${b.id}">
    <div class="grow"><b>${esc(b.no)}</b> ${b.status === 'settled' ? '<span class="tag ok">Settled</span>' : '<span class="tag warn">Unsettled</span>'}
    <div class="small mute">${fmtDate(b.created_at)} · ${esc(b.cust || 'Walk-in')}${b.cashier_name ? ' · ' + esc(b.cashier_name) : ''}</div></div>
    <div class="amt">${inr(b.total)}<div class="small mute" style="font-weight:400">${esc(b.pay || '')}</div></div></div>`).join('')}</div>`;
  $$('.bl', el).forEach((r) => (r.onclick = () => { const b = H.rows.find((x) => x.id === r.dataset.id); r.classList.remove('new'); openBill(b); }));
  $('#hmore').innerHTML = H.more ? '<button class="btn block" id="hm">Load more</button>' : `<p class="small mute" style="text-align:center">${H.rows.length} bill${H.rows.length === 1 ? '' : 's'}</p>`;
  const m = $('#hm'); if (m) m.onclick = () => { m.disabled = true; loadHistory(false); };
}

// ------------------------------------------------------------------ PRODUCTS (admin)
const P = { q: '', brand: '', cat: '' };
function viewProducts(v) {
  const np = S.products.filter((p) => !hasPrice(p)).length;
  v.innerHTML = `<h2>Products <span class="mute small" style="font-family:var(--body)">${S.products.length}</span></h2>
    ${np ? `<div class="editing" style="cursor:pointer" id="npf">${I.tag}<span class="grow">${np} product${np === 1 ? '' : 's'} without price</span><span class="small">Set prices</span></div>` : ''}
    <div class="row wrap sec"><button class="btn pri" id="padd">${I.plus} Add product</button><button class="btn" id="pbulk">${I.tag} Set prices for many products</button><button class="btn" id="pai">${I.ai} AI: write notes for all</button></div>
    <div class="search sec">${I.search}<input class="inp" id="pq" type="search" placeholder="Search products" value="${esc(P.q)}"></div>
    <div class="chips" id="pchips"></div><div id="plist"></div>`;
  $('#padd').onclick = () => editProduct(null);
  $('#pbulk').onclick = () => bulkPrices();
  $('#pai').onclick = aiBulkNotes;
  const npf = $('#npf'); if (npf) npf.onclick = () => bulkPrices('noprice');
  $('#pq').oninput = debounce((e) => { P.q = e.target.value.trim(); renderPList(); }, 120);
  renderPChips(); renderPList();
}
function renderPChips() {
  const el = $('#pchips'); if (!el) return;
  const bs = [...new Set(S.products.filter((p) => !P.cat || catOf(p) === P.cat).map((p) => p.brand).filter(Boolean))].sort();
  el.innerHTML = `<div class="seg cats sec">${[['', 'All', S.products.length], ...catsList().map((c) => [c, c, S.products.filter((p) => catOf(p) === c).length])].map(([k, l, n]) => `<button data-c="${esc(k)}" class="${P.cat === k ? 'on' : ''}">${esc(l)} <small>${n}</small></button>`).join('')}</div>
    <div class="chips">${[['', 'All brands'], ...bs.map((b) => [b, b])].map(([k, l]) => `<button class="chip ${P.brand === k ? 'on' : ''}" data-b="${esc(k)}">${esc(l)}</button>`).join('')}</div>`;
  $$('[data-c]', el).forEach((c) => (c.onclick = () => { P.cat = c.dataset.c; P.brand = ''; renderPChips(); renderPList(); }));
  $$('.chip', el).forEach((c) => (c.onclick = () => { P.brand = c.dataset.b; renderPChips(); renderPList(); }));
}
function renderPList() {
  const el = $('#plist'); if (!el) return;
  const list = S.products.filter((p) => (!P.cat || catOf(p) === P.cat) && (!P.brand || p.brand === P.brand) && matches(p, P.q));
  if (!list.length) { el.innerHTML = `<div class="empty">${I.prod}<div>No products.</div></div>`; return; }
  el.innerHTML = `<div class="list">${list.map((p) => `<div class="li click" data-id="${p.id}"><div class="grow"><b>${esc(p.name)}</b>
    ${p.active ? '' : ' <span class="tag">Hidden</span>'}${p.ai ? ' <span class="tag warn">AI · check</span>' : ''}
    <div class="small mute">${esc([catOf(p), p.brand, p.inspired && 'inspired by ' + p.inspired].filter(Boolean).join(' · '))}</div>
    <div class="small">${hasPrice(p) ? sizeSort(p.sizes).map((s) => `${s.ml} ml ${s.price > 0 ? inr(s.price) : '—'}`).join(' · ') : '<span class="np-t">Price not set</span>'}</div></div>
    <span class="mute">${I.edit}</span></div>`).join('')}</div>`;
  $$('.li', el).forEach((r) => (r.onclick = () => editProduct(S.products.find((p) => p.id === r.dataset.id))));
}
function sizesEditor(sizes) {
  const rows = (sizes.length ? sizes : S.set.sizes.map((ml) => ({ ml, price: 0 })));
  return `<div id="szed">${rows.map((s) => szRow(s)).join('')}</div><button class="btn sm" type="button" id="szadd">${I.plus} Add size</button>`;
}
const szRow = (s) => `<div class="row szr" style="margin-bottom:8px"><input class="inp" style="width:96px" type="number" inputmode="decimal" min="0" data-k="ml" value="${s.ml || ''}" placeholder="ml" aria-label="Size ml"><span class="mute">ml</span>
  <input class="inp grow" type="number" inputmode="decimal" min="0" data-k="price" value="${s.price > 0 ? s.price : ''}" placeholder="Price ₹ (blank = not set)" aria-label="Price"><button class="ibtn" type="button" data-rm aria-label="Remove size">${I.x}</button></div>`;
function bindSizes(root) {
  $('#szadd', root).onclick = () => $('#szed', root).insertAdjacentHTML('beforeend', szRow({ ml: '', price: 0 }));
  $('#szed', root).addEventListener('click', (e) => { const b = e.target.closest('[data-rm]'); if (b) b.closest('.szr').remove(); });
}
function readSizes(root) {
  const out = [];
  $$('.szr', root).forEach((r) => { const ml = num($('[data-k=ml]', r).value), price = r2($('[data-k=price]', r).value); if (ml > 0) out.push({ ml, price: Math.max(price, 0) }); });
  const seen = new Set(); return sizeSort(out.filter((s) => !seen.has(s.ml) && seen.add(s.ml)));
}
const PF = [['name', 'Name *'], ['brand', 'Brand / group'], ['category', 'Category'], ['inspired', 'Inspired by (original)'], ['perfumer', 'Perfumer / maker'],
  ['gender', 'Gender'], ['family', 'Fragrance family'], ['top', 'Top notes'], ['heart', 'Heart notes'], ['base', 'Base notes'], ['description', 'Description'], ['best_for', 'Best for'], ['longevity', 'Longevity']];
function editProduct(p) {
  const isNew = !p; p = p || { name: '', sizes: [], active: true, ai: false, category: S.tab === 'products' && P.cat ? P.cat : 'Perfume' };
  const bl = [...new Set(S.products.map((x) => x.brand).filter(Boolean))];
  const s = sheet(isNew ? 'Add product' : 'Edit product', `<form id="pf">
    <div class="err hidden" id="pferr"></div>
    ${PF.slice(0, 5).map(([k, l]) => k === 'category' ? `<label class="fld"><span>Category *</span><select class="inp" name="category">${[...new Set([...catsList(), catOf(p)])].map((c) => `<option ${catOf(p) === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></label>` : `<label class="fld"><span>${l}</span><input class="inp" name="${k}" value="${esc(p[k] || '')}" ${k === 'brand' ? 'list="brl"' : ''} ${k === 'name' ? 'required' : ''}></label>`).join('')}
    <datalist id="brl">${bl.map((b) => `<option value="${esc(b)}">`).join('')}</datalist>
    <h3>Sizes and prices</h3>${sizesEditor(sizeSort(p.sizes))}
    ${isNew ? '' : `<div class="fld" style="margin-top:12px"><span>Apply these sizes &amp; prices to</span><div class="row wrap">
      <button class="btn sm" type="button" data-ap="all">All</button><button class="btn sm" type="button" data-ap="brand">Same brand</button>
      <button class="btn sm" type="button" data-ap="category">Same category</button><button class="btn sm" type="button" data-ap="noprice">Products without price</button></div></div>`}
    <h3 class="row"><span class="grow">Notes</span><button class="btn sm" type="button" id="pfai">${I.ai} Fill with AI</button></h3>
    <label class="fld"><span>Gender</span><select class="inp" name="gender">${['', 'Men', 'Women', 'Unisex'].map((g) => `<option ${p.gender === g ? 'selected' : ''} value="${g}">${g || '—'}</option>`).join('')}</select></label>
    ${PF.slice(6).map(([k, l]) => k === 'description' ? `<label class="fld"><span>${l}</span><textarea class="inp" name="${k}">${esc(p[k] || '')}</textarea></label>` : `<label class="fld"><span>${l}</span><input class="inp" name="${k}" value="${esc(p[k] || '')}"></label>`).join('')}
    <label class="switch"><input type="checkbox" name="active" ${p.active ? 'checked' : ''}><span>Show in billing</span></label>
    <label class="switch"><input type="checkbox" name="ai" ${p.ai ? 'checked' : ''}><span>AI-written notes · please check</span></label>
    <div class="row" style="margin-top:14px">${isNew ? '' : `<button class="btn dan" type="button" id="pfdel">${I.trash} Delete</button>`}<button class="btn pri grow" type="submit">${I.check} Save</button></div>
  </form>`);
  const f = $('#pf', s.el);
  bindSizes(f);
  const read = () => {
    const o = {}; PF.forEach(([k]) => { const el = f.elements[k]; o[k] = el ? (el.value.trim() || null) : null; });
    o.name = (o.name || '').replace(/\s+/g, ' ').trim(); o.sizes = readSizes(f); o.active = f.elements.active.checked; o.ai = f.elements.ai.checked; return o;
  };
  const fail = (m) => { const e = $('#pferr', f); e.textContent = m; e.classList.remove('hidden'); e.scrollIntoView({ block: 'center' }); };
  f.onsubmit = async (e) => {
    e.preventDefault();
    const o = read(); if (!o.name) return fail('Name is required.');
    const q = isNew ? S.sb.from('products').insert(o) : S.sb.from('products').update(o).eq('id', p.id);
    const { data, error } = await q.select().single();
    if (error) return fail(/duplicate|unique/i.test(error.message) ? 'A product with this name already exists.' : errMsg(error));
    upsertLocal(data); s.close(); toast(isNew ? 'Product added' : 'Product saved'); refreshProductViews();
  };
  const del = $('#pfdel', f);
  if (del) del.onclick = async () => {
    if (!(await ask(`Delete “${p.name}”? Old bills keep their copy of it.`, 'Delete', true))) return;
    const { error } = await S.sb.from('products').delete().eq('id', p.id);
    if (error) return fail(errMsg(error));
    S.products = S.products.filter((x) => x.id !== p.id); s.close(); toast('Product deleted'); refreshProductViews();
  };
  $$('[data-ap]', f).forEach((b) => (b.onclick = async () => {
    const sizes = readSizes(f), k = b.dataset.ap; if (!sizes.length) return fail('Add at least one size first.');
    const cur = read();
    const targets = S.products.filter((x) => x.id !== p.id && (k === 'all' || (k === 'brand' && x.brand === cur.brand) || (k === 'category' && x.category === cur.category) || (k === 'noprice' && !hasPrice(x))));
    await applySizes(targets, sizes, { all: 'all products', brand: `brand “${cur.brand || '—'}”`, category: `category “${cur.category || '—'}”`, noprice: 'products without price' }[k]);
  }));
  $('#pfai', f).onclick = async (e) => {
    const btn = e.currentTarget; const cur = read(); if (!cur.name) return fail('Type the name first.');
    btn.disabled = true; btn.innerHTML = '<span class="spin"></span> Writing…';
    try {
      const n = await aiNotes(cur);
      const map = { family: n.family, gender: n.gender, top: n.top, heart: n.heart, base: n.base, description: n.desc, best_for: n.bestFor, longevity: n.longevity };
      Object.entries(map).forEach(([k, val]) => { if (val && f.elements[k]) f.elements[k].value = val; });
      f.elements.ai.checked = true;
      toast(n.confidence === 'known' ? 'Notes filled. Please check them.' : 'Notes guessed by AI (not sure). Please check them.');
    } catch (err) { fail(errMsg(err)); }
    btn.disabled = false; btn.innerHTML = `${I.ai} Fill with AI`;
  };
}
async function applySizes(targets, sizes, label) {
  if (!targets.length) return toast('No products match.', { err: true });
  const txt = sizes.map((s) => `${s.ml} ml ${s.price > 0 ? inr(s.price) : 'not set'}`).join(', ');
  if (!(await ask(`Set ${txt} for ${targets.length} product${targets.length === 1 ? '' : 's'} (${label})?`, 'Apply'))) return false;
  const ids = targets.map((t) => t.id);
  for (let i = 0; i < ids.length; i += 100) {
    const { error } = await S.sb.from('products').update({ sizes }).in('id', ids.slice(i, i + 100));
    if (error) { toast(errMsg(error), { err: true }); return false; }
  }
  S.products.forEach((p) => { if (ids.includes(p.id)) p.sizes = sizes; });
  toast(`Prices set for ${ids.length} product${ids.length === 1 ? '' : 's'}`); refreshProductViews();
  return true;
}
function bulkPrices(preset) {
  const bs = [...new Set(S.products.map((p) => p.brand).filter(Boolean))].sort();
  const cs = [...new Set(S.products.map((p) => p.category).filter(Boolean))].sort();
  const s = sheet('Set prices for many products', `
    <label class="fld"><span>Which products</span><select class="inp" id="bt">
      <option value="noprice">Products without price (${S.products.filter((p) => !hasPrice(p)).length})</option>
      <option value="all">All products (${S.products.length})</option>
      ${bs.map((b) => `<option value="b:${esc(b)}">Brand: ${esc(b)} (${S.products.filter((p) => p.brand === b).length})</option>`).join('')}
      ${cs.map((c) => `<option value="c:${esc(c)}">Category: ${esc(c)} (${S.products.filter((p) => p.category === c).length})</option>`).join('')}
    </select></label>
    <h3>Sizes and prices</h3>${sizesEditor([])}
    <button class="btn pri block" id="bgo" style="margin-top:14px">${I.check} Apply</button>`);
  if (preset) $('#bt', s.el).value = preset;
  bindSizes(s.el);
  $('#bgo', s.el).onclick = async () => {
    const t = $('#bt', s.el).value, sizes = readSizes(s.el);
    if (!sizes.length) return toast('Add at least one size.', { err: true });
    const targets = S.products.filter((p) => t === 'all' || (t === 'noprice' && !hasPrice(p)) || (t.startsWith('b:') && p.brand === t.slice(2)) || (t.startsWith('c:') && p.category === t.slice(2)));
    const label = $('#bt', s.el).selectedOptions[0].textContent;
    if (await applySizes(targets, sizes, label)) s.close();
  };
}
function upsertLocal(p) { const i = S.products.findIndex((x) => x.id === p.id); if (i >= 0) S.products[i] = p; else S.products.push(p); S.products.sort((a, b) => a.name.localeCompare(b.name)); }
function refreshProductViews() {
  if (S.tab === 'products') { const y = window.scrollY; go('products'); window.scrollTo(0, y); }
  if (S.tab === 'bill') { renderCats(); renderChips(); renderGrid(); }
}

// ------------------------------------------------------------------ REPORTS (admin)
function rangeFor(preset) {
  const now = new Date(), t0 = startOfDay();
  if (preset === 'today') return [t0, null];
  if (preset === 'yesterday') { const y = new Date(t0); y.setDate(y.getDate() - 1); return [y, t0]; }
  if (preset === '7d') { const d = new Date(t0); d.setDate(d.getDate() - 6); return [d, null]; }
  if (preset === 'month') return [new Date(now.getFullYear(), now.getMonth(), 1), null];
  if (preset === 'custom') {
    const f = S.rep.from ? startOfDay(new Date(S.rep.from + 'T00:00')) : null;
    let t = S.rep.to ? startOfDay(new Date(S.rep.to + 'T00:00')) : null; if (t) t.setDate(t.getDate() + 1);
    return [f, t];
  }
  return [null, null];
}
function viewReports(v) {
  const R = S.rep;
  v.innerHTML = `<h2>Reports</h2>
    <div class="chips" id="rp">${[['today', 'Today'], ['yesterday', 'Yesterday'], ['7d', 'Last 7 days'], ['month', 'This month'], ['all', 'All'], ['custom', 'Dates…']].map(([k, l]) => `<button class="chip ${R.preset === k ? 'on' : ''}" data-p="${k}">${l}</button>`).join('')}</div>
    <div class="row sec ${R.preset === 'custom' ? '' : 'hidden'}" id="rc"><label class="fld grow"><span>From</span><input class="inp" type="date" id="rf" value="${R.from}"></label><label class="fld grow"><span>To</span><input class="inp" type="date" id="rt" value="${R.to}"></label></div>
    <div id="rout"><div class="empty"><div class="spin" style="margin:auto"></div></div></div>`;
  $$('#rp .chip').forEach((c) => (c.onclick = () => { R.preset = c.dataset.p; go('reports'); }));
  const ch = () => { R.from = $('#rf').value; R.to = $('#rt').value; runReport(); };
  $('#rf').onchange = ch; $('#rt').onchange = ch;
  runReport();
}
async function fetchBills(from, to) {
  const all = []; let off = 0;
  for (;;) {
    let q = S.sb.from('bills').select('*').order('created_at', { ascending: true }).range(off, off + 999);
    if (from) q = q.gte('created_at', from.toISOString());
    if (to) q = q.lt('created_at', to.toISOString());
    const { data, error } = await q; if (error) throw error;
    all.push(...data); if (data.length < 1000) break; off += 1000;
  }
  return all;
}
function bars(title, map, fmt, limit = 10) {
  const e = Object.entries(map).sort((a, b) => b[1] - a[1]).slice(0, limit); const max = e.length ? e[0][1] : 1;
  return `<div class="card pad sec"><h3 style="margin-top:0">${title}</h3>${e.length ? `<div class="bars">${e.map(([k, val]) => `<div class="b"><div class="l"><span>${esc(k)}</span><span><b>${fmt(val)}</b></span></div><div class="t"><i style="width:${Math.max(2, val / max * 100)}%"></i></div></div>`).join('')}</div>` : '<p class="mute small">No data</p>'}</div>`;
}
let repSeq = 0;
async function runReport() {
  if (!$('#rout')) return;
  const seq = ++repSeq;
  let bills; const [from, to] = rangeFor(S.rep.preset);
  try { bills = await fetchBills(from, to); } catch (e) { if (seq === repSeq && $('#rout')) $('#rout').innerHTML = `<div class="err">${esc(errMsg(e))}</div>`; return; }
  const out = $('#rout'); if (seq !== repSeq || !out) return;
  const sum = (f) => r2(bills.reduce((a, b) => a + f(b), 0));
  const sales = sum((b) => num(b.total)), n = bills.length, items = sum((b) => b.items.reduce((a, i) => a + num(i.qty), 0));
  const uns = sum((b) => (b.status === 'unsettled' ? num(b.total) : 0)), disc = sum((b) => num(b.disc));
  const top = {}, pay = {}, size = {}, staff = {}, cat = {}, catQ = {};
  bills.forEach((b) => {
    const f = num(b.sub) > 0 ? (num(b.sub) - num(b.disc)) / num(b.sub) : 1; // spread the bill discount over its lines
    b.items.forEach((i) => { const c = itemCat(i), amt = num(i.qty) * num(i.price); cat[c] = (cat[c] || 0) + amt * f; catQ[c] = (catQ[c] || 0) + num(i.qty);
      top[i.name] = (top[i.name] || 0) + amt; size[i.ml + ' ml'] = (size[i.ml + ' ml'] || 0) + num(i.qty); });
    pay[b.pay || '—'] = (pay[b.pay || '—'] || 0) + num(b.total);
    staff[b.cashier_name || '—'] = (staff[b.cashier_name || '—'] || 0) + num(b.total);
  });
  out.innerHTML = `<div class="kpis sec">
    ${[['Sales', inr(sales)], ['Bills', n], ['Items sold', items], ['Average bill', inr(n ? sales / n : 0)], ['Unsettled', inr(uns)], ['Discount given', inr(disc)]].map(([k, val]) => `<div class="card kpi"><small>${k}</small><b>${val}</b></div>`).join('')}</div>
    <div class="card pad sec"><h3 style="margin-top:0">Sales by category</h3><div class="kpis">${catsList().map((c) => `<div class="card kpi"><small>${esc(c)}</small><b>${inr(cat[c] || 0)}</b><small>${catQ[c] || 0} pcs</small></div>`).join('')}</div>
    <p class="small mute" style="margin:8px 0 0">Category sales are after discount, before GST.</p></div>
    ${bars('Top products', top, inr)}${bars('Payment modes', pay, inr)}${bars('Sizes sold', size, (x) => x + ' pcs')}${bars('By staff', staff, inr)}
    <button class="btn block" id="csv" ${n ? '' : 'disabled'}>${I.dl} Download CSV</button>`;
  $('#csv').onclick = () => {
    const rows = [['Bill no', 'Date', 'Time', 'Staff', 'Customer', 'Phone', 'WhatsApp', 'Payment', 'Status', 'Category', 'Product', 'Size ml', 'Qty', 'Price', 'Line total', 'Bill subtotal', 'Bill discount', 'Bill GST', 'Bill total']];
    bills.forEach((b) => { const d = new Date(b.created_at); b.items.forEach((i) => rows.push([b.no, d.toLocaleDateString('en-CA'), d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }), b.cashier_name, b.cust, b.phone, b.wa, b.pay, b.status, itemCat(i), i.name, i.ml, i.qty, i.price, r2(i.qty * i.price), b.sub, b.disc, b.gst, b.total])); });
    const csv = rows.map((r) => r.map((c) => { const s = String(c ?? ''); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; }).join(',')).join('\n');
    download(`roza-sales-${S.rep.preset}-${new Date().toISOString().slice(0, 10)}.csv`, '﻿' + csv, 'text/csv');
  };
}
function download(name, text, type) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

// ------------------------------------------------------------------ SETTINGS (admin)
function viewSettings(v) {
  const s = S.set;
  const fld = (k, l, extra = '') => `<label class="fld"><span>${l}</span><input class="inp" name="${k}" value="${esc(Array.isArray(s[k]) ? s[k].join(', ') : s[k] ?? '')}" ${extra}></label>`;
  v.innerHTML = `<h2>Settings</h2><form id="sf">
    <div class="card pad sec"><h3 style="margin-top:0">Shop details (printed on the bill)</h3>
      ${fld('shop', 'Shop name')}${fld('addr', 'Address')}${fld('phone', 'Phone')}${fld('waapp', 'Shop WhatsApp number (shown on bill)')}${fld('gstin', 'GSTIN (optional)')}</div>
    <div class="card pad sec"><h3 style="margin-top:0">Billing</h3>
      <div class="row"><div class="grow">${fld('gst', 'GST %', 'type="number" min="0" max="28" step="0.01" inputmode="decimal"')}</div><div class="grow">${fld('prefix', 'Bill number prefix')}</div></div>
      ${fld('cats', 'Product categories (comma separated)')}${fld('sizes', 'Default sizes (ml, comma separated)')}${fld('pays', 'Payment modes (comma separated)')}
      <div class="row"><div style="width:110px">${fld('cc', 'Country code', 'inputmode="numeric"')}</div><div class="grow">${fld('footer', 'Bill footer note')}</div></div>
      <label class="switch"><input type="checkbox" name="cashierPrice" ${s.cashierPrice ? 'checked' : ''}><span>Shop login can change price and discount</span></label></div>
    <div class="card pad sec"><h3 style="margin-top:0">Notifications on this phone</h3>
      <label class="switch"><input type="checkbox" id="pushsw"><span>Bill notifications <small class="mute" id="pushst"></small></span></label>
      <label class="switch"><input type="checkbox" id="soundsw" ${ls.get('rz_sound', true) ? 'checked' : ''}><span>Sound for new bills</span></label>
      <button class="btn sm" type="button" id="pushtest">${I.bell} Send test notification</button>
      <p class="small mute">For reliable alerts: install the app to the home screen. Android: Chrome → Settings → Apps → Chrome → Battery → Unrestricted. iPhone: works only from the home-screen app (iOS 16.4+).</p></div>
    <div class="card pad sec"><h3 style="margin-top:0">AI assistant (Google Gemini)</h3>
      <label class="fld"><span>Gemini API key</span><input class="inp" name="gkey" type="password" autocomplete="off" value="${esc(s.gkey)}" placeholder="From aistudio.google.com"></label>
      <div class="row" style="align-items:flex-end"><label class="fld grow"><span>Model</span><select class="inp" name="gmodel" id="gmodel"><option>${esc(s.gmodel || DEFAULTS.gmodel)}</option></select></label><button class="btn sm" type="button" id="gload" style="margin-bottom:12px">${I.refresh} Load list</button></div>
      <label class="fld"><span>Master prompt</span><textarea class="inp" name="gprompt" rows="8" style="min-height:180px">${esc(s.gprompt || window.DEFAULT_AI_PROMPT || '')}</textarea></label>
      <div class="row wrap"><button class="btn sm" type="button" id="greset">Reset to default</button><button class="btn sm gold" type="button" id="gtest">${I.ai} Save &amp; test AI</button></div>
      <div class="small" id="gout" style="margin-top:8px"></div></div>
    <div class="card pad sec"><h3 style="margin-top:0">Logins</h3><div id="logins" class="list"><div class="li mute">Loading…</div></div>
      <p class="small mute">Add a login in Supabase → Authentication → Users → Add user. Use an email like shopbilling@${LOGIN_DOMAIN}; then the username on the sign-in screen is just “shopbilling”. New logins start as Shop. Use <b>Password</b> to set a new password for any login.</p></div>
    <div class="card pad sec"><h3 style="margin-top:0">Backup</h3><button class="btn" type="button" id="bk">${I.dl} Download backup (JSON)</button></div>
    <div class="err hidden" id="sferr"></div>
    <div class="row sec"><button class="btn" type="button" id="so">${I.out} Sign out</button><button class="btn pri grow" type="submit">${I.check} Save settings</button></div>
  </form>`;
  const f = $('#sf');
  f.onsubmit = async (e) => { e.preventDefault(); if (await saveSettings(f)) toast('Settings saved'); };
  $('#so').onclick = async () => { if (await ask('Sign out from this phone?', 'Sign out')) signOut(); };
  $('#greset').onclick = () => { f.elements.gprompt.value = window.DEFAULT_AI_PROMPT || ''; toast('Default prompt restored — press Save'); };
  $('#gload').onclick = async (e) => {
    const btn = e.currentTarget;
    const key = f.elements.gkey.value.trim(); if (!key) return toast('Enter the Gemini key first', { err: true });
    btn.disabled = true;
    try {
      const r = await fetch(`${GEMINI}/models?pageSize=200`, { headers: { 'x-goog-api-key': key } });
      const j = await r.json(); if (!r.ok) throw new Error((j.error && j.error.message) || 'Could not load models');
      const names = j.models.filter((m) => (m.supportedGenerationMethods || []).includes('generateContent')).map((m) => m.name.replace(/^models\//, ''));
      const cur = f.elements.gmodel.value; const all = [...new Set(['gemini-flash-latest', ...names])];
      f.elements.gmodel.innerHTML = all.map((n) => `<option ${n === cur ? 'selected' : ''}>${esc(n)}</option>`).join('');
      toast(`${names.length} models loaded`);
    } catch (err) { toast(errMsg(err), { err: true }); }
    btn.disabled = false;
  };
  $('#gtest').onclick = async () => {
    const out = $('#gout'); out.textContent = 'Testing…';
    if (!(await saveSettings(f))) { out.textContent = ''; return; }
    try { const t = await gemini([{ role: 'user', text: 'Say hello to the Roza Perfumes team in one short Hinglish line.' }], 'You are a helpful assistant.'); out.innerHTML = `<span class="tag ok">AI works</span> ${esc(t)}`; }
    catch (err) { out.innerHTML = `<span class="tag rose">Failed</span> ${esc(errMsg(err))}`; }
  };
  $('#bk').onclick = backup;
  $('#soundsw').onchange = (e) => ls.set('rz_sound', e.target.checked);
  pushUi(); loadLogins();
}
async function saveSettings(f) {
  const E = f.elements, list = (x) => x.split(',').map((y) => y.trim()).filter(Boolean);
  const data = {
    ...S.set, shop: E.shop.value.trim() || APP_NAME, addr: E.addr.value.trim(), phone: E.phone.value.trim(), waapp: E.waapp.value.trim(), gstin: E.gstin.value.trim().toUpperCase(),
    gst: Math.min(Math.max(num(E.gst.value), 0), 100), prefix: E.prefix.value.trim(), sizes: list(E.sizes.value).map(Number).filter((x) => x > 0),
    pays: list(E.pays.value), cats: list(E.cats.value), cc: E.cc.value.replace(/\D/g, ''), footer: E.footer.value.trim(), cashierPrice: E.cashierPrice.checked,
    gkey: E.gkey.value.trim(), gmodel: E.gmodel.value || DEFAULTS.gmodel,
    gprompt: E.gprompt.value.trim() === (window.DEFAULT_AI_PROMPT || '').trim() ? '' : E.gprompt.value
  };
  if (!data.pays.length) data.pays = DEFAULTS.pays;
  if (!data.sizes.length) data.sizes = DEFAULTS.sizes;
  if (!data.cats.length) data.cats = DEFAULTS.cats;
  const { error } = await S.sb.from('settings').update({ data }).eq('id', 1);
  const er = $('#sferr');
  if (error) { if (er) { er.textContent = errMsg(error); er.classList.remove('hidden'); } toast(errMsg(error), { err: true }); return false; }
  if (er) er.classList.add('hidden');
  S.set = data; $('.brand b').textContent = data.shop; return true;
}
async function loadLogins() {
  const el = $('#logins'); if (!el) return;
  const { data, error } = await S.sb.from('profiles').select('*').order('created_at');
  if (!$('#logins')) return;
  if (error) { el.innerHTML = `<div class="li err">${esc(errMsg(error))}</div>`; return; }
  el.innerHTML = data.map((p) => `<div class="li" style="flex-wrap:wrap"><div class="grow" style="flex:1 1 100%;min-width:0"><input class="inp" data-name="${p.id}" value="${esc(p.name || '')}" aria-label="Name" style="min-height:40px"><div class="small mute">${esc(p.email)}</div></div>
    <select class="inp grow" style="min-width:0" data-role="${p.id}" ${p.id === S.user.id ? 'disabled' : ''}><option value="cashier" ${p.role === 'cashier' ? 'selected' : ''}>Shop</option><option value="admin" ${p.role === 'admin' ? 'selected' : ''}>Owner</option></select>
    <button class="btn sm" type="button" data-pw="${p.id}">${I.edit} Password</button></div>`).join('');
  $$('[data-pw]', el).forEach((b) => (b.onclick = () => { const p = data.find((x) => x.id === b.dataset.pw); if (p) changePassword(p); }));
  $$('[data-role]', el).forEach((s) => (s.onchange = async () => {
    const { error: e } = await S.sb.from('profiles').update({ role: s.value }).eq('id', s.dataset.role);
    toast(e ? errMsg(e) : 'Role changed', { err: !!e });
  }));
  $$('[data-name]', el).forEach((i) => (i.onchange = async () => {
    const { error: e } = await S.sb.from('profiles').update({ name: i.value.trim() }).eq('id', i.dataset.name);
    toast(e ? errMsg(e) : 'Name saved', { err: !!e });
  }));
}
// Owner sets a new password for any login (their own too). The set-password Edge Function
// checks on the server that the caller is the owner, then changes it with the server key.
const pwUrl = () => S.cfg.url.replace(/\/+$/, '') + '/functions/v1/set-password';
function changePassword(p) {
  const self = p.id === S.user.id;
  const who = p.name || p.email;
  const s = sheet(`Password: ${who}`, `<form id="pwf" autocomplete="off">
    <p class="small mute" style="margin-top:0">${esc(p.email)} · ${p.role === 'admin' ? 'Owner' : 'Shop'}${self ? ' · this is you' : ''}</p>
    <label class="fld"><span>New password</span><input class="inp" id="pw1" type="password" autocomplete="new-password" minlength="8" maxlength="72" required></label>
    <label class="fld"><span>Type it again</span><input class="inp" id="pw2" type="password" autocomplete="new-password" minlength="8" maxlength="72" required></label>
    <label class="switch"><input type="checkbox" id="pwshow"><span>Show password</span></label>
    <label class="switch"><input type="checkbox" id="pwout" checked><span>${self ? 'Sign me out on my other devices' : 'Sign this login out on all devices'}</span></label>
    <p class="small mute">At least 8 characters. ${self ? 'You stay signed in on this device.' : 'Tell the new password to whoever uses this login.'}</p>
    <div class="err hidden" id="pwerr" role="alert"></div>
    <button class="btn pri" style="width:100%" type="submit" id="pwgo">${I.check} Change password</button></form>`);
  const f = $('#pwf', s.el), err = $('#pwerr', s.el), go = $('#pwgo', s.el);
  const show = (m) => { err.textContent = m; err.classList.remove('hidden'); };
  $('#pwshow', s.el).onchange = (e) => { $$('#pw1,#pw2', s.el).forEach((i) => (i.type = e.target.checked ? 'text' : 'password')); };
  setTimeout(() => $('#pw1', s.el).focus(), 50);
  f.onsubmit = async (e) => {
    e.preventDefault(); err.classList.add('hidden');
    const a = $('#pw1', s.el).value, b = $('#pw2', s.el).value;
    if (a.length < 8) return show('The password must have at least 8 characters.');
    if (a !== b) return show('The two passwords are not the same.');
    if (a.trim() !== a) return show('The password cannot start or end with a space.');
    go.disabled = true; go.textContent = 'Changing…';
    try {
      const { data } = await S.sb.auth.getSession();
      const r = await fetch(pwUrl(), { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: S.cfg.key, Authorization: 'Bearer ' + (data.session && data.session.access_token) },
        body: JSON.stringify({ user_id: p.id, password: a, signout: $('#pwout', s.el).checked }) });
      let out = {}; try { out = await r.json(); } catch (_) { /* not JSON */ }
      if (r.status === 404 && !out.error) throw new Error('The password service is not set up yet (set-password function missing in Supabase).');
      if (!r.ok || !out.ok) throw new Error(out.error || `Could not change the password (error ${r.status}).`);
      s.close();
      toast(`Password changed for ${who}` + (out.signedOut ? ` · signed out on ${out.signedOut} device${out.signedOut > 1 ? 's' : ''}` : '') + (out.warning ? ` · ${out.warning}` : ''), { err: !!out.warning });
    } catch (x) {
      show(x instanceof TypeError ? 'No internet connection. Try again.' : errMsg(x));
      go.disabled = false; go.innerHTML = `${I.check} Change password`;
    }
  };
}
async function backup() {
  try {
    const [st, pr, bills, pf] = await Promise.all([S.sb.from('settings').select('*'), S.sb.from('products').select('*').order('name'), fetchBills(null, null), S.sb.from('profiles').select('*')]);
    const data = { app: 'roza-billing', made: new Date().toISOString(), settings: st.data, products: pr.data, bills, profiles: pf.data };
    download(`roza-backup-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(data, null, 1), 'application/json');
  } catch (e) { toast(errMsg(e), { err: true }); }
}

// ------------------------------------------------------------------ LIVE UPDATES + BELL
function live() {
  if (S.channel) S.sb.removeChannel(S.channel);
  const reloadProducts = debounce(async () => { try { await loadProducts(); refreshProductViews(); } catch (_) { /* offline */ } }, 400);
  S.channel = S.sb.channel('rz-live')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'bills' }, (p) => {
      if (p.eventType === 'INSERT' && S.isAdmin && p.new && p.new.created_by !== S.user.id) {
        const b = p.new;
        const msg = `New bill ${b.no} · ${inr(b.total)} — ${[b.cashier_name || 'Shop', b.cust].filter(Boolean).join(' · ')}`;
        toast(msg, { onClick: () => openBill(b.id), ms: 6000 });
        chime();
      }
      if (S.isAdmin) refreshCounters();
      if (S.tab === 'history') loadHistory(true);
    })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'products' }, reloadProducts)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'settings' }, (p) => {
      if (p.new && p.new.data) {
        const lockBefore = locked();
        S.set = { ...DEFAULTS, ...p.new.data };
        if (S.tab === 'bill' && lockBefore !== locked()) go('bill');
      }
    })
    .subscribe();
}
async function refreshCounters() {
  if (!S.isAdmin) return;
  const [u, t] = await Promise.all([
    S.sb.from('bills').select('id', { count: 'exact', head: true }).eq('admin_seen', false),
    S.sb.from('bills').select('total').gte('created_at', startOfDay().toISOString()).limit(10000)
  ]);
  if (!u.error) S.unseen = u.count || 0;
  if (!t.error) S.today = r2(t.data.reduce((a, b) => a + num(b.total), 0));
  const bc = $('#bcount'); if (bc) { bc.textContent = S.unseen > 99 ? '99+' : S.unseen; bc.classList.toggle('hidden', !S.unseen); }
  const td = $('#today'); if (td) td.innerHTML = `<small>Today</small>${inr(S.today)}`;
}
async function openBell() {
  const s = sheet('New bills', '<div id="bl"><div class="empty"><div class="spin" style="margin:auto"></div></div></div>');
  const { data, error } = await S.sb.from('bills').select('*').eq('admin_seen', false).order('created_at', { ascending: false }).limit(100);
  const el = $('#bl', s.el); if (!el) return;
  if (error) { el.innerHTML = `<div class="err">${esc(errMsg(error))}</div>`; return; }
  if (!data.length) { el.innerHTML = `<div class="empty">${I.bell}<div>No new bills. All caught up.</div></div>`; return; }
  el.innerHTML = `<div class="list sec">${data.map((b) => `<div class="bl new" data-id="${b.id}"><div class="grow"><b>${esc(b.no)}</b><div class="small mute">${fmtDate(b.created_at)} · ${esc(b.cashier_name || '')}${b.cust ? ' · ' + esc(b.cust) : ''}</div></div><div class="amt">${inr(b.total)}</div></div>`).join('')}</div>
    <button class="btn pri block" id="allseen">${I.check} Mark all seen</button>`;
  $$('.bl', el).forEach((r) => (r.onclick = () => { s.close(); openBill(data.find((b) => b.id === r.dataset.id)); }));
  $('#allseen', el).onclick = async () => {
    const { error: e } = await S.sb.from('bills').update({ admin_seen: true }).eq('admin_seen', false);
    if (e) return toast(errMsg(e), { err: true });
    s.close(); toast('All bills marked seen'); refreshCounters(); if (S.tab === 'history') loadHistory(true);
  };
}

// ------------------------------------------------------------------ PUSH
const pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const pushUrl = () => S.set.pushUrl || (S.cfg.url.replace(/\/+$/, '') + '/functions/v1/bill-push');
async function ensurePushUrl() {
  if (S.set.pushUrl) return;
  const data = { ...S.set, pushUrl: pushUrl() };
  const { error } = await S.sb.from('settings').update({ data }).eq('id', 1);
  if (!error) S.set = data;
}
function b64u(s) { const p = '='.repeat((4 - (s.length % 4)) % 4); const b = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(b, (c) => c.charCodeAt(0)); }
function deviceName() { const u = navigator.userAgent; return (/iPhone|iPad/.test(u) ? 'iPhone' : /Android/.test(u) ? 'Android' : /Mac/.test(u) ? 'Mac' : /Windows/.test(u) ? 'Windows' : 'Device') + ' · ' + (/Edg\//.test(u) ? 'Edge' : /Chrome\//.test(u) ? 'Chrome' : /Safari\//.test(u) ? 'Safari' : /Firefox\//.test(u) ? 'Firefox' : 'Browser'); }
async function subscribePush(test) {
  const reg = await navigator.serviceWorker.ready;
  const r = await fetch(pushUrl(), { headers: { apikey: S.cfg.key } });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.publicKey) throw new Error('Push service is not set up yet (bill-push function).');
  const key = b64u(j.publicKey);
  let sub = await reg.pushManager.getSubscription();
  if (sub) {
    const cur = sub.options && sub.options.applicationServerKey ? new Uint8Array(sub.options.applicationServerKey) : null;
    if (!cur || cur.length !== key.length || cur.some((x, i) => x !== key[i])) { await sub.unsubscribe(); sub = null; }
  }
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
  const sj = sub.toJSON();
  const { error } = await S.sb.from('push_subs').upsert({ user_id: S.user.id, endpoint: sj.endpoint, subscription: sj, device: deviceName() }, { onConflict: 'endpoint' });
  if (error) throw error;
  S.pushOn = true;
  if (test) await testPush();
}
async function testPush() {
  const { data } = await S.sb.auth.getSession();
  const r = await fetch(pushUrl(), { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: S.cfg.key, Authorization: 'Bearer ' + (data.session && data.session.access_token) }, body: JSON.stringify({ test: true }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || 'Test notification failed');
  toast(j.sent ? 'Test notification sent to this phone' : 'Test sent, but no phone accepted it', { err: !j.sent });
}
async function pushOnLogin() {
  if (!S.isAdmin || !pushSupported()) return;
  if (Notification.permission === 'granted') { try { await subscribePush(false); } catch (_) { /* silent */ } }
  else if (Notification.permission === 'default' && !sessionStorage.getItem('rz_push_later')) {
    const s = sheet('Turn on bill notifications?', `<p>Get a notification on this phone the moment the shop saves a bill — even when the app is closed.</p>
      <div class="row" style="margin-top:14px"><button class="btn grow" id="pl">Later</button><button class="btn pri grow" id="pa">${I.bell} Allow</button></div>`);
    $('#pl', s.el).onclick = () => { sessionStorage.setItem('rz_push_later', '1'); s.close(); };
    $('#pa', s.el).onclick = async () => { s.close(); await enablePush(); };
  }
}
async function enablePush() {
  if (!pushSupported()) { toast('This browser cannot show notifications. Install the app to the home screen first.', { err: true }); return false; }
  try {
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') { toast('Notifications are blocked. Allow them in the browser settings for this site.', { err: true }); return false; }
    await subscribePush(true); return true;
  } catch (e) { toast(errMsg(e), { err: true }); return false; } finally { pushUi(); }
}
async function pushUi() {
  const sw = $('#pushsw'), st = $('#pushst'), tb = $('#pushtest'); if (!sw) return;
  let on = false;
  if (pushSupported() && Notification.permission === 'granted') { try { const reg = await navigator.serviceWorker.getRegistration(); on = !!(reg && await reg.pushManager.getSubscription()); } catch (_) { /* none */ } }
  sw.checked = on; tb.disabled = !on;
  st.textContent = !pushSupported() ? '(not supported here)' : Notification.permission === 'denied' ? '(blocked in browser)' : on ? '(on)' : '(off)';
  sw.onchange = async () => {
    if (sw.checked) { if (!(await enablePush())) sw.checked = false; }
    else {
      try { const reg = await navigator.serviceWorker.getRegistration(); const sub = reg && await reg.pushManager.getSubscription(); if (sub) { await S.sb.from('push_subs').delete().eq('endpoint', sub.endpoint); await sub.unsubscribe(); } S.pushOn = false; toast('Notifications off on this phone'); } catch (e) { toast(errMsg(e), { err: true }); }
      pushUi();
    }
  };
  tb.onclick = async () => { tb.disabled = true; try { await testPush(); } catch (e) { toast(errMsg(e), { err: true }); } tb.disabled = false; };
}

// ------------------------------------------------------------------ AI (Gemini)
async function gemini(msgs, system, gen = {}) {
  const key = S.set.gkey; if (!key) throw new Error('AI is not set up. The owner can add the Gemini key in Settings.');
  const model = (S.set.gmodel || DEFAULTS.gmodel).replace(/^models\//, '');
  const body = { contents: msgs.map((m) => ({ role: m.role === 'user' ? 'user' : 'model', parts: [{ text: m.text }] })), generationConfig: { temperature: 0.7, ...gen } };
  if (system) body.systemInstruction = { parts: [{ text: system }] };
  for (let attempt = 0; ; attempt++) {
    const r = await fetch(`${GEMINI}/models/${encodeURIComponent(model)}:generateContent`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    if (r.status === 429 || r.status === 503) {
      if (attempt >= 4) throw new Error('AI is busy (rate limit). Please wait a minute and try again.');
      const m = /retry in ([\d.]+)s/i.exec((j.error && j.error.message) || ''); await sleep(m ? Math.ceil(+m[1] * 1000) + 500 : 4000 * (attempt + 1)); continue;
    }
    if (!r.ok) throw new Error((j.error && j.error.message) || `AI error ${r.status}`);
    const c = j.candidates && j.candidates[0];
    const t = c && c.content && (c.content.parts || []).map((p) => p.text || '').join('');
    if (!t) throw new Error(c && c.finishReason === 'SAFETY' ? 'The AI declined to answer this.' : 'The AI gave an empty answer. Try again.');
    return t;
  }
}
async function sold30() {
  if (S.sold30 && Date.now() - S.sold30.at < 5 * 60e3) return S.sold30.map;
  const d = new Date(); d.setDate(d.getDate() - 30);
  const map = {};
  try { (await fetchBills(d, null)).forEach((b) => b.items.forEach((i) => { map[i.name] = (map[i.name] || 0) + num(i.qty); })); } catch (_) { /* skip */ }
  S.sold30 = { at: Date.now(), map }; return map;
}
async function storeData() {
  const sold = await sold30();
  const lines = S.products.filter((p) => p.active).map((p) => {
    const sz = sizeSort(p.sizes); const pr = hasPrice(p) ? sz.map((s) => `${s.ml}ml ${s.price > 0 ? '₹' + s.price : 'price not set'}`).join(', ') : 'price not set';
    const f = [`[[${p.name}]]`, catOf(p), p.inspired && `inspired by ${p.inspired}`, p.brand && `group ${p.brand}`, p.perfumer && `maker ${p.perfumer}`, p.gender, p.family && `family ${p.family}`, pr,
      p.top && `top ${p.top}`, p.heart && `heart ${p.heart}`, p.base && `base ${p.base}`, p.description, p.best_for && `best for ${p.best_for}`, p.longevity && `longevity ${p.longevity}`, `sold 30d: ${sold[p.name] || 0}`];
    return '- ' + f.filter(Boolean).join(' | ');
  });
  return `\n\n## LIVE STORE DATA\nShop: ${S.set.shop}\nToday: ${new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}\nCurrency: INR (₹)\nUser: ${S.isAdmin ? 'owner' : 'shop staff'}\nProducts (${lines.length}):\n${lines.join('\n')}`;
}
const QUICK = ['Summer ke liye fresh perfume suggest karo (men)', 'Shaadi ke liye long-lasting oud batao', 'Ladies ke liye sweet floral options', 'Office ke liye light perfume, budget ₹500',
  'Oud + rose layering recipe banao', '12 ml custom blend recipe: vanilla oud', 'Aaj ka WhatsApp offer message likho', 'Last 30 din ke best sellers kaunse hain?'];
function md(t) {
  const inline = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<i>$2</i>')
    .replace(/\[\[(.+?)\]\]/g, (_, n) => { const name = n.replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"'); const p = S.products.find((x) => x.name.toLowerCase() === name.trim().toLowerCase()); return p ? `<button class="pchip" data-pid="${p.id}">${I.plus}${esc(p.name)}</button>` : `<span class="pchip x">${n}</span>`; });
  const out = []; let list = null;
  const close = () => { if (list) { out.push(`</${list}>`); list = null; } };
  t.split('\n').forEach((line) => {
    let m;
    if ((m = /^\s*#{1,4}\s+(.*)/.exec(line))) { close(); out.push(`<h3>${inline(m[1])}</h3>`); }
    else if ((m = /^\s*[-*•]\s+(.*)/.exec(line))) { if (list !== 'ul') { close(); out.push('<ul>'); list = 'ul'; } out.push(`<li>${inline(m[1])}</li>`); }
    else if ((m = /^\s*\d+[.)]\s+(.*)/.exec(line))) { if (list !== 'ol') { close(); out.push('<ol>'); list = 'ol'; } out.push(`<li>${inline(m[1])}</li>`); }
    else if (!line.trim()) close();
    else { close(); out.push(`<p>${inline(line)}</p>`); }
  });
  close(); return out.join('');
}
const plain = (t) => t.replace(/\[\[(.+?)\]\]/g, '$1').replace(/\*\*(.+?)\*\*/g, '*$1*').replace(/^#{1,4}\s+/gm, '');
function viewAI(v) {
  v.innerHTML = `<div class="row"><h2 class="grow">Roza AI</h2><button class="btn sm" id="newchat">${I.plus} New chat</button></div>
    ${S.set.gkey ? '' : `<div class="editing">${I.ai}<span>AI is not set up yet. ${S.isAdmin ? 'Add the Gemini key in Settings.' : 'Ask the owner to add the Gemini key.'}</span></div>`}
    <div class="chat" id="chat"></div>
    <div class="qp" id="qp">${QUICK.map((q) => `<button>${esc(q)}</button>`).join('')}</div>
    <div class="composer"><textarea class="inp grow" id="ain" rows="1" placeholder="Ask anything: suggest, layering, recipe, WhatsApp message…"></textarea><button class="btn pri" id="asend" aria-label="Send" style="min-width:52px">${I.send}</button></div>`;
  $('#newchat').onclick = () => { S.chat = []; ls.set('rz_chat', []); renderChat(); };
  $$('#qp button').forEach((b) => (b.onclick = () => sendAI(b.textContent)));
  const ta = $('#ain');
  ta.oninput = () => { ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight, 140) + 'px'; };
  ta.onkeydown = (e) => { if (e.key === 'Enter' && !e.shiftKey && window.innerWidth > 820) { e.preventDefault(); sendAI(ta.value); } };
  $('#asend').onclick = () => sendAI(ta.value);
  $('#chat').addEventListener('click', async (e) => {
    const c = e.target.closest('.pchip[data-pid]'); if (c) return openProductSheet(S.products.find((p) => p.id === c.dataset.pid));
    const a = e.target.closest('[data-ma]'); if (!a) return;
    const m = S.chat[+a.dataset.i]; if (!m) return;
    if (a.dataset.ma === 'copy') { try { await navigator.clipboard.writeText(plain(m.text)); toast('Copied'); } catch (_) { toast('Could not copy', { err: true }); } }
    else window.open('https://wa.me/?text=' + encodeURIComponent(plain(m.text)), '_blank');
  });
  renderChat();
}
function renderChat() {
  const el = $('#chat'); if (!el) return;
  if (!S.chat.length && !S.aiBusy) { el.innerHTML = `<div class="empty">${I.ai}<div>Ask Roza AI for perfume suggestions, layering, blend recipes, offers or WhatsApp messages. Tap a quick prompt below to start.</div></div>`; return; }
  el.innerHTML = S.chat.map((m, i) => m.role === 'user' ? `<div class="msg u">${esc(m.text)}</div>`
    : `<div class="msg a ${m.err ? 'err' : ''}">${m.err ? esc(m.text) : md(m.text)}${m.err ? '' : `<div class="mact"><button class="btn sm" data-ma="copy" data-i="${i}">${I.copy} Copy</button><button class="btn sm wa" data-ma="wa" data-i="${i}">${I.wa} WhatsApp</button></div>`}</div>`).join('')
    + (S.aiBusy ? '<div class="msg a typing" aria-label="AI is typing"><span></span><span></span><span></span></div>' : '');
  const last = el.lastElementChild; if (last) last.scrollIntoView({ block: 'end', behavior: 'smooth' });
}
async function sendAI(text) {
  text = (text || '').trim(); if (!text || S.aiBusy) return;
  const ta = $('#ain'); if (ta) { ta.value = ''; ta.style.height = ''; }
  S.chat.push({ role: 'user', text }); S.aiBusy = true; renderChat();
  try {
    const sys = (S.set.gprompt || window.DEFAULT_AI_PROMPT || '') + await storeData();
    const hist = S.chat.filter((m) => !m.err).slice(-20);
    const ans = await gemini(hist, sys);
    S.chat.push({ role: 'model', text: ans });
  } catch (e) { S.chat.push({ role: 'model', text: errMsg(e), err: true }); }
  S.aiBusy = false; S.chat = S.chat.slice(-40); ls.set('rz_chat', S.chat); renderChat();
}
const NOTE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    family: { type: 'STRING' }, gender: { type: 'STRING', enum: ['Men', 'Women', 'Unisex'] }, top: { type: 'STRING' }, heart: { type: 'STRING' }, base: { type: 'STRING' },
    desc: { type: 'STRING' }, bestFor: { type: 'STRING' }, longevity: { type: 'STRING' }, confidence: { type: 'STRING', enum: ['known', 'inferred'] }
  },
  required: ['family', 'gender', 'top', 'heart', 'base', 'desc', 'bestFor', 'longevity', 'confidence']
};
async function aiNotes(p) {
  const q = `Write product notes for this ${(p.category || 'Perfume').toLowerCase()} sold at Roza Perfumes.\nName: ${p.name}\n${p.inspired ? 'Inspired by: ' + p.inspired + '\n' : ''}${p.brand ? 'Group: ' + p.brand + '\n' : ''}${p.category ? 'Category: ' + p.category + '\n' : ''}
Rules: if it is inspired by a known perfume, use that perfume's real notes and set confidence "known"; otherwise infer from the name and set confidence "inferred". desc: 1-2 short selling sentences in English, say "inspired by" for designer versions, no medical claims. family e.g. "Woody Aromatic". top/heart/base: comma lists of 2-4 notes. bestFor: seasons/occasions, short. longevity: for this kind of product, e.g. "6-8 hours" (for an essential oil, describe how long the aroma lasts).`;
  const t = await gemini([{ role: 'user', text: q }], 'You are a precise perfume expert. Answer only with JSON that matches the schema.', { temperature: 0.3, responseMimeType: 'application/json', responseSchema: NOTE_SCHEMA });
  return JSON.parse(t);
}
async function aiBulkNotes() {
  const todo = S.products.filter((p) => !p.description);
  if (!todo.length) return toast('Every product already has a description.');
  if (!S.set.gkey) return toast('Add the Gemini key in Settings first.', { err: true });
  if (!(await ask(`Write AI notes for ${todo.length} product${todo.length === 1 ? '' : 's'} without a description? They will be marked “please check”.`, 'Start'))) return;
  let stop = false, done = 0, failed = 0;
  const s = sheet('AI: writing notes', `<p id="abt">Starting…</p><div class="prog"><i id="abp" style="width:0"></i></div><p class="small mute" id="abl"></p><button class="btn dan block" id="abs">Stop</button>`, { onClose: () => { stop = true; } });
  $('#abs', s.el).onclick = () => { stop = true; $('#abs', s.el).disabled = true; $('#abs', s.el).textContent = 'Stopping…'; };
  for (const p of todo) {
    if (stop) break;
    $('#abt', s.el).textContent = `${done + failed + 1} of ${todo.length}: ${p.name}`;
    try {
      const n = await aiNotes(p);
      const upd = { family: n.family || null, gender: n.gender || null, top: n.top || null, heart: n.heart || null, base: n.base || null, description: n.desc || null, best_for: n.bestFor || null, longevity: n.longevity || null, ai: true };
      const { data, error } = await S.sb.from('products').update(upd).eq('id', p.id).select().single();
      if (error) throw error; upsertLocal(data); done++;
    } catch (e) { failed++; $('#abl', s.el).textContent = `${p.name}: ${errMsg(e)}`; if (/not set up/.test(errMsg(e))) break; }
    $('#abp', s.el).style.width = `${(done + failed) / todo.length * 100}%`;
    await sleep(600);
  }
  $('#abt', s.el).textContent = `Done: ${done} written${failed ? `, ${failed} failed` : ''}${stop ? ' (stopped)' : ''}. Please check them.`;
  const b = $('#abs', s.el); b.disabled = false; b.className = 'btn pri block'; b.textContent = 'Close'; b.onclick = s.close;
  refreshProductViews();
}

start();
