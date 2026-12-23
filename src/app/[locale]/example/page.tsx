import { getTranslations, setRequestLocale } from "next-intl/server";
import { ExampleResult } from "@/components/result/example-result";
import type { Locale } from "@/i18n/routing";

export default async function Page({ params }: { params: Promise<{ locale: Locale }> }) {
  setRequestLocale((await params).locale);
  const t = await getTranslations("home");
  return (
    <>
      <h1 className="text-2xl font-semibold print:hidden">{t("exampleTitle")}</h1>
      <p className="mt-2 mb-6 text-muted print:hidden">{t("exampleNote")}</p>
      <ExampleResult />
    </>
  );
}
