from sqlalchemy import Column, Integer, String, DateTime, ForeignKey
from sqlalchemy.sql import func
from sqlalchemy.orm import relationship
from app.database import Base

class Match(Base):
    __tablename__ = "matches"

    id = Column(Integer, primary_key=True, index=True)
    api_id = Column(Integer, unique=True, index=True, nullable=False)
    home_team_id = Column(Integer, ForeignKey("teams.id"))
    away_team_id = Column(Integer, ForeignKey("teams.id"))
    league_code = Column(String(10), nullable=False)
    season = Column(String(20), nullable=False)
    match_date = Column(DateTime(timezone=True), nullable=False)
    status = Column(String(20), default="SCHEDULED")
    matchday = Column(Integer)
    venue = Column(String(100))
    referee = Column(String(120))
    data_source = Column(String(32))
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    # Relationships
    home_team = relationship("Team", foreign_keys=[home_team_id], back_populates="home_matches")
    away_team = relationship("Team", foreign_keys=[away_team_id], back_populates="away_matches")
    stats = relationship("MatchStats", back_populates="match", uselist=False)
    prediction = relationship("Prediction", back_populates="match", uselist=False)
    logs = relationship("ModelLog", back_populates="match")
    trivia_predictions = relationship("TriviaPrediction", back_populates="match", cascade="all, delete-orphan")
