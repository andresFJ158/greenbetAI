from typing import Optional, List
from fastapi import APIRouter, Depends, Query, HTTPException, UploadFile, File
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import text
from datetime import datetime, timezone
import csv
import io

from app.database import get_db
from app.services.ingest import upsert_dataset_matches

class LeagueIngest(BaseModel):
    code: str
    name: str
    country: Optional[str] = None

class ManualMatchIngest(BaseModel):
    league_code: str
    home_team_name: str
    away_team_name: str
    match_date: datetime
    season: str
    venue: Optional[str] = None
    referee: Optional[str] = None


class MatchStatsIngest(BaseModel):
    goals_home: Optional[int] = None
    goals_away: Optional[int] = None
    goals_ht_home: Optional[int] = None
    goals_ht_away: Optional[int] = None
    xg_home: Optional[float] = None
    xg_away: Optional[float] = None
    possession_home: Optional[float] = None
    possession_away: Optional[float] = None
    shots_home: Optional[int] = None
    shots_away: Optional[int] = None
    shots_on_target_home: Optional[int] = None
    shots_on_target_away: Optional[int] = None
    corners_home: Optional[int] = None
    corners_away: Optional[int] = None
    yellow_home: Optional[int] = None
    yellow_away: Optional[int] = None
    red_home: Optional[int] = None
    red_away: Optional[int] = None
    fouls_home: Optional[int] = None
    fouls_away: Optional[int] = None
    offsides_home: Optional[int] = None
    offsides_away: Optional[int] = None

class MatchIngest(BaseModel):
    api_id: int
    home_team_name: str
    away_team_name: str
    league_code: str
    season: str
    match_date: datetime
    status: str = "FINISHED"
    venue: Optional[str] = None
    referee: Optional[str] = None
    data_source: str
    stats: Optional[MatchStatsIngest] = None

router = APIRouter(prefix="/api/dataset", tags=["Dataset"])


@router.get("/summary")
async def get_dataset_summary(db: AsyncSession = Depends(get_db)):
    """
    Resumen del dataset disponible: total de partidos, ligas, temporadas y fuentes.
    Usado por el admin frontend para mostrar el estado del dataset.
    """
    result = await db.execute(text("""
        SELECT
            COUNT(m.id)                         AS total_matches,
            COUNT(DISTINCT m.league_code)        AS total_leagues,
            COUNT(DISTINCT m.season)             AS total_seasons,
            COUNT(DISTINCT m.data_source)        AS total_sources,
            COUNT(ms.id)                         AS matches_with_stats,
            MIN(m.match_date)                    AS oldest_match,
            MAX(m.match_date)                    AS newest_match
        FROM matches m
        LEFT JOIN match_stats ms ON ms.match_id = m.id
        WHERE m.status = 'FINISHED'
    """))
    row = result.mappings().first()

    # Desglose por liga
    leagues_result = await db.execute(text("""
        SELECT
            m.league_code,
            COUNT(m.id) AS matches,
            COUNT(ms.id) AS with_stats,
            MIN(m.season) AS first_season,
            MAX(m.season) AS last_season
        FROM matches m
        LEFT JOIN match_stats ms ON ms.match_id = m.id
        WHERE m.status = 'FINISHED'
        GROUP BY m.league_code
        ORDER BY matches DESC
    """))
    leagues = [dict(r) for r in leagues_result.mappings().all()]

    # Desglose por fuente
    sources_result = await db.execute(text("""
        SELECT
            COALESCE(data_source, 'unknown') AS source,
            COUNT(*) AS matches
        FROM matches
        WHERE status = 'FINISHED'
        GROUP BY data_source
        ORDER BY matches DESC
    """))
    sources = [dict(r) for r in sources_result.mappings().all()]

    return {
        "summary": {
            "total_matches": int(row["total_matches"]),
            "matches_with_stats": int(row["matches_with_stats"]),
            "total_leagues": int(row["total_leagues"]),
            "total_seasons": int(row["total_seasons"]),
            "total_sources": int(row["total_sources"]),
            "oldest_match": row["oldest_match"].isoformat() if row["oldest_match"] else None,
            "newest_match": row["newest_match"].isoformat() if row["newest_match"] else None,
        },
        "leagues": leagues,
        "sources": sources,
    }


@router.get("/matches")
async def get_dataset_matches(
    league_code: Optional[str] = Query(None, description="Filtrar por liga, ej: PL, BL1, WC2006"),
    season: Optional[str] = Query(None, description="Filtrar por temporada, ej: 2023-24, 2006"),
    data_source: Optional[str] = Query(None, description="Filtrar por fuente, ej: football-datasets"),
    status: Optional[str] = Query("FINISHED", description="Filtrar por estado: FINISHED o SCHEDULED"),
    stats_only: bool = Query(True, description="Solo partidos con estadísticas completas"),
    limit: int = Query(50000, le=100000),
    offset: int = Query(0, ge=0),
    db: AsyncSession = Depends(get_db),
):
    """
    Devuelve el dataset de partidos en formato listo para ML.
    Cada fila incluye identificadores de equipo, resultado y estadísticas de partido.

    Usado por:
    - ml-engine/pipeline.py  (entrenamiento)
    - admin frontend          (sync & train panel)
    """
    join_type = "JOIN" if (stats_only and status == "FINISHED") else "LEFT JOIN"

    filters = []
    params: dict = {"lim": limit, "off": offset}

    if status:
        filters.append("m.status = :status")
        params["status"] = status
    
    if league_code:
        filters.append("m.league_code = :league_code")
        params["league_code"] = league_code
    if season:
        filters.append("m.season = :season")
        params["season"] = season
    if data_source:
        filters.append("m.data_source = :data_source")
        params["data_source"] = data_source
    if stats_only:
        filters.append("ms.goals_home IS NOT NULL")

    where = " AND ".join(filters)

    query = text(f"""
        SELECT
            m.id                             AS fixture_id,
            m.home_team_id,
            m.away_team_id,
            ht.name                          AS home_team_name,
            at2.name                         AS away_team_name,
            m.match_date                     AS starting_at,
            m.league_code,
            m.season,
            m.matchday,
            m.status,
            m.data_source,
            -- Resultado
            ms.goals_home,
            ms.goals_away,
            ms.goals_ht_home,
            ms.goals_ht_away,
            -- xG
            ms.xg_home,
            ms.xg_away,
            -- Posesión y tiros
            ms.possession_home,
            ms.possession_away,
            ms.shots_home,
            ms.shots_away,
            ms.shots_on_target_home,
            ms.shots_on_target_away,
            -- Corners
            ms.corners_home,
            ms.corners_away,
            -- Tarjetas
            ms.yellow_home,
            ms.yellow_away,
            ms.red_home,
            ms.red_away,
            -- Faltas / Offsides
            ms.fouls_home,
            ms.fouls_away,
            ms.offsides_home,
            ms.offsides_away
        FROM matches m
        {join_type} match_stats ms ON ms.match_id = m.id
        JOIN teams ht  ON ht.id  = m.home_team_id
        JOIN teams at2 ON at2.id = m.away_team_id
        WHERE {where}
        ORDER BY m.match_date ASC
        LIMIT :lim OFFSET :off
    """)

    result = await db.execute(query, params)
    rows = result.mappings().all()

    # Count total (sin limit)
    count_q = text(f"""
        SELECT COUNT(*) AS total
        FROM matches m
        {join_type} match_stats ms ON ms.match_id = m.id
        WHERE {where}
    """)
    count_params = {k: v for k, v in params.items() if k not in ("lim", "off")}
    count_res = await db.execute(count_q, count_params)
    total = count_res.scalar()

    def serialize(row):
        d = dict(row)
        if d.get("starting_at"):
            d["starting_at"] = d["starting_at"].isoformat()
        return d

    return {
        "total": total,
        "offset": offset,
        "limit": limit,
        "matches": [serialize(r) for r in rows],
    }


@router.get("/teams")
async def get_dataset_teams(
    league_code: Optional[str] = Query(None),
    db: AsyncSession = Depends(get_db),
):
    """Lista de equipos con sus IDs internos — útil para mapear IDs del modelo."""
    filters = []
    params = {}
    if league_code:
        filters.append("league_code = :league_code")
        params["league_code"] = league_code

    where = "WHERE " + " AND ".join(filters) if filters else ""
    result = await db.execute(text(f"""
        SELECT id, api_id, name, short_name, league_code, country, data_source
        FROM teams
        {where}
        ORDER BY league_code, name
    """), params)
    return {"teams": [dict(r) for r in result.mappings().all()]}


@router.post("/ingest")
async def ingest_matches(
    matches: List[MatchIngest],
    db: AsyncSession = Depends(get_db)
):
    """
    Recibe una lista de partidos con estadísticas para alimentar el dataset.
    Realiza upsert de equipos y partidos basado en api_id.
    """
    inserted = 0
    updated = 0
    
    async with db.begin():
        processed = await upsert_dataset_matches(
            db, 
            [m.model_dump() for m in matches]
        )

    return {"status": "ok", "processed": processed}


@router.post("/ingest/csv")
async def ingest_csv(
    file: UploadFile = File(...),
    league_code: str = Query(..., description="Código de la liga (ej: PL, WC2006)"),
    season: Optional[str] = Query(None),
    db: AsyncSession = Depends(get_db)
):
    """
    Ingesta datos desde un archivo CSV (formato football-datasets).
    Permite cargar el dataset liga por liga.
    """
    content = await file.read()
    try:
        text_io = io.StringIO(content.decode("utf-8", errors="replace"))
    except Exception:
        raise HTTPException(status_code=400, detail="Error al decodificar el archivo CSV.")

    reader = csv.DictReader(text_io)
    batch_data = []

    def _int(v):
        try: return int(float(str(v).strip()))
        except (ValueError, TypeError): return None

    for i, row in enumerate(reader, 1):
        date_raw = (row.get("Date") or row.get("date") or "").strip()[:10]
        home = (row.get("HomeTeam") or row.get("home_team") or "").strip()
        away = (row.get("AwayTeam") or row.get("away_team") or "").strip()
        if not all([date_raw, home, away]):
            continue

        try:
            from datetime import datetime as dt
            match_date = dt.strptime(date_raw, "%Y-%m-%d").replace(tzinfo=timezone.utc)
        except ValueError:
            continue

        season_label = season or date_raw[:4]
        # Generamos un api_id único basado en los datos si no viene uno
        m_api_id = abs(hash(f"csv|{league_code}|{season_label}|{date_raw}|{home}|{away}")) % (2**31)

        fthg = _int(row.get("FTHG"))
        ftag = _int(row.get("FTAG"))
        
        # Si no hay goles definidos, asumimos que es un partido próximo (SCHEDULED)
        match_status = "FINISHED" if (fthg is not None and ftag is not None) else "SCHEDULED"

        batch_data.append({
            "api_id": m_api_id,
            "home_team_name": home,
            "away_team_name": away,
            "league_code": league_code,
            "season": season_label,
            "match_date": match_date,
            "status": match_status,
            "data_source": f"csv-upload-{league_code}",
            "stats": {
                "goals_home": fthg,
                "goals_away": ftag,
                "goals_ht_home": _int(row.get("HTHG")),
                "goals_ht_away": _int(row.get("HTAG")),
                "shots_home": _int(row.get("HS")),
                "shots_away": _int(row.get("AS")),
                "shots_on_target_home": _int(row.get("HST")),
                "shots_on_target_away": _int(row.get("AST")),
                "fouls_home": _int(row.get("HF")),
                "fouls_away": _int(row.get("AF")),
                "corners_home": _int(row.get("HC")),
                "corners_away": _int(row.get("AC")),
                "yellow_home": _int(row.get("HY")),
                "yellow_away": _int(row.get("AY")),
                "red_home": _int(row.get("HR")),
                "red_away": _int(row.get("AR")),
            } if match_status == "FINISHED" else None
        })

    async with db.begin():
        inserted = await upsert_dataset_matches(db, batch_data)

    return {
        "status": "ok",
        "processed": inserted,
        "league_code": league_code,
        "season": season
    }


@router.get("/leagues-list")
async def list_leagues(db: AsyncSession = Depends(get_db)):
    """Lista todas las ligas configuradas en el sistema."""
    result = await db.execute(text("SELECT code, name, country, is_active FROM leagues ORDER BY name"))
    return {"leagues": [dict(r) for r in result.mappings().all()]}


@router.post("/leagues")
async def create_league(league: LeagueIngest, db: AsyncSession = Depends(get_db)):
    """Crea una nueva liga."""
    try:
        await db.execute(text("""
            INSERT INTO leagues (code, name, country)
            VALUES (:code, :name, :country)
            ON CONFLICT (code) DO UPDATE SET
                name = EXCLUDED.name,
                country = EXCLUDED.country
        """), league.model_dump())
        await db.commit()
        return {"status": "ok", "message": f"Liga {league.code} creada/actualizada."}
    except Exception as e:
        await db.rollback()
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/match")
async def create_manual_match(match: ManualMatchIngest, db: AsyncSession = Depends(get_db)):
    """Crea un partido manualmente (usualmente para partidos próximos)."""
    # Usamos la misma lógica de ingesta centralizada
    m_data = {
        "api_id": abs(hash(f"manual|{match.league_code}|{match.match_date}|{match.home_team_name}|{match.away_team_name}")) % (2**31),
        "home_team_name": match.home_team_name,
        "away_team_name": match.away_team_name,
        "league_code": match.league_code,
        "season": match.season,
        "match_date": match.match_date,
        "status": "SCHEDULED",
        "venue": match.venue,
        "referee": match.referee,
        "data_source": "manual-entry",
        "stats": None
    }
    
    try:
        async with db.begin():
            inserted = await upsert_dataset_matches(db, [m_data])
        return {"status": "ok", "message": "Partido creado exitosamente."}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
