"""
Predictor Service — Genera predicciones usando el bundle de modelos avanzados XGBoost.
Soporta inferencia multi-modelo y derivación de mercados de apuestas calibrados.
"""

from __future__ import annotations

import logging
import os
import pickle
import pandas as pd
import numpy as np
from datetime import datetime
from typing import Optional
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from sqlalchemy import text

from app.models.match import Match
from app.models.prediction import Prediction
from app.config import settings
from app.services.market_calculator import calculate_all_markets

logger = logging.getLogger(__name__)

# In-memory cache for model assets
_MODEL_CACHE = {
    "bundle": None,
    "stats": None,
    "last_loaded": None
}

def _get_model_paths():
    model_path = os.getenv("MODEL_STORAGE_PATH", "./app/ml_models")
    # Resolve relative paths relative to backend root
    if not os.path.isabs(model_path):
        base_dir = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
        model_path = os.path.join(base_dir, model_path.lstrip("./"))
        
    return {
        "bundle": os.path.join(model_path, "xgboost_advanced.pkl"),
        "stats": os.path.join(model_path, "latest_team_stats.csv")
    }

def _load_model_assets():
    """Loads the unified model bundle and stats CSV from disk."""
    paths = _get_model_paths()
    
    try:
        if os.path.exists(paths["bundle"]):
            with open(paths["bundle"], "rb") as f:
                _MODEL_CACHE["bundle"] = pickle.load(f)
            logger.info("Bundle de modelos XGBoost v2 cargado desde %s", paths["bundle"])
        else:
            logger.warning("Bundle de modelos no encontrado en %s", paths["bundle"])
        
        if os.path.exists(paths["stats"]):
            _MODEL_CACHE["stats"] = pd.read_csv(paths["stats"])
            logger.info("CSV de estadísticas de equipo cargado desde %s", paths["stats"])
        else:
            logger.warning("CSV de estadísticas no encontrado en %s", paths["stats"])
            
        _MODEL_CACHE["last_loaded"] = os.path.getmtime(paths["bundle"]) if os.path.exists(paths["bundle"]) else None
    except Exception as e:
        logger.error("Error al cargar los assets del modelo: %s", e)

def _get_default_team_row(team_id: int) -> dict:
    """Sensible fallback rolling statistics for new or low-history teams."""
    from app.services.feature_engine import ROLLING_COLS, WINDOWS
    # Deterministic style offsets by team_id to avoid flat 1:1 defaults.
    # This keeps fallback stable between runs but less "copy-paste" across clubs.
    seed = (team_id * 1103515245 + 12345) & 0x7FFFFFFF
    attack_shift = ((seed % 2001) / 1000.0) - 1.0       # [-1.0, 1.0]
    defense_shift = (((seed // 7) % 2001) / 1000.0) - 1.0
    corners_shift = (((seed // 13) % 2001) / 1000.0) - 1.0

    default_vals = {
        'goals_scored': 1.2 + (attack_shift * 0.20),
        'goals_conceded': 1.2 + (defense_shift * 0.20),
        'shots': 12.0 + (attack_shift * 1.8),
        'shots_conceded': 12.0 + (defense_shift * 1.8),
        'shots_on_target': 4.0 + (attack_shift * 0.7),
        'shots_on_target_conc': 4.0 + (defense_shift * 0.7),
        'corners': 5.0 + (corners_shift * 0.8),
        'corners_conceded': 5.0 + (defense_shift * 0.8),
        'yellows': 2.0, 'reds': 0.1, 'fouls': 11.0, 'points': 1.3, 'clean_sheet': 0.25,
        'btts': 0.5, 'over25': 0.5, 'ht_goals_scored': 0.5, 'ht_goals_conceded': 0.5
    }
    
    row = {"team_id": team_id}
    for w in WINDOWS:
        for col in ROLLING_COLS:
            row[f"rolling_{col}_w{w}"] = default_vals.get(col, 0.0)
            row[f"rolling_{col}_role_w{w}"] = default_vals.get(col, 0.0)
    return row

def _get_team_features_dict(team_id: int) -> dict:
    """Loads a team's latest rolling features from the CSV cache or fallback defaults."""
    if _MODEL_CACHE["stats"] is None:
        _load_model_assets()
        
    stats_df = _MODEL_CACHE["stats"]
    if stats_df is None or stats_df.empty:
        return _get_default_team_row(team_id)
        
    team_data = stats_df[stats_df["team_id"] == team_id]
    if team_data.empty:
        return _get_default_team_row(team_id)
        
    return team_data.iloc[-1].to_dict()

def build_inference_row(home_id: int, away_id: int, feature_cols: list[str]) -> tuple[pd.DataFrame, dict]:
    """Loads team stats, computes derived features, and forms the correct X input DataFrame."""
    home_raw = _get_team_features_dict(home_id)
    away_raw = _get_team_features_dict(away_id)
    
    # Prefix
    home_feat = {f"home_{k}": v for k, v in home_raw.items() if k != "team_id"}
    away_feat = {f"away_{k}": v for k, v in away_raw.items() if k != "team_id"}
    
    combined = {**home_feat, **away_feat}
    
    # Calculate derived crossover differences & ratios (matching feature_engine.py exactly)
    for w in [5, 10]:
        combined[f"derived_points_diff_w{w}"] = combined[f"home_rolling_points_w{w}"] - combined[f"away_rolling_points_w{w}"]
        combined[f"derived_goals_scored_diff_w{w}"] = combined[f"home_rolling_goals_scored_w{w}"] - combined[f"away_rolling_goals_scored_w{w}"]
        combined[f"derived_goals_conceded_diff_w{w}"] = combined[f"home_rolling_goals_conceded_w{w}"] - combined[f"away_rolling_goals_conceded_w{w}"]
        combined[f"derived_shots_diff_w{w}"] = combined[f"home_rolling_shots_w{w}"] - combined[f"away_rolling_shots_w{w}"]
        combined[f"derived_sot_diff_w{w}"] = combined[f"home_rolling_shots_on_target_w{w}"] - combined[f"away_rolling_shots_on_target_conc_w{w}"]
        combined[f"derived_corners_diff_w{w}"] = combined[f"home_rolling_corners_w{w}"] - combined[f"away_rolling_corners_w{w}"]
        combined[f"derived_fouls_diff_w{w}"] = combined[f"home_rolling_fouls_w{w}"] - combined[f"away_rolling_fouls_w{w}"]
        combined[f"derived_yellows_diff_w{w}"] = combined[f"home_rolling_yellows_w{w}"] - combined[f"away_rolling_yellows_w{w}"]
        
        # Shot conversions
        combined[f"home_shot_conversion_w{w}"] = combined[f"home_rolling_goals_scored_w{w}"] / max(1.0, combined[f"home_rolling_shots_w{w}"])
        combined[f"away_shot_conversion_w{w}"] = combined[f"away_rolling_goals_scored_w{w}"] / max(1.0, combined[f"away_rolling_shots_w{w}"])
        
        # Shot Accuracy
        combined[f"home_shot_accuracy_w{w}"] = combined[f"home_rolling_shots_on_target_w{w}"] / max(1.0, combined[f"home_rolling_shots_w{w}"])
        combined[f"away_shot_accuracy_w{w}"] = combined[f"away_rolling_shots_on_target_w{w}"] / max(1.0, combined[f"away_rolling_shots_w{w}"])
        
        # Corners per shot
        combined[f"home_corners_per_shot_w{w}"] = combined[f"home_rolling_corners_w{w}"] / max(1.0, combined[f"home_rolling_shots_w{w}"])
        combined[f"away_corners_per_shot_w{w}"] = combined[f"away_rolling_corners_w{w}"] / max(1.0, combined[f"away_rolling_shots_w{w}"])
        
    df = pd.DataFrame([combined])
    
    # Fill any missing columns in the feature columns set with 0.0
    for col in feature_cols:
        if col not in df.columns:
            df[col] = 0.0
            
    # Ensure exact feature columns ordering matches the training order
    return df[feature_cols], combined

def calculate_overall_confidence(probs: dict, is_fallback: bool) -> float:
    """Calculates overall prediction confidence score between 0.30 and 1.0."""
    base = 0.78
    if is_fallback:
        base -= 0.15
        
    max_p = max(float(probs.get("prob_home_win", 0)), float(probs.get("prob_draw", 0)), float(probs.get("prob_away_win", 0)))
    if max_p < 0.40:
        base -= 0.08
        
    return round(max(0.30, min(1.0, base)), 2)

def _safe_float(val, default: float) -> float:
    try:
        if val is None:
            return default
        if pd.isna(val):
            return default
        return float(val)
    except Exception:
        return default

def _context_avg(context: dict, keys: list[str], default: float) -> float:
    values: list[float] = []
    for key in keys:
        v = _safe_float(context.get(key), float("nan"))
        if np.isfinite(v):
            values.append(v)
    if not values:
        return default
    return float(np.mean(values))

def _clamp(value: float, low: float, high: float) -> float:
    return max(low, min(high, value))

def _blend(model_val: float, context_val: float, model_weight: float) -> float:
    return model_weight * model_val + (1.0 - model_weight) * context_val

def _calibrate_event_metrics(raw_outputs: dict, context: dict, is_fallback: bool) -> dict:
    """
    Calibra tiros, tiros a puerta y córners usando ratios/contexto recientes.
    Mantiene el output del modelo, pero evita salidas planas tipo 4-4 y 10 recurrentes.
    """
    model_weight = 0.55 if not is_fallback else 0.35
    model_weight_sot = 0.30 if not is_fallback else 0.20
    model_weight_corners = 0.35 if not is_fallback else 0.20

    # --- SHOTS ---
    pred_shots_home_model = _safe_float(raw_outputs.get("pred_shots_home"), 12.0)
    pred_shots_away_model = _safe_float(raw_outputs.get("pred_shots_away"), 12.0)

    home_shots_ctx = _context_avg(
        context,
        ["home_rolling_shots_w5", "home_rolling_shots_w10", "home_rolling_shots_role_w5"],
        12.0,
    )
    away_shots_ctx = _context_avg(
        context,
        ["away_rolling_shots_w5", "away_rolling_shots_w10", "away_rolling_shots_role_w5"],
        12.0,
    )
    away_shots_conceded_ctx = _context_avg(
        context,
        ["away_rolling_shots_conceded_w5", "away_rolling_shots_conceded_w10"],
        12.0,
    )
    home_shots_conceded_ctx = _context_avg(
        context,
        ["home_rolling_shots_conceded_w5", "home_rolling_shots_conceded_w10"],
        12.0,
    )

    pred_shots_home_ctx = 0.60 * home_shots_ctx + 0.40 * away_shots_conceded_ctx
    pred_shots_away_ctx = 0.60 * away_shots_ctx + 0.40 * home_shots_conceded_ctx

    pred_shots_home = _clamp(_blend(pred_shots_home_model, pred_shots_home_ctx, model_weight), 4.0, 30.0)
    pred_shots_away = _clamp(_blend(pred_shots_away_model, pred_shots_away_ctx, model_weight), 4.0, 30.0)

    # --- SHOTS ON TARGET ---
    home_acc = _context_avg(context, ["home_shot_accuracy_w5", "home_shot_accuracy_w10"], 0.33)
    away_acc = _context_avg(context, ["away_shot_accuracy_w5", "away_shot_accuracy_w10"], 0.33)
    home_acc = _clamp(home_acc, 0.18, 0.60)
    away_acc = _clamp(away_acc, 0.18, 0.60)

    away_sot_conceded_ctx = _context_avg(
        context,
        ["away_rolling_shots_on_target_conc_w5", "away_rolling_shots_on_target_conc_w10"],
        4.0,
    )
    home_sot_conceded_ctx = _context_avg(
        context,
        ["home_rolling_shots_on_target_conc_w5", "home_rolling_shots_on_target_conc_w10"],
        4.0,
    )

    pred_sot_home_ctx = 0.65 * (pred_shots_home * home_acc) + 0.35 * away_sot_conceded_ctx
    pred_sot_away_ctx = 0.65 * (pred_shots_away * away_acc) + 0.35 * home_sot_conceded_ctx

    pred_sot_home_model = _safe_float(raw_outputs.get("pred_sot_home"), pred_sot_home_ctx)
    pred_sot_away_model = _safe_float(raw_outputs.get("pred_sot_away"), pred_sot_away_ctx)

    pred_sot_home = _blend(pred_sot_home_model, pred_sot_home_ctx, model_weight_sot)
    pred_sot_away = _blend(pred_sot_away_model, pred_sot_away_ctx, model_weight_sot)

    pred_sot_home = _clamp(pred_sot_home, 1.0, max(1.2, pred_shots_home - 0.2))
    pred_sot_away = _clamp(pred_sot_away, 1.0, max(1.2, pred_shots_away - 0.2))

    # --- CORNERS ---
    home_corners_for_ctx = _context_avg(context, ["home_rolling_corners_w5", "home_rolling_corners_w10"], 5.0)
    away_corners_for_ctx = _context_avg(context, ["away_rolling_corners_w5", "away_rolling_corners_w10"], 5.0)
    away_corners_against_ctx = _context_avg(
        context,
        ["away_rolling_corners_conceded_w5", "away_rolling_corners_conceded_w10"],
        5.0,
    )
    home_corners_against_ctx = _context_avg(
        context,
        ["home_rolling_corners_conceded_w5", "home_rolling_corners_conceded_w10"],
        5.0,
    )

    pred_corners_home_ctx = 0.62 * home_corners_for_ctx + 0.38 * away_corners_against_ctx
    pred_corners_away_ctx = 0.62 * away_corners_for_ctx + 0.38 * home_corners_against_ctx

    pred_corners_home_model = _safe_float(raw_outputs.get("pred_corners_home"), pred_corners_home_ctx)
    pred_corners_away_model = _safe_float(raw_outputs.get("pred_corners_away"), pred_corners_away_ctx)

    pred_corners_home = _clamp(_blend(pred_corners_home_model, pred_corners_home_ctx, model_weight_corners), 1.5, 14.0)
    pred_corners_away = _clamp(_blend(pred_corners_away_model, pred_corners_away_ctx, model_weight_corners), 1.5, 14.0)

    raw_outputs["pred_shots_home"] = round(pred_shots_home, 2)
    raw_outputs["pred_shots_away"] = round(pred_shots_away, 2)
    raw_outputs["pred_sot_home"] = round(pred_sot_home, 2)
    raw_outputs["pred_sot_away"] = round(pred_sot_away, 2)
    raw_outputs["pred_corners_home"] = round(pred_corners_home, 2)
    raw_outputs["pred_corners_away"] = round(pred_corners_away, 2)
    return raw_outputs

async def predict_match(db: AsyncSession, match: Match) -> Optional[Prediction]:
    """Infers statistical predictions and betting odds using XGBoost Multi-Model ensemble."""
    if _MODEL_CACHE["bundle"] is None:
        _load_model_assets()
        
    bundle = _MODEL_CACHE["bundle"]
    if bundle is None:
        logger.warning("No se puede generar predicción: Bundle de modelos no encontrado.")
        return None
        
    models = bundle["models"]
    feature_cols = bundle["feature_cols"]
    
    # Check fallback status
    home_fallback = _MODEL_CACHE["stats"] is None or _MODEL_CACHE["stats"][_MODEL_CACHE["stats"]["team_id"] == match.home_team_id].empty
    away_fallback = _MODEL_CACHE["stats"] is None or _MODEL_CACHE["stats"][_MODEL_CACHE["stats"]["team_id"] == match.away_team_id].empty
    is_fallback = home_fallback or away_fallback
    
    # Build single matching inference row
    input_row, feature_context = build_inference_row(match.home_team_id, match.away_team_id, feature_cols)
    
    try:
        # Run predictions for each model individually
        raw_outputs = {}
        for m_name, model in models.items():
            if m_name in ["result_clf", "ht_result_clf"]:
                probs = model.predict_proba(input_row)[0]
                # target mappings: 0=Away, 1=Draw, 2=Home
                if m_name == "result_clf":
                    raw_outputs["prob_home_win"] = float(probs[2])
                    raw_outputs["prob_draw"] = float(probs[1])
                    raw_outputs["prob_away_win"] = float(probs[0])
                else:
                    raw_outputs["prob_ht_home"] = float(probs[2])
                    raw_outputs["prob_ht_draw"] = float(probs[1])
                    raw_outputs["prob_ht_away"] = float(probs[0])
            else:
                pred_val = model.predict(input_row)[0]
                
                # Map models outputs to expected calculator inputs
                val_mapping = {
                    "goals_home_reg": "pred_fthg",
                    "goals_away_reg": "pred_ftag",
                    "shots_home_reg": "pred_shots_home",
                    "shots_away_reg": "pred_shots_away",
                    "sot_home_reg": "pred_sot_home",
                    "sot_away_reg": "pred_sot_away",
                    "corners_home_reg": "pred_corners_home",
                    "corners_away_reg": "pred_corners_away",
                    "yellows_home_reg": "pred_yellows_home",
                    "yellows_away_reg": "pred_yellows_away",
                    "reds_home_reg": "pred_reds_home",
                    "reds_away_reg": "pred_reds_away",
                    "fouls_home_reg": "pred_fouls_home",
                    "fouls_away_reg": "pred_fouls_away",
                    "ht_goals_home_reg": "pred_ht_goals_home",
                    "ht_goals_away_reg": "pred_ht_goals_away",
                }
                
                mapped_name = val_mapping.get(m_name)
                if mapped_name:
                    # Enforce zero negative bounds
                    raw_outputs[mapped_name] = max(0.0, float(pred_val))

        raw_outputs = _calibrate_event_metrics(raw_outputs, feature_context, is_fallback)

        # Feed expected statistics to the market calculator
        predictions_map = calculate_all_markets(raw_outputs)
        
        # Compute overall confidence
        confidence = calculate_overall_confidence(predictions_map, is_fallback)
        
        # Load or create Prediction in DB
        query = select(Prediction).where(Prediction.match_id == match.id)
        result = await db.execute(query)
        prediction = result.scalars().first()
        
        if not prediction:
            prediction = Prediction(match_id=match.id)
            db.add(prediction)
            
        prediction.model_version = bundle.get("version", "v2_default")
        prediction.generated_at = datetime.now()
        prediction.overall_confidence = confidence
        
        # Set all derived fields programmatically on the model
        for field_name, val in predictions_map.items():
            setattr(prediction, field_name, val)
            
        await db.commit()
        return prediction
        
    except Exception as e:
        logger.error("Error al generar predicciones avanzadas para match %s: %s", match.id, e)
        return None

async def predict_todays_matches(db: AsyncSession):
    """Generates predictions for all SCHEDULED matches."""
    query = select(Match).where(Match.status == 'SCHEDULED')
    result = await db.execute(query)
    matches = result.scalars().all()
    
    logger.info("Generando predicciones avanzadas para %d partidos...", len(matches))
    for m in matches:
        await predict_match(db, m)
    
    logger.info("Proceso de predicción avanzada completado.")
