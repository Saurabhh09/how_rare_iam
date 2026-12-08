import Link from "next/link";
import type { DataMode } from "@/domain/models/answers";

/**
 * Shown on every page while the deployment is running on synthetic data.
 * It is intentionally impossible to miss: presenting generated numbers as
 * community data would be the single worst failure mode this product has.
 */
export function DataModeBanner({ mode }: { mode: DataMode }) {
  if (mode !== "demo") return null;
  return (
    <div className="border-b border-violet/25 bg-violet-wash">
      <div className="mx-auto flex max-w-[1240px] flex-wrap items-center gap-x-3 gap-y-1 px-5 py-2 font-mono text-[0.6875rem] uppercase tracking-[0.14em] text-violet-deep sm:px-8">
        <span className="inline-flex items-center gap-1.5 font-semibold">
          <span className="inline-block h-1.5 w-1.5 rounded-full bg-violet" />
          Synthetic demo dataset
        </span>
        <span className="normal-case tracking-normal text-violet-deep/75">
          Community comparisons use 2,400 generated respondents — labelled throughout.
        </span>
        <Link href="/methodology#data" className="normal-case tracking-normal underline underline-offset-2">
          What this means
        </Link>
      </div>
    </div>
  );
}
