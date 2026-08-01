"""
Dataset Sync Service — Sincroniza los datos desde la Dataset API externa hacia la DB local de GreenBetAI.
"""

import httpx
import logging
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import text
from datetime import datetime
from app.services.ingest import upsert_dataset_matches
from app.config import settings

logger = logging.getLogger(__name__)

async def sync_all_from_dataset_api(db: AsyncSession):
    """
    Trae todos los partidos (FINISHED y SCHEDULED) desde la Dataset API
    y los sincroniza con la base de datos local.
    """
    logger.info("Iniciando sincronización desde Dataset API...")
    
    try:
        async with httpx.AsyncClient() as client:
            # 1. Traer partidos programados (SCHEDULED) - suelen ser pocos
            resp_s = await client.get(f"{settings.API_BASE_URL}/api/dataset/matches?status=SCHEDULED&limit=5000", timeout=30.0)
            matches_s = resp_s.json().get("matches", [])
            
            # 2. Traer partidos finalizados (FINISHED) - pueden ser muchísimos
            # Para evitar OOM, podríamos paginar si la API lo permite, 
            # pero aquí la API parece devolver todo en un bloque. 
            # Al menos vamos a procesar el guardado en bloques.
            resp_f = await client.get(f"{settings.API_BASE_URL}/api/dataset/matches?status=FINISHED&limit=100000", timeout=60.0)
            matches_f = resp_f.json().get("matches", [])
            
            all_matches = matches_s + matches_f # Priorizamos SCHEDULED
            
            if not all_matches:
                logger.info("No hay partidos nuevos en la Dataset API.")
                return 0

            total_inserted = 0
            batch_size = 1000
            
            for i in range(0, len(all_matches), batch_size):
                chunk = all_matches[i:i + batch_size]
                batch_data = []
                
                for m in chunk:
                    batch_data.append({
                        "api_id": m["fixture_id"],
                        "home_team_name": m["home_team_name"],
                        "away_team_name": m["away_team_name"],
                        "league_code": m["league_code"],
                        "season": m["season"],
                        "match_date": datetime.fromisoformat(m["starting_at"].replace('Z', '+00:00')) if m.get("starting_at") else None,
                        "status": m["status"],
                        "data_source": m.get("data_source", "dataset-api"),
                        "stats": {
                            "goals_home": m.get("goals_home"),
                            "goals_away": m.get("goals_away"),
                            "goals_ht_home": m.get("goals_ht_home"),
                            "goals_ht_away": m.get("goals_ht_away"),
                            "shots_home": m.get("shots_home"),
                            "shots_away": m.get("shots_away"),
                            "shots_on_target_home": m.get("shots_on_target_home"),
                            "shots_on_target_away": m.get("shots_on_target_away"),
                            "corners_home": m.get("corners_home"),
                            "corners_away": m.get("corners_away"),
                            "yellow_home": m.get("yellow_home"),
                            "yellow_away": m.get("yellow_away"),
                            "red_home": m.get("red_home"),
                            "red_away": m.get("red_away"),
                            "xg_home": m.get("xg_home"),
                            "xg_away": m.get("xg_away")
                        } if m["status"] == "FINISHED" else None
                    })

                inserted = await upsert_dataset_matches(db, batch_data)
                await db.commit() # Commit cada batch para liberar memoria/locks
                total_inserted += inserted
                logger.info("Progreso de sincronización: %d/%d partidos.", total_inserted, len(all_matches))

            # 3. Cerrar publicaciones activas de partidos ya finalizados
            closed_res = await db.execute(text("""
                UPDATE predictions p
                SET is_published = FALSE
                FROM matches m
                WHERE p.match_id = m.id
                  AND p.is_published = TRUE
                  AND m.status = 'FINISHED'
                RETURNING p.match_id
            """))
            closed_count = len(closed_res.scalars().all())
            if closed_count:
                await db.commit()
                logger.info("Publicaciones cerradas por partido finalizado: %d", closed_count)

            logger.info("Sincronización completada exitosamente: %d partidos procesados.", total_inserted)
            return total_inserted

    except Exception as e:
        logger.error("Error crítico en la sincronización desde Dataset API: %s", e)
        # No re-raise aquí para evitar que el worker de BackgroundTasks muera silenciosamente si hay más tareas
        return 0
