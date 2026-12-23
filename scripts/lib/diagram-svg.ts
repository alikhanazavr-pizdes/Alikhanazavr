import type { Analysis } from "../../src/lib/ai/analyze";
import type { Language } from "../../src/lib/ai/prompts";
import { layoutDiagram } from "../../src/lib/lighting/diagram";
import { LABELS } from "./labels";

const SIZE = 800;
const C = { bg: "#1c1c1c", line: "#8a8a8a", text: "#ededed", muted: "#a8a8a8", accent: "#f0b429" };
const escape = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const n = (v: number) => v.toFixed(1);

export function renderDiagram(result: Analysis["result"], language: Language, notice?: string): string {
  const L = LABELS[language];
  const d = layoutDiagram(result, L, { size: SIZE, fontSize: 13, bottomGap: 60 });
  const text = (l: { text: string; x: number; y: number }, color = C.text) =>
    `<text x="${n(l.x)}" y="${n(l.y)}" text-anchor="middle" fill="${color}">${escape(l.text)}</text>`;
  const { at: cam } = d.camera;
  const description = result.sources
    .map((s, i) => `${i + 1}. ${L.role[s.role]}: ${s.fixture}, ${s.azimuth_deg}°, ${s.distance_m} ${L.metres}, ${s.cct_k}K`)
    .join("; ");

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${SIZE} ${SIZE}" role="img" aria-labelledby="desc" font-family="system-ui, sans-serif" font-size="13">
<desc id="desc">${escape(description)}</desc>
<defs><marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0L10 5L0 10z" fill="${C.accent}"/></marker></defs>
<rect width="${SIZE}" height="${SIZE}" fill="${C.bg}"/>
${notice ? text({ text: notice, x: SIZE / 2, y: 24 }, C.accent) : ""}
${d.lamps
  .flatMap(({ beam, uncertain }) =>
    beam
      ? `<line x1="${n(beam.from.x)}" y1="${n(beam.from.y)}" x2="${n(beam.to.x)}" y2="${n(beam.to.y)}" stroke="${C.accent}" stroke-width="2"${uncertain ? ' stroke-dasharray="6 5"' : ""} marker-end="url(#arrow)"/>`
      : [],
  )
  .join("\n")}
${d.grip
  .map(
    (g) =>
      `<line x1="${n(g.at.x - 14)}" y1="${n(g.at.y)}" x2="${n(g.at.x + 14)}" y2="${n(g.at.y)}" stroke="${C.line}" stroke-width="${g.type === "flag" || g.type === "curtain" ? 7 : 3}" transform="rotate(${n(g.angle)} ${n(g.at.x)} ${n(g.at.y)})"/>\n${text(g.label, C.muted)}`,
  )
  .join("\n")}
<circle cx="${d.subject.at.x}" cy="${d.subject.at.y}" r="16" fill="${C.text}"/>
<path d="M${n(cam.x - 13)} ${n(cam.y - 6)}h26v18h-26z M${n(cam.x - 7)} ${n(cam.y - 6)}l-4 -9h22l-4 9z" fill="${C.line}"/>
${d.lamps
  .map(
    (l) => `<circle cx="${n(l.at.x)}" cy="${n(l.at.y)}" r="14" fill="${C.bg}" stroke="${C.accent}" stroke-width="2"${l.uncertain ? ' stroke-dasharray="4 3"' : ""}/>
<text x="${n(l.at.x)}" y="${n(l.at.y + 5)}" text-anchor="middle" fill="${C.text}" font-weight="bold">${l.number}</text>
${text(l.label)}`,
  )
  .join("\n")}
${text(d.subject.label)}
${text(d.camera.label)}
<path d="M24 ${SIZE - 48}v-6h${n(d.scale)}v6" fill="none" stroke="${C.muted}"/>
<text x="${n(30 + d.scale)}" y="${SIZE - 46}" fill="${C.muted}">1 ${L.metres}</text>
${text({ text: L.disclaimer, x: SIZE / 2, y: SIZE - 16 }, C.muted)}
</svg>
`;
}
