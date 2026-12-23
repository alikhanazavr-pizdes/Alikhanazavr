import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { AiResult } from "../lighting/schema";
import { AI_TIMEOUT_MS, AiError, MAX_OUTPUT_TOKENS, type AiProvider } from "./types";

export function createAnthropicProvider(apiKey: string, model: string): AiProvider {
  const client = new Anthropic({ apiKey, timeout: AI_TIMEOUT_MS });
  // Only the wire format: validation happens in analyze.ts so errors can be repaired.
  const { type, schema } = zodOutputFormat(AiResult);

  return {
    name: "anthropic",
    async generate({ system, user, frames }) {
      const message = await client.beta.messages
        .stream({
          model,
          max_tokens: MAX_OUTPUT_TOKENS,
          system,
          // If a safety classifier declines a film frame, let the API retry on a fallback model.
          betas: ["server-side-fallback-2026-07-01"],
          fallbacks: "default",
          output_config: { effort: "medium", format: { type, schema } },
          messages: [
            {
              role: "user",
              content: [
                ...frames.map((f) => ({
                  type: "image" as const,
                  source: { type: "base64" as const, media_type: f.mimeType, data: f.base64 },
                })),
                { type: "text" as const, text: user },
              ],
            },
          ],
        })
        .finalMessage();

      if (message.stop_reason === "refusal") throw new AiError("refused", "The model declined this frame");
      if (message.stop_reason === "max_tokens") throw new AiError("truncated", "The answer was cut off");
      // On schema_enforcement_failed the content must be discarded; empty text triggers the repair.
      const text =
        message.stop_reason === "end_turn" ? (message.content.findLast((b) => b.type === "text")?.text ?? "") : "";
      return {
        text,
        model: message.model,
        input_tokens: message.usage.input_tokens,
        output_tokens: message.usage.output_tokens,
      };
    },
  };
}
