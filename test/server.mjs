// Local stand-in for Supabase, for end-to-end tests only:
//   /auth/v1/*        password login against auth.users (test passwords), HS256 JWTs
//   /rest/v1/*        proxied to a local PostgREST (same JWT secret, so RLS applies)
//   /realtime/v1/*    minimal Phoenix websocket that relays LISTEN/NOTIFY changes
//   /functions/v1/bill-push   stub (GET public key, POST test), records calls
//   everything else   the web/ folder, with config.js pointing here
import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { WebSocketServer } from 'ws';

const here = path.dirname(fileURLToPath(import.meta.url));
const WEB = path.join(here, '..', 'web');
const PORT = +(process.env.PORT || 8787);
const PGURL = process.env.PGURL || 'postgres://postgres@localhost:5433/roza';
const SECRET = 'local-test-secret-that-is-at-least-32-chars';
const PGRST_BIN = process.env.POSTGREST || path.join(here, '..', '..', 'postgrest');
const PGRST_PORT = 3011;

const b64u = (b) => Buffer.from(b).toString('base64url');
export function sign(claims) {
  const h = b64u(JSON.stringify({ alg: 'HS256', typ: 'JWT' })), p = b64u(JSON.stringify(claims));
  return `${h}.${p}.${crypto.createHmac('sha256', SECRET).update(`${h}.${p}`).digest('base64url')}`;
}
function verify(t) {
  const [h, p, s] = String(t || '').split('.');
  if (!s || crypto.createHmac('sha256', SECRET).update(`${h}.${p}`).digest('base64url') !== s) return null;
  const c = JSON.parse(Buffer.from(p, 'base64url').toString()); return c.exp > Date.now() / 1000 ? c : null;
}
export const ANON = sign({ role: 'anon', iss: 'test', exp: 9999999999 });

const db = new pg.Pool({ connectionString: PGURL });
export const calls = { push: [] };
const ecdh = crypto.createECDH('prime256v1'); ecdh.generateKeys();
const PUBKEY = ecdh.getPublicKey().toString('base64url');

// ---------------------------------------------------------------- PostgREST
fs.writeFileSync(path.join(here, 'out-pgrst.conf'), `db-uri = "${PGURL.replace('postgres@', 'authenticator:test@')}"
db-schemas = "public"
db-anon-role = "anon"
jwt-secret = "${SECRET}"
server-port = ${PGRST_PORT}
db-pool = 5
`);
const pgrst = spawn(PGRST_BIN, [path.join(here, 'out-pgrst.conf')], { stdio: ['ignore', 'pipe', 'pipe'] });
pgrst.stderr.on('data', (d) => process.env.DEBUG && process.stderr.write('[pgrst] ' + d));
pgrst.stdout.on('data', (d) => process.env.DEBUG && process.stdout.write('[pgrst] ' + d));
process.on('exit', () => pgrst.kill());

// ---------------------------------------------------------------- realtime via LISTEN/NOTIFY
await db.query(`
create or replace function public._rt_notify() returns trigger language plpgsql as $$
begin
  perform pg_notify('rt', json_build_object('table', tg_table_name, 'type', tg_op,
    'record', case when tg_op <> 'DELETE' then row_to_json(new) end,
    'old', case when tg_op <> 'INSERT' then row_to_json(old) end)::text);
  return null;
end $$;
do $$ declare t text; begin
  foreach t in array array['bills','products','settings'] loop
    execute format('drop trigger if exists _rt on public.%I', t);
    execute format('create trigger _rt after insert or update or delete on public.%I for each row execute function public._rt_notify()', t);
  end loop; end $$;`);
const cols = {};
for (const r of (await db.query(`select table_name t, column_name n, udt_name u from information_schema.columns where table_schema='public' and table_name in ('bills','products','settings')`)).rows)
  (cols[r.t] ||= []).push({ name: r.n, type: r.u });
const listener = new pg.Client({ connectionString: PGURL }); await listener.connect(); await listener.query('listen rt');
const sockets = new Set();
let bindId = 1;
listener.on('notification', (n) => {
  const c = JSON.parse(n.payload);
  for (const ws of sockets) for (const ch of ws.channels.values()) {
    const ids = ch.bindings.filter((b) => b.schema === 'public' && b.table === c.table && (b.event === '*' || b.event === c.type)).map((b) => b.id);
    if (!ids.length) continue;
    send(ws, null, null, ch.topic, 'postgres_changes', { ids, data: { schema: 'public', table: c.table, commit_timestamp: new Date().toISOString(), type: c.type, record: c.record || {}, old_record: c.old || {}, columns: cols[c.table], errors: null } });
  }
});
function send(ws, joinRef, ref, topic, event, payload) {
  ws.send(JSON.stringify(ws.v2 ? [joinRef, ref, topic, event, payload] : { join_ref: joinRef, ref, topic, event, payload }));
}

// ---------------------------------------------------------------- http
const json = (res, code, body, extra = {}) => { res.writeHead(code, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*', ...extra }); res.end(JSON.stringify(body)); };
const readBody = (req) => new Promise((r) => { let d = ''; req.on('data', (c) => (d += c)); req.on('end', () => r(d)); });
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.json': 'application/json', '.txt': 'text/plain' };

async function userResp(u) {
  const now = Math.floor(Date.now() / 1000);
  const access_token = sign({ sub: u.id, email: u.email, role: 'authenticated', aud: 'authenticated', exp: now + 3600, iat: now });
  const user = { id: u.id, aud: 'authenticated', role: 'authenticated', email: u.email, app_metadata: { provider: 'email' }, user_metadata: {}, created_at: u.created_at };
  return { access_token, token_type: 'bearer', expires_in: 3600, expires_at: now + 3600, refresh_token: 'r.' + u.id, user };
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const p = url.pathname;
  if (req.method === 'OPTIONS') { res.writeHead(204, { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*' }); return res.end(); }
  try {
    if (p === '/auth/v1/token') {
      const body = JSON.parse((await readBody(req)) || '{}');
      let u;
      if (url.searchParams.get('grant_type') === 'refresh_token') {
        u = (await db.query('select * from auth.users where id::text = $1', [String(body.refresh_token).slice(2)])).rows[0];
      } else {
        u = (await db.query('select * from auth.users where lower(email) = lower($1) and pw = $2', [body.email, body.password])).rows[0];
      }
      if (!u) return json(res, 400, { code: 400, error_code: 'invalid_credentials', msg: 'Invalid login credentials' });
      return json(res, 200, await userResp(u));
    }
    if (p === '/auth/v1/user') {
      const c = verify((req.headers.authorization || '').slice(7));
      if (!c) return json(res, 401, { msg: 'invalid token' });
      const u = (await db.query('select * from auth.users where id = $1', [c.sub])).rows[0];
      return json(res, 200, (await userResp(u)).user);
    }
    if (p === '/auth/v1/logout') { res.writeHead(204, { 'Access-Control-Allow-Origin': '*' }); return res.end(); }
    if (p.startsWith('/rest/v1/')) {
      const body = ['GET', 'HEAD'].includes(req.method) ? undefined : await readBody(req);
      const h = { ...req.headers }; delete h.host; delete h['content-length'];
      if (!h.authorization) h.authorization = 'Bearer ' + (h.apikey || ANON);
      const r = await fetch(`http://localhost:${PGRST_PORT}${req.url.slice(8)}`, { method: req.method, headers: h, body });
      const out = Buffer.from(await r.arrayBuffer());
      const rh = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Expose-Headers': 'Content-Range' };
      for (const k of ['content-type', 'content-range', 'preference-applied']) if (r.headers.get(k)) rh[k] = r.headers.get(k);
      res.writeHead(r.status, rh); return res.end(out);
    }
    if (p === '/functions/v1/bill-push') {
      if (req.method === 'GET') return json(res, 200, { publicKey: PUBKEY });
      const body = JSON.parse((await readBody(req)) || '{}');
      calls.push.push({ body, auth: req.headers.authorization || '' });
      return json(res, 200, body.test ? { sent: 1, removed: 0, failed: 0 } : { skipped: 'stub' });
    }
    if (p === '/__calls') return json(res, 200, calls);
    if (p === '/config.js') { res.writeHead(200, { 'Content-Type': 'text/javascript' }); return res.end(`window.APP_CONFIG = { url: 'http://${req.headers.host}', key: '${ANON}' };`); }
    const f = path.join(WEB, p === '/' ? 'index.html' : decodeURIComponent(p));
    if (!f.startsWith(WEB) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end('not found'); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
  } catch (e) { console.error(e); json(res, 500, { message: String(e.message) }); }
});

const wss = new WebSocketServer({ server, path: '/realtime/v1/websocket' });
wss.on('connection', (ws, req) => {
  const u = new URL(req.url, 'http://x');
  ws.v2 = u.searchParams.get('vsn') === '2.0.0';
  ws.channels = new Map(); sockets.add(ws);
  ws.on('close', () => sockets.delete(ws));
  ws.on('message', (raw) => {
    let m = JSON.parse(raw.toString());
    if (Array.isArray(m)) m = { join_ref: m[0], ref: m[1], topic: m[2], event: m[3], payload: m[4] };
    const reply = (response = {}) => send(ws, m.join_ref, m.ref, m.topic, 'phx_reply', { status: 'ok', response });
    if (m.event === 'phx_join') {
      const pc = ((m.payload && m.payload.config && m.payload.config.postgres_changes) || []).map((b) => ({ ...b, id: bindId++ }));
      ws.channels.set(m.topic, { topic: m.topic, bindings: pc });
      reply({ postgres_changes: pc });
      send(ws, null, null, m.topic, 'system', { status: 'ok', message: 'Subscribed to PostgreSQL', extension: 'postgres_changes', channel: m.topic.replace(/^realtime:/, '') });
    } else if (m.event === 'phx_leave') { ws.channels.delete(m.topic); reply(); }
    else reply();
  });
});

await new Promise((r) => server.listen(PORT, r));
for (let i = 0; i < 50; i++) { try { await fetch(`http://localhost:${PGRST_PORT}/`); break; } catch { await new Promise((r) => setTimeout(r, 200)); } }
console.log(`test server on http://localhost:${PORT}`);
export const stop = () => { pgrst.kill(); server.close(); listener.end(); db.end(); };
