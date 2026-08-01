"use client";
import React, { useState, useEffect } from 'react';
import { CheckSquare, Eye, EyeOff, Trophy, Calendar, Sparkles, TrendingUp } from 'lucide-react';

export default function MatchPublishing() {
  const [matches, setMatches] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchMatches = async () => {
    const token = localStorage.getItem('token');
    // For now fetching from the same public endpoint but we'll show publish toggle
    // In a real app, this would be a specific admin endpoint with unpublished matches
    const res = await fetch('http://localhost:8000/api/matches/today', {
        headers: { 'Authorization': `Bearer ${token}` }
    });
    if (res.ok) {
      const data = await res.json();
      setMatches(data);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchMatches();
  }, []);

  const togglePublish = async (matchId: number, currentStatus: boolean) => {
    const token = localStorage.getItem('token');
    const endpoint = currentStatus ? 'unpublish' : 'publish';
    const res = await fetch(`http://localhost:8000/api/admin/${endpoint}/${matchId}`, {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${token}` }
    });
    if (res.ok) {
      fetchMatches();
    }
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      <div>
        <h1 className="text-4xl font-black text-white flex items-center gap-4">
          <CheckSquare className="w-10 h-10 text-emerald-400" /> Publicar Partidos
        </h1>
        <p className="text-slate-400 mt-2 font-medium">Revisa las predicciones generadas y hazlas visibles para los usuarios.</p>
      </div>

      <div className="grid grid-cols-1 gap-6">
        {loading ? (
          <div className="p-20 text-center text-slate-500 font-bold uppercase tracking-widest">
            Cargando partidos para revisión...
          </div>
        ) : matches.length === 0 ? (
          <div className="bg-[#1e293b] p-20 rounded-3xl border border-slate-700 text-center text-slate-500 font-bold uppercase tracking-widest">
            No hay partidos pendientes de revisión hoy.
          </div>
        ) : matches.map((match) => (
          <div key={match.id} className="bg-[#1e293b] rounded-3xl border border-slate-700 overflow-hidden shadow-2xl hover:border-slate-600 transition-colors">
            <div className="p-8 flex flex-col lg:flex-row items-center gap-8">
              {/* Match Info */}
              <div className="flex-1 space-y-4 w-full">
                <div className="flex items-center gap-3">
                  <div className="bg-slate-800 px-3 py-1 rounded text-[10px] font-black text-slate-400 uppercase tracking-widest border border-slate-700">
                    {match.league_code}
                  </div>
                  <div className="flex items-center gap-2 text-slate-500 text-xs font-bold">
                    <Calendar className="w-4 h-4" />
                    {new Date(match.match_date).toLocaleString()}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-6">
                  <div className="flex-1 flex items-center gap-4">
                    <span className="text-2xl font-black text-white">{match.home_team_name}</span>
                    <span className="text-slate-600 font-black">VS</span>
                    <span className="text-2xl font-black text-white">{match.away_team_name}</span>
                  </div>
                </div>
              </div>

              {/* Prediction Summary */}
              <div className="bg-[#0f172a]/50 p-6 rounded-2xl border border-slate-700 flex gap-8 items-center">
                 <div className="text-center">
                   <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2">Pick Principal</p>
                   <span className="text-emerald-400 font-black text-lg">{match.prediction?.main_pick || 'Pendiente'}</span>
                 </div>
                 <div className="text-center border-l border-slate-700 pl-8">
                   <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2">Confianza</p>
                   <span className="text-indigo-400 font-black text-lg">{(match.prediction?.overall_confidence * 100).toFixed(0)}%</span>
                 </div>
              </div>

              {/* Action Buttons */}
              <div className="flex gap-4">
                <button 
                   onClick={() => togglePublish(match.id, match.prediction?.is_published)}
                   className={`flex items-center gap-3 px-8 py-4 rounded-2xl font-black transition-all shadow-xl active:scale-95 ${
                     match.prediction?.is_published 
                     ? 'bg-amber-500/10 text-amber-500 border border-amber-500/20 hover:bg-amber-500/20' 
                     : 'bg-emerald-500 text-white shadow-emerald-900/20 hover:bg-emerald-400'
                   }`}
                >
                  {match.prediction?.is_published ? (
                    <>
                      <EyeOff className="w-5 h-5" /> Ocultar
                    </>
                  ) : (
                    <>
                      <Eye className="w-5 h-5" /> Publicar
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
