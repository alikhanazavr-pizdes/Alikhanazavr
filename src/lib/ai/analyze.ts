import { z } from "zod";
import { matchTechniques } from "../techniques/match";
import type { TechniqueCard } from "../techniques/cards";
import { computeSources } from "../lighting/compute";
import { checkConsistency } from "../lighting/consistency";
import { AiResult, type ComputedSource } from "../lighting/schema";
import { costUsd } from "./pricing";
import { analysisPrompt, repairPrompt, reviewPrompt, type AnalysisConditions } from "./prompts";
import { AiError, type AiProvider, type Frame } from "./types";

export type Analysis = {
  ai_raw: AiResult;
  result: Omit<AiResult, "sources"> & { sources: ComputedSource[] };
  model: string;
  input_tokens: number;
  output_tokens: number;
  cost_usd: number | null;
};

function validate(text: string, check: (r: AiResult) => string[]): { data: AiResult | null; errors: string[] } {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return { data: null, errors: ["the answer is not valid JSON"] };
  }
  const parsed = AiResult.safeParse(json);
  if (!parsed.success) return { data: null, errors: [z.prettifyError(parsed.error)] };
  const errors = check(parsed.data);
  return { data: errors.length ? null : parsed.data, errors };
}

export type AnalyzeOptions = {
  /** Cards the review may choose from. Without cards no technique is reported. */
  cards?: readonly TechniqueCard[];
  onReview?: () => Promise<void>;
};

/** What the review model needs from a card; Russian and Kazakh texts say the same. */
const cardForPrompt = (c: TechniqueCard) => ({
  id: c.id, name: c.name_ru, visual_signs: c.visual_signs?.ru ?? null, setup: c.setup?.ru ?? null,
});

/** Analysis, review, then maths. One repair request is allowed for the whole run. */
export async function analyze(
  provider: AiProvider,
  frames: readonly Frame[],
  conditions: AnalysisConditions,
  options: AnalyzeOptions = {},
): Promise<Analysis> {
  const usage = { model: "", input_tokens: 0, output_tokens: 0, cost_usd: 0 as number | null };
  let repairsLeft = 1;

  const ask = async (system: string, user: string, check: (r: AiResult) => string[]): Promise<AiResult> => {
    let prompt = user;
    for (;;) {
      const response = await provider.generate({ system, user: prompt, frames });
      const cost = costUsd(response.model, response.input_tokens, response.output_tokens);
      usage.model = response.model;
      usage.input_tokens += response.input_tokens;
      usage.output_tokens += response.output_tokens;
      usage.cost_usd = usage.cost_usd === null || cost === null ? null : usage.cost_usd + cost;

      const { data, errors } = validate(response.text, check);
      if (data) return data;
      if (repairsLeft === 0) throw new AiError("invalid_output", errors.join("\n"));
      repairsLeft--;
      prompt = `${user}\n\n${repairPrompt(response.text, errors)}`;
    }
  };

  const system = analysisPrompt(conditions);
  // The first pass only has to match the schema; the review may still fix its logic.
  let ai = await ask(system, "Analyse the attached frames.", () => []);

  if (ai.readable) {
    await options.onReview?.();
    const cards = matchTechniques(ai, options.cards ?? []);
    const check = (r: AiResult) =>
      checkConsistency(
        { ...r, techniques: cards.length ? r.techniques : [] },
        {
          knownTechniqueIds: cards.map((c) => c.id),
          equipment: Array.isArray(conditions.equipment) ? conditions.equipment : undefined,
          room: conditions.room,
        },
      );
    // The rules of the first prompt (axes, units, language) still apply, so it stays as the system prompt.
    ai = await ask(system, reviewPrompt(JSON.stringify(ai), cards.map(cardForPrompt)), check);
    if (cards.length === 0) ai = { ...ai, techniques: [] };
  }

  const kit = Array.isArray(conditions.equipment) ? conditions.equipment : [];
  return {
    ai_raw: ai,
    result: { ...ai, sources: computeSources(ai.sources, conditions.camera_wb, kit) },
    ...usage,
  };
}
