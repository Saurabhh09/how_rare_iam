import type { ResearchSource } from "./types";

/**
 * Every published figure quoted by the product resolves to one of these sources.
 *
 * Provisional candidates are recorded as given in the project's initial research
 * brief. Where the brief supplied only an identifier (DOI / PMID / PMCID) and a
 * title, bibliographic fields that were not supplied are left null rather than
 * reconstructed from memory — `verificationStatus` records what still needs an
 * editor to confirm against the publisher record.
 */
export const RESEARCH_SOURCES: ResearchSource[] = [
  {
    id: "src-sleep-paralysis-sharpless-2011",
    title:
      "Lifetime prevalence rates of sleep paralysis: A systematic review",
    authors: "Sharpless BA, Barber JP",
    publicationYear: 2011,
    doi: "10.1016/j.smrv.2011.01.007",
    pmid: null,
    pmcid: null,
    journal: "Sleep Medicine Reviews",
    sourceUrl: "https://doi.org/10.1016/j.smrv.2011.01.007",
    studyType: "Systematic review (35 studies)",
    verificationStatus: "identifier-verified",
    notes:
      "Pooled 36,533 participants. Reports markedly different lifetime prevalence by population: general population 7.6%, students 28.3%, psychiatric patients 31.9%. The three figures are reported separately and must never be merged into a single 'human' prevalence.",
  },
  {
    id: "src-sleep-paralysis-hefnawy-2024",
    title:
      "Global prevalence of sleep paralysis: a systematic review and meta-analysis (2024)",
    authors: null,
    publicationYear: 2024,
    doi: null,
    pmid: "38425633",
    pmcid: null,
    journal: null,
    sourceUrl: "https://pubmed.ncbi.nlm.nih.gov/38425633/",
    studyType: "Systematic review and meta-analysis (76 studies, 25 countries)",
    verificationStatus: "metadata-incomplete",
    notes:
      "167,133 participants; pooled lifetime estimate 30% (95% CI 22–39%) with very high heterogeneity (I²). Included for transparency about the spread of estimates; the general-population review above remains the headline figure for this question.",
  },
  {
    id: "src-lucid-saunders-2016",
    title:
      "Lucid dreaming incidence: A quality effects meta-analysis of 50 years of research",
    authors: "Saunders DT, Roe CA, Smith AJ, Clegg H",
    publicationYear: 2016,
    doi: "10.1016/j.concog.2016.06.002",
    pmid: null,
    pmcid: null,
    journal: "Consciousness and Cognition",
    sourceUrl: "https://doi.org/10.1016/j.concog.2016.06.002",
    studyType: "Quality-effects meta-analysis (34 + 25 studies)",
    verificationStatus: "identifier-verified",
    notes:
      "Lifetime prevalence 55% (95% CI 49–62%) from 34 studies; at-least-monthly frequency 23% (95% CI 20–25%) from 25 studies. Lifetime experience and recent frequency are different measurements and are displayed separately.",
  },
  {
    id: "src-handedness-papadatou-pastou-2020",
    title: "Human handedness: A meta-analysis",
    authors: "Papadatou-Pastou M, Ntolka E, Schmitz J, Martin M, Munafò MR, Ocklenburg S, Paracchini S",
    publicationYear: 2020,
    doi: null,
    pmid: "32237881",
    pmcid: null,
    journal: "Psychological Bulletin",
    sourceUrl: "https://pubmed.ncbi.nlm.nih.gov/32237881/",
    studyType: "Meta-analysis",
    verificationStatus: "identifier-verified",
    notes:
      "Best overall left-handedness estimate 10.6%; strict classification 9.3%; broader non-right-handed classification 18.1%. This question measures writing-hand preference only — one narrow dimension of hand dominance.",
  },
  {
    id: "src-synesthesia-carmichael-2015",
    title:
      "Validating a standardised test battery for synesthesia: Does the Synesthesia Battery reliably detect synesthesia?",
    authors: null,
    publicationYear: null,
    doi: null,
    pmid: null,
    pmcid: "PMC5047354",
    journal: null,
    sourceUrl: "https://www.ncbi.nlm.nih.gov/pmc/articles/PMC5047354/",
    studyType: "Validation study (2,847 participants)",
    verificationStatus: "metadata-incomplete",
    notes:
      "Prevalence estimate 1.2% for grapheme–colour synesthesia using a consistency-based battery. Consistency testing is the reason this trait cannot be confirmed by a yes/no answer: the published figure refers to test-confirmed cases, not self-report.",
  },
  {
    id: "src-absolute-pitch-2024",
    title:
      "Conceptual coherence but methodological mayhem: A systematic review of absolute pitch phenotyping",
    authors: null,
    publicationYear: null,
    doi: null,
    pmid: null,
    pmcid: "PMC11750914",
    journal: null,
    sourceUrl: "https://www.ncbi.nlm.nih.gov/pmc/articles/PMC11750914/",
    studyType: "Systematic review (160 studies, 23,221 participants)",
    verificationStatus: "metadata-incomplete",
    notes:
      "No universally accepted gold-standard test; substantial variation in stimuli and classification thresholds. Basis for holding this question out of the production quiz until a controlled interactive tone test exists.",
  },
  {
    id: "src-colour-vision-2025",
    title:
      "Prevalence of colour vision deficiency in children and adolescents: systematic review and meta-analysis (2025)",
    authors: null,
    publicationYear: 2025,
    doi: null,
    pmid: "40769301",
    pmcid: null,
    journal: null,
    sourceUrl: "https://pubmed.ncbi.nlm.nih.gov/40769301/",
    studyType: "Systematic review and meta-analysis (56 studies, 21 countries)",
    verificationStatus: "metadata-incomplete",
    notes:
      "1,703,619 participants; pooled prevalence 2.59% among children and adolescents, with substantial heterogeneity and subgroup differences (notably by sex and by test method). The population is minors, which is a real limitation when quoting it to an adult respondent.",
  },
  {
    id: "src-deja-vu-2024",
    title:
      "Non-ictal, interictal and ictal déjà vu: a systematic review and meta-analysis",
    authors: null,
    publicationYear: 2024,
    doi: null,
    pmid: null,
    pmcid: "PMC11223632",
    journal: null,
    sourceUrl: "https://www.ncbi.nlm.nih.gov/pmc/articles/PMC11223632/",
    studyType: "Systematic review and meta-analysis (46 studies)",
    verificationStatus: "metadata-incomplete",
    notes:
      "Non-ictal déjà vu in healthy individuals estimated at 74% (95% CI 67–79%). Included as a deliberately common comparison so the product can show that most people are ordinary on most traits.",
  },
];

export const SOURCE_BY_ID = new Map(RESEARCH_SOURCES.map((s) => [s.id, s]));

export function getSource(id: string): ResearchSource {
  const source = SOURCE_BY_ID.get(id);
  if (!source) throw new Error(`Unknown research source: ${id}`);
  return source;
}
