from sqlalchemy import text
from app.database import get_db

@router.get("/history-predictions")
async def list_history_predictions(db: AsyncSession = Depends(get_db)):
    """Lista el historial de partidos que finalizaron y tuvieron predicciones publicadas."""
    query = text("""
        SELECT 
            m.id, 
            m.match_date, 
            m.league_code,
            ht.name as home_team, 
            ht.logo_url as home_logo,
            at.name as away_team, 
            at.logo_url as away_logo,
            ms.goals_home as actual_goals_home,
            ms.goals_away as actual_goals_away,
            p.id as prediction_id,
            p.is_published,
            -- RESULTADO 1X2 Y DOBLE OPORTUNIDAD
            p.prob_home_win, p.prob_draw, p.prob_away_win,
            p.prob_double_1x, p.prob_double_x2, p.prob_double_12,
            -- GOLES FT
            p.predicted_fthg, p.predicted_ftag, p.predicted_total_goals,
            p.prob_over_05, p.prob_over_15, p.prob_over_25, p.prob_over_35, 
            p.prob_under_25, p.prob_btts, p.prob_clean_sheet_home, p.prob_clean_sheet_away,
            -- GENERAL
            p.overall_confidence, p.ai_summary
        FROM matches m
        JOIN teams ht ON m.home_team_id = ht.id
        JOIN teams at ON m.away_team_id = at.id
        JOIN predictions p ON m.id = p.match_id
        LEFT JOIN match_stats ms ON m.id = ms.match_id
        WHERE m.status = 'FINISHED' AND p.is_published = True
        ORDER BY m.match_date DESC
        LIMIT 200
    """)
    result = await db.execute(query)
    return result.mappings().all()
