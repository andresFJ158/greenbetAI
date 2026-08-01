'use client';

import { useState, useEffect } from 'react';
import { 
  CheckCircle2, 
  Sparkles, 
  Globe, 
  BarChart3,
  RefreshCcw,
  Trophy
} from 'lucide-react';

interface PendingMatch {
  id: number;
  match_date: string;
  league_code: string;
  home_team: string;
  away_team: string;
  home_logo?: string;
  away_logo?: string;
  prediction_id: number | null;
  is_published: boolean;
  
  // 1X2 & Doble Oportunidad
  prob_home_win: number | null;
  prob_draw: number | null;
  prob_away_win: number | null;
  prob_double_1x: number | null;
  prob_double_x2: number | null;
  prob_double_12: number | null;
  
  // Goles FT
  predicted_fthg: number | null;
  predicted_ftag: number | null;
  predicted_total_goals: number | null;
  prob_over_05: number | null;
  prob_over_15: number | null;
  prob_over_25: number | null;
  prob_over_35: number | null;
  prob_under_25: number | null;
  prob_btts: number | null;
  prob_clean_sheet_home: number | null;
  prob_clean_sheet_away: number | null;
  
  // Primer Tiempo & HT/FT
  predicted_ht_goals_home: number | null;
  predicted_ht_goals_away: number | null;
  predicted_ht_total_goals: number | null;
  prob_ht_over_05: number | null;
  prob_ht_over_15: number | null;
  prob_ht_home: number | null;
  prob_ht_draw: number | null;
  prob_ht_away: number | null;
  prob_htft_hh: number | null;
  prob_htft_hd: number | null;
  prob_htft_ha: number | null;
  prob_htft_dh: number | null;
  prob_htft_dd: number | null;
  prob_htft_da: number | null;
  prob_htft_ah: number | null;
  prob_htft_ad: number | null;
  prob_htft_aa: number | null;
  
  // Tiros
  predicted_shots_home: number | null;
  predicted_shots_away: number | null;
  predicted_shots_total: number | null;
  predicted_sot_home: number | null;
  predicted_sot_away: number | null;
  predicted_sot_total: number | null;
  prob_most_shots_home: number | null;
  prob_most_shots_away: number | null;
  
  // Corners
  predicted_corners_home: number | null;
  predicted_corners_away: number | null;
  predicted_corners_total: number | null;
  prob_corners_over_75: number | null;
  prob_corners_over_85: number | null;
  prob_corners_over_95: number | null;
  prob_corners_over_105: number | null;
  prob_most_corners_home: number | null;
  prob_most_corners_away: number | null;
  predicted_corners_diff: number | null;
  
  // Tarjetas & Faltas
  predicted_yellows_home: number | null;
  predicted_yellows_away: number | null;
  predicted_yellows_total: number | null;
  predicted_reds_home: number | null;
  predicted_reds_away: number | null;
  prob_any_red: number | null;
  predicted_booking_pts_home: number | null;
  predicted_booking_pts_away: number | null;
  predicted_booking_pts_total: number | null;
  predicted_fouls_home: number | null;
  predicted_fouls_away: number | null;
  predicted_fouls_total: number | null;
  
  // General
  overall_confidence: number | null;
  ai_summary: string | null;
}

export default function PublishPage() {
  const [matches, setMatches] = useState<PendingMatch[]>([]);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState<number | null>(null);
  const [editingMatch, setEditingMatch] = useState<PendingMatch | null>(null);
  const [editForm, setEditForm] = useState<any>({});

  // Guardamos las pestañas activas para el análisis expandido de cada partido
  const [activeTabs, setActiveTabs] = useState<Record<number, string>>({});
  const [expandedMatches, setExpandedMatches] = useState<Record<number, boolean>>({});

  const toggleExpand = (matchId: number) => {
    setExpandedMatches(prev => ({ ...prev, [matchId]: !prev[matchId] }));
    if (!activeTabs[matchId]) {
      setActiveTabs(prev => ({ ...prev, [matchId]: 'resultado' }));
    }
  };

  const handleEditClick = (match: PendingMatch) => {
    setEditingMatch(match);
    setEditForm({
      prob_home_win: match.prob_home_win,
      prob_draw: match.prob_draw,
      prob_away_win: match.prob_away_win,
      prob_double_1x: match.prob_double_1x,
      prob_double_x2: match.prob_double_x2,
      prob_double_12: match.prob_double_12,
      prob_btts: match.prob_btts,
      predicted_fthg: match.predicted_fthg,
      predicted_ftag: match.predicted_ftag,
      prob_over_25: match.prob_over_25,
      predicted_shots_home: match.predicted_shots_home,
      predicted_shots_away: match.predicted_shots_away,
      predicted_corners_total: match.predicted_corners_total,
      predicted_yellows_total: match.predicted_yellows_total,
      predicted_ht_goals_home: match.predicted_ht_goals_home,
      predicted_ht_goals_away: match.predicted_ht_goals_away,
      overall_confidence: match.overall_confidence,
      ai_summary: match.ai_summary
    });
  };

  const submitEdit = async () => {
    if (!editingMatch || !editingMatch.prediction_id) return;
    try {
      const res = await fetch(`http://localhost:8000/api/admin/predictions/${editingMatch.prediction_id}`, {
        method: 'PATCH',
        headers: { 
          'Authorization': `Bearer ${localStorage.getItem('token')}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(editForm)
      });
      if (res.ok) {
        setEditingMatch(null);
        fetchMatches();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const fetchMatches = async () => {
    try {
      const res = await fetch('http://localhost:8000/api/admin/pending-publications', {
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
    fetchMatches();
  }, []);

  const handleAnalyze = async (matchId: number) => {
    setProcessing(matchId);
    try {
      const res = await fetch(`http://localhost:8000/api/admin/analyze/${matchId}`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
      });
      if (res.ok) {
        await fetchMatches();
      }
    } catch (err) {
      console.error(err);
    } finally {
      setProcessing(null);
    }
  };

  const handlePublish = async (matchId: number) => {
    try {
      const res = await fetch(`http://localhost:8000/api/admin/publish/${matchId}`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
      });
      if (res.ok) {
        await fetchMatches();
      }
    } catch (err) {
      console.error(err);
    }
  };

  if (loading) return <div className="p-8 text-slate-500">Cargando protocolo de publicación...</div>;

  return (
    <div className="max-w-7xl mx-auto p-8">
      <header className="mb-12">
          <div className="flex items-center gap-4 mb-2">
            <div className="h-10 w-10 bg-green-500/20 rounded-xl flex items-center justify-center border border-green-500/30">
              <Globe className="h-6 w-6 text-green-500" />
            </div>
            <div>
              <h1 className="text-3xl font-black text-white tracking-tight">Publicar Predicciones</h1>
              <p className="text-slate-500 text-sm">Verifica el análisis de la IA antes de lanzar el pronóstico a la plataforma.</p>
            </div>
          </div>
      </header>

      <div className="grid grid-cols-1 gap-6">
        {matches.map((match) => (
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
                    <div className="h-12 w-12 bg-slate-900 rounded-full mx-auto mb-2 flex items-center justify-center text-slate-700 text-xs border border-slate-800">LOGO</div>
                    <div className="text-sm font-black text-white">{match.home_team}</div>
                  </div>
                  <div className="text-slate-700 font-black text-xs">VS</div>
                  <div className="text-center flex-1">
                    <div className="h-12 w-12 bg-slate-900 rounded-full mx-auto mb-2 flex items-center justify-center text-slate-700 text-xs border border-slate-800">LOGO</div>
                    <div className="text-sm font-black text-white">{match.away_team}</div>
                  </div>
                </div>
              </div>

              {/* Resultados Análisis */}
              <div className="flex-1 space-y-4">
                {!match.prediction_id ? (
                  <div className="h-full flex flex-col items-center justify-center py-8 bg-[#0A0E0C] rounded-2xl border border-dashed border-slate-800">
                    <BarChart3 className="h-8 w-8 text-slate-700 mb-2" />
                    <p className="text-xs text-slate-600 font-bold uppercase tracking-widest">Sin Análisis Previo</p>
                    <button 
                      onClick={() => handleAnalyze(match.id)}
                      disabled={processing === match.id}
                      className="mt-4 flex items-center gap-2 px-6 py-2 bg-white text-black text-[10px] font-black rounded-lg hover:bg-green-500 transition-all uppercase tracking-widest disabled:opacity-50"
                    >
                      {processing === match.id ? <RefreshCcw className="h-3 w-3 animate-spin" /> : <Sparkles className="h-3 w-3" />}
                      Iniciar Análisis IA
                    </button>
                  </div>
                ) : (
                  <div className="space-y-6">
                    <div className="grid grid-cols-3 gap-4">
                      <div className="bg-[#0A0E0C] p-4 rounded-2xl border border-slate-800">
                        <div className="text-[10px] text-slate-500 font-bold uppercase mb-1">Local</div>
                        <div className="text-xl font-black text-green-500">{(match.prob_home_win! * 100).toFixed(1)}%</div>
                      </div>
                      <div className="bg-[#0A0E0C] p-4 rounded-2xl border border-slate-800">
                        <div className="text-[10px] text-slate-500 font-bold uppercase mb-1">Empate</div>
                        <div className="text-xl font-black text-slate-300">{(match.prob_draw! * 100).toFixed(1)}%</div>
                      </div>
                      <div className="bg-[#0A0E0C] p-4 rounded-2xl border border-slate-800">
                        <div className="text-[10px] text-slate-500 font-bold uppercase mb-1">Visita</div>
                        <div className="text-xl font-black text-red-500">{(match.prob_away_win! * 100).toFixed(1)}%</div>
                      </div>
                    </div>
                    
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                      <div className="bg-[#0A0E0C] p-3 rounded-xl border border-slate-800">
                        <div className="text-[9px] text-slate-500 font-bold uppercase mb-1">Remates (S)</div>
                        <div className="text-sm font-black text-white">{match.predicted_shots_home} - {match.predicted_shots_away}</div>
                      </div>
                      <div className="bg-[#0A0E0C] p-3 rounded-xl border border-slate-800">
                        <div className="text-[9px] text-slate-500 font-bold uppercase mb-1">A Puerta (ST)</div>
                        <div className="text-sm font-black text-white">{match.predicted_sot_home} - {match.predicted_sot_away}</div>
                      </div>
                      <div className="bg-[#0A0E0C] p-3 rounded-xl border border-slate-800">
                        <div className="text-[9px] text-slate-500 font-bold uppercase mb-1">Corners (C)</div>
                        <div className="text-sm font-black text-white">{match.predicted_corners_total}</div>
                      </div>
                      <div className="bg-[#0A0E0C] p-3 rounded-xl border border-slate-800">
                        <div className="text-[9px] text-slate-500 font-bold uppercase mb-1">Prom. Goles</div>
                        <div className="text-sm font-black text-green-500">{match.predicted_fthg} - {match.predicted_ftag} ({match.predicted_total_goals})</div>
                      </div>
                    </div>
                    
                    <div className="bg-green-500/5 p-6 rounded-2xl border border-green-500/10">
                      <div className="flex items-center gap-2 mb-2">
                        <Sparkles className="h-4 w-4 text-green-500" />
                        <span className="text-[10px] font-black text-green-500 uppercase tracking-widest">Análisis del Modelo</span>
                      </div>
                      <p className="text-sm text-slate-300 leading-relaxed italic">{match.ai_summary}</p>
                      <div className="mt-4 flex items-center gap-4">
                         <div className="flex items-center gap-1">
                            <div className="text-[9px] text-slate-500 font-black uppercase">Confianza:</div>
                            <div className="text-xs font-black text-white">{(match.overall_confidence! * 100).toFixed(0)}%</div>
                         </div>
                         <button 
                            onClick={() => handleAnalyze(match.id)}
                            className="text-[9px] text-slate-500 hover:text-green-500 underline font-black uppercase"
                          >
                            Recalcular
                          </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
                           {/* Acciones Finales */}
              <div className="md:w-48 flex flex-col justify-center gap-3">
                {match.prediction_id && !match.is_published && (
                   <button 
                    onClick={() => handlePublish(match.id)}
                    className="w-full py-3.5 bg-black border border-greenbet-primary/50 text-greenbet-primary font-display text-[11px] font-black tracking-[0.15em] uppercase transition-all duration-300 rounded-lg flex items-center justify-center gap-2 shadow-[0_0_20px_rgba(0,224,90,0.2)] hover:shadow-[0_0_30px_rgba(0,224,90,0.4)] hover:bg-greenbet-primary/10 hover:border-greenbet-primary hover:scale-[1.02] active:scale-[0.98] group"
                   >
                     <CheckCircle2 className="h-4 w-4 group-hover:scale-125 transition-transform duration-300" />
                     Publicar
                   </button>
                )}
                {match.is_published && (
                   <div className="space-y-2 w-full">
                     <div className="w-full bg-slate-800 text-slate-400 font-black text-[10px] py-4 rounded-xl uppercase tracking-widest flex items-center justify-center gap-2 cursor-default">
                       <CheckCircle2 className="h-4 w-4 text-green-500" />
                       En Vivo / Publicado
                     </div>
                     <a
                       href={`/admin/publish/${match.id}/trivia`}
                       className="w-full bg-green-500/10 text-green-500 hover:bg-green-500 hover:text-black border border-green-500/30 font-black text-[10px] py-4 rounded-xl uppercase tracking-widest flex items-center justify-center gap-2 transition-all text-center"
                     >
                       <Trophy className="h-4 w-4" />
                       Ver Trivias
                     </a>
                   </div>
                )}
                <button 
                  onClick={() => match.prediction_id && handleEditClick(match)}
                  disabled={!match.prediction_id}
                  className="w-full bg-slate-900 text-slate-500 font-black text-[10px] py-4 rounded-xl hover:bg-slate-800 transition-all uppercase tracking-widest disabled:opacity-50"
                >
                  Editar Datos
                </button>
                
                {match.prediction_id && (
                  <button 
                    onClick={() => toggleExpand(match.id)}
                    className={`w-full font-black text-[10px] py-4 rounded-xl transition-all uppercase tracking-widest flex items-center justify-center gap-2 border ${
                      expandedMatches[match.id]
                        ? 'bg-green-500/10 text-green-500 border-green-500/30 hover:bg-green-500/20 shadow-[0_0_15px_rgba(34,197,94,0.1)]'
                        : 'bg-[#1e2525] hover:bg-[#252f2f] text-slate-300 hover:text-green-400 border-slate-800'
                    }`}
                  >
                    <span>{expandedMatches[match.id] ? 'Ocultar Análisis' : 'Ver Análisis Avanzado'}</span>
                    <svg className={`h-3 w-3 transform transition-transform ${expandedMatches[match.id] ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M19 9l-7 7-7-7" />
                    </svg>
                  </button>
                )}
              </div>

            </div>

            {/* Panel de Análisis Avanzado Expandido */}
            {match.prediction_id && expandedMatches[match.id] && (
              <div className="border-t border-slate-800 bg-[#0A0D0D] p-6 md:p-8 space-y-6">
                <div className="flex flex-wrap gap-2 border-b border-slate-850 pb-4">
                  {[
                    { id: 'resultado', label: 'Resultado y HT/FT' },
                    { id: 'goles', label: 'Goles y Descanso' },
                    { id: 'tiros', label: 'Tiros y Faltas' },
                    { id: 'corners', label: 'Córners y Tarjetas' }
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      onClick={() => setActiveTabs(prev => ({ ...prev, [match.id]: tab.id }))}
                      className={`flex-1 sm:flex-none px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all border ${
                        (activeTabs[match.id] || 'resultado') === tab.id
                          ? 'bg-green-500 text-black border-green-500 shadow-[0_0_15px_rgba(34,197,94,0.4)] hover:bg-green-400'
                          : 'bg-[#111515] text-slate-400 border-slate-800 hover:border-slate-700 hover:text-white'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                {/* Contenido Pestaña 1: Resultado y HT/FT */}
                {(activeTabs[match.id] || 'resultado') === 'resultado' && (
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 animate-fadeIn">
                    <div className="bg-[#111515] p-6 rounded-2xl border border-slate-800 space-y-4">
                      <div className="text-xs font-bold text-slate-400 uppercase tracking-widest border-b border-slate-800 pb-2">Mercado Principal y Doble Oportunidad</div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-center">
                        <div className="bg-[#0A0E0C] p-3 rounded-xl border border-slate-800">
                          <div className="text-[9px] text-slate-500 font-bold mb-1 uppercase">Local</div>
                          <div className="text-sm font-black text-green-500">{((match.prob_home_win || 0) * 100).toFixed(1)}%</div>
                        </div>
                        <div className="bg-[#0A0E0C] p-3 rounded-xl border border-slate-800">
                          <div className="text-[9px] text-slate-500 font-bold mb-1 uppercase">Empate</div>
                          <div className="text-sm font-black text-slate-300">{((match.prob_draw || 0) * 100).toFixed(1)}%</div>
                        </div>
                        <div className="bg-[#0A0E0C] p-3 rounded-xl border border-slate-800">
                          <div className="text-[9px] text-slate-500 font-bold mb-1 uppercase">Visita</div>
                          <div className="text-sm font-black text-red-500">{((match.prob_away_win || 0) * 100).toFixed(1)}%</div>
                        </div>
                        <div className="bg-[#0A0E0C] p-3 rounded-xl border border-slate-800 col-span-1 sm:col-span-3 grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <div className="bg-[#0e1212] p-2 rounded-lg text-center">
                            <div className="text-[8px] text-slate-500 font-black mb-0.5 uppercase">1X</div>
                            <div className="text-xs font-black text-slate-200">{((match.prob_double_1x || 0) * 100).toFixed(1)}%</div>
                          </div>
                          <div className="bg-[#0e1212] p-2 rounded-lg text-center">
                            <div className="text-[8px] text-slate-500 font-black mb-0.5 uppercase">X2</div>
                            <div className="text-xs font-black text-slate-200">{((match.prob_double_x2 || 0) * 100).toFixed(1)}%</div>
                          </div>
                          <div className="bg-[#0e1212] p-2 rounded-lg text-center">
                            <div className="text-[8px] text-slate-500 font-black mb-0.5 uppercase">12</div>
                            <div className="text-xs font-black text-slate-200">{((match.prob_double_12 || 0) * 100).toFixed(1)}%</div>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="bg-[#111515] p-6 rounded-2xl border border-slate-800 space-y-4">
                      <div className="text-xs font-bold text-slate-400 uppercase tracking-widest border-b border-slate-800 pb-2">Resultado HT/FT (Descanso / Final)</div>
                      <div className="overflow-x-auto">
                        <table className="w-full text-center text-[11px] border-collapse">
                          <thead>
                            <tr className="border-b border-slate-800">
                              <th className="p-2 text-slate-500 font-bold text-left uppercase text-[9px]">HT \ FT</th>
                              <th className="p-2 text-slate-400 font-black uppercase text-[9px]">Local (L)</th>
                              <th className="p-2 text-slate-400 font-black uppercase text-[9px]">Empate (E)</th>
                              <th className="p-2 text-slate-400 font-black uppercase text-[9px]">Visita (V)</th>
                            </tr>
                          </thead>
                          <tbody>
                            <tr className="border-b border-slate-800">
                              <td className="p-2 text-slate-400 font-bold text-left">Local (L)</td>
                              <td className="p-2 text-green-500 font-black">{((match.prob_htft_hh || 0) * 100).toFixed(1)}%</td>
                              <td className="p-2 text-slate-300">{((match.prob_htft_hd || 0) * 100).toFixed(1)}%</td>
                              <td className="p-2 text-red-500">{((match.prob_htft_ha || 0) * 100).toFixed(1)}%</td>
                            </tr>
                            <tr className="border-b border-slate-800">
                              <td className="p-2 text-slate-400 font-bold text-left">Empate (E)</td>
                              <td className="p-2 text-green-500">{((match.prob_htft_dh || 0) * 100).toFixed(1)}%</td>
                              <td className="p-2 text-slate-300 font-black">{((match.prob_htft_dd || 0) * 100).toFixed(1)}%</td>
                              <td className="p-2 text-red-500">{((match.prob_htft_da || 0) * 100).toFixed(1)}%</td>
                            </tr>
                            <tr>
                              <td className="p-2 text-slate-400 font-bold text-left">Visita (V)</td>
                              <td className="p-2 text-green-500">{((match.prob_htft_ah || 0) * 100).toFixed(1)}%</td>
                              <td className="p-2 text-slate-300">{((match.prob_htft_ad || 0) * 100).toFixed(1)}%</td>
                              <td className="p-2 text-red-500 font-black">{((match.prob_htft_aa || 0) * 100).toFixed(1)}%</td>
                            </tr>
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                )}

                {/* Contenido Pestaña 2: Goles y Descanso */}
                {(activeTabs[match.id] || 'resultado') === 'goles' && (
                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 animate-fadeIn">
                    <div className="bg-[#111515] p-6 rounded-2xl border border-slate-800 space-y-4">
                      <div className="text-xs font-bold text-slate-400 uppercase tracking-widest border-b border-slate-800 pb-2">Goles Esperados (xG)</div>
                      <div className="space-y-3">
                        <div className="flex justify-between items-center text-xs">
                          <span className="text-slate-500">xG FT Local:</span>
                          <span className="font-black text-white">{match.predicted_fthg || '0.00'}</span>
                        </div>
                        <div className="flex justify-between items-center text-xs">
                          <span className="text-slate-500">xG FT Visitante:</span>
                          <span className="font-black text-white">{match.predicted_ftag || '0.00'}</span>
                        </div>
                        <div className="flex justify-between items-center text-xs border-t border-slate-800 pt-2">
                          <span className="text-slate-400 font-bold">xG FT Total:</span>
                          <span className="font-black text-green-500">{match.predicted_total_goals || '0.00'}</span>
                        </div>
                        <div className="flex justify-between items-center text-xs border-t border-slate-800 pt-2">
                          <span className="text-slate-500">xG HT Local:</span>
                          <span className="font-black text-white">{match.predicted_ht_goals_home || '0.00'}</span>
                        </div>
                        <div className="flex justify-between items-center text-xs">
                          <span className="text-slate-500">xG HT Visitante:</span>
                          <span className="font-black text-white">{match.predicted_ht_goals_away || '0.00'}</span>
                        </div>
                        <div className="flex justify-between items-center text-xs border-t border-slate-800 pt-2">
                          <span className="text-slate-400 font-bold">xG HT Total:</span>
                          <span className="font-black text-green-500">{match.predicted_ht_total_goals || '0.00'}</span>
                        </div>
                      </div>
                    </div>

                    <div className="bg-[#111515] p-6 rounded-2xl border border-slate-800 space-y-4">
                      <div className="text-xs font-bold text-slate-400 uppercase tracking-widest border-b border-slate-800 pb-2">Mercados Goles FT</div>
                      <div className="grid grid-cols-2 sm:grid-cols-2 gap-3 text-center">
                        <div className="bg-[#0A0E0C] p-2.5 rounded-xl border border-slate-800">
                          <div className="text-[9px] text-slate-500 font-bold mb-0.5 uppercase">Over 0.5</div>
                          <div className="text-sm font-black text-white">{((match.prob_over_05 || 0) * 100).toFixed(1)}%</div>
                        </div>
                        <div className="bg-[#0A0E0C] p-2.5 rounded-xl border border-slate-800">
                          <div className="text-[9px] text-slate-500 font-bold mb-0.5 uppercase">Over 1.5</div>
                          <div className="text-sm font-black text-white">{((match.prob_over_15 || 0) * 100).toFixed(1)}%</div>
                        </div>
                        <div className="bg-[#0A0E0C] p-2.5 rounded-xl border border-slate-800">
                          <div className="text-[9px] text-slate-500 font-bold mb-0.5 uppercase">Over 2.5</div>
                          <div className="text-sm font-black text-green-500">{((match.prob_over_25 || 0) * 100).toFixed(1)}%</div>
                        </div>
                        <div className="bg-[#0A0E0C] p-2.5 rounded-xl border border-slate-800">
                          <div className="text-[9px] text-slate-500 font-bold mb-0.5 uppercase">Over 3.5</div>
                          <div className="text-sm font-black text-white">{((match.prob_over_35 || 0) * 100).toFixed(1)}%</div>
                        </div>
                        <div className="bg-[#0A0E0C] p-2.5 rounded-xl border border-slate-800 col-span-2 flex justify-between px-4 py-2 items-center">
                          <span className="text-[9px] text-slate-500 font-black uppercase">Under 2.5:</span>
                          <span className="text-xs font-black text-slate-300">{((match.prob_under_25 || 0) * 100).toFixed(1)}%</span>
                        </div>
                      </div>
                    </div>

                    <div className="bg-[#111515] p-6 rounded-2xl border border-slate-800 space-y-4">
                      <div className="text-xs font-bold text-slate-400 uppercase tracking-widest border-b border-slate-800 pb-2">Ambos Anotan & Portería Cero</div>
                      <div className="space-y-3">
                        <div className="flex justify-between items-center text-xs">
                          <span className="text-slate-500 uppercase font-black text-[9px]">BTTS - SÍ:</span>
                          <span className="font-black text-green-500">{((match.prob_btts || 0) * 100).toFixed(1)}%</span>
                        </div>
                        <div className="flex justify-between items-center text-xs">
                          <span className="text-slate-500 uppercase font-black text-[9px]">BTTS - NO:</span>
                          <span className="font-black text-slate-400">{((1 - (match.prob_btts || 0)) * 100).toFixed(1)}%</span>
                        </div>
                        <div className="flex justify-between items-center text-xs border-t border-slate-800 pt-2">
                          <span className="text-slate-500 uppercase font-black text-[9px]">Arco Cero Local:</span>
                          <span className="font-black text-white">{((match.prob_clean_sheet_home || 0) * 100).toFixed(1)}%</span>
                        </div>
                        <div className="flex justify-between items-center text-xs">
                          <span className="text-slate-500 uppercase font-black text-[9px]">Arco Cero Visita:</span>
                          <span className="font-black text-white">{((match.prob_clean_sheet_away || 0) * 100).toFixed(1)}%</span>
                        </div>
                        <div className="flex justify-between items-center text-xs border-t border-slate-800 pt-2">
                          <span className="text-slate-500 uppercase font-black text-[9px]">Descanso Over 0.5:</span>
                          <span className="font-black text-slate-200">{((match.prob_ht_over_05 || 0) * 100).toFixed(1)}%</span>
                        </div>
                        <div className="flex justify-between items-center text-xs">
                          <span className="text-slate-500 uppercase font-black text-[9px]">Descanso Over 1.5:</span>
                          <span className="font-black text-slate-200">{((match.prob_ht_over_15 || 0) * 100).toFixed(1)}%</span>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Contenido Pestaña 3: Tiros y Faltas */}
                {(activeTabs[match.id] || 'resultado') === 'tiros' && (
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 animate-fadeIn">
                    <div className="bg-[#111515] p-6 rounded-2xl border border-slate-800 space-y-4">
                      <div className="text-xs font-bold text-slate-400 uppercase tracking-widest border-b border-slate-800 pb-2">Expectativa de Tiros (Shots)</div>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-center">
                        <div className="bg-[#0A0E0C] p-3 rounded-xl border border-slate-800">
                          <div className="text-[9px] text-slate-500 font-bold mb-1 uppercase">Tiros Local</div>
                          <div className="text-sm font-black text-white">{match.predicted_shots_home || '0'}</div>
                        </div>
                        <div className="bg-[#0A0E0C] p-3 rounded-xl border border-slate-800">
                          <div className="text-[9px] text-slate-500 font-bold mb-1 uppercase">Tiros Visita</div>
                          <div className="text-sm font-black text-white">{match.predicted_shots_away || '0'}</div>
                        </div>
                        <div className="bg-[#0A0E0C] p-3 rounded-xl border border-slate-800">
                          <div className="text-[9px] text-slate-500 font-bold mb-1 uppercase">Tiros Totales</div>
                          <div className="text-sm font-black text-green-500">{match.predicted_shots_total || '0'}</div>
                        </div>
                        <div className="bg-[#0A0E0C] p-3 rounded-xl border border-slate-800">
                          <div className="text-[9px] text-slate-500 font-bold mb-1 uppercase">A Puerta Local</div>
                          <div className="text-sm font-black text-white">{match.predicted_sot_home || '0'}</div>
                        </div>
                        <div className="bg-[#0A0E0C] p-3 rounded-xl border border-slate-800">
                          <div className="text-[9px] text-slate-500 font-bold mb-1 uppercase">A Puerta Visita</div>
                          <div className="text-sm font-black text-white">{match.predicted_sot_away || '0'}</div>
                        </div>
                        <div className="bg-[#0A0E0C] p-3 rounded-xl border border-slate-800">
                          <div className="text-[9px] text-slate-550 font-bold mb-1 uppercase">A Puerta Total</div>
                          <div className="text-sm font-black text-green-500">{match.predicted_sot_total || '0'}</div>
                        </div>
                      </div>
                    </div>

                    <div className="bg-[#111515] p-6 rounded-2xl border border-slate-800 space-y-4">
                      <div className="text-xs font-bold text-slate-400 uppercase tracking-widest border-b border-slate-800 pb-2">Ventaja Tiros y Faltas Esperadas</div>
                      <div className="space-y-4">
                        <div className="grid grid-cols-2 gap-3 text-center">
                          <div className="bg-[#0A0E0C] p-2.5 rounded-xl border border-slate-800">
                            <div className="text-[8px] text-slate-500 font-black mb-1 uppercase">Más Tiros Local %</div>
                            <div className="text-xs font-black text-green-500">{((match.prob_most_shots_home || 0) * 100).toFixed(1)}%</div>
                          </div>
                          <div className="bg-[#0A0E0C] p-2.5 rounded-xl border border-slate-800">
                            <div className="text-[8px] text-slate-500 font-black mb-1 uppercase">Más Tiros Visita %</div>
                            <div className="text-xs font-black text-red-500">{((match.prob_most_shots_away || 0) * 100).toFixed(1)}%</div>
                          </div>
                        </div>
                        <div className="border-t border-slate-805 pt-3 space-y-2">
                          <div className="flex justify-between items-center text-xs">
                            <span className="text-slate-500 uppercase font-black text-[9px]">Faltas Local:</span>
                            <span className="font-black text-white">{match.predicted_fouls_home || '0'}</span>
                          </div>
                          <div className="flex justify-between items-center text-xs">
                            <span className="text-slate-500 uppercase font-black text-[9px]">Faltas Visitante:</span>
                            <span className="font-black text-white">{match.predicted_fouls_away || '0'}</span>
                          </div>
                          <div className="flex justify-between items-center text-xs">
                            <span className="text-slate-400 uppercase font-black text-[9px]">Faltas Totales:</span>
                            <span className="font-black text-green-500">{match.predicted_fouls_total || '0'}</span>
                          </div>
                          <div className="flex justify-between items-center text-xs border-t border-slate-800 pt-2">
                            <span className="text-slate-400 uppercase font-black text-[9px]">Equipo con más Faltas:</span>
                            <span className="font-black text-slate-200">
                              {(match.predicted_fouls_home || 0) > (match.predicted_fouls_away || 0)
                                ? match.home_team
                                : (match.predicted_fouls_home || 0) < (match.predicted_fouls_away || 0)
                                ? match.away_team
                                : 'Igualado'}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Contenido Pestaña 4: Corners y Tarjetas */}
                {(activeTabs[match.id] || 'resultado') === 'corners' && (
                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 animate-fadeIn">
                    <div className="bg-[#111515] p-6 rounded-2xl border border-slate-800 space-y-4">
                      <div className="text-xs font-bold text-slate-400 uppercase tracking-widest border-b border-slate-800 pb-2">Corners Esperados</div>
                      <div className="space-y-2">
                        <div className="flex justify-between items-center text-xs">
                          <span className="text-slate-500">Local Corners:</span>
                          <span className="font-black text-white">{match.predicted_corners_home || '0'}</span>
                        </div>
                        <div className="flex justify-between items-center text-xs">
                          <span className="text-slate-500">Visitante Corners:</span>
                          <span className="font-black text-white">{match.predicted_corners_away || '0'}</span>
                        </div>
                        <div className="flex justify-between items-center text-xs border-t border-slate-800 pt-2">
                          <span className="text-slate-400 font-bold">Corners Totales:</span>
                          <span className="font-black text-green-500">{match.predicted_corners_total || '0'}</span>
                        </div>
                        <div className="flex justify-between items-center text-xs">
                          <span className="text-slate-500">Diferencia Corners:</span>
                          <span className="font-black text-slate-200">{match.predicted_corners_diff || '0'}</span>
                        </div>
                        <div className="flex justify-between items-center text-xs border-t border-slate-800 pt-2">
                          <span className="text-[9px] text-slate-500 font-black uppercase">Más Corners Local:</span>
                          <span className="font-black text-slate-200">{((match.prob_most_corners_home || 0) * 100).toFixed(1)}%</span>
                        </div>
                        <div className="flex justify-between items-center text-xs">
                          <span className="text-[9px] text-slate-500 font-black uppercase">Más Corners Visita:</span>
                          <span className="font-black text-slate-200">{((match.prob_most_corners_away || 0) * 100).toFixed(1)}%</span>
                        </div>
                      </div>
                    </div>

                    <div className="bg-[#111515] p-6 rounded-2xl border border-slate-800 space-y-4">
                      <div className="text-xs font-bold text-slate-400 uppercase tracking-widest border-b border-slate-800 pb-2">Mercados Corners</div>
                      <div className="grid grid-cols-2 sm:grid-cols-2 gap-3 text-center">
                        <div className="bg-[#0A0E0C] p-2.5 rounded-xl border border-slate-800">
                          <div className="text-[9px] text-slate-500 font-bold mb-0.5 uppercase">Over 7.5</div>
                          <div className="text-sm font-black text-white">{((match.prob_corners_over_75 || 0) * 100).toFixed(1)}%</div>
                        </div>
                        <div className="bg-[#0A0E0C] p-2.5 rounded-xl border border-slate-800">
                          <div className="text-[9px] text-slate-500 font-bold mb-0.5 uppercase">Over 8.5</div>
                          <div className="text-sm font-black text-white">{((match.prob_corners_over_85 || 0) * 100).toFixed(1)}%</div>
                        </div>
                        <div className="bg-[#0A0E0C] p-2.5 rounded-xl border border-slate-800">
                          <div className="text-[9px] text-slate-500 font-bold mb-0.5 uppercase">Over 9.5</div>
                          <div className="text-sm font-black text-green-500">{((match.prob_corners_over_95 || 0) * 100).toFixed(1)}%</div>
                        </div>
                        <div className="bg-[#0A0E0C] p-2.5 rounded-xl border border-slate-800">
                          <div className="text-[9px] text-slate-500 font-bold mb-0.5 uppercase">Over 10.5</div>
                          <div className="text-sm font-black text-white">{((match.prob_corners_over_105 || 0) * 100).toFixed(1)}%</div>
                        </div>
                      </div>
                    </div>

                    <div className="bg-[#111515] p-6 rounded-2xl border border-slate-800 space-y-4">
                      <div className="text-xs font-bold text-slate-400 uppercase tracking-widest border-b border-slate-800 pb-2">Disciplina (Tarjetas)</div>
                      <div className="space-y-2">
                        <div className="flex justify-between items-center text-xs">
                          <span className="text-slate-500">Amarillas Totales:</span>
                          <span className="font-black text-white">{match.predicted_yellows_total || '0'}</span>
                        </div>
                        <div className="flex justify-between items-center text-xs">
                          <span className="text-slate-500">Rojas Local:</span>
                          <span className="font-black text-red-400">{match.predicted_reds_home || '0.00'}</span>
                        </div>
                        <div className="flex justify-between items-center text-xs">
                          <span className="text-slate-550">Rojas Visitante:</span>
                          <span className="font-black text-red-400">{match.predicted_reds_away || '0.00'}</span>
                        </div>
                        <div className="flex justify-between items-center text-xs border-t border-slate-800 pt-2">
                          <span className="text-red-500 font-bold uppercase text-[9px]">Alguna Tarjeta Roja %:</span>
                          <span className="font-black text-red-500">{((match.prob_any_red || 0) * 100).toFixed(1)}%</span>
                        </div>
                        <div className="flex justify-between items-center text-[10px] border-t border-slate-800 pt-2 font-black uppercase text-slate-400">
                          <span>Booking Points FT:</span>
                          <span className="text-white">{match.predicted_booking_pts_total || '0'} pts</span>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        ))}
        {matches.length === 0 && (
          <div className="py-20 text-center bg-[#111515] rounded-3xl border border-dashed border-slate-800">
             <BarChart3 className="h-12 w-12 text-slate-800 mx-auto mb-4" />
             <p className="text-slate-600 font-bold uppercase tracking-[0.3em]">No hay partidos próximos pendientes</p>
          </div>
        )}
      </div>

      {/* Edit Modal */}
      {editingMatch && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4 backdrop-blur-sm">
          <div className="bg-[#111515] border border-slate-800 rounded-3xl p-8 max-w-3xl w-full max-h-[90vh] overflow-y-auto custom-scrollbar">
            <h2 className="text-2xl font-black text-white mb-6 uppercase tracking-tight">Editar Predicción</h2>
            
            <div className="mb-4 text-xs font-bold text-green-500 uppercase tracking-widest border-b border-slate-800 pb-2">Mercado 1X2 y Doble Oportunidad</div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-4">
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-2">Probabilidad Local</label>
                <input type="number" step="0.01" value={editForm.prob_home_win || ''} onChange={(e) => setEditForm({...editForm, prob_home_win: parseFloat(e.target.value)})} className="w-full bg-slate-900 border border-slate-800 rounded-xl p-3 text-white text-sm" />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-2">Probabilidad Empate</label>
                <input type="number" step="0.01" value={editForm.prob_draw || ''} onChange={(e) => setEditForm({...editForm, prob_draw: parseFloat(e.target.value)})} className="w-full bg-slate-900 border border-slate-800 rounded-xl p-3 text-white text-sm" />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-2">Probabilidad Visita</label>
                <input type="number" step="0.01" value={editForm.prob_away_win || ''} onChange={(e) => setEditForm({...editForm, prob_away_win: parseFloat(e.target.value)})} className="w-full bg-slate-900 border border-slate-800 rounded-xl p-3 text-white text-sm" />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-2">Probabilidad 1X</label>
                <input type="number" step="0.01" value={editForm.prob_double_1x || ''} onChange={(e) => setEditForm({...editForm, prob_double_1x: parseFloat(e.target.value)})} className="w-full bg-slate-900 border border-slate-800 rounded-xl p-3 text-white text-sm" />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-2">Probabilidad X2</label>
                <input type="number" step="0.01" value={editForm.prob_double_x2 || ''} onChange={(e) => setEditForm({...editForm, prob_double_x2: parseFloat(e.target.value)})} className="w-full bg-slate-900 border border-slate-800 rounded-xl p-3 text-white text-sm" />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-2">Probabilidad 12</label>
                <input type="number" step="0.01" value={editForm.prob_double_12 || ''} onChange={(e) => setEditForm({...editForm, prob_double_12: parseFloat(e.target.value)})} className="w-full bg-slate-900 border border-slate-800 rounded-xl p-3 text-white text-sm" />
              </div>
            </div>

            <div className="mb-4 text-xs font-bold text-green-500 uppercase tracking-widest border-b border-slate-800 pb-2">Goles y Probabilidades (FT & HT)</div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-4">
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-2">Goles Local (xG)</label>
                <input type="number" step="0.01" value={editForm.predicted_fthg || ''} onChange={(e) => setEditForm({...editForm, predicted_fthg: parseFloat(e.target.value)})} className="w-full bg-slate-900 border border-slate-800 rounded-xl p-3 text-white text-sm" />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-2">Goles Visita (xG)</label>
                <input type="number" step="0.01" value={editForm.predicted_ftag || ''} onChange={(e) => setEditForm({...editForm, predicted_ftag: parseFloat(e.target.value)})} className="w-full bg-slate-900 border border-slate-800 rounded-xl p-3 text-white text-sm" />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-2">Ambos Anotan BTTS %</label>
                <input type="number" step="0.01" value={editForm.prob_btts || ''} onChange={(e) => setEditForm({...editForm, prob_btts: parseFloat(e.target.value)})} className="w-full bg-slate-900 border border-slate-800 rounded-xl p-3 text-white text-sm" />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-2">xG Local 1T (HT)</label>
                <input type="number" step="0.01" value={editForm.predicted_ht_goals_home || ''} onChange={(e) => setEditForm({...editForm, predicted_ht_goals_home: parseFloat(e.target.value)})} className="w-full bg-slate-900 border border-slate-800 rounded-xl p-3 text-white text-sm" />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-2">xG Visita 1T (HT)</label>
                <input type="number" step="0.01" value={editForm.predicted_ht_goals_away || ''} onChange={(e) => setEditForm({...editForm, predicted_ht_goals_away: parseFloat(e.target.value)})} className="w-full bg-slate-900 border border-slate-800 rounded-xl p-3 text-white text-sm" />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-2">Over 2.5 FT %</label>
                <input type="number" step="0.01" value={editForm.prob_over_25 || ''} onChange={(e) => setEditForm({...editForm, prob_over_25: parseFloat(e.target.value)})} className="w-full bg-slate-900 border border-slate-800 rounded-xl p-3 text-white text-sm" />
              </div>
            </div>

            <div className="mb-4 text-xs font-bold text-green-500 uppercase tracking-widest border-b border-slate-800 pb-2">Estadísticas y Confianza</div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
              <div className="col-span-1">
                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-2">Tiros Local</label>
                <input type="number" step="1" value={editForm.predicted_shots_home || ''} onChange={(e) => setEditForm({...editForm, predicted_shots_home: parseInt(e.target.value)})} className="w-full bg-slate-900 border border-slate-800 rounded-xl p-3 text-white text-sm" />
              </div>
              <div className="col-span-1">
                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-2">Tiros Visita</label>
                <input type="number" step="1" value={editForm.predicted_shots_away || ''} onChange={(e) => setEditForm({...editForm, predicted_shots_away: parseInt(e.target.value)})} className="w-full bg-slate-900 border border-slate-800 rounded-xl p-3 text-white text-sm" />
              </div>
              <div className="col-span-1">
                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-2">Corners Totales</label>
                <input type="number" step="1" value={editForm.predicted_corners_total || ''} onChange={(e) => setEditForm({...editForm, predicted_corners_total: parseInt(e.target.value)})} className="w-full bg-slate-900 border border-slate-800 rounded-xl p-3 text-white text-sm" />
              </div>
              <div className="col-span-1">
                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-2">Confianza %</label>
                <input type="number" step="0.01" value={editForm.overall_confidence || ''} onChange={(e) => setEditForm({...editForm, overall_confidence: parseFloat(e.target.value)})} className="w-full bg-slate-900 border border-slate-800 rounded-xl p-3 text-white text-sm" />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 mb-6">
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-2">Resumen IA</label>
                <textarea rows={5} value={editForm.ai_summary || ''} onChange={(e) => setEditForm({...editForm, ai_summary: e.target.value})} className="w-full bg-slate-900 border border-slate-800 rounded-xl p-4 text-white text-sm leading-relaxed" />
              </div>
            </div>
            <div className="flex gap-4 justify-end">
              <button onClick={() => setEditingMatch(null)} className="px-6 py-3 rounded-xl font-black text-xs uppercase tracking-widest text-slate-400 hover:bg-slate-800 transition-all">Cancelar</button>
              <button onClick={submitEdit} className="px-6 py-3 rounded-xl font-black text-xs uppercase tracking-widest bg-green-500 text-black hover:bg-green-400 transition-all">Guardar Cambios</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
