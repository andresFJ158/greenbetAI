'use client';

import { useState, useEffect } from 'react';
import { Archive, Trophy, Sparkles } from 'lucide-react';

interface HistoryMatch {
  id: number;
  match_date: string;
  league_code: string;
  home_team: string;
  away_team: string;
  actual_goals_home: number | null;
  actual_goals_away: number | null;
  prediction_id: number;
  prob_home_win: number;
  prob_draw: number;
  prob_away_win: number;
  predicted_fthg: number;
  predicted_ftag: number;
  ai_summary: string | null;
  overall_confidence: number | null;
}

export default function HistoryPage() {
  const [matches, setMatches] = useState<HistoryMatch[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedMatches, setExpandedMatches] = useState<Record<number, boolean>>({});

  const fetchHistory = async () => {
    try {
      const res = await fetch('http://localhost:8000/api/admin/history-predictions', {
        headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
      });
      const data = await res.json();
      setMatches(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHistory();
  }, []);

  const toggleExpand = (id: number) => {
    setExpandedMatches(prev => ({ ...prev, [id]: !prev[id] }));
  };

  if (loading) return <div className="p-8 text-slate-500">Cargando historial de predicciones...</div>;

  return (
    <div className="max-w-7xl mx-auto p-8">
      <header className="mb-12">
          <div className="flex items-center gap-4 mb-2">
            <div className="h-10 w-10 bg-green-500/20 rounded-xl flex items-center justify-center border border-green-500/30">
              <Archive className="h-6 w-6 text-green-500" />
            </div>
            <div>
              <h1 className="text-3xl font-black text-white tracking-tight">Historial de Predicciones</h1>
              <p className="text-slate-500 text-sm">Partidos finalizados que fueron publicados, con su resultado real vs esperado.</p>
            </div>
          </div>
      </header>

      <div className="grid grid-cols-1 gap-6">
        {matches.map((match) => {
           const actualResult = match.actual_goals_home !== null && match.actual_goals_away !== null 
             ? `${match.actual_goals_home} - ${match.actual_goals_away}` 
             : 'N/D';
           
           return (
             <div key={match.id} className="bg-[#111515] border border-slate-800 rounded-3xl overflow-hidden shadow-2xl transition-all hover:border-slate-700">
               <div className="p-6 md:p-8 flex flex-col md:flex-row gap-8">
                 
                 {/* Info Partido */}
                 <div className="md:w-1/3 flex flex-col justify-center border-b md:border-b-0 md:border-r border-slate-800 pb-6 md:pb-0 pr-0 md:pr-8">
                   <div className="flex items-center gap-2 mb-4">
                     <span className="px-2 py-1 bg-slate-800 rounded text-[10px] font-black text-slate-400 uppercase tracking-widest">{match.league_code}</span>
                     <span className="text-[10px] text-slate-500 font-bold">{new Date(match.match_date).toLocaleString()}</span>
                   </div>
                   <div className="flex items-center justify-between gap-4">
                     <div className="text-center flex-1">
                       <div className="text-sm font-black text-white">{match.home_team}</div>
                     </div>
                     <div className="text-slate-700 font-black text-xs">VS</div>
                     <div className="text-center flex-1">
                       <div className="text-sm font-black text-white">{match.away_team}</div>
                     </div>
                   </div>
                 </div>

                 {/* Resultado y Predicción Resumida */}
                 <div className="flex-1 space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                       <div className="bg-[#0A0E0C] p-4 rounded-2xl border border-slate-800">
                         <div className="text-[10px] text-slate-500 font-bold uppercase mb-1">Resultado Final (Real)</div>
                         <div className="text-2xl font-black text-green-500">{actualResult}</div>
                       </div>
                       <div className="bg-[#0A0E0C] p-4 rounded-2xl border border-slate-800">
                         <div className="text-[10px] text-slate-500 font-bold uppercase mb-1">Goles Esperados (xG)</div>
                         <div className="text-2xl font-black text-slate-300">
                           {match.predicted_fthg ? match.predicted_fthg.toFixed(1) : '0'} - {match.predicted_ftag ? match.predicted_ftag.toFixed(1) : '0'}
                         </div>
                       </div>
                    </div>

                    <div className="grid grid-cols-3 gap-4">
                      <div className="bg-[#0A0E0C] p-3 rounded-xl border border-slate-800 text-center">
                        <div className="text-[9px] text-slate-500 font-bold uppercase mb-1">Prob. Local</div>
                        <div className="text-lg font-black text-white">{(match.prob_home_win * 100).toFixed(1)}%</div>
                      </div>
                      <div className="bg-[#0A0E0C] p-3 rounded-xl border border-slate-800 text-center">
                        <div className="text-[9px] text-slate-500 font-bold uppercase mb-1">Prob. Empate</div>
                        <div className="text-lg font-black text-white">{(match.prob_draw * 100).toFixed(1)}%</div>
                      </div>
                      <div className="bg-[#0A0E0C] p-3 rounded-xl border border-slate-800 text-center">
                        <div className="text-[9px] text-slate-500 font-bold uppercase mb-1">Prob. Visita</div>
                        <div className="text-lg font-black text-white">{(match.prob_away_win * 100).toFixed(1)}%</div>
                      </div>
                    </div>
                 </div>

                 {/* Acciones */}
                 <div className="md:w-48 flex flex-col justify-center gap-3">
                   <button 
                     onClick={() => toggleExpand(match.id)}
                     className="w-full bg-slate-900 text-slate-500 font-black text-[10px] py-4 rounded-xl hover:bg-slate-800 transition-all uppercase tracking-widest"
                   >
                     {expandedMatches[match.id] ? 'Ocultar Resumen IA' : 'Ver Resumen IA'}
                   </button>
                 </div>
               </div>
               
               {expandedMatches[match.id] && match.ai_summary && (
                  <div className="border-t border-slate-800 bg-[#0A0D0D] p-6 md:p-8 space-y-6">
                    <div className="bg-green-500/5 p-6 rounded-2xl border border-green-500/10">
                      <div className="flex items-center gap-2 mb-2">
                        <Sparkles className="h-4 w-4 text-green-500" />
                        <span className="text-[10px] font-black text-green-500 uppercase tracking-widest">Análisis Original del Modelo</span>
                      </div>
                      <p className="text-sm text-slate-300 leading-relaxed italic">{match.ai_summary}</p>
                      <div className="mt-4 flex items-center gap-4">
                         <div className="flex items-center gap-1">
                            <div className="text-[9px] text-slate-500 font-black uppercase">Confianza Original:</div>
                            <div className="text-xs font-black text-white">{(match.overall_confidence! * 100).toFixed(0)}%</div>
                         </div>
                      </div>
                    </div>
                  </div>
               )}
             </div>
           );
        })}
        {matches.length === 0 && (
          <div className="p-8 text-center bg-[#111515] border border-slate-800 rounded-3xl text-slate-500">
            No hay partidos en el historial.
          </div>
        )}
      </div>
    </div>
  );
}
