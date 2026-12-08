"use client";

import { motion, useReducedMotion } from "motion/react";
import { CountUp } from "@/components/motion/count-up";
import { MonoLabel } from "@/components/ui/primitives";
import { formatCount, formatPercent } from "@/domain/rarity-engine/statistics";
import type { HeadlineBlock } from "@/features/rarity/headline";
import type { CombinationResult, RaritySummary } from "@/domain/rarity-engine/types";

export function ResultReveal({
  headline,
  combination,
  summary,
  dataMode,
  completedAt,
  questionSetVersion,
}: {
  headline: HeadlineBlock;
  combination: CombinationResult;
  summary: RaritySummary;
  dataMode: "demo" | "live";
  completedAt: string;
  questionSetVersion: string;
}) {
  const reduce = useReducedMotion();
  const date = new Date(completedAt).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  return (
    <section className="relative overflow-hidden bg-midnight text-paper">
      <div
        className="pointer-events-none absolute -right-40 -top-40 h-[34rem] w-[34rem] rounded-full opacity-50 blur-[120px]"
        style={{ background: "radial-gradient(circle, #4a1fee 0%, transparent 68%)" }}
        aria-hidden
      />
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/20 to-transparent"
        aria-hidden
      />

      <div className="relative mx-auto max-w-[1240px] px-5 pb-16 pt-12 sm:px-8 sm:pb-24 sm:pt-16">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <MonoLabel className="text-paper/45">Your result</MonoLabel>
          <span className="h-1 w-1 rounded-full bg-paper/25" aria-hidden />
          <MonoLabel className="text-paper/45">{questionSetVersion}</MonoLabel>
          <span className="h-1 w-1 rounded-full bg-paper/25" aria-hidden />
          <MonoLabel className="text-paper/45">{date}</MonoLabel>
          {dataMode === "demo" && (
            <span className="label-mono border border-violet/50 bg-violet/20 px-2 py-1 text-violet-200">
              Synthetic demo data
            </span>
          )}
        </div>

        <motion.p
          initial={reduce ? undefined : { opacity: 0, y: 8 }}
          animate={reduce ? undefined : { opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          className="mt-8 label-mono text-violet-200"
        >
          {headline.kicker}
        </motion.p>

        <motion.h1
          initial={reduce ? undefined : { opacity: 0, y: 16 }}
          animate={reduce ? undefined : { opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.06, ease: [0.22, 1, 0.36, 1] }}
          className="mt-4 max-w-4xl text-[clamp(1.85rem,4.6vw,3.9rem)] leading-[1.02] tracking-[-0.025em] text-paper"
        >
          {headline.headline}
        </motion.h1>

        <motion.p
          initial={reduce ? undefined : { opacity: 0 }}
          animate={reduce ? undefined : { opacity: 1 }}
          transition={{ duration: 0.6, delay: 0.2 }}
          className="mt-6 max-w-2xl text-[0.9375rem] leading-relaxed text-paper/65"
        >
          {headline.body}
        </motion.p>

        <div className="mt-12 grid gap-px border-t border-midnight-line bg-midnight-line sm:grid-cols-3">
          <div className="bg-midnight px-0 py-6 sm:pr-6">
            <MonoLabel className="text-paper/40">Exact matches</MonoLabel>
            <p className="mt-2 font-display text-[2.4rem] leading-none">
              {combination.status === "insufficient" ? (
                <span className="text-paper/40">—</span>
              ) : (
                <CountUp value={combination.matching} />
              )}
            </p>
            <p className="mt-2 text-[0.75rem] text-paper/45">
              of {formatCount(combination.eligible)} comparable responses
            </p>
          </div>

          <div className="bg-midnight px-0 py-6 sm:border-l sm:border-midnight-line sm:px-6">
            <MonoLabel className="text-paper/40">Rarer than most</MonoLabel>
            <p className="mt-2 font-display text-[2.4rem] leading-none">
              {summary.communityCompared > 0 ? (
                <>
                  <CountUp value={summary.belowOneInSeven} />
                  <span className="text-[1.2rem] text-paper/40"> / {summary.traitsEvaluated}</span>
                </>
              ) : (
                <span className="text-paper/40">—</span>
              )}
            </p>
            <p className="mt-2 text-[0.75rem] text-paper/45">
              answers given by fewer than 1 in 7 respondents
            </p>
          </div>

          <div className="bg-midnight px-0 py-6 sm:border-l sm:border-midnight-line sm:px-6">
            <MonoLabel className="text-paper/40">Rarest answer</MonoLabel>
            <p className="mt-2 font-display text-[1.5rem] leading-tight">
              {summary.rarest ? summary.rarest.shortLabel : "—"}
            </p>
            <p className="mt-2 text-[0.75rem] text-paper/45">
              {summary.rarest
                ? `${formatPercent(summary.rarest.share, { digits: 1 })} of respondents`
                : "not yet measurable"}
            </p>
          </div>
        </div>

        <p className="mt-8 max-w-3xl text-[0.75rem] leading-relaxed text-paper/40">
          Counts describe completed responses on this question set. They are not
          a percentile, and they do not describe the world population. Confidence
          intervals and minimum-sample thresholds are applied throughout — see{" "}
          <a href="/methodology" className="underline underline-offset-2 hover:text-paper/70">
            methodology
          </a>
          .
        </p>
      </div>
    </section>
  );
}
