from pydantic import BaseModel
from datetime import datetime
from typing import Optional, List

class TeamBase(BaseModel):
    name: str
    short_name: Optional[str]
    logo_url: Optional[str]

class MatchBase(BaseModel):
    api_id: int
    league_code: str
    match_date: datetime
    status: str

class PredictionResponse(BaseModel):
    id: int
    match_id: int
    prob_home_win: float
    prob_draw: float
    prob_away_win: float
    prob_btts: float
    prob_over25: float
    overall_confidence: float
    ai_summary: Optional[str]
    is_published: bool

    class Config:
        from_attributes = True

class MatchResponse(MatchBase):
    id: int
    home_team: TeamBase
    away_team: TeamBase
    prediction: Optional[PredictionResponse]

    class Config:
        from_attributes = True
