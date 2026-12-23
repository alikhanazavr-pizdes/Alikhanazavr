"use client";

import { useTranslations } from "next-intl";
import { useState, type RefObject } from "react";

const ROOM = ["width", "length", "ceiling"] as const;

/** Reads the form into the body of POST /api/analyses. */
export function readConditions(form: FormData) {
  const size = ROOM.map((name) => Number(form.get(name)));
  const filled = size.filter((v) => v > 0).length;
  if (filled !== 0 && filled !== 3) return "roomPartial" as const;
  const text = String(form.get("equipmentText") ?? "").trim();
  const mode = form.get("equipment");
  return {
    goal: form.get("goal"),
    camera_wb: Number(form.get("wb")),
    room: filled === 3 ? { width_m: size[0], length_m: size[1], ceiling_m: size[2] } : null,
    equipment: mode === "profile" ? { from: "profile" } : mode === "text" && text ? { text } : null,
  };
}

function Choice({ name, legend, options, initial, onChange }: {
  name: string; legend: string; options: [string, string][]; initial: string; onChange?: (value: string) => void;
}) {
  return (
    <fieldset>
      <legend className="mb-2">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map(([value, label]) => (
          <label key={value} className="flex min-h-11 items-center rounded-md border border-line px-4 has-checked:border-accent has-checked:bg-raised has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent">
            <input type="radio" name={name} value={value} defaultChecked={value === initial} className="sr-only" onChange={() => onChange?.(value)} />
            {label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function Conditions({ formRef }: { formRef: RefObject<HTMLFormElement | null> }) {
  const t = useTranslations("new");
  const [equipment, setEquipment] = useState("none");
  const roomLabels = { width: t("width"), length: t("length"), ceiling: t("ceiling") };

  return (
    <form ref={formRef} onSubmit={(e) => e.preventDefault()}>
      <h2 className="text-lg font-semibold">{t("conditions")}</h2>
      <p className="mb-5 text-muted">{t("optional")}</p>
      <div className="grid gap-6 md:grid-cols-2">
        <Choice name="goal" legend={t("goal")} initial="both" options={[["both", t("goalBoth")], ["shoot", t("goalShoot")], ["ai", t("goalAi")]]} />
        <Choice name="wb" legend={t("wb")} initial="4300" options={[["3200", "3200K"], ["4300", "4300K"], ["5600", "5600K"]]} />
        <fieldset>
          <legend className="mb-2">{t("room")}</legend>
          <div className="grid grid-cols-3 gap-2">
            {ROOM.map((name) => (
              <label key={name} className="grid content-end gap-1 text-sm text-muted">
                {roomLabels[name]}
                <input name={name} type="number" inputMode="decimal" min={0.5} max={name === "ceiling" ? 30 : 100} step="0.1" className="field text-ink" />
              </label>
            ))}
          </div>
        </fieldset>
        <div className="grid gap-3">
          <Choice
            name="equipment" legend={t("equipment")} initial="none" onChange={setEquipment}
            options={[["none", t("equipmentNone")], ["profile", t("equipmentProfile")], ["text", t("equipmentText")]]}
          />
          {equipment === "profile" && <p className="text-sm text-muted">{t("equipmentProfileHint")}</p>}
          {equipment === "text" && (
            <label className="grid gap-1">
              {t("equipmentTextLabel")}
              <textarea name="equipmentText" maxLength={1000} rows={3} className="field" />
              <span className="text-sm text-muted">{t("equipmentTextHint")}</span>
            </label>
          )}
        </div>
      </div>
    </form>
  );
}
