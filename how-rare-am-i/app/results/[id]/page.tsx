import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ResultReveal } from "@/components/results/result-reveal";
import { TraitCard } from "@/components/results/trait-card";
import { ChallengeComparison } from "@/components/results/challenge-comparison";
import { SharePanel } from "@/components/sharing/share-panel";
import { MonoLabel } from "@/components/ui/primitives";
import { buildHeadline, summariseRarity } from "@/features/rarity/headline";
import { loadResult } from "@/features/rarity/service";
import type { LoadedResult } from "@/features/rarity/service";
import { getRuntimeConfig } from "@/lib/config";
import { getQuestion } from "@/domain/research/registry";
import { ensureStoreReady } from "@/lib/store";
import { isValidPublicId } from "@/domain/research/registry";

export async function generateMetadata({ params }: PageProps<"/results/[id]">): Promise<Metadata> {
  const { id } = await params;
  const loaded = isValidPublicId(id) ? await loadResult(id) : null;
  if (!loaded) {
    return { title: "Result not found", robots: { index: false, follow: false } };
  }
  const summary = summariseRarity(loaded.result);
  return {
    title: "Your rarity result",
    description: `${summary} Research-backed comparisons with every source cited.`,
    // Result pages are private-by-link and must never be indexed.
    robots: { index: false, follow: false, nocache: true },
    openGraph: {
      title: "Your rarity result · How Rare Am I?",
      description: summary,
    },
    twitter: { card: "summary_large_image", title: "Your rarity result", description: summary },
  };
}

// This segment is private-by-link, so it is allowed to block while it resolves.
export const instant = false;

export default async function ResultPage({ params }: PageProps<"/results/[id]">) {
  // Rendered strictly at request time (private-by-link, never cached) so an
  // unknown or malformed link can answer with a real 404 before any bytes flush.
  await connection();
  const { id } = await params;
  const loaded = isValidPublicId(id) ? await loadResult(id) : null;
  if (!loaded) notFound();

  return <ResultView id={id} loaded={loaded} />;
}

async function ResultView({ id, loaded }: { id: string; loaded: LoadedResult }) {
  const { session, answers, result } = loaded;
  const config = getRuntimeConfig();
  const headline = buildHeadline(result);
  const shareText = summariseRarity(result);

  // Challenge comparison is only produced when the invited friend completed the
  // same question-set version. Otherwise nothing is fabricated.
  let challengeBlock: { theirs: Record<string, string>; compatible: boolean } | null = null;
  if (session.challengeToken) {
    const store = await ensureStoreReady();
    const challenge = await store.getChallenge(session.challengeToken);
    if (challenge) {
      const inviter = await store.getSessionByPublicId(challenge.originatingPublicId);
      if (inviter) {
        const inviterAnswers = await store.getAnswers(inviter.id);
        challengeBlock = {
          theirs: Object.fromEntries(inviterAnswers.map((a) => [a.questionId, a.value])),
          compatible: inviter.questionSetVersion === session.questionSetVersion,
        };
      }
    }
  }

  return (
    <div>
      <ResultReveal
        headline={headline}
        combination={result.combination}
        summary={result.summary}
        dataMode={result.dataMode}
        completedAt={session.completedAt!}
        questionSetVersion={session.questionSetVersion}
      />

      <div className="mx-auto max-w-[1240px] px-5 sm:px-8">
        {/* -------------------------------------------------------- legend */}
        <section className="border-b border-line py-10">
          <div className="grid gap-6 sm:grid-cols-[1fr_1fr_1fr]">
            {[
              {
                term: "This sample",
                body: "Observed answers from completed responses on this question set. Self-selected, not representative.",
              },
              {
                term: "Published research",
                body: "Pooled prevalence from the cited study. Describes the named population only.",
              },
              {
                term: "Band",
                body: "A plain-language reading of the observed share. Never a percentile and never a score.",
              },
            ].map((item) => (
              <div key={item.term}>
                <span className="label-mono text-ink-mute">{item.term}</span>
                <p className="mt-2 text-[0.8125rem] leading-relaxed text-ink-soft">{item.body}</p>
              </div>
            ))}
          </div>
        </section>

        {/* ------------------------------------------------------- ledger */}
        <section className="py-12 sm:py-16" id="breakdown">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <MonoLabel>The breakdown</MonoLabel>
              <h2 className="mt-3 text-[clamp(1.6rem,3vw,2.4rem)] leading-tight">
                One trait at a time
              </h2>
            </div>
            <p className="max-w-sm text-[0.8125rem] leading-relaxed text-ink-mute">
              Each answer shows the observed share among respondents, the
              published estimate for the population it describes, and what
              neither of them can tell you.
            </p>
          </div>

          <div className="mt-10">
            {result.traits.map((trait, index) => (
              <TraitCard
                key={trait.questionId}
                trait={trait}
                index={index}
                total={result.traits.length}
                grade={getQuestion(trait.questionId).evidenceGrade}
              />
            ))}
          </div>
        </section>

        {/* ------------------------------------------------------ challenge */}
        {challengeBlock && (
          <section className="pb-12">
            <ChallengeComparison
              yours={answers}
              theirs={challengeBlock.theirs}
              compatible={challengeBlock.compatible}
            />
          </section>
        )}

        {/* ---------------------------------------------------------- share */}
        <section className="border-t border-line py-12 sm:py-16" id="share">
          <div className="max-w-xl">
            <MonoLabel>Pass it on</MonoLabel>
            <h2 className="mt-3 text-[clamp(1.6rem,3vw,2.4rem)] leading-tight">
              Share the result, not the answers
            </h2>
          </div>
          <div className="mt-8">
            <SharePanel publicId={id} siteUrl={config.siteUrl} shareText={shareText} />
          </div>
        </section>

        {/* --------------------------------------------------------- notes */}
        <section className="border-t border-line py-10">
          <div className="grid gap-8 sm:grid-cols-[1fr_1fr]">
            <div>
              <MonoLabel>How to read this</MonoLabel>
              <ul className="mt-3 space-y-2 text-[0.8125rem] leading-relaxed text-ink-soft">
                <li>
                  A rare answer is not better or worse than a common one — most
                  people are ordinary on most traits, which is exactly what the
                  evidence predicts.
                </li>
                <li>
                  Community percentages describe this self-selected sample.
                  They are not population prevalence and can be biased in both
                  directions.
                </li>
                <li>
                  Self-report screening answers (synaesthesia, colour vision)
                  are not test results and cannot identify a condition.
                </li>
              </ul>
            </div>
            <div className="sm:pl-8">
              <MonoLabel>Keep going</MonoLabel>
              <div className="mt-3 flex flex-col items-start gap-2 text-[0.875rem]">
                <Link href="/methodology" className="text-violet underline underline-offset-2">
                  Read the methodology
                </Link>
                <Link href="/methodology#sources" className="text-violet underline underline-offset-2">
                  See every source used
                </Link>
                <Link href="/privacy" className="text-violet underline underline-offset-2">
                  What we store, and for how long
                </Link>
              </div>
              <p className="mt-5 text-[0.6875rem] leading-relaxed text-ink-mute">
                Question set {result.questionSetVersion} · data mode{" "}
                {result.dataMode === "demo" ? "synthetic demo" : "live"} · sample
                policy: descriptive from {config.samplePolicy.descriptiveFrom}{" "}
                responses.
              </p>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
