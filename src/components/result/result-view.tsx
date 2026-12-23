"use client";

import { useLocale, useTranslations } from "next-intl";
import { useState, type KeyboardEvent, type ReactNode } from "react";
import type { StoredResult } from "@/lib/backend/types";
import type { TechniqueCard } from "@/lib/techniques/cards";
import { Diagram } from "../diagram/diagram";
import { Button } from "../ui/button";
import { LampList } from "./lamp-list";
import { usePlanText } from "./plan-text";
import { PrintSheet } from "./print-sheet";

const TABS = ["kit", "gaffer", "prompt", "evidence", "techniques"] as const;
type Tab = (typeof TABS)[number];
const TAB_KEY = {
  kit: "tabKit", gaffer: "tabGaffer", prompt: "tabPrompt", evidence: "tabEvidence", techniques: "tabTechniques",
} as const;

type Props = {
  result: StoredResult;
  techniques: TechniqueCard[];
  /** The frame, or a note that it has expired. */
  frame: ReactNode;
  printFrame: ReactNode;
  rating?: { values: Record<string, boolean>; rate: (id: string, correct: boolean) => void };
  kitActions?: ReactNode;
  actions?: ReactNode;
  initialTab?: Tab;
};

export function ResultView({ result, techniques, frame, printFrame, rating, kitActions, actions, initialTab = "kit" }: Props) {
  const t = useTranslations();
  const text = usePlanText();
  const [tab, setTab] = useState<Tab>(initialTab);
  const [active, setActive] = useState<string | null>(null);

  function pickOnDiagram(id: string) {
    setTab("kit");
    setActive(id === active ? null : id);
    requestAnimationFrame(() => document.querySelector(`[data-row="${CSS.escape(id)}"]`)?.scrollIntoView({ block: "nearest", behavior: "smooth" }));
  }

  function onTabKey(event: KeyboardEvent) {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const next = TABS[(TABS.indexOf(tab) + step + TABS.length) % TABS.length]!;
    setTab(next);
    document.getElementById(`tab-${next}`)?.focus();
  }

  const steps = [...result.setup_steps].sort((a, b) => a.order - b.order);
  const numberOf = (id: string | null) => result.sources.findIndex((s) => s.id === id) + 1;

  return (
    <>
      <div className="grid gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] print:hidden">
        <div className="lg:sticky lg:top-6 lg:self-start">
          <div className="overflow-hidden rounded-md border border-line">{frame}</div>
          <figure className="mt-4">
            <div className="rounded-md border border-line bg-panel">
              <Diagram result={result} active={active} onPick={pickOnDiagram} />
            </div>
            <h2 className="sr-only">{t("result.diagram")}</h2>
            <ul className="sr-only" aria-label={t("result.lampList")}>
              {result.sources.map((s, i) => (
                <li key={s.id}>{i + 1}. {t(`plan.role.${s.role}`)}: {s.fixture}, {text.position(s)}, {s.cct_k}K, {text.power(s)}</li>
              ))}
            </ul>
            <figcaption className="mt-3 text-sm text-muted">
              <p>{t("plan.disclaimer")}</p>
              {result.sources.some((s) => s.confidence === "low") && <p className="mt-1">{t("result.dashed")}</p>}
            </figcaption>
          </figure>
          <div className="mt-5 flex flex-wrap gap-3">
            <Button onClick={() => window.print()}>{t("result.pdf")}</Button>
            {actions}
          </div>
        </div>

        <div className="min-w-0">
          <p className="mb-5 text-lg">{result.scene.summary}</p>
          <div role="tablist" aria-label={t("result.tabs")} onKeyDown={onTabKey} className="mb-6 flex gap-x-5 overflow-x-auto border-b border-line">
            {TABS.map((name) => (
              <button
                key={name}
                id={`tab-${name}`}
                type="button"
                role="tab"
                aria-selected={tab === name}
                aria-controls="tab-panel"
                tabIndex={tab === name ? 0 : -1}
                onClick={() => setTab(name)}
                className="-mb-px min-h-11 shrink-0 border-b-2 border-transparent text-muted hover:text-ink focus-visible:-outline-offset-2 aria-selected:border-accent aria-selected:text-ink"
              >
                {t(`result.${TAB_KEY[name]}`)}
              </button>
            ))}
          </div>

          <div role="tabpanel" id="tab-panel" aria-labelledby={`tab-${tab}`} className="grid gap-6">
            {tab === "kit" && (
              <>
                {kitActions}
                {result.dropped && result.dropped.length > 0 && (
                  <div className="rounded-md border border-accent bg-panel px-4 py-3">
                    <p>{t("result.dropped")}</p>
                    <ul className="mt-1 list-disc pl-5">
                      {result.dropped.map((d, i) => <li key={i}>{t(`plan.role.${d.role}`)}: {d.fixture}</li>)}
                    </ul>
                  </div>
                )}
                <LampList sources={result.sources} active={active} onPick={setActive} rating={rating} />
                <p>{t("plan.meter")} <span className="text-muted">{t("plan.modifierNote")}</span></p>
                {result.grip.length > 0 && (
                  <Section title={t("plan.sections.grip")}>
                    <ul className="grid gap-2">
                      {result.grip.map((g, i) => (
                        <li key={i}>
                          <strong className="font-semibold">{t(`plan.grip.${g.type}`)}</strong>, {text.side(g.azimuth_deg)}, {g.distance_m} {t("plan.metres")}. {g.purpose}
                        </li>
                      ))}
                    </ul>
                  </Section>
                )}
              </>
            )}

            {tab === "gaffer" && (
              <>
                <Safety notes={result.safety_notes} />
                <Section title={t("plan.sections.steps")}>
                  <ol className="grid gap-5">
                    {steps.map((s, i) => (
                      <li key={i} className="grid grid-cols-[1.75rem_1fr]">
                        <span className="font-semibold text-accent tabular-nums">{i + 1}.</span>
                        <div>
                          <p>{s.action}{numberOf(s.source_id) > 0 && <span className="text-muted"> (№{numberOf(s.source_id)})</span>}</p>
                          <p className="mt-1 text-muted">{t("plan.sections.check")}: {s.check}</p>
                        </div>
                      </li>
                    ))}
                  </ol>
                </Section>
                <Section title={t("plan.sections.budget")}>
                  <ul className="grid gap-2">
                    {result.sources.map((s, i) => <li key={s.id}>№{i + 1} {t(`plan.role.${s.role}`)}: {s.budget_alternative}</li>)}
                  </ul>
                </Section>
              </>
            )}

            {tab === "prompt" && <PromptPanel prompt={result.ai_prompt_en} />}

            {tab === "evidence" && (
              <>
                <Section title={t("plan.sections.evidence")}>
                  <ul className="grid gap-3">
                    {result.evidence.map((e) => {
                      const used = result.sources.flatMap((s, i) => (s.evidence_ids.includes(e.id) ? [`№${i + 1}`] : []));
                      return <li key={e.id}>{e.observation}{used.length > 0 && <span className="text-muted"> ({used.join(", ")})</span>}</li>;
                    })}
                  </ul>
                </Section>
                {result.uncertainties.length > 0 && (
                  <Section title={t("plan.sections.unsure")}>
                    <ul className="grid gap-2">{result.uncertainties.map((u, i) => <li key={i}>{u}</li>)}</ul>
                  </Section>
                )}
                <Section title={t("plan.sections.grading")}><p>{result.grading_notes}</p></Section>
              </>
            )}

            {tab === "techniques" && <Techniques result={result} cards={techniques} />}
          </div>
        </div>
      </div>
      <PrintSheet result={result} frame={printFrame} />
    </>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h3 className="mb-3 text-lg font-semibold">{title}</h3>
      {children}
    </section>
  );
}

function Safety({ notes }: { notes: string[] }) {
  const t = useTranslations("plan");
  if (notes.length === 0) return null;
  return (
    <section className="rounded-md border border-accent bg-panel px-4 py-3">
      <h3 className="mb-2 font-semibold text-accent">{t("sections.safety")}</h3>
      <ul className="grid gap-1">{notes.map((n, i) => <li key={i}>{n}</li>)}</ul>
    </section>
  );
}

function PromptPanel({ prompt }: { prompt: string }) {
  const t = useTranslations("result");
  const [state, setState] = useState<"copied" | "copyFailed" | null>(null);
  return (
    <div className="grid justify-items-start gap-4">
      <p className="text-muted">{t("promptNote")}</p>
      <p lang="en" className="w-full rounded-md border border-line bg-panel p-4 leading-relaxed select-all">{prompt}</p>
      <div className="flex items-center gap-4">
        <Button kind="primary" onClick={() => navigator.clipboard.writeText(prompt).then(() => setState("copied"), () => setState("copyFailed"))}>
          {t("copy")}
        </Button>
        <span role="status">{state && t(state)}</span>
      </div>
    </div>
  );
}

function Techniques({ result, cards }: { result: StoredResult; cards: TechniqueCard[] }) {
  const t = useTranslations();
  const locale = useLocale();
  if (cards.length === 0) return <p className="text-muted">{t("result.noTechniques")}</p>;
  return (
    <>
      {cards.map((c) => {
        const rows = [
          [t("result.signs"), c.visual_signs],
          [t("result.setup"), c.setup],
          [t("plan.columns.4"), c.kelvin_note],
          [t("result.budget"), c.budget_version],
        ] as const;
        const match = result.techniques.find((x) => x.id === c.id)?.match;
        return (
          <article key={c.id} className="border-b border-line pb-6">
            <p className="text-sm text-muted">
              {t("result.resembles")}{match && `, ${t("plan.columns.7").toLowerCase()}: ${t(`plan.confidence.${match}`)}`}
            </p>
            <h3 className="text-lg font-semibold">{locale === "kk" ? c.name_kk : c.name_ru}</h3>
            {c.credited_to && <p className="text-muted">{c.credited_to[locale]}{c.role && `, ${c.role[locale]}`}</p>}
            {c.status === "draft" && <p className="mt-1 text-sm text-accent">{t("result.draft")}</p>}
            <dl className="mt-3 grid gap-3">
              {rows.map(([name, value]) => (
                <div key={name}>
                  <dt className="text-sm text-muted">{name}</dt>
                  <dd className={value ? "" : "text-muted"}>{value?.[locale] ?? t("result.missing")}</dd>
                </div>
              ))}
            </dl>
            {c.source_url && (
              <a href={c.source_url} target="_blank" rel="noreferrer" className="mt-3 inline-flex min-h-11 items-center underline underline-offset-4">{t("result.source")}</a>
            )}
          </article>
        );
      })}
    </>
  );
}
