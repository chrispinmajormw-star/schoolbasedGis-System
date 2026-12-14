-- Migration 009: where each unit cost comes from, so budget figures can be traced to real prices.
-- Run ONCE in the Supabase SQL Editor, after migration_008_gis_layers.sql. Safe to run twice.

BEGIN;

ALTER TABLE indicator_weights ADD COLUMN IF NOT EXISTS cost_source TEXT;   -- e.g. "Zomba DEO quote", "NGO price list 2026"
ALTER TABLE indicator_weights ADD COLUMN IF NOT EXISTS cost_date   DATE;   -- date of the price

COMMIT;
