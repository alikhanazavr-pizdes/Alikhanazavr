// Deletes expired frames. Called every hour by pg_cron (see supabase/schedule.sql).
// Takes no input and only ever removes files that are already past their expiry,
// so an extra call from outside does no harm.
import { createClient } from "npm:@supabase/supabase-js@2.121.0";

Deno.serve(async () => {
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data: paths, error } = await db.rpc("expired_frame_paths");
  if (error) return Response.json({ error: error.code }, { status: 500 });

  for (let i = 0; i < paths.length; i += 100) {
    const { error: removeError } = await db.storage.from("frames").remove(paths.slice(i, i + 100));
    if (removeError) return Response.json({ error: "storage" }, { status: 500 });
  }
  const { error: rowsError } = await db.from("frames").delete().lt("expires_at", new Date().toISOString());
  if (rowsError) return Response.json({ error: rowsError.code }, { status: 500 });
  return Response.json({ removed: paths.length });
});
