import type { DataMode } from "@/domain/models/answers";
import type { CommunityInput, CombinationInput } from "@/domain/rarity-engine/engine";

export interface SessionRecord {
  id: string;
  publicId: string | null;
  questionSetVersion: string;
  startedAt: string;
  completedAt: string | null;
  consentVersion: string;
  dataOrigin: DataMode;
  challengeToken: string | null;
  combinationKey: string | null;
}

export interface AnswerRecord {
  questionId: string;
  questionVersion: number;
  value: string;
  answeredAt: string;
}

export interface ChallengeRecord {
  token: string;
  originatingPublicId: string;
  questionSetVersion: string;
  createdAt: string;
  expiresAt: string | null;
  dataOrigin: DataMode;
}

export interface AnalyticsEventInput {
  sessionId: string | null;
  name: string;
  properties: Record<string, unknown>;
  createdAt?: string;
}

export interface SourceRow {
  id: string;
  title: string;
  authors: string | null;
  publicationYear: number | null;
  doi: string | null;
  pmid: string | null;
  pmcid: string | null;
  journal: string | null;
  sourceUrl: string | null;
  studyType: string;
  notes: string;
  verificationStatus: string;
  createdBy: string;
}

export interface CandidateQuestionRow {
  id: string;
  questionText: string;
  scientificDefinition: string;
  category: string;
  evidenceGrade: string;
  approvalStatus: string;
  active: boolean;
  notes: string;
  createdBy: string;
}

export interface QuestionRow {
  id: string;
  questionText: string;
  category: string;
  evidenceGrade: string;
  approvalStatus: string;
  active: boolean;
  version: number;
  inCoreSet: boolean;
  updatedAt: string;
}

export interface StatsSnapshotRow {
  questionId: string;
  answerValue: string;
  matching: number;
  eligible: number;
  observedPercentage: number;
  ciLower: number;
  ciUpper: number;
  dataVersion: string;
  calculatedAt: string;
}

export interface AnalyticsSummary {
  landingViews: number;
  quizStarts: number;
  quizCompletions: number;
  resultViews: number;
  shareAttempts: number;
  challengeVisits: number;
  challengeCompletions: number;
  eventsByName: Record<string, number>;
}

export interface DemoSeedResult {
  sessions: number;
  answers: number;
}

export interface DataStore {
  readonly kind: "sqlite" | "supabase";

  /* sessions */
  createSession(input: {
    tokenHash: string;
    questionSetVersion: string;
    consentVersion: string;
    dataOrigin: DataMode;
    challengeToken: string | null;
  }): Promise<SessionRecord>;
  getSessionByTokenHash(tokenHash: string): Promise<SessionRecord | null>;
  getSessionByPublicId(publicId: string): Promise<SessionRecord | null>;
  saveAnswers(sessionId: string, answers: AnswerRecord[]): Promise<void>;
  getAnswers(sessionId: string): Promise<AnswerRecord[]>;
  completeSession(
    sessionId: string,
    data: { publicId: string; combinationKey: string },
  ): Promise<void>;
  countCompleted(questionSetVersion: string, origin: DataMode): Promise<number>;

  /* statistics */
  getCommunity(
    questionIds: string[],
    questionSetVersion: string,
    origin: DataMode,
  ): Promise<CommunityInput[]>;
  getCombination(
    combinationKey: string,
    questionSetVersion: string,
    origin: DataMode,
  ): Promise<CombinationInput>;
  getStatsSnapshot(): Promise<{ dataVersion: string; calculatedAt: string; rows: StatsSnapshotRow[] } | null>;
  writeStatsSnapshot(rows: StatsSnapshotRow[]): Promise<void>;

  /* challenges */
  createChallenge(record: ChallengeRecord): Promise<void>;
  getChallenge(token: string): Promise<ChallengeRecord | null>;

  /* analytics */
  recordEvents(events: AnalyticsEventInput[], origin?: DataMode): Promise<void>;
  getAnalyticsSummary(origin: DataMode): Promise<AnalyticsSummary>;

  /* research registry mirror + admin */
  listSources(): Promise<SourceRow[]>;
  upsertSource(row: SourceRow): Promise<void>;
  listQuestionRows(): Promise<QuestionRow[]>;
  getQuestionOverrides(): Promise<Record<string, boolean>>;
  setQuestionActive(questionId: string, active: boolean): Promise<void>;
  insertCandidateQuestion(row: CandidateQuestionRow): Promise<void>;

  /* demo data */
  resetDemoData(): Promise<void>;
  seedDemoData(): Promise<DemoSeedResult>;
}
