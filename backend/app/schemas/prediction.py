from pydantic import BaseModel, Field
from typing import Optional
from decimal import Decimal

class PredictionUpdate(BaseModel):
    # === GOLES ===
    predicted_fthg: Optional[Decimal] = None
    predicted_ftag: Optional[Decimal] = None
    predicted_total_goals: Optional[Decimal] = None
    prob_over_05: Optional[Decimal] = None
    prob_over_15: Optional[Decimal] = None
    prob_over_25: Optional[Decimal] = None
    prob_over_35: Optional[Decimal] = None
    prob_under_25: Optional[Decimal] = None
    prob_btts: Optional[Decimal] = None
    prob_clean_sheet_home: Optional[Decimal] = None
    prob_clean_sheet_away: Optional[Decimal] = None

    # === RESULTADO 1X2 ===
    prob_home_win: Optional[Decimal] = None
    prob_draw: Optional[Decimal] = None
    prob_away_win: Optional[Decimal] = None
    prob_double_1x: Optional[Decimal] = None
    prob_double_x2: Optional[Decimal] = None
    prob_double_12: Optional[Decimal] = None

    # === PRIMER TIEMPO ===
    predicted_ht_goals_home: Optional[Decimal] = None
    predicted_ht_goals_away: Optional[Decimal] = None
    predicted_ht_total_goals: Optional[Decimal] = None
    prob_ht_over_05: Optional[Decimal] = None
    prob_ht_over_15: Optional[Decimal] = None
    prob_ht_home: Optional[Decimal] = None
    prob_ht_draw: Optional[Decimal] = None
    prob_ht_away: Optional[Decimal] = None
    prob_htft_hh: Optional[Decimal] = None
    prob_htft_hd: Optional[Decimal] = None
    prob_htft_ha: Optional[Decimal] = None
    prob_htft_dh: Optional[Decimal] = None
    prob_htft_dd: Optional[Decimal] = None
    prob_htft_da: Optional[Decimal] = None
    prob_htft_ah: Optional[Decimal] = None
    prob_htft_ad: Optional[Decimal] = None
    prob_htft_aa: Optional[Decimal] = None

    # === TIROS ===
    predicted_shots_home: Optional[int] = None
    predicted_shots_away: Optional[int] = None
    predicted_shots_total: Optional[int] = None
    predicted_sot_home: Optional[int] = None
    predicted_sot_away: Optional[int] = None
    predicted_sot_total: Optional[int] = None
    prob_most_shots_home: Optional[Decimal] = None
    prob_most_shots_away: Optional[Decimal] = None

    # === CORNERS ===
    predicted_corners_home: Optional[int] = None
    predicted_corners_away: Optional[int] = None
    predicted_corners_total: Optional[int] = None
    prob_corners_over_75: Optional[Decimal] = None
    prob_corners_over_85: Optional[Decimal] = None
    prob_corners_over_95: Optional[Decimal] = None
    prob_corners_over_105: Optional[Decimal] = None
    prob_most_corners_home: Optional[Decimal] = None
    prob_most_corners_away: Optional[Decimal] = None
    predicted_corners_diff: Optional[Decimal] = None

    # === TARJETAS Y FALTAS ===
    predicted_yellows_home: Optional[int] = None
    predicted_yellows_away: Optional[int] = None
    predicted_yellows_total: Optional[int] = None
    predicted_reds_home: Optional[Decimal] = None
    predicted_reds_away: Optional[Decimal] = None
    prob_any_red: Optional[Decimal] = None
    predicted_booking_pts_home: Optional[int] = None
    predicted_booking_pts_away: Optional[int] = None
    predicted_booking_pts_total: Optional[int] = None
    predicted_fouls_home: Optional[int] = None
    predicted_fouls_away: Optional[int] = None
    predicted_fouls_total: Optional[int] = None

    overall_confidence: Optional[Decimal] = None
    ai_summary: Optional[str] = None
