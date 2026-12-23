import { useTranslations } from "next-intl";
import type { ComputedSource } from "@/lib/lighting/schema";
import { warningParts } from "@/lib/lighting/warnings";

export const signed = (v: number) => (v > 0 ? `+${v}` : `${v}`.replace("-", "−"));

/** Every number of the plan is turned into text here, for the screen and for paper alike. */
export function usePlanText() {
  const t = useTranslations("plan");
  const r = useTranslations("result");

  const side = (azimuth: number) => {
    const a = Math.abs(azimuth);
    if (a <= 10) return t("side.camera");
    if (a >= 170) return t("side.behind");
    return azimuth < 0 ? t("side.left") : t("side.right");
  };
  return {
    side,
    position: (s: ComputedSource) =>
      r("position", { side: side(s.azimuth_deg), angle: signed(s.azimuth_deg), distance: s.distance_m, height: s.height_m }),
    gel: (s: ComputedSource) =>
      s.gel ? `${s.gel.name} (${signed(s.gel.mired)} mired)`
      : s.warnings.includes("fixture_cct_unknown") ? r("unknown")
      : t("noGel"),
    power: (s: ComputedSource) => {
      const stops = s.role === "key" ? r("reference") : r("stops", { stops: signed(s.stops_vs_key) });
      return s.dimmer_pct === null ? stops : `${s.dimmer_pct}%, ${stops}`;
    },
    warning: (warning: string) => {
      const { code, value } = warningParts(warning);
      return value ? `${t(`warning.${code}`)} ${value}` : t(`warning.${code}`);
    },
  };
}
