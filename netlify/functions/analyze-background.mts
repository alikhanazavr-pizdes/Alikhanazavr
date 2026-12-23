import { timingSafeEqual } from "node:crypto";
import type { Config } from "@netlify/functions";
import { runAnalysisAs } from "../../src/lib/server/job";

const same = (a: string, b: string) =>
  a.length === b.length && a.length > 0 && timingSafeEqual(Buffer.from(a), Buffer.from(b));

export default async (request: Request) => {
  if (!same(request.headers.get("x-job-secret") ?? "", process.env.JOB_SECRET ?? "")) return;
  const { id, token } = (await request.json()) as { id: string; token: string };
  await runAnalysisAs(token, id);
};

export const config: Config = { background: true };
