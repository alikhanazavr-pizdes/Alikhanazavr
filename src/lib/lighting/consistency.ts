import { findEquipment } from "./compute";
import { toPoint } from "./geometry";
import type { AiResult, AiSource, Equipment, Room } from "./schema";

export type ConsistencyContext = {
  knownTechniqueIds: readonly string[];
  /** Structured kit only; free text cannot be counted. */
  equipment?: readonly Equipment[];
  room?: Room | null;
};

/** Light that is already on location and does not come out of the user's kit. */
const isFoundLight = (s: AiSource) =>
  s.source_type === "daylight" || s.source_type === "flame" || (s.role === "practical" && s.visible_in_frame);

function looksLikeSilhouette(r: AiResult): boolean {
  if (r.techniques.some((t) => t.id === "silhouette")) return true;
  const fromBehind = r.sources.some(
    (s) => s.role === "background" || (s.role === "rim" && Math.abs(s.azimuth_deg) >= 120),
  );
  return fromBehind && r.scene.contrast_stops >= 4;
}

/** Returns English messages, because they are sent back to the AI for one repair. */
export function checkConsistency(r: AiResult, ctx: ConsistencyContext): string[] {
  if (!r.readable) return [];
  const errors: string[] = [];

  const duplicates = (ids: string[]) => [...new Set(ids.filter((id, i) => ids.indexOf(id) !== i))];
  for (const id of duplicates(r.sources.map((s) => s.id))) errors.push(`sources: duplicate id "${id}"`);
  for (const id of duplicates(r.evidence.map((e) => e.id))) errors.push(`evidence: duplicate id "${id}"`);

  const keys = r.sources.filter((s) => s.role === "key").length;
  if (keys > 1 || (keys === 0 && !looksLikeSilhouette(r))) {
    errors.push(`sources: expected exactly one source with role "key", found ${keys}`);
  }

  const evidence = new Set(r.evidence.map((e) => e.id));
  const sources = new Set(r.sources.map((s) => s.id));
  for (const item of [...r.sources, ...r.techniques]) {
    for (const id of item.evidence_ids) {
      if (!evidence.has(id)) errors.push(`"${item.id}": evidence id "${id}" does not exist`);
    }
  }
  for (const step of r.setup_steps) {
    if (step.source_id !== null && !sources.has(step.source_id)) {
      errors.push(`setup step ${step.order}: source id "${step.source_id}" does not exist`);
    }
  }
  for (const t of r.techniques) {
    if (!ctx.knownTechniqueIds.includes(t.id)) errors.push(`techniques: unknown id "${t.id}"`);
  }

  if (ctx.equipment?.length) {
    const used = new Map<Equipment, number>();
    for (const s of r.sources) {
      const item = findEquipment(s.fixture, ctx.equipment);
      if (item) used.set(item, (used.get(item) ?? 0) + 1);
      else if (!isFoundLight(s)) errors.push(`"${s.id}": fixture "${s.fixture}" is not in the available equipment`);
    }
    for (const [item, count] of used) {
      if (count > item.quantity) errors.push(`equipment "${item.name}": ${count} used, only ${item.quantity} available`);
    }
  }

  if (ctx.room) errors.push(...checkRoom(r, ctx.room));
  return errors;
}

/**
 * The subject's place in the room is unknown, so this only rejects plans that
 * cannot fit in any position or with the room turned by 90 degrees.
 */
function checkRoom(r: AiResult, room: Room): string[] {
  const errors: string[] = [];
  const inside = r.sources.filter((s) => s.source_type !== "daylight");
  for (const s of inside) {
    if (s.height_m > room.ceiling_m) errors.push(`"${s.id}": height ${s.height_m} m is above the ${room.ceiling_m} m ceiling`);
  }
  const points = [
    { x: 0, y: 0 },
    toPoint(0, r.camera.distance_m),
    ...inside.map((s) => toPoint(s.azimuth_deg, s.distance_m)),
  ];
  const span = (v: number[]) => Math.max(...v) - Math.min(...v);
  const w = span(points.map((p) => p.x));
  const d = span(points.map((p) => p.y));
  const fits = (a: number, b: number) => w <= a + 0.01 && d <= b + 0.01;
  if (!fits(room.width_m, room.length_m) && !fits(room.length_m, room.width_m)) {
    errors.push(
      `the plan needs ${w.toFixed(1)} x ${d.toFixed(1)} m, but the room is ${room.width_m} x ${room.length_m} m`,
    );
  }
  return errors;
}
