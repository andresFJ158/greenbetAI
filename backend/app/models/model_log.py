from sqlalchemy import Column, Integer, String, DECIMAL, Boolean, DateTime, ForeignKey
from sqlalchemy.sql import func
from sqlalchemy.orm import relationship
from app.database import Base

class ModelLog(Base):
    __tablename__ = "model_logs"

    id = Column(Integer, primary_key=True, index=True)
    prediction_id = Column(Integer, ForeignKey("predictions.id"))
    match_id = Column(Integer, ForeignKey("matches.id"))
    model_version = Column(String(64), nullable=False)
    logged_at = Column(DateTime(timezone=True), server_default=func.now())
    
    error_xg_home = Column(DECIMAL(4,2))
    error_xg_away = Column(DECIMAL(4,2))
    error_corners = Column(Integer)
    error_yellows = Column(Integer)
    
    hit_home_win = Column(Boolean)
    hit_draw = Column(Boolean)
    hit_away_win = Column(Boolean)
    hit_btts = Column(Boolean)
    hit_over25 = Column(Boolean)
    hit_over95_corners = Column(Boolean)
    
    mae_total = Column(DECIMAL(6,4))

    # Relationships
    prediction = relationship("Prediction", back_populates="logs")
    match = relationship("Match", back_populates="logs")
