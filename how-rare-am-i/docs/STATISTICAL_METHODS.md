# Statistical Methods

Three kinds of number appear in this product and they are never mixed:

1. **Published research** — a fixed figure (and interval, if any) copied from a cited
   study, describing that study's population. It does not describe the respondent.
2. **Community statistics** — computed from responses to *this* quiz, on a named
   question-set version, in a named data origin. Descriptive of a self-selected sample.
3. **Exact-combination statistics** — computed from complete answer patterns actually
   observed. Never derived from the first two.

Implementation: `domain/rarity-engine/statistics.ts` (maths, pure) and
`domain/rarity-engine/engine.ts` (assembly, pure). Both are covered by
`tests/unit/statistics.test.ts` and `tests/unit/rarity-engine.test.ts`.

---

## 1. Observed percentage

```
share = matching / eligible
```

- `eligible` counts **responses that answered that question** among completed sessions of
  the same `question_set_version` and `data_origin`.
- A missing answer is **excluded**, never counted as a negative. Someone who skipped a
  question is not evidence that they do not have the trait, and the denominator for that
  question is simply smaller. (`SKIP`/`null` answers are rejected by validation, so
  "missing" only ever means "not answered yet".)
- The numerator and denominator always come from a single SQL aggregate over `responses`
  joined to completed sessions. No client-supplied counts are trusted.

## 2. Intervals

| Situation | Interval | Label shown |
| --- | --- | --- |
| 0 < matches < eligible | **Wilson score interval**, z = 1.959963984540054 (95%) | `95% CI` |
| 0 matches | **[0, 3/N]** — "rule of three", a one-sided 95% upper bound | "consistent with a rate below about x%" |
| all matches | **[1 − 3/N, 1]** — rule-of-three complement | as above |
| 0 eligible | no percentage, no interval at all | "not enough data" |

Wilson is preferred over the Wald interval because it behaves correctly at small n and
near 0/1. When counts are impossible (`count > eligible`, non-integers, negative values)
`assertCounts` throws — the code refuses to compute rather than returning a plausible
number. Tests assert these throws, including `wilsonInterval(1, 0)`.

**Zero matches are never reported as "0%".** With 2,400 respondents a zero-match cell
reports "no other respondent gave this answer — consistent with a rate below about 0.13%"
(3 / 2,400), and the UI labels it explicitly as a bound, not a measurement. This is a
statement about the data we have, not about the world.

## 3. Minimum-sample policy

Configurable via `STATS_MIN_OBSERVATIONS`, `STATS_DESCRIPTIVE_FROM`,
`STATS_COMBINATION_MIN` (defaults 100 / 500 / 200).

| Eligible n | Individual traits | Exact combinations |
| --- | --- | --- |
| below floor | `insufficient` — **no community percentage is shown at all** | `insufficient` — no combination figure |
| floor ≤ n < 500 | `cautious` — "small sample, a cautious description, not an established rate" | `cautious` |
| n ≥ 500 | `descriptive` — "descriptive comparison for this respondent cohort — not a population prevalence" | `descriptive` (floor 200) |

The exact wording of each state is in `SAMPLE_STATUS_COPY`. Suppression is a hard gate:
below the floor the component receives `community: null`, so there is nothing to render
even if a template tried.

## 4. Bands

Bands describe an observed share; they are **not a percentile of the population** and the
product never claims a "top X%" position.

| Band | Observed share | Basis |
| --- | --- | --- |
| Common | ≥ 40% | community share if available, otherwise the published estimate |
| Uncommon | ≥ 15% | as above |
| Distinctive | ≥ 5% | as above |
| Rare | ≥ 1% | as above |
| Very rare | < 1% | as above |
| Not established | no data / no comparable bucket | — |

`bandBasis` is carried in the data (`community` / `research` / `none`) so the interface can
say which kind of number produced the label. A trait with neither a community share nor a
mapped research bucket stays "Not established" — for example a "sort of, not consistently"
synesthesia answer, which has no published bucket.

## 5. Exact-combination statistics

The combination block answers one question: *how many completed respondents gave exactly
this answer pattern?*

- The client sends answers; the **server** builds `combinationKey` from the registry's
  fixed core question order, hashes it (SHA-256) and stores only the hash.
- A combination figure is produced only when **all** core questions are answered and the
  eligible sample (completed sessions with a combination hash on the same version and
  origin) reaches `COMBINATION_MIN`.
- `matching` counts sessions whose hash equals the respondent's — **including the
  respondent's own session**, because the denominator also includes it. The UI says
  "N of M completed responses share your exact answer pattern", which is literally true.
- Intervals follow §2 (Wilson, or rule of three when nothing matches).

**What is deliberately absent:** individual prevalences are never multiplied. If 15% are
left-handed and 23% dream lucidly monthly, the product will not claim 3.45% for the
combination — joint dependence is unknown and the number would be invented. When no
observation of the pattern exists, the interface shows the observed zero and the rule-of-
three bound, or shows nothing at all when the sample is too small.

## 6. Cohort separation

Every row carries `data_origin ∈ {demo, live}` and every statistic query takes `origin` as
an argument. Synthetic demo rows can never enter a live statistic, and a live deployment
setting `DATA_MODE=live` does not read demo rows at all (verified by
`tests/integration/store.test.ts`). Question-set version is a second, independent
partition: changing question wording creates a new version and old responses stop being
eligible.

Challenge comparisons add a third condition: both parties must be on the same
`compatible_question_set_version`. Different versions produce **no comparison**, with an
explanation — not an approximate one.

## 7. Data quality and duplicate handling

| Concern | Handling |
| --- | --- |
| Duplicate sessions | one session per cookie token; the token is random and stored only as a hash; `token_hash` is unique |
| Repeated completion | `completeSession` uses `COALESCE` so a second `POST /complete` returns the existing public id and cannot overwrite it (covered by an E2E test) |
| Invalid answers | Zod body validation, then registry validation: unknown question ids, held/rejected questions, unknown option values, and non-string values are all rejected with `422` |
| Rate limiting | per-IP, per-scope in-process buckets: session 12/min, answers 120/min, complete 10/min, challenge 8/min, analytics 90/min. `RATE_LIMIT_MULTIPLIER` exists for automated tests only and can only raise limits, never disable them |
| Anomaly monitoring | the admin console shows live counts, per-question distributions and data-quality notices (small cells, version splits, origin splits) |
| Unusual answers | **never deleted.** An unusual answer is data; the only rows removed are those explicitly removed by an operator, and completions are never auto-purged |
| Small-cell suppression | community cells under the sample floor are not published; `/api/stats` returns aggregate distributions only and no session identifiers |

## 8. What the numbers are not

- Not population prevalence. The community figures describe people who chose to take this
  quiz, which is a self-selected sample with its own interests and demographics.
- Not a diagnosis, score, or ranking. There is exactly one "rank" field, and it is a
  position within the answer distribution of a single question ("3rd rarest of 3 options
  with data"), not a global standing.
- Not comparable across question-set versions, and not comparable across data origins.
