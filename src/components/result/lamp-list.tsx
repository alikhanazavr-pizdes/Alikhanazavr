"use client";

import { useTranslations } from "next-intl";
import type { StoredResult } from "@/lib/backend/types";
import { usePlanText } from "./plan-text";

type Props = {
  sources: StoredResult["sources"];
  active: string | null;
  onPick: (id: string | null) => void;
  /** Absent in the public example. */
  rating?: { values: Record<string, boolean>; rate: (id: string, correct: boolean) => void };
};

export function LampList({ sources, active, onPick, rating }: Props) {
  const t = useTranslations();
  const text = usePlanText();
  return (
    <ol className="divide-y divide-line border-y border-line">
      {sources.map((s, i) => {
        const facts: [string, string][] = [
          [t("result.modifier"), s.modifier ?? "—"],
          [t("plan.columns.3"), text.position(s)],
          [t("plan.columns.4"), `${s.cct_k}K`],
          [t("plan.columns.5"), text.gel(s)],
          [t("result.power"), text.power(s)],
          [t("plan.columns.7"), t(`plan.confidence.${s.confidence}`)],
        ];
        return (
          <li key={s.id} data-row={s.id} className={active === s.id ? "bg-raised" : ""}>
            <button
              type="button"
              aria-pressed={active === s.id}
              onClick={() => onPick(active === s.id ? null : s.id)}
              className="flex w-full items-center gap-3 px-3 pt-4 pb-2 text-left"
            >
              <span className={`grid size-8 shrink-0 place-items-center rounded-full border-2 border-accent font-bold ${s.confidence === "low" ? "border-dashed" : ""} ${active === s.id ? "bg-accent text-on-accent" : ""}`}>
                {i + 1}
              </span>
              <span className="min-w-0">
                <span className="block font-semibold">{t(`plan.role.${s.role}`)}</span>
                <span className="block break-words text-muted">{s.fixture}</span>
              </span>
            </button>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-3 px-3 pb-3 sm:grid-cols-3">
              {facts.map(([name, value]) => (
                <div key={name} className="min-w-0">
                  <dt className="text-sm text-muted">{name}</dt>
                  <dd className="break-words tabular-nums">{value}</dd>
                </div>
              ))}
            </dl>
            {s.warnings.length > 0 && (
              <ul className="px-3 pb-3 text-sm text-muted">
                {s.warnings.map((w) => <li key={w} className="before:mr-2 before:text-accent before:content-['!']">{text.warning(w)}</li>)}
              </ul>
            )}
            {rating && (
              <div role="group" aria-label={`${i + 1}. ${t("result.isCorrect")}`} className="flex flex-wrap items-center gap-2 px-3 pb-4 text-sm">
                <span className="text-muted">{s.id in rating.values ? t("result.thanks") : t("result.isCorrect")}</span>
                {([true, false] as const).map((value) => (
                  <button
                    key={String(value)}
                    type="button"
                    aria-pressed={rating.values[s.id] === value}
                    onClick={() => rating.rate(s.id, value)}
                    className="min-h-11 rounded-md border border-line px-4 hover:border-ink aria-pressed:border-accent aria-pressed:bg-raised"
                  >
                    {t(value ? "result.correct" : "result.wrong")}
                  </button>
                ))}
              </div>
            )}
          </li>
        );
      })}
    </ol>
  );
}
