import { describe, expect, it } from "vitest";
import { gelNeeded, matchColor, mired, pickGel, sourceCct } from "../../src/lib/lighting/color";
import { computeDimmers, dimmedTungstenCct, modifierFactor, type DimmerInput } from "../../src/lib/lighting/dimmer";
import { overlaps, placeLabel, toPoint, type Box } from "../../src/lib/lighting/geometry";

const lamp = (o: Partial<DimmerInput>): DimmerInput => ({
  id: "key", isKey: false, lux_1m: 10000, distance_m: 1, factor: 1, stops_vs_key: 0, ...o,
});

describe("color (SPEC 6.4)", () => {
  it("mired(3200) = 312.5", () => expect(mired(3200)).toBe(312.5));
  it("5600K lamp to 3200K needs about +134", () => expect(gelNeeded(3200, 5600)).toBeCloseTo(134, 0));
  it("WB 4300, +80 = 3200K", () => expect(sourceCct(4300, 80)).toEqual({ cct_k: 3200, clamped: false }));
  it("WB 4300, -54 = 5600K", () => expect(sourceCct(4300, -54)).toEqual({ cct_k: 5600, clamped: false }));
});

describe("color limits", () => {
  it("clamps, also when the mired sum is not positive", () => {
    expect(sourceCct(5600, 300)).toEqual({ cct_k: 2100, clamped: false });
    expect(sourceCct(3200, 300)).toEqual({ cct_k: 1800, clamped: true });
    expect(sourceCct(4300, -250)).toEqual({ cct_k: 12000, clamped: true });
  });
  it("offers a gel from 15 mired on", () => {
    expect(pickGel(14.9).gel).toBeNull();
    expect(pickGel(15).gel?.name).toBe("1/8 CTO");
    expect(pickGel(-130).gel?.name).toBe("Full CTB");
  });
  it("needs no gel inside a bi-color range", () => {
    expect(matchColor(3200, "led", null)).toMatchObject({ native_k: 3200, gel: null });
  });
  it("reports what one gel cannot reach", () => {
    expect(matchColor(2600, "hmi", null).warnings).toEqual(["gel_residual:47"]);
  });
  it("does not guess the colour of an unknown lamp", () => {
    expect(matchColor(3200, "unknown", null)).toEqual({ native_k: null, gel: null, warnings: ["fixture_cct_unknown"] });
  });
});

describe("dimmer (SPEC 6.4)", () => {
  it("tungsten at 50% and 25%", () => {
    expect(Math.abs(dimmedTungstenCct(3200, 0.5) - 2940)).toBeLessThan(10);
    expect(Math.abs(dimmedTungstenCct(3200, 0.25) - 2700)).toBeLessThan(10);
  });
  it("key 60%, rim about 39%", () => {
    const out = computeDimmers([
      lamp({ isKey: true, distance_m: 2 }),
      lamp({ id: "rim", lux_1m: 12000, distance_m: 2.5, stops_vs_key: -1 }),
    ]);
    expect(out.get("key")?.level).toBeCloseTo(0.6);
    expect(out.get("rim")?.level).toBeCloseTo(0.39, 2);
  });
});

describe("dimmer limits", () => {
  it("lowers the key when another lamp would exceed 100%", () => {
    const out = computeDimmers([lamp({ isKey: true }), lamp({ id: "rim", lux_1m: 5000, stops_vs_key: 0 })]);
    expect(out.get("key")?.level).toBeCloseTo(0.5);
    expect(out.get("rim")).toEqual({ level: 1, underpowered: false });
  });
  it("flags the weak lamp, not the key, below keyLevel 0.1", () => {
    const out = computeDimmers([lamp({ isKey: true }), lamp({ id: "rim", lux_1m: 500 })]);
    expect(out.get("key")).toEqual({ level: 0.1, underpowered: false });
    expect(out.get("rim")).toEqual({ level: 1, underpowered: true });
  });
  it("gives null for unknown output", () => {
    const one = computeDimmers([lamp({ isKey: true }), lamp({ id: "rim", lux_1m: null })]);
    expect(one.get("rim")?.level).toBeNull();
    expect(one.get("key")?.level).toBeCloseTo(0.6);
    const none = computeDimmers([lamp({ isKey: true, lux_1m: null }), lamp({ id: "rim" })]);
    expect(none.get("rim")?.level).toBeNull();
  });
  it("uses the brightest source when there is no key", () => {
    const out = computeDimmers([lamp({ id: "bg", stops_vs_key: 3 }), lamp({ id: "rim", stops_vs_key: 2 })]);
    expect(out.get("bg")?.level).toBeCloseTo(0.6);
    expect(out.get("rim")?.level).toBeCloseTo(0.3);
  });
  it("modifier factors", () => {
    expect(modifierFactor(null).factor).toBe(1);
    expect(modifierFactor("софтбокс 90 см").factor).toBe(0.4);
    expect(modifierFactor("softbox + grid").factor).toBeCloseTo(0.2);
    expect(modifierFactor("???").known).toBe(false);
  });
});

describe("geometry", () => {
  it("-90 deg at 2 m is camera left (SPEC 6.4)", () => {
    const p = toPoint(-90, 2);
    expect(p.x).toBeCloseTo(-2);
    expect(p.y).toBeCloseTo(0);
  });
  it("camera is at the bottom, 180 deg is behind", () => {
    expect(toPoint(0, 1).y).toBeCloseTo(1);
    expect(toPoint(180, 1).y).toBeCloseTo(-1);
  });
  it("labels of ten lamps in one spot do not overlap", () => {
    const boxes: Box[] = [];
    for (let i = 0; i < 10; i++) {
      boxes.push(placeLabel({ x: 400, y: 400 }, { w: 120, h: 18 }, boxes, { w: 800, h: 800 }));
    }
    expect(boxes.some((a, i) => boxes.some((b, j) => i !== j && overlaps(a, b)))).toBe(false);
  });
});
