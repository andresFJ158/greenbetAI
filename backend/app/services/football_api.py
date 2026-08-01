import httpx
from datetime import datetime, timedelta
from typing import List, Dict, Any
from app.config import settings

class FootballAPI:
    def __init__(self):
        self.base_url = settings.FOOTBALL_API_BASE_URL
        self.headers = {
            "x-rapidapi-host": "v3.football.api-sports.io",
            "x-rapidapi-key": settings.FOOTBALL_API_KEY
        }
        
    async def fetch_fixtures(self, date: str) -> List[Dict[str, Any]]:
        """Fetch matches for a specific date (YYYY-MM-DD)"""
        async with httpx.AsyncClient() as client:
            response = await client.get(
                f"{self.base_url}/fixtures",
                headers=self.headers,
                params={"date": date}
            )
            data = response.json()
            return data.get("response", [])
            
    async def fetch_fixture_statistics(self, fixture_id: int) -> List[Dict[str, Any]]:
        """Fetch statistics for a specific fixture"""
        async with httpx.AsyncClient() as client:
            response = await client.get(
                f"{self.base_url}/fixtures/statistics",
                headers=self.headers,
                params={"fixture": fixture_id}
            )
            data = response.json()
            return data.get("response", [])

# Shared instance
football_api = FootballAPI()
