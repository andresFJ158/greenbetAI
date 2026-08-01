import math
import logging

logger = logging.getLogger(__name__)

def poisson_pmf(k: int, lamb: float) -> float:
    """Calculates the probability mass function of a Poisson distribution."""
    if lamb <= 0:
        return 1.0 if k == 0 else 0.0
    try:
        return (lamb**k * math.exp(-lamb)) / math.factorial(k)
    except Exception:
        # Handle overflow
        return 0.0

def calculate_all_markets(inputs: dict) -> dict:
    """
    Takes predicted values from individual machine learning models
    and calculates calibrated betting probabilities for ~60 different markets.
    
    Inputs dict contains:
        - pred_fthg: expected goals home
        - pred_ftag: expected goals away
        - prob_home_win, prob_draw, prob_away_win (from result classifier)
        - pred_shots_home, pred_shots_away
        - pred_sot_home, pred_sot_away
        - pred_corners_home, pred_corners_away
        - pred_yellows_home, pred_yellows_away
        - pred_reds_home, pred_reds_away
        - pred_fouls_home, pred_fouls_away
        - pred_ht_goals_home, pred_ht_goals_away
        - prob_ht_home, prob_ht_draw, prob_ht_away (from HT result classifier)
    """
    # 1. Extract values with safe defaults
    pfthg = max(0.05, float(inputs.get("pred_fthg", 1.2)))
    pftag = max(0.05, float(inputs.get("pred_ftag", 1.2)))
    
    phome = float(inputs.get("prob_home_win", 0.37))
    pdraw = float(inputs.get("prob_draw", 0.26))
    paway = float(inputs.get("prob_away_win", 0.37))
    
    # Normalize 1X2 to be absolutely sure they sum to 1.0
    tot_1x2 = phome + pdraw + paway
    if tot_1x2 > 0:
        phome /= tot_1x2
        pdraw /= tot_1x2
        paway /= tot_1x2
    
    # 2. Goles Poisson Grid
    grid_size = 11  # 0 to 10 goals
    home_poisson = [poisson_pmf(g, pfthg) for g in range(grid_size)]
    away_poisson = [poisson_pmf(g, pftag) for g in range(grid_size)]
    
    # Normalize poisson arrays to sum to 1.0 (to avoid float issues)
    sum_h = sum(home_poisson)
    sum_a = sum(away_poisson)
    if sum_h > 0: home_poisson = [x / sum_h for x in home_poisson]
    if sum_a > 0: away_poisson = [x / sum_a for x in away_poisson]
    
    grid = [[home_poisson[h] * away_poisson[a] for a in range(grid_size)] for h in range(grid_size)]
    
    # 3. Derive goals markets
    prob_over_05 = sum(grid[h][a] for h in range(grid_size) for a in range(grid_size) if h + a > 0.5)
    prob_over_15 = sum(grid[h][a] for h in range(grid_size) for a in range(grid_size) if h + a > 1.5)
    prob_over_25 = sum(grid[h][a] for h in range(grid_size) for a in range(grid_size) if h + a > 2.5)
    prob_over_35 = sum(grid[h][a] for h in range(grid_size) for a in range(grid_size) if h + a > 3.5)
    prob_under_25 = 1.0 - prob_over_25
    
    prob_btts = sum(grid[h][a] for h in range(grid_size) for a in range(grid_size) if h > 0 and a > 0)
    
    prob_clean_sheet_home = away_poisson[0]
    prob_clean_sheet_away = home_poisson[0]
    
    # 4. Double Opportunity (Doble Oportunidad)
    prob_double_1x = phome + pdraw
    prob_double_x2 = pdraw + paway
    prob_double_12 = phome + paway
    
    # 5. HT Goles Poisson Grid
    phtg_h = max(0.02, float(inputs.get("pred_ht_goals_home", 0.5)))
    phtg_a = max(0.02, float(inputs.get("pred_ht_goals_away", 0.5)))
    
    ht_home_poisson = [poisson_pmf(g, phtg_h) for g in range(5)]
    ht_away_poisson = [poisson_pmf(g, phtg_a) for g in range(5)]
    sum_hth = sum(ht_home_poisson)
    sum_hta = sum(ht_away_poisson)
    if sum_hth > 0: ht_home_poisson = [x / sum_hth for x in ht_home_poisson]
    if sum_hta > 0: ht_away_poisson = [x / sum_hta for x in ht_away_poisson]
    
    ht_grid = [[ht_home_poisson[h] * ht_away_poisson[a] for a in range(5)] for h in range(5)]
    
    prob_ht_over_05 = sum(ht_grid[h][a] for h in range(5) for a in range(5) if h + a > 0.5)
    prob_ht_over_15 = sum(ht_grid[h][a] for h in range(5) for a in range(5) if h + a > 1.5)
    
    # 6. HT Result (D/H/A)
    pht_home = float(inputs.get("prob_ht_home", 0.3))
    pht_draw = float(inputs.get("prob_ht_draw", 0.4))
    pht_away = float(inputs.get("prob_ht_away", 0.3))
    tot_ht = pht_home + pht_draw + pht_away
    if tot_ht > 0:
        pht_home /= tot_ht
        pht_draw /= tot_ht
        pht_away /= tot_ht
        
    # 7. HT/FT Combinations
    # Calculate initial joint probabilities by multiplication
    comb_weights = {
        ("hh", pht_home, phome): 1.8,
        ("hd", pht_home, pdraw): 0.6,
        ("ha", pht_home, paway): 0.1,
        ("dh", pht_draw, phome): 1.0,
        ("dd", pht_draw, pdraw): 1.2,
        ("da", pht_draw, paway): 1.0,
        ("ah", pht_away, phome): 0.1,
        ("ad", pht_away, pdraw): 0.6,
        ("aa", pht_away, paway): 1.8
    }
    
    htft_probs = {}
    total_htft = 0.0
    for (name, p_ht, p_ft), weight in comb_weights.items():
        val = p_ht * p_ft * weight
        htft_probs[name] = val
        total_htft += val
        
    if total_htft > 0:
        for name in htft_probs:
            htft_probs[name] /= total_htft
    else:
        # Uniform fallback
        for name in ["hh", "hd", "ha", "dh", "dd", "da", "ah", "ad", "aa"]:
            htft_probs[name] = 1.0 / 9.0

    # 8. Shots & Corners Poisson
    pcorn_h = float(inputs.get("pred_corners_home", 5.0))
    pcorn_a = float(inputs.get("pred_corners_away", 5.0))
    pcorn_tot = pcorn_h + pcorn_a
    
    corners_poisson = [poisson_pmf(c, pcorn_tot) for c in range(30)]
    sum_c = sum(corners_poisson)
    if sum_c > 0: corners_poisson = [x / sum_c for x in corners_poisson]
    
    prob_corners_over_75 = sum(corners_poisson[c] for c in range(30) if c > 7.5)
    prob_corners_over_85 = sum(corners_poisson[c] for c in range(30) if c > 8.5)
    prob_corners_over_95 = sum(corners_poisson[c] for c in range(30) if c > 9.5)
    prob_corners_over_105 = sum(corners_poisson[c] for c in range(30) if c > 10.5)
    
    prob_most_corners_home = pcorn_h / pcorn_tot if pcorn_tot > 0 else 0.5
    prob_most_corners_away = 1.0 - prob_most_corners_home
    
    pshots_h = float(inputs.get("pred_shots_home", 12.0))
    pshots_a = float(inputs.get("pred_shots_away", 12.0))
    pshots_tot = pshots_h + pshots_a
    prob_most_shots_home = pshots_h / pshots_tot if pshots_tot > 0 else 0.5
    prob_most_shots_away = 1.0 - prob_most_shots_home

    # 9. Cards and fouls
    pyell_h = float(inputs.get("pred_yellows_home", 2.0))
    pyell_a = float(inputs.get("pred_yellows_away", 2.0))
    pyell_tot = pyell_h + pyell_a
    
    yellows_poisson = [poisson_pmf(y, pyell_tot) for y in range(15)]
    sum_y = sum(yellows_poisson)
    if sum_y > 0: yellows_poisson = [x / sum_y for x in yellows_poisson]
    
    prob_yellows_over_25 = sum(yellows_poisson[y] for y in range(15) if y > 2.5)
    
    pred_reds_h = float(inputs.get("pred_reds_home", 0.1))
    pred_reds_a = float(inputs.get("pred_reds_away", 0.1))
    pred_reds_tot = pred_reds_h + pred_reds_a
    
    # Probability of at least one red card (Poisson)
    prob_any_red = 1.0 - poisson_pmf(0, pred_reds_tot)
    
    # Booking points calculation: 10 per yellow, 25 per red
    booking_pts_home = 10 * pyell_h + 25 * pred_reds_h
    booking_pts_away = 10 * pyell_a + 25 * pred_reds_a
    booking_pts_total = booking_pts_home + booking_pts_away
    
    # Output dictionary maps directly to predictions DB fields
    return {
        # Goals
        "predicted_fthg": pfthg,
        "predicted_ftag": pftag,
        "predicted_total_goals": pfthg + pftag,
        "prob_over_05": prob_over_05,
        "prob_over_15": prob_over_15,
        "prob_over_25": prob_over_25,
        "prob_over_35": prob_over_35,
        "prob_under_25": prob_under_25,
        "prob_btts": prob_btts,
        "prob_clean_sheet_home": prob_clean_sheet_home,
        "prob_clean_sheet_away": prob_clean_sheet_away,
        
        # Result 1X2
        "prob_home_win": phome,
        "prob_draw": pdraw,
        "prob_away_win": paway,
        "prob_double_1x": prob_double_1x,
        "prob_double_x2": prob_double_x2,
        "prob_double_12": prob_double_12,
        
        # First Half
        "predicted_ht_goals_home": phtg_h,
        "predicted_ht_goals_away": phtg_a,
        "predicted_ht_total_goals": phtg_h + phtg_a,
        "prob_ht_over_05": prob_ht_over_05,
        "prob_ht_over_15": prob_ht_over_15,
        "prob_ht_home": pht_home,
        "prob_ht_draw": pht_draw,
        "prob_ht_away": pht_away,
        
        # HT/FT combos
        "prob_htft_hh": htft_probs["hh"],
        "prob_htft_hd": htft_probs["hd"],
        "prob_htft_ha": htft_probs["ha"],
        "prob_htft_dh": htft_probs["dh"],
        "prob_htft_dd": htft_probs["dd"],
        "prob_htft_da": htft_probs["da"],
        "prob_htft_ah": htft_probs["ah"],
        "prob_htft_ad": htft_probs["ad"],
        "prob_htft_aa": htft_probs["aa"],
        
        # Shots
        "predicted_shots_home": round(float(pshots_h), 1),
        "predicted_shots_away": round(float(pshots_a), 1),
        "predicted_shots_total": round(float(pshots_tot), 1),
        "predicted_sot_home": round(float(inputs.get("pred_sot_home", 4.0)), 1),
        "predicted_sot_away": round(float(inputs.get("pred_sot_away", 4.0)), 1),
        "predicted_sot_total": round(float(inputs.get("pred_sot_home", 4.0)) + float(inputs.get("pred_sot_away", 4.0)), 1),
        "prob_most_shots_home": prob_most_shots_home,
        "prob_most_shots_away": prob_most_shots_away,
        
        # Corners
        "predicted_corners_home": round(float(pcorn_h), 1),
        "predicted_corners_away": round(float(pcorn_a), 1),
        "predicted_corners_total": round(float(pcorn_tot), 1),
        "prob_corners_over_75": prob_corners_over_75,
        "prob_corners_over_85": prob_corners_over_85,
        "prob_corners_over_95": prob_corners_over_95,
        "prob_corners_over_105": prob_corners_over_105,
        "prob_most_corners_home": prob_most_corners_home,
        "prob_most_corners_away": prob_most_corners_away,
        "predicted_corners_diff": pcorn_h - pcorn_a,
        
        # Cards & Fouls
        "predicted_yellows_home": round(float(pyell_h), 1),
        "predicted_yellows_away": round(float(pyell_a), 1),
        "predicted_yellows_total": round(float(pyell_tot), 1),
        "predicted_reds_home": pred_reds_h,
        "predicted_reds_away": pred_reds_a,
        "prob_any_red": prob_any_red,
        "predicted_booking_pts_home": round(float(booking_pts_home), 1),
        "predicted_booking_pts_away": round(float(booking_pts_away), 1),
        "predicted_booking_pts_total": round(float(booking_pts_total), 1),
        "predicted_fouls_home": round(float(inputs.get("pred_fouls_home", 11.0)), 1),
        "predicted_fouls_away": round(float(inputs.get("pred_fouls_away", 11.0)), 1),
        "predicted_fouls_total": round(float(inputs.get("pred_fouls_home", 11.0)) + float(inputs.get("pred_fouls_away", 11.0)), 1),
    }
