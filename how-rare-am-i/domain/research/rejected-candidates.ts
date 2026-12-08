/**
 * Deliberately rejected / held candidates, kept for the audit trail and shown
 * on the methodology page. These are not in the registry because they cannot be
 * measured, have no coherent definition, or would imply a claim the evidence
 * cannot support.
 */
export interface RejectedCandidate {
  phrase: string;
  grade: "C" | "D";
  decision: "hold" | "rejected";
  reason: string;
}

export const REJECTED_CANDIDATES: RejectedCandidate[] = [
  {
    phrase: "Do you have a photographic memory?",
    grade: "D",
    decision: "rejected",
    reason:
      "'Photographic memory' has no accepted operational definition in the research literature. Eidetic imagery exists as a narrow, separately defined phenomenon in children and is frequently conflated with it.",
  },
  {
    phrase: "Are you an empath?",
    grade: "D",
    decision: "rejected",
    reason:
      "A popular-culture label with no agreed scientific construct. Measures that claim to assess it do not converge with established empathy or interoception instruments.",
  },
  {
    phrase: "Can you multitask better than most people?",
    grade: "C",
    decision: "rejected",
    reason:
      "Task-switching performance is measurable, but self-assessment of it is reliably inaccurate: people who switch most often rate themselves highest. The self-report version cannot support a rarity claim.",
  },
  {
    phrase: "Do you have a perfect imagination?",
    grade: "D",
    decision: "rejected",
    reason:
      "Vague and unmeasurable. Aphantasia is a real, testable construct (vividness of mental imagery), but 'perfect imagination' is not, and the two are not interchangeable.",
  },
  {
    phrase: "Are you naturally more intelligent than others?",
    grade: "D",
    decision: "rejected",
    reason:
      "Unmeasurable by self-report and would require a validated cognitive assessment. Framing it as rarity would also produce a claim the product cannot support.",
  },
  {
    phrase: "Can you identify a musical note without a reference?",
    grade: "C",
    decision: "hold",
    reason:
      "A genuine construct (absolute pitch) with no accepted gold-standard phenotype across 160 studies. Held until a controlled randomised-tone test with defined thresholds exists — see q-absolute-pitch.",
  },
];
