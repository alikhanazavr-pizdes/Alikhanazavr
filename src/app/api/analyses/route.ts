import { body, route } from "@/lib/server/api";
import { env } from "@/lib/server/env";
import { AnalysisRequest } from "@/lib/server/inputs";
import { requireStore } from "@/lib/server/session";

export const GET = route(async () => {
  const rows = await (await requireStore()).listAnalyses();
  return {
    analyses: rows.map((r) => ({
      id: r.id, status: r.status, created_at: r.created_at,
      summary: r.result?.scene.summary ?? null,
    })),
  };
});

export const POST = route(async (request) => {
  const store = await requireStore();
  const { equipment, ...input } = await body(request, AnalysisRequest);
  const kit =
    equipment === null ? null
    : "text" in equipment ? equipment.text
    : (await store.listEquipment()).map(({ id: _id, ...item }) => (void _id, item));
  const id = await store.createAnalysis(
    { ...input, equipment: kit?.length ? kit : null },
    env().limits,
  );
  const frames = await store.listFrames(id);
  return { id, uploads: frames.map((f) => `/api/analyses/${id}/frames/${f.id}`) };
});
