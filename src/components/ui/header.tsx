"use client";

import { useLocale, useTranslations } from "next-intl";
import { useSyncExternalStore } from "react";
import { Link, routing, usePathname, useRouter } from "@/i18n/routing";
import { api } from "./api";
import { useSession } from "./session";

const subscribeOnline = (notify: () => void) => {
  window.addEventListener("online", notify);
  window.addEventListener("offline", notify);
  return () => {
    window.removeEventListener("online", notify);
    window.removeEventListener("offline", notify);
  };
};

export function Header() {
  const t = useTranslations("nav");
  const locale = useLocale();
  const pathname = usePathname();
  const router = useRouter();
  const { user, loading, refresh } = useSession();
  const online = useSyncExternalStore(subscribeOnline, () => navigator.onLine, () => true);

  const link = (href: string, label: string) => (
    <Link
      href={href}
      aria-current={pathname === href ? "page" : undefined}
      className="inline-flex min-h-11 items-center text-muted hover:text-ink aria-[current=page]:text-ink aria-[current=page]:underline aria-[current=page]:decoration-accent aria-[current=page]:decoration-2 aria-[current=page]:underline-offset-8"
    >
      {label}
    </Link>
  );

  return (
    <header className="border-b border-line print:hidden">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-5 px-4 py-1 sm:px-6">
        <Link href="/" className="mr-auto inline-flex min-h-11 items-center gap-2 font-semibold">
          <span aria-hidden className="size-3 rounded-full bg-accent" />
          Kino Light
        </Link>
        <div role="group" aria-label={t("language")} className="flex sm:order-last">
          {routing.locales.map((l) => (
            <Link
              key={l}
              href={pathname}
              locale={l}
              lang={l}
              hrefLang={l}
              aria-current={l === locale ? "true" : undefined}
              onClick={() => user && void api("/api/account", "PATCH", { language: l }).catch(() => {})}
              className="grid min-h-11 min-w-11 place-items-center text-sm text-muted uppercase hover:text-ink aria-[current=true]:font-semibold aria-[current=true]:text-ink"
            >
              {l}
            </Link>
          ))}
        </div>
        <nav className="flex basis-full flex-wrap gap-x-5 text-[0.95rem] sm:basis-auto">
          {link("/new", t("new"))}
          {user && link("/history", t("history"))}
          {user && link("/settings", t("settings"))}
          {!loading && !user && link("/login", t("login"))}
          {user && (
            <button
              type="button"
              className="min-h-11 text-muted hover:text-ink"
              onClick={async () => {
                await api("/api/auth", "DELETE").catch(() => {});
                await refresh();
                router.push("/");
              }}
            >
              {t("logout")}
            </button>
          )}
        </nav>
      </div>
      {!online && <p role="alert" className="border-t border-accent bg-panel px-4 py-2 text-center">{t("offline")}</p>}
    </header>
  );
}
