import { z } from "zod";
import { AppError } from "@/lib/backend/types";
import { body, Id, route } from "@/lib/server/api";
import { requireStore } from "@/lib/server/session";

const Input = z.object({
  analysis_id: Id,
  source_id: z.string().min(1).max(100),
  is_correct: z.boolean(),
  comment: z.string().trim().max(1000).optional(),
});

export const POST = route(async (request) => {
  const store = await requireStore();
  const { analysis_id, ...feedback } = await body(request, Input);
  const row = await store.getAnalysis(analysis_id);
  if (!row?.result?.sources.some((s) => s.id === feedback.source_id)) throw new AppError("not_found");
  await store.saveFeedback(analysis_id, feedback);
});
