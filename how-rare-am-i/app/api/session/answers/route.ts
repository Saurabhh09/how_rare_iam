import { z } from "zod";
import { currentSession, fail, guardRequest, json, readBody } from "@/lib/api";
import { ensureStoreReady } from "@/lib/store";
import { validateAnswers } from "@/domain/research/registry";
import { trackServerEvent } from "@/lib/analytics/server";

const answersSchema = z.object({
  answers: z.record(z.string().min(1).max(64), z.string().min(1).max(64)),
});

/**
 * Autosave. Answers may be partial; unknown question ids and unknown option
 * values are rejected outright so an invalid value can never reach the
 * statistics layer.
 */
export async function PATCH(request: Request) {
  const blocked = guardRequest(request, "answers", { limit: 120, windowSeconds: 60 });
  if (blocked) return blocked;

  const body = await readBody(request, answersSchema);
  if (!body.ok) return body.response;

  const session = await currentSession();
  if (!session) return fail("No active quiz session", 401);
  if (session.completedAt) return fail("This session is already complete", 409);

  const validated = validateAnswers(body.data.answers);
  if (!validated.ok) return fail(validated.error, 422);

  const store = await ensureStoreReady();
  const answeredAt = new Date().toISOString();
  await store.saveAnswers(
    session.id,
    Object.entries(validated.answers).map(([questionId, value]) => ({
      questionId,
      questionVersion: 1,
      value,
      answeredAt,
    })),
  );

  await trackServerEvent("question_answered", {
    answered_count: Object.keys(validated.answers).length,
  }, session.id);

  return json({ saved: Object.keys(validated.answers).length });
}
