import type { AiResult } from "../lighting/schema";
import type { TechniqueCard } from "./cards";

const MAX_CARDS = 5;
const MIN_CARDS = 3;

/**
 * Rough geometric score per technique. It only decides which cards the review
 * gets to see; whether a technique is present is decided from the frame.
 */
const RULES: Record<string, (r: AiResult) => number> = {
  "cove-light": (r) => (key(r)?.quality === "soft" ? 1 : 0) + (azimuth(r) >= 40 ? 1 : 0),
  "hot-top-bounce": (r) => (isTop(r) && key(r)?.quality === "hard" ? 3 : 0),
  "top-light": (r) => (isTop(r) ? 2 : 0) + (r.scene.style === "low-key" ? 1 : 0),
  "natural-negative-fill": (r) =>
    (r.sources.some((s) => s.source_type === "daylight" && Math.abs(s.azimuth_deg) >= 120) ? 2 : 0) +
    (r.grip.some((g) => g.type === "flag") ? 1 : 0),
  "unified-warm-dim": (r) => (r.sources.length > 1 && r.sources.every((s) => s.wb_offset_mired >= 80) ? 3 : 0),
  "reflector-system": (r) => r.grip.filter((g) => g.type === "reflector" || g.type === "bounce").length,
  rembrandt: (r) => (between(azimuth(r), 35, 70) ? 2 : 0) + (r.scene.contrast_stops >= 2 ? 1 : 0),
  butterfly: (r) => (key(r) && azimuth(r) <= 15 && !isTop(r) ? 3 : 0),
  split: (r) => (between(azimuth(r), 75, 110) ? 3 : 0),
  loop: (r) => (between(azimuth(r), 20, 50) ? 2 : 0),
  "book-light": (r) => (key(r)?.quality === "soft" && key(r)?.modifier ? 1 : 0),
  silhouette: (r) => (key(r) ? 0 : 3),
};

const key = (r: AiResult) => r.sources.find((s) => s.role === "key");
const azimuth = (r: AiResult) => Math.abs(key(r)?.azimuth_deg ?? 0);
const between = (v: number, a: number, b: number) => v >= a && v <= b;
const isTop = (r: AiResult) => {
  const k = key(r);
  return k !== undefined && k.distance_m <= 1 && k.height_m >= 2.2;
};

export function matchTechniques(result: AiResult, cards: readonly TechniqueCard[]): TechniqueCard[] {
  const scored = cards
    .map((card) => ({ card, score: RULES[card.id]?.(result) ?? 0 }))
    .sort((a, b) => b.score - a.score);
  const good = scored.filter((s) => s.score > 0);
  return (good.length >= MIN_CARDS ? good : scored).slice(0, good.length >= MIN_CARDS ? MAX_CARDS : MIN_CARDS).map((s) => s.card);
}
