"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { EvidenceGradeBadge, MonoLabel, Pill } from "@/components/ui/primitives";
import { track } from "@/components/analytics/analytics-provider";
import type { EvidenceGrade } from "@/domain/research/types";

export interface QuizQuestionView {
  id: string;
  questionText: string;
  categoryLabel: string;
  helperText: string | null;
  options: Array<{ value: string; label: string; description?: string }>;
  evidenceGrade: EvidenceGrade;
  approvalNotes: string;
  limitations: string[];
}

type Phase = "loading" | "intro" | "quiz" | "finishing" | "completed" | "error";

interface RestoredSession {
  startedAt: string;
  completedAt: string | null;
  publicId: string | null;
  questionSetVersion: string;
  answers: Record<string, string>;
}

export function QuizExperience({
  questions,
  totalApproved,
  sampleFloor,
}: {
  questions: QuizQuestionView[];
  totalApproved: number;
  sampleFloor: number;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const challengeToken = searchParams.get("challenge") ?? undefined;
  const reduce = useReducedMotion();

  const [phase, setPhase] = useState<Phase>("loading");
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [index, setIndex] = useState(0);
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [completedPublicId, setCompletedPublicId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const savedRef = useRef<string>("");

  const answeredCount = useMemo(
    () => questions.filter((q) => Boolean(answers[q.id])).length,
    [answers, questions],
  );

  /* -------------------------------------------------- restore on first load */
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const response = await fetch("/api/session", { cache: "no-store" });
        const data = (await response.json()) as { session: RestoredSession | null };
        if (cancelled) return;
        if (data.session?.completedAt && data.session.publicId) {
          setCompletedPublicId(data.session.publicId);
          setPhase("completed");
          return;
        }
        if (data.session) {
          setAnswers(data.session.answers ?? {});
          savedRef.current = JSON.stringify(data.session.answers ?? {});
          const firstUnanswered = questions.findIndex((q) => !data.session!.answers?.[q.id]);
          setIndex(firstUnanswered === -1 ? 0 : firstUnanswered);
          setPhase("quiz");
          track("quiz_resume", { answered: Object.keys(data.session.answers ?? {}).length });
          return;
        }
        setPhase("intro");
      } catch {
        if (!cancelled) {
          setError("Could not reach the server. Check your connection and reload.");
          setPhase("error");
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [questions]);

  /* ------------------------------------------------------------- autosave */
  useEffect(() => {
    if (phase !== "quiz") return;
    const payload = JSON.stringify(answers);
    if (payload === savedRef.current) return;
    const timer = window.setTimeout(async () => {
      setSaving(true);
      try {
        const response = await fetch("/api/session/answers", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ answers }),
        });
        if (response.ok) savedRef.current = payload;
      } catch {
        /* autosave is best-effort; the answer stays in memory */
      } finally {
        setSaving(false);
      }
    }, 450);
    return () => window.clearTimeout(timer);
  }, [answers, phase]);

  /* ------------------------------------------------------------------ start */
  const start = useCallback(async () => {
    if (!consent) return;
    setPhase("loading");
    try {
      const response = await fetch("/api/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ consent: true, challengeToken }),
      });
      if (!response.ok) throw new Error("Could not start the quiz");
      track("quiz_start", { from_challenge: Boolean(challengeToken) });
      setIndex(0);
      setPhase("quiz");
    } catch {
      setError("Could not start the quiz. Please try again.");
      setPhase("error");
    }
  }, [consent, challengeToken]);

  const selectAnswer = useCallback(
    (questionId: string, value: string) => {
      setAnswers((previous) => ({ ...previous, [questionId]: value }));
    },
    [],
  );

  const goNext = useCallback(async () => {
    const current = questions[index];
    if (!current || !answers[current.id]) return;
    setError(null);
    if (index < questions.length - 1) {
      setIndex(index + 1);
      return;
    }
    setPhase("finishing");
    try {
      const saveResponse = await fetch("/api/session/answers", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answers }),
      });
      if (!saveResponse.ok) throw new Error("Could not save answers");

      const response = await fetch("/api/session/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ challengeToken }),
      });
      if (!response.ok) throw new Error("Could not finalise the quiz");
      const data = (await response.json()) as { publicId: string };
      // A hard navigation, deliberately: the result page is a private, blocking
      // route, and a full document load is the most reliable way to arrive with
      // the session cookie already attached.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- deliberate: see comment above
      window.location.assign(`/results/${data.publicId}`);
    } catch {
      setError("Something went wrong while calculating your result. Your answers are saved — try again.");
      setPhase("quiz");
    }
  }, [answers, index, questions, challengeToken]);

  /* ------------------------------------------------------------- keyboard */
  useEffect(() => {
    if (phase !== "quiz") return;
    const current = questions[index];
    if (!current) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const numeric = Number.parseInt(event.key, 10);
      if (!Number.isNaN(numeric) && numeric >= 1 && numeric <= current.options.length) {
        event.preventDefault();
        selectAnswer(current.id, current.options[numeric - 1].value);
        return;
      }
      if (event.key === "ArrowRight" || event.key === "Enter") {
        if (answers[current.id]) {
          event.preventDefault();
          void goNext();
        }
      }
      if (event.key === "ArrowLeft" && index > 0) {
        event.preventDefault();
        setIndex(index - 1);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [phase, index, questions, answers, goNext, selectAnswer]);

  /* ---------------------------------------------------------------- views */

  if (phase === "loading") {
    return (
      <div className="mx-auto flex min-h-[52vh] max-w-xl flex-col items-center justify-center px-5 text-center">
        <span className="label-mono text-ink-mute">Loading</span>
        <p className="mt-3 font-display text-2xl">Preparing your session…</p>
      </div>
    );
  }

  if (phase === "error") {
    return (
      <div className="mx-auto max-w-xl px-5 py-24">
        <Pill tone="amber">Error</Pill>
        <h1 className="mt-5 text-[2rem] leading-tight">Something went wrong</h1>
        <p className="mt-3 text-ink-soft">{error}</p>
        <Button className="mt-7" onClick={() => window.location.reload()}>
          Reload
        </Button>
      </div>
    );
  }

  if (phase === "completed") {
    return (
      <div className="mx-auto max-w-xl px-5 py-24">
        <Pill tone="violet">Already complete</Pill>
        <h1 className="mt-5 text-[2rem] leading-tight">You have finished this set</h1>
        <p className="mt-3 text-ink-soft">
          Your answers are already part of the community statistics. View your
          result again, or share it.
        </p>
        <div className="mt-7 flex flex-wrap gap-3">
          <Link href={`/results/${completedPublicId}`} className="group inline-flex h-11 items-center gap-2 bg-ink px-5 text-sm font-medium text-paper transition-colors hover:bg-violet">
            View my result <span aria-hidden>→</span>
          </Link>
          <Button variant="outline" onClick={() => router.push("/methodology")}>
            Read the methodology
          </Button>
        </div>
      </div>
    );
  }

  if (phase === "intro") {
    return (
      <div className="mx-auto max-w-[1080px] px-5 py-14 sm:px-8 sm:py-20">
        <div className="grid gap-12 lg:grid-cols-[1.1fr_0.9fr] lg:gap-16">
          <div>
            <MonoLabel>Before you start</MonoLabel>
            <h1 className="mt-5 text-[clamp(2.2rem,5vw,3.5rem)] leading-[0.98]">
              {totalApproved} questions that survived evidence review.
            </h1>
            <p className="mt-6 max-w-lg text-[1.0625rem] leading-relaxed text-ink-soft">
              Each question has a defined construct, a published base rate and a
              stated limitation. Answer for your whole life so far, not for how
              you feel this week.
            </p>

            <dl className="mt-10 divide-y divide-line border-y border-line">
              {[
                ["Duration", "About 2 minutes. One question at a time."],
                ["How answers are used", "To compute two comparisons — against published research, and against completed responses on the same question set."],
                ["Privacy", "No account, no name, no email. An anonymous session cookie holds your progress and can be cleared at any time."],
                ["How rarity is calculated", "Observed answer counts, exact pattern matching, Wilson confidence intervals and a minimum-sample policy."],
              ].map(([term, value]) => (
                <div key={term} className="grid gap-1 py-4 sm:grid-cols-[10.5rem_1fr] sm:gap-6">
                  <dt className="label-mono pt-1 text-ink-mute">{term}</dt>
                  <dd className="text-[0.9375rem] leading-relaxed text-ink-soft">{value}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="lg:pt-16">
            <div className="border border-line bg-paper-raise p-6 sm:p-8">
              <h2 className="text-[1.25rem] leading-tight">What you are agreeing to</h2>
              <ul className="mt-4 space-y-2.5 text-[0.875rem] leading-relaxed text-ink-soft">
                <li className="flex gap-2.5">
                  <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-violet" />
                  Your answers are stored anonymously and used to calculate
                  aggregate statistics.
                </li>
                <li className="flex gap-2.5">
                  <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-violet" />
                  Aggregate counts may be published; individual responses are
                  not sold or shared.
                </li>
                <li className="flex gap-2.5">
                  <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-violet" />
                  You can leave at any point. Incomplete sessions are excluded
                  from statistics.
                </li>
              </ul>

              <label className="mt-6 flex cursor-pointer items-start gap-3 border-t border-line pt-5">
                <input
                  type="checkbox"
                  checked={consent}
                  onChange={(event) => setConsent(event.target.checked)}
                  className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--color-violet)]"
                />
                <span className="text-[0.8125rem] leading-relaxed text-ink-soft">
                  I understand this is not a medical or psychological assessment,
                  and that community statistics describe a self-selected sample.
                </span>
              </label>

              <Button className="mt-6 w-full" size="lg" disabled={!consent} onClick={start}>
                Begin the quiz
                <span aria-hidden>→</span>
              </Button>
              <p className="mt-3 text-center text-[0.6875rem] text-ink-mute">
                No account. No email. Nothing to unsubscribe from.
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (phase === "finishing") {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-center justify-center px-5 text-center">
        <div
          className="h-10 w-10 animate-spin rounded-full border border-line border-t-violet [animation-duration:1.1s] motion-reduce:animate-none"
          aria-hidden
        />
        <h2 className="mt-6 text-[1.75rem] leading-tight">Saving your answers</h2>
        <p className="mt-2 max-w-sm text-[0.875rem] leading-relaxed text-ink-soft">
          Counting completed responses that match your exact pattern. This is a
          database query — no model is generating anything.
        </p>
      </div>
    );
  }

  const question = questions[index];
  const selected = answers[question.id];
  const progress = ((index + (selected ? 1 : 0)) / questions.length) * 100;

  return (
    <div className="mx-auto max-w-[820px] px-5 py-10 sm:px-8 sm:py-14">
      {/* progress */}
      <div className="flex items-center justify-between gap-4">
        <MonoLabel>
          Question {String(index + 1).padStart(2, "0")} / {String(questions.length).padStart(2, "0")}
        </MonoLabel>
        <div className="flex items-center gap-3">
          {saving && <span className="label-mono text-ink-mute">Saving…</span>}
          <MonoLabel>
            {answeredCount} answered
          </MonoLabel>
        </div>
      </div>
      <div className="mt-3 h-[2px] w-full bg-line" role="progressbar" aria-valuenow={Math.round(progress)} aria-valuemin={0} aria-valuemax={100} aria-label="Quiz progress">
        <motion.div
          className="h-full bg-violet"
          animate={{ width: `${progress}%` }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        />
      </div>

      <AnimatePresence mode="wait" initial={false}>
        <motion.section
          key={question.id}
          initial={reduce ? { opacity: 0 } : { opacity: 0, x: 18 }}
          animate={{ opacity: 1, x: 0 }}
          exit={reduce ? { opacity: 0 } : { opacity: 0, x: -18 }}
          transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
          className="pt-10"
          aria-live="polite"
        >
          <div className="flex flex-wrap items-center gap-2">
            <Pill>{question.categoryLabel}</Pill>
            <EvidenceGradeBadge grade={question.evidenceGrade} />
          </div>

          <h1 className="mt-7 text-[clamp(1.65rem,4vw,2.6rem)] leading-[1.08] tracking-[-0.02em]">
            {question.questionText}
          </h1>

          {question.helperText && (
            <p className="mt-4 max-w-xl text-[0.9375rem] leading-relaxed text-ink-soft">
              {question.helperText}
            </p>
          )}

          <fieldset className="mt-9">
            <legend className="sr-only">{question.questionText}</legend>
            <div className="space-y-2.5">
              {question.options.map((option, optionIndex) => {
                const isSelected = selected === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => selectAnswer(question.id, option.value)}
                    aria-pressed={isSelected}
                    className={`group flex w-full items-start gap-4 border px-4 py-4 text-left transition-all duration-200 sm:px-5 ${
                      isSelected
                        ? "border-violet bg-violet-wash"
                        : "border-line bg-paper-raise hover:border-line-strong hover:bg-paper-deep/40"
                    }`}
                  >
                    <span
                      className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center border font-mono text-[0.6875rem] transition-colors ${
                        isSelected ? "border-violet bg-violet text-white" : "border-line-strong text-ink-mute"
                      }`}
                    >
                      {isSelected ? "✓" : optionIndex + 1}
                    </span>
                    <span className="min-w-0">
                      <span className="block text-[1.0625rem] leading-snug">{option.label}</span>
                      {option.description && (
                        <span className="mt-1 block text-[0.8125rem] leading-relaxed text-ink-mute">
                          {option.description}
                        </span>
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          </fieldset>

          <details className="mt-7 border-t border-line pt-4">
            <summary className="label-mono cursor-pointer list-none text-ink-mute transition-colors hover:text-ink">
              Why this question was approved
            </summary>
            <div className="mt-3 space-y-2 text-[0.8125rem] leading-relaxed text-ink-soft">
              <p>{question.approvalNotes}</p>
              <p className="text-ink-mute">
                <span className="label-mono">Limitations · </span>
                {question.limitations[0]}
              </p>
            </div>
          </details>
        </motion.section>
      </AnimatePresence>

      {error && (
        <p
          role="alert"
          className="mt-6 border border-amber/40 bg-amber-wash px-4 py-3 text-[0.8125rem] leading-relaxed text-[#6d4318]"
        >
          {error}
        </p>
      )}

      <div className="mt-10 flex items-center justify-between gap-4 border-t border-line pt-6">
        <Button
          variant="ghost"
          onClick={() => setIndex(Math.max(0, index - 1))}
          disabled={index === 0}
          className="px-0"
        >
          ← Previous
        </Button>

        <div className="flex items-center gap-3">
          {!selected && (
            <span className="label-mono hidden text-ink-mute sm:inline">Select an answer</span>
          )}
          <Button onClick={goNext} disabled={!selected} size="md">
            {index === questions.length - 1 ? "See my result" : "Next question"}
            <span aria-hidden>→</span>
          </Button>
        </div>
      </div>

      <p className="mt-4 text-[0.6875rem] text-ink-mute">
        Keyboard: press 1–{questions[0]?.options.length ?? 4} to answer, ← → to navigate.
        {sampleFloor > 0 && ` Community percentages require at least ${sampleFloor} comparable answers.`}
      </p>
    </div>
  );
}
