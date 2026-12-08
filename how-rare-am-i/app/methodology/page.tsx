import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { MonoLabel, Pill, EvidenceGradeBadge } from "@/components/ui/primitives";
import { REJECTED_CANDIDATES } from "@/domain/research/rejected-candidates";
import {
  CORE_QUESTIONS,
  HELD_QUESTIONS,
  RESEARCH_SOURCES,
  CORE_QUESTION_SET_VERSION,
} from "@/domain/research/registry";
import { formatPercent } from "@/domain/rarity-engine/statistics";
import { getPrimaryEstimate } from "@/domain/research/registry";
import { getPublicStats } from "@/features/rarity/service";
import { DEFAULT_SAMPLE_POLICY } from "@/domain/rarity-engine/statistics";
import { getRuntimeConfig } from "@/lib/config";

export const metadata: Metadata = {
  title: "Methodology",
  description:
    "How How Rare Am I? selects questions, sources prevalence estimates, calculates community statistics and handles uncertainty.",
};

export default function MethodologyPage() {
  const config = getRuntimeConfig();
  const policy = config.samplePolicy ?? DEFAULT_SAMPLE_POLICY;

  return (
    <div className="mx-auto max-w-[1080px] px-5 py-14 sm:px-8 sm:py-20">
      <header className="max-w-3xl">
        <MonoLabel>Methodology · {CORE_QUESTION_SET_VERSION}</MonoLabel>
        <h1 className="mt-5 text-[clamp(2.2rem,5vw,3.6rem)] leading-[0.98]">
          Every number on this site has a job, a source and a caveat.
        </h1>
        <p className="mt-6 text-[1.0625rem] leading-relaxed text-ink-soft">
          This page documents how questions are approved, how published
          prevalence is quoted, how community statistics are calculated, and
          where the whole approach breaks down.
        </p>
      </header>

      <nav aria-label="On this page" className="mt-10 flex flex-wrap gap-x-6 gap-y-2 border-y border-line py-3">
        {[
          ["#questions", "Question approval"],
          ["#statistics", "Statistics"],
          ["#uncertainty", "Uncertainty"],
          ["#data", "Data provenance"],
          ["#limits", "Limitations"],
          ["#sources", "Sources"],
        ].map(([href, label]) => (
          <a key={href} href={href} className="label-mono text-ink-mute hover:text-violet">
            {label}
          </a>
        ))}
      </nav>

      {/* ------------------------------------------------------- questions */}
      <section id="questions" className="mt-16 scroll-mt-24">
        <h2 className="text-[clamp(1.6rem,3vw,2.4rem)]">1 · How a characteristic becomes a question</h2>
        <div className="prose-editorial mt-5 max-w-3xl">
          <p>
            A candidate is only accepted if it names a construct that researchers
            actually measure, has a published prevalence figure with a traceable
            identifier, and can be asked in one sentence without becoming
            misleading. Candidates are graded A–D:
          </p>
          <ul>
            <li><strong>Grade A</strong> — systematic review, meta-analysis or high-quality population research. Eligible for approval after a wording review.</li>
            <li><strong>Grade B</strong> — credible research with limitations in population, sample or measurement. Approved only with those limitations disclosed where the figure is shown.</li>
            <li><strong>Grade C</strong> — limited or weak evidence. Held: not asked.</li>
            <li><strong>Grade D</strong> — unsupported, vague or scientifically problematic. Rejected.</li>
          </ul>
          <p>
            The approval status of every candidate is stored with the question,
            along with its last verification date. Only approved and
            conditional questions in the core set are served.
          </p>
        </div>

        <div className="mt-10 overflow-x-auto">
          <table className="w-full min-w-[720px] border-collapse text-left">
            <thead>
              <tr className="border-b border-line-strong">
                {["Question", "Category", "Grade", "Status", "Primary estimate"].map((heading) => (
                  <th key={heading} className="label-mono py-3 pr-4 font-normal text-ink-mute">
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[...CORE_QUESTIONS, ...HELD_QUESTIONS].map((question) => {
                const firstBucket = question.options.find((o) => o.researchBucket)?.researchBucket;
                const estimate = firstBucket ? getPrimaryEstimate(question, firstBucket) : null;
                return (
                  <tr key={question.id} className="border-b border-line align-top">
                    <td className="max-w-[320px] py-4 pr-4 text-[0.875rem] leading-snug">{question.questionText}</td>
                    <td className="py-4 pr-4 text-[0.8125rem] text-ink-mute">{question.categoryLabel}</td>
                    <td className="py-4 pr-4"><EvidenceGradeBadge grade={question.evidenceGrade} /></td>
                    <td className="py-4 pr-4">
                      <Pill tone={question.approvalStatus === "approved" ? "violet" : question.approvalStatus === "conditional" ? "cyan" : "amber"}>
                        {question.approvalStatus}
                      </Pill>
                    </td>
                    <td className="num py-4 pr-4 font-mono text-[0.8125rem]">
                      {estimate?.prevalence !== null && estimate?.prevalence !== undefined
                        ? formatPercent(estimate.prevalence, { digits: estimate.prevalence < 0.05 ? 2 : 1 })
                        : "not quoted"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="mt-10">
          <h3 className="text-[1.15rem]">Candidates that were held or rejected</h3>
          <p className="mt-2 max-w-2xl text-[0.875rem] leading-relaxed text-ink-soft">
            These are recorded rather than deleted: the decision is part of the
            audit trail, and a popular question is not a valid one.
          </p>
          <dl className="mt-5 divide-y divide-line border-y border-line">
            {REJECTED_CANDIDATES.map((candidate) => (
              <div key={candidate.phrase} className="grid gap-2 py-4 sm:grid-cols-[1fr_1.6fr] sm:gap-8">
                <dt className="text-[0.9375rem]">
                  <span className="italic">“{candidate.phrase}”</span>
                  <span className="mt-1 block">
                    <Pill tone={candidate.decision === "hold" ? "amber" : "neutral"}>
                      {candidate.decision} · grade {candidate.grade}
                    </Pill>
                  </span>
                </dt>
                <dd className="text-[0.8125rem] leading-relaxed text-ink-soft">{candidate.reason}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* ------------------------------------------------------ statistics */}
      <section id="statistics" className="mt-20 scroll-mt-24">
        <h2 className="text-[clamp(1.6rem,3vw,2.4rem)]">2 · How the rarity statistics are calculated</h2>
        <div className="prose-editorial mt-5 max-w-3xl">
          <p>Three comparisons are produced, and they are never mixed together:</p>
          <ol>
            <li>
              <strong>Published research comparison.</strong> The pooled
              prevalence for the specific answer bucket chosen, shown with the
              population studied. Population-specific figures (general
              population, students, clinical samples) are displayed separately
              and never averaged into a single “human” number.
            </li>
            <li>
              <strong>Community comparison.</strong> Observed share = matching
              respondents ÷ respondents who answered that question. Respondents
              who skipped the question are excluded from the denominator — a
              missing answer is never treated as a negative answer.
            </li>
            <li>
              <strong>Exact combination comparison.</strong> The number of
              completed responses whose answers match yours on every core
              question, counted directly.
            </li>
          </ol>
          <p>
            <strong>We never multiply individual prevalences.</strong> Doing that
            would assume the traits are statistically independent, which is
            precisely what the data cannot guarantee. For example, lucid dreaming
            and sleep paralysis co-occur more often than independence would
            predict. Only observed joint counts are reported.
          </p>
          <p>
            <strong>There is no global percentile.</strong> A percentile would
            claim knowledge of the world population that no self-selected sample
            can provide. Instead each answer carries a plain-language band derived
            from an observed share, which is a description, not a rank.
          </p>
        </div>
      </section>

      {/* ----------------------------------------------------- uncertainty */}
      <section id="uncertainty" className="mt-20 scroll-mt-24">
        <h2 className="text-[clamp(1.6rem,3vw,2.4rem)]">3 · Uncertainty and minimum samples</h2>
        <div className="grid gap-8 lg:grid-cols-2">
          <div className="prose-editorial">
            <h3 className="!mt-0">Confidence intervals</h3>
            <p>
              Every community proportion is reported with a Wilson score
              interval at 95%. Wilson behaves acceptably for small counts and
              cannot produce bounds outside 0–100%, unlike the normal
              approximation.
            </p>
            <h3>Zero observations</h3>
            <p>
              If no completed response matches your pattern, we do not report a
              probability of zero. With zero events the interval collapses, so
              we quote an approximate one-sided 95% upper bound of{" "}
              <span className="font-mono text-[0.9em]">3 / N</span> (the
              “rule of three”) and label it as an upper bound on the rate.
            </p>
          </div>
          <div>
            <h3 className="text-[1.15rem]">Sample policy in force</h3>
            <dl className="mt-4 divide-y divide-line border-y border-line">
              {[
                [`Fewer than ${policy.minObservations} eligible answers`, "No community percentage is displayed."],
                [`${policy.minObservations}–${policy.descriptiveFrom - 1}`, "Cautious description only, explicitly labelled as a small sample."],
                [`${policy.descriptiveFrom} or more`, "Descriptive comparison, still labelled as a self-selected sample."],
                [`Combinations below ${policy.combinationMin} comparable responses`, "Combination comparison withheld entirely."],
              ].map(([term, value]) => (
                <div key={term} className="py-3">
                  <dt className="font-mono text-[0.75rem] text-ink">{term}</dt>
                  <dd className="mt-1 text-[0.8125rem] leading-relaxed text-ink-soft">{value}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-4 text-[0.75rem] leading-relaxed text-ink-mute">
              Thresholds are configuration, not constants baked into the logic,
              and they do not make a sample representative. Clearing a threshold
              permits a description; it does not license a population claim.
            </p>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------ data */}
      <section id="data" className="mt-20 scroll-mt-24">
        <h2 className="text-[clamp(1.6rem,3vw,2.4rem)]">4 · Data provenance</h2>
        <Suspense fallback={<p className="mt-4 text-[0.875rem] text-ink-mute">Loading sample status…</p>}>
          <DataProvenance />
        </Suspense>
      </section>

      {/* ---------------------------------------------------------- limits */}
      <section id="limits" className="mt-20 scroll-mt-24">
        <h2 className="text-[clamp(1.6rem,3vw,2.4rem)]">5 · Limitations we accept</h2>
        <div className="mt-5 grid gap-5 sm:grid-cols-2">
          {[
            ["Self-selection", "People who take a rarity quiz are not a random sample. Curiosity, age and internet access all bias the respondent pool."],
            ["Self-report", "Answers depend on memory, interpretation and honesty. Two people can answer identically for different reasons."],
            ["Construct coverage", "One question cannot measure a construct. Writing hand is not handedness; a yes/no answer is not synaesthesia."],
            ["Population mismatch", "A pooled estimate from student samples is not an estimate for you. The studied population is always named."],
            ["Heterogeneity", "Some meta-analyses report very high between-study variance (sleep paralysis especially), which means the pooled number is a summary of disagreement."],
            ["No diagnosis", "Nothing here identifies a condition. Self-report screening items are labelled as such and are never presented as test results."],
          ].map(([term, body]) => (
            <div key={term} className="border-t border-line pt-4">
              <h3 className="text-[1rem]">{term}</h3>
              <p className="mt-2 text-[0.8125rem] leading-relaxed text-ink-soft">{body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* --------------------------------------------------------- sources */}
      <section id="sources" className="mt-20 scroll-mt-24">
        <h2 className="text-[clamp(1.6rem,3vw,2.4rem)]">6 · Sources</h2>
        <ol className="mt-6 divide-y divide-line border-y border-line">
          {RESEARCH_SOURCES.map((source) => (
            <li key={source.id} className="grid gap-2 py-5 sm:grid-cols-[auto_1fr] sm:gap-6">
              <span className="label-mono pt-1 text-ink-mute">{source.studyType.split("(")[0].trim()}</span>
              <div>
                <p className="text-[0.9375rem] leading-snug">
                  {source.authors ? `${source.authors}. ` : ""}
                  <span className="italic">{source.title}</span>
                  {source.journal ? `. ${source.journal}` : ""}
                  {source.publicationYear ? `, ${source.publicationYear}` : ""}.
                </p>
                <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[0.75rem] text-ink-mute">
                  {source.doi && <span>doi:{source.doi}</span>}
                  {source.pmid && <span>PMID {source.pmid}</span>}
                  {source.pmcid && <span>{source.pmcid}</span>}
                  {source.sourceUrl && (
                    <a href={source.sourceUrl} target="_blank" rel="noopener noreferrer" className="text-violet underline underline-offset-2">
                      Open
                    </a>
                  )}
                  <Pill tone={source.verificationStatus === "identifier-verified" ? "neutral" : "amber"}>
                    {source.verificationStatus.replace("-", " ")}
                  </Pill>
                </p>
                <p className="mt-1.5 max-w-2xl text-[0.75rem] leading-relaxed text-ink-mute">{source.notes}</p>
              </div>
            </li>
          ))}
        </ol>
        <p className="mt-6 max-w-2xl text-[0.75rem] leading-relaxed text-ink-mute">
          Sources marked <span className="font-mono">metadata incomplete</span>{" "}
          were supplied as identifiers; their bibliographic fields are pending
          editorial verification against the publisher record rather than being
          reconstructed from memory. See <Link href="/about#status" className="text-violet underline underline-offset-2">development status</Link>.
        </p>
      </section>
    </div>
  );
}

async function DataProvenance() {
  await connection();
  const stats = await getPublicStats();
  const isDemo = stats.dataMode === "demo";
  return (
    <div className="mt-5 grid gap-6 lg:grid-cols-[1fr_1fr]">
      <div className="prose-editorial">
        <p>
          Two datasets exist in this product and they are never pooled:
        </p>
        <ul>
          <li>
            <strong>Published research</strong> — external, cited, fixed. It does
            not change when people use this site.
          </li>
          <li>
            <strong>Observed responses</strong> — collected here, self-selected,
            versioned. Every statistic is scoped to a question-set version and a
            data origin.
          </li>
        </ul>
        <p>
          Synthetic demo data is stored with a distinct origin tag, can be reset
          in one operation, and is labelled wherever it appears. It is never
          mixed into live statistics — including in aggregate counts.
        </p>
      </div>
      <div className="border border-line bg-paper-raise p-5">
        <MonoLabel>Current state</MonoLabel>
        <dl className="mt-4 space-y-3 text-[0.875rem]">
          <div className="flex justify-between gap-4 border-b border-line pb-2">
            <dt className="text-ink-mute">Data mode</dt>
            <dd className="font-mono">{isDemo ? "demo (synthetic)" : "live"}</dd>
          </div>
          <div className="flex justify-between gap-4 border-b border-line pb-2">
            <dt className="text-ink-mute">Completed responses</dt>
            <dd className="num font-mono">{stats.completedResponses.toLocaleString("en-GB")}</dd>
          </div>
          <div className="flex justify-between gap-4 border-b border-line pb-2">
            <dt className="text-ink-mute">Question set</dt>
            <dd className="font-mono">{stats.questionSetVersion}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-ink-mute">Core questions</dt>
            <dd className="num font-mono">{CORE_QUESTIONS.length}</dd>
          </div>
        </dl>
        {isDemo && (
          <p className="mt-4 border-t border-line pt-3 text-[0.75rem] leading-relaxed text-amber">
            This build is running on generated data so the experience can be
            inspected end to end. Every community figure is labelled synthetic.
          </p>
        )}
      </div>
    </div>
  );
}
