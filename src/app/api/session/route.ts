import { route } from "@/lib/server/api";
import { getStore } from "@/lib/server/session";

export const GET = route(async () => {
  const store = await getStore();
  return { user: store ? { email: store.user.email, language: await store.getLanguage() } : null };
});
