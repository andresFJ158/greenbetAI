from sqlalchemy import Column, Integer, DECIMAL, DateTime, ForeignKey
from sqlalchemy.sql import func
from sqlalchemy.orm import relationship
from app.database import Base

class MatchStats(Base):
    __tablename__ = "match_stats"

    id = Column(Integer, primary_key=True, index=True)
    match_id = Column(Integer, ForeignKey("matches.id"), unique=True)
    
    goals_home = Column(Integer)
    goals_away = Column(Integer)
    goals_ht_home = Column(Integer)
    goals_ht_away = Column(Integer)
    
    xg_home = Column(DECIMAL(4,2))
    xg_away = Column(DECIMAL(4,2))
    
    corners_home = Column(Integer)
    corners_away = Column(Integer)
    
    yellow_home = Column(Integer)
    yellow_away = Column(Integer)
    red_home = Column(Integer)
    red_away = Column(Integer)
    
    possession_home = Column(DECIMAL(4,1))
    possession_away = Column(DECIMAL(4,1))
    shots_home = Column(Integer)
    shots_away = Column(Integer)
    shots_on_target_home = Column(Integer)
    shots_on_target_away = Column(Integer)
    
    fouls_home = Column(Integer)
    fouls_away = Column(Integer)
    
    offsides_home = Column(Integer)
    offsides_away = Column(Integer)
    
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    # Relationships
    match = relationship("Match", back_populates="stats")
