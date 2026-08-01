import asyncio
import logging
from openai import AsyncOpenAI
from duckduckgo_search import AsyncDDGS
from app.config import settings

logger = logging.getLogger(__name__)

# Initialize client only if API key exists
client = AsyncOpenAI(api_key=settings.OPENAI_API_KEY) if settings.OPENAI_API_KEY else None

AI_SUMMARY_PROMPT = """
Eres el Analista Híbrido de GreenBetAI, un experto en fútbol que combina predicciones matemáticas frías con el contexto humano más reciente.
Genera un análisis narrativo profesional (2-3 párrafos cortos) en español para el siguiente partido.

PARTIDO: {home_team} vs {away_team}
LIGA: {league_name}
FECHA: {match_date}

📊 1. DATOS MATEMÁTICOS DEL MODELO XGBOOST (LA VERDAD ABSOLUTA)
- xG esperado: {home_team} {pred_xg_home} | {away_team} {pred_xg_away}
- Probabilidades 1X2: Local {prob_home_win:.0%} | Empate {prob_draw:.0%} | Visita {prob_away_win:.0%}
- Goles (Over 2.5): {prob_over25:.0%} | Ambos Marcan (BTTS): {prob_btts:.0%}
- Tiros a Puerta Esperados: {home_team} {pred_sot_home} | {away_team} {pred_sot_away}
- Corners Esperados: Total {pred_corners_total} ({home_team} {pred_corners_home} | {away_team} {pred_corners_away})
- Forma Local (últimas 5): {home_form_last5} | Forma Visita: {away_form_last5}

🧠 2. CONTEXTO HUMANO Y NOTICIAS RECIENTES DE INTERNET (RECOLECTADO HOY)
Noticias recientes del {home_team}:
{home_news}

Noticias recientes del {away_team}:
{away_news}

INSTRUCCIONES DE REDACCIÓN:
- Combina la estadística matemática con el contexto de las noticias. 
- Si las noticias mencionan lesiones graves de estrellas, rotaciones o cansancio por copas, úsalo para explicar por qué las matemáticas podrían tener un sesgo o para reforzar la predicción del modelo.
- NUNCA inventes lesiones o datos que no estén en la sección de noticias de arriba. Si las noticias no dicen nada relevante, céntrate en la estadística pura.
- Divide el resumen usando títulos en negrita si lo deseas (Ej: **Perspectiva Matemática**, **Contexto y Lesiones**, **Veredicto Híbrido**).

IMPORTANTE: Al final incluye siempre este disclaimer en cursiva:
*Este análisis híbrido procesa datos predictivos y noticias recientes de internet. No constituye consejo financiero ni de apuesta. Juega con responsabilidad.*
"""

async def _fetch_news(team_name: str) -> str:
    """Busca noticias recientes en internet para un equipo usando DuckDuckGo."""
    try:
        query = f"{team_name} noticias hoy lesiones rotaciones futbol"
        async with AsyncDDGS() as ddgs:
            results = await ddgs.atext(query, max_results=3, safesearch="off")
            if not results:
                return "No hay noticias recientes relevantes detectadas."
            
            snippets = [f"- {r.get('title', '')}: {r.get('body', '')}" for r in results]
            return "\n".join(snippets)
    except Exception as e:
        logger.warning(f"Error buscando noticias para {team_name}: {e}")
        return "Error al consultar el contexto actual."

async def generate_hybrid_match_summary(match_data: dict) -> str:
    """
    Agente Investigador Híbrido:
    1. Busca noticias recientes de ambos equipos en internet.
    2. Combina las noticias con las probabilidades del modelo XGBoost.
    3. Envía todo al LLM para generar un análisis táctico contextualizado.
    """
    if not client:
        return "Resumen IA Híbrido no disponible. Configurar OPENAI_API_KEY en las variables de entorno."
        
    home_team = match_data.get("home_team", "Local")
    away_team = match_data.get("away_team", "Visitante")
    
    # 1. Búsqueda paralela en internet
    try:
        home_news, away_news = await asyncio.gather(
            _fetch_news(home_team),
            _fetch_news(away_team)
        )
    except Exception as e:
        logger.error(f"Error in web search gather: {e}")
        home_news = "Sin datos."
        away_news = "Sin datos."
    
    match_data["home_news"] = home_news
    match_data["away_news"] = away_news
    
    # 2. Generación del prompt
    prompt = AI_SUMMARY_PROMPT.format(**match_data)
    
    # 3. Llamada al LLM
    try:
        response = await client.chat.completions.create(
            model=settings.OPENAI_MODEL, 
            max_tokens=800,
            temperature=0.5,
            messages=[
                {"role": "user", "content": prompt}
            ]
        )
        return response.choices[0].message.content
    except Exception as e:
        logger.error(f"LLM generation failed: {e}")
        return f"Error generando resumen híbrido con IA: {str(e)}"
