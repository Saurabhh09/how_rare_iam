import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { QuizExperience, type QuizQuestionView } from "@/components/quiz/quiz-experience";
import { getActiveCoreQuestions } from "@/lib/store";
import { getRuntimeConfig } from "@/lib/config";

export const metadata: Metadata = {
  title: "The quiz",
  description:
    "Six evidence-reviewed questions, about two minutes, no registration. Every result shows its working.",
  robots: { index: true, follow: true },
};

export default function QuizPage() {
  return (
    <Suspense fallback={<QuizSkeleton />}>
      <QuizShell />
    </Suspense>
  );
}

function QuizSkeleton() {
  return (
    <div className="mx-auto max-w-[820px] px-5 py-14 sm:px-8">
      <div className="h-3 w-32 bg-line" />
      <div className="mt-8 h-10 w-4/5 bg-line/70" />
      <div className="mt-4 h-10 w-2/3 bg-line/50" />
    </div>
  );
}

async function QuizShell() {
  await connection();
  const config = getRuntimeConfig();
  const questions = await getActiveCoreQuestions();

  const view: QuizQuestionView[] = questions.map((question) => ({
    id: question.id,
    questionText: question.questionText,
    categoryLabel: question.categoryLabel,
    helperText: question.helperText,
    options: question.options.map((option) => ({
      value: option.value,
      label: option.label,
      description: option.description,
    })),
    evidenceGrade: question.evidenceGrade,
    approvalNotes: question.approvalNotes,
    limitations: question.limitations,
  }));

  return (
    <QuizExperience
      questions={view}
      totalApproved={view.length}
      sampleFloor={config.samplePolicy.minObservations}
    />
  );
}
