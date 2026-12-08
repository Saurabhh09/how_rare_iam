import type { DataMode } from "@/domain/models/answers";
import { DEFAULT_SAMPLE_POLICY, type SamplePolicy } from "@/domain/rarity-engine/statistics";

export type DataAdapterKind = "sqlite" | "supabase";

function intFromEnv(value: string | undefined, fallback: number): number {
  const parsed = Number.parseInt(value ?? "", 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

export interface RuntimeConfig {
  dataAdapter: DataAdapterKind;
  dataMode: DataMode;
  siteUrl: string;
  adminConfigured: boolean;
  analytics: { posthogKey: string | null; posthogHost: string };
  samplePolicy: SamplePolicy;
}

export function getRuntimeConfig(): RuntimeConfig {
  const adapter = process.env.DATA_ADAPTER === "supabase" ? "supabase" : "sqlite";
  // Default is `demo` everywhere: an unlabelled empty dataset would be more
  // misleading than an explicitly labelled synthetic one. Public deployments
  // must set DATA_MODE=live (see docs/DEPLOYMENT.md).
  const mode: DataMode = process.env.DATA_MODE === "live" ? "live" : "demo";

  return {
    dataAdapter: adapter,
    dataMode: mode,
    siteUrl: (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, ""),
    adminConfigured: Boolean(process.env.ADMIN_PASSWORD && process.env.ADMIN_COOKIE_SECRET),
    analytics: {
      posthogKey: process.env.POSTHOG_API_KEY || null,
      posthogHost: process.env.POSTHOG_HOST || "https://eu.i.posthog.com",
    },
    samplePolicy: {
      minObservations: intFromEnv(process.env.STATS_MIN_OBSERVATIONS, DEFAULT_SAMPLE_POLICY.minObservations),
      descriptiveFrom: intFromEnv(process.env.STATS_DESCRIPTIVE_FROM, DEFAULT_SAMPLE_POLICY.descriptiveFrom),
      combinationMin: intFromEnv(process.env.STATS_COMBINATION_MIN, DEFAULT_SAMPLE_POLICY.combinationMin),
    },
  };
}

export const DATA_MODE_COPY: Record<DataMode, { title: string; body: string }> = {
  demo: {
    title: "Synthetic demo dataset",
    body: "Community comparisons on this build come from a generated dataset (2,400 simulated respondents). No real person's answers are shown. Published research figures are real and cited.",
  },
  live: {
    title: "Live respondent data",
    body: "Community comparisons are calculated from real, completed responses to this question set. They describe this self-selected sample only — not the population.",
  },
};
