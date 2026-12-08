import { describe, expect, it } from "vitest";
import { classifyBand, evaluateRarity, BAND_THRESHOLDS } from "@/domain/rarity-engine/engine";
import type { CommunityInput } from "@/domain/rarity-engine/engine";
import { CORE_QUESTION_IDS, CORE_QUESTION_SET_VERSION } from "@/domain/research/registry";
import { buildHeadline } from "@/features/rarity/headline";

const fullAnswers = Object.fromEntries(
  CORE_QUESTION_IDS.map((id) => [id, id === "q-handedness" ? "left" : "first"]),
) as Record<string, string>;

function communityFor(pairs: Array<[string, Record<string, number>]>, eligible: number): CommunityInput[] {
  return pairs.map(([questionId, counts]) => ({
    questionId,
    counts,
    eligible,
    dataVersion: CORE_QUESTION_SET_VERSION,
  }));
}

const BASE_COMMUNITY = communityFor(
  CORE_QUESTION_IDS.map((id) => [
    id,
    { left: 120, right: 800, mixed: 80, first: 200, never: 50, once_or_few: 300, monthly: 300, weekly: 200, rarely: 200, occasionally: 300, often: 300, once: 100, several: 100, frequent: 50, unsure: 100, yes: 50, diagnosed: 30, no: 800 },
  ]),
  1000,
);

describe("band classification", () => {
  it("maps observed shares to plain-language bands", () => {
    expect(classifyBand(0.6)).toBe("common");
    expect(classifyBand(BAND_THRESHOLDS.common)).toBe("common");
    expect(classifyBand(0.2)).toBe("uncommon");
    expect(classifyBand(0.08)).toBe("distinctive");
    expect(classifyBand(0.02)).toBe("rare");
    expect(classifyBand(0.001)).toBe("very-rare");
    expect(classifyBand(null)).toBe("unknown");
  });
});

describe("evaluateRarity", () => {
  it("only evaluates answered questions", () => {
    const result = evaluateRarity({
      answers: { "q-handedness": "left" },
      community: BASE_COMMUNITY,
      combination: null,
    });
    expect(result.traits).toHaveLength(1);
    expect(result.combination.answered).toBe(1);
    expect(result.combination.status).toBe("insufficient");
  });

  it("computes the community share from eligible respondents only", () => {
    const result = evaluateRarity({
      answers: fullAnswers,
      community: BASE_COMMUNITY,
      combination: { matching: 12, eligible: 1000, dataVersion: CORE_QUESTION_SET_VERSION },
    });
    const handedness = result.traits.find((t) => t.questionId === "q-handedness")!;
    expect(handedness.community?.matching).toBe(120);
    expect(handedness.community?.eligible).toBe(1000);
    expect(handedness.community?.share).toBeCloseTo(0.12, 5);
    expect(handedness.community?.rank).toBe(2); // 80 mixed < 120 left < 800 right
  });

  it("withholds a community percentage below the minimum sample", () => {
    const thin = communityFor([["q-handedness", { left: 3, right: 40, mixed: 2 }]], 45);
    const result = evaluateRarity({
      answers: { "q-handedness": "left" },
      community: thin,
      combination: null,
    });
    const trait = result.traits[0];
    expect(trait.community).toBeNull();
    // Falls back to the published estimate for the band, and says so.
    expect(trait.bandBasis).toBe("research");
    expect(trait.band).toBe("distinctive");
  });

  it("treats a missing answer as missing, never as a negative answer", () => {
    const result = evaluateRarity({
      answers: fullAnswers,
      community: communityFor(
        [["q-handedness", { left: 10, right: 90, mixed: 0 }]],
        100,
      ),
      combination: null,
    });
    const handedness = result.traits.find((t) => t.questionId === "q-handedness")!;
    expect(handedness.community?.eligible).toBe(100);
    expect(handedness.community?.distribution.find((d) => d.value === "mixed")?.count).toBe(0);
    // The question total is the number who answered it, not the number of sessions.
    expect(result.summary.communityCompared).toBe(1);
  });

  it("reports a zero match without claiming zero probability", () => {
    const result = evaluateRarity({
      answers: fullAnswers,
      community: BASE_COMMUNITY,
      combination: { matching: 0, eligible: 2400, dataVersion: CORE_QUESTION_SET_VERSION },
    });
    expect(result.combination.zeroMatch).toBe(true);
    expect(result.combination.share).toBe(0);
    expect(result.combination.upperBound).toBeCloseTo(0.00125, 6);
    expect(result.combination.lower).toBe(0);

    const headline = buildHeadline(result);
    expect(headline.headline).toContain("None of the 2,400 completed responses");
    expect(headline.body).toContain("not a probability of zero");
  });

  it("never multiplies marginal prevalences", () => {
    const result = evaluateRarity({
      answers: fullAnswers,
      community: BASE_COMMUNITY,
      combination: { matching: 8, eligible: 1500, dataVersion: CORE_QUESTION_SET_VERSION },
    });
    // 8/1500 observed — an observed joint count, not the product of marginals.
    expect(result.combination.share).toBeCloseTo(8 / 1500, 6);
    const product = result.traits.reduce((acc, t) => acc * (t.community?.share ?? 1), 1);
    expect(result.combination.share).not.toBeCloseTo(product, 6);
  });

  it("includes published estimates with their population and limitations", () => {
    const result = evaluateRarity({
      answers: fullAnswers,
      community: BASE_COMMUNITY,
      combination: null,
    });
    const handedness = result.traits.find((t) => t.questionId === "q-handedness")!;
    expect(handedness.research?.estimate).toBeCloseTo(0.106, 5);
    expect(handedness.research?.population).toMatch(/General population/);
    expect(handedness.research?.limitations.length).toBeGreaterThan(10);
    expect(handedness.research?.sourceIdentifier).toContain("PMID");
  });

  it("shows population-specific sleep paralysis figures separately", () => {
    const result = evaluateRarity({
      answers: { "q-sleep-paralysis": "once" },
      community: BASE_COMMUNITY,
      combination: null,
    });
    const research = result.traits[0].research!;
    expect(research.estimate).toBeCloseTo(0.076, 5);
    const labels = research.alternatives.map((a) => a.bucketLabel).join(" ");
    expect(labels).toContain("student");
    expect(labels).toContain("2024");
    // Never averaged into a single "human" figure.
    expect(research.alternatives.every((a) => a.estimate !== research.estimate)).toBe(true);
  });

  it("does not invent a research comparison for answers the literature does not measure", () => {
    const result = evaluateRarity({
      answers: { "q-grapheme-colour": "unsure" },
      community: BASE_COMMUNITY,
      combination: null,
    });
    const trait = result.traits[0];
    expect(trait.research).toBeNull();
    expect(trait.researchNote).toBeTruthy();
    expect(trait.screeningCaveat).toBeTruthy();
  });

  it("withholds the combination below the combination threshold", () => {
    const result = evaluateRarity({
      answers: fullAnswers,
      community: BASE_COMMUNITY,
      combination: { matching: 0, eligible: 120, dataVersion: CORE_QUESTION_SET_VERSION },
    });
    expect(result.combination.status).toBe("insufficient");
    expect(result.combination.share).toBeNull();
    expect(buildHeadline(result).kicker).toBe("Not yet comparable");
  });

  it("labels the data mode so synthetic results cannot masquerade as live", () => {
    const result = evaluateRarity({
      answers: fullAnswers,
      community: BASE_COMMUNITY,
      combination: { matching: 1, eligible: 2400, dataVersion: CORE_QUESTION_SET_VERSION },
      dataMode: "demo",
    });
    expect(result.dataMode).toBe("demo");
  });
});
