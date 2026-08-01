import asyncio
from app.database import AsyncSessionLocal
from app.services.predictor import predict_todays_matches
from app.models.match import Match
from sqlalchemy import select

async def main():
    async with AsyncSessionLocal() as db:
        query = select(Match).where(Match.status == 'SCHEDULED')
        result = await db.execute(query)
        matches = result.scalars().all()
        from app.services.predictor import predict_match
        for match in matches:
            print(f"Repredicting {match.id}")
            await predict_match(db, match)
        print("Done")

if __name__ == '__main__':
    asyncio.run(main())
