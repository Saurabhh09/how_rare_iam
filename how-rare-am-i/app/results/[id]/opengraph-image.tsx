import { renderShareCard } from "@/features/sharing/render-card";
import { loadResult } from "@/features/rarity/service";
import { isValidPublicId } from "@/domain/research/registry";
import { getRuntimeConfig } from "@/lib/config";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "How Rare Am I? result card";

/**
 * Open Graph card for a shared result. Contains only the combination summary —
 * never individual answers — so a pasted link in a chat app does not leak the
 * respondent's responses.
 */
export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const config = getRuntimeConfig();
  const host = new URL(config.siteUrl).host;

  if (!isValidPublicId(id)) {
    return renderShareCard({
      result: {
        questionSetVersion: "core-2026.1",
        dataMode: config.dataMode,
        generatedAt: new Date().toISOString(),
        traits: [],
        combination: {
          matching: 0,
          eligible: 0,
          share: null,
          lower: null,
          upper: null,
          method: null,
          status: "insufficient",
          zeroMatch: false,
          upperBound: null,
          coreQuestions: 6,
          answered: 0,
          dataVersion: "core-2026.1",
        },
        summary: {
          traitsEvaluated: 0,
          communityCompared: 0,
          researchCompared: 0,
          belowOneInSeven: 0,
          belowOneInFifty: 0,
          rarest: null,
          conditionalTraits: 0,
        },
      },
      siteHost: host,
      includeTraits: false,
    });
  }

  const loaded = await loadResult(id);
  if (!loaded) {
    return new Response("Not found", { status: 404 });
  }

  return renderShareCard({ result: loaded.result, siteHost: host, includeTraits: false });
}
