"""
Servicio de entrenamiento del modelo ML.
Entrena un ensemble de 18 modelos especializados (14 regressors + 2 classifiers + 2 targets adicionales).
"""

from __future__ import annotations

import logging
import pickle
import os
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Optional

import numpy as np
import pandas as pd
from sklearn.metrics import accuracy_score, mean_absolute_error, log_loss
from sklearn.model_selection import train_test_split
import xgboost as xgb
from sqlalchemy.ext.asyncio import AsyncSession

from app.services.feature_engine import build_features_dataframe

logger = logging.getLogger(__name__)

# Global state of the last training run (in-memory)
_training_state: dict[str, Any] = {
    "status": "idle",        # idle | running | done | error
    "started_at": None,
    "finished_at": None,
    "metrics": None,
    "error": None,
    "matches_used": 0,
    "model_version": None,
}

def get_training_state() -> dict:
    return dict(_training_state)

def _set_state(**kwargs):
    _training_state.update(kwargs)

def train_model(
    matches_json: list[dict],
    *,
    model_save_path: Optional[str] = None,
    stats_save_path: Optional[str] = None,
) -> dict[str, Any]:
    """
    Trains the multi-model ensemble with the given matches list.
    Saves everything to a single pickled bundle.
    """
    if len(matches_json) < 20:
        raise ValueError(
            f"Se necesitan al menos 20 partidos con estadísticas. Se recibieron: {len(matches_json)}"
        )

    df_raw = pd.DataFrame(matches_json)
    logger.info("Dataset cargado para entrenamiento: %d partidos", len(df_raw))

    # Build advanced features dataframe without leakage
    df, feature_cols = build_features_dataframe(df_raw)

    # Compute target_ht_1x2
    df["target_ht_1x2"] = np.where(df["goals_ht_home"] > df["goals_ht_away"], 2, 
                                   np.where(df["goals_ht_home"] == df["goals_ht_away"], 1, 0))

    if len(df) < 10:
        raise ValueError("Muy pocos partidos con estadísticas completas para entrenar.")

    # 1. Define models configurations: target column name, classification vs regression, parameters
    models_config = {
        # Goals regressors
        "goals_home_reg": ("goals_home", "reg", {"max_depth": 4, "learning_rate": 0.05, "n_estimators": 100}),
        "goals_away_reg": ("goals_away", "reg", {"max_depth": 4, "learning_rate": 0.05, "n_estimators": 100}),
        
        # Result classifier (1X2)
        "result_clf": ("target_1x2", "clf", {"max_depth": 4, "learning_rate": 0.05, "n_estimators": 100, "num_class": 3, "objective": "multi:softprob"}),
        
        # Shots regressors
        "shots_home_reg": ("shots_home", "reg", {"max_depth": 4, "learning_rate": 0.05, "n_estimators": 80}),
        "shots_away_reg": ("shots_away", "reg", {"max_depth": 4, "learning_rate": 0.05, "n_estimators": 80}),
        "sot_home_reg": ("shots_on_target_home", "reg", {"max_depth": 4, "learning_rate": 0.05, "n_estimators": 80}),
        "sot_away_reg": ("shots_on_target_away", "reg", {"max_depth": 4, "learning_rate": 0.05, "n_estimators": 80}),
        
        # Corners regressors
        "corners_home_reg": ("corners_home", "reg", {"max_depth": 4, "learning_rate": 0.05, "n_estimators": 80}),
        "corners_away_reg": ("corners_away", "reg", {"max_depth": 4, "learning_rate": 0.05, "n_estimators": 80}),
        
        # Cards/Fouls regressors
        "yellows_home_reg": ("yellow_home", "reg", {"max_depth": 4, "learning_rate": 0.05, "n_estimators": 80}),
        "yellows_away_reg": ("yellow_away", "reg", {"max_depth": 4, "learning_rate": 0.05, "n_estimators": 80}),
        "reds_home_reg": ("red_home", "reg", {"max_depth": 3, "learning_rate": 0.03, "n_estimators": 50}),
        "reds_away_reg": ("red_away", "reg", {"max_depth": 3, "learning_rate": 0.03, "n_estimators": 50}),
        "fouls_home_reg": ("fouls_home", "reg", {"max_depth": 4, "learning_rate": 0.05, "n_estimators": 80}),
        "fouls_away_reg": ("fouls_away", "reg", {"max_depth": 4, "learning_rate": 0.05, "n_estimators": 80}),
        
        # HT goals & result
        "ht_goals_home_reg": ("goals_ht_home", "reg", {"max_depth": 4, "learning_rate": 0.05, "n_estimators": 80}),
        "ht_goals_away_reg": ("goals_ht_away", "reg", {"max_depth": 4, "learning_rate": 0.05, "n_estimators": 80}),
        "ht_result_clf": ("target_ht_1x2", "clf", {"max_depth": 4, "learning_rate": 0.05, "n_estimators": 80, "num_class": 3, "objective": "multi:softprob"}),
    }

    trained_models = {}
    model_metrics = {}

    test_size = 0.2 if len(df) >= 50 else 0.1
    
    # Train each model individually
    for model_name, (target_col, model_type, params) in models_config.items():
        logger.info("Entrenando modelo: %s (target: %s)", model_name, target_col)
        
        # Clean any missing targets
        df_model = df.dropna(subset=[target_col]).copy()
        
        X = df_model[feature_cols]
        y = df_model[target_col]
        
        if model_type == "clf":
            y = y.astype(int)
            
        X_train, X_test, y_train, y_test = train_test_split(
            X, y, test_size=test_size, random_state=42,
            stratify=y if (model_type == "clf" and y.nunique() > 1) else None
        )
        
        if model_type == "reg":
            model = xgb.XGBRegressor(
                objective="reg:squarederror",
                max_depth=params.get("max_depth", 4),
                learning_rate=params.get("learning_rate", 0.05),
                n_estimators=params.get("n_estimators", 100),
                verbosity=0
            )
            model.fit(X_train, y_train, verbose=False)
            preds = model.predict(X_test)
            mae = mean_absolute_error(y_test, preds)
            model_metrics[model_name] = {"mae": round(float(mae), 4)}
        else:
            model = xgb.XGBClassifier(
                objective=params.get("objective", "multi:softprob"),
                num_class=params.get("num_class", 3),
                eval_metric="mlogloss",
                max_depth=params.get("max_depth", 4),
                learning_rate=params.get("learning_rate", 0.05),
                n_estimators=params.get("n_estimators", 100),
                verbosity=0
            )
            model.fit(X_train, y_train, verbose=False)
            preds = model.predict(X_test)
            probs = model.predict_proba(X_test)
            acc = accuracy_score(y_test, preds)
            loss = log_loss(y_test, probs)
            model_metrics[model_name] = {
                "accuracy": round(float(acc), 4),
                "log_loss": round(float(loss), 4)
            }
            
        trained_models[model_name] = model

    # 2. Build final bundle dictionary
    bundle = {
        "models": trained_models,
        "feature_cols": feature_cols,
        "version": f"v2_{datetime.now(timezone.utc).strftime('%Y%m%d_%H%M%S')}",
        "trained_at": datetime.now(timezone.utc).isoformat(),
        "metrics": model_metrics
    }

    # Persist model bundle
    if model_save_path:
        Path(model_save_path).parent.mkdir(parents=True, exist_ok=True)
        with open(model_save_path, "wb") as f:
            pickle.dump(bundle, f)
        logger.info("Bundle de modelos persistido en %s", model_save_path)

    # 3. Persist stats of inference (for all teams using rolling features without leakage)
    _save_team_stats(df_raw, stats_save_path)

    # Compile standard output metrics for DB logging
    return {
        "accuracy_1x2": model_metrics["result_clf"]["accuracy"],
        "log_loss": model_metrics["result_clf"]["log_loss"],
        "mae_xg": round((model_metrics["goals_home_reg"]["mae"] + model_metrics["goals_away_reg"]["mae"]) / 2, 4),
        "train_samples": len(df) - int(len(df) * test_size),
        "test_samples": int(len(df) * test_size),
        "feature_importances": {},  # Simplified for the bundle
        "bundle": bundle
    }

def _save_team_stats(df_raw: pd.DataFrame, save_path: Optional[str]) -> None:
    """Calculates and saves the latest rolling values for every team for inference."""
    if not save_path:
        return

    # Call feature builder but return the final computed rolling features
    df, feature_cols = build_features_dataframe(df_raw)
    
    # We want to extract the last row for each team in the timeline to represent its CURRENT state
    # We reconstruct the timeline again but keeping the last game's output (no shift(1) here since this is
    # the latest state *after* their last match, to be used for the *next* pre-match prediction!)
    home_data = df_raw[[
        "fixture_id", "starting_at", "home_team_id",
        "goals_home", "goals_away", "goals_ht_home", "goals_ht_away",
        "shots_home", "shots_away", "shots_on_target_home", "shots_on_target_away",
        "corners_home", "corners_away", "yellow_home", "yellow_away",
        "red_home", "red_away", "fouls_home", "fouls_away"
    ]].copy()
    home_data.columns = [
        "fixture_id", "date", "team_id",
        "goals_scored", "goals_conceded", "ht_goals_scored", "ht_goals_conceded",
        "shots", "shots_conceded", "shots_on_target", "shots_on_target_conc",
        "corners", "corners_conceded", "yellows", "yellows_conceded",
        "reds", "reds_conceded", "fouls", "fouls_conceded"
    ]
    home_data["role"] = "home"
    home_data["points"] = np.where(home_data["goals_scored"] > home_data["goals_conceded"], 3, 
                                   np.where(home_data["goals_scored"] == home_data["goals_conceded"], 1, 0))
    home_data["clean_sheet"] = np.where(home_data["goals_conceded"] == 0, 1, 0)
    home_data["btts"] = np.where((home_data["goals_scored"] > 0) & (home_data["goals_conceded"] > 0), 1, 0)
    home_data["over25"] = np.where((home_data["goals_scored"] + home_data["goals_conceded"]) > 2.5, 1, 0)

    away_data = df_raw[[
        "fixture_id", "starting_at", "away_team_id",
        "goals_away", "goals_home", "goals_ht_away", "goals_ht_home",
        "shots_away", "shots_home", "shots_on_target_away", "shots_on_target_home",
        "corners_away", "corners_home", "yellow_away", "yellow_home",
        "red_away", "red_home", "fouls_away", "fouls_home"
    ]].copy()
    away_data.columns = [
        "fixture_id", "date", "team_id",
        "goals_scored", "goals_conceded", "ht_goals_scored", "ht_goals_conceded",
        "shots", "shots_conceded", "shots_on_target", "shots_on_target_conc",
        "corners", "corners_conceded", "yellows", "yellows_conceded",
        "reds", "reds_conceded", "fouls", "fouls_conceded"
    ]
    away_data["role"] = "away"
    away_data["points"] = np.where(away_data["goals_scored"] > away_data["goals_conceded"], 3, 
                                   np.where(away_data["goals_scored"] == away_data["goals_conceded"], 1, 0))
    away_data["clean_sheet"] = np.where(away_data["goals_conceded"] == 0, 1, 0)
    away_data["btts"] = np.where((away_data["goals_scored"] > 0) & (away_data["goals_conceded"] > 0), 1, 0)
    away_data["over25"] = np.where((away_data["goals_scored"] + away_data["goals_conceded"]) > 2.5, 1, 0)

    timeline = pd.concat([home_data, away_data]).sort_values(["team_id", "date"])

    from app.services.feature_engine import ROLLING_COLS, WINDOWS
    for col in ROLLING_COLS:
        timeline[col] = pd.to_numeric(timeline[col], errors="coerce").fillna(0)

    rolling_cols_all = []
    # Calculate rolling averages WITHOUT shift(1), representing the LATEST post-match state of the team
    for window in WINDOWS:
        for col in ROLLING_COLS:
            col_name = f"rolling_{col}_w{window}"
            timeline[col_name] = (
                timeline.groupby("team_id")[col]
                .transform(lambda x: x.ewm(span=window, min_periods=1).mean())
            )
            rolling_cols_all.append(col_name)

            role_col_name = f"rolling_{col}_role_w{window}"
            timeline[role_col_name] = (
                timeline.groupby(["team_id", "role"])[col]
                .transform(lambda x: x.ewm(span=window, min_periods=1).mean())
            )
            rolling_cols_all.append(role_col_name)

    # Take the latest row for each team (current state)
    latest = timeline.drop_duplicates(subset=["team_id"], keep="last")
    
    Path(save_path).parent.mkdir(parents=True, exist_ok=True)
    latest.to_csv(save_path, index=False)
    logger.info("Team stats guardadas en %s (%d equipos)", save_path, len(latest))


async def run_training_job(
    matches_json: list[dict],
    *,
    version: str,
    db: AsyncSession,
    model_save_path: str,
    stats_save_path: str,
) -> None:
    """Runs the training in a separate thread and saves status and metrics into DB."""
    import asyncio
    from sqlalchemy import text

    _set_state(
        status="running",
        started_at=datetime.now(timezone.utc).isoformat(),
        finished_at=None,
        metrics=None,
        error=None,
        matches_used=len(matches_json),
        model_version=version,
    )

    try:
        metrics = await asyncio.to_thread(
            train_model,
            matches_json,
            model_save_path=model_save_path,
            stats_save_path=stats_save_path,
        )

        # Update model versions in DB
        await db.execute(text("UPDATE model_versions SET is_active = FALSE"))
        await db.execute(text("""
            INSERT INTO model_versions (version, matches_in_training, mae_xg, accuracy_1x2, is_active, notes)
            VALUES (:v, :n, :mae, :acc, TRUE, :notes)
            ON CONFLICT (version) DO UPDATE SET
                matches_in_training = EXCLUDED.matches_in_training,
                mae_xg              = EXCLUDED.mae_xg,
                accuracy_1x2        = EXCLUDED.accuracy_1x2,
                is_active           = TRUE,
                notes               = EXCLUDED.notes,
                trained_at          = NOW()
        """), {
            "v": version,
            "n": metrics["train_samples"] + metrics["test_samples"],
            "mae": metrics["mae_xg"],
            "acc": metrics["accuracy_1x2"],
            "notes": (
                f"log_loss={metrics['log_loss']} | "
                f"train={metrics['train_samples']} | test={metrics['test_samples']} | "
                f"Multi-Model Ensemble v2"
            ),
        })
        await db.commit()

        _set_state(
            status="done",
            finished_at=datetime.now(timezone.utc).isoformat(),
            metrics={
                "accuracy_1x2": metrics["accuracy_1x2"],
                "log_loss": metrics["log_loss"],
                "mae_xg": metrics["mae_xg"],
                "train_samples": metrics["train_samples"],
                "test_samples": metrics["test_samples"]
            },
        )
        logger.info("Entrenamiento completado: accuracy_1x2=%.4f", metrics["accuracy_1x2"])

    except Exception as exc:
        _set_state(
            status="error",
            finished_at=datetime.now(timezone.utc).isoformat(),
            error=str(exc),
        )
        logger.exception("Error durante entrenamiento")

async def train_models(db: AsyncSession):
    pass
