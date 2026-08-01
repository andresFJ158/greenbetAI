-- Equipos
CREATE TABLE teams (
  id SERIAL PRIMARY KEY,
  api_id INTEGER UNIQUE NOT NULL,
  name VARCHAR(150) NOT NULL,
  short_name VARCHAR(10),
  logo_url TEXT,
  league_code VARCHAR(10) NOT NULL,
  country VARCHAR(50),
  -- Origen de la fila (ingesta): p.ej. 'football-datasets', 'fbref', 'api-football'
  data_source VARCHAR(32),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Partidos
CREATE TABLE matches (
  id SERIAL PRIMARY KEY,
  api_id INTEGER UNIQUE NOT NULL,
  home_team_id INTEGER REFERENCES teams(id),
  away_team_id INTEGER REFERENCES teams(id),
  league_code VARCHAR(10) NOT NULL,
  -- Etiqueta de temporada (ingesta): '2005-06', '2023-24', '2006', etc.
  season VARCHAR(20) NOT NULL,
  match_date TIMESTAMPTZ NOT NULL,
  status VARCHAR(20) DEFAULT 'SCHEDULED', -- SCHEDULED, LIVE, FINISHED, POSTPONED
  matchday INTEGER,
  venue VARCHAR(100),
  referee VARCHAR(120),
  -- Misma convención que teams.data_source
  data_source VARCHAR(32),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Estadísticas reales de partidos (se llena post-partido)
CREATE TABLE match_stats (
  id SERIAL PRIMARY KEY,
  match_id INTEGER UNIQUE REFERENCES matches(id),
  -- Resultado
  goals_home INTEGER,
  goals_away INTEGER,
  goals_ht_home INTEGER,  -- Half time
  goals_ht_away INTEGER,
  -- Goles esperados reales (de la API si disponible)
  xg_home DECIMAL(4,2),
  xg_away DECIMAL(4,2),
  -- Corners
  corners_home INTEGER,
  corners_away INTEGER,
  -- Tarjetas
  yellow_home INTEGER,
  yellow_away INTEGER,
  red_home INTEGER,
  red_away INTEGER,
  -- Posesión y tiros
  possession_home DECIMAL(4,1),
  possession_away DECIMAL(4,1),
  shots_home INTEGER,
  shots_away INTEGER,
  shots_on_target_home INTEGER,
  shots_on_target_away INTEGER,
  -- Faltas
  fouls_home INTEGER,
  fouls_away INTEGER,
  -- Fuera de juego
  offsides_home INTEGER,
  offsides_away INTEGER,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Features pre-calculadas por equipo para ML (se actualiza tras cada partido)
CREATE TABLE team_features (
  id SERIAL PRIMARY KEY,
  team_id INTEGER REFERENCES teams(id),
  calculated_at TIMESTAMPTZ NOT NULL,
  as_role VARCHAR(10) NOT NULL, -- 'home' o 'away'
  -- Forma reciente
  form_last5 VARCHAR(10),        -- ej: "WWDLW"
  form_score DECIMAL(4,2),       -- score ponderado 0-1
  -- xG
  xg_avg_last5 DECIMAL(4,2),
  xg_against_avg_last5 DECIMAL(4,2),
  -- Goles
  goals_scored_avg_last5 DECIMAL(4,2),
  goals_conceded_avg_last5 DECIMAL(4,2),
  -- Corners
  corners_for_avg_last5 DECIMAL(4,2),
  corners_against_avg_last5 DECIMAL(4,2),
  -- Tarjetas
  yellows_avg_last5 DECIMAL(4,2),
  -- Posesión y tiros
  possession_avg_last5 DECIMAL(4,2),
  shots_on_target_avg_last5 DECIMAL(4,2),
  -- BTTS y Over/Under histórico
  btts_rate_last10 DECIMAL(4,2),    -- porcentaje 0-1
  over25_rate_last10 DECIMAL(4,2),  -- porcentaje 0-1
  -- Lesionados (conteo, actualizado manualmente o por API)
  injured_count INTEGER DEFAULT 0,
  suspended_count INTEGER DEFAULT 0,
  UNIQUE(team_id, calculated_at, as_role)
);

-- Predicciones del modelo
CREATE TABLE predictions (
  id SERIAL PRIMARY KEY,
  match_id INTEGER UNIQUE REFERENCES matches(id),
  model_version VARCHAR(64) NOT NULL,
  generated_at TIMESTAMPTZ DEFAULT NOW(),
  -- xG predicho
  pred_xg_home DECIMAL(4,2),
  pred_xg_away DECIMAL(4,2),
  -- Corners predichos (rango)
  pred_corners_total_low INTEGER,
  pred_corners_total_high INTEGER,
  pred_corners_confidence DECIMAL(4,2),   -- 0-1
  -- Tarjetas predichas
  pred_yellows_total_low INTEGER,
  pred_yellows_total_high INTEGER,
  pred_yellows_confidence DECIMAL(4,2),
  -- Mercados
  prob_home_win DECIMAL(4,2),    -- 0-1
  prob_draw DECIMAL(4,2),
  prob_away_win DECIMAL(4,2),
  prob_btts DECIMAL(4,2),
  prob_over25 DECIMAL(4,2),
  prob_over35 DECIMAL(4,2),
  prob_over95_corners DECIMAL(4,2),
  prob_over25_yellows DECIMAL(4,2),
  -- Confianza global del modelo para este partido
  overall_confidence DECIMAL(4,2),
  -- Texto resumen generado por IA (Claude)
  ai_summary TEXT,
  ai_summary_generated_at TIMESTAMPTZ,
  -- Estado de publicación
  is_published BOOLEAN DEFAULT FALSE,
  published_at TIMESTAMPTZ
);

-- Logs de error del modelo (para feedback y reentrenamiento)
CREATE TABLE model_logs (
  id SERIAL PRIMARY KEY,
  prediction_id INTEGER REFERENCES predictions(id),
  match_id INTEGER REFERENCES matches(id),
  model_version VARCHAR(64) NOT NULL,
  logged_at TIMESTAMPTZ DEFAULT NOW(),
  -- Errores por mercado (predicho - real)
  error_xg_home DECIMAL(4,2),
  error_xg_away DECIMAL(4,2),
  error_corners INTEGER,
  error_yellows INTEGER,
  -- Acierto en mercados binarios
  hit_home_win BOOLEAN,
  hit_draw BOOLEAN,
  hit_away_win BOOLEAN,
  hit_btts BOOLEAN,
  hit_over25 BOOLEAN,
  hit_over95_corners BOOLEAN,
  -- MAE global del partido
  mae_total DECIMAL(6,4)
);

-- Versiones del modelo
CREATE TABLE model_versions (
  id SERIAL PRIMARY KEY,
  version VARCHAR(64) UNIQUE NOT NULL,
  trained_at TIMESTAMPTZ DEFAULT NOW(),
  trained_by VARCHAR(100),
  matches_in_training INTEGER,
  -- Métricas de evaluación
  mae_xg DECIMAL(6,4),
  accuracy_1x2 DECIMAL(4,2),
  accuracy_btts DECIMAL(4,2),
  accuracy_over25 DECIMAL(4,2),
  accuracy_corners DECIMAL(4,2),
  brier_score_1x2 DECIMAL(6,4),
  notes TEXT,
  is_active BOOLEAN DEFAULT FALSE
);

-- Usuarios de la plataforma
CREATE TABLE users (
  id SERIAL PRIMARY KEY,
  username VARCHAR(50) UNIQUE NOT NULL,
  password_hash VARCHAR(200) NOT NULL,
  full_name VARCHAR(100),
  role VARCHAR(20) DEFAULT 'user',  -- 'user' o 'admin'
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  last_login TIMESTAMPTZ
);

-- Consultas típicas: ingesta por liga/temporada y filtrado por fuente
CREATE INDEX IF NOT EXISTS idx_matches_league_season ON matches(league_code, season);
CREATE INDEX IF NOT EXISTS idx_matches_data_source ON matches(data_source);
CREATE INDEX IF NOT EXISTS idx_teams_league_source ON teams(league_code, data_source);-- Tabla de Ligas
CREATE TABLE leagues (
    id SERIAL PRIMARY KEY,
    code VARCHAR(10) UNIQUE NOT NULL, -- ej: PL, PD, BL1
    name VARCHAR(100) NOT NULL,
    country VARCHAR(50),
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Insertar algunas ligas iniciales
INSERT INTO leagues (code, name, country) VALUES 
('PL', 'Premier League', 'England'),
('PD', 'La Liga', 'Spain'),
('BL1', 'Bundesliga', 'Germany'),
('SA', 'Serie A', 'Italy'),
('FL1', 'Ligue 1', 'France'),
('WC2006', 'World Cup 2006', 'International');
