import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { renderDiagram } from "../../scripts/lib/diagram-svg";
import { renderReport } from "../../scripts/lib/report";
import { analyze } from "../../src/lib/ai/analyze";
import { withoutLimits } from "../../src/lib/ai/gemini-schema";
import { MOCK_FIXTURES, createMockProvider } from "../../src/lib/ai/mock";
import { costUsd } from "../../src/lib/ai/pricing";
import { analysisPrompt, reviewPrompt, type AnalysisConditions } from "../../src/lib/ai/prompts";
import type { AiProvider } from "../../src/lib/ai/types";
import { checkConsistency } from "../../src/lib/lighting/consistency";
import { AiResult, Equipment } from "../../src/lib/lighting/schema";

const conditions: AnalysisConditions = { camera_wb: 4300, room: null, equipment: null, language: "kk" };
const kit = Equipment.array().parse(JSON.parse(readFileSync("examples/equipment.example.json", "utf8")));
const night = () => AiResult.parse(structuredClone(MOCK_FIXTURES["night-apartment"]));
const ctx = { knownTechniqueIds: [] };

/** Answers in order and records the prompts it was given. */
function scripted(...answers: unknown[]) {
  const prompts: string[] = [];
  const provider: AiProvider = {
    name: "mock",
    async generate({ user }) {
      prompts.push(user);
      const answer = answers[prompts.length - 1];
      return {
        text: typeof answer === "string" ? answer : JSON.stringify(answer),
        model: "mock", input_tokens: 10, output_tokens: 5,
      };
    },
  };
  return { provider, prompts };
}

describe("fixtures", () => {
  it.each(Object.keys(MOCK_FIXTURES))("%s is valid and renders", async (name) => {
    expect(checkConsistency(AiResult.parse(MOCK_FIXTURES[name]), ctx)).toEqual([]);
    const { result } = await analyze(createMockProvider(name), [], conditions);
    for (const text of [renderDiagram(result, "kk"), renderReport(result, "ru")]) {
      expect(text).not.toMatch(/undefined|NaN/);
    }
  });
  it("never puts a gel on ambient daylight", async () => {
    const { result } = await analyze(createMockProvider("window-light"), [], conditions);
    expect(result.sources[1]).toMatchObject({ role: "ambient", cct_k: 4950, gel: null, warnings: [] });
  });
  it("fits the example kit and gets dimmers", async () => {
    const { result } = await analyze(createMockProvider(), [], { ...conditions, equipment: kit });
    expect(result.sources.map((s) => s.dimmer_pct !== null)).toEqual([true, true, true, false]);
  });
});

describe("analyze", () => {
  const broken = () => ({ ...night(), sources: night().sources.filter((s) => s.role !== "key") });

  it("repairs once with the list of errors", async () => {
    const { provider, prompts } = scripted(night(), broken(), night());
    const analysis = await analyze(provider, [], conditions);
    expect(prompts).toHaveLength(3);
    expect(prompts[2]).toContain('expected exactly one source with role "key"');
    expect(analysis.input_tokens).toBe(30);
  });
  it("fails after the second bad answer", async () => {
    const { provider, prompts } = scripted(night(), broken(), broken(), night());
    await expect(analyze(provider, [], conditions)).rejects.toMatchObject({ code: "invalid_output" });
    expect(prompts).toHaveLength(3);
  });
  it("repairs broken JSON", async () => {
    const { provider } = scripted("{oops", night(), night());
    await expect(analyze(provider, [], conditions)).resolves.toBeTruthy();
  });
  it("skips the review for an unreadable frame", async () => {
    const { provider, prompts } = scripted(MOCK_FIXTURES.unreadable);
    expect((await analyze(provider, [], conditions)).result.readable).toBe(false);
    expect(prompts).toHaveLength(1);
  });
});

describe("consistency", () => {
  const errors = (change: (r: AiResult) => void, extra = {}) => {
    const r = night();
    change(r);
    return checkConsistency(r, { ...ctx, ...extra }).join("\n");
  };
  it("rejects two keys", () => expect(errors((r) => (r.sources[1]!.role = "key"))).toContain("found 2"));
  it("allows a silhouette without a key", () => {
    expect(errors((r) => { r.sources = r.sources.filter((s) => s.role === "rim"); r.setup_steps = []; r.scene.contrast_stops = 6; })).toBe("");
  });
  it("rejects dangling references", () => {
    expect(errors((r) => (r.sources[0]!.evidence_ids = ["nope"]))).toContain('"nope"');
    expect(errors((r) => (r.setup_steps[0]!.source_id = "ghost"))).toContain('"ghost"');
  });
  it("rejects an unknown technique", () => {
    expect(errors((r) => r.techniques.push({ id: "x", match: "low", evidence_ids: ["e1"] }))).toContain('unknown id "x"');
  });
  it("counts the kit", () => {
    expect(errors((r) => (r.sources[1]!.fixture = "LED панель 200W"), { equipment: kit })).toContain("2 used, only 1");
    expect(errors((r) => (r.sources[1]!.fixture = "ARRI M18"), { equipment: kit })).toContain("not in the available");
  });
  it("checks the room", () => {
    expect(errors(() => {}, { room: { width_m: 5, length_m: 7, ceiling_m: 2.7 } })).toBe("");
    expect(errors(() => {}, { room: { width_m: 2, length_m: 3, ceiling_m: 2.7 } })).toContain("the plan needs");
    expect(errors(() => {}, { room: { width_m: 5, length_m: 7, ceiling_m: 2.1 } })).toContain("ceiling");
  });
});

describe("prompts, pricing, diagram", () => {
  it("fills every placeholder and never expands user text", () => {
    expect(analysisPrompt(conditions)).not.toContain("{{");
    expect(analysisPrompt({ ...conditions, equipment: "{{room}} $&" })).toContain('"{{room}} $&"');
    expect(reviewPrompt("{}", [])).not.toContain("{{");
  });
  it("keeps the SPEC prompts word for word", () => {
    const [first, second] = [...readFileSync("SPEC.md", "utf8").matchAll(/```text\n([\s\S]*?)\n```/g)].map((m) => m[1]!);
    const head = (s: string, mark: string) => s.slice(0, s.indexOf(mark));
    expect(analysisPrompt(conditions)).toContain(head(first!, "{{camera_wb}}"));
    expect(reviewPrompt("{}", [])).toContain(head(second!, "{{first_json}}"));
  });
  it("switches to the new Gemini price in 2027", () => {
    expect(costUsd("gemini-3.8-flash", 1e6, 0, new Date("2026-12-31"))).toBe(0.75);
    expect(costUsd("gemini-3.8-flash", 1e6, 0, new Date("2027-01-02"))).toBe(1.5);
    expect(costUsd("other", 1, 1)).toBeNull();
  });
  it("escapes AI text and dashes low confidence lamps", async () => {
    const r = night();
    r.sources[0]!.fixture = "<script>";
    const { result } = await analyze(scripted(r, r).provider, [], conditions);
    const svg = renderDiagram(result, "kk");
    expect(svg).not.toContain("<script>");
    expect(svg).toContain("stroke-dasharray");
  });
});

it("sends Gemini a schema without limits, keeping them as text", () => {
  const schema = JSON.stringify(withoutLimits(z.toJSONSchema(AiResult)));
  expect(schema).not.toMatch(/"(minimum|maximum|minItems|maxItems|\$schema)":/);
  expect(schema).toContain("minimum -180, maximum 180");
  expect(schema).toContain("azimuth_deg");
});
