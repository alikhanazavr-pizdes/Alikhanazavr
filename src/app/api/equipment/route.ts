import { body, route } from "@/lib/server/api";
import { requireStore } from "@/lib/server/session";
import { EquipmentInput } from "@/lib/server/inputs";

export const GET = route(async () => ({ equipment: await (await requireStore()).listEquipment() }));

export const POST = route(async (request) => {
  const store = await requireStore();
  return { item: await store.addEquipment(await body(request, EquipmentInput)) };
});
