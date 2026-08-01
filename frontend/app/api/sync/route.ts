import { NextResponse } from 'next/server';
import { Pool } from 'pg';

const dbPool = new Pool({
  user: process.env.DB_USER || 'greenbet',
  host: process.env.DB_HOST || 'localhost',
  database: process.env.DB_NAME || 'greenbet_db',
  password: process.env.DB_PASSWORD || 'pwd',
  port: parseInt(process.env.DB_PORT || '5433', 10),
});

export async function GET(req: Request) {
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const log = (msg: string) => {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify({ msg, time: new Date().toISOString() })}\n\n`));
      };

      try {
        log("🔄 Init: Triggered Data Ingestion from Next.js Dashboard");
        const token = process.env.SPORTMONKS_TOKEN || '';
        
        // Pre-fetch trackable leagues to filter Sportmonks at the source (avoids missing matches due to pagination)
        const { rows: leagues } = await dbPool.query('SELECT id FROM data_norm.leagues');
        const validIds = new Set(leagues.map(l => Number(l.id)));
        const leagueFilter = Array.from(validIds).join(',');

        // Sportmonks allows max 31 days span per request. 
        // We use 3 days ago to 28 days future (31 days total) to jump over the late-March FIFA International Break
        const dStart = new Date(); dStart.setDate(dStart.getDate() - 3);
        const startStr = dStart.toISOString().split('T')[0];
        
        const dEnd = new Date(); dEnd.setDate(dEnd.getDate() + 28);
        const endStr = dEnd.toISOString().split('T')[0];
        
        const baseUrl = `https://api.sportmonks.com/v3/football/fixtures/between/${startStr}/${endStr}?api_token=HIDDEN_TOKEN&include=participants;league;season;scores;statistics&filters=fixtureLeagues:${leagueFilter}&per_page=50`;
        log(`📡 GET ${baseUrl}`);
        
        let allFixtures: any[] = [];
        let currentPage = 1;
        let hasMore = true;

        while (hasMore) {
           log(`⏳ Fetching Page ${currentPage} from Sportmonks...`);
           const pageUrl = `https://api.sportmonks.com/v3/football/fixtures/between/${startStr}/${endStr}?api_token=${token}&include=participants;league;season;scores;statistics&filters=fixtureLeagues:${leagueFilter}&per_page=50&page=${currentPage}`;
           
           const res = await fetch(pageUrl);
           const json = await res.json();
           
           if (!res.ok) {
              log(`❌ Sportmonks Core API Error: ${json.message || res.statusText}`);
              controller.close();
              return;
           }

           const pageData = json.data || [];
           allFixtures = allFixtures.concat(pageData);
           
           hasMore = json.pagination?.has_more ?? false;
           
           if (hasMore) {
              currentPage++;
              await new Promise(r => setTimeout(r, 1000));
           }
        }
        
        const fixtures = allFixtures;
        log(`✅ Valid API Response Complete: ${fixtures.length} total matches retrieved across ${currentPage} pages.`);

        const relevant = fixtures.filter((f: any) => validIds.has(f.league_id)); // Redundant safety layer
        let inserted = 0;
        for (const fx of relevant) {
           log(`Scanning Fixture Engine ID: ${fx.id} ...`);
           // Simulate brief processing pipeline to avoid DB locking
           await new Promise(r => setTimeout(r, 20));

           // DEPENDENCY INJECTION 1: Safe Upsert Season
           if (fx.season_id && fx.season) {
             await dbPool.query(`
               INSERT INTO data_norm.seasons (id, league_id, name)
               VALUES ($1, $2, $3)
               ON CONFLICT (id) DO NOTHING;
             `, [fx.season_id, fx.league_id, fx.season.name]).catch(() => {});
           }

           // DEPENDENCY INJECTION 2: Safe Upsert Teams (Participants)
           let homeTeam = null;
           let awayTeam = null;
           if (fx.participants && Array.isArray(fx.participants)) {
              for (const t of fx.participants) {
                await dbPool.query(`
                  INSERT INTO data_norm.teams (id, name, short_code, country_id)
                  VALUES ($1, $2, $3, $4)
                  ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name;
                `, [t.id, t.name, t.shortcode || null, t.country_id || null]).catch(() => {});
                
                if (t.meta && t.meta.location === 'home') homeTeam = t.id;
                if (t.meta && t.meta.location === 'away') awayTeam = t.id;
              }
           }
           
           const homeScoreObj = fx.scores?.find((s:any) => s.description === 'CURRENT' && s.score?.participant === 'home');
           const awayScoreObj = fx.scores?.find((s:any) => s.description === 'CURRENT' && s.score?.participant === 'away');
           const homeGoals = homeScoreObj ? homeScoreObj.score.goals : null;
           const awayGoals = awayScoreObj ? awayScoreObj.score.goals : null;

           const query = `
             INSERT INTO data_norm.fixtures (id, league_id, season_id, home_team_id, away_team_id, starting_at, status, home_goals, away_goals)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
             ON CONFLICT (id) DO UPDATE SET 
               status = EXCLUDED.status, 
               home_goals = EXCLUDED.home_goals, 
               away_goals = EXCLUDED.away_goals;
           `;
           
           try {
               await dbPool.query(query, [fx.id, fx.league_id, fx.season_id, homeTeam, awayTeam, fx.starting_at, fx.state?.state || 'UNKNOWN', homeGoals, awayGoals]);
               
               // Upsert Statistics if present
               if (fx.statistics && Array.isArray(fx.statistics)) {
                 const teams = [homeTeam, awayTeam].filter(Boolean);
                 for (const tId of teams) {
                   const teamStats = fx.statistics.filter((s:any) => s.participant_id === tId);
                   if (teamStats.length > 0) {
                     // Approximate Type IDs in V3: 34=Corners, 86=ShotsOnTarget, 84=YellowCards, 54=Possession
                     const getVal = (tid: number) => teamStats.find((s:any)=>s.type_id===tid)?.data?.value || 0;
                     await dbPool.query(`
                       INSERT INTO data_norm.fixture_statistics (fixture_id, team_id, corners, shots_on_target, yellow_cards, possession_percentage)
                       VALUES ($1, $2, $3, $4, $5, $6)
                       ON CONFLICT (fixture_id, team_id) DO UPDATE SET
                         corners = EXCLUDED.corners, shots_on_target = EXCLUDED.shots_on_target, 
                         yellow_cards = EXCLUDED.yellow_cards, possession_percentage = EXCLUDED.possession_percentage;
                     `, [fx.id, tId, getVal(34), getVal(86), getVal(84), getVal(54)]);
                   }
                  }
               }
               
               inserted++;
               log(`✅ SUCCESS UPSERT: Fixture ${fx.id} merged into Database (Goals: ${homeGoals ?? '-'}-${awayGoals ?? '-'}).`);
           } catch (err: any) {
               log(`⚠️ Error/Conflict for ${fx.id}: ${err.message}`);
           }
        }
        
        log(`🎉 Sync Complete. Fully inserted/updated ${inserted} events to the warehouse.`);
      } catch (err: any) {
        log(`🧨 Fatal Server Error: ${err.message}`);
      } finally {
        controller.close();
      }
    }
  });

  return new NextResponse(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
    },
  });
}
