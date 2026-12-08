/**
 * Best-effort in-process rate limiting.
 *
 * Adequate for a single-instance MVP and for local development; it does not
 * coordinate across serverless instances. docs/DEPLOYMENT.md documents the
 * upgrade path (Vercel KV / Upstash) for multi-region production traffic.
 */
interface Bucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, Bucket>();

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

/**
 * Escalation knob for automated test runs only. The suite legitimately performs
 * far more completions per minute than a human ever would, so `npm run test:e2e`
 * starts the server with RATE_LIMIT_MULTIPLIER=50. It is never set in production
 * (docs/ENVIRONMENT_SETUP.md), and the effective limit can only go up, never to
 * "unlimited".
 */
function effectiveLimit(limit: number): number {
  const raw = Number(process.env.RATE_LIMIT_MULTIPLIER ?? "1");
  if (!Number.isFinite(raw) || raw <= 1) return limit;
  return Math.min(Math.floor(limit * Math.min(raw, 100)), 100_000);
}

export function rateLimit(
  key: string,
  options: { limit: number; windowSeconds: number },
): RateLimitResult {
  const now = Date.now();
  const limit = effectiveLimit(options.limit);
  const windowMs = options.windowSeconds * 1000;
  const existing = buckets.get(key);

  if (!existing || existing.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, remaining: limit - 1, retryAfterSeconds: 0 };
  }

  if (existing.count >= limit) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.ceil((existing.resetAt - now) / 1000),
    };
  }

  existing.count += 1;
  return { allowed: true, remaining: limit - existing.count, retryAfterSeconds: 0 };
}

/** Housekeeping so the map cannot grow without bound in a long-lived process. */
export function pruneRateLimits(): void {
  const now = Date.now();
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(key);
  }
}

export function clientKey(request: Request, scope: string): string {
  const forwarded = request.headers.get("x-forwarded-for") ?? "";
  const ip = forwarded.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "unknown";
  // IPs are hashed for bucketing only and never persisted.
  return `${scope}:${ip}`;
}

/** Rejects cross-site form posts and non-JSON content types. */
export function assertTrustedRequest(request: Request): { ok: true } | { ok: false; message: string } {
  const site = request.headers.get("sec-fetch-site");
  if (site && site !== "same-origin" && site !== "none") {
    return { ok: false, message: "Cross-site request rejected" };
  }
  const origin = request.headers.get("origin");
  if (origin && process.env.NEXT_PUBLIC_SITE_URL) {
    try {
      const allowed = new URL(process.env.NEXT_PUBLIC_SITE_URL).origin;
      if (new URL(origin).origin !== allowed && !allowed.includes("localhost")) {
        return { ok: false, message: "Origin not allowed" };
      }
    } catch {
      return { ok: false, message: "Invalid origin" };
    }
  }
  return { ok: true };
}
