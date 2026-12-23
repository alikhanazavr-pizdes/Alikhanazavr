import { z } from "zod";
import { AppError } from "@/lib/backend/types";
import { adaptToKit } from "@/lib/lighting/adapt";
import { computeSources } from "@/lib/lighting/compute";
import { body, Id, route } from "@/lib/server/api";
import { requireStore } from "@/lib/server/session";

/** "profile" re-plans for the saved kit, "original" goes back to the first plan. */
export const POST = route<{ id: string }>(async (request, { id }) => {
  const { kit } = await body(request, z.object({ kit: z.enum(["profile", "original"]) }));
  const store = await requireStore();
  const row = await store.getAnalysis(Id.parse(id));
  if (!row?.ai_raw || row.status !== "done") throw new AppError("not_found");

  const snapshot = Array.isArray(row.equipment_snapshot) ? row.equipment_snapshot : [];
  const result =
    kit === "original"
      ? { ...row.ai_raw, sources: computeSources(row.ai_raw.sources, row.camera_wb, snapshot) }
      : adaptToKit(row.ai_raw, row.camera_wb, await store.listEquipment());
  await store.saveAdapted(id, result);
  return { result };
});
