import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import type { StoredResult } from "@/lib/backend/types";
import { Diagram } from "../diagram/diagram";
import { usePlanText } from "./plan-text";

/** A4 on white: frame, diagram, table, steps. Uses the same data and wording as the screen. */
export function PrintSheet({ result, frame }: { result: StoredResult; frame: ReactNode }) {
  const t = useTranslations();
  const text = usePlanText();
  const head = [0, 1, 2, 3, 4, 5, 6, 7] as const;
  return (
    <div data-testid="print" className="hidden text-[9pt] leading-snug print:block">
      <h1 className="text-[14pt] font-semibold">{t("result.title")}</h1>
      <p className="mb-3">{result.scene.summary}</p>
      <div className="mb-2 grid grid-cols-2 items-center gap-4">
        <div>{frame}</div>
        <div className="border border-line"><Diagram result={result} /></div>
      </div>
      <p className="mb-3 text-muted">{t("plan.disclaimer")}</p>

      <table className="mb-2 w-full border-collapse text-[8pt]">
        <thead>
          <tr>{head.map((i) => <th key={i} className="border border-line bg-raised p-1 text-left">{t(`plan.columns.${i}`)}</th>)}</tr>
        </thead>
        <tbody>
          {result.sources.map((s, i) => (
            <tr key={s.id} className="break-inside-avoid align-top">
              {[
                `${i + 1}`, t(`plan.role.${s.role}`), s.modifier ? `${s.fixture} + ${s.modifier}` : s.fixture,
                text.position(s), `${s.cct_k}K`, text.gel(s), text.power(s), t(`plan.confidence.${s.confidence}`),
              ].map((cell, j) => <td key={j} className="border border-line p-1">{cell}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mb-3">{t("plan.meter")} {t("plan.modifierNote")}</p>

      {result.sources.some((s) => s.warnings.length > 0) && (
        <List title={t("plan.sections.warnings")} items={result.sources.flatMap((s, i) => s.warnings.map((w) => `№${i + 1}: ${text.warning(w)}`))} />
      )}
      <List title={t("plan.sections.safety")} items={result.safety_notes} />
      <List title={t("plan.sections.grip")} items={result.grip.map((g) => `${t(`plan.grip.${g.type}`)}, ${text.side(g.azimuth_deg)}, ${g.distance_m} ${t("plan.metres")}: ${g.purpose}`)} />
      <h2 className="mt-3 mb-1 text-[11pt] font-semibold break-after-avoid">{t("plan.sections.steps")}</h2>
      <ol className="list-decimal pl-5">
        {[...result.setup_steps].sort((a, b) => a.order - b.order).map((s, i) => (
          <li key={i} className="mb-1 break-inside-avoid">{s.action} <span className="text-muted">{t("plan.sections.check")}: {s.check}</span></li>
        ))}
      </ol>
    </div>
  );
}

function List({ title, items }: { title: string; items: string[] }) {
  if (items.length === 0) return null;
  return (
    <section className="mb-2 break-inside-avoid">
      <h2 className="mb-1 text-[11pt] font-semibold">{title}</h2>
      <ul className="list-disc pl-5">{items.map((item, i) => <li key={i}>{item}</li>)}</ul>
    </section>
  );
}
