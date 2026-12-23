import { AppError } from "@/lib/backend/types";
import { Id, route } from "@/lib/server/api";
import { showDraftTechniques } from "@/lib/server/env";
import { requireStore } from "@/lib/server/session";

/** A background job is stopped by the host after 15 minutes; normal runs take about one. */
const STALE_MS = 10 * 60 * 1000;

export const GET = route<{ id: string }>(async (_request, { id }) => {
  const store = await requireStore();
  let row = await store.getAnalysis(Id.parse(id));
  if (!row) throw new AppError("not_found");

  const running = row.status === "analyzing" || row.status === "checking";
  if (running && row.started_at && Date.now() - new Date(row.started_at).getTime() > STALE_MS) {
    await store.fail(id, "timeout", true);
    row = (await store.getAnalysis(id)) ?? row;
  }
  // The part after the colon is for the site's owner, who reads it in the database.
  if (row.status !== "done") return { id, status: row.status, error_code: row.error_code?.split(":")[0] ?? null };

  const [frames, feedback, techniques, equipment] = await Promise.all([
    store.listFrames(id), store.listFeedback(id), store.listTechniques(), store.listEquipment(),
  ]);
  const used = new Set(row.result?.techniques.map((t) => t.id));
  return {
    id, status: row.status, error_code: null, goal: row.goal, camera_wb: row.camera_wb, language: row.language,
    created_at: row.created_at, result: row.result, feedback,
    frames: (await Promise.all(frames.map((f) => store.frameUrl(id, f)))).filter((u) => u !== null),
    techniques: techniques.filter((t) => used.has(t.id) && (t.status === "verified" || showDraftTechniques())),
    has_equipment: equipment.length > 0,
  };
});

export const DELETE = route<{ id: string }>(async (_request, { id }) => {
  await (await requireStore()).deleteAnalysis(Id.parse(id));
});
