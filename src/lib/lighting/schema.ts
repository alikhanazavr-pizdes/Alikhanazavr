import { z } from "zod";

const Confidence = z.enum(["high", "medium", "low"]);

export const SourceType = z.enum(["led", "tungsten", "hmi", "fluorescent", "daylight", "flame", "unknown"]);

export const AiSource = z.object({
  id: z.string(),
  role: z.enum(["key", "fill", "rim", "background", "practical", "ambient"]),
  visible_in_frame: z.boolean(),
  fixture: z.string(),
  source_type: SourceType,
  modifier: z.string().nullable(),
  azimuth_deg: z.number().min(-180).max(180),
  distance_m: z.number().min(0.2).max(50),
  height_m: z.number().min(0).max(20),
  quality: z.enum(["hard", "medium", "soft"]),
  wb_offset_mired: z.number().min(-250).max(300),
  stops_vs_key: z.number().min(-8).max(8),
  confidence: Confidence,
  evidence_ids: z.array(z.string()).min(1),
  budget_alternative: z.string(),
});

export const AiResult = z.object({
  readable: z.boolean(),
  scene: z.object({
    summary: z.string(),
    style: z.enum(["low-key", "high-key", "natural", "mixed"]),
    contrast_stops: z.number().min(0).max(10),
    atmosphere: z.enum(["none", "light-haze", "heavy-haze", "smoke", "rain", "dust"]),
  }),
  camera: z.object({
    distance_m: z.number(),
    height_m: z.number(),
    focal_mm: z.number(),
  }),
  evidence: z.array(z.object({ id: z.string(), observation: z.string() })),
  sources: z.array(AiSource).max(10),
  grip: z.array(
    z.object({
      type: z.enum(["flag", "reflector", "diffusion", "bounce", "curtain"]),
      azimuth_deg: z.number().min(-180).max(180),
      distance_m: z.number(),
      purpose: z.string(),
    }),
  ),
  techniques: z
    .array(z.object({ id: z.string(), match: Confidence, evidence_ids: z.array(z.string()).min(1) }))
    .max(3),
  setup_steps: z.array(
    z.object({
      order: z.number().int(),
      source_id: z.string().nullable(),
      action: z.string(),
      check: z.string(),
    }),
  ),
  safety_notes: z.array(z.string()),
  grading_notes: z.string(),
  uncertainties: z.array(z.string()),
  ai_prompt_en: z.string(),
});

/** One line of the user's kit. `lux_1m` is at full power, without a modifier. */
export const Equipment = z.object({
  name: z.string().min(1),
  source_type: SourceType,
  power_w: z.number().positive().nullable().default(null),
  cct_min: z.number().positive().nullable().default(null),
  cct_max: z.number().positive().nullable().default(null),
  lux_1m: z.number().positive().nullable().default(null),
  quantity: z.number().int().positive().default(1),
  modifiers: z.array(z.string()).default([]),
});

export const Room = z.object({
  width_m: z.number().positive(),
  length_m: z.number().positive(),
  ceiling_m: z.number().positive(),
});

export type AiSource = z.infer<typeof AiSource>;
export type AiResult = z.infer<typeof AiResult>;
export type Equipment = z.infer<typeof Equipment>;
export type Room = z.infer<typeof Room>;

export type Gel = { name: string; mired: number };

export type ComputedSource = AiSource & {
  cct_k: number;
  gel: Gel | null;
  /** null: output of the lamp is unknown */
  dimmer_pct: number | null;
  /** tungsten only */
  dimmed_cct_k: number | null;
  /** `code` or `code:value`; the UI translates them */
  warnings: string[];
};
