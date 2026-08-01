from sqlalchemy import Column, Integer, DateTime, ForeignKey, UniqueConstraint, CheckConstraint
from sqlalchemy.sql import func
from sqlalchemy.orm import relationship
from app.database import Base

class TriviaPrediction(Base):
    __tablename__ = "trivia_predictions"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    match_id = Column(Integer, ForeignKey("matches.id", ondelete="CASCADE"), nullable=False)
    home_goals = Column(Integer, nullable=False)
    away_goals = Column(Integer, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    # Constraints
    __table_args__ = (
        UniqueConstraint("user_id", "match_id", name="uq_user_match_prediction"),
        CheckConstraint("home_goals >= 0 AND home_goals <= 5", name="check_home_goals_range"),
        CheckConstraint("away_goals >= 0 AND away_goals <= 5", name="check_away_goals_range"),
    )

    # Relationships
    user = relationship("User", back_populates="trivia_predictions")
    match = relationship("Match", back_populates="trivia_predictions")
