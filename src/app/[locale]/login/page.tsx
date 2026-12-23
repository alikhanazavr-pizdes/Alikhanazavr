import { setRequestLocale } from "next-intl/server";
import { LoginPage } from "@/components/ui/login-form";
import type { Locale } from "@/i18n/routing";

export default async function Page({ params }: { params: Promise<{ locale: Locale }> }) {
  setRequestLocale((await params).locale);
  return <LoginPage />;
}
