import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

export const ADMIN_COOKIE = "hrai_admin";
const TTL_SECONDS = 60 * 60 * 8;

function secret(): string | null {
  return process.env.ADMIN_COOKIE_SECRET || null;
}

function expectedToken(): string | null {
  const key = secret();
  if (!key) return null;
  const issued = Math.floor(Date.now() / (TTL_SECONDS * 1000));
  return createHmac("sha256", key).update(`admin:${issued}`).digest("hex");
}

function previousToken(): string | null {
  const key = secret();
  if (!key) return null;
  const issued = Math.floor(Date.now() / (TTL_SECONDS * 1000)) - 1;
  return createHmac("sha256", key).update(`admin:${issued}`).digest("hex");
}

export function adminConfigured(): boolean {
  return Boolean(process.env.ADMIN_PASSWORD && process.env.ADMIN_COOKIE_SECRET);
}

export function verifyPassword(candidate: string): boolean {
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected) return false;
  const a = Buffer.from(candidate);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export async function isAdmin(): Promise<boolean> {
  const store = await cookies();
  const token = store.get(ADMIN_COOKIE)?.value;
  if (!token) return false;
  const options = [expectedToken(), previousToken()].filter(Boolean) as string[];
  return options.some((candidate) => {
    const a = Buffer.from(candidate);
    const b = Buffer.from(token);
    return a.length === b.length && timingSafeEqual(a, b);
  });
}

export async function issueAdminCookie(): Promise<void> {
  const token = expectedToken();
  if (!token) throw new Error("ADMIN_COOKIE_SECRET is not configured");
  const store = await cookies();
  store.set(ADMIN_COOKIE, token, {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    path: "/admin",
    maxAge: TTL_SECONDS,
  });
}

export async function clearAdminCookie(): Promise<void> {
  const store = await cookies();
  store.delete(ADMIN_COOKIE);
}

export async function requireAdmin(): Promise<void> {
  if (!(await isAdmin())) {
    throw new Error("Unauthorised: admin session required");
  }
}
