/**
 * npm run eval -- <folder>
 * The folder holds the frames and manifest.json: [{ "file", "key_side": "left|right|front|back", "key_temp": "warm|neutral|cool" }]
 * written by a person who knows how the frame was lit. Every frame costs one real analysis.
 */
import { readFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { z } from "zod";
import { analyze } from "../src/lib/ai/analyze";
import { createProvider } from "../src/lib/ai/provider";

const Manifest = z
  .array(
    z.object({
      file: z.string(),
      key_side: z.enum(["left", "right", "front", "back"]),
      key_temp: z.enum(["warm", "neutral", "cool"]),
    }),
  )
  .min(1);

const sideOf = (azimuth: number) => {
  const a = Math.abs(azimuth);
  return a <= 20 ? "front" : a >= 160 ? "back" : azimuth < 0 ? "left" : "right";
};
const tempOf = (mired: number) => (mired >= 25 ? "warm" : mired <= -25 ? "cool" : "neutral");

const folder = process.argv[2];
if (!folder) {
  console.error("Usage: npm run eval -- <folder with manifest.json>");
  process.exit(1);
}
try {
  process.loadEnvFile(".env.local");
} catch {
  // No local settings: the mock provider is used.
}

const items = Manifest.parse(JSON.parse(await readFile(path.join(folder, "manifest.json"), "utf8")));
const provider = createProvider(process.env);
const total = { side: 0, temp: 0, failed: 0, cost: 0, seconds: 0 };

for (const item of items) {
  const started = Date.now();
  try {
    const jpeg = await sharp(path.join(folder, item.file))
      .rotate()
      .resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true })
      .jpeg({ quality: 90 })
      .toBuffer();
    const { result, cost_usd } = await analyze(
      provider,
      [{ mimeType: "image/jpeg", base64: jpeg.toString("base64") }],
      { camera_wb: 4300, room: null, equipment: null, language: "ru" },
    );
    const key = result.sources.find((s) => s.role === "key");
    const side = key ? sideOf(key.azimuth_deg) : "none";
    const temp = key ? tempOf(key.wb_offset_mired) : "none";
    if (side === item.key_side) total.side++;
    if (temp === item.key_temp) total.temp++;
    total.cost += cost_usd ?? 0;
    console.log(`${item.file}: side ${side}/${item.key_side}, colour ${temp}/${item.key_temp}`);
  } catch (error) {
    total.failed++;
    console.log(`${item.file}: failed (${(error as Error).name})`);
  }
  total.seconds += (Date.now() - started) / 1000;
}

const percent = (n: number) => `${Math.round((n / items.length) * 100)}%`;
console.log(`\nKey side ${percent(total.side)}, key colour ${percent(total.temp)}, failed ${total.failed} of ${items.length}`);
console.log(`Average ${(total.seconds / items.length).toFixed(1)} s, total cost $${total.cost.toFixed(3)}`);
