"use client";

import { motion, useReducedMotion } from "motion/react";

export interface PrevalenceRow {
  label: string;
  value: number;
  display: string;
  population: string;
}

/**
 * The hero's data specimen: real published prevalences, drawn to scale.
 * Numbers come from the research registry — never hard-coded here.
 */
export function PrevalenceStrip({ rows }: { rows: PrevalenceRow[] }) {
  const reduce = useReducedMotion();

  return (
    <figure className="relative select-none">
      <div className="flex items-baseline justify-between border-b border-ink/15 pb-3">
        <figcaption className="label-mono text-ink-soft">
          Published lifetime prevalence
        </figcaption>
        <span className="label-mono text-ink-mute">n = 6 traits</span>
      </div>

      <ul className="mt-5 space-y-5">
        {rows.map((row, index) => (
          <li key={row.label}>
            <div className="flex items-baseline justify-between gap-4">
              <span className="text-[0.875rem] leading-tight text-ink">{row.label}</span>
              <span className="num shrink-0 font-mono text-[0.8125rem] text-violet-deep">{row.display}</span>
            </div>
            <div className="relative mt-2 h-[3px] w-full bg-ink/10">
              <motion.div
                className="absolute inset-y-0 left-0 bg-violet"
                initial={reduce ? undefined : { width: 0 }}
                whileInView={reduce ? undefined : { width: `${Math.max(row.value * 100, 1.2)}%` }}
                viewport={{ once: true, margin: "-10%" }}
                transition={{ duration: 0.9, delay: 0.15 + index * 0.07, ease: [0.22, 1, 0.36, 1] }}
                style={reduce ? { width: `${Math.max(row.value * 100, 1.2)}%` } : undefined}
              />
              <span
                className="absolute top-1/2 h-[9px] w-[1px] -translate-y-1/2 bg-ink/25"
                style={{ left: "50%" }}
                aria-hidden
              />
            </div>
            <p className="mt-1.5 text-[0.6875rem] leading-snug text-ink-mute">{row.population}</p>
          </li>
        ))}
      </ul>

      <p className="mt-6 border-t border-ink/15 pt-3 text-[0.6875rem] leading-relaxed text-ink-mute">
        Bars are drawn to scale. Each figure describes the population named
        beneath it — these are not a single sample, and they are not your result.
      </p>
    </figure>
  );
}
