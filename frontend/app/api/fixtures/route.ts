import { NextResponse } from 'next/server';
import { Pool } from 'pg';

const dbPool = new Pool({
  user: process.env.DB_USER || 'greenbet',
  host: process.env.DB_HOST || 'localhost',
  database: process.env.DB_NAME || 'greenbet_db',
  password: process.env.DB_PASSWORD || 'pwd',
  port: parseInt(process.env.DB_PORT || '5433', 10),
});

export async function GET() {
  try {
    const res = await dbPool.query(`
      SELECT 
        m.id, m.match_date as starting_at, m.status, 
        ms.goals_home, ms.goals_away,
        m.league_code as league_name,
        t1.name as home_team, t2.name as away_team
      FROM public.matches m
      JOIN public.teams t1 ON m.home_team_id = t1.id
      JOIN public.teams t2 ON m.away_team_id = t2.id
      LEFT JOIN public.match_stats ms ON m.id = ms.match_id
      ORDER BY m.match_date DESC
      LIMIT 150
    `);
    
    const grouped: any = {};
    res.rows.forEach(row => {
       const dateStr = new Date(row.starting_at).toISOString().split('T')[0];
       const league = row.league_name;
       if (!grouped[league]) grouped[league] = {};
       if (!grouped[league][dateStr]) grouped[league][dateStr] = [];
       grouped[league][dateStr].push(row);
    });

    return NextResponse.json({ success: true, data: grouped });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
