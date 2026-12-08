# Research Methodology

This document describes how a question earns the right to exist in the product, what the
registry records about it, and exactly which published figures are displayed — including
the gaps we could not fill honestly.

The executable version of everything here is `domain/research/questions.ts`,
`domain/research/sources.ts`, `domain/research/rejected-candidates.ts` and
`domain/research/registry.ts`. If this document and the code disagree, the code is wrong
or this file is stale — both are treated as defects.

---

## 1. The registry contract

Every candidate question must carry the following metadata before it can be considered:

| Field | Meaning |
| --- | --- |
| `id` | Stable identifier (`q-…`), never reused |
| `questionText` | The exact wording shown to respondents |
| `scientificDefinition` | The construct as the literature defines it, and how far the question's wording departs from it |
| `category` / `categoryLabel` | Grouping used on the methodology page and in results |
| `options[]` | Answer options, each with an optional `researchBucket` mapping and a `researchNote` |
| `measurementMethod` | `self-report`, `self-report-screening`, `interactive-test` |
| `evidence[]` | One entry per published estimate: bucket, population, country, sample size, prevalence, CI, measurement details, limitations, primary flag |
| `evidenceGrade` | A–D (see §2) |
| `approvalStatus` | `approved`, `conditional`, `hold`, `rejected` |
| `approvalNotes` | Why the decision was made, in plain language |
| `selfReportReliability` | `low`, `moderate`, `moderate-to-high` |
| `interactiveTestRequired` | Whether a controlled task is needed before the item can be asked |
| `limitations[]` | Shown verbatim in the result's evidence trail |
| `version`, `lastVerified` | Item version and the date the citation was last checked |
| `inCoreSet` | Whether it is served in the fixed question set |

Sources (`research_sources`) carry: id, title, authors, year, DOI, PMID, PMCID, journal,
URL, study type, verification status and notes.

### Answer → research bucket mapping

Answer options are not the same thing as research categories. Each option maps to a
`researchBucket`, and an option with `researchBucket: null` is deliberately **not compared
with any published figure** — the interface says "no published comparison" rather than
quietly folding it into a nearby category. Mapping decisions are recorded as
`researchNote` on the option, e.g. "either hand, about equally" → the broader
`non-right` classification (18.1%) which bundles mixed-handedness.

---

## 2. Evidence grades and approval rules

| Grade | Meaning | Best possible approval |
| --- | --- | --- |
| **A** | Multiple independent studies or a well-conducted meta-analysis; construct well defined; measurement close to the question's wording | `approved` |
| **B** | Systematic evidence with a real caveat: population mismatch, indirect measurement, or strong heterogeneity | `conditional` — the caveat must be disclosed next to the number |
| **C** | Construct plausible but not measurable by this instrument (self-report cannot support the claim, or no accepted phenotype exists) | `hold` — not asked |
| **D** | No coherent scientific construct, or a claim the instrument cannot support even in principle | `rejected` |

Approval is therefore a function of both grade and measurement quality:

- **A → eligible.** May enter the core set after wording review.
- **B → conditional.** May enter the core set **only** if the limitation is displayed
  wherever the figure is displayed.
- **C → hold.** Present in the registry for the audit trail, never served.
- **D → reject.** Not in the registry; listed on the methodology page with the reason.

Serving rule (enforced in `domain/research/registry.ts`): a question is served only when
`inCoreSet === true` **and** `approvalStatus ∈ {approved, conditional}` **and**
`evidenceGrade ∈ {A, B}`, and the admin console has not deactivated it. The API re-checks
this on every write, so a modified client cannot submit a held question.

---

## 3. Core question set `core-2026.1`

Six questions. Every answer is compared to published figures only where a matching
bucket exists.

### 3.1 Writing hand — `q-handedness` · Grade A · approved

- **Figures:** left-handed **10.6%** (pooled, 200+ samples, n = 2,077,298); strict
  classification **9.3%**; broad non-right-handed **18.1%**; right-handed **89.4%**
  (derived complement, labelled as derived).
- **Source:** Papadatou-Pastou et al., *Human handedness: A meta-analysis*,
  Psychological Bulletin, 2020.
- **Mapping:** "Left hand" → 10.6%; "Either, about equally" → 18.1% (bundle, disclosed);
  "Right hand" → 89.4%.
- **Limitations shown:** writing hand is one narrow dimension of hand dominance; the
  estimate moves with classification strictness; cultural pressure suppresses reported
  left-handedness.
- **Recorded gap:** the meta-analysis does not report a single CI for the pooled figure,
  so no interval is displayed rather than one being synthesised.

### 3.2 Lucid dreaming — `q-lucid-dreaming` · Grade A · approved

- **Figures:** ever experienced **55%** (95% CI 49–62%, 34 studies); at least monthly
  **23%** (95% CI 20–25%, 25 studies); never **45%** (derived).
- **Source:** Saunders, Roe, Smith & Clegg, *Lucid dreaming incidence: A quality effects
  meta-analysis of 50 years of research*, Consciousness and Cognition, 2016.
- **Mapping:** lifetime and frequency are kept apart. "Most weeks" is compared with the
  monthly figure and said so explicitly — there is no separate weekly pooled estimate.
- **Limitations shown:** lifetime and frequency pools differ; samples interested in
  dreaming may over-report; recall is imperfect.

### 3.3 Déjà vu — `q-deja-vu` · Grade A · approved (deliberate inclusion)

- **Figure:** ever experienced **74%** (95% CI 67–79%, 46 studies); never **26%**
  (derived).
- **Source:** systematic review and meta-analysis, 2024.
- **Why it is here:** it is the product's honesty control. A common experience is asked
  and displayed as common; the result page never calls a 74% experience extraordinary.
- **Mapping:** all "ever" frequency answers map to the lifetime figure. Published evidence
  does not support frequency bands, so no band-specific claim is made.
- **Limitations shown:** lifetime ≠ frequency; the phrase means different things to
  different people; heterogeneous measurement.

### 3.4 Sleep paralysis — `q-sleep-paralysis` · Grade B · **conditional**

- **Figures, always separate:** general population **7.6%** (n = 36,533, 35 studies);
  university students **28.3%**; clinical/psychiatric samples **31.9%**; pooled
  cross-population estimate **30%** (95% CI 22–39%, 76 studies, 25 countries, n =
  167,133, very high heterogeneity); never (general population) **92.4%** (derived).
- **Sources:** Sharpless & Barber, *Sleep Medicine Reviews*, 2011 (DOI
  10.1016/j.smrv.2011.01.007); Hefnawy et al., 2024 (PMID 38425633).
- **Rule:** these figures are never merged into a single "human" prevalence. The 30%
  pooled figure is shown *with* its heterogeneity caveat, as a transparency note beside
  the general-population figure rather than as the headline.
- **Limitations shown:** populations differ enormously; the 2024 pooled estimate has very
  high heterogeneity; self-report cannot confirm the physiological event.

### 3.5 Grapheme → colour synesthesia — `q-grapheme-colour` · Grade B · **conditional**

- **Figure:** **1.2%** test-confirmed (n = 2,847 screened with a consistency battery).
- **Source:** validation study of 2,847 participants (Carmichael et al., 2015).
- **Crucial distinction:** the question is a **screening** item, not an identification.
  The 1.2% figure describes cases confirmed by consistency testing; a "yes" here is an
  upper bound on what a confirmed case might be, not a measurement of the respondent. The
  UI says this in the result card and in the evidence trail.
- **"Sort of, but not consistently"** maps to no published bucket — inconsistent colour
  associations are not a category in the prevalence literature.
- **Future work:** an interactive consistency test (repeated presentation of graphemes
  with timing pressure and consistency scoring) is specified but **not implemented**.
  Until it exists, this question stays conditional and is framed as screening only.

### 3.6 Colour vision deficiency — `q-colour-vision` · Grade B · **conditional**

- **Figure:** **2.59%** in children and adolescents (56 studies, 21 countries, n =
  1,703,619).
- **Source:** systematic review and meta-analysis, 2025.
- **Population caveat:** the pooled population is under-18s. The figure is displayed with
  that population named every time, because applying it to adults would be a claim the
  source does not make. Prevalence also differs substantially by sex and test method.
- **Mapping:** only "Yes, I have been diagnosed" maps to the figure; undiagnosed
  difficulty is not what the estimate measures and is shown without a comparison.

### 3.7 Absolute pitch — `q-absolute-pitch` · Grade C · **HELD (not asked)**

- No prevalence is quoted by the product. The systematic review of 160 studies (23,221
  participants) reports methodological heterogeneity, not a usable estimate.
- Self-report correlates poorly with tested ability; there is no accepted gold-standard
  phenotype, and thresholds and stimuli vary between studies.
- The question is registered with `interactiveTestRequired: true` and stays out of the
  served set until a controlled test exists: randomised tones, no reference tone, defined
  thresholds and a documented scoring rule.

---

## 4. Rejected and held candidates (audit trail)

Shown on `/methodology` and kept in `domain/research/rejected-candidates.ts`:

| Candidate | Decision | Reason |
| --- | --- | --- |
| "Do you have a photographic memory?" | Rejected (D) | No accepted operational definition; eidetic imagery is a narrow, separately defined phenomenon in children and is routinely conflated with it |
| "Are you an empath?" | Rejected (D) | Popular-culture label with no agreed construct; measures that claim to assess it do not converge with established empathy or interoception instruments |
| "Can you multitask better than most people?" | Rejected (C) | Measurable behaviour, but self-assessment is reliably inverted — heavier switchers rate themselves highest |
| "Do you have a perfect imagination?" | Rejected (D) | Unmeasurable phrase; aphantasia is a real, testable construct and is not the same thing |
| "Are you naturally more intelligent than others?" | Rejected (D) | Cannot be measured by self-report; would require a validated cognitive assessment and would still not support a rarity claim |
| "Can you identify a musical note without a reference?" | Held (C) | Genuine construct, no gold-standard phenotype across 160 studies — see §3.7 |

No question is removed from the registry because answers look unusual. Unusual answers
are data, not errors (see `docs/STATISTICAL_METHODS.md` §7).

---

## 5. Recorded gaps — what we could not verify

Kept deliberately visible rather than papered over. Source `verificationStatus` is
`identifier-verified` only where the DOI or PMID was confirmed; otherwise
`metadata-incomplete`.

| Source | Gap |
| --- | --- |
| Hefnawy et al. 2024 (sleep paralysis, 30%/CI 22–39%) | PMID recorded, no DOI and no journal title captured |
| Carmichael et al. 2015 (synesthesia, 1.2%) | Publication year and DOI not confirmed in the record |
| Absolute pitch review 2024 (160 studies) | Publication year and DOI not confirmed |
| Colour vision meta-analysis 2025 (2.59%) | DOI not captured |
| Déjà vu meta-analysis 2024 (74%, CI 67–79%) | DOI not captured |
| Papadatou-Pastou et al. 2020 (handedness) | No pooled confidence interval reported in the source |

Because of these gaps the app never renders a DOI it does not have: sources with a DOI
link to `https://doi.org/…`, the others link to the recorded PubMed entry, and the
methodology page states that identifiers are incomplete. Filling these in is a
documentation task tracked in `docs/DEVELOPMENT_STATUS.md`.

---

## 6. Versioning

- The served set is versioned as `core-2026.1`. Changing the wording, options or the
  served membership of a question creates a new version.
- Sessions record the version they started on. A result is only compared with community
  data and with a challenge from the **same** version; differing versions produce no
  comparison, not an approximate one.
- `lastVerified` on each question records when a human last checked the citation, not when
  the code was last touched.
