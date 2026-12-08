import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { ButtonLink } from "@/components/ui/button";
import { Pill } from "@/components/ui/primitives";
import { Reveal } from "@/components/motion/reveal";
import { PrevalenceStrip } from "@/components/landing/prevalence-strip";
import { getLandingPrevalenceRows } from "@/features/questions/landing-data";
import { CORE_QUESTIONS } from "@/domain/research/registry";
import { getPublicStats } from "@/features/rarity/service";
import { DATA_MODE_COPY, getRuntimeConfig } from "@/lib/config";

export default function LandingPage() {
  const rows = getLandingPrevalenceRows();
  const config = getRuntimeConfig();

  return (
    <div className="relative overflow-x-clip">
      {/* ---------------------------------------------------------------- hero */}
      <section className="relative">
        <div className="pointer-events-none absolute inset-0 paper-grain" aria-hidden />
        <div className="mx-auto max-w-[1240px] px-5 pb-16 pt-14 sm:px-8 sm:pb-24 sm:pt-20">
          <div className="grid items-start gap-12 lg:grid-cols-[1.15fr_0.85fr] lg:gap-16">
            <div>
              <Reveal>
                <div className="flex flex-wrap items-center gap-2">
                  <Pill tone="violet">Research-backed rarity</Pill>
                  <Pill>Question set core-2026.1</Pill>
                </div>
              </Reveal>

              <Reveal delay={0.05}>
                <h1 className="mt-7 text-[clamp(2.9rem,9vw,7.2rem)] font-normal leading-[0.88] tracking-[-0.035em]">
                  How rare are{" "}
                  <br />
                  you,{" "}
                  <span className="italic text-violet">really</span>
                  ?
                </h1>
              </Reveal>

              <Reveal delay={0.1}>
                <p className="mt-8 max-w-md text-[1.0625rem] leading-relaxed text-ink-soft">
                  Discover what makes you unusual. Explore the science behind your
                  traits and see how your answers compare with others — with every
                  number traceable to its source.
                </p>
              </Reveal>

              <Reveal delay={0.16}>
                <div className="mt-9 flex flex-wrap items-center gap-3">
                  <ButtonLink href="/quiz" size="lg">
                    Discover my rarity
                    <span aria-hidden className="transition-transform duration-300 group-hover:translate-x-1">
                      →
                    </span>
                  </ButtonLink>
                  <ButtonLink href="/methodology" size="lg" variant="ghost">
                    How it is calculated
                  </ButtonLink>
                </div>
              </Reveal>

              <Reveal delay={0.22}>
                <ul className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-line pt-5">
                  {[
                    `${CORE_QUESTIONS.length} approved questions`,
                    "About 2 minutes",
                    "No registration",
                  ].map((item) => (
                    <li key={item} className="label-mono flex items-center gap-2 text-ink-mute">
                      <span className="h-1 w-1 rounded-full bg-line-strong" />
                      {item}
                    </li>
                  ))}
                </ul>
              </Reveal>
            </div>

            <Reveal delay={0.14} y={26}>
              <div className="relative border border-line bg-paper-raise p-5 shadow-[0_1px_0_rgba(20,18,26,0.04)] sm:p-7">
                <PrevalenceStrip rows={rows} />
                <span className="absolute -right-px -top-px h-8 w-8 border-r border-t border-violet" aria-hidden />
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------- source strip */}
      <div className="border-y border-line bg-paper-deep/50">
        <div className="mx-auto flex max-w-[1240px] flex-wrap items-center gap-x-8 gap-y-2 px-5 py-3 sm:px-8">
          <span className="label-mono text-ink-mute">Evidence drawn from</span>
          {["Sleep Medicine Reviews", "Consciousness and Cognition", "Psychological Bulletin", "PubMed Central"].map(
            (source) => (
              <span key={source} className="font-display text-[0.875rem] italic text-ink-soft">
                {source}
              </span>
            ),
          )}
        </div>
      </div>

      {/* ---------------------------------------------------------- the premise */}
      <section className="mx-auto max-w-[1240px] px-5 py-20 sm:px-8 sm:py-28">
        <div className="grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:gap-20">
          <Reveal>
            <h2 className="text-[clamp(2.2rem,5.2vw,4.1rem)] leading-[0.95]">
              Your traits are ordinary.
              <br />
              <span className="text-ink-mute">The combination</span>
              <br />
              is not.
            </h2>
          </Reveal>
          <Reveal delay={0.08} className="lg:pt-3">
            <div className="prose-editorial max-w-xl">
              <p>
                Around one in ten people writes with their left hand. Roughly half
                have dreamt lucidly at least once. Those individual numbers make
                almost everyone look typical.
              </p>
              <p>
                But people are not independent coin flips. We therefore{" "}
                <strong>count the exact answer patterns </strong>
                that have actually been submitted, and report how many are
                identical to yours. When the sample cannot support that claim, we
                say so instead of producing a number.
              </p>
            </div>
          </Reveal>
        </div>

        <div className="mt-20 grid gap-px overflow-hidden border border-line bg-line sm:grid-cols-3">
          {[
            {
              n: "01",
              title: "A published estimate",
              body: "For each trait, the pooled prevalence from the literature — shown with the population it describes and the limitations of the measurement.",
            },
            {
              n: "02",
              title: "What others answered",
              body: "The observed share among respondents who answered that question, with the count, the interval and the sample-size caveat.",
            },
            {
              n: "03",
              title: "Your exact pattern",
              body: "How many completed responses match all of your answers — or an honest statement that the sample is too small to tell.",
            },
          ].map((item, index) => (
            <Reveal key={item.n} delay={index * 0.07} className="bg-paper p-7 sm:p-9">
              <span className="font-mono text-[0.75rem] text-violet">{item.n}</span>
              <h3 className="mt-5 text-[1.375rem] leading-tight">{item.title}</h3>
              <p className="mt-3 text-[0.9375rem] leading-relaxed text-ink-soft">{item.body}</p>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ------------------------------------------------------ evidence split */}
      <section className="border-y border-line bg-paper-deep/40">
        <div className="mx-auto max-w-[1240px] px-5 py-20 sm:px-8 sm:py-24">
          <div className="grid gap-14 lg:grid-cols-2 lg:gap-0">
            <Reveal className="lg:pr-16">
              <span className="label-mono text-ink-mute">Column one</span>
              <h3 className="mt-4 text-[1.75rem] leading-tight">Published research</h3>
              <ul className="mt-6 space-y-3 text-[0.9375rem] leading-relaxed text-ink-soft">
                {[
                  "Pooled estimates from named studies",
                  "The population actually studied",
                  "Confidence intervals where the source reports them",
                  "Methodological limitations, stated plainly",
                ].map((line) => (
                  <li key={line} className="flex gap-3 border-b border-line/70 pb-3 last:border-0">
                    <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-violet" />
                    {line}
                  </li>
                ))}
              </ul>
              <p className="mt-6 text-[0.8125rem] leading-relaxed text-ink-mute">
                A percentage is never described as universal unless the source
                supports that claim.
              </p>
            </Reveal>

            <Reveal delay={0.08} className="lg:border-l lg:border-line lg:pl-16">
              <span className="label-mono text-ink-mute">Column two</span>
              <h3 className="mt-4 text-[1.75rem] leading-tight">This sample</h3>
              <ul className="mt-6 space-y-3 text-[0.9375rem] leading-relaxed text-ink-soft">
                {[
                  "Observed shares among our respondents",
                  "How many people answered, and when",
                  "Confidence intervals from the observed counts",
                  "An explicit self-selection disclaimer",
                ].map((line) => (
                  <li key={line} className="flex gap-3 border-b border-line/70 pb-3 last:border-0">
                    <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-cyan" />
                    {line}
                  </li>
                ))}
              </ul>
              <Suspense fallback={<p className="mt-6 h-5" />}>
                <LiveSampleNote />
              </Suspense>
            </Reveal>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------ what not */}
      <section className="mx-auto max-w-[1240px] px-5 py-20 sm:px-8 sm:py-24">
        <div className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:gap-20">
          <Reveal>
            <h2 className="text-[clamp(1.6rem,3vw,2.4rem)] leading-tight">What this is not</h2>
          </Reveal>
          <Reveal delay={0.06}>
            <dl className="divide-y divide-line border-y border-line">
              {[
                ["Not a diagnosis", "Nothing here identifies a condition. Self-report screening is never presented as a test result."],
                ["Not a global percentile", "We do not know where you rank among all humans, so we do not invent a number that implies we do."],
                ["Not a personality test", "These are measurable phenomena with published base rates — not typologies or archetypes."],
              ].map(([term, definition]) => (
                <div key={term} className="grid gap-1 py-5 sm:grid-cols-[1fr_1.4fr] sm:gap-8">
                  <dt className="font-display text-[1.125rem]">{term}</dt>
                  <dd className="text-[0.9375rem] leading-relaxed text-ink-soft">{definition}</dd>
                </div>
              ))}
            </dl>
          </Reveal>
        </div>
      </section>

      {/* ------------------------------------------------------------ closing */}
      <section className="mx-auto max-w-[1240px] px-5 sm:px-8">
        <Reveal>
          <div className="relative overflow-hidden bg-midnight px-6 py-16 text-paper sm:px-14 sm:py-20">
            <div
              className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full opacity-40 blur-3xl"
              style={{ background: "radial-gradient(circle, #4a1fee 0%, transparent 70%)" }}
              aria-hidden
            />
            <div className="relative max-w-2xl">
              <span className="label-mono text-paper/45">Start</span>
              <h2 className="mt-5 text-[clamp(2rem,4.4vw,3.4rem)] leading-[0.98]">
                Six questions. One honest comparison.
              </h2>
              <p className="mt-5 max-w-lg text-[0.9375rem] leading-relaxed text-paper/70">
                Every question in the quiz has passed an evidence review, and
                every result shows its working. If the data cannot support a
                claim, you will see the gap instead of a guess.
              </p>
              <div className="mt-9 flex flex-wrap items-center gap-4">
                <ButtonLink href="/quiz" size="lg" variant="inverse">
                  Discover my rarity
                  <span aria-hidden>→</span>
                </ButtonLink>
                <Link
                  href="/methodology"
                  className="label-mono border-b border-paper/25 pb-1 text-paper/70 transition-colors hover:border-paper hover:text-paper"
                >
                  Read the methodology
                </Link>
              </div>
            </div>
          </div>
        </Reveal>
      </section>

      <section className="mx-auto max-w-[1240px] px-5 pb-8 pt-14 sm:px-8">
        <p className="max-w-2xl text-[0.75rem] leading-relaxed text-ink-mute">
          {config.dataMode === "demo"
            ? DATA_MODE_COPY.demo.body
            : DATA_MODE_COPY.live.body}{" "}
          How Rare Am I? is not affiliated with the researchers cited.
        </p>
      </section>
    </div>
  );
}

async function LiveSampleNote() {
  await connection();
  const stats = await getPublicStats();
  const completed = stats.completedResponses;
  return (
    <p className="mt-6 text-[0.8125rem] leading-relaxed text-ink-mute">
      {completed > 0 ? (
        <>
          <span className="num font-mono text-ink">{new Intl.NumberFormat("en-GB").format(completed)}</span>{" "}
          completed responses on this question set
          {stats.dataMode === "demo" ? " (synthetic demo dataset)" : ""}. A
          self-selected sample describes only itself.
        </>
      ) : (
        <>No completed responses yet. Community comparisons will appear once the sample is large enough to describe.</>
      )}
    </p>
  );
}
