# Database Schema

Two adapters implement the same contract (`lib/store/types.ts`):

- **SQLite** (`lib/store/sqlite.ts`, schema in `lib/store/sqlite-schema.ts`) — default for
  local development, file at `.data/hrai.db`, WAL mode, foreign keys on.
- **Postgres/Supabase** (`lib/store/supabase.ts`, schema in
  `database/migrations/0001_init.sql`) — used when `DATA_ADAPTER=supabase`.

The Postgres migration is a column-for-column mirror of the SQLite schema, so switching
adapters cannot change a statistic. Types differ only where the engines differ (`TEXT` →
`jsonb` for `answer_options` / `event_properties`, `TEXT` timestamps → `timestamptz`,
autoincrement integers → identity columns).

---

## Tables

### `meta`
| Column | Type | Notes |
| --- | --- | --- |
| `key` | text PK | e.g. schema/seed markers |
| `value` | text not null | |

### `research_sources`
| Column | Type | Notes |
| --- | --- | --- |
| `id` | text PK | `src-…`, stable |
| `title`, `authors`, `journal` | text | |
| `publication_year` | integer | 1800–2100 check (Postgres); may be null when unverified |
| `doi`, `pmid`, `pmcid` | text | nullable — gaps are recorded, never invented |
| `source_url` | text | DOI link or PubMed entry |
| `study_type` | text not null | "meta-analysis", "systematic review (76 studies)", … |
| `notes` | text not null default '' | methodology caveats, population splits |
| `verification_status` | text | `identifier-verified` / `metadata-incomplete` (registry values); `verified` / `unverified` / `superseded` also permitted for manual entries |
| `created_by`, `created_at`, `updated_at` | | `updated_at` maintained by trigger (Postgres) |

### `questions`
| Column | Type | Notes |
| --- | --- | --- |
| `id` | text PK | `q-…` |
| `question_text` | text not null | exact wording shown |
| `scientific_definition` | text not null | construct + how far wording departs from it |
| `category` | text not null | |
| `answer_type` | text not null default `single-choice` | |
| `answer_options` | jsonb (SQLite: text JSON) | options with `researchBucket` / `researchNote` |
| `measurement_method` | text not null | `self-report`, `self-report-screening`, `interactive-test` |
| `evidence_grade` | text not null | check A/B/C/D |
| `approval_status` | text not null | check `approved` / `conditional` / `hold` / `rejected` |
| `active` | boolean default true | admin activation switch |
| `version` | integer default 1 | > 0 |
| `in_core_set` | boolean default false | served in `core-2026.1` |
| `source`, `created_by`, timestamps | | provenance |

Index `idx_questions_serving (in_core_set, approval_status, active)`.

### `question_evidence`
| Column | Type | Notes |
| --- | --- | --- |
| `id` | text PK | `ev-…` |
| `question_id` | text → `questions(id)` ON DELETE CASCADE | |
| `research_source_id` | text → `research_sources(id)` ON DELETE RESTRICT | a cited figure cannot be orphaned |
| `bucket` / `bucket_label` | text | maps answer options to published categories |
| `study_population`, `country` | text | **always displayed with the figure** |
| `sample_size` | integer ≥ 0 | |
| `prevalence_estimate` | double 0–1 | null = the source does not support a figure |
| `confidence_interval_lower/upper` | double 0–1 | ordered check in Postgres |
| `measurement_details`, `limitations` | text | shown verbatim in the evidence trail |
| `is_primary` | boolean | which estimate the headline uses |
| `created_at` | | |

Constraints: `evidence_prevalence_needs_sample` (a prevalence with no sample size is
rejected), `evidence_interval_ordered`.

### `quiz_sessions`
| Column | Type | Notes |
| --- | --- | --- |
| `id` | uuid PK | |
| `token_hash` | text **unique** | SHA-256 of the cookie token; the token itself is never stored |
| `public_id` | text unique | 16–32 lowercase alphanumerics; the shareable result id |
| `combination_key` | text | hash of the exact answer pattern (the pattern is never stored) |
| `question_set_version` | text not null | `core-2026.1` |
| `started_at`, `completed_at` | timestamptz | completion = eligibility for statistics |
| `consent_version` | text not null | which privacy notice was accepted |
| `data_origin` | text check `demo`/`live` | cohort partition |
| `challenge_token` | text | set when the session came from a challenge link |
| `created_at` | | |

Indexes: `(question_set_version, data_origin, combination_key)` and
`(question_set_version, data_origin, completed_at)`.

### `responses`
| Column | Type | Notes |
| --- | --- | --- |
| `id` | identity PK | |
| `session_id` | uuid → `quiz_sessions(id)` ON DELETE CASCADE | |
| `question_id` | text not null | |
| `question_version` | integer > 0 | which wording was answered |
| `answer_value` | text not null | validated against the registry before insert |
| `answered_at` | timestamptz | |
| unique `(session_id, question_id)` | | one answer per question per session — re-answering updates |

Index `idx_responses_question (question_id)`.

### `community_statistics`
Materialised aggregates (recalculated on demand from the admin console, cached in-process
for 30 s).

| Column | Notes |
| --- | --- |
| `question_id`, `answer_value` | the cell |
| `cohort_definition` | e.g. `completed:core-2026.1` |
| `data_origin` | `demo` / `live` |
| `matching_count`, `eligible_count` | check `matching ≤ eligible` |
| `observed_percentage` | 0–1 |
| `confidence_interval_lower/upper` | |
| `interval_method` | `wilson` / `rule-of-three` / `rule-of-three-complement` |
| `data_version`, `calculated_at` | |

Unique `(question_id, answer_value, cohort_definition, data_origin, data_version)`.

### `combination_statistics`
| Column | Notes |
| --- | --- |
| `question_set_version`, `combination_hash` | exact pattern identity (hash only) |
| `data_origin` | cohort |
| `matching_count`, `eligible_count` | check `matching ≤ eligible` |
| `observed_percentage`, `confidence_interval_lower/upper` | nullable while insufficient |
| `calculated_at` | |

Index `(question_set_version, data_origin, combination_hash)`.

### `challenges`
| Column | Notes |
| --- | --- |
| `token` | PK, random |
| `originating_public_id` | the inviter's result id (never their answers) |
| `compatible_question_set_version` | comparison guard |
| `data_origin` | cohort |
| `created_at`, `expires_at` | links expire after 30 days |

### `analytics_events`
| Column | Notes |
| --- | --- |
| `id` | identity PK |
| `anonymous_session_id` | nullable link to the quiz session; no IP, no user agent, no device id |
| `event_name` | restricted to the allow-list in `lib/analytics/server.ts` |
| `event_properties` | jsonb, small and explicit |
| `data_origin` | cohort |
| `created_at` | |

Index `(event_name, data_origin)`.

---

## Row-level security (Postgres)

RLS is enabled on **every** table. The server uses the service-role key, which bypasses
RLS and never reaches the browser. For the `anon` / `authenticated` roles:

| Table | Policy |
| --- | --- |
| `research_sources` | read where `verification_status <> 'superseded'` |
| `questions` | read where `approval_status ∈ (approved, conditional)` and `active` |
| `question_evidence` | read all (it is published reference data) |
| `community_statistics` | read where `eligible_count >= 100` (suppression enforced in the database as well as the app) |
| `combination_statistics` | read where `eligible_count >= 200` |
| `quiz_sessions`, `responses`, `challenges`, `analytics_events`, `meta` | **no policies at all** — RLS denies every anonymous request |

Verified behaviour: `/api/stats` exposes aggregates only, and the admin routes redirect
without a valid signed admin cookie (`tests/e2e/journey.spec.ts`).

## Lifecycle

- **Create:** `POST /api/session` inserts a session with a hashed token and the consent
  version.
- **Save:** `PATCH /api/session/answers` upserts one row per answered question in a
  transaction.
- **Complete:** `POST /api/session/complete` sets `completed_at`, `public_id` and the
  combination hash with `COALESCE`, so a repeat call returns the existing ids and changes
  nothing.
- **Read:** `/results/[id]` loads the session by `public_id`, computes stats from
  `responses`, and never exposes the session id or token hash.
- **Delete:** challenge and result rows can be removed by an operator; deleting a session
  cascades to its responses. Nothing is auto-deleted for being unusual.
