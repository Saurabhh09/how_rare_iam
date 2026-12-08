/**
 * Research registry types.
 *
 * The registry is the single source of truth for what may be asked, why it is
 * allowed to be asked, and which published numbers may be quoted. It is
 * intentionally a code artefact (typed, reviewable, versioned in git) rather
 * than an editable database table: wording errors in a public claim are a
 * correctness bug, not a content edit.
 *
 * Database tables (`research_sources`, `questions`, `question_evidence`) mirror
 * this registry for audit, reporting and the admin console. See docs/RESEARCH_METHODOLOGY.md.
 */

export type EvidenceGrade = "A" | "B" | "C" | "D";

export type ApprovalStatus =
  | "approved" // may appear in the production quiz
  | "conditional" // may appear, limitations must be disclosed in-product
  | "hold" // retained in the registry, never served to respondents
  | "rejected"; // retained for the audit trail only

export type QuestionCategory =
  | "sleep"
  | "perception"
  | "lateralisation"
  | "vision"
  | "memory";

export type MeasurementMethod =
  | "self-report"
  | "self-report-screening"
  | "interactive-test";

export type VerificationStatus =
  | "identifier-verified" // DOI/PMID/PMCID recorded and resolvable
  | "metadata-incomplete" // identifier recorded, bibliographic fields pending
  | "unverified";

export interface ResearchSource {
  id: string;
  title: string;
  /** null when the identifier was supplied without author metadata. Never guessed. */
  authors: string | null;
  publicationYear: number | null;
  doi: string | null;
  pmid: string | null;
  pmcid: string | null;
  journal: string | null;
  /** Human-readable canonical link, derived from the strongest identifier present. */
  sourceUrl: string | null;
  studyType: string;
  verificationStatus: VerificationStatus;
  notes: string;
}

/**
 * One published prevalence figure.
 *
 * `bucket` is the machine key an answer option points at. Several estimates can
 * share a bucket when they describe different populations (e.g. general
 * population vs students) — they are never averaged into a single number.
 */
export interface EvidenceEstimate {
  id: string;
  sourceId: string;
  bucket: string;
  bucketLabel: string;
  /** Who was measured. Rendered verbatim next to the percentage. */
  studyPopulation: string;
  countryScope: string;
  sampleSize: number | null;
  /** Proportion in 0..1. Null when the source reports no usable point estimate. */
  prevalence: number | null;
  ciLower: number | null;
  ciUpper: number | null;
  measurementDetails: string;
  limitations: string;
  /** Exactly one estimate per bucket may be primary; it is the headline figure. */
  primary: boolean;
  /** Set when the figure is arithmetic derived rather than directly pooled. */
  derived?: string;
}

export interface AnswerOption {
  value: string;
  label: string;
  description?: string;
  /** Evidence bucket this option maps to, if any published estimate applies. */
  researchBucket: string | null;
  /** Shown when the published estimate does not describe this answer precisely. */
  researchNote?: string;
}

export interface Question {
  id: string;
  /** Short label used in charts and compact summaries. */
  shortLabel: string;
  questionText: string;
  /** Operational definition used for scoring and for the methodology page. */
  scientificDefinition: string;
  category: QuestionCategory;
  categoryLabel: string;
  /** Optional plain-language clarification shown under the question. */
  helperText: string | null;
  measurementMethod: MeasurementMethod;
  answerType: "single-choice";
  options: AnswerOption[];
  evidenceGrade: EvidenceGrade;
  approvalStatus: ApprovalStatus;
  approvalNotes: string;
  selfReportReliability: "low" | "moderate" | "moderate-to-high";
  interactiveTestRequired: boolean;
  limitations: string[];
  version: number;
  lastVerified: string;
  /** True when the question belongs to the comparable core set. */
  inCoreSet: boolean;
  evidence: EvidenceEstimate[];
}
