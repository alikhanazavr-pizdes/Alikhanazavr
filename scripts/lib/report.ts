import type { Analysis } from "../../src/lib/ai/analyze";
import type { Language } from "../../src/lib/ai/prompts";
import type { ComputedSource } from "../../src/lib/lighting/schema";
import { LABELS, warningText } from "./labels";

const signed = (v: number) => (v > 0 ? `+${v}` : `${v}`);

function table(rows: string[][]): string {
  const widths = rows[0]!.map((_, i) => Math.max(...rows.map((r) => r[i]!.length)));
  const line = (r: string[]) => r.map((c, i) => c.padEnd(widths[i]!)).join(" │ ").trimEnd();
  return [line(rows[0]!), widths.map((w) => "─".repeat(w)).join("─┼─"), ...rows.slice(1).map(line)].join("\n");
}

export function renderReport(result: Analysis["result"], language: Language): string {
  const L = LABELS[language];
  const S = L.sections;

  if (!result.readable) return [L.unreadable, ...result.uncertainties.map((u) => `- ${u}`)].join("\n");

  const side = (deg: number) => {
    const a = Math.abs(deg);
    if (a <= 10) return L.side.camera;
    if (a >= 170) return L.side.behind;
    return deg < 0 ? L.side.left : L.side.right;
  };
  const power = (s: ComputedSource) =>
    s.dimmer_pct === null ? `${signed(s.stops_vs_key)} ${L.stop}` : `${s.dimmer_pct}% (${signed(s.stops_vs_key)} ${L.stop})`;

  const rows = result.sources.map((s, i) => [
    `${i + 1}`,
    L.role[s.role],
    s.modifier ? `${s.fixture} + ${s.modifier}` : s.fixture,
    `${side(s.azimuth_deg)} ${s.azimuth_deg}°, ${s.distance_m} ${L.metres}, ${L.height} ${s.height_m} ${L.metres}`,
    `${s.cct_k}K`,
    s.gel ? `${s.gel.name} (${signed(s.gel.mired)})` : s.warnings.includes("fixture_cct_unknown") ? "?" : L.noGel,
    power(s),
    L.confidence[s.confidence],
  ]);

  const list = (title: string, items: string[]) => (items.length ? `\n${title}:\n${items.map((i) => `- ${i}`).join("\n")}` : "");
  return [
    `${S.scene}: ${result.scene.summary}\n`,
    table([L.columns, ...rows]),
    `\n${L.meter} ${L.modifierNote}`,
    list(S.warnings, result.sources.flatMap((s, i) => s.warnings.map((w) => `№${i + 1}: ${warningText(w, L)}`))),
    list(S.grip, result.grip.map((g) => `${L.grip[g.type]}, ${side(g.azimuth_deg)} ${g.azimuth_deg}°, ${g.distance_m} ${L.metres}: ${g.purpose}`)),
    `\n${S.steps}:`,
    ...[...result.setup_steps].sort((a, b) => a.order - b.order).map((s) => `${s.order}. ${s.action}\n   ${S.check}: ${s.check}`),
    list(S.safety, result.safety_notes),
    list(S.budget, result.sources.map((s, i) => `№${i + 1}: ${s.budget_alternative}`)),
    list(S.evidence, result.evidence.map((e) => `[${e.id}] ${e.observation}`)),
    list(S.unsure, result.uncertainties),
    `\n${S.grading}: ${result.grading_notes}`,
    `\n${S.prompt}:\n${result.ai_prompt_en}`,
    `\n${L.disclaimer}`,
  ]
    .filter(Boolean)
    .join("\n");
}
