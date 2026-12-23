import { describe, expect, it } from "vitest";
import { isJpeg } from "@/lib/jpeg";
import { adaptToKit } from "@/lib/lighting/adapt";
import { layoutDiagram } from "@/lib/lighting/diagram";
import { computeSources } from "@/lib/lighting/compute";
import { AiResult, type Equipment } from "@/lib/lighting/schema";
import { distance, findShots, histogram, pickShots, shotAt } from "@/lib/video/extract-frames";
import kk from "@/messages/kk.json";
import ru from "@/messages/ru.json";
import night from "../fixtures/ai/night-apartment.json";

const plan = AiResult.parse(night);
const lamp = (over: Partial<Equipment>): Equipment => ({
  name: "Panel", source_type: "led", power_w: 100, cct_min: 2700, cct_max: 6500, lux_1m: 5000, quantity: 1, modifiers: [], ...over,
});

describe("adaptToKit", () => {
  it("never uses more lamps than the kit has and reports the rest", () => {
    const adapted = adaptToKit(plan, 4300, [lamp({ quantity: 1 })]);
    expect(adapted.sources.filter((s) => s.fixture === "Panel")).toHaveLength(1);
    expect(adapted.sources.some((s) => s.role === "key" && s.fixture === "Panel")).toBe(true);
    expect(adapted.dropped.length).toBeGreaterThan(0);
    expect(adapted.sources.length + adapted.dropped.length).toBe(plan.sources.length);
  });
  it("drops the steps of removed lamps", () => {
    const adapted = adaptToKit(plan, 4300, [lamp({})]);
    const ids = new Set(adapted.sources.map((s) => s.id));
    expect(adapted.setup_steps.every((s) => s.source_id === null || ids.has(s.source_id))).toBe(true);
  });
  it("gives the strongest lamp to the key and warns when the soft modifier is missing", () => {
    const adapted = adaptToKit(plan, 4300, [lamp({ name: "Small", lux_1m: 500 }), lamp({ name: "Big", lux_1m: 9000 })]);
    const key = adapted.sources.find((s) => s.role === "key")!;
    expect(key.fixture).toBe("Big");
    expect(key.warnings).toContain("modifier_missing");
  });
});

describe("layoutDiagram", () => {
  it("keeps every label inside the picture for both languages", () => {
    const sources = computeSources(plan.sources, 4300, []);
    for (const text of [kk.plan, ru.plan]) {
      const d = layoutDiagram({ ...plan, sources }, text, { size: 460, fontSize: 15 });
      for (const l of [...d.lamps, ...d.grip, d.camera, d.subject].map((x) => x.label)) {
        const half = (l.text.length * 15 * 0.62) / 2;
        expect(l.x - half, l.text).toBeGreaterThanOrEqual(-1);
        expect(l.x + half, l.text).toBeLessThanOrEqual(461);
      }
    }
  });
});

describe("shots", () => {
  const flat = (v: number) => histogram(new Uint8ClampedArray(64).fill(v));
  it("measures 0 for equal and 1 for disjoint pictures", () => {
    expect(distance(flat(10), flat(10))).toBe(0);
    expect(distance(flat(10), flat(250))).toBeCloseTo(1);
  });
  it("cuts where the picture changes", () => {
    const samples = [10, 10, 250, 250].map((v, i) => ({ time: i * 0.5, histogram: flat(v) }));
    const shots = findShots(samples, 2);
    expect(shots).toEqual([{ start: 0, end: 1 }, { start: 1, end: 2 }]);
    expect([shotAt(shots, 0.9), shotAt(shots, 1), shotAt(shots, 2)]).toEqual([0, 1, 1]);
  });
  it("keeps the eight longest shots in order", () => {
    const shots = Array.from({ length: 10 }, (_, i) => ({ start: i * 10, end: i * 10 + (i === 3 || i === 5 ? 1 : 5) }));
    expect(pickShots(shots)).toEqual([0, 1, 2, 4, 6, 7, 8, 9]);
  });
});

it("isJpeg looks at the content", () => {
  const good = new Uint8Array(200);
  good.set([0xff, 0xd8, 0xff]);
  good.set([0xff, 0xd9], 198);
  expect(isJpeg(good)).toBe(true);
  expect(isJpeg(new Uint8Array(200))).toBe(false);
  expect(isJpeg(good.slice(0, 150))).toBe(false);
});

it("both languages have the same keys, and no forbidden promise", () => {
  const paths = (v: unknown, p = ""): string[] =>
    v && typeof v === "object" ? Object.entries(v).flatMap(([k, x]) => paths(x, `${p}.${k}`)) : [p];
  expect(paths(kk).sort()).toEqual(paths(ru).sort());
  expect(JSON.stringify([kk, ru])).not.toMatch(/дәл сол жарық|100%|точно такой же свет/i);
});
