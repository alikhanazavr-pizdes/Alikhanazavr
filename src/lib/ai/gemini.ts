import { ApiError, FinishReason, GoogleGenAI } from "@google/genai";
import { z } from "zod";
import { AiResult } from "../lighting/schema";
import { withoutLimits } from "./gemini-schema";
import { AI_TIMEOUT_MS, AiError, MAX_OUTPUT_TOKENS, type AiProvider } from "./types";

export function createGeminiProvider(apiKey: string, model: string): AiProvider {
  // The stable endpoint may lag behind on schema-constrained output, so the beta one is named explicitly.
  const client = new GoogleGenAI({ apiKey, apiVersion: "v1beta", httpOptions: { timeout: AI_TIMEOUT_MS } });
  const schema = withoutLimits(z.toJSONSchema(AiResult));

  return {
    name: "gemini",
    async generate({ system, user, frames }) {
      const ask = (constrained: boolean) =>
        client.models.generateContent({
          model,
          contents: [
            {
              role: "user",
              parts: [
                ...frames.map((f) => ({ inlineData: { mimeType: f.mimeType, data: f.base64 } })),
                { text: constrained ? user : `${user}\n\nJSON schema of the answer:\n${JSON.stringify(schema)}` },
              ],
            },
          ],
          config: {
            systemInstruction: system,
            maxOutputTokens: MAX_OUTPUT_TOKENS,
            responseMimeType: "application/json",
            ...(constrained ? { responseJsonSchema: schema } : {}),
          },
        });
      // Whether a schema is "too complex" is decided by the service, so there is a way without it.
      const response = await ask(true).catch((error: unknown) => {
        if (error instanceof ApiError && error.status === 400) return ask(false);
        throw error;
      });

      const reason = response.candidates?.[0]?.finishReason;
      if (reason === FinishReason.MAX_TOKENS) throw new AiError("truncated", "The answer was cut off");
      if (response.promptFeedback?.blockReason || (reason && reason !== FinishReason.STOP)) {
        throw new AiError("refused", `The model declined this frame (${response.promptFeedback?.blockReason ?? reason})`);
      }
      const usage = response.usageMetadata;
      return {
        text: response.text ?? "",
        model: response.modelVersion ?? model,
        input_tokens: usage?.promptTokenCount ?? 0,
        // Thinking tokens are billed as output.
        output_tokens: (usage?.candidatesTokenCount ?? 0) + (usage?.thoughtsTokenCount ?? 0),
      };
    },
  };
}
