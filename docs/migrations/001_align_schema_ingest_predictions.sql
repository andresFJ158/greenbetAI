-- Alinear BD existente con docs/schema.sql (ingesta football-datasets / FBref + predicciones).
-- Ejecutar una vez contra la base ya creada, p. ej.:
--   psql "$DATABASE_URL_SYNC" -f docs/migrations/001_align_schema_ingest_predictions.sql

BEGIN;

ALTER TABLE teams
  ADD COLUMN IF NOT EXISTS data_source VARCHAR(32);
ALTER TABLE teams
  ALTER COLUMN name TYPE VARCHAR(150);

ALTER TABLE matches
  ADD COLUMN IF NOT EXISTS data_source VARCHAR(32);
ALTER TABLE matches
  ALTER COLUMN season TYPE VARCHAR(20);
ALTER TABLE matches
  ALTER COLUMN referee TYPE VARCHAR(120);

ALTER TABLE predictions
  ALTER COLUMN model_version TYPE VARCHAR(64);

ALTER TABLE model_logs
  ALTER COLUMN model_version TYPE VARCHAR(64);

ALTER TABLE model_versions
  ALTER COLUMN version TYPE VARCHAR(64);

ALTER TABLE model_versions
  ADD COLUMN IF NOT EXISTS accuracy_corners DECIMAL(4,2);
ALTER TABLE model_versions
  ADD COLUMN IF NOT EXISTS brier_score_1x2 DECIMAL(6,4);

CREATE INDEX IF NOT EXISTS idx_matches_league_season ON matches(league_code, season);
CREATE INDEX IF NOT EXISTS idx_matches_data_source ON matches(data_source);
CREATE INDEX IF NOT EXISTS idx_teams_league_source ON teams(league_code, data_source);

COMMIT;
