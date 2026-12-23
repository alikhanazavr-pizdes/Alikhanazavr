import { createAnthropicProvider } from "./anthropic";
import { createGeminiProvider } from "./gemini";
import { createMockProvider } from "./mock";
import type { Language } from "./prompts";
import type { AiProvider } from "./types";

/** Defaults checked on 2026-12-23; AI_MODEL overrides them. */
export const DEFAULT_MODEL = {
  gemini: "gemini-3.8-flash",
  anthropic: "claude-opus-5-6",
} as const;

export type ProviderEnv = {
  [name: string]: string | undefined;
  AI_PROVIDER?: string;
  AI_MODEL?: string;
  GEMINI_API_KEY?: string;
  ANTHROPIC_API_KEY?: string;
};

export function createProvider(env: ProviderEnv, options: { mockFixture?: string; language?: Language } = {}): AiProvider {
  const name = env.AI_PROVIDER || "mock";
  switch (name) {
    case "mock":
      return createMockProvider(options.mockFixture || undefined, options.language);
    case "gemini":
      if (!env.GEMINI_API_KEY) throw new Error("GEMINI_API_KEY is empty in .env.local");
      return createGeminiProvider(env.GEMINI_API_KEY, env.AI_MODEL || DEFAULT_MODEL.gemini);
    case "anthropic":
      if (!env.ANTHROPIC_API_KEY) throw new Error("ANTHROPIC_API_KEY is empty in .env.local");
      return createAnthropicProvider(env.ANTHROPIC_API_KEY, env.AI_MODEL || DEFAULT_MODEL.anthropic);
    default:
      throw new Error(`Unknown AI_PROVIDER "${name}": use mock, gemini or anthropic`);
  }
}
