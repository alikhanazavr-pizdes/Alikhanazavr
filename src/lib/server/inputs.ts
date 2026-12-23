import { z } from "zod";
import { Equipment, Room } from "../lighting/schema";

/** Same shape as in the plan, with the limits the database enforces. */
export const EquipmentInput = Equipment.extend({
  name: z.string().trim().min(1).max(120),
  cct_min: z.number().min(1000).max(20000).nullable().default(null),
  cct_max: z.number().min(1000).max(20000).nullable().default(null),
  quantity: z.number().int().min(1).max(99).default(1),
  modifiers: z.array(z.string().trim().min(1).max(80)).max(20).default([]),
}).refine((e) => e.cct_min === null || e.cct_max === null || e.cct_min <= e.cct_max);

export const AnalysisRequest = z.object({
  goal: z.enum(["shoot", "ai", "both"]).default("both"),
  camera_wb: z.union([z.literal(3200), z.literal(4300), z.literal(5600)]).default(4300),
  room: Room.extend({
    width_m: z.number().positive().max(100),
    length_m: z.number().positive().max(100),
    ceiling_m: z.number().positive().max(30),
  }).nullable().default(null),
  /** "profile" takes the saved list on the server. */
  equipment: z.union([z.object({ from: z.literal("profile") }), z.object({ text: z.string().trim().min(1).max(1000) })])
    .nullable().default(null),
  language: z.enum(["kk", "ru"]),
  timecodes: z.array(z.number().int().min(0).max(3_600_000).nullable()).min(1).max(3),
});
