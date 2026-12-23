import { FinishReason, GoogleGenAI } from "@google/genai";
import { z } from "zod";
import { AiResult } from "../lighting/schema";
import { AI_TIMEOUT_MS, AiError, MAX_OUTPUT_TOKENS, type AiProvider } from "./types";

export function createGeminiProvider(apiKey: string, model: string): AiProvider {
  const client = new GoogleGenAI({ apiKey, httpOptions: { timeout: AI_TIMEOUT_MS } });
  const { $schema: _unsupported, ...schema } = z.toJSONSchema(AiResult);
  void _unsupported;

  return {
    name: "gemini",
    async generate({ system, user, frames }) {
      const response = await client.models.generateContent({
        model,
        contents: [
          {
            role: "user",
            parts: [
              ...frames.map((f) => ({ inlineData: { mimeType: f.mimeType, data: f.base64 } })),
              { text: user },
            ],
          },
        ],
        config: {
          systemInstruction: system,
          maxOutputTokens: MAX_OUTPUT_TOKENS,
          responseMimeType: "application/json",
          responseJsonSchema: schema,
        },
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
