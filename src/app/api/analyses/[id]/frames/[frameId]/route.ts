import { AppError, type FrameRow, type UserStore } from "@/lib/backend/types";
import { isJpeg, MAX_FRAME_BYTES } from "@/lib/jpeg";
import { Id, route } from "@/lib/server/api";
import { requireStore } from "@/lib/server/session";

type Params = { id: string; frameId: string };

async function findFrame(store: UserStore, { id, frameId }: Params): Promise<FrameRow> {
  const frame = (await store.listFrames(Id.parse(id))).find((f) => f.id === frameId);
  if (!frame) throw new AppError("not_found");
  return frame;
}

export const PUT = route<Params>(async (request, params) => {
  const store = await requireStore();
  const frame = await findFrame(store, params);
  if ((await store.getAnalysis(params.id))?.status !== "queued") throw new AppError("bad_request");
  if (Number(request.headers.get("content-length")) > MAX_FRAME_BYTES) throw new AppError("bad_file");
  const bytes = new Uint8Array(await request.arrayBuffer());
  if (!isJpeg(bytes)) throw new AppError("bad_file");
  await store.putFrame(frame, bytes);
});

export const GET = route<Params>(async (_request, params) => {
  const store = await requireStore();
  const bytes = await store.readFrame(await findFrame(store, params));
  if (!bytes) throw new AppError("not_found");
  return new Response(new Uint8Array(bytes), {
    headers: { "content-type": "image/jpeg", "cache-control": "private, max-age=600" },
  });
});
