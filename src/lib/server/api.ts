import { z } from "zod";
import { AppError, type ErrorCode } from "../backend/types";

const STATUS: Partial<Record<ErrorCode, number>> = {
  unauthorized: 401, not_found: 404, daily_limit: 429, total_limit: 429, too_many_requests: 429, server: 500,
};

type Context<P> = { params: Promise<P> };

/** Turns thrown errors into `{ error: code }` and refuses writes coming from other sites. */
export const route =
  <P = Record<string, never>>(handler: (request: Request, params: P) => Promise<unknown>) =>
  async (request: Request, context: Context<P>): Promise<Response> => {
    try {
      if (request.method !== "GET" && request.headers.get("sec-fetch-site") === "cross-site") throw new AppError("bad_request");
      const result = await handler(request, await context.params);
      return result instanceof Response ? result : Response.json(result ?? { ok: true });
    } catch (error) {
      const code: ErrorCode = error instanceof AppError ? error.code : error instanceof z.ZodError ? "bad_request" : "server";
      if (code === "server") console.error("api error", (error as Error)?.name);
      return Response.json({ error: code }, { status: STATUS[code] ?? 400 });
    }
  };

export async function body<T extends z.ZodType>(request: Request, schema: T): Promise<z.infer<T>> {
  const json: unknown = await request.json().catch(() => {
    throw new AppError("bad_request");
  });
  return schema.parse(json);
}

export const Id = z.uuid();
