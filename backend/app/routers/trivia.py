from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from sqlalchemy.orm import selectinload
from typing import List, Optional

from app.database import get_db
from app.auth import get_current_user, require_admin
from app.models.match import Match
from app.models.user import User
from app.models.trivia_prediction import TriviaPrediction
from app.schemas.trivia import TriviaPredictionCreate, TriviaPredictionResponse, TriviaPredictionAdminResponse, TriviaMatchAdminResponse

router = APIRouter(prefix="/api/trivia", tags=["Trivia"])

@router.post("/matches/{match_id}/predict", response_model=TriviaPredictionResponse, status_code=status.HTTP_201_CREATED)
async def create_trivia_prediction(
    match_id: int,
    prediction_in: TriviaPredictionCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """
    Submits a new community trivia score prediction for a specific match.
    Enforces exact score range 0-5 and single prediction per match per user constraint.
    """
    # 1. Verify Match exists
    match_result = await db.execute(select(Match).where(Match.id == match_id))
    match = match_result.scalars().first()
    if not match:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Match not found"
        )

    # 2. Check if user already predicted this match
    existing_result = await db.execute(
        select(TriviaPrediction).where(
            TriviaPrediction.user_id == current_user.id,
            TriviaPrediction.match_id == match_id
        )
    )
    existing = existing_result.scalars().first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Ya has registrado una predicción para este partido."
        )

    # 3. Create prediction
    new_prediction = TriviaPrediction(
        user_id=current_user.id,
        match_id=match_id,
        home_goals=prediction_in.home_goals,
        away_goals=prediction_in.away_goals
    )
    
    db.add(new_prediction)
    try:
        await db.commit()
        await db.refresh(new_prediction)
    except Exception as e:
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Error al guardar la predicción"
        )
        
    return new_prediction

@router.get("/matches/{match_id}/my-prediction", response_model=Optional[TriviaPredictionResponse])
async def get_my_trivia_prediction(
    match_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """
    Fetches the logged-in user's prediction for a specific match.
    Returns None if not found, avoiding unnecessary 404 console errors.
    """
    result = await db.execute(
        select(TriviaPrediction).where(
            TriviaPrediction.user_id == current_user.id,
            TriviaPrediction.match_id == match_id
        )
    )
    prediction = result.scalars().first()
    return prediction

@router.get("/admin/matches/{match_id}/predictions", response_model=TriviaMatchAdminResponse)
async def list_trivia_predictions_admin(
    match_id: int,
    admin_user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db)
):
    """
    Administrative endpoint listing all community score predictions for a match.
    Only accessible for admins.
    """
    # 1. Fetch match details with eager loaded teams
    match_result = await db.execute(
        select(Match)
        .options(selectinload(Match.home_team), selectinload(Match.away_team))
        .where(Match.id == match_id)
    )
    match = match_result.scalars().first()
    if not match:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Match not found"
        )

    # 2. Fetch predictions
    result = await db.execute(
        select(
            TriviaPrediction.id,
            TriviaPrediction.home_goals,
            TriviaPrediction.away_goals,
            TriviaPrediction.created_at,
            User.username,
            User.full_name
        )
        .join(User, TriviaPrediction.user_id == User.id)
        .where(TriviaPrediction.match_id == match_id)
        .order_by(TriviaPrediction.created_at.desc())
    )
    
    predictions = []
    for row in result.all():
        predictions.append({
            "id": row.id,
            "home_goals": row.home_goals,
            "away_goals": row.away_goals,
            "created_at": row.created_at,
            "username": row.username,
            "full_name": row.full_name
        })
        
    return {
        "match_id": match.id,
        "home_team": match.home_team.name if match.home_team else f"Team {match.home_team_id}",
        "away_team": match.away_team.name if match.away_team else f"Team {match.away_team_id}",
        "match_date": match.match_date,
        "predictions": predictions
    }
