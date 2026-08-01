import React from 'react';
import { Badge } from '../ui/Badge';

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

interface MatchCardProps {
  match: Match;
  prediction: Prediction | null;
  isActive?: boolean;
  onClick?: () => void;
  isLive?: boolean;
  liveMinute?: number;
}

export const MatchCard: React.FC<MatchCardProps> = ({
  match,
  prediction,
  isActive = false,
  onClick,
  isLive = false,
  liveMinute,
}) => {
  const hasAnalysis = prediction?.is_published;

  return (
    <div
      onClick={onClick}
      className={`
        group relative px-4 py-3.5 rounded-sm transition-all duration-300
        border-l-4
        ${
          hasAnalysis
            ? 'border-l-greenbet-primary bg-greenbet-primary/5'
            : 'border-l-transparent'
        }
        ${isActive ? 'bg-bg-elevated shadow-[0_0_15px_rgba(0,0,0,0.3)] ring-1 ring-greenbet-primary/20' : 'hover:bg-bg-elevated/60'}
        cursor-pointer mb-1
      `}
    >
      {/* Nombres de equipos — Orbitron style via font-display */}
      <div className="text-xs font-display font-bold text-text-primary mb-2 tracking-wide uppercase truncate">
        {match.home_team_name} <span className="text-greenbet-primary/40 font-body mx-1">vs</span> {match.away_team_name}
      </div>

      {/* Meta: hora + badge */}
      <div className="flex items-center justify-between gap-2 mb-3">
        <span className="text-[10px] font-mono text-text-secondary font-600">
          {new Date(match.match_date).toLocaleTimeString('es', {
            hour: '2-digit',
            minute: '2-digit',
          })}
        </span>
        {isLive ? (
          <Badge label={`EN VIVO ${liveMinute}'`} variant="danger" size="sm" glow />
        ) : hasAnalysis ? (
          <Badge label="ANÁLISIS" variant="success" size="sm" glow />
        ) : (
          <Badge label="PRONTO" variant="neutral" size="sm" />
        )}
      </div>

      {/* Barra de probabilidades 1X2 */}
      {prediction && (
        <div className="flex gap-0.5 h-1 rounded-full overflow-hidden bg-bg-muted/50">
          <div
            className="bg-greenbet-primary transition-all duration-500"
            style={{
              flex: prediction.prob_home_win,
            }}
          />
          <div
            className="bg-text-tertiary/40"
            style={{
              flex: prediction.prob_draw,
            }}
          />
          <div
            className="bg-color-warning transition-all duration-500"
            style={{
              flex: prediction.prob_away_win,
            }}
          />
        </div>
      )}
    </div>
  );
};
