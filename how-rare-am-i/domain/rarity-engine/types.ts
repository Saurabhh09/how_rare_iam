import type { DataMode } from "@/domain/models/answers";
import type {
  IntervalMethod,
  SampleStatus,
} from "./statistics";

export type RarityBand =
  | "common"
  | "uncommon"
  | "distinctive"
  | "rare"
  | "very-rare"
  | "unknown";

export type BandBasis = "community" | "research" | "none";

export interface ResearchComparison {
  bucketLabel: string;
  estimate: number;
  ciLower: number | null;
  ciUpper: number | null;
  population: string;
  countryScope: string;
  sampleSize: number | null;
  measurementDetails: string;
  limitations: string;
  derived: string | null;
  sourceId: string;
  sourceTitle: string;
  sourceYear: number | null;
  sourceIdentifier: string | null;
  sourceUrl: string | null;
  alternatives: Array<{
    bucketLabel: string;
    estimate: number | null;
    population: string;
    sourceId: string;
    sourceYear: number | null;
    sourceIdentifier: string | null;
    limitations: string;
  }>;
}

export interface CommunityComparison {
  matching: number;
  eligible: number;
  share: number;
  lower: number;
  upper: number;
  method: IntervalMethod;
  status: SampleStatus;
  /** 1 = rarest answer among the answers that have any observations. */
  rank: number;
  optionsWithData: number;
  distribution: Array<{
    value: string;
    label: string;
    count: number;
    share: number;
    selected: boolean;
  }>;
}

export interface TraitResult {
  questionId: string;
  shortLabel: string;
  questionText: string;
  categoryLabel: string;
  answerValue: string;
  answerLabel: string;
  answerDescription: string | null;
  researchBucketLabel: string | null;
  researchNote: string | null;
  research: ResearchComparison | null;
  community: CommunityComparison | null;
  band: RarityBand;
  bandBasis: BandBasis;
  limitations: string[];
  /** Non-null when the answer needs an explicit in-product caveat. */
  screeningCaveat: string | null;
}

export interface CombinationResult {
  matching: number;
  eligible: number;
  share: number | null;
  lower: number | null;
  upper: number | null;
  method: IntervalMethod | null;
  status: SampleStatus;
  zeroMatch: boolean;
  /** 3/N style bound, shown when there were no observations at all. */
  upperBound: number | null;
  coreQuestions: number;
  answered: number;
  dataVersion: string;
}

export interface RaritySummary {
  traitsEvaluated: number;
  communityCompared: number;
  researchCompared: number;
  /** Answers given by fewer than 1 in 7 respondents (share < 0.15). */
  belowOneInSeven: number;
  /** Answers given by fewer than 1 in 50 respondents (share < 0.02). */
  belowOneInFifty: number;
  rarest: { questionId: string; shortLabel: string; share: number } | null;
  conditionalTraits: number;
}

export interface RarityResult {
  questionSetVersion: string;
  dataMode: DataMode;
  generatedAt: string;
  traits: TraitResult[];
  combination: CombinationResult;
  summary: RaritySummary;
}
