import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";
import type { DataMode } from "@/domain/models/answers";
import type { CommunityInput, CombinationInput } from "@/domain/rarity-engine/engine";
import { generateDemoDataset } from "./demo-data";
import type {
  AnalyticsEventInput,
  AnalyticsSummary,
  AnswerRecord,
  CandidateQuestionRow,
  ChallengeRecord,
  DataStore,
  DemoSeedResult,
  QuestionRow,
  SessionRecord,
  SourceRow,
  StatsSnapshotRow,
} from "./types";

/**
 * Supabase/Postgres adapter.
 *
 * Runs server-side only, using the service-role key. Row Level Security is left
 * enabled on every table with no policies for anonymous/authenticated roles, so
 * the browser client (if one is ever added) can read nothing directly. All
 * public statistics are served through server routes after validation.
 *
 * Aggregations are performed by the SQL functions in
 * database/migrations/0001_init.sql (`community_distribution`,
 * `combination_observation`) rather than by downloading rows.
 */

type SupabaseRow = Record<string, unknown>;

function fail(context: string, error: { message: string } | null): never {
  throw new Error(`[supabase] ${context}: ${error?.message ?? "unknown error"}`);
}

export class SupabaseStore implements DataStore {
  readonly kind = "supabase" as const;
  private client: SupabaseClient;

  constructor() {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key) {
      throw new Error(
        "DATA_ADAPTER=supabase requires NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY. See docs/ENVIRONMENT_SETUP.md",
      );
    }
    this.client = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { "x-application-name": "how-rare-am-i" } },
    });
  }

  private mapSession(row: SupabaseRow): SessionRecord {
    return {
      id: String(row.id),
      publicId: (row.public_id as string | null) ?? null,
      questionSetVersion: String(row.question_set_version),
      startedAt: String(row.started_at),
      completedAt: (row.completed_at as string | null) ?? null,
      consentVersion: String(row.consent_version),
      dataOrigin: row.data_origin as DataMode,
      challengeToken: (row.challenge_token as string | null) ?? null,
      combinationKey: (row.combination_key as string | null) ?? null,
    };
  }

  async createSession(input: {
    tokenHash: string;
    questionSetVersion: string;
    consentVersion: string;
    dataOrigin: DataMode;
    challengeToken: string | null;
  }): Promise<SessionRecord> {
    const { data, error } = await this.client
      .from("quiz_sessions")
      .insert({
        id: randomUUID(),
        token_hash: input.tokenHash,
        question_set_version: input.questionSetVersion,
        consent_version: input.consentVersion,
        data_origin: input.dataOrigin,
        challenge_token: input.challengeToken,
      })
      .select()
      .single();
    if (error || !data) fail("createSession", error);
    return this.mapSession(data);
  }

  async getSessionByTokenHash(tokenHash: string): Promise<SessionRecord | null> {
    const { data, error } = await this.client
      .from("quiz_sessions")
      .select("*")
      .eq("token_hash", tokenHash)
      .maybeSingle();
    if (error) fail("getSessionByTokenHash", error);
    return data ? this.mapSession(data) : null;
  }

  async getSessionByPublicId(publicId: string): Promise<SessionRecord | null> {
    const { data, error } = await this.client
      .from("quiz_sessions")
      .select("*")
      .eq("public_id", publicId)
      .maybeSingle();
    if (error) fail("getSessionByPublicId", error);
    return data ? this.mapSession(data) : null;
  }

  async saveAnswers(sessionId: string, answers: AnswerRecord[]): Promise<void> {
    if (answers.length === 0) return;
    const { error } = await this.client.from("responses").upsert(
      answers.map((a) => ({
        session_id: sessionId,
        question_id: a.questionId,
        question_version: a.questionVersion,
        answer_value: a.value,
        answered_at: a.answeredAt,
      })),
      { onConflict: "session_id,question_id" },
    );
    if (error) fail("saveAnswers", error);
  }

  async getAnswers(sessionId: string): Promise<AnswerRecord[]> {
    const { data, error } = await this.client
      .from("responses")
      .select("question_id, question_version, answer_value, answered_at")
      .eq("session_id", sessionId);
    if (error) fail("getAnswers", error);
    return (data ?? []).map((r) => ({
      questionId: r.question_id as string,
      questionVersion: r.question_version as number,
      value: r.answer_value as string,
      answeredAt: r.answered_at as string,
    }));
  }

  async completeSession(sessionId: string, data: { publicId: string; combinationKey: string }): Promise<void> {
    const { error } = await this.client
      .from("quiz_sessions")
      .update({
        completed_at: new Date().toISOString(),
        public_id: data.publicId,
        combination_key: data.combinationKey,
      })
      .eq("id", sessionId)
      .is("completed_at", null);
    if (error) fail("completeSession", error);
  }

  async countCompleted(questionSetVersion: string, origin: DataMode): Promise<number> {
    const { count, error } = await this.client
      .from("quiz_sessions")
      .select("id", { count: "exact", head: true })
      .eq("question_set_version", questionSetVersion)
      .eq("data_origin", origin)
      .not("completed_at", "is", null);
    if (error) fail("countCompleted", error);
    return count ?? 0;
  }

  async getCommunity(questionIds: string[], questionSetVersion: string, origin: DataMode): Promise<CommunityInput[]> {
    const { data, error } = await this.client.rpc("community_distribution", {
      p_set_version: questionSetVersion,
      p_origin: origin,
    });
    if (error) fail("getCommunity", error);
    const requested = new Set(questionIds);
    const byQuestion = new Map<string, CommunityInput>();
    for (const id of questionIds) {
      byQuestion.set(id, { questionId: id, counts: {}, eligible: 0, dataVersion: questionSetVersion });
    }
    for (const row of (data ?? []) as Array<{ question_id: string; answer_value: string; answer_count: number; eligible: number }>) {
      if (!requested.has(row.question_id)) continue;
      const entry = byQuestion.get(row.question_id)!;
      entry.counts[row.answer_value] = Number(row.answer_count);
      entry.eligible = Number(row.eligible);
    }
    return [...byQuestion.values()];
  }

  async getCombination(combinationKey: string, questionSetVersion: string, origin: DataMode): Promise<CombinationInput> {
    const { data, error } = await this.client.rpc("combination_observation", {
      p_set_version: questionSetVersion,
      p_origin: origin,
      p_key_hash: combinationKey,
    });
    if (error) fail("getCombination", error);
    const row = (data as Array<{ matching: number; eligible: number }> | null)?.[0];
    return {
      matching: Number(row?.matching ?? 0),
      eligible: Number(row?.eligible ?? 0),
      dataVersion: questionSetVersion,
    };
  }

  async getStatsSnapshot() {
    const { data, error } = await this.client
      .from("community_statistics")
      .select("*")
      .order("calculated_at", { ascending: false })
      .limit(500);
    if (error) fail("getStatsSnapshot", error);
    if (!data || data.length === 0) return null;
    return {
      dataVersion: data[0].data_version as string,
      calculatedAt: data[0].calculated_at as string,
      rows: data.map((r) => ({
        questionId: r.question_id as string,
        answerValue: r.answer_value as string,
        matching: Number(r.matching_count),
        eligible: Number(r.eligible_count),
        observedPercentage: Number(r.observed_percentage),
        ciLower: Number(r.confidence_interval_lower),
        ciUpper: Number(r.confidence_interval_upper),
        dataVersion: r.data_version as string,
        calculatedAt: r.calculated_at as string,
      })),
    };
  }

  async writeStatsSnapshot(rows: StatsSnapshotRow[]): Promise<void> {
    const { error: deleteError } = await this.client
      .from("community_statistics")
      .delete()
      .neq("id", "00000000-0000-0000-0000-000000000000");
    if (deleteError) fail("writeStatsSnapshot/clear", deleteError);
    if (rows.length === 0) return;
    const { error } = await this.client.from("community_statistics").insert(
      rows.map((row) => ({
        id: randomUUID(),
        question_id: row.questionId,
        answer_value: row.answerValue,
        cohort_definition: "completed sessions, current question-set version",
        matching_count: row.matching,
        eligible_count: row.eligible,
        observed_percentage: row.observedPercentage,
        confidence_interval_lower: row.ciLower,
        confidence_interval_upper: row.ciUpper,
        interval_method: "wilson",
        data_version: row.dataVersion,
        calculated_at: row.calculatedAt,
      })),
    );
    if (error) fail("writeStatsSnapshot", error);
  }

  async createChallenge(record: ChallengeRecord): Promise<void> {
    const { error } = await this.client.from("challenges").upsert(
      {
        token: record.token,
        originating_public_id: record.originatingPublicId,
        compatible_question_set_version: record.questionSetVersion,
        data_origin: record.dataOrigin,
        created_at: record.createdAt,
        expires_at: record.expiresAt,
      },
      { onConflict: "token", ignoreDuplicates: true },
    );
    if (error) fail("createChallenge", error);
  }

  async getChallenge(token: string): Promise<ChallengeRecord | null> {
    const { data, error } = await this.client.from("challenges").select("*").eq("token", token).maybeSingle();
    if (error) fail("getChallenge", error);
    if (!data) return null;
    return {
      token: data.token as string,
      originatingPublicId: data.originating_public_id as string,
      questionSetVersion: data.compatible_question_set_version as string,
      createdAt: data.created_at as string,
      expiresAt: (data.expires_at as string | null) ?? null,
      dataOrigin: data.data_origin as DataMode,
    };
  }

  async recordEvents(events: AnalyticsEventInput[], origin: DataMode = "live"): Promise<void> {
    if (events.length === 0) return;
    const { error } = await this.client.from("analytics_events").insert(
      events.map((event) => ({
        anonymous_session_id: event.sessionId,
        event_name: event.name,
        event_properties: event.properties ?? {},
        data_origin: origin,
        created_at: event.createdAt ?? new Date().toISOString(),
      })),
    );
    if (error) fail("recordEvents", error);
  }

  async getAnalyticsSummary(origin: DataMode): Promise<AnalyticsSummary> {
    const { data, error } = await this.client
      .from("analytics_events")
      .select("event_name")
      .eq("data_origin", origin)
      .limit(20000);
    if (error) fail("getAnalyticsSummary", error);
    const byName: Record<string, number> = {};
    for (const row of data ?? []) {
      const name = row.event_name as string;
      byName[name] = (byName[name] ?? 0) + 1;
    }
    return {
      landingViews: byName["landing_view"] ?? 0,
      quizStarts: byName["quiz_start"] ?? 0,
      quizCompletions: byName["quiz_complete"] ?? 0,
      resultViews: byName["result_view"] ?? 0,
      shareAttempts: byName["share_attempt"] ?? 0,
      challengeVisits: byName["challenge_visit"] ?? 0,
      challengeCompletions: byName["challenge_complete"] ?? 0,
      eventsByName: byName,
    };
  }

  async listSources(): Promise<SourceRow[]> {
    const { data, error } = await this.client.from("research_sources").select("*").order("publication_year", {
      ascending: false,
    });
    if (error) fail("listSources", error);
    return (data ?? []).map((r) => ({
      id: r.id as string,
      title: r.title as string,
      authors: (r.authors as string | null) ?? null,
      publicationYear: (r.publication_year as number | null) ?? null,
      doi: (r.doi as string | null) ?? null,
      pmid: (r.pmid as string | null) ?? null,
      pmcid: (r.pmcid as string | null) ?? null,
      journal: (r.journal as string | null) ?? null,
      sourceUrl: (r.source_url as string | null) ?? null,
      studyType: r.study_type as string,
      notes: (r.notes as string) ?? "",
      verificationStatus: r.verification_status as string,
      createdBy: (r.created_by as string) ?? "registry",
    }));
  }

  async upsertSource(row: SourceRow): Promise<void> {
    const { error } = await this.client.from("research_sources").upsert({
      id: row.id,
      title: row.title,
      authors: row.authors,
      publication_year: row.publicationYear,
      doi: row.doi,
      pmid: row.pmid,
      pmcid: row.pmcid,
      journal: row.journal,
      source_url: row.sourceUrl,
      study_type: row.studyType,
      notes: row.notes,
      verification_status: row.verificationStatus,
      created_by: row.createdBy,
      updated_at: new Date().toISOString(),
    });
    if (error) fail("upsertSource", error);
  }

  async listQuestionRows(): Promise<QuestionRow[]> {
    const { data, error } = await this.client.from("questions").select("*").order("in_core_set", {
      ascending: false,
    });
    if (error) fail("listQuestionRows", error);
    return (data ?? []).map((r) => ({
      id: r.id as string,
      questionText: r.question_text as string,
      category: r.category as string,
      evidenceGrade: r.evidence_grade as string,
      approvalStatus: r.approval_status as string,
      active: Boolean(r.active),
      version: r.version as number,
      inCoreSet: Boolean(r.in_core_set),
      updatedAt: r.updated_at as string,
    }));
  }

  async getQuestionOverrides(): Promise<Record<string, boolean>> {
    const { data, error } = await this.client.from("question_overrides").select("question_id, active");
    if (error) fail("getQuestionOverrides", error);
    const overrides: Record<string, boolean> = {};
    for (const row of data ?? []) overrides[row.question_id as string] = Boolean(row.active);
    return overrides;
  }

  async setQuestionActive(questionId: string, active: boolean): Promise<void> {
    const { error } = await this.client.from("question_overrides").upsert(
      { question_id: questionId, active, updated_at: new Date().toISOString() },
      { onConflict: "question_id" },
    );
    if (error) fail("setQuestionActive", error);
  }

  async insertCandidateQuestion(row: CandidateQuestionRow): Promise<void> {
    const { error } = await this.client.from("questions").insert({
      id: row.id,
      question_text: row.questionText,
      scientific_definition: row.scientificDefinition,
      category: row.category,
      answer_type: "single-choice",
      answer_options: [],
      measurement_method: "self-report",
      evidence_grade: row.evidenceGrade,
      approval_status: "hold",
      active: false,
      version: 1,
      in_core_set: false,
      source: "admin",
      created_by: row.createdBy,
    });
    if (error) fail("insertCandidateQuestion", error);
  }

  async resetDemoData(): Promise<void> {
    const { data: sessions } = await this.client.from("quiz_sessions").select("id").eq("data_origin", "demo");
    const ids = (sessions ?? []).map((s) => s.id as string);
    if (ids.length > 0) {
      await this.client.from("responses").delete().in("session_id", ids);
      await this.client.from("quiz_sessions").delete().in("id", ids);
    }
    await this.client.from("analytics_events").delete().eq("data_origin", "demo");
    await this.client.from("challenges").delete().eq("data_origin", "demo");
  }

  async seedDemoData(): Promise<DemoSeedResult> {
    const sessions = generateDemoDataset();
    let answers = 0;
    for (const session of sessions) {
      const key = session.completedAt
        ? Object.keys(session.answers)
            .sort()
            .map((id) => `${id}=${session.answers[id]}`)
            .join("|")
        : null;
      const { error } = await this.client.from("quiz_sessions").upsert(
        {
          id: session.id,
          token_hash: session.tokenHash,
          public_id: session.publicId,
          combination_key: key,
          question_set_version: "core-2026.1",
          started_at: session.startedAt,
          completed_at: session.completedAt,
          consent_version: "consent-2026.1",
          data_origin: "demo",
        },
        { onConflict: "id", ignoreDuplicates: true },
      );
      if (error) fail("seedDemoData/session", error);
      const rows = Object.entries(session.answers).map(([questionId, value]) => ({
        session_id: session.id,
        question_id: questionId,
        question_version: 1,
        answer_value: value,
        answered_at: session.completedAt ?? session.startedAt,
      }));
      if (rows.length > 0) {
        const { error: responseError } = await this.client
          .from("responses")
          .upsert(rows, { onConflict: "session_id,question_id", ignoreDuplicates: true });
        if (responseError) fail("seedDemoData/responses", responseError);
        answers += rows.length;
      }
    }
    return { sessions: sessions.length, answers };
  }
}
