import { createHash } from "node:crypto";
import type { AnswerMap } from "@/domain/models/answers";
import { QUESTIONS, QUESTION_BY_ID } from "./questions";
import { RESEARCH_SOURCES, getSource } from "./sources";
import type { EvidenceEstimate, Question, ResearchSource } from "./types";

export { QUESTIONS, QUESTION_BY_ID, RESEARCH_SOURCES, getSource };
export type { Question, ResearchSource, EvidenceEstimate };

/**
 * Version of the comparable core question set.
 *
 * Any change to a core question's wording, options or order semantics MUST bump
 * this string AND the question's own `version`. Records produced under an older
 * version are never pooled with the current one.
 */
export const CORE_QUESTION_SET_VERSION = "core-2026.1";
export const CONSENT_VERSION = "consent-2026.1";

export const SITE_NAME = "How Rare Am I?";

const servableStatuses = new Set(["approved", "conditional"]);

export function isServable(question: Question): boolean {
  return (
    servableStatuses.has(question.approvalStatus) &&
    !question.interactiveTestRequired &&
    question.options.length > 0
  );
}

/** The questions actually served to respondents, in presentation order. */
export const CORE_QUESTIONS: Question[] = QUESTIONS.filter(
  (q) => q.inCoreSet && isServable(q),
);

export const CORE_QUESTION_IDS: string[] = CORE_QUESTIONS.map((q) => q.id);

export const HELD_QUESTIONS: Question[] = QUESTIONS.filter(
  (q) => !isServable(q),
);

export function getQuestion(id: string): Question {
  const question = QUESTION_BY_ID.get(id);
  if (!question) throw new Error(`Unknown question: ${id}`);
  return question;
}

export function getPrimaryEstimate(
  question: Question,
  bucket: string,
): EvidenceEstimate | null {
  return (
    question.evidence.find((e) => e.bucket === bucket && e.primary) ??
    question.evidence.find((e) => e.bucket === bucket) ??
    null
  );
}

export function getSecondaryEstimates(
  question: Question,
  bucket: string,
): EvidenceEstimate[] {
  const primary = getPrimaryEstimate(question, bucket);
  return question.evidence.filter((e) => e.bucket === bucket && e !== primary);
}

export function getOption(question: Question, value: string) {
  return question.options.find((o) => o.value === value) ?? null;
}

/** Validates a raw answer map against the registry. Unknown ids/values are rejected. */
export function validateAnswers(
  input: Record<string, unknown>,
  options: { requireAll?: boolean } = {},
): { ok: true; answers: AnswerMap } | { ok: false; error: string } {
  const answers: AnswerMap = {};
  for (const [questionId, rawValue] of Object.entries(input)) {
    const question = QUESTION_BY_ID.get(questionId);
    if (!question) return { ok: false, error: `Unknown question: ${questionId}` };
    if (!isServable(question)) {
      return { ok: false, error: `Question not available: ${questionId}` };
    }
    if (typeof rawValue !== "string") {
      return { ok: false, error: `Answer must be a string: ${questionId}` };
    }
    if (!getOption(question, rawValue)) {
      return { ok: false, error: `Invalid answer for ${questionId}` };
    }
    answers[questionId] = rawValue;
  }
  if (options.requireAll) {
    for (const id of CORE_QUESTION_IDS) {
      if (!answers[id]) return { ok: false, error: `Missing answer: ${id}` };
    }
  }
  return { ok: true, answers };
}

/**
 * Canonical, order-independent key for an exact answer pattern across the core
 * set. Used for exact joint observation — never for multiplying marginals.
 */
export function combinationKey(
  answers: AnswerMap,
  questionIds: string[] = CORE_QUESTION_IDS,
): string | null {
  const parts: string[] = [];
  for (const id of [...questionIds].sort()) {
    const value = answers[id];
    if (!value) return null;
    parts.push(`${id}=${value}`);
  }
  return parts.join("|");
}

export function hashCombination(key: string): string {
  return createHash("sha256").update(key).digest("hex");
}

export function hasCompleteCoreAnswers(answers: AnswerMap): boolean {
  return CORE_QUESTION_IDS.every((id) => Boolean(answers[id]));
}

function isValidPublicId(id: string): boolean {
  return /^[a-z0-9]{16,32}$/.test(id);
}
export { isValidPublicId };
