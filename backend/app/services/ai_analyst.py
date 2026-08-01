"""
AI Analyst Service — Genera resúmenes y análisis textuales profesionales para los partidos.
Utiliza todas las métricas y mercados avanzados del motor multi-modelo.
"""

from typing import Optional

def generate_match_summary(home_name: str, away_name: str, probs: dict, confidence: float) -> str:
    """
    Genera un análisis textual premium estilo Opta/Flashscore del partido 
    basado en las probabilidades y proyecciones de los 18 modelos especializados.
    """
    home_p = float(probs.get("prob_home_win", 0)) * 100
    draw_p = float(probs.get("prob_draw", 0)) * 100
    away_p = float(probs.get("prob_away_win", 0)) * 100
    
    # Determinar el veredicto principal del mercado 1X2
    if home_p > 48:
        verdict = f"el **{home_name}** se presenta con una ventaja estadística decisiva para imponerse en su feudo."
    elif away_p > 48:
        verdict = f"el **{away_name}** asume el rol de claro favorito con alta probabilidad de asaltar el estadio rival."
    elif home_p > 38:
        verdict = f"se proyecta una ligera inclinación favorable para el **{home_name}**, aunque en un escenario sumamente reñido."
    elif away_p > 38:
        verdict = f"las métricas otorgan una leve ventaja al **{away_name}** como visitante en un duelo de alta paridad táctica."
    else:
        verdict = "se prevé un choque de máxima igualdad táctica donde el reparto de puntos (empate) representa una opción sumamente probable."

    # Mercado de goles
    p_over25 = float(probs.get("prob_over_25", 0))
    p_btts = float(probs.get("prob_btts", 0))
    goals_logic = ""
    if p_over25 > 0.65:
        goals_logic = f"Nuestro modelo proyecta un ritmo ofensivo alto con una probabilidad del **{p_over25*100:.0f}%** de presenciar **Más de 2.5 goles**. El 'Ambos Anotan' (**{p_btts*100:.0f}%**) cuenta con un respaldo estadístico robusto."
    elif p_over25 < 0.40:
        goals_logic = f"Se anticipa un planteamiento táctico conservador y bloques defensivos compactos. Las probabilidades favorecen un marcador de **Menos de 2.5 goles** (**{(1-p_over25)*100:.0f}%**), con baja expectativa de que ambos conjuntos consigan marcar (**{(1-p_btts)*100:.0f}%**)."
    else:
        goals_logic = f"El mercado de goles se presenta equilibrado. La expectativa de goles promedio se sitúa en **{float(probs.get('predicted_total_goals', 2.4)):.2f}**, con un **{p_btts*100:.0f}%** de probabilidad para el Ambos Anotan."

    # Corners
    corn_h = int(probs.get("predicted_corners_home", 5))
    corn_a = int(probs.get("predicted_corners_away", 5))
    corn_tot = corn_h + corn_a

    # Tarjetas y Faltas
    yellows = int(probs.get("predicted_yellows_total", 4))
    fouls = int(probs.get("predicted_fouls_total", 22))
    booking_pts = int(probs.get("predicted_booking_pts_total", 40))
    
    # Construcción del análisis textual premium
    summary = f"""
### {home_name} vs {away_name} — Análisis Predictivo de GreenBetAI

**Análisis de Forma y Rendimiento**
El **{home_name}** llega a este compromiso con una expectativa de gol de **{float(probs.get('predicted_fthg', 1.2)):.2f} xG**, buscando capitalizar su localía y dominar las transiciones ofensivas. Por su parte, el **{away_name}** proyecta un índice de **{float(probs.get('predicted_ftag', 1.2)):.2f} xG**. Las métricas de tiros totales estiman **{int(probs.get('predicted_shots_home', 12))}** disparos para el cuadro local frente a **{int(probs.get('predicted_shots_away', 11))}** de la visita. Tras procesar las dinámicas de juego, {verdict}

**Estadísticas de Granularidad (Hot Stats)**
*   **Primer Tiempo (HT):** Se proyecta un marcador parcial esperado de **{float(probs.get('predicted_ht_goals_home', 0.5)):.1f} - {float(probs.get('predicted_ht_goals_away', 0.5)):.1f}** al descanso.
*   **Tiros Directos (ST):** Se esperan **{int(probs.get('predicted_sot_home', 4))}** remates a portería del local contra **{int(probs.get('predicted_sot_away', 4))}** del visitante.
*   **Córners:** Se prevé un total de **{corn_tot}** corners en el partido (**{corn_h}** para el local, **{corn_a}** para la visita).
*   **Disciplina y Faltas:** El partido proyecta **{yellows}** tarjetas amarillas totales, **{fouls}** infracciones cometidas y una expectativa de **{booking_pts}** puntos de amonestación (Booking Points).

**Estrategia de Apuestas (Value Bets)**
Las probabilidades estimadas por nuestro motor XGBoost son: **{home_p:.1f}%** Local, **{draw_p:.1f}%** Empate y **{away_p:.1f}%** Visitante. Con una confianza del sistema calibrada en **{confidence*100:.0f}%**, {goals_logic} Los mercados de Hándicap Asiático y Doble Oportunidad presentan los ratios de valor más óptimos frente a las cuotas base de las casas de apuestas.
"""
    return summary.strip()
