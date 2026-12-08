import { getRuntimeConfig } from "@/lib/config";
import { getStore } from "@/lib/store";
import type { AnalyticsEventInput } from "@/lib/store/types";

/**
 * First-party, privacy-conscious event tracking.
 *
 * • No cookies beyond the anonymous session cookie already required to save
 *   quiz progress.
 * • No IP addresses, user agents or personal identifiers are stored.
 * • Events are written to our own `analytics_events` table.
 * • If POSTHOG_API_KEY is set, the same event is forwarded server-side to
 *   PostHog's capture endpoint. No PostHog SDK is loaded in the browser, so the
 *   client JavaScript budget is unaffected and ad-blockers cannot distort it.
 */

export const TRACKED_EVENTS = [
  "landing_view",
  "quiz_intro_view",
  "quiz_start",
  "quiz_resume",
  "question_answered",
  "quiz_complete",
  "result_view",
  "evidence_opened",
  "share_attempt",
  "share_intent",
  "share_copy",
  "share_download",
  "challenge_created",
  "challenge_visit",
  "challenge_complete",
  "methodology_view",
] as const;

export type TrackedEvent = (typeof TRACKED_EVENTS)[number];

const allowed = new Set<string>(TRACKED_EVENTS);

export function isTrackedEvent(name: string): name is TrackedEvent {
  return allowed.has(name);
}

export async function trackServerEvent(
  name: TrackedEvent,
  properties: Record<string, unknown> = {},
  sessionId: string | null = null,
): Promise<void> {
  const config = getRuntimeConfig();
  const event: AnalyticsEventInput = {
    name,
    properties,
    sessionId,
    createdAt: new Date().toISOString(),
  };

  try {
    await getStore().recordEvents([event], config.dataMode);
  } catch (error) {
    console.error("[analytics] failed to persist event", name, error);
  }

  if (config.analytics.posthogKey) {
    void forwardToPosthog(config, event);
  }
}

async function forwardToPosthog(
  config: ReturnType<typeof getRuntimeConfig>,
  event: AnalyticsEventInput,
): Promise<void> {
  try {
    await fetch(`${config.analytics.posthogHost}/capture/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        api_key: config.analytics.posthogKey,
        event: event.name,
        distinct_id: event.sessionId ?? `anon-${Math.random().toString(36).slice(2)}`,
        properties: { ...event.properties, data_mode: config.dataMode, $lib: "hrai-server" },
        timestamp: event.createdAt,
      }),
      signal: AbortSignal.timeout(2500),
    });
  } catch (error) {
    console.error("[analytics] posthog forward failed", error);
  }
}
