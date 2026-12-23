type Json = { [key: string]: unknown };

const LIMITS = ["minimum", "maximum", "minItems", "maxItems", "exclusiveMinimum", "exclusiveMaximum"] as const;

/**
 * Gemini rejects a schema of this size when every number has limits, so the limits
 * move into the description. The answer is still validated against the full schema.
 */
export function withoutLimits(node: unknown): unknown {
  if (Array.isArray(node)) return node.map(withoutLimits);
  if (node === null || typeof node !== "object") return node;
  const source = node as Json;
  const result: Json = {};
  const notes: string[] = [];
  for (const [key, value] of Object.entries(source)) {
    const isLimit = (LIMITS as readonly string[]).includes(key) && typeof value === "number";
    if (key === "$schema" || (isLimit && Math.abs(value) >= Number.MAX_SAFE_INTEGER)) continue;
    if (isLimit) notes.push(`${key} ${value}`);
    else result[key] = withoutLimits(value);
  }
  if (notes.length) result.description = notes.join(", ");
  return result;
}
