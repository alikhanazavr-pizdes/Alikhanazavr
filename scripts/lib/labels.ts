import type { Language } from "../../src/lib/ai/prompts";
import { warningParts } from "../../src/lib/lighting/warnings";
import kk from "../../src/messages/kk.json" with { type: "json" };
import ru from "../../src/messages/ru.json" with { type: "json" };

/** The terminal tool uses the same words as the site. */
export const LABELS: Record<Language, typeof kk.plan> = { kk: kk.plan, ru: ru.plan };

export function warningText(warning: string, labels: typeof kk.plan): string {
  const { code, value } = warningParts(warning);
  return value ? `${labels.warning[code]} ${value}` : labels.warning[code];
}
