import type { ZodType } from "zod";
import { getRuntimeConfig } from "@/lib/config";
import { getStore } from "@/lib/store";
import { rateLimit, assertTrustedRequest, clientKey } from "@/lib/rate-limit";
import { hashToken, readSessionToken } from "@/lib/session";
import type { SessionRecord } from "@/lib/store/types";

export interface ApiError {
  error: string;
  detail?: string;
}

function headers(extra: Record<string, string> = {}): HeadersInit {
  return {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    ...extra,
  };
}

export function json<T>(data: T, status = 200): Response {
  return new Response(JSON.stringify(data), { status, headers: headers() });
}

export function fail(message: string, status = 400, detail?: string): Response {
  return json<ApiError>({ error: message, detail }, status);
}

export async function readBody<T>(
  request: Request,
  schema: ZodType<T>,
): Promise<{ ok: true; data: T } | { ok: false; response: Response }> {
  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) {
    return { ok: false, response: fail("Expected application/json", 415) };
  }
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return { ok: false, response: fail("Malformed JSON body", 400) };
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    return {
      ok: false,
      response: fail("Invalid request body", 422, parsed.error.issues[0]?.message),
    };
  }
  return { ok: true, data: parsed.data };
}

/** Returns null when the request is acceptable, otherwise a ready-made response. */
export function guardRequest(
  request: Request,
  scope: string,
  options: { limit: number; windowSeconds: number } = { limit: 60, windowSeconds: 60 },
): Response | null {
  const trusted = assertTrustedRequest(request);
  if (!trusted.ok) return fail(trusted.message, 403);

  const limited = rateLimit(clientKey(request, scope), options);
  if (!limited.allowed) {
    return new Response(JSON.stringify({ error: "Too many requests" } satisfies ApiError), {
      status: 429,
      headers: headers({ "Retry-After": String(limited.retryAfterSeconds) }),
    });
  }
  return null;
}

export async function currentSession(): Promise<SessionRecord | null> {
  const token = await readSessionToken();
  if (!token) return null;
  const store = getStore();
  return store.getSessionByTokenHash(hashToken(token));
}

export function currentDataMode() {
  return getRuntimeConfig().dataMode;
}
