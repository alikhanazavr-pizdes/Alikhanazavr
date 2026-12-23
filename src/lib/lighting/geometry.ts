export type Point = { x: number; y: number };
export type Box = Point & { w: number; h: number };

/** Subject at the origin, camera at 0 deg (bottom of the screen), negative = camera left. */
export function toPoint(azimuthDeg: number, distanceM: number, scale = 1, center: Point = { x: 0, y: 0 }): Point {
  const a = (azimuthDeg * Math.PI) / 180;
  return { x: center.x + distanceM * scale * Math.sin(a), y: center.y + distanceM * scale * Math.cos(a) };
}

/** Pixels per metre so that the farthest object still fits inside `radiusPx`. */
export function fitScale(distancesM: readonly number[], radiusPx: number): number {
  return radiusPx / Math.max(1, ...distancesM);
}

export const overlaps = (a: Box, b: Box): boolean =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/**
 * Greedy label placement: tries spots around the anchor at growing distance and
 * takes the first one that is inside the canvas and hits nothing in `occupied`.
 */
export function placeLabel(
  anchor: Point,
  size: { w: number; h: number },
  occupied: readonly Box[],
  canvas: { w: number; h: number },
): Box {
  let fallback: Box | null = null;
  for (let gap = 20; gap <= 200; gap += 10) {
    for (const deg of [90, -90, 180, 0, 45, -45, 135, -135]) {
      const c = toPoint(deg, 1, 1);
      const box: Box = {
        x: anchor.x + c.x * (gap + size.w / 2) - size.w / 2,
        y: anchor.y + c.y * (gap + size.h / 2) - size.h / 2,
        ...size,
      };
      const inside = box.x >= 0 && box.y >= 0 && box.x + box.w <= canvas.w && box.y + box.h <= canvas.h;
      if (!inside) continue;
      if (!occupied.some((o) => overlaps(o, box))) return box;
      fallback ??= box;
    }
  }
  return fallback ?? { x: 0, y: 0, ...size };
}
