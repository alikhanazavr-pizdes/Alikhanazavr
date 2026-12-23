"use client";

import { useTranslations } from "next-intl";
import { useCallback, useEffect, useState } from "react";
import { Link, useRouter } from "@/i18n/routing";
import type { AnalysisStatus, Feedback, StoredResult } from "@/lib/backend/types";
import type { TechniqueCard } from "@/lib/techniques/cards";
import { api, errorCode, type ClientErrorCode } from "../ui/api";
import { Button, buttonClass } from "../ui/button";
import { LoginForm } from "../ui/login-form";
import { Notice } from "../ui/notice";
import { ResultView } from "./result-view";

const POLL_MS = 2000;
/** A job that is still queued after this long was never picked up. */
const STUCK_MS = 60_000;
const FAILURES = ["refused", "truncated", "invalid_output", "ai_unavailable", "frames_missing", "timeout"] as const;
type Failure = (typeof FAILURES)[number];

type Waiting = { status: Exclude<AnalysisStatus, "done">; error_code: string | null };
type Done = {
  status: "done"; goal: "shoot" | "ai" | "both"; result: StoredResult; feedback: Feedback[];
  frames: string[]; techniques: TechniqueCard[]; has_equipment: boolean;
};

export function AnalysisView({ id }: { id: string }) {
  const t = useTranslations();
  const [data, setData] = useState<Waiting | Done | null>(null);
  const [error, setError] = useState<ClientErrorCode | null>(null);
  const [stuck, setStuck] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const retry = useCallback(() => {
    setError(null);
    setAttempt((n) => n + 1);
  }, []);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    let stopped = false;
    const started = Date.now();
    const poll = async () => {
      try {
        const next = await api<Waiting | Done>(`/api/analyses/${id}`);
        if (stopped) return;
        setData(next);
        setError(null);
        if (next.status === "done" || next.status === "failed") return;
        if (next.status === "queued" && Date.now() - started > STUCK_MS) return setStuck(true);
      } catch (e) {
        if (stopped) return;
        const code = errorCode(e);
        setError(code);
        // A lost connection is worth waiting for; the job goes on without us.
        if (code !== "offline" && code !== "server") return;
      }
      timer = setTimeout(poll, POLL_MS);
    };
    void poll();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [id, attempt]);

  const again = <Link href="/new" className={buttonClass("primary")}>{t("result.again")}</Link>;

  if (error === "unauthorized") return <LoginForm reason={t("history.login")} onDone={retry} />;
  if (error && !(data && (error === "offline" || error === "server"))) {
    return (
      <div className="grid justify-items-start gap-5">
        <Notice tone="error">{t(`error.${error}`)}</Notice>
        <Button onClick={retry}>{t("common.retry")}</Button>
      </div>
    );
  }
  if (!data) return <p role="status" className="text-muted">{t("common.loading")}</p>;
  if (data.status === "done") {
    return data.result.readable ? <Ready id={id} data={data} /> : <Unreadable reasons={data.result.uncertainties}>{again}</Unreadable>;
  }
  if (data.status === "failed" || stuck) {
    const reason: Failure = FAILURES.find((f) => f === data.error_code) ?? "ai_unavailable";
    return (
      <div className="grid justify-items-start gap-5">
        <Notice tone="error">
          <p>{stuck ? t("status.stuck") : t(`failed.${reason}`)}</p>
          {!stuck && <p className="mt-1 text-muted">{t("failed.refund")}</p>}
        </Notice>
        {again}
      </div>
    );
  }

  const steps = ["queued", "analyzing", "checking"] as const;
  return (
    <div className="py-10">
      <div role="status" className="text-xl">{t(`status.${data.status}`)}</div>
      <div aria-hidden className="mt-6 grid max-w-md grid-cols-3 gap-2">
        {steps.map((s, i) => {
          const now = steps.indexOf(data.status as (typeof steps)[number]);
          return <span key={s} className={`h-1.5 rounded-full ${i < now ? "bg-accent" : i === now ? "animate-pulse bg-accent" : "bg-raised"}`} />;
        })}
      </div>
      <p className="mt-6 max-w-prose text-muted">{t("status.wait")}</p>
      {error && <div className="mt-6"><Notice tone="error">{t(`error.${error}`)}</Notice></div>}
    </div>
  );
}

function Unreadable({ reasons, children }: { reasons: string[]; children: React.ReactNode }) {
  const t = useTranslations("plan");
  return (
    <div className="grid justify-items-start gap-5">
      <h1 className="text-2xl font-semibold">{t("unreadable")}</h1>
      <ul className="grid max-w-prose gap-2 text-muted">{reasons.map((r, i) => <li key={i}>{r}</li>)}</ul>
      {children}
    </div>
  );
}

function Ready({ id, data }: { id: string; data: Done }) {
  const t = useTranslations();
  const router = useRouter();
  const [result, setResult] = useState(data.result);
  const [ratings, setRatings] = useState(() => Object.fromEntries(data.feedback.map((f) => [f.source_id, f.is_correct])));
  const [broken, setBroken] = useState<string[]>([]);
  const [error, setError] = useState<ClientErrorCode | null>(null);
  const [busy, setBusy] = useState(false);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (e) {
      setError(errorCode(e));
    } finally {
      setBusy(false);
    }
  }
  const adapt = (kit: "profile" | "original") =>
    run(async () => setResult((await api<{ result: StoredResult }>(`/api/analyses/${id}/adapt`, "POST", { kit })).result));

  // A signed link can expire while the page is open, so a broken picture counts as expired.
  const frames = data.frames.filter((f) => !broken.includes(f));
  const picture = (url: string) => (
    // eslint-disable-next-line @next/next/no-img-element -- private, short-lived link
    <img key={url} src={url} alt={t("result.frame")} className="block w-full" onError={() => setBroken((b) => [...b, url])} />
  );

  return (
    <>
      <h1 className="mb-6 text-2xl font-semibold print:hidden">{t("result.title")}</h1>
      {error && <div className="mb-6 print:hidden"><Notice tone="error">{t(`error.${error}`)}</Notice></div>}
      <ResultView
        result={result}
        techniques={data.techniques}
        initialTab={data.goal === "ai" ? "prompt" : "kit"}
        frame={
          frames.length > 0 ? (
            <div className={frames.length > 1 ? "grid grid-cols-2 gap-px bg-line [&>img:first-child]:col-span-2" : ""}>{frames.map(picture)}</div>
          ) : (
            <p className="bg-panel px-4 py-10 text-center text-muted">{t("result.frameExpired")}</p>
          )
        }
        printFrame={frames[0] ? picture(frames[0]) : null}
        rating={{
          values: ratings,
          rate: (source_id, is_correct) =>
            void run(async () => {
              await api("/api/feedback", "POST", { analysis_id: id, source_id, is_correct });
              setRatings((r) => ({ ...r, [source_id]: is_correct }));
            }),
        }}
        kitActions={
          <div className="flex flex-wrap items-center gap-3">
            {data.has_equipment ? (
              <Button disabled={busy} onClick={() => void adapt("profile")}>{t("result.adapt")}</Button>
            ) : (
              <p className="text-muted">
                {t("result.adaptEmpty")} <Link href="/settings" className="text-ink underline underline-offset-4">{t("nav.settings")}</Link>
              </p>
            )}
            {result.dropped && <Button disabled={busy} onClick={() => void adapt("original")}>{t("result.original")}</Button>}
          </div>
        }
        actions={
          <Button
            disabled={busy}
            onClick={() => {
              if (!window.confirm(t("result.deleteConfirm"))) return;
              void run(async () => {
                await api(`/api/analyses/${id}`, "DELETE");
                router.push("/history");
              });
            }}
          >
            {t("result.delete")}
          </Button>
        }
      />
    </>
  );
}
