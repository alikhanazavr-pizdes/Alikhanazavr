import nightApartment from "../../../tests/fixtures/ai/night-apartment.json" with { type: "json" };
import nightApartmentRu from "../../../tests/fixtures/ai/night-apartment.ru.json" with { type: "json" };
import unreadable from "../../../tests/fixtures/ai/unreadable.json" with { type: "json" };
import windowLight from "../../../tests/fixtures/ai/window-light.json" with { type: "json" };
import type { Language } from "./prompts";
import type { AiProvider } from "./types";

export const MOCK_FIXTURES: Record<string, unknown> = {
  "night-apartment": nightApartment,
  "window-light": windowLight,
  unreadable,
};

/** Returns a canned answer and never looks at the frame. */
export function createMockProvider(fixture = "night-apartment", language: Language = "kk"): AiProvider {
  if (!Object.hasOwn(MOCK_FIXTURES, fixture)) {
    throw new Error(`Unknown mock fixture "${fixture}": use ${Object.keys(MOCK_FIXTURES).join(", ")}`);
  }
  const text = JSON.stringify(
    language === "ru" && fixture === "night-apartment" ? nightApartmentRu : MOCK_FIXTURES[fixture],
  );
  return {
    name: "mock",
    generate: async () => ({ text, model: "mock", input_tokens: 0, output_tokens: 0 }),
  };
}
