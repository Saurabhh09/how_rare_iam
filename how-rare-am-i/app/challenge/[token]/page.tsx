import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ButtonLink } from "@/components/ui/button";
import { MonoLabel, Pill } from "@/components/ui/primitives";
import { ensureStoreReady } from "@/lib/store";
import type { ChallengeRecord } from "@/lib/store/types";
import { loadResult } from "@/features/rarity/service";
import { formatCount, formatPercent } from "@/domain/rarity-engine/statistics";
import { CORE_QUESTION_SET_VERSION } from "@/domain/research/registry";

export const metadata: Metadata = {
  title: "You have been challenged",
  robots: { index: false, follow: false },
};

// Private-by-link route: blocking while the token resolves is acceptable.
export const instant = false;

export default async function ChallengePage({ params }: PageProps<"/challenge/[token]">) {
  // Rendered strictly at request time so an unknown token is a real 404.
  await connection();
  const { token } = await params;
  const store = await ensureStoreReady();
  const challenge = await store.getChallenge(token);
  if (!challenge) notFound();

  return <ChallengeView token={token} challenge={challenge} />;
}

async function ChallengeView({ token, challenge }: { token: string; challenge: ChallengeRecord }) {
  const store = await ensureStoreReady();
  const expired = challenge.expiresAt ? new Date(challenge.expiresAt) < new Date() : false;
  const inviter = await store.getSessionByPublicId(challenge.originatingPublicId);
  const inviterResult = inviter ? await loadResult(challenge.originatingPublicId) : null;

  if (expired) {
    return (
      <Shell>
        <Pill tone="amber">Expired</Pill>
        <h1 className="mt-5 text-[2.2rem] leading-tight">This challenge has expired</h1>
        <p className="mt-3 max-w-md text-ink-soft">
          Challenge links are valid for 30 days. Take the quiz yourself — your
          own result is independent of theirs.
        </p>
        <ButtonLink href="/quiz" className="mt-7">
          Take the quiz
        </ButtonLink>
      </Shell>
    );
  }

  const compatible = challenge.questionSetVersion === CORE_QUESTION_SET_VERSION;
  const summary = inviterResult?.result;

  return (
    <Shell>
      <MonoLabel>Challenge · core-2026.1</MonoLabel>
      <h1 className="mt-4 text-[clamp(2rem,5vw,3.2rem)] leading-[1.02]">
        Someone wants to know how you compare.
      </h1>
      <p className="mt-5 max-w-lg text-[1rem] leading-relaxed text-ink-soft">
        Take the same fixed question set and we will show you both how many
        answers you share — once you have completed it. Nothing about their individual answers is
        revealed, and nothing about yours is either.
      </p>

      {summary && summary.combination.status !== "insufficient" && (
        <div className="mt-8 grid gap-px border border-line bg-line sm:grid-cols-2">
          <div className="bg-paper-raise p-6">
            <MonoLabel>Their exact pattern</MonoLabel>
            <p className="mt-2 font-display text-[1.6rem] leading-tight">
              {summary.combination.zeroMatch
                ? "No match found"
                : `${formatCount(summary.combination.matching)} of ${formatCount(summary.combination.eligible)}`}
            </p>
            <p className="mt-2 text-[0.75rem] leading-relaxed text-ink-mute">
              {summary.combination.zeroMatch
                ? `No other completed response shared their exact answers${
                    summary.combination.upperBound
                      ? ` — consistent with a rate below about ${formatPercent(summary.combination.upperBound, { digits: 1 })}`
                      : ""
                  }.`
                : "completed responses share their exact answer pattern."}
            </p>
          </div>
          <div className="bg-paper-raise p-6">
            <MonoLabel>Their rarest answer</MonoLabel>
            <p className="mt-2 font-display text-[1.6rem] leading-tight">
              {summary.summary.rarest?.shortLabel ?? "—"}
            </p>
            <p className="mt-2 text-[0.75rem] leading-relaxed text-ink-mute">
              {summary.summary.rarest
                ? `${formatPercent(summary.summary.rarest.share, { digits: 1 })} of respondents gave that answer.`
                : "Not enough data yet to describe."}
            </p>
          </div>
        </div>
      )}

      {!compatible && (
        <p className="mt-6 border border-amber/40 bg-amber-wash px-4 py-3 text-[0.8125rem] leading-relaxed text-[#6d4318]">
          This challenge was created on an earlier question set. You can still
          take the current quiz, but a direct comparison will not be shown
          because the questions are no longer identical.
        </p>
      )}

      <div className="mt-9 flex flex-wrap items-center gap-4">
        <ButtonLink href={`/quiz?challenge=${encodeURIComponent(token)}`} size="lg">
          Take the challenge
          <span aria-hidden>→</span>
        </ButtonLink>
        <Link href="/methodology" className="label-mono border-b border-line pb-1 text-ink-mute hover:text-violet">
          How comparison works
        </Link>
      </div>

      <p className="mt-8 max-w-lg text-[0.75rem] leading-relaxed text-ink-mute">
        Comparison requires both of you to complete the same question-set
        version ({challenge.questionSetVersion}). If the sets differ, no
        comparison is produced — we would rather show nothing than an invalid
        one.
      </p>
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return <div className="mx-auto max-w-[820px] px-5 py-16 sm:px-8 sm:py-24">{children}</div>;
}
