"use client";

import { animate, useReducedMotion } from "motion/react";
import { useEffect, useRef } from "react";

/**
 * Counts an integer up to its final value.
 *
 * Only ever used for *counts* (respondents, matches) — never for a percentage,
 * because animating a percentage from 0 invites the reader to treat an
 * intermediate frame as a real statistic.
 */
export function CountUp({
  value,
  duration = 1.1,
  className = "",
  format = (n: number) => new Intl.NumberFormat("en-GB").format(n),
}: {
  value: number;
  duration?: number;
  className?: string;
  format?: (n: number) => string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const reduce = useReducedMotion();

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    if (reduce) {
      node.textContent = format(value);
      return;
    }
    const controls = animate(0, value, {
      duration,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (latest) => {
        node.textContent = format(Math.round(latest));
      },
    });
    return () => controls.stop();
  }, [value, duration, reduce, format]);

  return (
    <span ref={ref} className={className} aria-label={format(value)}>
      {reduce ? format(value) : 0}
    </span>
  );
}
