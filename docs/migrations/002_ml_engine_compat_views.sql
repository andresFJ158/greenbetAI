-- Vistas de compatibilidad para ml-engine/pipeline.py
-- El pipeline lee de data_norm.fixtures y data_norm.fixture_team_statistics.
-- Estas vistas crean ese "schema virtual" mapeando las tablas canónicas del schema.sql.
--
-- Ejecutar una vez:
--   psql "$DATABASE_URL_SYNC" -f docs/migrations/002_ml_engine_compat_views.sql

BEGIN;

CREATE SCHEMA IF NOT EXISTS data_norm;

-- Vista 1: data_norm.fixtures
-- Mapea public.matches al formato que espera pipeline.py
CREATE OR REPLACE VIEW data_norm.fixtures AS
SELECT
    m.id,
    m.home_team_id,
    m.away_team_id,
    m.match_date                        AS starting_at,
    m.league_code,
    m.season,
    m.status,
    m.matchday,
    m.venue,
    m.data_source,
    -- Columnas de resultado (joins embebidos para no romper la query de pipeline.py)
    ms.goals_home,
    ms.goals_away,
    ms.goals_ht_home,
    ms.goals_ht_away
FROM public.matches m
LEFT JOIN public.match_stats ms ON ms.match_id = m.id;

-- Vista 2: data_norm.fixture_team_statistics
-- Desdobla match_stats en una fila por equipo por partido
-- (mismo patrón que pipeline.py: JOIN home_team_id / away_team_id)
CREATE OR REPLACE VIEW data_norm.fixture_team_statistics AS
-- Lado local
SELECT
    m.id          AS fixture_id,
    m.home_team_id AS team_id,
    ms.xg_home                      AS expected_goals,
    ms.possession_home              AS possession_percentage,
    ms.shots_on_target_home         AS shots_on_target,
    ms.corners_home                 AS corners,
    ms.shots_home                   AS shots,
    ms.yellow_home                  AS yellow_cards,
    ms.red_home                     AS red_cards,
    ms.fouls_home                   AS fouls,
    ms.offsides_home                AS offsides,
    'home'::text                    AS side
FROM public.matches m
JOIN public.match_stats ms ON ms.match_id = m.id

UNION ALL

-- Lado visitante
SELECT
    m.id          AS fixture_id,
    m.away_team_id AS team_id,
    ms.xg_away                      AS expected_goals,
    ms.possession_away              AS possession_percentage,
    ms.shots_on_target_away         AS shots_on_target,
    ms.corners_away                 AS corners,
    ms.shots_away                   AS shots,
    ms.yellow_away                  AS yellow_cards,
    ms.red_away                     AS red_cards,
    ms.fouls_away                   AS fouls,
    ms.offsides_away                AS offsides,
    'away'::text                    AS side
FROM public.matches m
JOIN public.match_stats ms ON ms.match_id = m.id;

COMMIT;
