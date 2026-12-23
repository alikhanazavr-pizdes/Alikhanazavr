import { matchColor, sourceCct } from "./color";
import { computeSources } from "./compute";
import type { AiResult, AiSource, ComputedSource, Equipment } from "./schema";

const ROLE_ORDER: AiSource["role"][] = ["key", "background", "rim", "fill", "practical", "ambient"];

export type Adapted = Omit<AiResult, "sources"> & {
  sources: ComputedSource[];
  /** Fixtures of the original plan that the kit has nothing for. */
  dropped: { role: AiSource["role"]; fixture: string }[];
};

/** Light that is already on location stays as it is. */
const staysInPlace = (s: AiSource) =>
  s.source_type === "daylight" || s.source_type === "flame" || (s.role === "practical" && s.visible_in_frame);

function pickModifier(source: AiSource, lamp: Equipment): string | null {
  if (!source.modifier) return null;
  const wanted = source.modifier.toLowerCase();
  const same = lamp.modifiers.find((m) => wanted.includes(m.toLowerCase()) || m.toLowerCase().includes(wanted));
  if (same) return same;
  // Any soft modifier is closer to a soft source than none; a hard source needs none.
  return source.quality === "hard" ? null : (lamp.modifiers[0] ?? null);
}

/** Re-plans the analysis for another kit without asking the AI again. */
export function adaptToKit(ai: AiResult, cameraWb: number, kit: readonly Equipment[]): Adapted {
  const left = new Map(kit.map((e) => [e, e.quantity]));
  const replaced = new Map<string, AiSource>();
  const dropped: Adapted["dropped"] = [];

  const queue = [...ai.sources].sort((a, b) => ROLE_ORDER.indexOf(a.role) - ROLE_ORDER.indexOf(b.role));
  for (const source of queue) {
    if (staysInPlace(source)) {
      replaced.set(source.id, source);
      continue;
    }
    const target = sourceCct(cameraWb, source.wb_offset_mired).cct_k;
    const wantsPower = source.role === "key" || source.role === "background";
    const best = kit
      .filter((e) => (left.get(e) ?? 0) > 0)
      .map((e) => {
        const color = matchColor(target, e.source_type, e);
        return { e, gel: Math.abs(color.gel?.mired ?? 0), power: e.lux_1m ?? e.power_w ?? 0 };
      })
      .sort((a, b) => (wantsPower ? b.power - a.power || a.gel - b.gel : a.gel - b.gel || a.power - b.power))[0];
    if (!best) {
      dropped.push({ role: source.role, fixture: source.fixture });
      continue;
    }
    left.set(best.e, left.get(best.e)! - 1);
    replaced.set(source.id, {
      ...source,
      fixture: best.e.name,
      source_type: best.e.source_type,
      modifier: pickModifier(source, best.e),
    });
  }

  const sources = ai.sources.flatMap((s) => replaced.get(s.id) ?? []);
  const kept = new Set(sources.map((s) => s.id));
  const computed = computeSources(sources, cameraWb, kit).map((s) => {
    const original = ai.sources.find((o) => o.id === s.id);
    return original?.modifier && !s.modifier && original.quality !== "hard"
      ? { ...s, warnings: [...s.warnings, "modifier_missing"] }
      : s;
  });
  return {
    ...ai,
    sources: computed,
    setup_steps: ai.setup_steps.filter((s) => s.source_id === null || kept.has(s.source_id)),
    dropped,
  };
}
