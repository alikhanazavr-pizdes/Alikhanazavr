"use client";

import { useLocale } from "next-intl";
import { AiResult, Equipment } from "@/lib/lighting/schema";
import { computeSources } from "@/lib/lighting/compute";
import kit from "../../../examples/equipment.example.json";
import kk from "../../../tests/fixtures/ai/night-apartment.json";
import ru from "../../../tests/fixtures/ai/night-apartment.ru.json";
import { Diagram } from "../diagram/diagram";
import { ExampleFrame } from "./example-frame";
import { ResultView } from "./result-view";

const build = (raw: unknown) => {
  const plan = AiResult.parse(raw);
  // The two languages name one lamp differently; the numbers belong to the lamp.
  const items = Equipment.array().parse(kit).map((e) => ({ ...e, name: raw === ru ? e.name.replace("LED түтік 60 см", "LED трубка 60 см").replace("Вольфрам френель", "Вольфрамовый френель") : e.name }));
  return { ...plan, sources: computeSources(plan.sources, 4300, items) };
};
const RESULT = { kk: build(kk), ru: build(ru) };

export function ExampleDiagram() {
  return <Diagram result={RESULT[useLocale()]} />;
}

export function ExampleResult() {
  return <ResultView result={RESULT[useLocale()]} techniques={[]} frame={<ExampleFrame />} printFrame={<ExampleFrame />} />;
}
