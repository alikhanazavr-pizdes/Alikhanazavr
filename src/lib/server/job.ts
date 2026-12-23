import { createClient } from "@supabase/supabase-js";
import { analyze } from "../ai/analyze";
import { createProvider } from "../ai/provider";
import { AiError } from "../ai/types";
import { supabaseStore } from "../backend/supabase";
import type { UserStore } from "../backend/types";
import { env, showDraftTechniques } from "./env";

/**
 * Error messages can contain text the user typed, so they are not logged. The exception
 * is a rejected request (4xx): that message is about its format, not its content.
 */
function describe(error: unknown): string {
  if (error instanceof AiError) return error.code;
  const { name, status, message } = error as Error & { status?: number };
  return status && status >= 400 && status < 500 ? `${name} ${status} ${message.slice(0, 300)}` : `${name} ${status ?? ""}`;
}

/** Runs one queued analysis to the end. Safe to call twice: only the first call gets the job. */
export async function runAnalysis(store: UserStore, id: string): Promise<void> {
  if (!(await store.claim(id))) return;
  let aiCalled = false;
  try {
    const row = await store.getAnalysis(id);
    if (!row) return;
    const files = await Promise.all((await store.listFrames(id)).map((f) => store.readFrame(f)));
    const frames = files.flatMap((f) =>
      f ? [{ mimeType: "image/jpeg" as const, base64: Buffer.from(f).toString("base64") }] : [],
    );
    if (frames.length === 0) return await store.fail(id, "frames_missing", false);

    const cards = (await store.listTechniques()).filter((c) => c.status === "verified" || showDraftTechniques());
    const provider = createProvider(process.env, { mockFixture: process.env.MOCK_FIXTURE, language: row.language });
    aiCalled = true;
    const analysis = await analyze(
      provider,
      frames,
      { camera_wb: row.camera_wb, room: row.room, equipment: row.equipment_snapshot, language: row.language },
      { cards, onReview: () => store.markChecking(id) },
    );
    await store.finish(id, analysis);
  } catch (error) {
    console.error("analysis failed", id, describe(error));
    await store.fail(id, error instanceof AiError ? error.code : `ai_unavailable: ${describe(error)}`, aiCalled);
  }
}

/** Entry point of the background function: acts as the user, so row level security still applies. */
export async function runAnalysisAs(accessToken: string, id: string): Promise<void> {
  const { supabaseUrl, supabaseKey, jobSecret } = env();
  const client = createClient(supabaseUrl, supabaseKey, {
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data } = await client.auth.getUser(accessToken);
  if (!data.user) throw new Error("The job token was not accepted");
  await runAnalysis(supabaseStore(client, { id: data.user.id, email: "" }, jobSecret), id);
}
