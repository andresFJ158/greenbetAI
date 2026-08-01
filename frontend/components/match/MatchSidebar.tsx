import React from 'react';
import { MatchCard } from './MatchCard';

interface Match {
  id: number;
  home_team_name: string;
  away_team_name: string;
  match_date: string;
  status: string;
}

interface Prediction {
  is_published: boolean;
  prob_home_win: number;
  prob_draw: number;
  prob_away_win: number;
}

interface MatchSidebarProps {
  matches: Match[];
  predictions: Record<number, Prediction>;
  activeMatchId: number | null;
  onSelectMatch: (matchId: number) => void;
}

export const MatchSidebar: React.FC<MatchSidebarProps> = ({
  matches,
  predictions,
  activeMatchId,
  onSelectMatch,
}) => {
  const groupedByDay = matches.reduce((acc, match) => {
    const day = new Date(match.match_date).toLocaleDateString('es', {
      weekday: 'short',
      day: '2-digit',
      month: 'short',
    });
    if (!acc[day]) acc[day] = [];
    acc[day].push(match);
    return acc;
  }, {} as Record<string, Match[]>);

  return (
    <aside className="w-full md:w-80 bg-bg-surface/30 border-r border-border-default overflow-y-auto custom-scrollbar h-auto max-h-[25vh] md:h-full md:max-h-none shrink-0 border-b md:border-b-0">
      <div className="p-4 space-y-8">
        {Object.entries(groupedByDay).map(([day, dayMatches]) => (
          <div key={day}>
            {/* Título del día en Orbitron style via font-display */}
            <div className="text-[10px] font-display font-bold text-greenbet-primary mb-4 px-2 uppercase tracking-[0.2em] border-l-2 border-greenbet-primary/40 pl-3">
              {day}
            </div>

            {/* Partidos */}
            <div className="space-y-1">
              {dayMatches.map((match) => (
                <MatchCard
                  key={match.id}
                  match={match}
                  prediction={predictions[match.id] || null}
                  isActive={activeMatchId === match.id}
                  onClick={() => onSelectMatch(match.id)}
                />
              ))}
            </div>
          </div>
        ))}

        {matches.length === 0 && (
          <div className="text-center py-20 px-4">
            <div className="text-3xl mb-4 opacity-20">⚽</div>
            <p className="text-[11px] font-mono text-text-tertiary uppercase tracking-widest">
              No hay partidos publicados para hoy
            </p>
          </div>
        )}
      </div>
    </aside>
  );
};
