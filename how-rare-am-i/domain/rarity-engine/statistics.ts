/**
 * Pure statistical primitives for the rarity engine.
 *
 * Nothing here touches a database, a component or a clock. Every function is
 * deterministic and unit-tested (tests/unit/statistics.test.ts).
 *
 * Deliberate choices
 * ------------------
 * • Proportions use the Wilson score interval (z = 1.96), which behaves well
 *   for small counts and never escapes [0, 1].
 * • With zero observed matches a normal approximation is meaningless (the
 *   interval collapses to 0–0 and would read as "impossible"). We therefore use
 *   the rule-of-three upper bound (≈ 3/N) and never display a probability of 0.
 * • No function here multiplies marginal prevalences. Joint rarity is only ever
 *   read from observed joint counts (see combination.ts / the engine).
 */

export const Z_95 = 1.959963984540054;

export interface Interval {
  lower: number;
  upper: number;
}

export type IntervalMethod =
  | "wilson"
  | "rule-of-three"
  | "rule-of-three-complement";

export interface ProportionEstimate extends Interval {
  count: number;
  eligible: number;
  estimate: number;
  method: IntervalMethod;
}

function clamp01(value: number): number {
  if (Number.isNaN(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

export function assertCounts(count: number, eligible: number): void {
  if (!Number.isInteger(count) || !Number.isInteger(eligible)) {
    throw new TypeError("counts must be integers");
  }
  if (eligible < 0) throw new RangeError("eligible must be >= 0");
  if (count < 0 || count > eligible) {
    throw new RangeError(`count (${count}) must be between 0 and eligible (${eligible})`);
  }
}

/** Wilson score interval for a binomial proportion. */
export function wilsonInterval(
  count: number,
  eligible: number,
  z: number = Z_95,
): Interval {
  assertCounts(count, eligible);
  if (eligible === 0) return { lower: 0, upper: 1 };
  const p = count / eligible;
  const denominator = 1 + (z * z) / eligible;
  const centre = (p + (z * z) / (2 * eligible)) / denominator;
  const margin =
    (z * Math.sqrt((p * (1 - p)) / eligible + (z * z) / (4 * eligible * eligible))) /
    denominator;
  return { lower: clamp01(centre - margin), upper: clamp01(centre + margin) };
}

/**
 * Approximate one-sided 95% upper bound after zero observed events ("rule of
 * three"): 3 / N. Reported as an upper bound on the rate consistent with the
 * data — never as a probability of zero.
 */
export function ruleOfThreeUpperBound(eligible: number): number {
  if (eligible <= 0) return 1;
  return clamp01(3 / eligible);
}

/**
 * Proportion with an interval appropriate to the observed counts.
 * Guarantees an interval strictly wider than zero, so the UI can never imply
 * certainty about a rare event.
 */
export function proportionEstimate(
  count: number,
  eligible: number,
  z: number = Z_95,
): ProportionEstimate {
  assertCounts(count, eligible);
  if (eligible === 0) {
    return {
      count,
      eligible,
      estimate: 0,
      lower: 0,
      upper: 1,
      method: "rule-of-three",
    };
  }
  const estimate = count / eligible;
  if (count === 0) {
    return {
      count,
      eligible,
      estimate: 0,
      lower: 0,
      upper: ruleOfThreeUpperBound(eligible),
      method: "rule-of-three",
    };
  }
  if (count === eligible) {
    const bound = ruleOfThreeUpperBound(eligible);
    return {
      count,
      eligible,
      estimate: 1,
      lower: clamp01(1 - bound),
      upper: 1,
      method: "rule-of-three-complement",
    };
  }
  const { lower, upper } = wilsonInterval(count, eligible, z);
  return { count, eligible, estimate, lower, upper, method: "wilson" };
}

/* -------------------------------------------------------------------------
 * Sample-size policy — configurable, never implied to mean "representative"
 * ---------------------------------------------------------------------- */

export interface SamplePolicy {
  /** Below this many eligible observations, no percentage is asserted. */
  minObservations: number;
  /** At or above this, descriptive comparison is allowed. */
  descriptiveFrom: number;
  /** Extra guard for exact-combination comparisons. */
  combinationMin: number;
}

export const DEFAULT_SAMPLE_POLICY: SamplePolicy = {
  minObservations: 100,
  descriptiveFrom: 500,
  combinationMin: 200,
};

export type SampleStatus = "insufficient" | "cautious" | "descriptive";

export function sampleStatus(
  eligible: number,
  policy: SamplePolicy = DEFAULT_SAMPLE_POLICY,
  kind: "individual" | "combination" = "individual",
): SampleStatus {
  const floor = kind === "combination" ? policy.combinationMin : policy.minObservations;
  if (eligible < floor) return "insufficient";
  if (eligible < policy.descriptiveFrom) return "cautious";
  return "descriptive";
}

export const SAMPLE_STATUS_COPY: Record<SampleStatus, string> = {
  insufficient:
    "Not enough comparable responses yet. No community percentage is shown.",
  cautious:
    "Small sample. Shown as a cautious description, not an established rate.",
  descriptive:
    "Descriptive comparison for this respondent cohort — not a population prevalence.",
};

/* -------------------------------------------------------------------------
 * Formatting helpers (used by both server and client renderers)
 * ---------------------------------------------------------------------- */

export function formatPercent(
  value: number,
  options: { digits?: number } = {},
): string {
  const digits =
    options.digits ?? (value < 0.001 ? 3 : value < 0.01 ? 2 : value < 0.1 ? 2 : 1);
  const pct = value * 100;
  return `${pct.toFixed(digits).replace(/\.?0+$/, "")}%`;
}

export function formatInterval(
  interval: Interval,
  options: { digits?: number } = {},
): string {
  return `${formatPercent(interval.lower, options)}–${formatPercent(interval.upper, options)}`;
}

/** "1 in 9.4" style phrasing, only used where a proportion is genuinely known. */
export function oneIn(value: number): string | null {
  if (!value || value <= 0 || value > 1) return null;
  const n = 1 / value;
  if (n < 2) return null;
  return `1 in ${n >= 100 ? Math.round(n) : Math.round(n * 10) / 10}`;
}

export function formatCount(n: number): string {
  return new Intl.NumberFormat("en-GB").format(n);
}
