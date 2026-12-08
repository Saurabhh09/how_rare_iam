import type { EvidenceEstimate, Question } from "./types";

/**
 * Question registry — core set `core-2026.1`
 *
 * Approval rule (see docs/RESEARCH_METHODOLOGY.md):
 *   Grade A → eligible for approval after wording review
 *   Grade B → conditional; limitations must be disclosed in the interface
 *   Grade C → hold
 *   Grade D → reject
 *
 * Only `approved` / `conditional` questions with `inCoreSet: true` are served.
 * Each answer option maps to a published *bucket*; an option with
 * `researchBucket: null` is deliberately left without a published comparison
 * because the literature does not measure that answer.
 */

const e = (estimate: EvidenceEstimate) => estimate;

const HANDEDNESS_EVIDENCE: EvidenceEstimate[] = [
  e({
    id: "ev-handed-left-overall",
    sourceId: "src-handedness-papadatou-pastou-2020",
    bucket: "left",
    bucketLabel: "Left-handed (writing hand)",
    studyPopulation: "General population, pooled across 200+ samples",
    countryScope: "Multi-country",
    sampleSize: 2077298,
    prevalence: 0.106,
    ciLower: null,
    ciUpper: null,
    measurementDetails:
      "Best overall estimate from a meta-analysis of handedness studies using varied classification instruments.",
    limitations:
      "Pooled estimate with no single confidence interval reported in the brief; classification strictness changes the figure (9.3% strict, 18.1% broader non-right).",
    primary: true,
  }),
  e({
    id: "ev-handed-left-strict",
    sourceId: "src-handedness-papadatou-pastou-2020",
    bucket: "left",
    bucketLabel: "Left-handed under strict classification",
    studyPopulation: "General population, strict classification only",
    countryScope: "Multi-country",
    sampleSize: null,
    prevalence: 0.093,
    ciLower: null,
    ciUpper: null,
    measurementDetails:
      "Restricted to studies using the narrowest definitions of left-handedness.",
    limitations: "Excludes mixed-handed respondents entirely.",
    primary: false,
  }),
  e({
    id: "ev-handed-nonright",
    sourceId: "src-handedness-papadatou-pastou-2020",
    bucket: "non-right",
    bucketLabel: "Non-right-handed (broader classification)",
    studyPopulation: "General population, studies with an explicit 'mixed' category",
    countryScope: "Multi-country",
    sampleSize: null,
    prevalence: 0.181,
    ciLower: null,
    ciUpper: null,
    measurementDetails:
      "Non-right-handed includes left-handed and mixed-handed respondents.",
    limitations:
      "A bundle, not a single behaviour: mixed-handedness is measured very differently across studies.",
    primary: true,
  }),
  e({
    id: "ev-handed-right-derived",
    sourceId: "src-handedness-papadatou-pastou-2020",
    bucket: "right",
    bucketLabel: "Right-handed (writing hand)",
    studyPopulation: "General population",
    countryScope: "Multi-country",
    sampleSize: null,
    prevalence: 0.894,
    ciLower: null,
    ciUpper: null,
    measurementDetails:
      "Arithmetic complement of the 10.6% overall left-handedness estimate.",
    limitations:
      "Derived, not directly pooled: the complement is exact only because the meta-analysis treats left/right as exhaustive at the aggregate level.",
    primary: true,
    derived: "100% − 10.6%",
  }),
];

const LUCID_EVIDENCE: EvidenceEstimate[] = [
  e({
    id: "ev-lucid-lifetime",
    sourceId: "src-lucid-saunders-2016",
    bucket: "ever",
    bucketLabel: "Ever experienced lucid dreaming (lifetime)",
    studyPopulation: "Mixed samples across 50 years of research (34 studies)",
    countryScope: "Multi-country",
    sampleSize: null,
    prevalence: 0.55,
    ciLower: 0.49,
    ciUpper: 0.62,
    measurementDetails:
      "Self-reported lifetime occurrence of at least one lucid dream, quality-effects meta-analysis.",
    limitations:
      "Wide confidence interval; recall and definition of 'lucid' vary between studies.",
    primary: true,
  }),
  e({
    id: "ev-lucid-monthly",
    sourceId: "src-lucid-saunders-2016",
    bucket: "monthly",
    bucketLabel: "Lucid dreams at least monthly",
    studyPopulation: "Frequent-dreaming samples (25 studies)",
    countryScope: "Multi-country",
    sampleSize: null,
    prevalence: 0.23,
    ciLower: 0.2,
    ciUpper: 0.25,
    measurementDetails:
      "Reported frequency of at least one lucid dream per month, pooled separately from lifetime experience.",
    limitations:
      "Frequency estimates come from samples already interested in dreaming, which can inflate them.",
    primary: true,
  }),
  e({
    id: "ev-lucid-never",
    sourceId: "src-lucid-saunders-2016",
    bucket: "never",
    bucketLabel: "Never experienced lucid dreaming",
    studyPopulation: "Mixed samples across 50 years of research",
    countryScope: "Multi-country",
    sampleSize: null,
    prevalence: 0.45,
    ciLower: 0.38,
    ciUpper: 0.51,
    measurementDetails: "Arithmetic complement of the 55% lifetime estimate.",
    limitations: "Derived from the lifetime figure; inherits its heterogeneity.",
    primary: true,
    derived: "100% − 55%",
  }),
];

const SLEEP_PARALYSIS_EVIDENCE: EvidenceEstimate[] = [
  e({
    id: "ev-sp-general",
    sourceId: "src-sleep-paralysis-sharpless-2011",
    bucket: "ever",
    bucketLabel: "Ever experienced sleep paralysis — general population",
    studyPopulation: "General population samples (systematic review, 35 studies)",
    countryScope: "Multi-country",
    sampleSize: 36533,
    prevalence: 0.076,
    ciLower: null,
    ciUpper: null,
    measurementDetails:
      "Lifetime prevalence of at least one episode, pooled across general-population studies.",
    limitations:
      "Pooled sample spans many measurement instruments; the review reports no single confidence interval.",
    primary: true,
  }),
  e({
    id: "ev-sp-students",
    sourceId: "src-sleep-paralysis-sharpless-2011",
    bucket: "ever",
    bucketLabel: "Ever experienced sleep paralysis — student samples",
    studyPopulation: "University students",
    countryScope: "Multi-country",
    sampleSize: null,
    prevalence: 0.283,
    ciLower: null,
    ciUpper: null,
    measurementDetails: "Same review, student subsample.",
    limitations: "Students are not the general population; not interchangeable.",
    primary: false,
  }),
  e({
    id: "ev-sp-2024-pooled",
    sourceId: "src-sleep-paralysis-hefnawy-2024",
    bucket: "ever",
    bucketLabel: "Ever experienced sleep paralysis — 2024 pooled estimate",
    studyPopulation: "All included populations (76 studies, 25 countries)",
    countryScope: "25 countries",
    sampleSize: 167133,
    prevalence: 0.3,
    ciLower: 0.22,
    ciUpper: 0.39,
    measurementDetails:
      "Pooled lifetime prevalence across general, student and clinical samples.",
    limitations:
      "Very high between-study heterogeneity; mixes populations that the 2011 review keeps separate.",
    primary: false,
  }),
  e({
    id: "ev-sp-never",
    sourceId: "src-sleep-paralysis-sharpless-2011",
    bucket: "never",
    bucketLabel: "Never experienced sleep paralysis — general population",
    studyPopulation: "General population samples",
    countryScope: "Multi-country",
    sampleSize: 36533,
    prevalence: 0.924,
    ciLower: null,
    ciUpper: null,
    measurementDetails: "Arithmetic complement of the 7.6% general-population estimate.",
    limitations: "Derived; inherits the limitations of the pooled 7.6%.",
    primary: true,
    derived: "100% − 7.6%",
  }),
];

const DEJA_VU_EVIDENCE: EvidenceEstimate[] = [
  e({
    id: "ev-dejavu-ever",
    sourceId: "src-deja-vu-2024",
    bucket: "ever",
    bucketLabel: "Ever experienced déjà vu",
    studyPopulation: "Healthy individuals (systematic review, 46 studies)",
    countryScope: "Multi-country",
    sampleSize: null,
    prevalence: 0.74,
    ciLower: 0.67,
    ciUpper: 0.79,
    measurementDetails:
      "Estimated occurrence of non-ictal déjà vu in healthy individuals.",
    limitations:
      "Self-report based; 'déjà vu' is used inconsistently across studies and surveys.",
    primary: true,
  }),
  e({
    id: "ev-dejavu-never",
    sourceId: "src-deja-vu-2024",
    bucket: "never",
    bucketLabel: "Never experienced déjà vu",
    studyPopulation: "Healthy individuals",
    countryScope: "Multi-country",
    sampleSize: null,
    prevalence: 0.26,
    ciLower: 0.21,
    ciUpper: 0.33,
    measurementDetails: "Arithmetic complement of the 74% estimate.",
    limitations: "Derived; inherits the limitations of the 74% estimate.",
    primary: true,
    derived: "100% − 74%",
  }),
];

const SYNESTHESIA_EVIDENCE: EvidenceEstimate[] = [
  e({
    id: "ev-syn-confirmed",
    sourceId: "src-synesthesia-carmichael-2015",
    bucket: "confirmed",
    bucketLabel: "Grapheme–colour synesthesia confirmed by consistency testing",
    studyPopulation: "2,847 participants screened with a standardised battery",
    countryScope: "Multi-country online sample",
    sampleSize: 2847,
    prevalence: 0.012,
    ciLower: null,
    ciUpper: null,
    measurementDetails:
      "Prevalence among participants assessed with a consistency-based test battery, not self-report.",
    limitations:
      "Refers to *test-confirmed* cases. Self-reported experience is considerably more common than 1.2%, so a yes/no answer here is a screening signal, never an identification.",
    primary: true,
  }),
];

const COLOUR_VISION_EVIDENCE: EvidenceEstimate[] = [
  e({
    id: "ev-cvd-children",
    sourceId: "src-colour-vision-2025",
    bucket: "diagnosed",
    bucketLabel: "Colour vision deficiency — children and adolescents",
    studyPopulation: "Children and adolescents (56 studies, 21 countries)",
    countryScope: "21 countries",
    sampleSize: 1703619,
    prevalence: 0.0259,
    ciLower: null,
    ciUpper: null,
    measurementDetails:
      "Pooled prevalence from studies using clinical screening tests, not self-report.",
    limitations:
      "The pooled population is under 18; prevalence differs by sex and by test method, and the review reports substantial heterogeneity. Self-reported diagnosis is not the same measurement.",
    primary: true,
  }),
];

export const QUESTIONS: Question[] = [
  {
    id: "q-handedness",
    shortLabel: "Writing hand",
    questionText: "Which hand do you naturally use for writing?",
    scientificDefinition:
      "Self-reported preferred writing hand, used as a single-item proxy for handedness direction. Writing hand is the most commonly collected handedness item, but it is not equivalent to a full hand-dominance inventory.",
    category: "lateralisation",
    categoryLabel: "Lateralisation",
    helperText:
      "Answer for the hand you would use without thinking about it — not the hand you were taught to use.",
    measurementMethod: "self-report",
    answerType: "single-choice",
    options: [
      {
        value: "left",
        label: "Left hand",
        researchBucket: "left",
        researchNote:
          "Compared with the pooled left-handedness estimate (10.6%).",
      },
      {
        value: "right",
        label: "Right hand",
        researchBucket: "right",
      },
      {
        value: "mixed",
        label: "Either, about equally",
        description: "No reliable preference, or you switch depending on the task",
        researchBucket: "non-right",
        researchNote:
          "Mixed-handedness is folded into the broader 'non-right-handed' classification (18.1%), which is a bundle rather than a single behaviour.",
      },
    ],
    evidenceGrade: "A",
    approvalStatus: "approved",
    approvalNotes:
      "Meta-analysis of population studies; single well-defined item. Approved for the core set.",
    selfReportReliability: "moderate-to-high",
    interactiveTestRequired: false,
    limitations: [
      "Writing hand is one narrow dimension of hand dominance.",
      "Reported estimates shift with classification strictness (9.3% vs 10.6% vs 18.1%).",
      "Cultural pressure to use the right hand can suppress self-reported left-handedness.",
    ],
    version: 1,
    lastVerified: "2026-11-20",
    inCoreSet: true,
    evidence: HANDEDNESS_EVIDENCE,
  },
  {
    id: "q-lucid-dreaming",
    shortLabel: "Lucid dreaming",
    questionText:
      "Have you ever realised you were dreaming while the dream was still happening?",
    scientificDefinition:
      "Self-reported lifetime occurrence of a lucid dream: a dream in which the sleeper recognises that they are dreaming. Frequency is measured separately because lifetime experience and recent frequency have different published base rates.",
    category: "sleep",
    categoryLabel: "Sleep & consciousness",
    helperText:
      "Realising mid-dream that it is a dream — not simply remembering a dream clearly.",
    measurementMethod: "self-report",
    answerType: "single-choice",
    options: [
      {
        value: "never",
        label: "Never",
        researchBucket: "never",
      },
      {
        value: "once_or_few",
        label: "Once or a few times",
        researchBucket: "ever",
      },
      {
        value: "monthly",
        label: "About once a month or more",
        researchBucket: "monthly",
      },
      {
        value: "weekly",
        label: "Most weeks",
        researchBucket: "monthly",
        researchNote:
          "Published estimates describe 'at least monthly'. Weekly-or-more is not pooled separately, so this answer is compared against the monthly figure.",
      },
    ],
    evidenceGrade: "A",
    approvalStatus: "approved",
    approvalNotes:
      "Quality-effects meta-analysis separating lifetime incidence from frequency. Approved with both figures displayed separately.",
    selfReportReliability: "moderate",
    interactiveTestRequired: false,
    limitations: [
      "Lifetime and frequency estimates come from different study pools.",
      "Samples interested in dreaming may over-report lucidity.",
      "Recall accuracy for dream experiences is imperfect.",
    ],
    version: 1,
    lastVerified: "2026-11-20",
    inCoreSet: true,
    evidence: LUCID_EVIDENCE,
  },
  {
    id: "q-deja-vu",
    shortLabel: "Déjà vu",
    questionText: "How often do you experience déjà vu?",
    scientificDefinition:
      "Self-reported frequency of non-ictal déjà vu — the transient sensation that a novel situation has been experienced before, in the absence of seizure activity.",
    category: "memory",
    categoryLabel: "Memory & cognition",
    helperText:
      "The brief, unmistakable feeling that a new situation has already happened to you.",
    measurementMethod: "self-report",
    answerType: "single-choice",
    options: [
      {
        value: "never",
        label: "Never, or almost never",
        researchBucket: "never",
      },
      {
        value: "rarely",
        label: "Rarely",
        description: "A few times a year or less",
        researchBucket: "ever",
      },
      {
        value: "occasionally",
        label: "Occasionally",
        description: "Roughly monthly",
        researchBucket: "ever",
      },
      {
        value: "often",
        label: "Often",
        description: "Weekly or more",
        researchBucket: "ever",
      },
    ],
    evidenceGrade: "A",
    approvalStatus: "approved",
    approvalNotes:
      "Included deliberately as a common-experience comparison. It is not presented as extraordinary, whatever the answer.",
    selfReportReliability: "moderate",
    interactiveTestRequired: false,
    limitations: [
      "Published estimates describe lifetime occurrence, not frequency bands.",
      "People use the phrase 'déjà vu' to mean different experiences.",
      "The 74% estimate comes from studies with heterogeneous measurement.",
    ],
    version: 1,
    lastVerified: "2026-11-20",
    inCoreSet: true,
    evidence: DEJA_VU_EVIDENCE,
  },
  {
    id: "q-sleep-paralysis",
    shortLabel: "Sleep paralysis",
    questionText:
      "Have you ever been temporarily unable to move or speak while falling asleep or waking up, despite being conscious?",
    scientificDefinition:
      "Self-reported lifetime occurrence of sleep paralysis: atonia persisting into or out of sleep with preserved consciousness, in the absence of another explanation. Frequency is measured separately from lifetime occurrence.",
    category: "sleep",
    categoryLabel: "Sleep & consciousness",
    helperText:
      "Awake in your mind, unable to move your body, usually for seconds to a couple of minutes.",
    measurementMethod: "self-report",
    answerType: "single-choice",
    options: [
      {
        value: "never",
        label: "Never",
        researchBucket: "never",
      },
      {
        value: "once",
        label: "Once",
        researchBucket: "ever",
        researchNote:
          "Published figures describe any lifetime occurrence, so frequency answers are compared against the 'ever' estimate.",
      },
      {
        value: "several",
        label: "A few times",
        researchBucket: "ever",
        researchNote:
          "Published figures describe any lifetime occurrence, not frequency.",
      },
      {
        value: "frequent",
        label: "Regularly",
        description: "Several times a year or more",
        researchBucket: "ever",
        researchNote:
          "Recurrent sleep paralysis is studied as a distinct phenomenon; the published estimate shown here is for any lifetime occurrence.",
      },
    ],
    evidenceGrade: "B",
    approvalStatus: "conditional",
    approvalNotes:
      "Approved conditionally: prevalence depends heavily on the population studied, so every population-specific figure must be shown with its sample described. Figures are never merged.",
    selfReportReliability: "moderate",
    interactiveTestRequired: false,
    limitations: [
      "General population (7.6%), student (28.3%) and clinical (31.9%) samples differ enormously.",
      "A 2024 meta-analysis pools those populations to 30% with very high heterogeneity.",
      "Self-report cannot confirm the physiological event.",
    ],
    version: 1,
    lastVerified: "2026-11-20",
    inCoreSet: true,
    evidence: SLEEP_PARALYSIS_EVIDENCE,
  },
  {
    id: "q-grapheme-colour",
    shortLabel: "Letter → colour",
    questionText:
      "Do letters or numbers have colours for you — consistently, the same colour every time you see that character?",
    scientificDefinition:
      "Self-reported grapheme–colour synesthesia: a stable, automatic association between a written character and a specific colour. Published prevalence refers to cases confirmed by consistency testing, which this question does not perform.",
    category: "perception",
    categoryLabel: "Perception",
    helperText:
      "Not a colour you associate with something, or a favourite colour — an involuntary colour that belongs to the character itself.",
    measurementMethod: "self-report-screening",
    answerType: "single-choice",
    options: [
      {
        value: "no",
        label: "No",
        researchBucket: null,
      },
      {
        value: "unsure",
        label: "Sort of, but not consistently",
        researchBucket: null,
        researchNote:
          "No published comparison: 'inconsistent' associations are not a category in the prevalence literature.",
      },
      {
        value: "yes",
        label: "Yes, clearly and consistently",
        researchBucket: "confirmed",
        researchNote:
          "This is a screening answer. The 1.2% figure refers to test-confirmed cases, so it is an upper bound for how rare a confirmed case would be, not a measurement of your answer.",
      },
    ],
    evidenceGrade: "B",
    approvalStatus: "conditional",
    approvalNotes:
      "Approved as a screening question only. The interface must state that self-report is not identification and that consistency testing is required. A dedicated interactive consistency test is a planned future module.",
    selfReportReliability: "low",
    interactiveTestRequired: false,
    limitations: [
      "Self-report substantially overestimates test-confirmed prevalence.",
      "The 1.2% estimate uses a consistency battery this question does not replicate.",
      "Synesthesia is not a diagnosis and this question cannot identify it.",
    ],
    version: 1,
    lastVerified: "2026-11-20",
    inCoreSet: true,
    evidence: SYNESTHESIA_EVIDENCE,
  },
  {
    id: "q-colour-vision",
    shortLabel: "Colour vision",
    questionText:
      "Have you been diagnosed with a colour vision deficiency, or do you find it hard to tell certain colours apart?",
    scientificDefinition:
      "Self-reported colour vision deficiency — a prior clinical diagnosis or a persistent difficulty distinguishing colours that others distinguish easily. Self-report is not a diagnosis and no screening test is performed here.",
    category: "vision",
    categoryLabel: "Vision",
    helperText:
      "This question is a self-report only. It does not diagnose anything — if you have not been tested, choose the middle option.",
    measurementMethod: "self-report",
    answerType: "single-choice",
    options: [
      {
        value: "no",
        label: "No",
        researchBucket: null,
      },
      {
        value: "unsure",
        label: "Not diagnosed, but I struggle with some colours",
        researchBucket: null,
        researchNote:
          "No published comparison: undiagnosed difficulty is not what the pooled estimate measures.",
      },
      {
        value: "diagnosed",
        label: "Yes, I have been diagnosed",
        researchBucket: "diagnosed",
        researchNote:
          "The published 2.59% figure comes from clinical screening in under-18s; self-reported adult diagnosis is not the same measurement.",
      },
    ],
    evidenceGrade: "B",
    approvalStatus: "conditional",
    approvalNotes:
      "Approved conditionally. The pooled population is children and adolescents, which must be stated wherever the figure appears. Self-report is never presented as a diagnosis.",
    selfReportReliability: "low",
    interactiveTestRequired: false,
    limitations: [
      "The pooled prevalence applies to children and adolescents, not adults.",
      "Prevalence differs substantially by sex and by test method.",
      "Self-reported diagnosis depends on access to testing.",
    ],
    version: 1,
    lastVerified: "2026-11-20",
    inCoreSet: true,
    evidence: COLOUR_VISION_EVIDENCE,
  },
  {
    id: "q-absolute-pitch",
    shortLabel: "Absolute pitch",
    questionText:
      "Can you identify or produce a musical note without any reference tone?",
    scientificDefinition:
      "Absolute pitch: the ability to identify a pitch class or produce a named pitch without an external reference. Phenotyping is inconsistent across the literature; this self-report item cannot measure it.",
    category: "perception",
    categoryLabel: "Perception",
    helperText: null,
    measurementMethod: "interactive-test",
    answerType: "single-choice",
    options: [
      {
        value: "yes",
        label: "Yes",
        researchBucket: null,
      },
      {
        value: "no",
        label: "No",
        researchBucket: null,
      },
    ],
    evidenceGrade: "C",
    approvalStatus: "hold",
    approvalNotes:
      "HELD. The systematic review of 160 studies finds no accepted gold-standard test and wide variation in thresholds and stimuli. A single yes/no self-report would produce a meaningless, unverifiable claim. Requires a controlled randomised-tone test with defined thresholds before it can be asked.",
    selfReportReliability: "low",
    interactiveTestRequired: true,
    limitations: [
      "No gold-standard phenotype across 160 studies.",
      "Self-report correlates poorly with tested ability.",
      "An interactive test needs controlled audio, randomised stimuli, no reference tone and defined thresholds.",
    ],
    version: 1,
    lastVerified: "2026-11-20",
    inCoreSet: false,
    evidence: [
      {
        id: "ev-ap-no-estimate",
        sourceId: "src-absolute-pitch-2024",
        bucket: "none",
        bucketLabel: "No usable pooled prevalence",
        studyPopulation: "143 studies reviewed for phenotype definitions",
        countryScope: "Multi-country",
        sampleSize: 23221,
        prevalence: null,
        ciLower: null,
        ciUpper: null,
        measurementDetails:
          "The review reports methodological heterogeneity rather than a single prevalence estimate.",
        limitations:
          "No prevalence figure is quoted by this product because the source does not support one.",
        primary: true,
      },
    ],
  },
];

export const QUESTION_BY_ID = new Map(QUESTIONS.map((q) => [q.id, q]));
