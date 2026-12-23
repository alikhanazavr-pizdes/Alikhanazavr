import { existsSync } from "node:fs";
import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { parseArgs } from "node:util";
import sharp from "sharp";
import { z } from "zod";
import { analyze } from "../src/lib/ai/analyze";
import { createProvider } from "../src/lib/ai/provider";
import type { AnalysisConditions } from "../src/lib/ai/prompts";
import { AiError, type AiErrorCode, type Frame } from "../src/lib/ai/types";
import { Equipment, Room } from "../src/lib/lighting/schema";
import { renderDiagram } from "./lib/diagram-svg";
import { LABELS } from "./lib/labels";
import { renderReport } from "./lib/report";

const MAX_BYTES = 15 * 1024 * 1024;
const MAX_SIDE = 1600;

const HELP = `Қолдану: npm run try -- <сурет> [2-сурет] [3-сурет] [баптаулар]

  --wb 3200|4300|5600      камера балансы (әдепкі 4300)
  --room 4x5x2.7           бөлме: ені x ұзындығы x төбе биіктігі, метр
  --equipment kit.json     жабдық файлы (үлгісі: examples/equipment.example.json)
  --equipment "мәтін"      не жабдықты мәтінмен жазу
  --lang kk|ru             тіл (әдепкі kk)
  --fixture <аты>          сынақ режиміндегі мысал: night-apartment, window-light, unreadable`;

const AI_ERRORS: Record<AiErrorCode, string> = {
  refused: "AI бұл кадрды талдаудан бас тартты. Басқа кадрмен көріңіз.",
  truncated: "AI жауабы үзіліп қалды. Қайта іске қосып көріңіз.",
  invalid_output: "AI жауабы екі рет те тексеруден өтпеді. Қайта іске қосып көріңіз.",
};

/** An error the user can fix; printed without a stack trace. */
class InputError extends Error {}

async function loadFrame(file: string): Promise<Frame> {
  const info = await stat(file).catch(() => null);
  if (!info?.isFile()) throw new InputError(`Сурет табылмады: ${file}`);
  if (info.size > MAX_BYTES) throw new InputError(`Сурет 15 МБ-тан үлкен: ${file}`);
  const image = sharp(await readFile(file));
  // The type is read from the content, not from the extension.
  const format = (await image.metadata().catch(() => null))?.format;
  if (!format || !["jpeg", "png", "webp"].includes(format)) {
    throw new InputError(`Тек JPG, PNG не WebP суреті жарайды: ${file}`);
  }
  const jpeg = await image
    .rotate()
    .resize({ width: MAX_SIDE, height: MAX_SIDE, fit: "inside", withoutEnlargement: true })
    .flatten({ background: "#000" })
    .jpeg({ quality: 90 })
    .toBuffer();
  return { mimeType: "image/jpeg", base64: jpeg.toString("base64") };
}

async function parseEquipment(value: string | undefined): Promise<AnalysisConditions["equipment"]> {
  if (!value) return null;
  if (!value.endsWith(".json")) return value;
  const text = await readFile(value, "utf8").catch(() => {
    throw new InputError(`Жабдық файлы табылмады: ${value}`);
  });
  try {
    return z.array(Equipment).parse(JSON.parse(text));
  } catch (error) {
    throw new InputError(`Жабдық файлында қате бар: ${error instanceof z.ZodError ? z.prettifyError(error) : String(error)}`);
  }
}

function parseRoom(value: string | undefined): Room | null {
  if (!value) return null;
  const [width_m, length_m, ceiling_m, ...rest] = value.split(/[xх×]/i).map((v) => Number(v.replace(",", ".")));
  const room = Room.safeParse({ width_m, length_m, ceiling_m });
  if (!room.success || rest.length) throw new InputError("Бөлмені былай жазыңыз: --room 4x5x2.7");
  return room.data;
}

async function main() {
  if (existsSync(".env.local")) process.loadEnvFile(".env.local");
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      wb: { type: "string", default: "4300" },
      room: { type: "string" },
      equipment: { type: "string" },
      lang: { type: "string", default: "kk" },
      fixture: { type: "string" },
      help: { type: "boolean", short: "h" },
    },
  });
  if (values.help || positionals.length === 0) return console.log(HELP);
  if (positionals.length > 3) throw new InputError("Бір планнан ең көбі 3 кадр беріледі.");
  const language = values.lang;
  if (language !== "kk" && language !== "ru") throw new InputError("--lang мәні kk не ru болуы керек.");
  const camera_wb = Number(values.wb);
  if (![3200, 4300, 5600].includes(camera_wb)) throw new InputError("--wb мәні 3200, 4300 не 5600 болуы керек.");

  const conditions: AnalysisConditions = {
    camera_wb,
    room: parseRoom(values.room),
    equipment: await parseEquipment(values.equipment),
    language,
  };
  const missingKey = { gemini: "GEMINI_API_KEY", anthropic: "ANTHROPIC_API_KEY" }[process.env.AI_PROVIDER ?? ""];
  if (missingKey && !process.env[missingKey]) throw new InputError(`.env.local файлында ${missingKey} толтырылмаған.`);
  const provider = createProvider(process.env, { mockFixture: values.fixture });
  const frames = await Promise.all(positionals.map(loadFrame));

  const started = performance.now();
  const analysis = await analyze(provider, frames, conditions);
  const seconds = ((performance.now() - started) / 1000).toFixed(1);

  const L = LABELS[language];
  const notice = provider.name === "mock" ? L.mock : undefined;
  const cost = analysis.cost_usd === null ? L.priceUnknown : `$${analysis.cost_usd.toFixed(4)}`;
  const report = [
    ...(notice ? [`⚠ ${notice}\n`] : []),
    renderReport(analysis.result, language),
    `\n${L.usage}: ${seconds} ${L.seconds}, ${analysis.input_tokens}/${analysis.output_tokens} ${L.tokens}, ${cost}, ${analysis.model}`,
  ].join("\n");
  console.log(report);

  // out/diagram.svg is always the latest; each frame also keeps its own folder.
  const name = path.parse(positionals[0]!).name;
  const folder = path.join("out", name);
  await mkdir(folder, { recursive: true });
  const svg = renderDiagram(analysis.result, language, notice);
  await Promise.all([
    writeFile("out/diagram.svg", svg),
    writeFile(path.join(folder, "diagram.svg"), svg),
    writeFile(path.join(folder, "plan.txt"), `${report}\n`),
    writeFile(path.join(folder, "result.json"), JSON.stringify({ conditions, ...analysis }, null, 2)),
  ]);
  console.log(`\n→ out/diagram.svg\n→ ${folder}/ (diagram.svg, plan.txt, result.json)`);
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`Қате: ${error instanceof AiError ? `${AI_ERRORS[error.code]}\n${message}` : message}`);
  process.exitCode = 1;
});
