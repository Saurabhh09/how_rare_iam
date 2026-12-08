import { describe, expect, it } from "vitest";
import {
  DEFAULT_SAMPLE_POLICY,
  formatInterval,
  formatPercent,
  oneIn,
  proportionEstimate,
  ruleOfThreeUpperBound,
  sampleStatus,
  wilsonInterval,
} from "@/domain/rarity-engine/statistics";

describe("wilsonInterval", () => {
  it("brackets the observed proportion", () => {
    const { lower, upper } = wilsonInterval(50, 100);
    expect(lower).toBeLessThan(0.5);
    expect(upper).toBeGreaterThan(0.5);
    expect(lower).toBeCloseTo(0.4038, 3);
    expect(upper).toBeCloseTo(0.5962, 3);
  });

  it("stays inside [0, 1] for extreme counts", () => {
    const low = wilsonInterval(1, 1000);
    const high = wilsonInterval(999, 1000);
    expect(low.lower).toBeGreaterThanOrEqual(0);
    expect(high.upper).toBeLessThanOrEqual(1);
  });

  it("narrows as the sample grows", () => {
    const small = wilsonInterval(30, 100);
    const large = wilsonInterval(3000, 10000);
    expect(large.upper - large.lower).toBeLessThan(small.upper - small.lower);
  });

  it("rejects impossible counts", () => {
    expect(() => wilsonInterval(5, 4)).toThrow(RangeError);
    expect(() => wilsonInterval(-1, 10)).toThrow(RangeError);
    expect(() => wilsonInterval(1.5, 10)).toThrow(TypeError);
    expect(() => wilsonInterval(1, 0)).toThrow(RangeError);
    expect(wilsonInterval(0, 0)).toEqual({ lower: 0, upper: 1 });
  });
});

describe("rule of three", () => {
  it("approximates 3/N for zero observations", () => {
    expect(ruleOfThreeUpperBound(300)).toBeCloseTo(0.01, 5);
    expect(ruleOfThreeUpperBound(1000)).toBeCloseTo(0.003, 5);
  });

  it("never exceeds 1", () => {
    expect(ruleOfThreeUpperBound(1)).toBe(1);
  });
});

describe("proportionEstimate", () => {
  it("uses wilson for interior counts", () => {
    const estimate = proportionEstimate(12, 400);
    expect(estimate.method).toBe("wilson");
    expect(estimate.estimate).toBeCloseTo(0.03, 5);
  });

  it("never reports zero probability for zero matches", () => {
    const estimate = proportionEstimate(0, 2400);
    expect(estimate.estimate).toBe(0);
    expect(estimate.upper).toBeGreaterThan(0);
    expect(estimate.method).toBe("rule-of-three");
    // 3/2400 = 0.125%
    expect(estimate.upper).toBeCloseTo(0.00125, 6);
  });

  it("returns a lower bound below 1 when every respondent answered the same", () => {
    const estimate = proportionEstimate(40, 40);
    expect(estimate.estimate).toBe(1);
    expect(estimate.lower).toBeLessThan(1);
    expect(estimate.method).toBe("rule-of-three-complement");
  });

  it("returns a maximally uninformative interval for an empty sample", () => {
    const estimate = proportionEstimate(0, 0);
    expect(estimate.lower).toBe(0);
    expect(estimate.upper).toBe(1);
  });
});

describe("sample policy", () => {
  it("withholds results below the minimum", () => {
    expect(sampleStatus(0)).toBe("insufficient");
    expect(sampleStatus(99)).toBe("insufficient");
  });

  it("is cautious below the descriptive threshold", () => {
    expect(sampleStatus(100)).toBe("cautious");
    expect(sampleStatus(499)).toBe("cautious");
  });

  it("allows descriptive comparison at or above the threshold", () => {
    expect(sampleStatus(500)).toBe("descriptive");
    expect(sampleStatus(10_000)).toBe("descriptive");
  });

  it("applies a stricter floor to combinations", () => {
    expect(sampleStatus(150, DEFAULT_SAMPLE_POLICY, "combination")).toBe("insufficient");
    expect(sampleStatus(200, DEFAULT_SAMPLE_POLICY, "combination")).toBe("cautious");
  });

  it("honours custom thresholds", () => {
    const policy = { minObservations: 10, descriptiveFrom: 20, combinationMin: 5 };
    expect(sampleStatus(9, policy)).toBe("insufficient");
    expect(sampleStatus(15, policy)).toBe("cautious");
    expect(sampleStatus(25, policy)).toBe("descriptive");
  });
});

describe("formatting", () => {
  it("keeps precision proportionate to the value", () => {
    expect(formatPercent(0.74)).toBe("74%");
    expect(formatPercent(0.106)).toBe("10.6%");
    expect(formatPercent(0.0259)).toBe("2.59%");
    expect(formatPercent(0.0004)).toBe("0.04%");
  });

  it("formats intervals", () => {
    expect(formatInterval({ lower: 0.22, upper: 0.39 })).toBe("22%–39%");
  });

  it("turns proportions into a plain-language rate", () => {
    expect(oneIn(0.1)).toBe("1 in 10");
    expect(oneIn(1)).toBeNull();
    expect(oneIn(0)).toBeNull();
  });
});
