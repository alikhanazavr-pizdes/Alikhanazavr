"use client";

import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  const t = useTranslations();
  return (
    <div className="py-16" role="alert">
      <h1 className="mb-6 text-2xl font-semibold">{t("error.title")}</h1>
      <Button kind="primary" onClick={reset}>{t("common.retry")}</Button>
    </div>
  );
}
