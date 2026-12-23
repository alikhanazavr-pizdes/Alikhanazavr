import { GEL_THRESHOLD_MIRED, matchColor, mired, sourceCct } from "./color";
import { computeDimmers, dimmedTungstenCct, modifierFactor } from "./dimmer";
import type { AiResult, ComputedSource, Equipment } from "./schema";

const normalise = (name: string) => name.trim().toLowerCase().replace(/\s+/g, " ");

export const findEquipment = (fixture: string, kit: readonly Equipment[]): Equipment | null =>
  kit.find((e) => normalise(e.name) === normalise(fixture)) ?? null;

/** Adds every number the AI is not allowed to produce: kelvin, gel and dimmer. */
export function computeSources(
  sources: AiResult["sources"],
  cameraWb: number,
  kit: readonly Equipment[] = [],
): ComputedSource[] {
  const items = sources.map((source) => ({
    source,
    equipment: findEquipment(source.fixture, kit),
    modifier: modifierFactor(source.modifier),
  }));
  const dimmers = computeDimmers(
    items.map(({ source, equipment, modifier }) => ({
      id: source.id,
      isKey: source.role === "key",
      lux_1m: equipment?.lux_1m ?? null,
      distance_m: source.distance_m,
      factor: modifier.factor,
      stops_vs_key: source.stops_vs_key,
    })),
  );

  return items.map(({ source, equipment, modifier }) => {
    const { cct_k, clamped } = sourceCct(cameraWb, source.wb_offset_mired);
    const sourceType = equipment?.source_type ?? source.source_type;
    // Daylight bouncing around the room has no lamp or window to put a gel on.
    const cannotGel = source.role === "ambient" && sourceType === "daylight";
    const color = cannotGel
      ? { native_k: null, gel: null, warnings: [] }
      : matchColor(cct_k, sourceType, equipment);
    const { level, underpowered } = dimmers.get(source.id) ?? { level: null, underpowered: false };

    const warnings = [...color.warnings];
    if (clamped) warnings.push("cct_clamped");
    if (level !== null && !modifier.known) warnings.push("modifier_unknown");
    if (underpowered) warnings.push("underpowered");
    // The dimmer formula does not include light absorbed by the gel.
    if (level !== null && color.gel) warnings.push("gel_loss");

    let dimmed_cct_k: number | null = null;
    if (sourceType === "tungsten" && level !== null && color.native_k !== null) {
      const m = mired(dimmedTungstenCct(color.native_k, level)) + (color.gel?.mired ?? 0);
      dimmed_cct_k = Math.round(1_000_000 / m / 50) * 50;
      if (Math.abs(m - mired(cct_k)) > GEL_THRESHOLD_MIRED) warnings.push(`dimmed_shift:${dimmed_cct_k}`);
    }

    return {
      ...source,
      cct_k,
      gel: color.gel,
      dimmer_pct: level === null ? null : Math.round(level * 100),
      dimmed_cct_k,
      warnings,
    };
  });
}
