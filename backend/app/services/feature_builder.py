import pandas as pd
from datetime import datetime
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from sqlalchemy import desc
from app.models.match import Match
from app.models.match_stats import MatchStats
from app.models.team_features import TeamFeature

async def calculate_form_score(results: list) -> float:
    """
    Weighted form score: W=1.0, D=0.4, L=0.0. 
    More recent matches weigh more.
    """
    if not results:
        return 0.0
    
    weights = [1.0, 0.8, 0.6, 0.4, 0.2]
    score = 0.0
    total_weight = 0.0
    
    for i, res in enumerate(results[:5]):
        val = 1.0 if res == 'W' else 0.4 if res == 'D' else 0.0
        score += val * weights[i]
        total_weight += weights[i]
        
    return round(score / total_weight, 2)

async def build_features_for_match(db: AsyncSession, match_id: int):
    """
    Calculates and saves team_features for both teams after a match.
    """
    result = await db.execute(select(Match).where(Match.id == match_id))
    match = result.scalars().first()
    if not match:
        return

    for team_id, role in [(match.home_team_id, 'home'), (match.away_team_id, 'away')]:
        # Get last 10 matches for this team in this role
        query = select(Match, MatchStats).join(MatchStats).where(
            (Match.status == 'FINISHED'),
            ((Match.home_team_id == team_id) if role == 'home' else (Match.away_team_id == team_id))
        ).order_by(desc(Match.match_date)).limit(10)
        
        res = await db.execute(query)
        matches_stats = res.all()
        
        if not matches_stats:
            continue
            
        df = []
        for m, s in matches_stats:
            is_home = m.home_team_id == team_id
            goals_for = s.goals_home if is_home else s.goals_away
            goals_ag = s.goals_away if is_home else s.goals_home
            
            outcome = 'W' if goals_for > goals_ag else 'D' if goals_for == goals_ag else 'L'
            
            df.append({
                'outcome': outcome,
                'xg_for': float(s.xg_home or 0) if is_home else float(s.xg_away or 0),
                'xg_ag': float(s.xg_away or 0) if is_home else float(s.xg_home or 0),
                'goals_for': goals_for,
                'goals_ag': goals_ag,
                'corners_for': s.corners_home if is_home else s.corners_away,
                'corners_ag': s.corners_away if is_home else s.corners_home,
                'yellows': s.yellow_home if is_home else s.yellow_away,
                'possession': float(s.possession_home or 0) if is_home else float(s.possession_away or 0),
                'shots_on': s.shots_on_target_home if is_home else s.shots_on_target_away,
                'btts': goals_for > 0 and goals_ag > 0,
                'over25': (goals_for + goals_ag) > 2.5
            })
            
        pdf = pd.DataFrame(df)
        last5 = pdf.head(5)
        
        feature = TeamFeature(
            team_id=team_id,
            calculated_at=datetime.utcnow(),
            as_role=role,
            form_last5="".join(pdf['outcome'].head(5).tolist()),
            form_score=await calculate_form_score(pdf['outcome'].tolist()),
            xg_avg_last5=round(last5['xg_for'].mean(), 2),
            xg_against_avg_last5=round(last5['xg_ag'].mean(), 2),
            goals_scored_avg_last5=round(last5['goals_for'].mean(), 2),
            goals_conceded_avg_last5=round(last5['goals_ag'].mean(), 2),
            corners_for_avg_last5=round(last5['corners_for'].mean(), 2),
            corners_against_avg_last5=round(last5['corners_ag'].mean(), 2),
            yellows_avg_last5=round(last5['yellows'].mean(), 2),
            possession_avg_last5=round(last5['possession'].mean(), 2),
            shots_on_target_avg_last5=round(last5['shots_on'].mean(), 2),
            btts_rate_last10=round(pdf['btts'].mean(), 2),
            over25_rate_last10=round(pdf['over25'].mean(), 2)
        )
        
        db.add(feature)
    
    await db.commit()
