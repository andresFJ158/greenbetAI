import os
import pandas as pd
from sqlalchemy import create_engine
import xgboost as xgb
from sklearn.model_selection import train_test_split
from sklearn.metrics import accuracy_score
import pickle
import numpy as np

# 1. DB Connection
db_user = os.getenv("DB_USER", "greenbet")
db_pass = os.getenv("DB_PASSWORD", "pwd")
db_host = os.getenv("DB_HOST", "localhost")
db_port = os.getenv("DB_PORT", "5432")
db_name = os.getenv("DB_NAME", "greenbet_db")

engine = create_engine(f"postgresql+psycopg2://{db_user}:{db_pass}@{db_host}:{db_port}/{db_name}")

import httpx

# 1. API Configuration
API_BASE_URL = os.getenv("API_BASE_URL", "http://api:8000") # 'api' es el nombre del servicio en docker-compose

def load_data():
    print(f"📥 Loading match data from Dataset API ({API_BASE_URL})...")
    
    try:
        # Petición a la API del dataset
        response = httpx.get(f"{API_BASE_URL}/api/dataset/matches?limit=100000&stats_only=true", timeout=30.0)
        response.raise_for_status()
        data = response.json()
        matches = data.get("matches", [])
        
        if not matches:
            print("⚠️ No matches with stats found in the dataset.")
            return pd.DataFrame()
            
        print(f"   ✅ Received {len(matches)} matches. Normalizing for training...")
        
        # Convertir JSON a DataFrame y renombrar columnas para que coincidan con la lógica de pipeline.py
        df = pd.DataFrame(matches)
        
        # Mapeo de nombres de API a nombres que espera el pipeline
        # La API devuelve 'goals_home', el pipeline espera 'home_goals'
        rename_map = {
            'goals_home': 'home_goals',
            'goals_away': 'away_goals',
            'xg_home': 'home_xg',
            'xg_away': 'away_xg',
            'possession_home': 'home_possession',
            'possession_away': 'away_possession',
            'shots_on_target_home': 'home_shots_on',
            'shots_on_target_away': 'away_shots_on',
            'corners_home': 'home_corners',
            'corners_away': 'away_corners'
        }
        df = df.rename(columns=rename_map)
        
        # Asegurar tipos de datos
        df['starting_at'] = pd.to_datetime(df['starting_at'])
        numeric_cols = ['home_goals', 'away_goals', 'home_xg', 'away_xg', 'home_possession', 
                        'away_possession', 'home_shots_on', 'away_shots_on', 'home_corners', 'away_corners']
        for col in numeric_cols:
            if col in df.columns:
                df[col] = pd.to_numeric(df[col], errors='coerce').fillna(0)
        
        return df
        
    except Exception as e:
        print(f"❌ Error fetching data from API: {e}")
        # Fallback local o error
        return pd.DataFrame()

def create_team_stats(df):
    """ Builds a timeline of team performances to calculate rolling averages """
    home_df = df[['fixture_id', 'starting_at', 'home_team_id', 'home_goals', 'away_goals',
                   'home_xg', 'home_possession', 'home_shots_on', 'home_corners']].copy()
    home_df.columns = ['fixture_id', 'date', 'team_id', 'goals_scored', 'goals_conceded',
                        'xg', 'possession', 'shots_on', 'corners']
    
    away_df = df[['fixture_id', 'starting_at', 'away_team_id', 'away_goals', 'home_goals',
                   'away_xg', 'away_possession', 'away_shots_on', 'away_corners']].copy()
    away_df.columns = ['fixture_id', 'date', 'team_id', 'goals_scored', 'goals_conceded',
                        'xg', 'possession', 'shots_on', 'corners']
    
    all_stats = pd.concat([home_df, away_df]).sort_values(by=['team_id', 'date'])
    
    # Calculate rolling averages (last 5 games), shift by 1 to prevent data leakage
    numeric_cols = ['xg', 'possession', 'shots_on', 'corners', 'goals_scored', 'goals_conceded']
    for col in numeric_cols:
        all_stats[col] = pd.to_numeric(all_stats[col], errors='coerce').fillna(0)
        all_stats[f'rolling_{col}'] = all_stats.groupby('team_id')[col].transform(
            lambda x: x.rolling(5, min_periods=1).mean().shift(1)
        )
        
    return all_stats

def feature_engineering(df):
    print(f"⚙️ Loaded {len(df)} matches. Computing form & rolling averages...")
    
    # Target: 0 = Away Win, 1 = Draw, 2 = Home Win
    def get_target(row):
        if pd.isna(row['home_goals']) or pd.isna(row['away_goals']): return None
        if row['home_goals'] > row['away_goals']: return 2
        elif row['home_goals'] == row['away_goals']: return 1
        else: return 0
        
    df['target_1x2'] = df.apply(get_target, axis=1)
    df = df.dropna(subset=['target_1x2'])
    
    team_stats = create_team_stats(df)
    
    rolling_cols = ['rolling_xg', 'rolling_possession', 'rolling_shots_on', 'rolling_corners',
                    'rolling_goals_scored', 'rolling_goals_conceded']
    
    # Merge rolling stats for HOME team
    merge_cols = ['fixture_id', 'team_id'] + rolling_cols
    df = df.merge(
        team_stats[merge_cols], 
        left_on=['fixture_id', 'home_team_id'], right_on=['fixture_id', 'team_id'], how='left'
    ).drop(columns=['team_id'])
    
    rename_home = {col: f'home_{col}' for col in rolling_cols}
    df = df.rename(columns=rename_home)
    
    # Merge rolling stats for AWAY team
    df = df.merge(
        team_stats[merge_cols], 
        left_on=['fixture_id', 'away_team_id'], right_on=['fixture_id', 'team_id'], how='left'
    ).drop(columns=['team_id'])
    
    rename_away = {col: f'away_{col}' for col in rolling_cols}
    df = df.rename(columns=rename_away)

    # Fill NaNs for the first matches of the season
    df = df.fillna(0)
    
    features = [
        'home_rolling_xg', 'home_rolling_possession', 'home_rolling_shots_on', 'home_rolling_corners',
        'home_rolling_goals_scored', 'home_rolling_goals_conceded',
        'away_rolling_xg', 'away_rolling_possession', 'away_rolling_shots_on', 'away_rolling_corners',
        'away_rolling_goals_scored', 'away_rolling_goals_conceded'
    ]
    
    # Preparamos las últimas estadísticas para el predictor
    latest_stats = team_stats.drop_duplicates(subset=['team_id'], keep='last')
    print(f"   📊 Preparadas estadísticas para {len(latest_stats)} equipos únicos.")
    
    # Print a sample to verify diversity
    sample = latest_stats[['team_id', 'rolling_xg', 'rolling_shots_on', 'rolling_goals_scored']].head(10)
    print(f"   📋 Sample team features:\n{sample.to_string(index=False)}")
    
    X = df[features]
    y = df['target_1x2'].astype(int)
    return X, y, features, latest_stats

def sync_and_train():
    """
    Orquestador principal: 
    1. Sincroniza partidos desde la Dataset API.
    2. Identifica partidos próximos (predicción) vs históricos (entrenamiento).
    3. Entrena el modelo XGBoost con los datos reales.
    """
    print("\n" + "="*50)
    print("🚀 INICIANDO SYNC & TRAINING PIPELINE - GreenBetAI")
    print("="*50)
    
    # --- 1. SYNC DE PARTIDOS FINALIZADOS (Dataset) ---
    print("\n🔍 Buscando partidos terminados para reentrenamiento...")
    df_historical = load_data() # Carga partidos con status=FINISHED por defecto
    
    if df_historical.empty:
        print("❌ Error: No se encontraron partidos con estadísticas para entrenar.")
        return
        
    print(f"📊 Dataset histórico sincronizado: {len(df_historical)} partidos encontrados.")
    
    # Mostrar resumen por ligas en consola
    if 'league_code' in df_historical.columns:
        summary = df_historical.groupby('league_code').size()
        for league, count in summary.items():
            print(f"   - {league}: {count} partidos")

    # --- 2. SYNC DE PARTIDOS PRÓXIMOS (Predicción) ---
    print("\n📅 Buscando partidos próximos para predicción...")
    try:
        resp = httpx.get(f"{API_BASE_URL}/api/dataset/matches?status=SCHEDULED&limit=500", timeout=10.0)
        upcoming = resp.json().get("matches", [])
        
        today = datetime.now(timezone.utc).date()
        scheduled_count = 0
        
        for m in upcoming:
            m_date = pd.to_datetime(m['starting_at']).date()
            if m_date >= today:
                print(f"   [PRÓXIMO] {m['home_team_name']} vs {m['away_team_name']} ({m_date})")
                scheduled_count += 1
        
        print(f"✅ {scheduled_count} partidos próximos detectados.")
    except Exception as e:
        print(f"⚠️  Aviso: No se pudieron obtener partidos próximos: {e}")

    # --- 3. ENTRENAMIENTO DEL MODELO ---
    print("\n🧠 Iniciando entrenamiento del modelo XGBoost...")
    
    # Feature Engineering
    X, y, feature_names, df_latest_stats = feature_engineering(df_historical)
    
    if len(X) < 10:
        print("❌ Error: Datos insuficientes para entrenar (se necesitan al menos 10 muestras con features).")
        return

    # Train/Test Split
    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42)
    
    # Model Setup
    model = xgb.XGBClassifier(
        n_estimators=100,
        max_depth=5,
        learning_rate=0.1,
        objective='multi:softprob',
        num_class=3,
        random_state=42
    )
    
    print(f"   - Entrenando con {len(X_train)} muestras...")
    model.fit(X_train, y_train)
    
    # Evaluación
    y_pred = model.predict(X_test)
    acc = accuracy_score(y_test, y_pred)
    print(f"   ✅ Modelo entrenado. Accuracy en test: {acc:.4f}")
    
    # Show feature importance
    importances = model.feature_importances_
    for name, imp in sorted(zip(feature_names, importances), key=lambda x: -x[1]):
        print(f"   {name}: {imp:.3f}")

    # Guardar modelo y estadísticas
    storage_path = os.getenv("MODEL_STORAGE_PATH", "/app/ml_models")
    if not os.path.exists(storage_path):
        os.makedirs(storage_path, exist_ok=True)
        
    model_file = os.path.join(storage_path, "xgboost_advanced.pkl")
    with open(model_file, "wb") as f:
        pickle.dump(model, f)
    print(f"💾 Modelo guardado como '{model_file}'")

    # Guardar estadísticas de equipos para el predictor
    stats_file = os.path.join(storage_path, "latest_team_stats.csv")
    df_latest_stats.to_csv(stats_file, index=False)
    print(f"📊 Estadísticas guardadas como '{stats_file}'")

    print("\n" + "="*50)
    print("✨ PIPELINE COMPLETADO EXITOSAMENTE")
    print("="*50 + "\n")

if __name__ == "__main__":
    from datetime import datetime, timezone
    # Cargar variables de entorno si existen
    try:
        from dotenv import load_dotenv
        load_dotenv()
    except ImportError:
        pass
    
    sync_and_train()
