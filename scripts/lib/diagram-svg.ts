import type { Analysis } from "../../src/lib/ai/analyze";
import type { Language } from "../../src/lib/ai/prompts";
import { fitScale, placeLabel, toPoint, type Box, type Point } from "../../src/lib/lighting/geometry";
import { LABELS } from "./labels";

const SIZE = 800;
const RADIUS = 290;
const TEXT_H = 18;
const COLORS = { bg: "#1c1c1c", line: "#8a8a8a", text: "#ededed", muted: "#a8a8a8", accent: "#f0b429" };

const escape = (s: string) =>
  s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const n = (v: number) => v.toFixed(1);
/** Upper bound of the rendered width at 13px, so labels cannot touch. */
const textWidth = (s: string) => s.length * 8;

export function renderDiagram(result: Analysis["result"], language: Language, notice?: string): string {
  const L = LABELS[language];
  const center: Point = { x: SIZE / 2, y: SIZE / 2 };
  const { sources, grip, camera } = result;
  const scale = fitScale([camera.distance_m, ...sources.map((s) => s.distance_m), ...grip.map((g) => g.distance_m)], RADIUS);
  const at = (azimuth: number, distance: number) => toPoint(azimuth, distance, scale, center);
  const around = (p: Point, r: number): Box => ({ x: p.x - r, y: p.y - r, w: 2 * r, h: 2 * r });

  const cameraAt = at(0, camera.distance_m);
  const lamps = sources.map((s, i) => ({ s, number: i + 1, p: at(s.azimuth_deg, s.distance_m) }));
  const tools = grip.map((g) => ({ g, p: at(g.azimuth_deg, g.distance_m) }));

  const occupied: Box[] = [
    around(center, 20),
    around(cameraAt, 20),
    ...lamps.map(({ p }) => around(p, 16)),
    ...tools.map(({ p }) => around(p, 14)),
  ];
  const canvas = { w: SIZE, h: SIZE - 60 };
  const label = (anchor: Point, text: string, color = COLORS.text): string => {
    const box = placeLabel(anchor, { w: textWidth(text), h: TEXT_H }, occupied, canvas);
    occupied.push(box);
    return `<text x="${n(box.x + box.w / 2)}" y="${n(box.y + 13)}" text-anchor="middle" fill="${color}">${escape(text)}</text>`;
  };

  const beams = lamps.map(({ s, p }) => {
    if (s.role === "practical") return "";
    // Background light goes to the backdrop, everything else to the subject.
    const target = s.role === "background" ? { x: p.x, y: p.y - 60 } : center;
    const length = Math.hypot(target.x - p.x, target.y - p.y) || 1;
    const point = (from: Point, to: Point, px: number) => ({
      x: from.x + ((to.x - from.x) * px) / length,
      y: from.y + ((to.y - from.y) * px) / length,
    });
    const a = point(p, target, 18);
    const b = point(target, p, s.role === "background" ? 0 : 26);
    const dash = s.confidence === "low" ? ' stroke-dasharray="6 5"' : "";
    return `<line x1="${n(a.x)}" y1="${n(a.y)}" x2="${n(b.x)}" y2="${n(b.y)}" stroke="${COLORS.accent}" stroke-width="2"${dash} marker-end="url(#arrow)"/>`;
  });

  const lampMarks = lamps.map(({ s, number, p }) => {
    const dash = s.confidence === "low" ? ' stroke-dasharray="4 3"' : "";
    return `<circle cx="${n(p.x)}" cy="${n(p.y)}" r="14" fill="${COLORS.bg}" stroke="${COLORS.accent}" stroke-width="2"${dash}/>
<text x="${n(p.x)}" y="${n(p.y + 5)}" text-anchor="middle" fill="${COLORS.text}" font-weight="bold">${number}</text>`;
  });

  const toolMarks = tools.map(({ g, p }) => {
    // Panels stand across the line that goes to the subject.
    const width = g.type === "flag" || g.type === "curtain" ? 7 : 3;
    return `<line x1="${n(p.x - 14)}" y1="${n(p.y)}" x2="${n(p.x + 14)}" y2="${n(p.y)}" stroke="${COLORS.line}" stroke-width="${width}" transform="rotate(${n(-g.azimuth_deg)} ${n(p.x)} ${n(p.y)})"/>`;
  });

  const labels = [
    label(center, L.subject),
    label(cameraAt, `${L.camera} ${camera.focal_mm} mm`),
    ...lamps.map(({ s, p }) => label(p, `${L.role[s.role]} · ${s.cct_k}K`)),
    ...tools.map(({ g, p }) => label(p, L.grip[g.type], COLORS.muted)),
  ];

  const description = lamps
    .map(({ s, number }) => `${number}. ${L.role[s.role]}: ${s.fixture}, ${s.azimuth_deg}°, ${s.distance_m} ${L.metres}, ${s.cct_k}K`)
    .join("; ");

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${SIZE} ${SIZE}" role="img" aria-labelledby="desc" font-family="system-ui, sans-serif" font-size="13">
<desc id="desc">${escape(description)}</desc>
<defs><marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0L10 5L0 10z" fill="${COLORS.accent}"/></marker></defs>
<rect width="${SIZE}" height="${SIZE}" fill="${COLORS.bg}"/>
${notice ? `<text x="${SIZE / 2}" y="24" text-anchor="middle" fill="${COLORS.accent}">${escape(notice)}</text>` : ""}
${beams.join("\n")}
${toolMarks.join("\n")}
<circle cx="${center.x}" cy="${center.y}" r="16" fill="${COLORS.text}"/>
<path d="M${n(cameraAt.x - 13)} ${n(cameraAt.y - 6)}h26v18h-26z M${n(cameraAt.x - 7)} ${n(cameraAt.y - 6)}l-4 -9h22l-4 9z" fill="${COLORS.line}"/>
${lampMarks.join("\n")}
${labels.join("\n")}
<path d="M24 ${SIZE - 48}v-6h${n(scale)}v6" fill="none" stroke="${COLORS.muted}"/>
<text x="${n(30 + scale)}" y="${SIZE - 46}" fill="${COLORS.muted}">1 ${L.metres}</text>
<text x="${SIZE / 2}" y="${SIZE - 16}" text-anchor="middle" fill="${COLORS.muted}">${escape(L.disclaimer)}</text>
</svg>
`;
}
