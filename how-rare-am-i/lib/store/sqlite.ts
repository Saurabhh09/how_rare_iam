import Database from "better-sqlite3";
import { mkdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { randomUUID } from "node:crypto";
import type { DataMode } from "@/domain/models/answers";
import type { CommunityInput, CombinationInput } from "@/domain/rarity-engine/engine";
import { SQLITE_SCHEMA } from "./sqlite-schema";
import { registryQuestionRows, registrySourceRows } from "./registry-sync";
import { generateDemoAnalytics, generateDemoDataset } from "./demo-data";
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

type Row = Record<string, unknown>;

function iso(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

export class SqliteStore implements DataStore {
  readonly kind = "sqlite" as const;
  private db: Database.Database;

  constructor(path?: string) {
    const file = path
      ? resolve(path)
      : process.env.SQLITE_PATH
        ? resolve(/* turbopackIgnore: true */ process.env.SQLITE_PATH)
        : join(process.cwd(), ".data", "hrai.db");
    mkdirSync(dirname(file), { recursive: true });
    this.db = new Database(file);
    this.db.exec(SQLITE_SCHEMA);
    this.syncRegistry();
  }

  /** Mirrors the typed research registry into the audit tables. */
  private syncRegistry() {
    const insertSource = this.db.prepare(`
      INSERT INTO research_sources (id, title, authors, publication_year, doi, pmid, pmcid, journal, source_url,
        study_type, notes, verification_status, created_by, created_at, updated_at)
      VALUES (@id, @title, @authors, @publicationYear, @doi, @pmid, @pmcid, @journal, @sourceUrl,
        @studyType, @notes, @verificationStatus, @createdBy, @now, @now)
      ON CONFLICT(id) DO UPDATE SET
        title=excluded.title, authors=excluded.authors, publication_year=excluded.publication_year,
        doi=excluded.doi, pmid=excluded.pmid, pmcid=excluded.pmcid, journal=excluded.journal,
        source_url=excluded.source_url, study_type=excluded.study_type, notes=excluded.notes,
        verification_status=excluded.verification_status, updated_at=excluded.updated_at
      WHERE research_sources.created_by = 'registry'
    `);
    const insertQuestion = this.db.prepare(`
      INSERT INTO questions (id, question_text, scientific_definition, category, answer_type, answer_options,
        measurement_method, evidence_grade, approval_status, active, version, in_core_set, source, created_by,
        created_at, updated_at)
      VALUES (@id, @questionText, @scientificDefinition, @category, 'single-choice', @answerOptionsJson,
        @measurementMethod, @evidenceGrade, @approvalStatus, @active, @version, @inCoreSet, 'registry', 'registry',
        @now, @updatedAt)
      ON CONFLICT(id) DO UPDATE SET
        question_text=excluded.question_text, scientific_definition=excluded.scientific_definition,
        category=excluded.category, answer_options=excluded.answer_options,
        measurement_method=excluded.measurement_method, evidence_grade=excluded.evidence_grade,
        version=excluded.version, in_core_set=excluded.in_core_set, updated_at=excluded.updated_at
      WHERE questions.source = 'registry'
    `);
    const insertOverride = this.db.prepare(
      `INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO NOTHING`,
    );
    const transaction = this.db.transaction(() => {
      const now = new Date().toISOString();
      for (const source of registrySourceRows()) insertSource.run({ ...source, now });
      for (const q of registryQuestionRows()) {
        insertQuestion.run({ ...q, active: q.active ? 1 : 0, inCoreSet: q.inCoreSet ? 1 : 0, now });
      }
      // Admin activation overrides survive registry syncs.
      for (const q of registryQuestionRows()) {
        insertOverride.run(`active_override:${q.id}`, String(q.active ? 1 : 0));
      }
    });
    transaction();
  }

  /* ------------------------------- sessions ------------------------------ */

  private mapSession(row: Row): SessionRecord {
    return {
      id: String(row.id),
      publicId: iso(row.public_id),
      questionSetVersion: String(row.question_set_version),
      startedAt: String(row.started_at),
      completedAt: iso(row.completed_at),
      consentVersion: String(row.consent_version),
      dataOrigin: String(row.data_origin) as DataMode,
      challengeToken: iso(row.challenge_token),
      combinationKey: iso(row.combination_key),
    };
  }

  async createSession(input: {
    tokenHash: string;
    questionSetVersion: string;
    consentVersion: string;
    dataOrigin: DataMode;
    challengeToken: string | null;
  }): Promise<SessionRecord> {
    const id = randomUUID();
    const now = new Date().toISOString();
    this.db
      .prepare(
        `INSERT INTO quiz_sessions (id, token_hash, question_set_version, started_at, consent_version,
          data_origin, challenge_token, created_at) VALUES (?,?,?,?,?,?,?,?)`,
      )
      .run(id, input.tokenHash, input.questionSetVersion, now, input.consentVersion, input.dataOrigin, input.challengeToken, now);
    return (await this.getSessionByTokenHash(input.tokenHash))!;
  }

  async getSessionByTokenHash(tokenHash: string): Promise<SessionRecord | null> {
    const row = this.db.prepare(`SELECT * FROM quiz_sessions WHERE token_hash = ?`).get(tokenHash) as Row | undefined;
    return row ? this.mapSession(row) : null;
  }

  async getSessionByPublicId(publicId: string): Promise<SessionRecord | null> {
    const row = this.db.prepare(`SELECT * FROM quiz_sessions WHERE public_id = ?`).get(publicId) as Row | undefined;
    return row ? this.mapSession(row) : null;
  }

  async saveAnswers(sessionId: string, answers: AnswerRecord[]): Promise<void> {
    const statement = this.db.prepare(
      `INSERT INTO responses (session_id, question_id, question_version, answer_value, answered_at)
       VALUES (?,?,?,?,?)
       ON CONFLICT(session_id, question_id) DO UPDATE SET
         answer_value = excluded.answer_value, answered_at = excluded.answered_at,
         question_version = excluded.question_version`,
    );
    const transaction = this.db.transaction(() => {
      for (const answer of answers) {
        statement.run(sessionId, answer.questionId, answer.questionVersion, answer.value, answer.answeredAt);
      }
    });
    transaction();
  }

  async getAnswers(sessionId: string): Promise<AnswerRecord[]> {
    const rows = this.db
      .prepare(`SELECT question_id, question_version, answer_value, answered_at FROM responses WHERE session_id = ?`)
      .all(sessionId) as Row[];
    return rows.map((r) => ({
      questionId: String(r.question_id),
      questionVersion: Number(r.question_version),
      value: String(r.answer_value),
      answeredAt: String(r.answered_at),
    }));
  }

  async completeSession(sessionId: string, data: { publicId: string; combinationKey: string }): Promise<void> {
    this.db
      .prepare(
        `UPDATE quiz_sessions
         SET completed_at = COALESCE(completed_at, ?),
             public_id = COALESCE(public_id, ?),
             combination_key = COALESCE(combination_key, ?)
         WHERE id = ?`,
      )
      .run(new Date().toISOString(), data.publicId, data.combinationKey, sessionId);
  }

  async countCompleted(questionSetVersion: string, origin: DataMode): Promise<number> {
    const row = this.db
      .prepare(
        `SELECT COUNT(*) as n FROM quiz_sessions
         WHERE completed_at IS NOT NULL AND question_set_version = ? AND data_origin = ?`,
      )
      .get(questionSetVersion, origin) as Row;
    return Number(row.n);
  }

  /* ------------------------------ statistics ----------------------------- */

  async getCommunity(questionIds: string[], questionSetVersion: string, origin: DataMode): Promise<CommunityInput[]> {
    if (questionIds.length === 0) return [];
    const placeholders = questionIds.map(() => "?").join(",");
    const rows = this.db
      .prepare(
        `SELECT r.question_id AS question_id, r.answer_value AS answer_value, COUNT(*) AS n
         FROM responses r
         JOIN quiz_sessions s ON s.id = r.session_id
         WHERE s.completed_at IS NOT NULL
           AND s.question_set_version = ?
           AND s.data_origin = ?
           AND r.question_id IN (${placeholders})
         GROUP BY r.question_id, r.answer_value`,
      )
      .all(questionSetVersion, origin, ...questionIds) as Row[];

    const byQuestion = new Map<string, CommunityInput>();
    for (const id of questionIds) {
      byQuestion.set(id, { questionId: id, counts: {}, eligible: 0, dataVersion: questionSetVersion });
    }
    for (const row of rows) {
      const entry = byQuestion.get(String(row.question_id));
      if (!entry) continue;
      const count = Number(row.n);
      entry.counts[String(row.answer_value)] = count;
      entry.eligible += count;
    }
    return [...byQuestion.values()];
  }

  async getCombination(combinationKey: string, questionSetVersion: string, origin: DataMode): Promise<CombinationInput> {
    const row = this.db
      .prepare(
        `SELECT
           COUNT(*) AS eligible,
           SUM(CASE WHEN combination_key = ? THEN 1 ELSE 0 END) AS matching
         FROM quiz_sessions
         WHERE completed_at IS NOT NULL AND question_set_version = ? AND data_origin = ?
           AND combination_key IS NOT NULL`,
      )
      .get(combinationKey, questionSetVersion, origin) as Row;
    return {
      matching: Number(row.matching ?? 0),
      eligible: Number(row.eligible ?? 0),
      dataVersion: questionSetVersion,
    };
  }

  async getStatsSnapshot() {
    const rows = this.db.prepare(`SELECT * FROM community_statistics ORDER BY question_id, answer_value`).all() as Row[];
    if (rows.length === 0) return null;
    return {
      dataVersion: String(rows[0].data_version),
      calculatedAt: String(rows[0].calculated_at),
      rows: rows.map((r) => ({
        questionId: String(r.question_id),
        answerValue: String(r.answer_value),
        matching: Number(r.matching_count),
        eligible: Number(r.eligible_count),
        observedPercentage: Number(r.observed_percentage),
        ciLower: Number(r.confidence_interval_lower),
        ciUpper: Number(r.confidence_interval_upper),
        dataVersion: String(r.data_version),
        calculatedAt: String(r.calculated_at),
      })),
    };
  }

  async writeStatsSnapshot(rows: StatsSnapshotRow[]): Promise<void> {
    const insert = this.db.prepare(
      `INSERT INTO community_statistics (id, question_id, answer_value, cohort_definition, data_origin,
        matching_count, eligible_count, observed_percentage, confidence_interval_lower,
        confidence_interval_upper, interval_method, data_version, calculated_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    );
    const transaction = this.db.transaction(() => {
      this.db.prepare(`DELETE FROM community_statistics`).run();
      for (const row of rows) {
        insert.run(
          randomUUID(),
          row.questionId,
          row.answerValue,
          "completed sessions, current question-set version",
          "__current__",
          row.matching,
          row.eligible,
          row.observedPercentage,
          row.ciLower,
          row.ciUpper,
          "wilson",
          row.dataVersion,
          row.calculatedAt,
        );
      }
    });
    transaction();
  }

  /* ------------------------------ challenges ----------------------------- */

  async createChallenge(record: ChallengeRecord): Promise<void> {
    this.db
      .prepare(
        `INSERT INTO challenges (token, originating_public_id, compatible_question_set_version, data_origin, created_at, expires_at)
         VALUES (?,?,?,?,?,?) ON CONFLICT(token) DO NOTHING`,
      )
      .run(record.token, record.originatingPublicId, record.questionSetVersion, record.dataOrigin, record.createdAt, record.expiresAt);
  }

  async getChallenge(token: string): Promise<ChallengeRecord | null> {
    const row = this.db.prepare(`SELECT * FROM challenges WHERE token = ?`).get(token) as Row | undefined;
    if (!row) return null;
    return {
      token: String(row.token),
      originatingPublicId: String(row.originating_public_id),
      questionSetVersion: String(row.compatible_question_set_version),
      createdAt: String(row.created_at),
      expiresAt: iso(row.expires_at),
      dataOrigin: String(row.data_origin) as DataMode,
    };
  }

  /* ------------------------------- analytics ----------------------------- */

  async recordEvents(events: AnalyticsEventInput[], origin: DataMode = "live"): Promise<void> {
    const insert = this.db.prepare(
      `INSERT INTO analytics_events (anonymous_session_id, event_name, event_properties, data_origin, created_at)
       VALUES (?,?,?,?,?)`,
    );
    const transaction = this.db.transaction(() => {
      for (const event of events) {
        insert.run(
          event.sessionId,
          event.name,
          JSON.stringify(event.properties ?? {}),
          origin,
          event.createdAt ?? new Date().toISOString(),
        );
      }
    });
    transaction();
  }

  async getAnalyticsSummary(origin: DataMode): Promise<AnalyticsSummary> {
    const rows = this.db
      .prepare(`SELECT event_name, COUNT(*) AS n FROM analytics_events WHERE data_origin = ? GROUP BY event_name`)
      .all(origin) as Row[];
    const byName: Record<string, number> = {};
    for (const row of rows) byName[String(row.event_name)] = Number(row.n);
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

  /* -------------------------- registry + admin --------------------------- */

  async listSources(): Promise<SourceRow[]> {
    const rows = this.db.prepare(`SELECT * FROM research_sources ORDER BY publication_year DESC, id`).all() as Row[];
    return rows.map((r) => ({
      id: String(r.id),
      title: String(r.title),
      authors: iso(r.authors),
      publicationYear: r.publication_year === null ? null : Number(r.publication_year),
      doi: iso(r.doi),
      pmid: iso(r.pmid),
      pmcid: iso(r.pmcid),
      journal: iso(r.journal),
      sourceUrl: iso(r.source_url),
      studyType: String(r.study_type),
      notes: String(r.notes),
      verificationStatus: String(r.verification_status),
      createdBy: String(r.created_by),
    }));
  }

  async upsertSource(row: SourceRow): Promise<void> {
    const now = new Date().toISOString();
    this.db
      .prepare(
        `INSERT INTO research_sources (id, title, authors, publication_year, doi, pmid, pmcid, journal, source_url,
          study_type, notes, verification_status, created_by, created_at, updated_at)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
         ON CONFLICT(id) DO UPDATE SET title=excluded.title, authors=excluded.authors,
           publication_year=excluded.publication_year, doi=excluded.doi, pmid=excluded.pmid, pmcid=excluded.pmcid,
           journal=excluded.journal, source_url=excluded.source_url, study_type=excluded.study_type,
           notes=excluded.notes, verification_status=excluded.verification_status, updated_at=excluded.updated_at`,
      )
      .run(row.id, row.title, row.authors, row.publicationYear, row.doi, row.pmid, row.pmcid, row.journal,
        row.sourceUrl, row.studyType, row.notes, row.verificationStatus, row.createdBy, now, now);
  }

  async listQuestionRows(): Promise<QuestionRow[]> {
    const rows = this.db.prepare(`SELECT * FROM questions ORDER BY in_core_set DESC, id`).all() as Row[];
    return rows.map((r) => ({
      id: String(r.id),
      questionText: String(r.question_text),
      category: String(r.category),
      evidenceGrade: String(r.evidence_grade),
      approvalStatus: String(r.approval_status),
      active: Number(r.active) === 1,
      version: Number(r.version),
      inCoreSet: Number(r.in_core_set) === 1,
      updatedAt: String(r.updated_at),
    }));
  }

  async getQuestionOverrides(): Promise<Record<string, boolean>> {
    const rows = this.db.prepare(`SELECT key, value FROM meta WHERE key LIKE 'active_override:%'`).all() as Row[];
    const overrides: Record<string, boolean> = {};
    for (const row of rows) {
      overrides[String(row.key).replace("active_override:", "")] = String(row.value) === "1";
    }
    return overrides;
  }

  async setQuestionActive(questionId: string, active: boolean): Promise<void> {
    const now = new Date().toISOString();
    this.db
      .prepare(
        `INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
      )
      .run(`active_override:${questionId}`, active ? "1" : "0");
    this.db.prepare(`UPDATE questions SET active = ?, updated_at = ? WHERE id = ?`).run(active ? 1 : 0, now, questionId);
  }

  async insertCandidateQuestion(row: CandidateQuestionRow): Promise<void> {
    const now = new Date().toISOString();
    this.db
      .prepare(
        `INSERT INTO questions (id, question_text, scientific_definition, category, answer_type, answer_options,
          measurement_method, evidence_grade, approval_status, active, version, in_core_set, source, created_by,
          created_at, updated_at)
         VALUES (?,?,?,?, 'single-choice', '[]', 'self-report', ?, 'hold', 0, 1, 0, 'admin', ?, ?, ?)`,
      )
      .run(row.id, row.questionText, row.scientificDefinition, row.category, row.evidenceGrade, row.createdBy, now, now);
  }

  /* ------------------------------- demo data ----------------------------- */

  async resetDemoData(): Promise<void> {
    const transaction = this.db.transaction(() => {
      this.db
        .prepare(
          `DELETE FROM responses WHERE session_id IN (SELECT id FROM quiz_sessions WHERE data_origin = 'demo')`,
        )
        .run();
      this.db.prepare(`DELETE FROM quiz_sessions WHERE data_origin = 'demo'`).run();
      this.db.prepare(`DELETE FROM analytics_events WHERE data_origin = 'demo'`).run();
      this.db.prepare(`DELETE FROM challenges WHERE data_origin = 'demo'`).run();
      this.db.prepare(`DELETE FROM meta WHERE key = 'demo_seeded'`).run();
    });
    transaction();
  }

  async seedDemoData(): Promise<DemoSeedResult> {
    const sessions = generateDemoDataset();
    const { events } = generateDemoAnalytics();
    const insertSession = this.db.prepare(
      `INSERT INTO quiz_sessions (id, token_hash, public_id, combination_key, question_set_version, started_at,
        completed_at, consent_version, data_origin, created_at)
       VALUES (?,?,?,?,?,?,?,?, 'demo', ?)
       ON CONFLICT(id) DO NOTHING`,
    );
    const insertResponse = this.db.prepare(
      `INSERT INTO responses (session_id, question_id, question_version, answer_value, answered_at)
       VALUES (?,?,?,?,?) ON CONFLICT(session_id, question_id) DO NOTHING`,
    );
    const insertEvent = this.db.prepare(
      `INSERT INTO analytics_events (anonymous_session_id, event_name, event_properties, data_origin, created_at)
       VALUES (?,?,?, 'demo', ?)`,
    );

    let answerCount = 0;
    const transaction = this.db.transaction(() => {
      for (const session of sessions) {
        const key = session.completedAt
          ? Object.keys(session.answers)
              .sort()
              .map((id) => `${id}=${session.answers[id]}`)
              .join("|")
          : null;
        insertSession.run(
          session.id,
          session.tokenHash,
          session.publicId,
          key,
          "core-2026.1",
          session.startedAt,
          session.completedAt,
          "consent-2026.1",
          session.startedAt,
        );
        for (const [questionId, value] of Object.entries(session.answers)) {
          insertResponse.run(session.id, questionId, 1, value, session.completedAt ?? session.startedAt);
          answerCount += 1;
        }
      }
      for (const event of events) {
        insertEvent.run(null, event.name, JSON.stringify({ synthetic: true }), new Date().toISOString());
      }
      this.db
        .prepare(`INSERT INTO meta (key, value) VALUES ('demo_seeded', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value`)
        .run(new Date().toISOString());
    });
    transaction();
    return { sessions: sessions.length, answers: answerCount };
  }
}
