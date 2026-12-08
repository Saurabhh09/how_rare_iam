import { QUESTIONS } from "@/domain/research/questions";
import { RESEARCH_SOURCES } from "@/domain/research/sources";
import type { SourceRow, QuestionRow } from "./types";

const now = () => new Date().toISOString();

export function registrySourceRows(): SourceRow[] {
  return RESEARCH_SOURCES.map((s) => ({
    id: s.id,
    title: s.title,
    authors: s.authors,
    publicationYear: s.publicationYear,
    doi: s.doi,
    pmid: s.pmid,
    pmcid: s.pmcid,
    journal: s.journal,
    sourceUrl: s.sourceUrl,
    studyType: s.studyType,
    notes: s.notes,
    verificationStatus: s.verificationStatus,
    createdBy: "registry",
  }));
}

export function registryQuestionRows(): Array<QuestionRow & { answerOptionsJson: string; measurementMethod: string; scientificDefinition: string }> {
  return QUESTIONS.map((q) => ({
    id: q.id,
    questionText: q.questionText,
    category: q.category,
    evidenceGrade: q.evidenceGrade,
    approvalStatus: q.approvalStatus,
    active: q.approvalStatus === "approved" || q.approvalStatus === "conditional",
    version: q.version,
    inCoreSet: q.inCoreSet,
    updatedAt: now(),
    answerOptionsJson: JSON.stringify(q.options.map((o) => o.value)),
    measurementMethod: q.measurementMethod,
    scientificDefinition: q.scientificDefinition,
  }));
}
