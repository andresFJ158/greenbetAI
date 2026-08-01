"""
Servicio centralizado de ingesta de datos.
Maneja la lógica de upsert para equipos, partidos y estadísticas.
"""

from __future__ import annotations

from typing import Optional, List
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import text
from datetime import datetime

async def upsert_dataset_matches(db: AsyncSession, matches_data: List[dict]):
    """
    Realiza la ingesta masiva de partidos. 
    `matches_data` debe seguir la estructura de MatchIngest (pero como dicts).
    """
    inserted = 0
    
    # Nota: No abrimos una transacción aquí porque el llamador (router) 
    # suele manejar el ciclo de vida de la sesión/transacción.
    
    for m in matches_data:
        # 1. Upsert Home Team
        # Usamos un hash estable para api_id si no viene de una API oficial
        h_api_id = m.get("home_team_api_id") or (abs(hash(f"team|{m['home_team_name']}|{m['league_code']}")) % (2**31))
        await db.execute(text("""
            INSERT INTO teams (api_id, name, league_code, data_source)
            VALUES (:aid, :name, :lc, :src)
            ON CONFLICT (api_id) DO UPDATE SET 
                name = EXCLUDED.name,
                league_code = EXCLUDED.league_code
        """), {"aid": h_api_id, "name": m["home_team_name"], "lc": m["league_code"], "src": m["data_source"]})
        
        h_id = (await db.execute(text("SELECT id FROM teams WHERE api_id = :aid"), {"aid": h_api_id})).scalar()

        # 2. Upsert Away Team
        a_api_id = m.get("away_team_api_id") or (abs(hash(f"team|{m['away_team_name']}|{m['league_code']}")) % (2**31))
        await db.execute(text("""
            INSERT INTO teams (api_id, name, league_code, data_source)
            VALUES (:aid, :name, :lc, :src)
            ON CONFLICT (api_id) DO UPDATE SET 
                name = EXCLUDED.name,
                league_code = EXCLUDED.league_code
        """), {"aid": a_api_id, "name": m["away_team_name"], "lc": m["league_code"], "src": m["data_source"]})
        
        a_id = (await db.execute(text("SELECT id FROM teams WHERE api_id = :aid"), {"aid": a_api_id})).scalar()

        # 3. Upsert Match
        await db.execute(text("""
            INSERT INTO matches (
                api_id, home_team_id, away_team_id, league_code, season, 
                match_date, status, venue, referee, data_source
            ) VALUES (
                :aid, :hid, :avid, :lc, :season, 
                :date, :status, :venue, :ref, :src
            )
            ON CONFLICT (api_id) DO UPDATE SET 
                status = EXCLUDED.status,
                match_date = EXCLUDED.match_date,
                season = EXCLUDED.season
        """), {
            "aid": m["api_id"], "hid": h_id, "avid": a_id, "lc": m["league_code"],
            "season": m["season"], "date": m["match_date"], "status": m.get("status", "FINISHED"),
            "venue": m.get("venue"), "ref": m.get("referee"), "src": m["data_source"]
        })
        
        m_id = (await db.execute(text("SELECT id FROM matches WHERE api_id = :aid"), {"aid": m["api_id"]})).scalar()

        # 4. Upsert Stats if provided
        stats = m.get("stats")
        if stats:
            await db.execute(text("""
                INSERT INTO match_stats (
                    match_id, goals_home, goals_away, goals_ht_home, goals_ht_away,
                    xg_home, xg_away, possession_home, possession_away,
                    shots_home, shots_away, shots_on_target_home, shots_on_target_away,
                    corners_home, corners_away, yellow_home, yellow_away,
                    red_home, red_away, fouls_home, fouls_away, offsides_home, offsides_away
                ) VALUES (
                    :mid, :gh, :ga, :ghh, :gha, :xh, :xa, :ph, :pa, :sh, :sa, :sth, :sta,
                    :ch, :ca, :yh, :ya, :rh, :ra, :fh, :fa, :oh, :oa
                )
                ON CONFLICT (match_id) DO UPDATE SET
                    goals_home = EXCLUDED.goals_home,
                    goals_away = EXCLUDED.goals_away,
                    xg_home = EXCLUDED.xg_home,
                    xg_away = EXCLUDED.xg_away,
                    possession_home = EXCLUDED.possession_home,
                    possession_away = EXCLUDED.possession_away,
                    shots_on_target_home = EXCLUDED.shots_on_target_home,
                    shots_on_target_away = EXCLUDED.shots_on_target_away,
                    corners_home = EXCLUDED.corners_home,
                    corners_away = EXCLUDED.corners_away
            """), {
                "mid": m_id, 
                "gh": stats.get("goals_home"), "ga": stats.get("goals_away"), 
                "ghh": stats.get("goals_ht_home"), "gha": stats.get("goals_ht_away"),
                "xh": stats.get("xg_home"), "xa": stats.get("xg_away"), 
                "ph": stats.get("possession_home"), "pa": stats.get("possession_away"),
                "sh": stats.get("shots_home"), "sa": stats.get("shots_away"), 
                "sth": stats.get("shots_on_target_home"), "sta": stats.get("shots_on_target_away"),
                "ch": stats.get("corners_home"), "ca": stats.get("corners_away"), 
                "yh": stats.get("yellow_home"), "ya": stats.get("yellow_away"),
                "rh": stats.get("red_home"), "ra": stats.get("red_away"), 
                "fh": stats.get("fouls_home"), "fa": stats.get("fouls_away"),
                "oh": stats.get("offsides_home"), "oa": stats.get("offsides_away")
            })
        
        inserted += 1
    return inserted
