// set-password: lets the owner (admin) set a new password for any login of the app,
// their own included. Deploy with "Verify JWT" OFF: the function checks the caller itself.
//
//   POST { user_id, password, signout? } + Authorization: Bearer <owner login token>
//     -> { ok: true, signedOut: <number of other sessions ended> }
//
// Rules, all checked here on the server:
//   - the caller must be signed in and have role 'admin' in public.profiles
//   - the target must be one of the app's logins (a row in public.profiles)
//   - the password must be 8-72 characters
//   - signout (default true) ends the target's sessions on other devices; the caller's
//     own current session is always kept, so changing your own password keeps you signed in
import { createClient, SupabaseClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

function serverKey(): string {
  const k = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (k) return k;
  const many = Deno.env.get("SUPABASE_SECRET_KEYS");
  if (many) {
    try {
      const first = Object.values(JSON.parse(many))[0];
      if (typeof first === "string" && first) return first;
    } catch { /* fall through */ }
  }
  throw new Error("server key is not available to the function");
}

let db: SupabaseClient | null = null;
function client(): SupabaseClient {
  if (!db) {
    db = createClient(Deno.env.get("SUPABASE_URL")!, serverKey(), {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return db;
}

// the session id inside the caller's login token (used to keep the caller signed in)
function sessionId(token: string): string | null {
  try {
    const p = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const s = JSON.parse(atob(p + "=".repeat((4 - (p.length % 4)) % 4))).session_id;
    return typeof s === "string" && /^[0-9a-f-]{36}$/i.test(s) ? s : null;
  } catch {
    return null;
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "use POST" }, 405);
  try {
    const c = client();
    const token = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
    if (!token) return json({ error: "Please sign in again." }, 401);
    const { data: u, error: ue } = await c.auth.getUser(token);
    if (ue || !u?.user) return json({ error: "Please sign in again." }, 401);
    const { data: me } = await c.from("profiles").select("role").eq("id", u.user.id).single();
    if (me?.role !== "admin") return json({ error: "Only the owner can change passwords." }, 403);

    let body: { user_id?: unknown; password?: unknown; signout?: unknown };
    try { body = await req.json(); } catch { return json({ error: "bad request" }, 400); }
    const id = String(body.user_id || "");
    const pw = typeof body.password === "string" ? body.password : "";
    if (!/^[0-9a-f-]{36}$/i.test(id)) return json({ error: "Choose a login." }, 400);
    if (pw.length < 8) return json({ error: "The password must have at least 8 characters." }, 400);
    if (new TextEncoder().encode(pw).length > 72) return json({ error: "The password is too long (72 characters at most)." }, 400);

    const { data: target } = await c.from("profiles").select("id,email").eq("id", id).maybeSingle();
    if (!target) return json({ error: "That login was not found." }, 404);

    const { error: pe } = await c.auth.admin.updateUserById(id, { password: pw });
    if (pe) return json({ error: pe.message || "Could not change the password." }, 400);

    let signedOut = 0;
    if (body.signout !== false) {
      const { data: n, error: se } = await c.rpc("revoke_sessions", { target: id, keep: sessionId(token) });
      if (se) return json({ ok: true, signedOut: 0, warning: "Password changed, but other devices could not be signed out." });
      signedOut = Number(n) || 0;
    }
    return json({ ok: true, signedOut });
  } catch (e) {
    return json({ error: (e as Error).message || "server error" }, 500);
  }
});
