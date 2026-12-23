import { AppError } from "@/lib/backend/types";
import { Id, route } from "@/lib/server/api";
import { env, isLocal } from "@/lib/server/env";
import { runAnalysis } from "@/lib/server/job";
import { jobToken, requireStore } from "@/lib/server/session";

export const POST = route<{ id: string }>(async (request, { id }) => {
  const store = await requireStore();
  const row = await store.getAnalysis(Id.parse(id));
  if (!row) throw new AppError("not_found");
  if (row.status !== "queued") return { status: row.status };

  const frames = await Promise.all((await store.listFrames(id)).map((f) => store.readFrame(f)));
  if (frames.length === 0 || frames.some((f) => f === null)) throw new AppError("frames_missing");

  if (isLocal()) {
    void runAnalysis(store, id);
    return { status: "queued" };
  }
  // process.env.URL is the site's own address, so the token never goes to a host taken from the request.
  const origin = process.env.DEPLOY_URL ?? process.env.URL ?? new URL(request.url).origin;
  const response = await fetch(`${origin}/.netlify/functions/analyze-background`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-job-secret": env().jobSecret },
    body: JSON.stringify({ id, token: await jobToken() }),
  });
  if (!response.ok) {
    console.error("background function refused", response.status);
    await store.fail(id, "ai_unavailable", false);
    throw new AppError("server");
  }
  return { status: "queued" };
});
