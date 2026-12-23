"use client";

import { useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { useRouter } from "@/i18n/routing";
import { api, errorCode, type ClientErrorCode } from "./api";
import { Button } from "./button";
import { Notice } from "./notice";
import { useSession } from "./session";

export function LoginForm({ onDone, reason }: { onDone: () => void; reason?: string }) {
  const t = useTranslations();
  const { refresh } = useSession();
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [error, setError] = useState<ClientErrorCode | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError(null);
    try {
      await api("/api/auth", "POST", { email: form.get("email"), password: form.get("password"), mode });
      await refresh();
      onDone();
    } catch (e) {
      setError(errorCode(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="grid max-w-sm gap-4">
      <h1 className="text-2xl font-semibold">{t(mode === "login" ? "login.title" : "login.signupTitle")}</h1>
      {reason && <p className="text-muted">{reason}</p>}
      <label className="grid gap-1">
        {t("login.email")}
        <input name="email" type="email" required autoComplete="email" className="field" />
      </label>
      <label className="grid gap-1">
        {t("login.password")}
        <input
          name="password"
          type="password"
          required
          minLength={8}
          maxLength={72}
          autoComplete={mode === "login" ? "current-password" : "new-password"}
          className="field"
        />
        <span className="text-sm text-muted">{t("login.passwordHint")}</span>
      </label>
      {error && <Notice tone="error">{t(`error.${error}`)}</Notice>}
      <Button kind="primary" type="submit" disabled={busy}>{t(mode === "login" ? "login.submit" : "login.signup")}</Button>
      <button
        type="button"
        className="min-h-11 text-left text-muted underline underline-offset-4 hover:text-ink"
        onClick={() => {
          setMode(mode === "login" ? "signup" : "login");
          setError(null);
        }}
      >
        {t(mode === "login" ? "login.toSignup" : "login.toLogin")}
      </button>
    </form>
  );
}

export function LoginPage() {
  const router = useRouter();
  return <LoginForm onDone={() => router.push("/new")} />;
}
