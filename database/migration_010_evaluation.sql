-- Migration 010: evaluation of SafeCom with its users (feedback questionnaire and usage of each part of the app).
-- Run ONCE in the Supabase SQL Editor, after migration_009_cost_sources.sql. Safe to run twice.

BEGIN;

-- Questionnaire answers: System Usability Scale (10 items) and decision-usefulness items, each scored 1-5
CREATE TABLE IF NOT EXISTS feedback (
  id          SERIAL PRIMARY KEY,
  user_id     UUID,                 -- signed-in user, if any
  user_role   TEXT,                 -- admin / manager / guest (account role)
  respondent  TEXT,                 -- what the person says they are: district council, facility staff ...
  district    TEXT,
  sus         SMALLINT[] NOT NULL,  -- 10 answers, 1 = strongly disagree ... 5 = strongly agree
  sus_score   NUMERIC NOT NULL,     -- 0-100
  usefulness  JSONB NOT NULL DEFAULT '{}',   -- { "u1": 1-5, ... }
  most_useful TEXT,
  improve     TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Which parts of SafeCom are opened (page or tab), by whom (role) and when. Nothing typed is recorded.
CREATE TABLE IF NOT EXISTS usage_events (
  id         BIGSERIAL PRIMARY KEY,
  user_id    UUID,
  user_role  TEXT NOT NULL DEFAULT 'guest',
  event      TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS usage_events_time_idx ON usage_events (created_at);

ALTER TABLE feedback     ENABLE ROW LEVEL SECURITY;
ALTER TABLE usage_events ENABLE ROW LEVEL SECURITY;

COMMIT;
