from sqlalchemy import Column, Integer, String, DateTime
from sqlalchemy.sql import func
from sqlalchemy.orm import relationship
from app.database import Base

class Team(Base):
    __tablename__ = "teams"

    id = Column(Integer, primary_key=True, index=True)
    api_id = Column(Integer, unique=True, index=True, nullable=False)
    name = Column(String(150), nullable=False)
    short_name = Column(String(10))
    logo_url = Column(String)
    league_code = Column(String(10), nullable=False)
    country = Column(String(50))
    data_source = Column(String(32))
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    # Relationships
    home_matches = relationship("Match", foreign_keys="Match.home_team_id", back_populates="home_team")
    away_matches = relationship("Match", foreign_keys="Match.away_team_id", back_populates="away_team")
    features = relationship("TeamFeature", back_populates="team")
