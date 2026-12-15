// bill-push: sends a Web Push to the owner's phone(s) for every new bill.
// Deploy with "Verify JWT" OFF. No secrets need to be set by hand:
// the VAPID keys are generated on first use and kept in public.app_secrets.
//
//   GET                         -> { publicKey }
//   POST { bill_id }            -> called by the database trigger on every new bill
//   POST { test: true } + Authorization: Bearer <admin login token> -> test push to that admin
import webpush from "npm:web-push@3.6.7";
import { createClient, SupabaseClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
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

let vapid: { publicKey: string; privateKey: string } | null = null;
async function getVapid() {
  if (vapid) return vapid;
  const c = client();
  const read = async () => {
    const { data, error } = await c.from("app_secrets").select("k,v").in("k", ["vapid_public", "vapid_private"]);
    if (error) throw new Error("could not read push keys");
    const m = Object.fromEntries((data ?? []).map((r) => [r.k, r.v]));
    return m.vapid_public && m.vapid_private ? { publicKey: m.vapid_public, privateKey: m.vapid_private } : null;
  };
  let keys = await read();
  if (!keys) {
    const k = webpush.generateVAPIDKeys();
    // insert-if-missing, then read back, so two first calls at once agree on one pair
    await c.from("app_secrets").upsert(
      [{ k: "vapid_public", v: k.publicKey }, { k: "vapid_private", v: k.privateKey }],
      { onConflict: "k", ignoreDuplicates: true },
    );
    keys = await read();
    if (!keys) throw new Error("could not save push keys");
  }
  webpush.setVapidDetails("mailto:owner@rozaperfumes.app", keys.publicKey, keys.privateKey);
  vapid = keys;
  return keys;
}

const inr = (n: number) =>
  "₹" + Number(n || 0).toLocaleString("en-IN", { maximumFractionDigits: Number.isInteger(Number(n)) ? 0 : 2 });

type Bill = {
  id: string; no: string; total: number; cust: string | null; cashier_name: string | null;
  created_by: string | null; items: { name: string; ml: number; qty: number }[];
};

function message(b: Bill) {
  const items = (b.items || []).map((i) => `${i.name} ${i.ml}ml ×${i.qty}`).join(", ");
  const who = [b.cashier_name || "Shop", b.cust].filter(Boolean).join(" · ");
  return {
    title: `New bill ${b.no} · ${inr(b.total)}`,
    body: `${who}${items ? ", " + items : ""}`.slice(0, 240),
    bill_id: b.id,
    url: `./?bill=${b.id}`,
  };
}

async function sendTo(subs: { id: string; subscription: unknown }[], payload: unknown) {
  await getVapid();
  let sent = 0, removed = 0, failed = 0;
  const c = client();
  await Promise.all(subs.map(async (s) => {
    try {
      // deno-lint-ignore no-explicit-any
      await webpush.sendNotification(s.subscription as any, JSON.stringify(payload), { TTL: 86400, urgency: "high" });
      sent++;
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) {
        await c.from("push_subs").delete().eq("id", s.id);
        removed++;
      } else failed++;
    }
  }));
  return { sent, removed, failed };
}

async function adminSubs(onlyUser?: string) {
  const c = client();
  let ids: string[];
  if (onlyUser) ids = [onlyUser];
  else {
    const { data } = await c.from("profiles").select("id").eq("role", "admin");
    ids = (data ?? []).map((r) => r.id);
  }
  if (!ids.length) return [];
  const { data } = await c.from("push_subs").select("id,subscription").in("user_id", ids);
  return data ?? [];
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    if (req.method === "GET") return json({ publicKey: (await getVapid()).publicKey });
    if (req.method !== "POST") return json({ error: "method not allowed" }, 405);

    const body = await req.json().catch(() => ({}));
    const c = client();

    if (body.test) {
      const token = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
      const { data: u } = await c.auth.getUser(token);
      if (!u?.user) return json({ error: "sign in first" }, 401);
      const { data: p } = await c.from("profiles").select("role").eq("id", u.user.id).single();
      if (p?.role !== "admin") return json({ error: "only the owner gets bill notifications" }, 403);
      const subs = await adminSubs(u.user.id);
      if (!subs.length) return json({ error: "this login has no phone registered" }, 404);
      const r = await sendTo(subs, {
        title: "Bill notifications are on",
        body: "You will get a notification like this for every new bill.",
        url: "./",
        bill_id: "test-" + Date.now(),
      });
      return json(r);
    }

    const id = String(body.bill_id || "");
    if (!/^[0-9a-f-]{36}$/i.test(id)) return json({ error: "bill_id needed" }, 400);
    const { data: bill } = await c.from("bills")
      .select("id,no,total,cust,cashier_name,created_by,items").eq("id", id).single();
    if (!bill) return json({ error: "bill not found" }, 404);

    const { error: dup } = await c.from("push_log").insert({ bill_id: id });
    if (dup) return json({ skipped: "already sent" });

    if (bill.created_by) {
      const { data: maker } = await c.from("profiles").select("role").eq("id", bill.created_by).single();
      if (maker?.role === "admin") return json({ skipped: "made by the owner" });
    }
    const subs = await adminSubs();
    if (!subs.length) return json({ skipped: "no phones registered" });
    return json(await sendTo(subs, message(bill as Bill)));
  } catch (e) {
    // never echo key material: only a fixed, generic message
    console.error("bill-push failed:", (e as Error).name);
    return json({ error: "push failed" }, 500);
  }
});
