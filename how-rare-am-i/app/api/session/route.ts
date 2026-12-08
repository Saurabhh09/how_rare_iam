import { z } from "zod";
import { currentSession, fail, guardRequest, json, readBody } from "@/lib/api";
import { getRuntimeConfig } from "@/lib/config";
import { ensureStoreReady } from "@/lib/store";
import {
  CONSENT_VERSION,
  CORE_QUESTION_SET_VERSION,
} from "@/domain/research/registry";
import {
  generateSessionToken,
  hashToken,
  setSessionCookie,
} from "@/lib/session";
import { trackServerEvent } from "@/lib/analytics/server";

const startSchema = z.object({
  consent: z.literal(true),
  challengeToken: z.string().min(6).max(64).optional(),
});

/** Resume: returns any in-progress or completed session for this browser. */
export async function GET() {
  const session = await currentSession();
  if (!session) return json({ session: null });

  const store = await ensureStoreReady();
  const answers = await store.getAnswers(session.id);
  return json({
    session: {
      startedAt: session.startedAt,
      completedAt: session.completedAt,
      publicId: session.publicId,
      questionSetVersion: session.questionSetVersion,
      answers: Object.fromEntries(answers.map((a) => [a.questionId, a.value])),
    },
  });
}

export async function POST(request: Request) {
  const blocked = guardRequest(request, "session", { limit: 12, windowSeconds: 60 });
  if (blocked) return blocked;

  const body = await readBody(request, startSchema);
  if (!body.ok) return body.response;

  const config = getRuntimeConfig();
  const store = await ensureStoreReady();

  const existing = await currentSession();
  if (existing && !existing.completedAt) {
    await trackServerEvent("quiz_resume", { source: "existing_session" }, existing.id);
    return json({
      resumed: true,
      startedAt: existing.startedAt,
      questionSetVersion: existing.questionSetVersion,
    });
  }

  // A completed session is never reused for a new run: that would let one
  // browser overwrite a published result and distort the combined statistics.
  const challenge = body.data.challengeToken
    ? await store.getChallenge(body.data.challengeToken)
    : null;

  const token = generateSessionToken();
  const session = await store.createSession({
    tokenHash: hashToken(token),
    questionSetVersion: CORE_QUESTION_SET_VERSION,
    consentVersion: CONSENT_VERSION,
    dataOrigin: config.dataMode,
    challengeToken: challenge ? challenge.token : null,
  });
  await setSessionCookie(token);
  await trackServerEvent("quiz_start", {
    question_set_version: CORE_QUESTION_SET_VERSION,
    from_challenge: Boolean(challenge),
  }, session.id);

  return json(
    {
      resumed: false,
      startedAt: session.startedAt,
      questionSetVersion: session.questionSetVersion,
    },
    201,
  );
}

export async function DELETE() {
  const session = await currentSession();
  if (!session) return fail("No session", 404);
  return json({ ok: false, message: "Session deletion is not available while a result is published." }, 409);
}
