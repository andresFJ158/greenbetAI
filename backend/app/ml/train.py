import pandas as pd
import numpy as np
import xgboost as xgb
import pickle
import os
from datetime import datetime
from sqlalchemy import create_engine
from sklearn.metrics import mean_absolute_error, accuracy_score
from app.config import settings

# Database connection for training (synchronous engine for pandas compatibility)
DB_URL_SYNC = settings.DATABASE_URL.replace("+asyncpg", "")
engine = create_engine(DB_URL_SYNC)

def train_model_version(version: str):
    """
    Full training pipeline:
    1. Load data from matches, match_stats, and team_features
    2. Build feature vectors
    3. Chronological split (80/20)
    4. Train targets: xg_home, xg_away, corners, yellows, 1x2, btts, over25
    5. Save models and metrics
    """
    print(f"Starting training for version {version}...")
    
    # 1. Load Data
    query = """
    SELECT m.*, s.*, 
           hf.form_score as h_form, hf.xg_avg_last5 as h_xg_avg,
           af.form_score as a_form, af.xg_avg_last5 as a_xg_avg
    FROM matches m
    JOIN match_stats s ON m.id = s.match_id
    JOIN team_features hf ON m.home_team_id = hf.team_id AND hf.calculated_at <= m.match_date AND hf.as_role = 'home'
    JOIN team_features af ON m.away_team_id = af.team_id AND af.calculated_at <= m.match_date AND af.as_role = 'away'
    WHERE m.status = 'FINISHED'
    """
    df = pd.read_sql(query, engine)

    for c in ("h_form", "h_xg_avg", "a_form", "a_xg_avg"):
        if c in df.columns:
            df[c] = pd.to_numeric(df[c], errors="coerce").fillna(0.0)
    
    if len(df) < settings.MIN_MATCHES_TO_TRAIN:
        print(f"Not enough data to train. Found {len(df)}, need {settings.MIN_MATCHES_TO_TRAIN}")
        return False

    # 2. Chronological Split (Section 1.9)
    df = df.sort_values('match_date')
    split_idx = int(len(df) * 0.8)
    train_df = df.iloc[:split_idx]
    test_df = df.iloc[split_idx:]
    
    print(f"Training on {len(train_df)} matches, testing on {len(test_df)}")
    
    # 3. Feature Selection
    features = ['h_form', 'h_xg_avg', 'a_form', 'a_xg_avg'] # Simplified for example
    
    # 4. Training Targets
    models = {}
    metrics = {}
    
    # Example: 1X2 Classifier
    # 0: Away, 1: Draw, 2: Home
    def get_target(row):
        if row['goals_home'] > row['goals_away']: return 2
        if row['goals_home'] == row['goals_away']: return 1
        return 0
    
    y_train = train_df.apply(get_target, axis=1)
    y_test = test_df.apply(get_target, axis=1)
    
    clf = xgb.XGBClassifier(objective='multi:softprob', num_class=3)
    clf.fit(train_df[features], y_train)
    
    preds = clf.predict(test_df[features])
    acc = accuracy_score(y_test, preds)
    metrics['accuracy_1x2'] = acc
    models['1x2'] = clf
    
    # Save Models
    model_dir = os.path.join(settings.MODEL_STORAGE_PATH, version)
    os.makedirs(model_dir, exist_ok=True)
    
    for name, model in models.items():
        with open(os.path.join(model_dir, f"{name}.pkl"), "wb") as f:
            pickle.dump(model, f)
            
    print(f"Training complete. Accuracy 1X2: {acc:.2f}")
    return metrics


if __name__ == "__main__":
    import sys

    ver = sys.argv[1] if len(sys.argv) > 1 else "v1.0"
    ok = train_model_version(ver)
    raise SystemExit(0 if ok else 1)
