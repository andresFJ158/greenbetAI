from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
from typing import Dict, Any, List
import datetime
import pickle
import pandas as pd
import numpy as np
import os

app = FastAPI(title="Greenbet AI - ML Engine API", version="2.0.0")

# Resolve paths relative to this script's directory so it works from any CWD
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
MODEL_PATH = os.path.join(BASE_DIR, "xgboost_advanced.pkl")
STATS_PATH = os.path.join(BASE_DIR, "latest_team_stats.csv")

model = None
if os.path.exists(MODEL_PATH):
    with open(MODEL_PATH, "rb") as f:
        model = pickle.load(f)

# Load the latest stats dictionary for fast inference lookup
latest_stats_df = pd.DataFrame()
if os.path.exists(STATS_PATH):
    latest_stats_df = pd.read_csv(STATS_PATH)

class PredictionRequest(BaseModel):
    fixture_id: int
    home_team_id: int
    away_team_id: int
    market: str = "1X2"
    bookmaker_odds: Dict[str, float] = {}

def safe_float(val, default):
    """Convert to float, replacing NaN/None with a default."""
    try:
        f = float(val)
        if np.isnan(f):
            return default
        return f
    except (TypeError, ValueError):
        return default

def get_team_features(team_id: int) -> dict:
    """Extract rolling features for a team from latest_team_stats.csv"""
    if latest_stats_df.empty:
        return None
    
    team_data = latest_stats_df[latest_stats_df['team_id'] == team_id]
    if team_data.empty:
        return None
    
    row = team_data.iloc[-1]
    return {
        'xg': safe_float(row.get('rolling_xg'), 1.0),
        'possession': safe_float(row.get('rolling_possession'), 50.0),
        'shots_on': safe_float(row.get('rolling_shots_on'), 3.5),
        'corners': safe_float(row.get('rolling_corners'), 4.0),
        'goals_scored': safe_float(row.get('rolling_goals_scored'), 1.2),
        'goals_conceded': safe_float(row.get('rolling_goals_conceded'), 1.2),
    }

# Default features for unknown teams
DEFAULT_FEATURES = {
    'xg': 1.0, 'possession': 50.0, 'shots_on': 3.5,
    'corners': 4.0, 'goals_scored': 1.2, 'goals_conceded': 1.2
}

def generate_smart_picks(model_probs_1x2, team_stats, bookmaker_odds):
    """
    Logica Quant para generar apuestas con Valor (EV+).
    """
    picks = []
    
    # Defaults in case the bookmaker didn't provide them
    if not bookmaker_odds:
       bookmaker_odds = {'1': 2.50, 'X': 3.10, '2': 2.50} 
    
    home_prob = model_probs_1x2.get('1', 0.33)
    draw_prob = model_probs_1x2.get('X', 0.33)
    away_prob = model_probs_1x2.get('2', 0.33)
    
    h_xg = team_stats['home']['xg']
    a_xg = team_stats['away']['xg']
    h_shots = team_stats['home']['shots_on']
    a_shots = team_stats['away']['shots_on']
    h_goals = team_stats['home']['goals_scored']
    a_goals = team_stats['away']['goals_scored']
    h_conceded = team_stats['home']['goals_conceded']
    a_conceded = team_stats['away']['goals_conceded']

    # 1. EVALUACIÓN DE VALUE EN 1X2 (Expected Value % > 5%)
    if '1' in bookmaker_odds:
        edge_home = (home_prob * bookmaker_odds['1']) - 1
        if edge_home >= 0.05 and home_prob > 0.40:
            picks.append({
                "market": "1X2", "selection": "1 (Home)", 
                "edge": round(float(edge_home), 3), "confidence": "Alta", 
                "reason": f"Valor detectado: Modelo da {home_prob*100:.1f}%, cuota exige {100/bookmaker_odds['1']:.1f}%"
            })
            
    if '2' in bookmaker_odds:
        edge_away = (away_prob * bookmaker_odds['2']) - 1
        if edge_away >= 0.05 and away_prob > 0.35:
             picks.append({
                 "market": "1X2", "selection": "2 (Away)", 
                 "edge": round(float(edge_away), 3), "confidence": "Media-Alta", 
                 "reason": f"Edge sólido para visitante: Damos {away_prob*100:.1f}%, mercado exige {100/bookmaker_odds['2']:.1f}%"
             })

    # 2. DETECCIÓN DE PARTIDOS ALTAMENTE IMPREDECIBLES (1X2 TRAMPA)
    is_coin_flip = max(home_prob, draw_prob, away_prob) < 0.40
    if is_coin_flip and picks:
        picks = [p for p in picks if p['market'] != "1X2"]

    # 3. OVER / UNDER GOALS (based on actual attacking output)
    total_expected_goals = h_xg + a_xg
    attack_power = h_goals + a_goals  # Average combined goals
    defensive_weakness = h_conceded + a_conceded
    
    if total_expected_goals >= 2.5 or (attack_power >= 2.5 and defensive_weakness >= 2.5):
        simulated_over_prob = min(0.75, 0.45 + (total_expected_goals - 2.0) * 0.1 + (attack_power - 2.0) * 0.05)
        odds_over = bookmaker_odds.get('over_2.5', 1.85)
        edge_over = (simulated_over_prob * odds_over) - 1
        if edge_over > 0.03:
            picks.append({
                "market": "Total Goals", "selection": "Over 2.5", 
                "edge": round(float(edge_over), 3), "confidence": "Alta", 
                "reason": f"Goles prom. combinados: {attack_power:.1f}, xG combinado: {total_expected_goals:.1f}. Equipos ofensivos."
            })
                
    elif total_expected_goals <= 2.0 and attack_power <= 2.0:
        simulated_under_prob = min(0.70, 0.45 + (2.5 - total_expected_goals) * 0.1)
        odds_under = bookmaker_odds.get('under_2.5', 1.85)
        edge_under = (simulated_under_prob * odds_under) - 1
        if edge_under > 0.03:
            picks.append({
                "market": "Total Goals", "selection": "Under 2.5", 
                "edge": round(float(edge_under), 3), "confidence": "Alta", 
                "reason": f"Goles prom. combinados: {attack_power:.1f}, xG combinado: {total_expected_goals:.1f}. Perfil defensivo."
            })

    # 4. BTTS (Both Teams To Score)
    if h_goals >= 1.2 and a_goals >= 1.0 and h_conceded >= 1.0 and a_conceded >= 1.0:
        btts_prob = min(0.70, 0.40 + (h_goals - 1.0) * 0.05 + (a_goals - 0.8) * 0.05)
        odds_btts = bookmaker_odds.get('btts_yes', 1.80)
        edge_btts = (btts_prob * odds_btts) - 1
        if edge_btts > 0.03:
            picks.append({
                "market": "BTTS", "selection": "Yes",
                "edge": round(float(edge_btts), 3), "confidence": "Media-Alta",
                "reason": f"Ambos anotan frecuentemente: Local {h_goals:.1f} gol/p, Visit. {a_goals:.1f} gol/p. Defensas expuestas ({h_conceded:.1f}/{a_conceded:.1f} gol concedido/p)."
            })

    # 5. ASIAN HANDICAP (Detectar falsos favoritos)
    if '1' in bookmaker_odds and home_prob > 0.45:
        market_implied = 1 / bookmaker_odds['1']
        if (market_implied - home_prob) > 0.15: 
            picks.append({
                "market": "Asian Handicap", "selection": "Away +1.5", 
                "edge": 0.08, "confidence": "Alta", 
                "reason": f"Favorito sobrevalorado: Mercado implica {market_implied*100:.0f}%, modelo da solo {home_prob*100:.0f}%. Visitante con margen."
            })

    # 6. NO BET FILTER
    if len(picks) == 0:
        # Build a descriptive NO BET reason
        reason_parts = []
        if is_coin_flip:
            reason_parts.append(f"Partido impredecible ({home_prob*100:.0f}/{draw_prob*100:.0f}/{away_prob*100:.0f})")
        reason_parts.append(f"xG combinado {total_expected_goals:.1f}, goles prom {attack_power:.1f}")
        
        return [{
            "market": "NO BET", "selection": "Pass", "edge": 0, 
            "confidence": "Alta", 
            "reason": f"Sin Value rentable. {'. '.join(reason_parts)}."
        }]
        
    picks.sort(key=lambda x: x.get('edge', 0), reverse=True)
    return picks

@app.get("/health")
def health_check():
    return {
        "status": "ok", 
        "model_loaded": model is not None, 
        "stats_loaded": not latest_stats_df.empty,
        "teams_tracked": len(latest_stats_df['team_id'].unique()) if not latest_stats_df.empty else 0,
        "timestamp": datetime.datetime.utcnow().isoformat()
    }

@app.post("/predict")
def predict_fixture(req: PredictionRequest):
    if model is None:
        raise HTTPException(status_code=503, detail="Advanced Model not trained yet. Run pipeline.py")
        
    if latest_stats_df.empty:
        raise HTTPException(status_code=503, detail="Stats history missing. Run pipeline.py to generate latest_team_stats.csv.")

    home_feat = get_team_features(req.home_team_id) or DEFAULT_FEATURES
    away_feat = get_team_features(req.away_team_id) or DEFAULT_FEATURES

    X_infer = pd.DataFrame([{
        'home_rolling_xg': home_feat['xg'], 
        'home_rolling_possession': home_feat['possession'], 
        'home_rolling_shots_on': home_feat['shots_on'], 
        'home_rolling_corners': home_feat['corners'],
        'home_rolling_goals_scored': home_feat['goals_scored'],
        'home_rolling_goals_conceded': home_feat['goals_conceded'],
        'away_rolling_xg': away_feat['xg'], 
        'away_rolling_possession': away_feat['possession'], 
        'away_rolling_shots_on': away_feat['shots_on'], 
        'away_rolling_corners': away_feat['corners'],
        'away_rolling_goals_scored': away_feat['goals_scored'],
        'away_rolling_goals_conceded': away_feat['goals_conceded'],
    }])
    
    # Obtener probabilidades crudas (base multi:softprob)
    probs = model.predict_proba(X_infer)[0]
    
    model_probs_1x2 = {
        "1": float(probs[2]),
        "X": float(probs[1]),
        "2": float(probs[0])
    }
    
    team_stats = {
        "home": {
            "xg": home_feat['xg'], 
            "possession": home_feat['possession'], 
            "shots_on": home_feat['shots_on'],
            "corners": home_feat['corners'],
            "goals_scored": home_feat['goals_scored'],
            "goals_conceded": home_feat['goals_conceded'],
        },
        "away": {
            "xg": away_feat['xg'], 
            "possession": away_feat['possession'], 
            "shots_on": away_feat['shots_on'],
            "corners": away_feat['corners'],
            "goals_scored": away_feat['goals_scored'],
            "goals_conceded": away_feat['goals_conceded'],
        }
    }
    
    # Value Betting Logic Engine
    smart_picks = generate_smart_picks(model_probs_1x2, team_stats, req.bookmaker_odds)
    
    return {
        "fixture_id": req.fixture_id,
        "probabilities": {
            "1": round(float(model_probs_1x2['1']), 3),
            "X": round(float(model_probs_1x2['X']), 3),
            "2": round(float(model_probs_1x2['2']), 3)
        },
        "metrics_used": {
            "home": team_stats['home'],
            "away": team_stats['away']
        },
        "recommendations": smart_picks
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
