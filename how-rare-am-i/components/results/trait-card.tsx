import { BAND_COPY } from "@/domain/rarity-engine/engine";
import {
  SAMPLE_STATUS_COPY,
  formatCount,
  formatInterval,
  formatPercent,
} from "@/domain/rarity-engine/statistics";
import type { TraitResult } from "@/domain/rarity-engine/types";
import { EvidenceGradeBadge, Pill } from "@/components/ui/primitives";
import type { EvidenceGrade } from "@/domain/research/types";

function ShareBar({ share, muted = false }: { share: number; muted?: boolean }) {
  return (
    <div className="h-[6px] w-full bg-ink/8">
      <div
        className={muted ? "h-full bg-line-strong" : "h-full bg-violet"}
        style={{ width: `${Math.max(Math.min(share * 100, 100), 0.6)}%` }}
      />
    </div>
  );
}

export function TraitCard({
  trait,
  index,
  grade,
  total,
}: {
  trait: TraitResult;
  index: number;
  grade: EvidenceGrade;
  total: number;
}) {
  const band = BAND_COPY[trait.band];
  const community = trait.community;
  const research = trait.research;

  return (
    <article className="border-t border-line py-9 first:border-t-0 sm:py-11">
      <div className="grid gap-8 lg:grid-cols-[0.85fr_1.15fr] lg:gap-14">
        {/* ---------------------------------------------------------- left */}
        <div>
          <div className="flex items-center justify-between gap-4">
            <span className="label-mono text-ink-mute">
              {String(index + 1).padStart(2, "0")} / {String(total).padStart(2, "0")} · {trait.categoryLabel}
            </span>
            <Pill
              tone={trait.band === "rare" || trait.band === "very-rare" ? "violet" : trait.band === "distinctive" ? "cyan" : "neutral"}
            >
              {band.label}
            </Pill>
          </div>

          <h3 className="mt-4 text-[1.375rem] leading-tight">{trait.shortLabel}</h3>
          <p className="mt-2 text-[0.875rem] leading-relaxed text-ink-mute">{trait.questionText}</p>

          <div className="mt-5 border-l-2 border-violet pl-4">
            <span className="label-mono text-ink-mute">Your answer</span>
            <p className="mt-1 font-display text-[1.15rem] leading-snug">{trait.answerLabel}</p>
            {trait.answerDescription && (
              <p className="mt-1 text-[0.8125rem] text-ink-mute">{trait.answerDescription}</p>
            )}
          </div>

          <p className="mt-4 text-[0.8125rem] leading-relaxed text-ink-soft">
            {trait.bandBasis === "community" ? band.copy : trait.bandBasis === "research" ? `No community share yet — this band comes from the published estimate only. ${band.copy}` : band.copy}
          </p>
        </div>

        {/* --------------------------------------------------------- right */}
        <div className="space-y-8">
          {/* community */}
          <section aria-label={`Community comparison for ${trait.shortLabel}`}>
            <div className="flex items-baseline justify-between gap-4">
              <span className="label-mono text-ink-mute">This sample</span>
              {community && (
                <span className="label-mono text-ink-mute">
                  n = {formatCount(community.eligible)}
                </span>
              )}
            </div>

            {community ? (
              <>
                <div className="mt-4 space-y-3">
                  {community.distribution.map((row) => (
                    <div key={row.value}>
                      <div className="flex items-baseline justify-between gap-3">
                        <span className={`text-[0.8125rem] ${row.selected ? "font-medium text-ink" : "text-ink-mute"}`}>
                          {row.label}
                          {row.selected && <span className="ml-2 text-[0.6875rem] uppercase tracking-wider text-violet">you</span>}
                        </span>
                        <span className={`num font-mono text-[0.75rem] ${row.selected ? "text-violet-deep" : "text-ink-mute"}`}>
                          {formatPercent(row.share, { digits: row.share < 0.01 ? 2 : 1 })}
                        </span>
                      </div>
                      <div className="mt-1.5">
                        <ShareBar share={row.share} muted={!row.selected} />
                      </div>
                    </div>
                  ))}
                </div>
                <p className="mt-4 text-[0.75rem] leading-relaxed text-ink-mute">
                  {formatCount(community.matching)} of {formatCount(community.eligible)} respondents chose this
                  answer · 95% CI {formatInterval({ lower: community.lower, upper: community.upper })}
                  {community.rank > 0 && community.optionsWithData > 1
                    ? ` · ${community.rank === 1 ? "the rarest" : `rank ${community.rank} of ${community.optionsWithData}`} answer to this question`
                    : ""}
                  . {SAMPLE_STATUS_COPY[community.status]}
                </p>
              </>
            ) : (
              <p className="mt-4 border border-dashed border-line px-4 py-3 text-[0.8125rem] leading-relaxed text-ink-mute">
                Not enough comparable responses yet to describe this answer.
                Missing answers are never counted as negative answers, and no
                percentage is invented to fill the space.
              </p>
            )}
          </section>

          {/* research */}
          <section aria-label={`Published research for ${trait.shortLabel}`}>
            <div className="flex items-baseline justify-between gap-4">
              <span className="label-mono text-ink-mute">Published research</span>
              <EvidenceGradeBadge grade={grade} />
            </div>

            {research ? (
              <details className="group mt-3 border border-line bg-paper-raise">
                <summary className="flex cursor-pointer list-none items-start justify-between gap-4 px-4 py-3 transition-colors hover:bg-paper-deep/40">
                  <span className="min-w-0">
                    <span className="num block font-mono text-[1.05rem] text-ink">
                      {formatPercent(research.estimate, { digits: research.estimate < 0.05 ? 2 : 1 })}
                      {research.ciLower !== null && research.ciUpper !== null && (
                        <span className="ml-2 text-[0.75rem] text-ink-mute">
                          95% CI {formatPercent(research.ciLower, { digits: 1 })}–{formatPercent(research.ciUpper, { digits: 1 })}
                        </span>
                      )}
                    </span>
                    <span className="mt-1 block text-[0.75rem] leading-snug text-ink-mute">
                      {research.bucketLabel} · {research.population}
                      {research.derived ? ` · derived (${research.derived})` : ""}
                    </span>
                  </span>
                  <span className="label-mono shrink-0 pt-1 text-ink-mute transition-transform group-open:rotate-180" aria-hidden>
                    ▾
                  </span>
                </summary>

                <div className="border-t border-line px-4 py-4 text-[0.75rem] leading-relaxed text-ink-soft">
                  <p>{research.measurementDetails}</p>
                  <p className="mt-2 text-ink-mute">
                    <span className="label-mono">Limitations · </span>
                    {research.limitations}
                  </p>
                  <p className="mt-2">
                    <span className="label-mono text-ink-mute">Source · </span>
                    <span className="italic">{research.sourceTitle}</span>
                    {research.sourceYear ? `, ${research.sourceYear}` : ""}
                    {research.sourceIdentifier ? ` · ${research.sourceIdentifier}` : ""}
                    {research.sourceUrl && (
                      <>
                        {" · "}
                        <a
                          href={research.sourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-violet underline underline-offset-2"
                        >
                          Open source
                        </a>
                      </>
                    )}
                  </p>

                  {research.alternatives.length > 0 && (
                    <div className="mt-3 border-t border-line pt-3">
                      <span className="label-mono text-ink-mute">Other populations, reported separately</span>
                      <ul className="mt-2 space-y-1.5">
                        {research.alternatives.map((alt) => (
                          <li key={`${alt.sourceId}-${alt.bucketLabel}`} className="flex items-baseline justify-between gap-3">
                            <span className="text-ink-mute">{alt.bucketLabel}</span>
                            <a
                              href={`https://pubmed.ncbi.nlm.nih.gov/${alt.sourceIdentifier?.replace(/[^0-9]/g, "") ?? ""}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="num shrink-0 font-mono text-ink hover:text-violet"
                            >
                              {alt.estimate !== null ? formatPercent(alt.estimate, { digits: alt.estimate < 0.05 ? 2 : 1 }) : "n/a"}
                            </a>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {trait.researchNote && (
                    <p className="mt-3 border-t border-line pt-3 text-ink-mute">
                      <span className="label-mono">Note · </span>
                      {trait.researchNote}
                    </p>
                  )}
                </div>
              </details>
            ) : (
              <p className="mt-3 border border-dashed border-line px-4 py-3 text-[0.8125rem] leading-relaxed text-ink-mute">
                {trait.researchNote ??
                  "The literature does not provide a prevalence estimate for this answer, so none is shown."}
              </p>
            )}
          </section>

          {trait.screeningCaveat && (
            <p className="border-l-2 border-amber bg-amber-wash px-4 py-3 text-[0.75rem] leading-relaxed text-[#6d4318]">
              {trait.screeningCaveat}
            </p>
          )}
        </div>
      </div>
    </article>
  );
}
