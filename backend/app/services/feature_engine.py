import pandas as pd
import numpy as np
import logging

logger = logging.getLogger(__name__)

# List of rolling columns to compute
ROLLING_COLS = [
    'goals_scored', 'goals_conceded',
    'shots', 'shots_conceded',
    'shots_on_target', 'shots_on_target_conc',
    'corners', 'corners_conceded',
    'yellows', 'reds',
    'fouls', 'points',
    'clean_sheet', 'btts', 'over25',
    'ht_goals_scored', 'ht_goals_conceded'
]

WINDOWS = [5, 10, 20]

def build_features_dataframe(df: pd.DataFrame) -> tuple[pd.DataFrame, list[str]]:
    """
    Takes a raw DataFrame of matches with stats, generates rolling and derived features,
    and returns the processed DataFrame and the list of feature column names.
    This function guarantees NO data leakage by applying a shift(1) on all rolling features.
    """
    df = df.copy()
    df["starting_at"] = pd.to_datetime(df["starting_at"], utc=True)
    df = df.sort_values("starting_at").reset_index(drop=True)

    # 1. Targets (for models training)
    # Target 1X2: 0=Away, 1=Draw, 2=Home
    def get_target_1x2(r):
        gh, ga = r["goals_home"], r["goals_away"]
        if pd.isna(gh) or pd.isna(ga):
            return None
        return 2 if gh > ga else 1 if gh == ga else 0

    df["target_1x2"] = df.apply(get_target_1x2, axis=1)
    
    # Target BTTS: 1 if both score, else 0
    df["target_btts"] = ((df["goals_home"] > 0) & (df["goals_away"] > 0)).astype(int)
    
    # Target Over 2.5: 1 if goals > 2.5, else 0
    df["target_over25"] = ((df["goals_home"] + df["goals_away"]) > 2.5).astype(int)

    # Target HT Over 0.5: 1 if HT goals > 0.5, else 0
    df["target_ht_over05"] = ((df["goals_ht_home"] + df["goals_ht_away"]) > 0.5).astype(int)

    # Target Corners Over 8.5
    df["target_corners_over85"] = ((df["corners_home"] + df["corners_away"]) > 8.5).astype(int)

    # Target Yellow Cards Over 2.5
    df["target_yellows_over25"] = ((df["yellow_home"] + df["yellow_away"]) > 2.5).astype(int)

    # Clean the dataset of rows without basic outcomes for target labels
    df = df.dropna(subset=["target_1x2"]).copy()
    df["target_1x2"] = df["target_1x2"].astype(int)

    # 2. Construct timeline for rolling calculations
    home_data = df[[
        "fixture_id", "starting_at", "home_team_id",
        "goals_home", "goals_away", "goals_ht_home", "goals_ht_away",
        "shots_home", "shots_away", "shots_on_target_home", "shots_on_target_away",
        "corners_home", "corners_away", "yellow_home", "yellow_away",
        "red_home", "red_away", "fouls_home", "fouls_away"
    ]].copy()
    home_data.columns = [
        "fixture_id", "date", "team_id",
        "goals_scored", "goals_conceded", "ht_goals_scored", "ht_goals_conceded",
        "shots", "shots_conceded", "shots_on_target", "shots_on_target_conc",
        "corners", "corners_conceded", "yellows", "yellows_conceded",
        "reds", "reds_conceded", "fouls", "fouls_conceded"
    ]
    home_data["role"] = "home"
    home_data["points"] = np.where(home_data["goals_scored"] > home_data["goals_conceded"], 3, 
                                   np.where(home_data["goals_scored"] == home_data["goals_conceded"], 1, 0))
    home_data["clean_sheet"] = np.where(home_data["goals_conceded"] == 0, 1, 0)
    home_data["btts"] = np.where((home_data["goals_scored"] > 0) & (home_data["goals_conceded"] > 0), 1, 0)
    home_data["over25"] = np.where((home_data["goals_scored"] + home_data["goals_conceded"]) > 2.5, 1, 0)

    away_data = df[[
        "fixture_id", "starting_at", "away_team_id",
        "goals_away", "goals_home", "goals_ht_away", "goals_ht_home",
        "shots_away", "shots_home", "shots_on_target_away", "shots_on_target_home",
        "corners_away", "corners_home", "yellow_away", "yellow_home",
        "red_away", "red_home", "fouls_away", "fouls_home"
    ]].copy()
    away_data.columns = [
        "fixture_id", "date", "team_id",
        "goals_scored", "goals_conceded", "ht_goals_scored", "ht_goals_conceded",
        "shots", "shots_conceded", "shots_on_target", "shots_on_target_conc",
        "corners", "corners_conceded", "yellows", "yellows_conceded",
        "reds", "reds_conceded", "fouls", "fouls_conceded"
    ]
    away_data["role"] = "away"
    away_data["points"] = np.where(away_data["goals_scored"] > away_data["goals_conceded"], 3, 
                                   np.where(away_data["goals_scored"] == away_data["goals_conceded"], 1, 0))
    away_data["clean_sheet"] = np.where(away_data["goals_conceded"] == 0, 1, 0)
    away_data["btts"] = np.where((away_data["goals_scored"] > 0) & (away_data["goals_conceded"] > 0), 1, 0)
    away_data["over25"] = np.where((away_data["goals_scored"] + away_data["goals_conceded"]) > 2.5, 1, 0)

    timeline = pd.concat([home_data, away_data]).sort_values(["team_id", "date"])

    # Coerce to numeric
    for col in ROLLING_COLS:
        timeline[col] = pd.to_numeric(timeline[col], errors="coerce").fillna(0)

    # 3. Compute Rolling features
    rolling_feature_names = []
    
    for window in WINDOWS:
        for col in ROLLING_COLS:
            # Overall rolling average (last W matches in any role)
            col_name = f"rolling_{col}_w{window}"
            timeline[col_name] = (
                timeline.groupby("team_id")[col]
                .transform(lambda x: x.ewm(span=window, min_periods=1).mean().shift(1))
            )
            rolling_feature_names.append(col_name)

            # Role-specific rolling average (last W matches in the same role, e.g. Home matches for home team)
            role_col_name = f"rolling_{col}_role_w{window}"
            timeline[role_col_name] = (
                timeline.groupby(["team_id", "role"])[col]
                .transform(lambda x: x.ewm(span=window, min_periods=1).mean().shift(1))
            )
            rolling_feature_names.append(role_col_name)

    # 4. Fill NaNs from shift(1) with default/reasonable stats to prevent ML crash
    # Using sensible default averages
    default_vals = {
        'goals_scored': 1.2, 'goals_conceded': 1.2, 'shots': 12.0, 'shots_conceded': 12.0,
        'shots_on_target': 4.0, 'shots_on_target_conc': 4.0, 'corners': 5.0, 'corners_conceded': 5.0,
        'yellows': 2.0, 'reds': 0.1, 'fouls': 11.0, 'points': 1.3, 'clean_sheet': 0.25,
        'btts': 0.5, 'over25': 0.5, 'ht_goals_scored': 0.5, 'ht_goals_conceded': 0.5
    }

    for col_name in rolling_feature_names:
        base_col = next((c for c in ROLLING_COLS if c in col_name), None)
        default_val = default_vals.get(base_col, 0.0)
        timeline[col_name] = timeline[col_name].fillna(default_val)

    # 5. Merge rolling stats back to original matches DataFrame
    # Home Team
    merge_cols_home = ["fixture_id", "team_id"] + rolling_feature_names
    df = df.merge(
        timeline[merge_cols_home],
        left_on=["fixture_id", "home_team_id"],
        right_on=["fixture_id", "team_id"],
        how="left"
    ).drop(columns=["team_id"])
    df = df.rename(columns={c: f"home_{c}" for c in rolling_feature_names})

    # Away Team
    df = df.merge(
        timeline[merge_cols_home],
        left_on=["fixture_id", "away_team_id"],
        right_on=["fixture_id", "team_id"],
        how="left"
    ).drop(columns=["team_id"])
    df = df.rename(columns={c: f"away_{c}" for c in rolling_feature_names})

    # 6. Derive crossover / difference features
    derived_feature_names = []
    
    # We'll compute these crossover features based on W=5 and W=10 (the most reliable windows)
    for w in [5, 10]:
        # Form / Points difference
        df[f"derived_points_diff_w{w}"] = df[f"home_rolling_points_w{w}"] - df[f"away_rolling_points_w{w}"]
        derived_feature_names.append(f"derived_points_diff_w{w}")

        # Goals scored vs conceded differences
        df[f"derived_goals_scored_diff_w{w}"] = df[f"home_rolling_goals_scored_w{w}"] - df[f"away_rolling_goals_scored_w{w}"]
        df[f"derived_goals_conceded_diff_w{w}"] = df[f"home_rolling_goals_conceded_w{w}"] - df[f"away_rolling_goals_conceded_w{w}"]
        derived_feature_names.extend([f"derived_goals_scored_diff_w{w}", f"derived_goals_conceded_diff_w{w}"])

        # Shots and SOT difference
        df[f"derived_shots_diff_w{w}"] = df[f"home_rolling_shots_w{w}"] - df[f"away_rolling_shots_w{w}"]
        df[f"derived_sot_diff_w{w}"] = df[f"home_rolling_shots_on_target_w{w}"] - df[f"away_rolling_shots_on_target_conc_w{w}"]
        derived_feature_names.extend([f"derived_shots_diff_w{w}", f"derived_sot_diff_w{w}"])

        # Corners difference
        df[f"derived_corners_diff_w{w}"] = df[f"home_rolling_corners_w{w}"] - df[f"away_rolling_corners_w{w}"]
        derived_feature_names.append(f"derived_corners_diff_w{w}")

        # Fouls and Yellows difference
        df[f"derived_fouls_diff_w{w}"] = df[f"home_rolling_fouls_w{w}"] - df[f"away_rolling_fouls_w{w}"]
        df[f"derived_yellows_diff_w{w}"] = df[f"home_rolling_yellows_w{w}"] - df[f"away_rolling_yellows_w{w}"]
        derived_feature_names.extend([f"derived_fouls_diff_w{w}", f"derived_yellows_diff_w{w}"])

        # Conversions and accuracy ratios
        # Shot Conversion Rate (goals / shots)
        df[f"home_shot_conversion_w{w}"] = df[f"home_rolling_goals_scored_w{w}"] / (df[f"home_rolling_shots_w{w}"].replace(0, 1))
        df[f"away_shot_conversion_w{w}"] = df[f"away_rolling_goals_scored_w{w}"] / (df[f"away_rolling_shots_w{w}"].replace(0, 1))
        
        # Shot Accuracy (SOT / shots)
        df[f"home_shot_accuracy_w{w}"] = df[f"home_rolling_shots_on_target_w{w}"] / (df[f"home_rolling_shots_w{w}"].replace(0, 1))
        df[f"away_shot_accuracy_w{w}"] = df[f"away_rolling_shots_on_target_w{w}"] / (df[f"away_rolling_shots_w{w}"].replace(0, 1))

        # Corners per shot
        df[f"home_corners_per_shot_w{w}"] = df[f"home_rolling_corners_w{w}"] / (df[f"home_rolling_shots_w{w}"].replace(0, 1))
        df[f"away_corners_per_shot_w{w}"] = df[f"away_rolling_corners_w{w}"] / (df[f"away_rolling_shots_w{w}"].replace(0, 1))
        
        derived_feature_names.extend([
            f"home_shot_conversion_w{w}", f"away_shot_conversion_w{w}",
            f"home_shot_accuracy_w{w}", f"away_shot_accuracy_w{w}",
            f"home_corners_per_shot_w{w}", f"away_corners_per_shot_w{w}"
        ])

    # All features list
    all_features = []
    for side in ["home", "away"]:
        for col_name in rolling_feature_names:
            all_features.append(f"{side}_{col_name}")
    all_features.extend(derived_feature_names)

    # Final cleanup to ensure NO NaNs remain
    df[all_features] = df[all_features].fillna(0.0)

    return df, all_features
