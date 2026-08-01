-- Tabla de Ligas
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
