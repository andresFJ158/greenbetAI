'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { 
  Trophy, 
  ArrowLeft, 
  Users, 
  TrendingUp, 
  Award,
  Calendar,
  AlertCircle
} from 'lucide-react';
import { Badge } from '../../../../../components/ui/Badge';

interface Prediction {
  id: number;
  home_goals: number;
  away_goals: number;
  created_at: string;
  username: string;
  full_name: string | null;
}

interface MatchTriviaData {
  match_id: number;
  home_team: string;
  away_team: string;
  match_date: string;
  predictions: Prediction[];
}

interface PageProps {
  params: {
    id: string;
  };
}

export default function AdminTriviaDetailsPage({ params }: PageProps) {
  const [data, setData] = useState<MatchTriviaData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const router = useRouter();
  const matchId = params.id;

  const fetchTriviaData = async () => {
    try {
      const res = await fetch(`http://localhost:8000/api/trivia/admin/matches/${matchId}/predictions`, {
        headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
      });
      if (res.ok) {
        const json = await res.json();
        setData(json);
      } else {
        const errJson = await res.json();
        const errorMsg = typeof errJson.detail === 'string' ? errJson.detail : (Array.isArray(errJson.detail) ? errJson.detail[0]?.msg : JSON.stringify(errJson.detail));
        setError(errorMsg || 'No se pudo cargar la información de la trivia.');
      }
    } catch (err) {
      setError('Error de conexión con el servidor.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTriviaData();
  }, [matchId]);

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto p-8 animate-pulse text-slate-500">
        Cargando estadísticas de trivia...
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="max-w-7xl mx-auto p-8">
        <button 
          onClick={() => router.push('/admin/publish')}
          className="flex items-center gap-2 text-slate-400 hover:text-white mb-6 uppercase text-xs font-black tracking-widest"
        >
          <ArrowLeft size={16} /> Volver a Publicaciones
        </button>
        <div className="bg-color-danger/10 border border-color-danger/20 text-color-danger p-6 rounded-2xl flex items-center gap-3">
          <AlertCircle size={24} />
          <div>
            <h3 className="font-display text-sm tracking-widest font-bold">ERROR</h3>
            <p className="text-xs uppercase tracking-tight font-mono">{error || 'Datos no encontrados.'}</p>
          </div>
        </div>
      </div>
    );
  }

  // Calculate statistics
  const totalVotes = data.predictions.length;
  let homeWins = 0;
  let draws = 0;
  let awayWins = 0;

  data.predictions.forEach(p => {
    if (p.home_goals > p.away_goals) homeWins++;
    else if (p.home_goals === p.away_goals) draws++;
    else awayWins++;
  });

  const homePct = totalVotes > 0 ? ((homeWins / totalVotes) * 100).toFixed(0) : '0';
  const drawPct = totalVotes > 0 ? ((draws / totalVotes) * 100).toFixed(0) : '0';
  const awayPct = totalVotes > 0 ? ((awayWins / totalVotes) * 100).toFixed(0) : '0';

  return (
    <div className="max-w-7xl mx-auto p-8 animate-slide-up">
      <button 
        onClick={() => router.push('/admin/publish')}
        className="flex items-center gap-2 text-text-secondary hover:text-greenbet-primary mb-8 uppercase text-[10px] font-bold tracking-widest transition-all"
      >
        <ArrowLeft size={14} /> Volver a Publicaciones
      </button>

      {/* Header Match info */}
      <header className="mb-10 bg-bg-surface border border-border-default rounded-sm p-8 relative overflow-hidden">
        <div className="absolute -top-12 -right-12 w-40 h-40 bg-greenbet-primary/5 blur-3xl rounded-full" />
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 relative z-10">
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <Trophy className="text-greenbet-primary" size={18} />
              <span className="text-[10px] font-mono text-greenbet-primary tracking-[0.2em] font-bold uppercase">
                Panel de Trivia
              </span>
            </div>
            <h1 className="text-2xl font-black text-white uppercase tracking-tight">
              {data.home_team} <span className="text-greenbet-primary font-mono lowercase text-lg px-2">vs</span> {data.away_team}
            </h1>
            <div className="flex items-center gap-2 text-text-tertiary">
              <Calendar size={12} />
              <span className="text-[10px] font-mono uppercase tracking-widest">
                {new Date(data.match_date).toLocaleString()}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 bg-bg-elevated/60 border border-border-subtle py-3 px-5 rounded-sm">
            <Users className="text-greenbet-primary" size={18} />
            <div>
              <div className="text-[9px] font-mono text-text-tertiary uppercase tracking-widest">Votos Recibidos</div>
              <div className="text-xl font-display text-text-primary tracking-tight font-black">{totalVotes}</div>
            </div>
          </div>
        </div>
      </header>

      {/* Distribution Statistics Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-10">
        <div className="bg-bg-surface border border-border-default rounded-sm p-6 relative overflow-hidden">
          <div className="text-[10px] font-mono text-text-tertiary uppercase tracking-widest mb-2 font-bold">
            Apoyo Local ({data.home_team})
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-display text-greenbet-primary tracking-tighter font-black">{homePct}%</span>
            <span className="text-[10px] font-mono text-text-secondary uppercase">({homeWins} votos)</span>
          </div>
          <div className="w-full bg-bg-muted h-1 mt-4 rounded-full overflow-hidden">
            <div className="bg-greenbet-primary h-full transition-all" style={{ width: `${homePct}%` }} />
          </div>
        </div>

        <div className="bg-bg-surface border border-border-default rounded-sm p-6 relative overflow-hidden">
          <div className="text-[10px] font-mono text-text-tertiary uppercase tracking-widest mb-2 font-bold">
            Apoyo Empate
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-display text-text-primary tracking-tighter font-black">{drawPct}%</span>
            <span className="text-[10px] font-mono text-text-secondary uppercase">({draws} votos)</span>
          </div>
          <div className="w-full bg-bg-muted h-1 mt-4 rounded-full overflow-hidden">
            <div className="bg-text-secondary h-full transition-all" style={{ width: `${drawPct}%` }} />
          </div>
        </div>

        <div className="bg-bg-surface border border-border-default rounded-sm p-6 relative overflow-hidden">
          <div className="text-[10px] font-mono text-text-tertiary uppercase tracking-widest mb-2 font-bold">
            Apoyo Visitante ({data.away_team})
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-display text-color-danger tracking-tighter font-black">{awayPct}%</span>
            <span className="text-[10px] font-mono text-text-secondary uppercase">({awayWins} votos)</span>
          </div>
          <div className="w-full bg-bg-muted h-1 mt-4 rounded-full overflow-hidden">
            <div className="bg-color-danger h-full transition-all" style={{ width: `${awayPct}%` }} />
          </div>
        </div>
      </div>

      {/* Predictions Table */}
      <div className="bg-bg-surface border border-border-default rounded-sm overflow-hidden">
        <div className="px-6 py-5 border-b border-border-default bg-bg-elevated/40 flex justify-between items-center">
          <div className="flex items-center gap-2">
            <TrendingUp size={14} className="text-greenbet-primary" />
            <h3 className="font-display text-[11px] tracking-[0.2em] text-text-primary uppercase">
              Lista de Predicciones de Usuarios
            </h3>
          </div>
        </div>

        <div className="overflow-x-auto">
          {data.predictions.length === 0 ? (
            <div className="py-20 text-center text-text-tertiary">
              <Award className="h-10 w-10 text-text-tertiary mx-auto mb-3 opacity-40 animate-pulse" />
              <p className="text-[10px] font-mono uppercase tracking-[0.25em]">Aún no hay predicciones para este partido</p>
            </div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-border-subtle bg-bg-surface/50 text-[9px] font-mono text-text-tertiary uppercase tracking-widest">
                  <th className="py-4 px-6 font-bold">Usuario</th>
                  <th className="py-4 px-6 font-bold">Nombre Completo</th>
                  <th className="py-4 px-6 font-bold text-center">Predicción Exacta</th>
                  <th className="py-4 px-6 font-bold text-center">Tendencia</th>
                  <th className="py-4 px-6 font-bold text-right">Fecha / Hora</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle text-[11px]">
                {data.predictions.map((pred) => {
                  let outcomeLabel = 'Empate';
                  let outcomeVariant: 'success' | 'warning' | 'danger' | 'neutral' = 'neutral';
                  
                  if (pred.home_goals > pred.away_goals) {
                    outcomeLabel = 'Local';
                    outcomeVariant = 'success';
                  } else if (pred.home_goals < pred.away_goals) {
                    outcomeLabel = 'Visita';
                    outcomeVariant = 'danger';
                  }

                  return (
                    <tr key={pred.id} className="hover:bg-bg-elevated/30 transition-all font-mono">
                      <td className="py-4 px-6 font-bold text-greenbet-primary">
                        @{pred.username}
                      </td>
                      <td className="py-4 px-6 text-text-secondary">
                        {pred.full_name || '—'}
                      </td>
                      <td className="py-4 px-6 text-center font-display text-sm tracking-tight text-white font-black">
                        {pred.home_goals} - {pred.away_goals}
                      </td>
                      <td className="py-4 px-6 text-center">
                        <Badge label={outcomeLabel} variant={outcomeVariant} size="sm" />
                      </td>
                      <td className="py-4 px-6 text-right text-text-tertiary text-[10px]">
                        {new Date(pred.created_at).toLocaleString()}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
