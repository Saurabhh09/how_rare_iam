import type { AnswerMap, DataMode } from "@/domain/models/answers";
import {
  CORE_QUESTION_IDS,
  CORE_QUESTION_SET_VERSION,
  getOption,
  getPrimaryEstimate,
  getQuestion,
  getSecondaryEstimates,
} from "@/domain/research/registry";
import { SOURCE_BY_ID } from "@/domain/research/sources";
import type { Question } from "@/domain/research/types";
import {
  DEFAULT_SAMPLE_POLICY,
  proportionEstimate,
  sampleStatus,
  type SamplePolicy,
} from "./statistics";
import type {
  CombinationResult,
  CommunityComparison,
  RarityBand,
  RarityResult,
  RaritySummary,
  ResearchComparison,
  TraitResult,
} from "./types";

/* ---------------------------------------------------------------------------
 * Band thresholds — a description of an observed share, not a percentile.
 * ------------------------------------------------------------------------ */

export const BAND_THRESHOLDS = {
  common: 0.4,
  uncommon: 0.15,
  distinctive: 0.05,
  rare: 0.01,
} as const;

export const BAND_COPY: Record<RarityBand, { label: string; copy: string }> = {
  common: {
    label: "Common",
    copy: "Most people answer this way. Being common is the default, not a failure.",
  },
  uncommon: {
    label: "Uncommon",
    copy: "A minority answer, but not a lonely one.",
  },
  distinctive: {
    label: "Distinctive",
    copy: "A small minority of respondents share this answer.",
  },
  rare: {
    label: "Rare",
    copy: "Only a very small number of respondents share this answer.",
  },
  "very-rare": {
    label: "Very rare",
    copy: "This answer is at the edge of what this sample can measure.",
  },
  unknown: {
    label: "Not established",
    copy: "There is not enough comparable data to place this answer.",
  },
};

export function classifyBand(share: number | null): RarityBand {
  if (share === null || Number.isNaN(share)) return "unknown";
  if (share >= BAND_THRESHOLDS.common) return "common";
  if (share >= BAND_THRESHOLDS.uncommon) return "uncommon";
  if (share >= BAND_THRESHOLDS.distinctive) return "distinctive";
  if (share >= BAND_THRESHOLDS.rare) return "rare";
  return "very-rare";
}

/* ---------------------------------------------------------------------------
 * Inputs
 * ------------------------------------------------------------------------ */

export interface CommunityInput {
  questionId: string;
  counts: Record<string, number>;
  eligible: number;
  dataVersion: string;
}

export interface CombinationInput {
  matching: number;
  eligible: number;
  dataVersion: string;
}

export interface EvaluateInput {
  answers: AnswerMap;
  community: CommunityInput[] | Map<string, CommunityInput>;
  combination: CombinationInput | null;
  policy?: SamplePolicy;
  dataMode?: DataMode;
  generatedAt?: string;
  questionSetVersion?: string;
}

/* ---------------------------------------------------------------------------
 * Builders
 * ------------------------------------------------------------------------ */

function buildResearch(question: Question, bucket: string): ResearchComparison | null {
  const primary = getPrimaryEstimate(question, bucket);
  if (!primary) return null;
  const source = SOURCE_BY_ID.get(primary.sourceId) ?? null;
  const identifier = source?.doi
    ? `doi:${source.doi}`
    : source?.pmid
      ? `PMID ${source.pmid}`
      : source?.pmcid
        ? source.pmcid
        : null;

  const alternatives = getSecondaryEstimates(question, bucket).map((alt) => {
    const altSource = SOURCE_BY_ID.get(alt.sourceId) ?? null;
    return {
      bucketLabel: alt.bucketLabel,
      estimate: alt.prevalence,
      population: alt.studyPopulation,
      sourceId: alt.sourceId,
      sourceYear: altSource?.publicationYear ?? null,
      sourceIdentifier: altSource?.doi
        ? `doi:${altSource.doi}`
        : altSource?.pmid
          ? `PMID ${altSource.pmid}`
          : altSource?.pmcid ?? null,
      limitations: alt.limitations,
    };
  });

  return {
    bucketLabel: primary.bucketLabel,
    estimate: primary.prevalence ?? 0,
    ciLower: primary.ciLower,
    ciUpper: primary.ciUpper,
    population: primary.studyPopulation,
    countryScope: primary.countryScope,
    sampleSize: primary.sampleSize,
    measurementDetails: primary.measurementDetails,
    limitations: primary.limitations,
    derived: primary.derived ?? null,
    sourceId: primary.sourceId,
    sourceTitle: source?.title ?? primary.sourceId,
    sourceYear: source?.publicationYear ?? null,
    sourceIdentifier: identifier,
    sourceUrl: source?.sourceUrl ?? null,
    alternatives,
  };
}

function buildCommunity(
  question: Question,
  answerValue: string,
  input: CommunityInput,
  policy: SamplePolicy,
): CommunityComparison {
  const distribution = question.options.map((option) => {
    const count = input.counts[option.value] ?? 0;
    return {
      value: option.value,
      label: option.label,
      count,
      share: input.eligible > 0 ? count / input.eligible : 0,
      selected: option.value === answerValue,
    };
  });

  const matching = input.counts[answerValue] ?? 0;
  const estimate = proportionEstimate(matching, input.eligible);
  const withData = distribution.filter((d) => d.count > 0);
  const sorted = [...withData].sort((a, b) => a.share - b.share || a.value.localeCompare(b.value));
  const rank = sorted.findIndex((d) => d.value === answerValue) + 1;

  return {
    matching,
    eligible: input.eligible,
    share: estimate.estimate,
    lower: estimate.lower,
    upper: estimate.upper,
    method: estimate.method,
    status: sampleStatus(input.eligible, policy, "individual"),
    rank: rank > 0 ? rank : 0,
    optionsWithData: withData.length,
    distribution,
  };
}

/* ---------------------------------------------------------------------------
 * Main entry point — pure. No I/O, no clock, no randomness.
 * ------------------------------------------------------------------------ */

export function evaluateRarity(input: EvaluateInput): RarityResult {
  const policy = input.policy ?? DEFAULT_SAMPLE_POLICY;
  const communityMap =
    input.community instanceof Map
      ? input.community
      : new Map(input.community.map((c) => [c.questionId, c]));

  const traits: TraitResult[] = [];

  for (const questionId of CORE_QUESTION_IDS) {
    const answerValue = input.answers[questionId];
    if (!answerValue) continue; // unanswered is never treated as a negative answer
    const question = getQuestion(questionId);
    const option = getOption(question, answerValue);
    if (!option) continue;

    const communityInput = communityMap.get(questionId) ?? null;
    const communityOnly =
      communityInput && communityInput.eligible > 0
        ? buildCommunity(question, answerValue, communityInput, policy)
        : null;

    // Below the minimum sample we withhold the share entirely rather than
    // showing a number the sample cannot support.
    const community =
      communityOnly && communityOnly.status !== "insufficient" ? communityOnly : null;

    const research = option.researchBucket
      ? buildResearch(question, option.researchBucket)
      : null;

    let band: RarityBand = "unknown";
    let bandBasis: "community" | "research" | "none" = "none";
    if (community) {
      band = classifyBand(community.share);
      bandBasis = "community";
    } else if (research && research.estimate > 0) {
      band = classifyBand(research.estimate);
      bandBasis = "research";
    }

    traits.push({
      questionId,
      shortLabel: question.shortLabel,
      questionText: question.questionText,
      categoryLabel: question.categoryLabel,
      answerValue,
      answerLabel: option.label,
      answerDescription: option.description ?? null,
      researchBucketLabel: research?.bucketLabel ?? null,
      researchNote: option.researchNote ?? null,
      research,
      community,
      band,
      bandBasis,
      limitations: question.limitations,
      screeningCaveat:
        question.measurementMethod === "self-report-screening" ||
        question.selfReportReliability === "low"
          ? "This is a self-report screening answer, not a test result. Treat the published figure as context, not as a measurement of you."
          : null,
    });
  }

  /* ---------------------------- combination ---------------------------- */

  const combination = buildCombination(input, policy);

  /* ------------------------------ summary ------------------------------ */

  const communityCompared = traits.filter((t) => t.community).length;
  const belowOneInSeven = traits.filter(
    (t) => t.community && t.community.share < 0.15,
  ).length;
  const belowOneInFifty = traits.filter(
    (t) => t.community && t.community.share < 0.02,
  ).length;

  const rarestTrait = traits
    .filter((t) => t.community)
    .sort((a, b) => (a.community!.share - b.community!.share))[0];

  const summary: RaritySummary = {
    traitsEvaluated: traits.length,
    communityCompared,
    researchCompared: traits.filter((t) => t.research).length,
    belowOneInSeven,
    belowOneInFifty,
    rarest: rarestTrait
      ? {
          questionId: rarestTrait.questionId,
          shortLabel: rarestTrait.shortLabel,
          share: rarestTrait.community!.share,
        }
      : null,
    conditionalTraits: traits.filter((t) => t.screeningCaveat).length,
  };

  return {
    questionSetVersion: input.questionSetVersion ?? CORE_QUESTION_SET_VERSION,
    dataMode: input.dataMode ?? "live",
    generatedAt: input.generatedAt ?? new Date().toISOString(),
    traits,
    combination,
    summary,
  };
}

function buildCombination(input: EvaluateInput, policy: SamplePolicy): CombinationResult {
  const answered = CORE_QUESTION_IDS.filter((id) => Boolean(input.answers[id])).length;
  const base: CombinationResult = {
    matching: 0,
    eligible: 0,
    share: null,
    lower: null,
    upper: null,
    method: null,
    status: "insufficient",
    zeroMatch: false,
    upperBound: null,
    coreQuestions: CORE_QUESTION_IDS.length,
    answered,
    dataVersion: input.combination?.dataVersion ?? "unknown",
  };

  if (!input.combination || answered < CORE_QUESTION_IDS.length) return base;

  const { matching, eligible, dataVersion } = input.combination;
  const status = sampleStatus(eligible, policy, "combination");

  if (eligible === 0 || status === "insufficient") {
    return { ...base, matching, eligible, dataVersion, status: "insufficient" };
  }

  const estimate = proportionEstimate(matching, eligible);

  return {
    ...base,
    matching,
    eligible,
    share: estimate.estimate,
    lower: estimate.lower,
    upper: estimate.upper,
    method: estimate.method,
    status,
    zeroMatch: matching === 0,
    upperBound: estimate.method === "rule-of-three" ? estimate.upper : null,
    dataVersion,
  };
}
