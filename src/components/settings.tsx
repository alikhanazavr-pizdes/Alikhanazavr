"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "@/i18n/routing";
import type { EquipmentRow } from "@/lib/backend/types";
import { SourceType } from "@/lib/lighting/schema";
import { api, errorCode, type ClientErrorCode } from "./ui/api";
import { Button } from "./ui/button";
import { LoginForm } from "./ui/login-form";
import { Notice } from "./ui/notice";
import { useSession } from "./ui/session";

const LAMP_TYPES = SourceType.options.filter((s) => s !== "daylight" && s !== "flame");
const numberOrNull = (v: FormDataEntryValue | null) => (v ? Number(v) : null);

export function Settings() {
  const t = useTranslations();
  const router = useRouter();
  const { user, loading, refresh } = useSession();
  const [items, setItems] = useState<EquipmentRow[] | null>(null);
  const [error, setError] = useState<ClientErrorCode | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (user) {
      api<{ equipment: EquipmentRow[] }>("/api/equipment").then((r) => setItems(r.equipment), (e) => setError(errorCode(e)));
    }
  }, [user]);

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

  function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const element = event.currentTarget;
    const form = new FormData(element);
    void run(async () => {
      const { item } = await api<{ item: EquipmentRow }>("/api/equipment", "POST", {
        name: form.get("name"),
        source_type: form.get("source_type"),
        power_w: numberOrNull(form.get("power_w")),
        cct_min: numberOrNull(form.get("cct_min")),
        cct_max: numberOrNull(form.get("cct_max")),
        lux_1m: numberOrNull(form.get("lux_1m")),
        quantity: Number(form.get("quantity")),
        modifiers: String(form.get("modifiers")).split(",").map((m) => m.trim()).filter(Boolean),
      });
      setItems((list) => [...(list ?? []), item]);
      element.reset();
    });
  }

  if (!loading && !user) return <LoginForm reason={t("settings.login")} onDone={() => {}} />;

  const number = (name: string, label: string, extra: { min?: number; max?: number; hint?: string; value?: number; required?: boolean } = {}) => (
    <label className="grid content-start gap-1">
      {label}
      <input
        name={name} type="number" inputMode="decimal" step="any" className="field"
        min={extra.min ?? 1} max={extra.max} defaultValue={extra.value} required={extra.required}
      />
      {extra.hint && <span className="text-sm text-muted">{extra.hint}</span>}
    </label>
  );

  return (
    <div className="grid gap-12">
      <section>
        <h1 className="text-2xl font-semibold">{t("settings.title")}</h1>
        <h2 className="mt-8 text-lg font-semibold">{t("settings.equipment")}</h2>
        <p className="mt-1 max-w-prose text-muted">{t("settings.equipmentHint")}</p>
        {error && <div className="mt-4"><Notice tone="error">{t(`error.${error}`)}</Notice></div>}

        {items === null ? (
          !error && <p role="status" className="mt-6 text-muted">{t("common.loading")}</p>
        ) : items.length === 0 ? (
          <p className="mt-6 text-muted">{t("settings.equipmentEmpty")}</p>
        ) : (
          <ul className="mt-6 divide-y divide-line border-y border-line">
            {items.map((e) => (
              <li key={e.id} className="flex items-center justify-between gap-4 py-3">
                <div className="min-w-0">
                  <p className="break-words">{e.name}</p>
                  <p className="text-sm text-muted">
                    {[
                      t(`source.${e.source_type}`),
                      t("settings.pieces", { count: e.quantity }),
                      e.power_w && `${e.power_w} W`,
                      e.cct_min && e.cct_max ? (e.cct_min === e.cct_max ? `${e.cct_min}K` : `${e.cct_min}–${e.cct_max}K`) : null,
                      e.lux_1m && `${e.lux_1m} lx`,
                      ...e.modifiers,
                    ].filter(Boolean).join(", ")}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  aria-label={t("settings.remove", { name: e.name })}
                  className="grid size-11 shrink-0 place-items-center rounded-md border border-line text-xl hover:border-ink"
                  onClick={() => run(async () => {
                    await api(`/api/equipment/${e.id}`, "DELETE");
                    setItems((list) => list?.filter((i) => i.id !== e.id) ?? null);
                  })}
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
        )}

        <form onSubmit={add} className="mt-6 grid gap-4 rounded-md border border-line bg-panel p-4 sm:grid-cols-2 sm:p-6 lg:grid-cols-4">
          <label className="grid content-start gap-1 sm:col-span-2">
            {t("settings.name")}
            <input name="name" required maxLength={120} className="field" />
          </label>
          <label className="grid content-start gap-1">
            {t("settings.type")}
            <select name="source_type" className="field">
              {LAMP_TYPES.map((s) => <option key={s} value={s}>{t(`source.${s}`)}</option>)}
            </select>
          </label>
          {number("quantity", t("settings.quantity"), { value: 1, max: 99, required: true })}
          {number("power_w", t("settings.power"))}
          {number("cct_min", t("settings.cctMin"), { min: 1000, max: 20000 })}
          {number("cct_max", t("settings.cctMax"), { min: 1000, max: 20000 })}
          {number("lux_1m", t("settings.lux"), { hint: t("settings.luxHint") })}
          <label className="grid content-start gap-1 sm:col-span-2 lg:col-span-4">
            {t("settings.modifiers")}
            <input name="modifiers" className="field" />
          </label>
          <Button kind="primary" type="submit" disabled={busy} className="justify-self-start">{t("settings.add")}</Button>
        </form>
      </section>

      <section className="border-t border-line pt-8">
        <h2 className="text-lg font-semibold">{t("settings.account")}</h2>
        <p className="mt-1 break-all text-muted">{user?.email}</p>
        <p className="mt-4 mb-4 max-w-prose">{t("settings.deleteHint")}</p>
        <Button
          disabled={busy}
          onClick={() => {
            if (!window.confirm(t("settings.deleteConfirm"))) return;
            void run(async () => {
              await api("/api/account", "DELETE");
              await refresh();
              router.push("/");
            });
          }}
        >
          {t("settings.delete")}
        </Button>
      </section>
    </div>
  );
}
