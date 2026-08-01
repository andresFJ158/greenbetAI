from sqlalchemy import Column, Integer, String, DECIMAL, Boolean, DateTime, Text
from sqlalchemy.sql import func
from app.database import Base

class ModelVersion(Base):
    __tablename__ = "model_versions"

    id = Column(Integer, primary_key=True, index=True)
    version = Column(String(64), unique=True, nullable=False)
    trained_at = Column(DateTime(timezone=True), server_default=func.now())
    trained_by = Column(String(100))
    matches_in_training = Column(Integer)

    mae_xg = Column(DECIMAL(6, 4))
    accuracy_1x2 = Column(DECIMAL(4, 2))
    accuracy_btts = Column(DECIMAL(4, 2))
    accuracy_over25 = Column(DECIMAL(4, 2))
    accuracy_corners = Column(DECIMAL(4, 2))   # NEW
    brier_score_1x2 = Column(DECIMAL(6, 4))    # NEW — calibration metric

    notes = Column(Text)
    is_active = Column(Boolean, default=False)
