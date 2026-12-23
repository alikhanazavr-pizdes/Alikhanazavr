import type { ErrorCode } from "@/lib/backend/types";

export type ClientErrorCode = ErrorCode | "offline";

export class ApiError extends Error {
  constructor(readonly code: ClientErrorCode) {
    super(code);
  }
}

export async function api<T = unknown>(path: string, method = "GET", data?: unknown): Promise<T> {
  const isFile = data instanceof Blob;
  let response: Response;
  try {
    response = await fetch(path, {
      method,
      headers: data === undefined || isFile ? undefined : { "content-type": "application/json" },
      body: data === undefined ? undefined : isFile ? data : JSON.stringify(data),
    });
  } catch {
    throw new ApiError("offline");
  }
  const json = (await response.json().catch(() => null)) as (T & { error?: ErrorCode }) | null;
  if (!response.ok || json === null) throw new ApiError(json?.error ?? "server");
  return json;
}

export const errorCode = (error: unknown): ClientErrorCode => (error instanceof ApiError ? error.code : "server");
