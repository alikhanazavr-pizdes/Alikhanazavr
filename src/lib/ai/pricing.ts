type Price = { from: string; input: number; output: number };

/** USD per 1M tokens, checked on 2026-12-23. Newest `from` first. */
const PRICES: Record<string, readonly Price[]> = {
  "claude-opus-5-6": [{ from: "2026-01-01", input: 4, output: 20 }],
  "claude-sonnet-5-6": [{ from: "2026-01-01", input: 2, output: 10 }],
  "gemini-3.8-flash": [
    // The introductory price ends on 2026-12-31.
    { from: "2027-01-01", input: 1.5, output: 7.5 },
    { from: "2026-01-01", input: 0.75, output: 3.75 },
  ],
};

/** null when the price of the model is not known. */
export function costUsd(model: string, inputTokens: number, outputTokens: number, now = new Date()): number | null {
  if (model === "mock") return 0;
  const price = PRICES[model]?.find((p) => new Date(p.from) <= now);
  return price ? (inputTokens * price.input + outputTokens * price.output) / 1_000_000 : null;
}
