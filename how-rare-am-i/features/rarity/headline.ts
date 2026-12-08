import { formatCount, formatInterval, formatPercent } from "@/domain/rarity-engine/statistics";
import type { RarityResult } from "@/domain/rarity-engine/types";

export interface HeadlineBlock {
  kicker: string;
  headline: string;
  body: string;
  statPrimary: string | null;
  statCaption: string | null;
}

/**
 * The result headline is generated only from observed counts. There is no
 * "global rarity percentile" and no multiplication of marginal prevalences.
 */
export function buildHeadline(result: RarityResult): HeadlineBlock {
  const { combination } = result;

  if (combination.status === "insufficient") {
    return {
      kicker: "Not yet comparable",
      headline:
        combination.eligible > 0
          ? "The sample is not yet large enough to compare your exact combination."
          : "You are among the first to answer this question set.",
      body:
        combination.eligible > 0
          ? `${formatCount(combination.eligible)} completed responses exist on this question set. Combination comparison needs a larger sample before it can say anything meaningful, so none is shown.`
          : "Once enough people have completed the quiz, this page will be able to report how many share your exact pattern.",
      statPrimary: null,
      statCaption: null,
    };
  }

  if (combination.zeroMatch) {
    const bound = combination.upperBound;
    return {
      kicker: "Exact pattern",
      headline: `None of the ${formatCount(combination.eligible)} completed responses matched your exact pattern.`,
      body: `That is not a probability of zero. With no observations, roughly the best the data can say is that your pattern occurs in fewer than ${bound ? formatPercent(bound, { digits: 1 }) : "a small share"} of comparable respondents — an approximate upper bound, not a prevalence.`,
      statPrimary: "0",
      statCaption: `exact matches in ${formatCount(combination.eligible)} responses`,
    };
  }

  const share = combination.share ?? 0;
  const interval =
    combination.lower !== null && combination.upper !== null
      ? formatInterval({ lower: combination.lower, upper: combination.upper })
      : null;

  return {
    kicker: "Exact pattern",
    headline: `${formatCount(combination.matching)} of ${formatCount(combination.eligible)} completed responses answered exactly as you did.`,
    body: `Observed frequency ${formatPercent(share, { digits: share < 0.01 ? 2 : 1 })}${
      interval ? ` (95% CI ${interval})` : ""
    }. This is an exact joint count from this sample — not a product of individual trait probabilities, which would assume traits are independent of each other.`,
    statPrimary: formatPercent(share, { digits: share < 0.01 ? 2 : 1 }),
    statCaption: `of ${formatCount(combination.eligible)} comparable responses`,
  };
}

/** Short line shared by the result page, share card and OG image. */
export function summariseRarity(result: RarityResult): string {
  const { summary, combination } = result;
  if (combination.status !== "insufficient" && combination.matching > 0) {
    return `${combination.matching} of ${formatCount(combination.eligible)} responses share this exact pattern.`;
  }
  if (combination.status !== "insufficient" && combination.zeroMatch) {
    return `No exact match among ${formatCount(combination.eligible)} responses.`;
  }
  if (summary.rarest) {
    return `Rarest answer: ${summary.rarest.shortLabel} — ${formatPercent(summary.rarest.share, { digits: 1 })} of respondents.`;
  }
  return "Answer pattern recorded.";
}

export function bandTone(band: string): "violet" | "cyan" | "neutral" {
  if (band === "rare" || band === "very-rare") return "violet";
  if (band === "distinctive") return "cyan";
  return "neutral";
}
