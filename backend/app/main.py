from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import HTMLResponse
import os
import asyncio
from app.routers import public, admin, auth, dataset, trivia
from app.config import settings
from app.database import engine, Base

app = FastAPI(title="GreenBetAI API", version="2.1.0")

# 4.1 CORS Configuration (Permisivo para Desarrollo)
app.add_middleware(
    CORSMiddleware,
    allow_origin_regex=".*",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# 5.2 Startup events (Initializations & Migrations)
@app.on_event("startup")
async def startup_event():
    # In a production environment with Alembic, we'd run migrations
    # For dev, we can ensure tables exist if not using Alembic CLI
    async with engine.begin() as conn:
        # await conn.run_sync(Base.metadata.create_all)
        pass
    
    # Start Scheduler
    from app.scheduler import start_scheduler
    start_scheduler()

# Router Registration
app.include_router(auth.router, tags=["Authentication"])
app.include_router(public.router, tags=["Public"])
app.include_router(admin.router, tags=["Administration"])
app.include_router(dataset.router, tags=["Dataset"])
app.include_router(trivia.router, tags=["Trivia"])

@app.get("/admin", response_class=HTMLResponse)
async def get_admin_ui():
    """Sirve la interfaz básica de administración del dataset."""
    base_dir = os.path.dirname(os.path.abspath(__file__))
    file_path = os.path.normpath(os.path.join(base_dir, "..", "static", "dataset_admin.html"))
    
    if not os.path.exists(file_path):
        return HTMLResponse(content=f"<h1>Admin UI not found at {file_path}</h1>", status_code=404)
        
    with open(file_path, "r", encoding="utf-8") as f:
        return f.read()

@app.get("/health")
async def health_check():
    return {"status": "ok", "version": "2.1.0"}
