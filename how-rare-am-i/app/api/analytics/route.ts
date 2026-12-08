import { z } from "zod";
import { currentSession, fail, guardRequest, readBody } from "@/lib/api";
import { isTrackedEvent, trackServerEvent } from "@/lib/analytics/server";

const eventSchema = z.object({
  event: z.string().min(2).max(48),
  properties: z.record(z.string().max(48), z.union([z.string().max(120), z.number(), z.boolean(), z.null()])).optional(),
});

/**
 * Accepts only the events on the allow-list, with primitive properties.
 * Nothing that identifies a person is accepted.
 */
export async function POST(request: Request) {
  const blocked = guardRequest(request, "analytics", { limit: 90, windowSeconds: 60 });
  if (blocked) return blocked;

  const body = await readBody(request, eventSchema);
  if (!body.ok) return body.response;
  if (!isTrackedEvent(body.data.event)) return fail("Unknown event", 422);

  const session = await currentSession();
  await trackServerEvent(body.data.event, body.data.properties ?? {}, session?.id ?? null);

  return new Response(null, { status: 204 });
}
