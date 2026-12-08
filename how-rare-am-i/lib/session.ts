import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import type { SessionRecord } from "@/lib/store/types";

export const SESSION_COOKIE = "hrai_sid";
export const SESSION_COOKIE_MAX_AGE = 60 * 60 * 24 * 30;

/** Raw token lives only in the httpOnly cookie; the database stores its hash. */
export function generateSessionToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function generatePublicId(): string {
  // 16 base36 chars ≈ 82 bits of entropy — unguessable, but short enough to share.
  const bytes = randomBytes(10);
  let value = 0n;
  for (const byte of bytes) value = (value << 8n) | BigInt(byte);
  return value.toString(36).padStart(16, "0").slice(-16);
}

export function generateChallengeToken(): string {
  return randomBytes(9).toString("base64url").replace(/[-_]/g, "").slice(0, 12);
}

export async function readSessionToken(): Promise<string | null> {
  const store = await cookies();
  return store.get(SESSION_COOKIE)?.value ?? null;
}

export async function setSessionCookie(token: string): Promise<void> {
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_COOKIE_MAX_AGE,
  });
}

export interface ResolvedSession {
  session: SessionRecord;
  tokenHash: string;
}

/** Resolves the cookie to a stored session. Returns null when absent or unknown. */
export async function resolveSession(
  lookup: (hash: string) => Promise<SessionRecord | null>,
): Promise<ResolvedSession | null> {
  const token = await readSessionToken();
  if (!token) return null;
  const tokenHash = hashToken(token);
  const session = await lookup(tokenHash);
  if (!session) return null;
  return { session, tokenHash };
}

const sessionIdPattern = /^[0-9a-f-]{36}$/;
export function isUuid(value: string): boolean {
  return sessionIdPattern.test(value);
}
