import { CORE_QUESTIONS } from "@/domain/research/registry";
import type { AnswerMap } from "@/domain/models/answers";
import { Pill } from "@/components/ui/primitives";

/**
 * Shown only after the invited friend has completed the same question set.
 * The challenger's individual answers are never displayed — only whether you
 * agree, which is what the challenge is actually about.
 */
export function ChallengeComparison({
  yours,
  theirs,
  compatible,
}: {
  yours: AnswerMap;
  theirs: AnswerMap;
  compatible: boolean;
}) {
  if (!compatible) {
    return (
      <div className="border border-amber/40 bg-amber-wash px-5 py-4 text-[0.8125rem] leading-relaxed text-[#6d4318]">
        This challenge was created on a different question-set version, so the
        two results are not comparable. No comparison is shown rather than a
        misleading one.
      </div>
    );
  }

  const evaluated = CORE_QUESTIONS.filter((q) => yours[q.id] && theirs[q.id]);
  const matches = evaluated.filter((q) => yours[q.id] === theirs[q.id]);
  const differences = evaluated.filter((q) => yours[q.id] !== theirs[q.id]);

  return (
    <div className="border border-line bg-paper-raise p-6 sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-[1.5rem] leading-tight">You and your challenger</h2>
        <Pill tone="violet">Head to head</Pill>
      </div>

      <p className="mt-4 text-[0.9375rem] leading-relaxed text-ink-soft">
        You gave the <strong className="font-semibold text-ink">same answer on {matches.length} of {evaluated.length}</strong>{" "}
        comparable questions. Both of you completed question set core-2026.1, so
        the comparison is valid.
      </p>

      {differences.length > 0 && (
        <div className="mt-5 border-t border-line pt-4">
          <span className="label-mono text-ink-mute">Where you differ</span>
          <ul className="mt-2 flex flex-wrap gap-2">
            {differences.map((q) => (
              <li key={q.id} className="border border-line px-2.5 py-1 text-[0.75rem] text-ink-soft">
                {q.shortLabel}
              </li>
            ))}
          </ul>
          <p className="mt-3 text-[0.75rem] leading-relaxed text-ink-mute">
            Their individual answers stay private — this comparison only reports
            agreement, not what they chose.
          </p>
        </div>
      )}

      {matches.length > 0 && differences.length === 0 && (
        <p className="mt-4 text-[0.8125rem] text-ink-mute">
          Identical patterns. That is a genuinely rare outcome — and one you can
          verify, because both of you answered the same fixed question set.
        </p>
      )}
    </div>
  );
}
