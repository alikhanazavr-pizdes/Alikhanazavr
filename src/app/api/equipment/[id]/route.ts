import { Id, route } from "@/lib/server/api";
import { requireStore } from "@/lib/server/session";

export const DELETE = route<{ id: string }>(async (_request, { id }) => {
  await (await requireStore()).deleteEquipment(Id.parse(id));
});
