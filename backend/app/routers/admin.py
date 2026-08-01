from fastapi import APIRouter, Depends, HTTPException, status, UploadFile, File, BackgroundTasks
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from sqlalchemy import update, desc, func, text
from datetime import datetime, timezone
from typing import List, Optional
import asyncio
import csv
import io
import os
import redis.asyncio as redis

from app.database import get_db
from app.auth import require_admin, get_password_hash
from app.models.match import Match
from app.models.prediction import Prediction
from app.models.model_version import ModelVersion
from app.models.model_log import ModelLog
from app.models.user import User
from app.schemas.user import UserCreate, UserResponse, UserUpdate
from app.schemas.prediction import PredictionUpdate
from app.config import settings
from app.scheduler import sync_matches_job, generate_predictions_job
from app.services.ingest import upsert_dataset_matches
from app.services.predictor import predict_match
from app.services.ai_summary import generate_hybrid_match_summary

router = APIRouter(prefix="/api/admin", dependencies=[Depends(require_admin)])

# Setup Redis connection for cache invalidation (Section 4.2)
redis_client = redis.from_url(settings.REDIS_URL, decode_responses=True)

async def _close_finished_published_predictions(db: AsyncSession) -> int:
    """
    Cierra publicaciones activas de partidos ya finalizados y limpia caché.
    Se mantienen en historial vía `published_at`.
    """
    result = await db.execute(text("""
        UPDATE predictions p
        SET is_published = FALSE
        FROM matches m
        WHERE p.match_id = m.id
          AND p.is_published = TRUE
          AND m.status = 'FINISHED'
        RETURNING p.match_id
    """))
    closed_match_ids = [int(mid) for mid in result.scalars().all()]

    if not closed_match_ids:
        return 0

    await db.commit()

    cache_keys: list[str] = []
    for match_id in closed_match_ids:
        cache_keys.append(f"prediction:{match_id}")
        cache_keys.append(f"match:{match_id}")
    if cache_keys:
        await redis_client.delete(*cache_keys)

    return len(closed_match_ids)

@router.post("/publish/{match_id}")
async def publish_match(match_id: int, db: AsyncSession = Depends(get_db)):
    """
    Publishes a prediction and invalidates cache.
    """
    match_result = await db.execute(select(Match).where(Match.id == match_id))
    match = match_result.scalars().first()
    if not match:
        raise HTTPException(status_code=404, detail="Match not found")
    if match.status == "FINISHED":
        raise HTTPException(status_code=400, detail="Cannot publish a finished match")

    result = await db.execute(select(Prediction).where(Prediction.match_id == match_id))
    prediction = result.scalars().first()
    
    if not prediction:
        raise HTTPException(status_code=404, detail="Prediction not found")
        
    prediction.is_published = True
    prediction.published_at = datetime.utcnow()
    await db.commit()
    
    # Invalidate Redis cache
    await redis_client.delete(f"prediction:{match_id}")
    await redis_client.delete(f"match:{match_id}")
    
    return {"status": "published", "match_id": match_id}

@router.post("/unpublish/{match_id}")
async def unpublish_match(match_id: int, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Prediction).where(Prediction.match_id == match_id))
    prediction = result.scalars().first()
    
    if not prediction:
        raise HTTPException(status_code=404, detail="Prediction not found")
        
    prediction.is_published = False
    await db.commit()
    
    await redis_client.delete(f"prediction:{match_id}")
    await redis_client.delete(f"match:{match_id}")
    
    return {"status": "unpublished", "match_id": match_id}

@router.get("/model/versions")
async def get_model_versions(db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(ModelVersion).order_by(desc(ModelVersion.trained_at)))
    return result.scalars().all()

@router.post("/model/{version}/activate")
async def activate_model_version(version: str, db: AsyncSession = Depends(get_db)):
    # Deactivate others
    await db.execute(update(ModelVersion).where(ModelVersion.is_active == True).values(is_active=False))
    
    # Activate target
    result = await db.execute(select(ModelVersion).where(ModelVersion.version == version))
    model_v = result.scalars().first()
    if not model_v:
        raise HTTPException(status_code=404, detail="Version not found")
    
    model_v.is_active = True
    await db.commit()
    
    # Update global config (in-memory if needed, here just DB persistent)
    return {"status": "activated", "version": version}

@router.get("/model/logs")
async def get_model_logs(limit: int = 100, offset: int = 0, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(ModelLog).order_by(desc(ModelLog.logged_at)).limit(limit).offset(offset))
    return result.scalars().all()

@router.get("/dashboard")
async def get_admin_dashboard(db: AsyncSession = Depends(get_db)):
    today = datetime.utcnow().date()
    
    # Matches today stats
    m_today = await db.execute(select(func.count(Match.id)).where(func.date(Match.match_date) == today))
    
    # Published today
    p_today = await db.execute(
        select(func.count(Prediction.id))
        .join(Match)
        .where(func.date(Match.match_date) == today, Prediction.is_published == True)
    )

    # Total Users
    t_users = await db.execute(select(func.count(User.id)))

    # Total Predictions
    t_preds = await db.execute(select(func.count(Prediction.id)))

    # Pending Publications
    p_pending = await db.execute(select(func.count(Prediction.id)).where(Prediction.is_published == False))

    # Active Model Version
    active_model_result = await db.execute(
        select(ModelVersion.version).where(ModelVersion.is_active == True).limit(1)
    )
    active_model = active_model_result.scalar() or "XGBoost v1.0"
    
    return {
        "matches_today": m_today.scalar() or 0,
        "published_today": p_today.scalar() or 0,
        "total_users": t_users.scalar() or 0,
        "total_predictions": t_preds.scalar() or 0,
        "pending_publications": p_pending.scalar() or 0,
        "active_model_version": active_model,
        "accuracy_30d": {
            "accuracy_1x2": 0.65,
            "mae_xg": 0.35
        }
    }

# User Management
@router.get("/users", response_model=List[UserResponse])
async def list_users(db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(User).order_by(User.username))
    return result.scalars().all()

@router.post("/users", response_model=UserResponse)
async def create_user(user_in: UserCreate, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(User).where(User.username == user_in.username))
    if result.scalars().first():
        raise HTTPException(status_code=400, detail="Username already registered")
    
    new_user = User(
        username=user_in.username,
        password_hash=get_password_hash(user_in.password),
        full_name=user_in.full_name,
        role=user_in.role,
        is_active=user_in.is_active
    )
    db.add(new_user)
    await db.commit()
    await db.refresh(new_user)
    return new_user

@router.patch("/users/{user_id}/status")
async def toggle_user_status(user_id: int, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalars().first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    user.is_active = not user.is_active
    await db.commit()
    return {"status": "success", "is_active": user.is_active}

# Sync Controls
@router.post("/sync/matches")
async def manual_sync_matches():
    await sync_matches_job()
    return {"status": "Sync started"}

@router.post("/sync/predictions")
async def manual_sync_predictions():
    await generate_predictions_job()
    return {"status": "Prediction generation started"}


@router.post("/sync/dataset-api")
async def manual_sync_dataset_api(background_tasks: BackgroundTasks, db: AsyncSession = Depends(get_db)):
    """
    Dispara la sincronización manual desde la API de Ingesta (Dataset API).
    Trae tanto partidos terminados para reentrenamiento como próximos para predicción.
    """
    from app.services.dataset_sync import sync_all_from_dataset_api
    
    background_tasks.add_task(sync_all_from_dataset_api, db)
    return {"status": "success", "message": "Sincronización iniciada en segundo plano."}


# ─── ML Training ───────────────────────────────────────────────────────────────

@router.post("/train")
async def trigger_training(
    background_tasks: BackgroundTasks,
    league_code: Optional[str] = None,
    season: Optional[str] = None,
    db: AsyncSession = Depends(get_db),
):
    """
    Inicia el entrenamiento del modelo XGBoost en background.
    Obtiene los datos directamente desde la Dataset API interna.
    """
    from app.services.trainer import get_training_state, run_training_job

    state = get_training_state()
    if state["status"] == "running":
        raise HTTPException(status_code=409, detail="Ya hay un entrenamiento en curso.")

    # Obtener matches desde la DB
    filters = ["m.status = 'FINISHED'", "ms.goals_home IS NOT NULL"]
    params: dict = {}
    if league_code:
        filters.append("m.league_code = :lc")
        params["lc"] = league_code
    if season:
        filters.append("m.season = :season")
        params["season"] = season

    where = " AND ".join(filters)
    result = await db.execute(text(f"""
        SELECT
            m.id AS fixture_id, m.home_team_id, m.away_team_id,
            m.match_date AS starting_at,
            ms.goals_home, ms.goals_away,
            ms.goals_ht_home, ms.goals_ht_away,
            ms.xg_home, ms.xg_away,
            ms.possession_home, ms.possession_away,
            ms.shots_home, ms.shots_away,
            ms.shots_on_target_home, ms.shots_on_target_away,
            ms.corners_home, ms.corners_away,
            ms.yellow_home, ms.yellow_away,
            ms.red_home, ms.red_away,
            ms.fouls_home, ms.fouls_away
        FROM matches m
        JOIN match_stats ms ON ms.match_id = m.id
        WHERE {where}
        ORDER BY m.match_date ASC
        LIMIT 100000
    """), params)
    rows = result.mappings().all()

    if len(rows) < 20:
        raise HTTPException(
            status_code=422,
            detail=f"Dataset insuficiente: solo {len(rows)} partidos con estadísticas. "
                   "Sincroniza más datos primero."
        )

    matches_json = [dict(r) for r in rows]
    version = f"v{datetime.now(timezone.utc).strftime('%Y%m%d_%H%M%S')}"

    model_path = os.getenv("MODEL_STORAGE_PATH", "/app/ml_models")
    model_save = os.path.join(model_path, "xgboost_advanced.pkl")
    stats_save = os.path.join(model_path, "latest_team_stats.csv")

    background_tasks.add_task(
        run_training_job,
        matches_json,
        version=version,
        db=db,
        model_save_path=model_save,
        stats_save_path=stats_save,
    )

    return {
        "status": "started",
        "version": version,
        "matches_queued": len(matches_json),
        "model_save_path": model_save,
    }


@router.get("/pending-publications")
async def list_pending_publications(db: AsyncSession = Depends(get_db)):
    """Lista partidos próximos que tienen o podrían tener predicciones listas para publicar."""
    await _close_finished_published_predictions(db)

    # Buscamos partidos SCHEDULED con su predicción (si existe)
    query = text("""
        SELECT 
            m.id, 
            m.match_date, 
            m.league_code,
            ht.name as home_team, 
            ht.logo_url as home_logo,
            at.name as away_team, 
            at.logo_url as away_logo,
            p.id as prediction_id,
            p.is_published,
            -- RESULTADO 1X2 Y DOBLE OPORTUNIDAD
            p.prob_home_win, p.prob_draw, p.prob_away_win,
            p.prob_double_1x, p.prob_double_x2, p.prob_double_12,
            -- GOLES FT
            p.predicted_fthg, p.predicted_ftag, p.predicted_total_goals,
            p.prob_over_05, p.prob_over_15, p.prob_over_25, p.prob_over_35, 
            p.prob_under_25, p.prob_btts, p.prob_clean_sheet_home, p.prob_clean_sheet_away,
            -- PRIMER TIEMPO Y HT/FT
            p.predicted_ht_goals_home, p.predicted_ht_goals_away, p.predicted_ht_total_goals,
            p.prob_ht_over_05, p.prob_ht_over_15, p.prob_ht_home, p.prob_ht_draw, p.prob_ht_away,
            p.prob_htft_hh, p.prob_htft_hd, p.prob_htft_ha, p.prob_htft_dh, p.prob_htft_dd, 
            p.prob_htft_da, p.prob_htft_ah, p.prob_htft_ad, p.prob_htft_aa,
            -- TIROS
            p.predicted_shots_home, p.predicted_shots_away, p.predicted_shots_total,
            p.predicted_sot_home, p.predicted_sot_away, p.predicted_sot_total,
            p.prob_most_shots_home, p.prob_most_shots_away,
            -- CORNERS
            p.predicted_corners_home, p.predicted_corners_away, p.predicted_corners_total,
            p.prob_corners_over_75, p.prob_corners_over_85, p.prob_corners_over_95, p.prob_corners_over_105,
            p.prob_most_corners_home, p.prob_most_corners_away, p.predicted_corners_diff,
            -- TARJETAS Y FALTAS
            p.predicted_yellows_home, p.predicted_yellows_away, p.predicted_yellows_total,
            p.predicted_reds_home, p.predicted_reds_away, p.prob_any_red,
            p.predicted_booking_pts_home, p.predicted_booking_pts_away, p.predicted_booking_pts_total,
            p.predicted_fouls_home, p.predicted_fouls_away, p.predicted_fouls_total,
            -- GENERAL
            p.overall_confidence, p.ai_summary
        FROM matches m
        JOIN teams ht ON m.home_team_id = ht.id
        JOIN teams at ON m.away_team_id = at.id
        LEFT JOIN predictions p ON m.id = p.match_id
        WHERE m.status = 'SCHEDULED'
        ORDER BY m.match_date ASC
    """)
    result = await db.execute(query)
    return result.mappings().all()


@router.get("/history-predictions")
async def list_history_predictions(db: AsyncSession = Depends(get_db)):
    """Lista partidos finalizados que estuvieron publicados (aunque hoy estén cerrados)."""
    await _close_finished_published_predictions(db)

    query = text("""
        SELECT 
            m.id, 
            m.match_date, 
            m.league_code,
            ht.name as home_team, 
            ht.logo_url as home_logo,
            at.name as away_team, 
            at.logo_url as away_logo,
            ms.goals_home as actual_goals_home,
            ms.goals_away as actual_goals_away,
            p.id as prediction_id,
            p.is_published,
            -- RESULTADO 1X2 Y DOBLE OPORTUNIDAD
            p.prob_home_win, p.prob_draw, p.prob_away_win,
            p.prob_double_1x, p.prob_double_x2, p.prob_double_12,
            -- GOLES FT
            p.predicted_fthg, p.predicted_ftag, p.predicted_total_goals,
            p.prob_over_05, p.prob_over_15, p.prob_over_25, p.prob_over_35, 
            p.prob_under_25, p.prob_btts, p.prob_clean_sheet_home, p.prob_clean_sheet_away,
            -- GENERAL
            p.overall_confidence, p.ai_summary
        FROM matches m
        JOIN teams ht ON m.home_team_id = ht.id
        JOIN teams at ON m.away_team_id = at.id
        JOIN predictions p ON m.id = p.match_id
        LEFT JOIN match_stats ms ON m.id = ms.match_id
        WHERE m.status = 'FINISHED' AND p.published_at IS NOT NULL
        ORDER BY m.match_date DESC
        LIMIT 200
    """)
    result = await db.execute(query)
    return result.mappings().all()


@router.post("/analyze/{match_id}")
async def analyze_match(match_id: int, db: AsyncSession = Depends(get_db)):
    """Genera (o regenera) la predicción y el análisis IA para un partido específico."""
    result = await db.execute(select(Match).where(Match.id == match_id))
    match = result.scalars().first()
    if not match:
        raise HTTPException(status_code=404, detail="Match not found")
        
    # 1. Generar predicción numérica (XGBoost)
    prediction = await predict_match(db, match)
    if not prediction:
        raise HTTPException(status_code=500, detail="Error al generar predicción numérica")
    
    # 2. Generar resumen IA
    # Obtenemos nombres de equipos para el prompt
    ht_res = await db.execute(text("SELECT name FROM teams WHERE id = :id"), {"id": match.home_team_id})
    at_res = await db.execute(text("SELECT name FROM teams WHERE id = :id"), {"id": match.away_team_id})
    home_name = ht_res.scalar()
    away_name = at_res.scalar()
    
    match_data = {
        "home_team": home_name,
        "away_team": away_name,
        "league_name": match.league_code,
        "match_date": str(match.match_date.date()),
        "pred_xg_home": f"{prediction.predicted_fthg:.2f}",
        "pred_xg_away": f"{prediction.predicted_ftag:.2f}",
        "prob_home_win": prediction.prob_home_win,
        "prob_draw": prediction.prob_draw,
        "prob_away_win": prediction.prob_away_win,
        "prob_over25": prediction.prob_over_25,
        "prob_btts": prediction.prob_btts,
        "pred_sot_home": f"{prediction.predicted_sot_home:.1f}",
        "pred_sot_away": f"{prediction.predicted_sot_away:.1f}",
        "pred_corners_total": f"{prediction.predicted_corners_total:.1f}",
        "pred_corners_home": f"{prediction.predicted_corners_home:.1f}",
        "pred_corners_away": f"{prediction.predicted_corners_away:.1f}",
        "home_form_last5": "N/D",
        "away_form_last5": "N/D"
    }
    
    prediction.ai_summary = await generate_hybrid_match_summary(match_data)
    prediction.ai_summary_generated_at = datetime.now()
    
    await db.commit()
    return {"status": "analyzed", "prediction_id": prediction.id, "summary": prediction.ai_summary}

@router.patch("/predictions/{prediction_id}")
async def update_prediction(prediction_id: int, prediction_in: PredictionUpdate, db: AsyncSession = Depends(get_db)):
    """Allows admins to manually edit prediction values before publishing."""
    result = await db.execute(select(Prediction).where(Prediction.id == prediction_id))
    prediction = result.scalars().first()
    if not prediction:
        raise HTTPException(status_code=404, detail="Prediction not found")
        
    update_data = prediction_in.dict(exclude_unset=True)
    for field, value in update_data.items():
        setattr(prediction, field, value)
        
    await db.commit()
    await db.refresh(prediction)
    
    # Invalidate cache if published
    if prediction.is_published:
        await redis_client.delete(f"prediction:{prediction.match_id}")
        await redis_client.delete(f"match:{prediction.match_id}")
        
    return {"status": "success", "prediction_id": prediction.id}


@router.get("/train/status")
async def get_training_status():
    """Devuelve el estado del último entrenamiento. Polleado por el frontend."""
    from app.services.trainer import get_training_state
    return get_training_state()
