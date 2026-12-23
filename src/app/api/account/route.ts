import { z } from "zod";
import { body, route } from "@/lib/server/api";
import { requireStore, signOut } from "@/lib/server/session";

export const PATCH = route(async (request) => {
  const { language } = await body(request, z.object({ language: z.enum(["kk", "ru"]) }));
  await (await requireStore()).setLanguage(language);
});

export const DELETE = route(async () => {
  await (await requireStore()).deleteAccount();
  await signOut().catch(() => {});
});
