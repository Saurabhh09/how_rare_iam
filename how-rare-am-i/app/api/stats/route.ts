import { getPublicStats } from "@/features/rarity/service";
import { DATA_MODE_COPY, getRuntimeConfig } from "@/lib/config";

/**
 * Public aggregate statistics. Contains no individual responses and no session
 * identifiers — only answer distributions for the current question set.
 */
export async function GET() {
  const [stats, config] = [await getPublicStats(), getRuntimeConfig()];
  return new Response(
    JSON.stringify({
      ...stats,
      samplePolicy: config.samplePolicy,
      disclosure: DATA_MODE_COPY[stats.dataMode],
      notes: [
        "Counts are respondents who answered that question and completed the quiz.",
        "Missing answers are never counted as negative answers.",
        "Observed shares describe a self-selected sample, not a population.",
      ],
    }),
    {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "public, max-age=0, s-maxage=60, stale-while-revalidate=120",
      },
    },
  );
}
