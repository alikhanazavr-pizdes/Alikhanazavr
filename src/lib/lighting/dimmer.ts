export const KEY_LEVEL_START = 0.6;
export const KEY_LEVEL_MIN = 0.1;

/**
 * Share of light left after a modifier. APPROXIMATE: real losses depend on the
 * exact product. Several matches multiply (softbox + grid).
 * Patterns cover English, Russian and Kazakh wording.
 */
export const MODIFIER_FACTORS: readonly { pattern: RegExp; factor: number }[] = [
  { pattern: /softbox|octa|софтбокс|октобокс/i, factor: 0.4 },
  { pattern: /lantern|china ball|фонарь|фонарик|қытай шам/i, factor: 0.4 },
  { pattern: /umbrella|зонт|қолшатыр/i, factor: 0.5 },
  { pattern: /diffus|silk|muslin|frost|диффуз|шёлк|шелк|муслин|фрост/i, factor: 0.5 },
  { pattern: /grid|honeycomb|egg ?crate|соты|сота|грид/i, factor: 0.5 },
  { pattern: /bounce|reflect|отраж|шағыл/i, factor: 0.25 },
];
export const UNKNOWN_MODIFIER_FACTOR = 0.5;

export function modifierFactor(modifier: string | null): { factor: number; known: boolean } {
  if (!modifier?.trim()) return { factor: 1, known: true };
  const hits = MODIFIER_FACTORS.filter((m) => m.pattern.test(modifier));
  if (hits.length === 0) return { factor: UNKNOWN_MODIFIER_FACTOR, known: false };
  return { factor: hits.reduce((p, m) => p * m.factor, 1), known: true };
}

export const dimmedTungstenCct = (cct: number, level: number): number => cct * level ** (0.42 / 3.4);

export type DimmerInput = {
  id: string;
  isKey: boolean;
  lux_1m: number | null;
  distance_m: number;
  factor: number;
  stops_vs_key: number;
};

export type DimmerOutput = { level: number | null; underpowered: boolean };

/** Levels are 0..1 and keep the requested stop ratios. */
export function computeDimmers(inputs: readonly DimmerInput[]): Map<string, DimmerOutput> {
  const out = new Map<string, DimmerOutput>(inputs.map((s) => [s.id, { level: null, underpowered: false }]));
  // Without a key (silhouette) the brightest source is the reference.
  const ref =
    inputs.find((s) => s.isKey) ??
    [...inputs].sort((a, b) => b.stops_vs_key - a.stops_vs_key)[0];
  if (!ref || ref.lux_1m === null) return out;

  const refStops = ref.isKey ? 0 : ref.stops_vs_key;
  const full = (s: DimmerInput & { lux_1m: number }) => (s.lux_1m / s.distance_m ** 2) * s.factor;
  const refFull = full({ ...ref, lux_1m: ref.lux_1m });

  const known = inputs.flatMap((s) => {
    if (s.lux_1m === null) return [];
    const stops = s === ref ? 0 : s.stops_vs_key - refStops;
    // Level this source needs when the key runs at 100%.
    return [{ id: s.id, ratio: (refFull * 2 ** stops) / full({ ...s, lux_1m: s.lux_1m }) }];
  });

  const wanted = Math.min(KEY_LEVEL_START, ...known.map((s) => 1 / s.ratio));
  const keyLevel = Math.max(KEY_LEVEL_MIN, wanted);
  for (const s of known) {
    const level = keyLevel * s.ratio;
    // Tolerance: the limiting source lands on exactly 1 up to rounding error.
    out.set(s.id, { level: Math.min(1, level), underpowered: level > 1 + 1e-9 });
  }
  return out;
}
