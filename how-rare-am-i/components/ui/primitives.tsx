import type { ReactNode } from "react";
import type { EvidenceGrade } from "@/domain/research/types";

export function MonoLabel({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <span className={`label-mono text-ink-mute ${className}`}>{children}</span>;
}

const gradeStyles: Record<EvidenceGrade, string> = {
  A: "border-violet/30 bg-violet-wash text-violet-deep",
  B: "border-cyan/40 bg-cyan-wash text-[#0b6e74]",
  C: "border-amber/40 bg-amber-wash text-amber",
  D: "border-line bg-paper-deep text-ink-mute",
};

export function EvidenceGradeBadge({ grade, className = "" }: { grade: EvidenceGrade; className?: string }) {
  const description: Record<EvidenceGrade, string> = {
    A: "Strong evidence: systematic review, meta-analysis or high-quality population research",
    B: "Credible evidence with population, sample or measurement limitations that are disclosed",
    C: "Limited or weak evidence — held from the production quiz",
    D: "Unsupported or scientifically problematic",
  };
  return (
    <span
      title={description[grade]}
      className={`label-mono inline-flex items-center gap-1 border px-1.5 py-1 ${gradeStyles[grade]} ${className}`}
    >
      Grade {grade}
    </span>
  );
}

export function Pill({
  children,
  tone = "neutral",
  className = "",
}: {
  children: ReactNode;
  tone?: "neutral" | "violet" | "cyan" | "amber" | "inverse";
  className?: string;
}) {
  const tones = {
    neutral: "border-line bg-paper-raise text-ink-soft",
    violet: "border-violet/25 bg-violet-wash text-violet-deep",
    cyan: "border-cyan/35 bg-cyan-wash text-[#0b6e74]",
    amber: "border-amber/35 bg-amber-wash text-amber",
    inverse: "border-white/15 bg-white/5 text-paper/80",
  } as const;
  return (
    <span className={`label-mono inline-flex items-center gap-1.5 border px-2 py-1 ${tones[tone]} ${className}`}>
      {children}
    </span>
  );
}

export function SectionRule({ label }: { label: string }) {
  return (
    <div className="flex items-baseline gap-4 border-t border-line pt-3">
      <MonoLabel>{label}</MonoLabel>
    </div>
  );
}
