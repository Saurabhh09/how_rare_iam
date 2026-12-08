import { z } from "zod";
import { currentSession, fail, guardRequest, json, readBody } from "@/lib/api";
import { ensureStoreReady } from "@/lib/store";
import {
  CORE_QUESTION_IDS,
  CORE_QUESTION_SET_VERSION,
  combinationKey,
  hashCombination,
  validateAnswers,
} from "@/domain/research/registry";
import { generatePublicId } from "@/lib/session";
import { trackServerEvent } from "@/lib/analytics/server";

const completionSchema = z.object({
  challengeToken: z.string().min(6).max(64).optional(),
});

/**
 * Finalises the quiz.
 *
 * • The client cannot choose its own result id, cannot set a percentage, and
 *   cannot submit values outside the registry.
 * • Idempotent: a second call returns the existing public result id.
 * • The exact answer pattern is hashed here and only the hash is stored.
 */
export async function POST(request: Request) {
  const blocked = guardRequest(request, "complete", { limit: 10, windowSeconds: 60 });
  if (blocked) return blocked;

  const body = await readBody(request, completionSchema);
  if (!body.ok) return body.response;

  const session = await currentSession();
  if (!session) return fail("No active quiz session", 401);

  if (session.completedAt && session.publicId) {
    return json({ publicId: session.publicId, alreadyComplete: true });
  }
  if (session.questionSetVersion !== CORE_QUESTION_SET_VERSION) {
    return fail("This session was started on an older question set. Please start again.", 409);
  }

  const store = await ensureStoreReady();
  const records = await store.getAnswers(session.id);
  const answers = Object.fromEntries(records.map((r) => [r.questionId, r.value]));

  const validated = validateAnswers(answers, { requireAll: true });
  if (!validated.ok) return fail(validated.error, 422);

  const key = combinationKey(validated.answers, CORE_QUESTION_IDS);
  if (!key) return fail("Incomplete answers cannot be combined", 422);

  const publicId = generatePublicId();
  await store.completeSession(session.id, {
    publicId,
    combinationKey: hashCombination(key),
  });

  await trackServerEvent(
    "quiz_complete",
    {
      question_set_version: session.questionSetVersion,
      from_challenge: Boolean(session.challengeToken ?? body.data.challengeToken),
      answered: Object.keys(validated.answers).length,
    },
    session.id,
  );

  return json({ publicId, alreadyComplete: false });
}
