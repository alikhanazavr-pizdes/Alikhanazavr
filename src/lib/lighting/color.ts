import type { AiSource, Equipment, Gel } from "./schema";

export const CCT_MIN_K = 1800;
export const CCT_MAX_K = 12000;
const CCT_STEP_K = 50;
/** Differences below this are not worth a gel. */
export const GEL_THRESHOLD_MIRED = 15;

/**
 * LEE Filters mired shifts: 204, 205, 206, 223 (CTO) and 201, 202, 203, 218 (CTB).
 * NOT YET CHECKED against leefilters.com: the site was unreachable at the time of
 * writing, so the values come from secondary sources quoting LEE. See DECISIONS.md.
 */
export const GELS: readonly Gel[] = [
  { name: "Full CTO", mired: 159 },
  { name: "1/2 CTO", mired: 109 },
  { name: "1/4 CTO", mired: 64 },
  { name: "1/8 CTO", mired: 26 },
  { name: "1/8 CTB", mired: -18 },
  { name: "1/4 CTB", mired: -35 },
  { name: "1/2 CTB", mired: -78 },
  { name: "Full CTB", mired: -137 },
];

/** Assumed native range when the user's lamp is unknown. null: cannot be assumed. */
const DEFAULT_RANGE_K: Record<AiSource["source_type"], readonly [number, number] | null> = {
  led: [2700, 6500],
  tungsten: [3200, 3200],
  hmi: [5600, 5600],
  daylight: [5600, 5600],
  fluorescent: null,
  flame: null,
  unknown: null,
};

export const mired = (kelvin: number): number => 1_000_000 / kelvin;

export function sourceCct(cameraWb: number, offsetMired: number): { cct_k: number; clamped: boolean } {
  const m = mired(cameraWb) + offsetMired;
  // A non-positive mired value means "bluer than any real colour temperature".
  const raw = m > 0 ? 1_000_000 / m : Infinity;
  const limited = Math.min(CCT_MAX_K, Math.max(CCT_MIN_K, raw));
  return { cct_k: Math.round(limited / CCT_STEP_K) * CCT_STEP_K, clamped: limited !== raw };
}

export const gelNeeded = (targetK: number, fixtureK: number): number => mired(targetK) - mired(fixtureK);

export function pickGel(neededMired: number): { gel: Gel | null; residual: number } {
  if (Math.abs(neededMired) < GEL_THRESHOLD_MIRED) return { gel: null, residual: neededMired };
  const gel = GELS.reduce((best, g) =>
    Math.abs(g.mired - neededMired) < Math.abs(best.mired - neededMired) ? g : best,
  );
  return { gel, residual: neededMired - gel.mired };
}

/** The lamp's own colour (closest end of its range to the target) and the gel it needs. */
export function matchColor(
  targetK: number,
  sourceType: AiSource["source_type"],
  equipment: Equipment | null,
): { native_k: number | null; gel: Gel | null; warnings: string[] } {
  const fallback = DEFAULT_RANGE_K[sourceType];
  const min = equipment?.cct_min ?? equipment?.cct_max ?? fallback?.[0];
  const max = equipment?.cct_max ?? equipment?.cct_min ?? fallback?.[1];
  if (min === undefined || max === undefined) return { native_k: null, gel: null, warnings: ["fixture_cct_unknown"] };

  const native = Math.min(max, Math.max(min, targetK));
  const { gel, residual } = pickGel(gelNeeded(targetK, native));
  const warnings: string[] = [];
  if (sourceType === "led" && equipment?.cct_min == null && equipment?.cct_max == null) warnings.push("assumed_bicolor");
  if (gel && Math.abs(residual) > GEL_THRESHOLD_MIRED) warnings.push(`gel_residual:${Math.round(residual)}`);
  return { native_k: native, gel, warnings };
}
