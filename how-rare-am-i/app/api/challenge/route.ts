import { z } from "zod";
import { currentSession, fail, guardRequest, json, readBody } from "@/lib/api";
import { ensureStoreReady } from "@/lib/store";
import { getRuntimeConfig } from "@/lib/config";
import { generateChallengeToken } from "@/lib/session";
import { trackServerEvent } from "@/lib/analytics/server";

const challengeSchema = z.object({}).strict();

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

export async function POST(request: Request) {
  const blocked = guardRequest(request, "challenge", { limit: 8, windowSeconds: 60 });
  if (blocked) return blocked;

  const body = await readBody(request, challengeSchema);
  if (!body.ok) return body.response;

  const session = await currentSession();
  if (!session) return fail("No session", 401);
  if (!session.completedAt || !session.publicId) {
    return fail("Complete the quiz before creating a challenge", 409);
  }

  const store = await ensureStoreReady();
  const token = generateChallengeToken();
  await store.createChallenge({
    token,
    originatingPublicId: session.publicId,
    questionSetVersion: session.questionSetVersion,
    createdAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + THIRTY_DAYS_MS).toISOString(),
    dataOrigin: session.dataOrigin,
  });

  await trackServerEvent("challenge_created", { token_length: token.length }, session.id);

  const { siteUrl } = getRuntimeConfig();
  return json({ token, url: `${siteUrl}/challenge/${token}` }, 201);
}
