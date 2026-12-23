export const WARNING_CODES = [
  "cct_clamped", "fixture_cct_unknown", "assumed_bicolor", "gel_residual", "gel_loss",
  "modifier_unknown", "underpowered", "dimmed_shift", "modifier_missing",
] as const;
export type WarningCode = (typeof WARNING_CODES)[number];

/** Splits `code:value`. */
export function warningParts(warning: string): { code: WarningCode; value: string | undefined } {
  const [code, value] = warning.split(":");
  return { code: code as WarningCode, value };
}
