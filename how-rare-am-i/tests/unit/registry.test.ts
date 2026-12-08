import { describe, expect, it } from "vitest";
import {
  CORE_QUESTIONS,
  CORE_QUESTION_IDS,
  CORE_QUESTION_SET_VERSION,
  HELD_QUESTIONS,
  QUESTIONS,
  getQuestion,
  hashCombination,
  combinationKey,
  validateAnswers,
  isServable,
} from "@/domain/research/registry";
import { RESEARCH_SOURCES } from "@/domain/research/sources";

describe("question registry", () => {
  it("serves only approved or conditional questions", () => {
    expect(CORE_QUESTIONS.length).toBeGreaterThan(0);
    for (const question of CORE_QUESTIONS) {
      expect(["approved", "conditional"]).toContain(question.approvalStatus);
      expect(question.interactiveTestRequired).toBe(false);
      expect(question.inCoreSet).toBe(true);
    }
  });

  it("keeps held questions out of the served set", () => {
    const held = HELD_QUESTIONS.find((q) => q.id === "q-absolute-pitch")!;
    expect(held.approvalStatus).toBe("hold");
    expect(isServable(held)).toBe(false);
    expect(CORE_QUESTION_IDS).not.toContain("q-absolute-pitch");
  });

  it("has a stable, unique id and version for every question", () => {
    const ids = new Set<string>();
    for (const question of QUESTIONS) {
      expect(ids.has(question.id)).toBe(false);
      ids.add(question.id);
      expect(question.version).toBeGreaterThanOrEqual(1);
      expect(question.lastVerified).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });

  it("gives every answer option a unique value and a label", () => {
    for (const question of QUESTIONS) {
      const values = new Set(question.options.map((o) => o.value));
      expect(values.size).toBe(question.options.length);
      for (const option of question.options) {
        expect(option.label.length).toBeGreaterThan(1);
      }
    }
  });

  it("resolves every evidence bucket to an existing source", () => {
    const sourceIds = new Set(RESEARCH_SOURCES.map((s) => s.id));
    for (const question of QUESTIONS) {
      for (const estimate of question.evidence) {
        expect(sourceIds.has(estimate.sourceId)).toBe(true);
      }
      for (const option of question.options) {
        if (!option.researchBucket) continue;
        const hasEstimate = question.evidence.some((e) => e.bucket === option.researchBucket);
        expect(hasEstimate).toBe(true);
      }
    }
  });

  it("records at most one primary estimate per bucket", () => {
    for (const question of QUESTIONS) {
      const primaries = new Map<string, number>();
      for (const estimate of question.evidence) {
        if (!estimate.primary) continue;
        primaries.set(estimate.bucket, (primaries.get(estimate.bucket) ?? 0) + 1);
      }
      for (const [, count] of primaries) expect(count).toBe(1);
    }
  });

  it("carries a traceable identifier for every source", () => {
    for (const source of RESEARCH_SOURCES) {
      expect(Boolean(source.doi || source.pmid || source.pmcid)).toBe(true);
      expect(source.studyType.length).toBeGreaterThan(3);
      expect(source.notes.length).toBeGreaterThan(20);
    }
  });

  it("exposes the question-set version", () => {
    expect(CORE_QUESTION_SET_VERSION).toMatch(/^core-\d{4}\.\d+$/);
  });
});

describe("answer validation", () => {
  it("accepts known questions and options", () => {
    const result = validateAnswers({ "q-handedness": "left" });
    expect(result.ok).toBe(true);
  });

  it("rejects unknown questions", () => {
    const result = validateAnswers({ "q-imaginary": "yes" });
    expect(result.ok).toBe(false);
  });

  it("rejects unknown options for a known question", () => {
    const result = validateAnswers({ "q-handedness": "tentacle" });
    expect(result.ok).toBe(false);
  });

  it("refuses held questions even if a client posts them", () => {
    const result = validateAnswers({ "q-absolute-pitch": "yes" });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain("not available");
  });

  it("rejects non-string values", () => {
    const result = validateAnswers({ "q-handedness": 42 });
    expect(result.ok).toBe(false);
  });

  it("requires the full core set when asked", () => {
    const partial = validateAnswers({ "q-handedness": "left" }, { requireAll: true });
    expect(partial.ok).toBe(false);

    const complete = Object.fromEntries(CORE_QUESTION_IDS.map((id) => [id, getQuestion(id).options[0].value]));
    expect(validateAnswers(complete, { requireAll: true }).ok).toBe(true);
  });
});

describe("combination keys", () => {
  const answers = {
    "q-handedness": "left",
    "q-lucid-dreaming": "weekly",
    "q-deja-vu": "often",
    "q-sleep-paralysis": "never",
    "q-grapheme-colour": "no",
    "q-colour-vision": "no",
  };

  it("is independent of object key order", () => {
    const reordered = Object.fromEntries(Object.entries(answers).reverse());
    expect(combinationKey(answers)).toBe(combinationKey(reordered));
  });

  it("returns null when the pattern is incomplete", () => {
    expect(combinationKey({ "q-handedness": "left" })).toBeNull();
  });

  it("changes when one answer changes", () => {
    const other = { ...answers, "q-handedness": "right" };
    expect(combinationKey(other)).not.toBe(combinationKey(answers));
  });

  it("hashes deterministically and does not leak the answers", () => {
    const key = combinationKey(answers)!;
    const hash = hashCombination(key);
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(hash).toBe(hashCombination(key));
    expect(hash).not.toContain("left");
  });
});
