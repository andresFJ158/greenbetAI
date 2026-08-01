from pydantic_settings import BaseSettings, SettingsConfigDict

class Settings(BaseSettings):
    API_BASE_URL: str = "http://localhost:8000"
    DATABASE_URL: str = "postgresql+asyncpg://greenbet:pwd@localhost:5433/greenbet_db"
    REDIS_URL: str = "redis://localhost:6379/0"
    REDIS_CACHE_TTL: int = 3600

    FOOTBALL_API_KEY: str = ""
    FOOTBALL_API_BASE_URL: str = "https://v3.football.api-sports.io"

    OPENAI_API_KEY: str = ""
    OPENAI_MODEL: str = "gpt-5.5"

    JWT_SECRET: str = "clave_secreta_larga_y_aleatoria"
    JWT_ALGORITHM: str = "HS256"
    JWT_EXPIRE_MINUTES: int = 1440
    JWT_REFRESH_EXPIRE_MINUTES: int = 10080  # 7 days

    APP_ENV: str = "development"
    FRONTEND_URL: str = "http://localhost:3000"

    ADMIN_EMAIL: str = "admin@greenbetai.com"
    ADMIN_PASSWORD_INITIAL: str = "cambiar_en_primer_login"

    MODEL_VERSION_ACTIVE: str = "v1.0"
    MODEL_STORAGE_PATH: str = "./app/ml/models/"
    MIN_MATCHES_TO_TRAIN: int = 50

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

settings = Settings()
