from sqlalchemy import Column, Integer, String, DECIMAL, DateTime, ForeignKey, UniqueConstraint
from sqlalchemy.orm import relationship
from app.database import Base

class TeamFeature(Base):
    __tablename__ = "team_features"

    id = Column(Integer, primary_key=True, index=True)
    team_id = Column(Integer, ForeignKey("teams.id"))
    calculated_at = Column(DateTime(timezone=True), nullable=False)
    as_role = Column(String(10), nullable=False) # 'home' or 'away'
    
    form_last5 = Column(String(10))
    form_score = Column(DECIMAL(4,2))
    
    xg_avg_last5 = Column(DECIMAL(4,2))
    xg_against_avg_last5 = Column(DECIMAL(4,2))
    
    goals_scored_avg_last5 = Column(DECIMAL(4,2))
    goals_conceded_avg_last5 = Column(DECIMAL(4,2))
    
    corners_for_avg_last5 = Column(DECIMAL(4,2))
    corners_against_avg_last5 = Column(DECIMAL(4,2))
    
    yellows_avg_last5 = Column(DECIMAL(4,2))
    
    possession_avg_last5 = Column(DECIMAL(4,2))
    shots_on_target_avg_last5 = Column(DECIMAL(4,2))
    
    btts_rate_last10 = Column(DECIMAL(4,2))
    over25_rate_last10 = Column(DECIMAL(4,2))
    
    injured_count = Column(Integer, default=0)
    suspended_count = Column(Integer, default=0)

    __table_args__ = (
        UniqueConstraint('team_id', 'calculated_at', 'as_role', name='uix_team_features'),
    )

    # Relationships
    team = relationship("Team", back_populates="features")
