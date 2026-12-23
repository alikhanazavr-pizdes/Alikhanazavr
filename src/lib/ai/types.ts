export type Frame = { mimeType: "image/jpeg"; base64: string };

export type AiRequest = { system: string; user: string; frames: readonly Frame[] };

export type AiResponse = {
  /** Raw JSON text; validated by the caller. */
  text: string;
  model: string;
  input_tokens: number;
  output_tokens: number;
};

export interface AiProvider {
  readonly name: "mock" | "gemini" | "anthropic";
  generate(request: AiRequest): Promise<AiResponse>;
}

export type AiErrorCode = "refused" | "truncated" | "invalid_output";

export class AiError extends Error {
  constructor(
    readonly code: AiErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "AiError";
  }
}

export const AI_TIMEOUT_MS = 180_000;
export const MAX_OUTPUT_TOKENS = 32_000;
