from apscheduler.schedulers.asyncio import AsyncIOScheduler
from app.services.football_api import football_api
from app.services.predictor import predict_todays_matches
from app.services.feedback import process_pending_feedback
from app.database import AsyncSessionLocal

scheduler = AsyncIOScheduler()

async def sync_matches_job():
    print("Running job: sync_matches")
    # Logic to call football_api.sync_upcoming_matches()
    pass

async def generate_predictions_job():
    print("Running job: generate_predictions")
    async with AsyncSessionLocal() as db:
        await predict_todays_matches(db)

async def process_feedback_job():
    print("Running job: process_feedback")
    async with AsyncSessionLocal() as db:
        await process_pending_feedback(db)

def start_scheduler():
    # Sync matches at 08:00
    scheduler.add_job(sync_matches_job, 'cron', hour=8, minute=0)
    
    # Generate predictions at 10:00
    scheduler.add_job(generate_predictions_job, 'cron', hour=10, minute=0)
    
    # Process feedback at 03:00
    scheduler.add_job(process_feedback_job, 'cron', hour=3, minute=0)
    
    scheduler.start()
    print("Scheduler started.")
