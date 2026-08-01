import { NextResponse } from 'next/server';
import { Pool } from 'pg';

const dbPool = new Pool({
  user: process.env.DB_USER || 'greenbet',
  host: process.env.DB_HOST || 'postgres',
  database: process.env.DB_NAME || 'greenbet_db',
  password: process.env.DB_PASSWORD || 'pwd',
  port: parseInt(process.env.DB_PORT || '5432', 10),
});

export async function GET() {
  try {
    const res = await dbPool.query(`
      WITH latest_features AS (
        SELECT DISTINCT ON (team_id, as_role) *
        FROM public.team_features
        ORDER BY team_id, as_role, calculated_at DESC
      )
      SELECT 
        m.id as m_id, m.match_date, m.status, m.league_code, m.home_team_id, m.away_team_id,
        t1.name as home_team_name, t2.name as away_team_name,
        p.*,
        -- Home team features
        tf_home.form_last5 as home_form,
        tf_home.xg_avg_last5 as home_xg_avg,
        tf_home.xg_against_avg_last5 as home_xg_against_avg,
        tf_home.possession_avg_last5 as home_possession_avg,
        tf_home.shots_on_target_avg_last5 as home_shots_on_target_avg,
        tf_home.btts_rate_last10 as home_btts_rate,
        tf_home.over25_rate_last10 as home_over25_rate,
        tf_home.corners_for_avg_last5 as home_corners_avg,
        -- Away team features
        tf_away.form_last5 as away_form,
        tf_away.xg_avg_last5 as away_xg_avg,
        tf_away.xg_against_avg_last5 as away_xg_against_avg,
        tf_away.possession_avg_last5 as away_possession_avg,
        tf_away.shots_on_target_avg_last5 as away_shots_on_target_avg,
        tf_away.btts_rate_last10 as away_btts_rate,
        tf_away.over25_rate_last10 as away_over25_rate,
        tf_away.corners_for_avg_last5 as away_corners_avg
      FROM public.matches m
      JOIN public.teams t1 ON m.home_team_id = t1.id
      JOIN public.teams t2 ON m.away_team_id = t2.id
      JOIN public.predictions p ON m.id = p.match_id
      LEFT JOIN latest_features tf_home ON m.home_team_id = tf_home.team_id AND tf_home.as_role = 'home'
      LEFT JOIN latest_features tf_away ON m.away_team_id = tf_away.team_id AND tf_away.as_role = 'away'
      WHERE p.is_published = TRUE AND m.status = 'SCHEDULED'
      ORDER BY m.match_date ASC
    `);

    // Fetch H2H for these matches
    let h2hMatches: any[] = [];
    if (res.rows.length > 0) {
      const pairConditions = res.rows.map(row => 
        `(m.league_code = '${row.league_code}' AND ((m.home_team_id = ${row.home_team_id} AND m.away_team_id = ${row.away_team_id}) OR (m.home_team_id = ${row.away_team_id} AND m.away_team_id = ${row.home_team_id})))`
      ).join(' OR ');
      
      const h2hRes = await dbPool.query(`
        SELECT 
          m.match_date,
          m.league_code,
          m.home_team_id,
          m.away_team_id,
          t1.name as home_team_name,
          t2.name as away_team_name,
          ms.goals_home,
          ms.goals_away
        FROM public.matches m
        JOIN public.teams t1 ON m.home_team_id = t1.id
        JOIN public.teams t2 ON m.away_team_id = t2.id
        JOIN public.match_stats ms ON m.id = ms.match_id
        WHERE m.status = 'FINISHED' AND (${pairConditions})
        ORDER BY m.match_date DESC
      `);
      h2hMatches = h2hRes.rows;
    }

    const matches = res.rows.map(row => {
      // Find H2H history for this specific match
      const h2hHistory = h2hMatches.filter(h => 
        (h.home_team_id === row.home_team_id && h.away_team_id === row.away_team_id) ||
        (h.home_team_id === row.away_team_id && h.away_team_id === row.home_team_id)
      )
      .sort((a, b) => new Date(b.match_date).getTime() - new Date(a.match_date).getTime())
      .slice(0, 5)
      .map(h => {
        let winner = 'draw';
        if (h.goals_home > h.goals_away) winner = h.home_team_id === row.home_team_id ? 'home' : 'away';
        if (h.goals_away > h.goals_home) winner = h.away_team_id === row.home_team_id ? 'home' : 'away';
        
        return {
          date: new Date(h.match_date).toLocaleDateString('es', { day: '2-digit', month: 'short', year: 'numeric' }),
          home: h.home_team_name,
          away: h.away_team_name,
          score: `${h.goals_home} - ${h.goals_away}`,
          winner,
          league: h.league_code
        };
      });

      return {
      id: row.m_id,
      home_team_name: row.home_team_name,
      away_team_name: row.away_team_name,
      match_date: row.match_date,
      status: row.status,
      league_code: row.league_code,
      
      // Inject team features for stats and H2H tabs
      stats: {
        h2h_history: h2hHistory,
        home: {
          form: row.home_form || 'WWDLW',
          xg_avg: parseFloat(row.home_xg_avg || '0'),
          xg_against_avg: parseFloat(row.home_xg_against_avg || '0'),
          possession_avg: parseFloat(row.home_possession_avg || '50'),
          shots_on_target_avg: parseFloat(row.home_shots_on_target_avg || '0'),
          btts_rate: parseFloat(row.home_btts_rate || '0'),
          over25_rate: parseFloat(row.home_over25_rate || '0'),
          corners_avg: parseFloat(row.home_corners_avg || '0'),
        },
        away: {
          form: row.away_form || 'WWDLW',
          xg_avg: parseFloat(row.away_xg_avg || '0'),
          xg_against_avg: parseFloat(row.away_xg_against_avg || '0'),
          possession_avg: parseFloat(row.away_possession_avg || '50'),
          shots_on_target_avg: parseFloat(row.away_shots_on_target_avg || '0'),
          btts_rate: parseFloat(row.away_btts_rate || '0'),
          over25_rate: parseFloat(row.away_over25_rate || '0'),
          corners_avg: parseFloat(row.away_corners_avg || '0'),
        }
      }
    };
    });

    const predictions = res.rows.map(row => {
      const pred: any = { match_id: row.match_id };
      
      for (const [key, val] of Object.entries(row)) {
        // Skip match/team metadata and feature fields
        if ([
          "id", "match_date", "status", "league_code", "home_team_name", "away_team_name", "match_id", "m_id",
          "home_form", "home_xg_avg", "home_xg_against_avg", "home_possession_avg", "home_shots_on_target_avg", "home_btts_rate", "home_over25_rate", "home_corners_avg",
          "away_form", "away_xg_avg", "away_xg_against_avg", "away_possession_avg", "away_shots_on_target_avg", "away_btts_rate", "away_over25_rate", "away_corners_avg"
        ].includes(key)) {
          continue;
        }
        
        // Safe conversion of DECIMAL database fields to JavaScript float numbers
        if (val !== null && typeof val === "string" && !isNaN(Number(val)) && val.trim() !== '') {
          pred[key] = parseFloat(val);
        } else {
          pred[key] = val;
        }
      }
      
      return pred;
    });

    return NextResponse.json({ 
      success: true, 
      matches, 
      predictions 
    });
  } catch (err: any) {
    console.error("DB Error in GET today matches:", err);
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
