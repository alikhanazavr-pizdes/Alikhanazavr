import { getTranslations, setRequestLocale } from "next-intl/server";
import { ExampleDiagram } from "@/components/result/example-result";
import { ExampleFrame } from "@/components/result/example-frame";
import { buttonClass } from "@/components/ui/button";
import { Link, type Locale } from "@/i18n/routing";

export default async function Page({ params }: { params: Promise<{ locale: Locale }> }) {
  setRequestLocale((await params).locale);
  const t = await getTranslations("home");
  const plan = await getTranslations("plan");
  return (
    <>
      <div className="grid items-center gap-10 lg:grid-cols-[5fr_6fr]">
        <div>
          <h1 className="text-3xl leading-tight font-semibold sm:text-4xl">{t("title")}</h1>
          <p className="mt-4 max-w-prose text-lg text-muted">{t("lead")}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/new" className={buttonClass("primary")}>{t("start")}</Link>
            <Link href="/example" className={buttonClass("plain")}>{t("example")}</Link>
          </div>
        </div>
        <figure>
          <div className="grid gap-px overflow-hidden rounded-md border border-line bg-line sm:grid-cols-2">
            <div className="flex items-center bg-ground"><ExampleFrame /></div>
            <div className="bg-panel"><ExampleDiagram /></div>
          </div>
          <figcaption className="mt-3 text-sm text-muted">{t("exampleNote")} {plan("disclaimer")}</figcaption>
        </figure>
      </div>
      <p className="mt-14 max-w-prose border-t border-line pt-6 text-muted">{t("honest")}</p>
    </>
  );
}
