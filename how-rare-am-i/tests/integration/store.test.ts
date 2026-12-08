import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { SqliteStore } from "@/lib/store/sqlite";
import { CORE_QUESTION_IDS, CORE_QUESTION_SET_VERSION, combinationKey, hashCombination } from "@/domain/research/registry";

/**
 * Integration tests against the real SQLite adapter: schema, constraints,
 * aggregation semantics and cohort separation.
 */
let dir: string;
let store: SqliteStore;

const ANSWERS_A = Object.fromEntries(CORE_QUESTION_IDS.map((id, index) => [id, index === 0 ? "left" : "no"]));
const ANSWERS_B = Object.fromEntries(CORE_QUESTION_IDS.map((id) => [id, "no"]));

async function completeSession(
  tokenHash: string,
  answers: Record<string, string>,
  origin: "demo" | "live" = "live",
  publicId?: string,
) {
  const session = await store.createSession({
    tokenHash,
    questionSetVersion: CORE_QUESTION_SET_VERSION,
    consentVersion: "consent-2026.1",
    dataOrigin: origin,
    challengeToken: null,
  });
  await store.saveAnswers(
    session.id,
    Object.entries(answers).map(([questionId, value]) => ({
      questionId,
      questionVersion: 1,
      value,
      answeredAt: new Date().toISOString(),
    })),
  );
  const key = combinationKey(answers)!;
  await store.completeSession(session.id, {
    publicId: publicId ?? `pub${tokenHash.replace(/[^a-z0-9]/g, "").slice(0, 12)}`,
    combinationKey: hashCombination(key),
  });
  return session;
}

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "hrai-test-"));
  store = new SqliteStore(join(dir, "test.db"));
});

afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

describe("sessions and responses", () => {
  it("creates a session with a hashed token and no public id until completion", async () => {
    const session = await store.createSession({
      tokenHash: "hash-1",
      questionSetVersion: CORE_QUESTION_SET_VERSION,
      consentVersion: "consent-2026.1",
      dataOrigin: "live",
      challengeToken: null,
    });
    expect(session.publicId).toBeNull();
    expect(session.completedAt).toBeNull();
    expect(await store.getSessionByTokenHash("hash-1")).not.toBeNull();
    expect(await store.getSessionByTokenHash("hash-2")).toBeNull();
  });

  it("upserts a repeated answer instead of duplicating it", async () => {
    const session = await store.createSession({
      tokenHash: "hash-2",
      questionSetVersion: CORE_QUESTION_SET_VERSION,
      consentVersion: "consent-2026.1",
      dataOrigin: "live",
      challengeToken: null,
    });
    const base = { questionId: "q-handedness", questionVersion: 1, answeredAt: new Date().toISOString() };
    await store.saveAnswers(session.id, [{ ...base, value: "left" }]);
    await store.saveAnswers(session.id, [{ ...base, value: "right" }]);
    const answers = await store.getAnswers(session.id);
    expect(answers).toHaveLength(1);
    expect(answers[0].value).toBe("right");
  });

  it("completion is idempotent", async () => {
    const session = await completeSession("hash-3", ANSWERS_A, "live", "pubid000000000001");
    await store.completeSession(session.id, {
      publicId: "pubid000000000002",
      combinationKey: "different",
    });
    const stored = await store.getSessionByPublicId("pubid000000000001");
    expect(stored?.completedAt).not.toBeNull();
    // The original public id and completion timestamp are preserved.
    expect(await store.getSessionByPublicId("pubid000000000002")).toBeNull();
  });
});

describe("community statistics", () => {
  it("counts only completed sessions", async () => {
    await completeSession("h1", ANSWERS_A, "live");
    await completeSession("h2", ANSWERS_B, "live");
    const partial = await store.createSession({
      tokenHash: "h3",
      questionSetVersion: CORE_QUESTION_SET_VERSION,
      consentVersion: "consent-2026.1",
      dataOrigin: "live",
      challengeToken: null,
    });
    await store.saveAnswers(partial.id, [
      { questionId: "q-handedness", questionVersion: 1, value: "left", answeredAt: new Date().toISOString() },
    ]);

    const [handedness] = await store.getCommunity(["q-handedness"], CORE_QUESTION_SET_VERSION, "live");
    expect(handedness.eligible).toBe(2); // incomplete session excluded
    expect(handedness.counts.left).toBe(1);
  });

  it("uses the number of people who answered as the denominator", async () => {
    await completeSession("h1", ANSWERS_A, "live");
    await completeSession("h2", ANSWERS_B, "live");
    const [colour] = await store.getCommunity(["q-colour-vision"], CORE_QUESTION_SET_VERSION, "live");
    expect(colour.eligible).toBe(2);
    expect(colour.counts.no).toBe(2);
  });

  it("never mixes synthetic demo data into live statistics", async () => {
    await completeSession("demo-1", ANSWERS_A, "demo");
    await completeSession("demo-2", ANSWERS_A, "demo");
    await completeSession("live-1", ANSWERS_B, "live");

    const [demoRow] = await store.getCommunity(["q-handedness"], CORE_QUESTION_SET_VERSION, "demo");
    const [liveRow] = await store.getCommunity(["q-handedness"], CORE_QUESTION_SET_VERSION, "live");
    expect(demoRow.eligible).toBe(2);
    expect(liveRow.eligible).toBe(1);
    expect(liveRow.counts.left).toBeUndefined();
  });

  it("scopes statistics to the question-set version", async () => {
    await completeSession("h1", ANSWERS_A, "live");
    const [other] = await store.getCommunity(["q-handedness"], "core-1999.1", "live");
    expect(other.eligible).toBe(0);
  });

  it("resets demo data without touching live responses", async () => {
    await completeSession("demo-1", ANSWERS_A, "demo");
    await completeSession("live-1", ANSWERS_A, "live");
    await store.resetDemoData();
    expect(await store.countCompleted(CORE_QUESTION_SET_VERSION, "demo")).toBe(0);
    expect(await store.countCompleted(CORE_QUESTION_SET_VERSION, "live")).toBe(1);
  });
});

describe("combination matching", () => {
  it("counts exact joint patterns, not marginal probabilities", async () => {
    await completeSession("c1", ANSWERS_A, "live");
    await completeSession("c2", ANSWERS_A, "live");
    await completeSession("c3", ANSWERS_B, "live");

    const key = hashCombination(combinationKey(ANSWERS_A)!);
    const observation = await store.getCombination(key, CORE_QUESTION_SET_VERSION, "live");
    expect(observation.matching).toBe(2);
    expect(observation.eligible).toBe(3);

    const other = await store.getCombination(hashCombination("something-else"), CORE_QUESTION_SET_VERSION, "live");
    expect(other.matching).toBe(0);
    expect(other.eligible).toBe(3);
  });
});

describe("challenges", () => {
  it("stores and retrieves a challenge on the same question set", async () => {
    await completeSession("c1", ANSWERS_A, "live", "pubchallenge00001");
    await store.createChallenge({
      token: "tok123",
      originatingPublicId: "pubchallenge00001",
      questionSetVersion: CORE_QUESTION_SET_VERSION,
      createdAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 1000).toISOString(),
      dataOrigin: "live",
    });
    const stored = await store.getChallenge("tok123");
    expect(stored?.originatingPublicId).toBe("pubchallenge00001");
    expect(stored?.questionSetVersion).toBe(CORE_QUESTION_SET_VERSION);
  });
});

describe("research registry mirror", () => {
  it("mirrors the typed registry into the database and survives toggling", async () => {
    const rows = await store.listQuestionRows();
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.some((r) => r.id === "q-absolute-pitch" && !r.active)).toBe(true);

    await store.setQuestionActive("q-handedness", false);
    const overrides = await store.getQuestionOverrides();
    expect(overrides["q-handedness"]).toBe(false);

    const sources = await store.listSources();
    expect(sources.length).toBeGreaterThan(5);
  });

  it("creates admin candidates on hold, never active", async () => {
    await store.insertCandidateQuestion({
      id: "q-candidate-x",
      questionText: "A candidate question awaiting review?",
      scientificDefinition: "Definition",
      category: "uncategorised",
      evidenceGrade: "C",
      approvalStatus: "hold",
      active: false,
      notes: "",
      createdBy: "admin",
    });
    const rows = await store.listQuestionRows();
    const candidate = rows.find((r) => r.id === "q-candidate-x")!;
    expect(candidate.approvalStatus).toBe("hold");
    expect(candidate.active).toBe(false);
  });
});

describe("analytics", () => {
  it("records events scoped by data origin", async () => {
    await store.recordEvents([{ sessionId: null, name: "quiz_start", properties: {} }], "live");
    const summary = await store.getAnalyticsSummary("live");
    expect(summary.quizStarts).toBe(1);
    expect((await store.getAnalyticsSummary("demo")).quizStarts).toBe(0);
  });
});
