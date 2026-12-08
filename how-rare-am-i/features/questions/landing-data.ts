import { getPrimaryEstimate, getQuestion } from "@/domain/research/registry";
import { formatPercent } from "@/domain/rarity-engine/statistics";
import type { PrevalenceRow } from "@/components/landing/prevalence-strip";

/**
 * Hero specimen rows, derived from the registry so the landing page can never
 * drift away from the evidence the quiz actually uses.
 */
const PICKS: Array<{ questionId: string; optionValue: string; bucket: string; label: string }> = [
  { questionId: "q-deja-vu", optionValue: "rarely", bucket: "ever", label: "Ever had déjà vu" },
  { questionId: "q-lucid-dreaming", optionValue: "once_or_few", bucket: "ever", label: "Ever dreamt lucidly" },
  { questionId: "q-lucid-dreaming", optionValue: "monthly", bucket: "monthly", label: "Lucid at least monthly" },
  { questionId: "q-handedness", optionValue: "left", bucket: "left", label: "Left-handed" },
  { questionId: "q-sleep-paralysis", optionValue: "once", bucket: "ever", label: "Ever had sleep paralysis" },
  { questionId: "q-colour-vision", optionValue: "diagnosed", bucket: "diagnosed", label: "Colour vision deficiency" },
  { questionId: "q-grapheme-colour", optionValue: "yes", bucket: "confirmed", label: "Confirmed synaesthesia" },
];

export function getLandingPrevalenceRows(): PrevalenceRow[] {
  const rows: PrevalenceRow[] = [];
  for (const pick of PICKS) {
    const question = getQuestion(pick.questionId);
    const estimate = getPrimaryEstimate(question, pick.bucket);
    if (!estimate || estimate.prevalence === null) continue;
    rows.push({
      label: pick.label,
      value: estimate.prevalence,
      display: formatPercent(estimate.prevalence, { digits: estimate.prevalence < 0.05 ? 2 : 1 }),
      population: estimate.studyPopulation,
    });
  }
  return rows.sort((a, b) => b.value - a.value);
}

export const SOURCE_LINE = [
  "Sleep Medicine Reviews",
  "Consciousness and Cognition",
  "Psychological Bulletin",
  "PMC",
];
