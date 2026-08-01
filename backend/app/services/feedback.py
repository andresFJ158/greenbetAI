from sqlalchemy.ext.asyncio import AsyncSession
from app.models.prediction import Prediction
from app.models.match_stats import MatchStats
from app.models.model_log import ModelLog

def calculate_feedback(prediction: Prediction, stats: MatchStats) -> ModelLog:
    actual_over25 = (stats.goals_home + stats.goals_away) > 2.5
    actual_btts = stats.goals_home > 0 and stats.goals_away > 0
    actual_over95c = (stats.corners_home + stats.corners_away) > 9.5

    # Actual result 1X2
    if stats.goals_home > stats.goals_away:
        actual_result = 'home'
    elif stats.goals_home < stats.goals_away:
        actual_result = 'away'
    else:
        actual_result = 'draw'

    # Predicted result (highest prob)
    probs = [
        ('home', float(prediction.prob_home_win)),
        ('draw', float(prediction.prob_draw)),
        ('away', float(prediction.prob_away_win))
    ]
    predicted_result = max(probs, key=lambda x: x[1])[0]

    # Calculate errors
    err_xg_h = round(float(prediction.pred_xg_home) - float(stats.xg_home), 2) if stats.xg_home else None
    err_xg_a = round(float(prediction.pred_xg_away) - float(stats.xg_away), 2) if stats.xg_away else None
    
    avg_corners_pred = (prediction.pred_corners_total_low + prediction.pred_corners_total_high) / 2
    err_corners = int(avg_corners_pred - (stats.corners_home + stats.corners_away))
    
    avg_yellows_pred = (prediction.pred_yellows_total_low + prediction.pred_yellows_total_high) / 2
    err_yellows = int(avg_yellows_pred - (stats.yellow_home + stats.yellow_away))

    # Calculate MAE total (simple average of absolute errors)
    errors = []
    if err_xg_h is not None: errors.append(abs(err_xg_h))
    if err_xg_a is not None: errors.append(abs(err_xg_a))
    # Normalize discrete errors to a comparable scale if needed, or just average
    errors.append(abs(err_corners) / 10.0) # scaling for MAE consistency
    errors.append(abs(err_yellows) / 5.0)
    
    mae = sum(errors) / len(errors) if errors else 0.0

    return ModelLog(
        prediction_id=prediction.id,
        match_id=prediction.match_id,
        model_version=prediction.model_version,
        error_xg_home=err_xg_h,
        error_xg_away=err_xg_a,
        error_corners=err_corners,
        error_yellows=err_yellows,
        hit_home_win=(actual_result == 'home' and predicted_result == 'home'),
        hit_draw=(actual_result == 'draw' and predicted_result == 'draw'),
        hit_away_win=(actual_result == 'away' and predicted_result == 'away'),
        hit_btts=(actual_btts == (float(prediction.prob_btts) >= 0.5)),
        hit_over25=(actual_over25 == (float(prediction.prob_over25) >= 0.5)),
        hit_over95_corners=(actual_over95c == (float(prediction.prob_over95_corners) >= 0.5)),
        mae_total=round(mae, 4)
    )

async def process_feedback_for_match(db: AsyncSession, match_id: int):
    pass

async def process_pending_feedback(db: AsyncSession):
    pass
