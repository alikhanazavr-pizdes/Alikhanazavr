import { fitScale, placeLabel, toPoint, type Box, type Point } from "./geometry";
import type { AiResult, AiSource, ComputedSource } from "./schema";

export type DiagramText = {
  subject: string;
  camera: string;
  role: Record<AiSource["role"], string>;
  grip: Record<AiResult["grip"][number]["type"], string>;
};

type Label = { text: string; x: number; y: number };

export type DiagramLayout = {
  size: number;
  /** Pixels per metre. */
  scale: number;
  subject: { at: Point; label: Label };
  camera: { at: Point; label: Label };
  lamps: {
    id: string;
    number: number;
    at: Point;
    label: Label;
    uncertain: boolean;
    beam: { from: Point; to: Point } | null;
  }[];
  grip: { type: AiResult["grip"][number]["type"]; at: Point; angle: number; label: Label }[];
};

type Plan = { sources: ComputedSource[]; grip: AiResult["grip"]; camera: AiResult["camera"] };

/** One layout for the site, the printout and the terminal tool, so they always agree. */
export function layoutDiagram(
  plan: Plan,
  text: DiagramText,
  options: { size: number; fontSize: number; bottomGap?: number },
): DiagramLayout {
  const { size, fontSize, bottomGap = 0 } = options;
  const center: Point = { x: size / 2, y: size / 2 };
  const radius = size * 0.36;
  const scale = fitScale(
    [plan.camera.distance_m, ...plan.sources.map((s) => s.distance_m), ...plan.grip.map((g) => g.distance_m)],
    radius,
  );
  const at = (azimuth: number, distance: number) => toPoint(azimuth, distance, scale, center);
  const around = (p: Point, r: number): Box => ({ x: p.x - r, y: p.y - r, w: 2 * r, h: 2 * r });

  const cameraAt = at(0, plan.camera.distance_m);
  const lamps = plan.sources.map((s) => ({ s, p: at(s.azimuth_deg, s.distance_m) }));
  const tools = plan.grip.map((g) => ({ g, p: at(g.azimuth_deg, g.distance_m) }));

  const beam = (s: AiSource, p: Point) => {
    if (s.role === "practical") return null;
    // Background light goes to the backdrop, everything else to the subject.
    const background = s.role === "background";
    const target = background ? { x: p.x, y: p.y - 60 } : center;
    const length = Math.hypot(target.x - p.x, target.y - p.y);
    const end = background ? 0 : 26;
    if (length < 20 + end) return null;
    const along = (from: Point, to: Point, px: number): Point => ({
      x: from.x + ((to.x - from.x) * px) / length,
      y: from.y + ((to.y - from.y) * px) / length,
    });
    return { from: along(p, target, 18), to: along(target, p, end) };
  };

  const beams = lamps.map(({ s, p }) => beam(s, p));
  // Labels keep off the beams too: a beam is a row of small boxes.
  const beamBoxes = beams.flatMap((b) => {
    if (!b) return [];
    const count = Math.ceil(Math.hypot(b.to.x - b.from.x, b.to.y - b.from.y) / 6);
    return Array.from({ length: count + 1 }, (_, i) =>
      around({ x: b.from.x + ((b.to.x - b.from.x) * i) / count, y: b.from.y + ((b.to.y - b.from.y) * i) / count }, 3),
    );
  });

  const occupied: Box[] = [
    ...beamBoxes,
    around(center, 20),
    around(cameraAt, 20),
    ...lamps.map(({ p }) => around(p, 16)),
    ...tools.map(({ p }) => around(p, 14)),
  ];
  const label = (anchor: Point, value: string): Label => {
    // 0.62 em is an upper bound for the average letter, so real text cannot be wider.
    const box = placeLabel(anchor, { w: value.length * fontSize * 0.62, h: fontSize * 1.4 }, occupied, {
      w: size,
      h: size - bottomGap,
    });
    occupied.push(box);
    return { text: value, x: box.x + box.w / 2, y: box.y + fontSize };
  };

  return {
    size,
    scale,
    subject: { at: center, label: label(center, text.subject) },
    camera: { at: cameraAt, label: label(cameraAt, `${text.camera} ${Math.round(plan.camera.focal_mm)} mm`) },
    lamps: lamps.map(({ s, p }, i) => ({
      id: s.id,
      number: i + 1,
      at: p,
      label: label(p, `${text.role[s.role]} ${s.cct_k}K`),
      uncertain: s.confidence === "low",
      beam: beams[i] ?? null,
    })),
    grip: tools.map(({ g, p }) => ({ type: g.type, at: p, angle: -g.azimuth_deg, label: label(p, text.grip[g.type]) })),
  };
}
