/**
 * Local SQLite schema (development / self-hosted adapter).
 * Mirrors database/migrations/0001_init.sql (Supabase/Postgres) column for column
 * so that the two adapters implement identical semantics.
 */
export const SQLITE_SCHEMA = /* sql */ `
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS research_sources (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  authors TEXT,
  publication_year INTEGER,
  doi TEXT,
  pmid TEXT,
  pmcid TEXT,
  journal TEXT,
  source_url TEXT,
  study_type TEXT NOT NULL,
  notes TEXT NOT NULL DEFAULT '',
  verification_status TEXT NOT NULL DEFAULT 'unverified',
  created_by TEXT NOT NULL DEFAULT 'registry',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS questions (
  id TEXT PRIMARY KEY,
  question_text TEXT NOT NULL,
  scientific_definition TEXT NOT NULL,
  category TEXT NOT NULL,
  answer_type TEXT NOT NULL DEFAULT 'single-choice',
  answer_options TEXT NOT NULL DEFAULT '[]',
  measurement_method TEXT NOT NULL,
  evidence_grade TEXT NOT NULL,
  approval_status TEXT NOT NULL,
  active INTEGER NOT NULL DEFAULT 1,
  version INTEGER NOT NULL DEFAULT 1,
  in_core_set INTEGER NOT NULL DEFAULT 0,
  source TEXT NOT NULL DEFAULT 'registry',
  created_by TEXT NOT NULL DEFAULT 'registry',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS question_evidence (
  id TEXT PRIMARY KEY,
  question_id TEXT NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
  research_source_id TEXT NOT NULL REFERENCES research_sources(id) ON DELETE RESTRICT,
  bucket TEXT NOT NULL,
  bucket_label TEXT NOT NULL,
  study_population TEXT NOT NULL,
  country TEXT,
  sample_size INTEGER,
  prevalence_estimate REAL,
  confidence_interval_lower REAL,
  confidence_interval_upper REAL,
  measurement_details TEXT NOT NULL DEFAULT '',
  limitations TEXT NOT NULL DEFAULT '',
  is_primary INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS quiz_sessions (
  id TEXT PRIMARY KEY,
  token_hash TEXT NOT NULL UNIQUE,
  public_id TEXT UNIQUE,
  combination_key TEXT,
  question_set_version TEXT NOT NULL,
  started_at TEXT NOT NULL,
  completed_at TEXT,
  consent_version TEXT NOT NULL,
  data_origin TEXT NOT NULL CHECK (data_origin IN ('demo','live')),
  challenge_token TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sessions_combo
  ON quiz_sessions (question_set_version, data_origin, combination_key);
CREATE INDEX IF NOT EXISTS idx_sessions_completed
  ON quiz_sessions (question_set_version, data_origin, completed_at);

CREATE TABLE IF NOT EXISTS responses (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id TEXT NOT NULL REFERENCES quiz_sessions(id) ON DELETE CASCADE,
  question_id TEXT NOT NULL,
  question_version INTEGER NOT NULL,
  answer_value TEXT NOT NULL,
  answered_at TEXT NOT NULL,
  UNIQUE (session_id, question_id)
);
CREATE INDEX IF NOT EXISTS idx_responses_question ON responses (question_id);

CREATE TABLE IF NOT EXISTS community_statistics (
  id TEXT PRIMARY KEY,
  question_id TEXT NOT NULL,
  answer_value TEXT NOT NULL,
  cohort_definition TEXT NOT NULL,
  data_origin TEXT NOT NULL,
  matching_count INTEGER NOT NULL,
  eligible_count INTEGER NOT NULL,
  observed_percentage REAL NOT NULL,
  confidence_interval_lower REAL NOT NULL,
  confidence_interval_upper REAL NOT NULL,
  interval_method TEXT NOT NULL,
  data_version TEXT NOT NULL,
  calculated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS combination_statistics (
  id TEXT PRIMARY KEY,
  question_set_version TEXT NOT NULL,
  combination_hash TEXT NOT NULL,
  data_origin TEXT NOT NULL,
  matching_count INTEGER NOT NULL,
  eligible_count INTEGER NOT NULL,
  observed_percentage REAL,
  confidence_interval_lower REAL,
  confidence_interval_upper REAL,
  calculated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS challenges (
  token TEXT PRIMARY KEY,
  originating_public_id TEXT NOT NULL,
  compatible_question_set_version TEXT NOT NULL,
  data_origin TEXT NOT NULL,
  created_at TEXT NOT NULL,
  expires_at TEXT
);

CREATE TABLE IF NOT EXISTS analytics_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  anonymous_session_id TEXT,
  event_name TEXT NOT NULL,
  event_properties TEXT NOT NULL DEFAULT '{}',
  data_origin TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_events_name ON analytics_events (event_name, data_origin);
`;
