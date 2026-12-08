-- ---------------------------------------------------------------------------
-- How Rare Am I? — initial schema (Supabase / Postgres)
--
-- Mirrors lib/store/sqlite-schema.ts column for column so that the SQLite and
-- Supabase adapters implement identical semantics. Run against a fresh project:
--
--   supabase db push          (CLI, recommended)
--   psql "$DATABASE_URL" -f database/migrations/0001_init.sql
--
-- Security model: the browser never touches these tables. All reads and writes
-- go through Next.js server code using the service-role key. RLS is enabled on
-- every table with no permissive anonymous policy, so a leaked anon key still
-- cannot read sessions or responses. Only genuinely public aggregates are
-- exposed to the anon role, read-only.
-- ---------------------------------------------------------------------------

create extension if not exists "pgcrypto";

-- ------------------------------------------------------------------ helpers
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- --------------------------------------------------------------- meta
create table if not exists public.meta (
  key   text primary key,
  value text not null
);

-- ------------------------------------------------- research_sources
create table if not exists public.research_sources (
  id                  text primary key,
  title               text not null,
  authors             text,
  publication_year    integer check (publication_year is null or publication_year between 1800 and 2100),
  doi                 text,
  pmid                text,
  pmcid               text,
  journal             text,
  source_url          text,
  study_type          text not null,
  notes               text not null default '',
  verification_status text not null default 'unverified'
                      check (verification_status in
                             ('identifier-verified', 'metadata-incomplete', 'verified',
                              'unverified', 'superseded')),
  created_by          text not null default 'registry',
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

-- -------------------------------------------------------------- questions
create table if not exists public.questions (
  id                    text primary key,
  question_text         text not null,
  scientific_definition text not null,
  category              text not null,
  answer_type           text not null default 'single-choice',
  -- Serialised answer options, validated against the registry before write.
  answer_options        jsonb not null default '[]'::jsonb,
  measurement_method    text not null,
  evidence_grade        text not null check (evidence_grade in ('A', 'B', 'C', 'D')),
  approval_status       text not null
                        check (approval_status in ('approved', 'conditional', 'hold', 'rejected')),
  active                boolean not null default true,
  version               integer not null default 1 check (version > 0),
  in_core_set           boolean not null default false,
  source                text not null default 'registry',
  created_by            text not null default 'registry',
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);

create index if not exists idx_questions_serving
  on public.questions (in_core_set, approval_status, active);

-- -------------------------------------------------------- question_evidence
create table if not exists public.question_evidence (
  id                       text primary key,
  question_id              text not null references public.questions (id) on delete cascade,
  research_source_id       text not null references public.research_sources (id) on delete restrict,
  bucket                   text not null,
  bucket_label             text not null,
  study_population         text not null,
  country                  text,
  sample_size              integer check (sample_size is null or sample_size >= 0),
  prevalence_estimate      double precision
                           check (prevalence_estimate is null
                                  or (prevalence_estimate >= 0 and prevalence_estimate <= 1)),
  confidence_interval_lower double precision
                           check (confidence_interval_lower is null
                                  or (confidence_interval_lower >= 0 and confidence_interval_lower <= 1)),
  confidence_interval_upper double precision
                           check (confidence_interval_upper is null
                                  or (confidence_interval_upper >= 0 and confidence_interval_upper <= 1)),
  measurement_details      text not null default '',
  limitations              text not null default '',
  is_primary               boolean not null default false,
  created_at               timestamptz not null default now(),
  -- A published estimate without a sample size is not a usable prevalence claim.
  constraint evidence_prevalence_needs_sample
    check (prevalence_estimate is null or sample_size is not null),
  constraint evidence_interval_ordered
    check (confidence_interval_lower is null or confidence_interval_upper is null
           or confidence_interval_lower <= confidence_interval_upper)
);

create index if not exists idx_evidence_question
  on public.question_evidence (question_id, is_primary desc);

-- ---------------------------------------------------------- quiz_sessions
create table if not exists public.quiz_sessions (
  id                   uuid primary key default gen_random_uuid(),
  -- Only the SHA-256 hash of the cookie token is stored.
  token_hash           text not null unique,
  public_id            text unique,
  -- Hash of the exact answer pattern; the pattern itself is never stored.
  combination_key      text,
  question_set_version text not null,
  started_at           timestamptz not null default now(),
  completed_at         timestamptz,
  consent_version      text not null,
  data_origin          text not null check (data_origin in ('demo', 'live')),
  challenge_token      text,
  created_at           timestamptz not null default now(),
  constraint public_id_format check (public_id is null or public_id ~ '^[a-z0-9]{16,32}$')
);

create index if not exists idx_sessions_combo
  on public.quiz_sessions (question_set_version, data_origin, combination_key);
create index if not exists idx_sessions_completed
  on public.quiz_sessions (question_set_version, data_origin, completed_at);

-- --------------------------------------------------------------- responses
create table if not exists public.responses (
  id               bigint generated always as identity primary key,
  session_id       uuid not null references public.quiz_sessions (id) on delete cascade,
  question_id      text not null,
  question_version integer not null check (question_version > 0),
  answer_value     text not null,
  answered_at      timestamptz not null default now(),
  unique (session_id, question_id)
);

create index if not exists idx_responses_question on public.responses (question_id);

-- --------------------------------------------------- community_statistics
create table if not exists public.community_statistics (
  id                      text primary key,
  question_id             text not null,
  answer_value            text not null,
  cohort_definition       text not null,
  data_origin             text not null check (data_origin in ('demo', 'live')),
  matching_count          integer not null check (matching_count >= 0),
  eligible_count          integer not null check (eligible_count >= 0),
  observed_percentage     double precision not null
                          check (observed_percentage >= 0 and observed_percentage <= 1),
  confidence_interval_lower double precision not null,
  confidence_interval_upper double precision not null,
  interval_method         text not null,
  data_version            text not null,
  calculated_at           timestamptz not null default now(),
  constraint community_counts_consistent check (matching_count <= eligible_count)
);

create unique index if not exists uq_community_cell
  on public.community_statistics
     (question_id, answer_value, cohort_definition, data_origin, data_version);

-- ------------------------------------------------- combination_statistics
create table if not exists public.combination_statistics (
  id                      text primary key,
  question_set_version    text not null,
  combination_hash        text not null,
  data_origin             text not null check (data_origin in ('demo', 'live')),
  matching_count          integer not null check (matching_count >= 0),
  eligible_count          integer not null check (eligible_count >= 0),
  observed_percentage     double precision,
  confidence_interval_lower double precision,
  confidence_interval_upper double precision,
  calculated_at           timestamptz not null default now(),
  constraint combination_counts_consistent check (matching_count <= eligible_count)
);

create index if not exists idx_combination_lookup
  on public.combination_statistics (question_set_version, data_origin, combination_hash);

-- -------------------------------------------------------------- challenges
create table if not exists public.challenges (
  token                            text primary key,
  originating_public_id            text not null,
  compatible_question_set_version  text not null,
  data_origin                      text not null check (data_origin in ('demo', 'live')),
  created_at                       timestamptz not null default now(),
  expires_at                       timestamptz
);

-- --------------------------------------------------------- analytics_events
create table if not exists public.analytics_events (
  id                   bigint generated always as identity primary key,
  anonymous_session_id uuid,
  event_name           text not null,
  event_properties     jsonb not null default '{}'::jsonb,
  data_origin          text not null check (data_origin in ('demo', 'live')),
  created_at           timestamptz not null default now()
);

create index if not exists idx_events_name on public.analytics_events (event_name, data_origin);

-- ------------------------------------------------------------ updated_at
drop trigger if exists trg_sources_updated on public.research_sources;
create trigger trg_sources_updated
  before update on public.research_sources
  for each row execute function public.set_updated_at();

drop trigger if exists trg_questions_updated on public.questions;
create trigger trg_questions_updated
  before update on public.questions
  for each row execute function public.set_updated_at();

-- ------------------------------------------------------------------- RLS
-- Default deny everywhere. The server uses the service-role key, which bypasses
-- RLS by design and is never sent to the browser.
alter table public.meta                   enable row level security;
alter table public.research_sources       enable row level security;
alter table public.questions              enable row level security;
alter table public.question_evidence      enable row level security;
alter table public.quiz_sessions          enable row level security;
alter table public.responses              enable row level security;
alter table public.community_statistics   enable row level security;
alter table public.combination_statistics enable row level security;
alter table public.challenges             enable row level security;
alter table public.analytics_events       enable row level security;

-- Public, read-only reference data. No writes, no policies for insert/update.
drop policy if exists "public read sources" on public.research_sources;
create policy "public read sources"
  on public.research_sources for select
  to anon, authenticated
  using (verification_status <> 'superseded');

drop policy if exists "public read questions" on public.questions;
create policy "public read questions"
  on public.questions for select
  to anon, authenticated
  using (approval_status in ('approved', 'conditional') and active);

drop policy if exists "public read evidence" on public.question_evidence;
create policy "public read evidence"
  on public.question_evidence for select
  to anon, authenticated
  using (true);

-- Aggregates are already de-identified and small-cell suppressed at write time.
drop policy if exists "public read community statistics" on public.community_statistics;
create policy "public read community statistics"
  on public.community_statistics for select
  to anon, authenticated
  using (eligible_count >= 100);

drop policy if exists "public read combination statistics" on public.combination_statistics;
create policy "public read combination statistics"
  on public.combination_statistics for select
  to anon, authenticated
  using (eligible_count >= 200);

-- Deliberately no anon policies on quiz_sessions, responses, challenges or
-- analytics_events: without them RLS denies all access to those roles.
