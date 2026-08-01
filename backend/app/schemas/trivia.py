from pydantic import BaseModel, Field
from datetime import datetime
from typing import Optional, List

class TriviaPredictionBase(BaseModel):
    home_goals: int = Field(..., ge=0, le=5, description="Goals predicted for the home team")
    away_goals: int = Field(..., ge=0, le=5, description="Goals predicted for the away team")

class TriviaPredictionCreate(TriviaPredictionBase):
    pass

class TriviaPredictionResponse(TriviaPredictionBase):
    id: int
    user_id: int
    match_id: int
    created_at: datetime

    class Config:
        from_attributes = True

class TriviaPredictionAdminResponse(TriviaPredictionBase):
    id: int
    created_at: datetime
    username: str
    full_name: Optional[str] = None

    class Config:
        from_attributes = True

class TriviaMatchAdminResponse(BaseModel):
    match_id: int
    home_team: str
    away_team: str
    match_date: datetime
    predictions: List[TriviaPredictionAdminResponse]
