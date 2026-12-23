// Creates an account that can sign in at once. Only our own server may call it:
// the request must carry JOB_SECRET, which the database checks against its hash.
import { createClient } from "npm:@supabase/supabase-js@2.121.0";

const fail = (error: string, status: number) => Response.json({ error }, { status });

Deno.serve(async (request) => {
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data: verdict } = await db.rpc("allow_signup", { p_secret: request.headers.get("x-job-secret") });
  if (verdict === "too_many") return fail("too_many_requests", 429);
  if (verdict !== "ok") return fail("forbidden", 403);

  const { email, password } = await request.json().catch(() => ({}));
  if (typeof email !== "string" || typeof password !== "string") return fail("bad_request", 400);
  const { error } = await db.auth.admin.createUser({ email, password, email_confirm: true });
  if (!error) return Response.json({ ok: true });
  if (error.code === "email_exists") return fail("user_exists", 400);
  return fail(error.status && error.status < 500 ? "bad_login" : "server", error.status ?? 500);
});
