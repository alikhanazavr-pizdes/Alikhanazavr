import { useTranslations } from "next-intl";
import { buttonClass } from "@/components/ui/button";
import { Link } from "@/i18n/routing";

export default function NotFound() {
  const t = useTranslations("common");
  return (
    <div className="py-16">
      <h1 className="mb-6 text-2xl font-semibold">{t("notFound")}</h1>
      <Link href="/" className={buttonClass("primary")}>{t("home")}</Link>
    </div>
  );
}
