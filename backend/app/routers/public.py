from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from typing import List, Optional
from app.database import get_db
from app.models.match import Match
from app.models.prediction import Prediction
from app.models.team import Team

router = APIRouter(prefix="/api")

@router.get("/matches")
async def get_matches(
    league: Optional[str] = None,
    status: Optional[str] = "SCHEDULED",
    db: AsyncSession = Depends(get_db)
):
    """
    List upcoming matches. 
    Only shows predictions if they are published.
    """
    query = select(Match).where(Match.status == status)
    if league:
        query = query.where(Match.league_code == league)
    
    result = await db.execute(query)
    matches = result.scalars().all()
    
    # In a real app, we'd use a more efficient join or subquery
    return matches

@router.get("/matches/{match_id}/prediction")
async def get_match_prediction(match_id: int, db: AsyncSession = Depends(get_db)):
    """
    Fetch prediction for a specific match.
    CRITICAL: Only returns if is_published=True (Section 1.6)
    """
    query = select(Prediction).where(
        Prediction.match_id == match_id,
        Prediction.is_published == True
    )
    result = await db.execute(query)
    prediction = result.scalars().first()
    
    if not prediction:
        raise HTTPException(status_code=404, detail="Prediction not found or not published yet.")
        
    return prediction

@router.get("/leagues")
async def get_leagues():
    return ["PL", "PD", "BL1", "SA", "FL1"]
