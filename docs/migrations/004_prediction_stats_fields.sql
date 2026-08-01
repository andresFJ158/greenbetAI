-- Migration to add statistical prediction fields to predictions table
ALTER TABLE predictions ADD COLUMN IF NOT EXISTS pred_ht_home INTEGER;
ALTER TABLE predictions ADD COLUMN IF NOT EXISTS pred_ht_away INTEGER;
ALTER TABLE predictions ADD COLUMN IF NOT EXISTS pred_shots_home INTEGER;
ALTER TABLE predictions ADD COLUMN IF NOT EXISTS pred_shots_away INTEGER;
ALTER TABLE predictions ADD COLUMN IF NOT EXISTS pred_shots_on_target_home INTEGER;
ALTER TABLE predictions ADD COLUMN IF NOT EXISTS pred_shots_on_target_away INTEGER;
