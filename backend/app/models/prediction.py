from sqlalchemy import Column, Integer, String, DECIMAL, Boolean, DateTime, ForeignKey, Text
from sqlalchemy.sql import func
from sqlalchemy.orm import relationship
from app.database import Base

class Prediction(Base):
    __tablename__ = "predictions"

    id = Column(Integer, primary_key=True, index=True)
    match_id = Column(Integer, ForeignKey("matches.id"), unique=True)
    model_version = Column(String(64), nullable=False)
    generated_at = Column(DateTime(timezone=True), server_default=func.now())
    
    # === GOLES ===
    predicted_fthg = Column(DECIMAL(4,2))
    predicted_ftag = Column(DECIMAL(4,2))
    predicted_total_goals = Column(DECIMAL(4,2))
    prob_over_05 = Column(DECIMAL(4,2))
    prob_over_15 = Column(DECIMAL(4,2))
    prob_over_25 = Column(DECIMAL(4,2))
    prob_over_35 = Column(DECIMAL(4,2))
    prob_under_25 = Column(DECIMAL(4,2))
    prob_btts = Column(DECIMAL(4,2))
    prob_clean_sheet_home = Column(DECIMAL(4,2))
    prob_clean_sheet_away = Column(DECIMAL(4,2))

    # === RESULTADO 1X2 ===
    prob_home_win = Column(DECIMAL(4,2))
    prob_draw = Column(DECIMAL(4,2))
    prob_away_win = Column(DECIMAL(4,2))
    prob_double_1x = Column(DECIMAL(4,2))
    prob_double_x2 = Column(DECIMAL(4,2))
    prob_double_12 = Column(DECIMAL(4,2))

    # === PRIMER TIEMPO ===
    predicted_ht_goals_home = Column(DECIMAL(4,2))
    predicted_ht_goals_away = Column(DECIMAL(4,2))
    predicted_ht_total_goals = Column(DECIMAL(4,2))
    prob_ht_over_05 = Column(DECIMAL(4,2))
    prob_ht_over_15 = Column(DECIMAL(4,2))
    prob_ht_home = Column(DECIMAL(4,2))
    prob_ht_draw = Column(DECIMAL(4,2))
    prob_ht_away = Column(DECIMAL(4,2))
    prob_htft_hh = Column(DECIMAL(4,2))
    prob_htft_hd = Column(DECIMAL(4,2))
    prob_htft_ha = Column(DECIMAL(4,2))
    prob_htft_dh = Column(DECIMAL(4,2))
    prob_htft_dd = Column(DECIMAL(4,2))
    prob_htft_da = Column(DECIMAL(4,2))
    prob_htft_ah = Column(DECIMAL(4,2))
    prob_htft_ad = Column(DECIMAL(4,2))
    prob_htft_aa = Column(DECIMAL(4,2))

    # === TIROS ===
    predicted_shots_home = Column(DECIMAL(4,2))
    predicted_shots_away = Column(DECIMAL(4,2))
    predicted_shots_total = Column(DECIMAL(4,2))
    predicted_sot_home = Column(DECIMAL(4,2))
    predicted_sot_away = Column(DECIMAL(4,2))
    predicted_sot_total = Column(DECIMAL(4,2))
    prob_most_shots_home = Column(DECIMAL(4,2))
    prob_most_shots_away = Column(DECIMAL(4,2))

    # === CORNERS ===
    predicted_corners_home = Column(DECIMAL(4,2))
    predicted_corners_away = Column(DECIMAL(4,2))
    predicted_corners_total = Column(DECIMAL(4,2))
    prob_corners_over_75 = Column(DECIMAL(4,2))
    prob_corners_over_85 = Column(DECIMAL(4,2))
    prob_corners_over_95 = Column(DECIMAL(4,2))
    prob_corners_over_105 = Column(DECIMAL(4,2))
    prob_most_corners_home = Column(DECIMAL(4,2))
    prob_most_corners_away = Column(DECIMAL(4,2))
    predicted_corners_diff = Column(DECIMAL(4,2))

    # === TARJETAS Y FALTAS ===
    predicted_yellows_home = Column(DECIMAL(4,2))
    predicted_yellows_away = Column(DECIMAL(4,2))
    predicted_yellows_total = Column(DECIMAL(4,2))
    predicted_reds_home = Column(DECIMAL(4,2))
    predicted_reds_away = Column(DECIMAL(4,2))
    prob_any_red = Column(DECIMAL(4,2))
    predicted_booking_pts_home = Column(DECIMAL(4,2))
    predicted_booking_pts_away = Column(DECIMAL(4,2))
    predicted_booking_pts_total = Column(DECIMAL(4,2))
    predicted_fouls_home = Column(DECIMAL(4,2))
    predicted_fouls_away = Column(DECIMAL(4,2))
    predicted_fouls_total = Column(DECIMAL(4,2))

    overall_confidence = Column(DECIMAL(4,2))
    
    ai_summary = Column(Text)
    ai_summary_generated_at = Column(DateTime(timezone=True))
    
    is_published = Column(Boolean, default=False)
    published_at = Column(DateTime(timezone=True))

    # Relationships
    match = relationship("Match", back_populates="prediction")
    logs = relationship("ModelLog", back_populates="prediction")
