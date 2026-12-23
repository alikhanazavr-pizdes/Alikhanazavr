"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useCallback, useEffect, useState } from "react";
import { Link } from "@/i18n/routing";
import type { AnalysisStatus } from "@/lib/backend/types";
import { api, errorCode, type ClientErrorCode } from "./ui/api";
import { Button, buttonClass } from "./ui/button";
import { LoginForm } from "./ui/login-form";
import { Notice } from "./ui/notice";
import { useSession } from "./ui/session";

type Item = { id: string; status: AnalysisStatus; created_at: string; summary: string | null };

export function History() {
  const t = useTranslations();
  const format = useFormatter();
  const { user, loading } = useSession();
  const [items, setItems] = useState<Item[] | null>(null);
  const [error, setError] = useState<ClientErrorCode | null>(null);

  const load = useCallback(() => {
    setError(null);
    api<{ analyses: Item[] }>("/api/analyses").then((r) => setItems(r.analyses), (e) => setError(errorCode(e)));
  }, []);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- loads once the user is known
  useEffect(() => void (user && load()), [user, load]);

  if (!loading && !user) return <LoginForm reason={t("history.login")} onDone={() => {}} />;
  return (
    <>
      <h1 className="mb-6 text-2xl font-semibold">{t("history.title")}</h1>
      {error ? (
        <div className="grid justify-items-start gap-4">
          <Notice tone="error">{t(`error.${error}`)}</Notice>
          <Button onClick={load}>{t("common.retry")}</Button>
        </div>
      ) : items === null ? (
        <p role="status" className="text-muted">{t("common.loading")}</p>
      ) : items.length === 0 ? (
        <div className="grid justify-items-start gap-5">
          <p className="text-muted">{t("history.empty")}</p>
          <Link href="/new" className={buttonClass("primary")}>{t("home.start")}</Link>
        </div>
      ) : (
        <ul className="divide-y divide-line border-y border-line">
          {items.map((item) => (
            <li key={item.id}>
              <Link href={`/analysis/${item.id}`} className="grid gap-1 py-4 hover:bg-panel sm:grid-cols-[1fr_auto] sm:gap-6 sm:px-3">
                <span>{item.summary ?? t("history.untitled")}</span>
                <span className="text-sm text-muted">
                  {t(`status.${item.status}`)}, {format.dateTime(new Date(item.created_at), { dateStyle: "medium", timeStyle: "short" })}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
