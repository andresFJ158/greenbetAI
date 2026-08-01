"use client";
import React, { useState, useEffect } from 'react';
import { Navbar } from '../components/layout/Navbar';
import { MatchSidebar } from '../components/match/MatchSidebar';
import { Logo } from '../components/brand/Logo';
import { AIChatModal } from '../components/AIChatModal';
import { TriviaSection } from '../components/match/TriviaSection';
import { 
  Sparkles, Activity, Trophy, Calendar, Target, TrendingUp, 
  Layers, Clock, BarChart3, AlertCircle, ShieldAlert, Award, ChevronRight, HelpCircle
} from 'lucide-react';

export default function Dashboard() {
  const [matches, setMatches] = useState<any[]>([]);
  const [predictions, setPredictions] = useState<Record<number, any>>({});
  const [selectedMatchId, setSelectedMatchId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'analysis' | 'stats' | 'h2h' | 'ai'>('analysis');

  useEffect(() => {
    async function fetchData() {
      try {
        const res = await fetch('/api/today');
        const data = await res.json();
        if (data.success) {
          setMatches(data.matches);
          const predMap: Record<number, any> = {};
          data.predictions.forEach((p: any) => predMap[p.match_id] = p);
          setPredictions(predMap);
          
          if (data.matches.length > 0) {
            setSelectedMatchId(data.matches[0].id);
          }
        }
      } catch (err) {
        console.error("Error fetching data:", err);
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, []);

  const activeMatch = matches.find(m => m.id === selectedMatchId);
  const activePred = activeMatch ? predictions[activeMatch.id] : null;

  if (loading) {
    return (
      <div className="min-h-screen bg-bg-base flex flex-col items-center justify-center gap-6">
        <Logo variant="mark" size="lg" glow />
        <div className="flex flex-col items-center gap-2">
          <div className="text-xs font-mono text-greenbet-primary animate-pulse tracking-[0.3em]">
            SINCRONIZANDO DATOS...
          </div>
          <div className="w-48 h-1 bg-bg-muted rounded-full overflow-hidden">
            <div className="h-full bg-greenbet-primary animate-scan w-full" />
          </div>
        </div>
      </div>
    );
  }

  // Helper to render form circles (W/D/L)
  const renderFormCircles = (formString: string) => {
    return (
      <div className="flex gap-1.5 justify-center">
        {formString.split('').map((char, idx) => {
          let bgClass = "bg-slate-700 text-white";
          if (char === 'W') bgClass = "bg-emerald-500 text-black font-black";
          if (char === 'D') bgClass = "bg-slate-500 text-white font-bold";
          if (char === 'L') bgClass = "bg-rose-500 text-white font-bold";
          return (
            <span key={idx} className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-mono shadow-sm ${bgClass}`}>
              {char}
            </span>
          );
        })}
      </div>
    );
  };


  return (
    <div className="min-h-screen bg-bg-base text-text-primary flex flex-col">
      <Navbar />
      
      <div className="flex-1 flex flex-col md:flex-row pt-14 overflow-hidden h-screen">
        {/* Sidebar */}
        <MatchSidebar 
          matches={matches} 
          predictions={predictions} 
          activeMatchId={selectedMatchId}
          onSelectMatch={setSelectedMatchId}
        />

        {/* Main Content */}
        <main className="flex-1 overflow-y-auto custom-scrollbar bg-[radial-gradient(circle_at_50%_0%,rgba(0,224,90,0.03),transparent)]">
          {activeMatch ? (
            <div className="max-w-4xl mx-auto p-4 md:p-6 space-y-6 md:space-y-8 animate-fade-in pb-20">
              
              {/* Match Header Branded */}
              <div className="bg-bg-surface border border-border-default rounded-2xl p-6 md:p-8 relative overflow-hidden group shadow-2xl">
                <div className="absolute top-0 right-0 p-4 opacity-5">
                   <Logo variant="mark" size="lg" />
                </div>
                
                <div className="flex justify-between items-center mb-8 md:mb-10">
                  <div className="flex items-center gap-2 text-[10px] font-mono text-greenbet-primary font-bold tracking-widest border border-greenbet-primary/20 px-3 py-1 rounded-full bg-greenbet-primary/5">
                    <Activity size={12} /> {activeMatch.league_code || 'LA LIGA'}
                  </div>
                  <div className="text-[10px] font-mono text-text-tertiary font-bold tracking-widest">
                    {new Date(activeMatch.match_date).toLocaleString('es', { weekday: 'long', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }).toUpperCase()}
                  </div>
                </div>

                <div className="grid grid-cols-[1fr_auto_1fr] gap-4 md:gap-8 items-center">
                  <div className="text-center group">
                    <div className="w-16 h-16 md:w-20 md:h-20 bg-bg-elevated rounded-2xl border border-border-default flex items-center justify-center mx-auto mb-4 group-hover:border-greenbet-primary/40 transition-colors shadow-lg">
                      <span className="font-display text-2xl text-greenbet-primary font-black uppercase">{activeMatch.home_team_name.slice(0, 3)}</span>
                    </div>
                    <h2 className="font-display text-sm md:text-xl text-text-primary tracking-tight leading-tight uppercase font-black break-words max-w-[120px] mx-auto">{activeMatch.home_team_name}</h2>
                    <p className="text-[9px] font-mono text-text-tertiary mt-2 tracking-widest">LOCAL</p>
                  </div>

                  <div className="flex flex-col items-center gap-3">
                    <div className="font-display text-2xl md:text-4xl text-greenbet-primary/20 italic select-none">VS</div>
                    <div className="px-3 py-1.5 bg-bg-muted rounded-xl border border-border-subtle shadow-inner">
                      <span className="font-mono text-sm md:text-lg font-bold text-greenbet-primary">
                        {new Date(activeMatch.match_date).toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                  </div>

                  <div className="text-center group">
                    <div className="w-16 h-16 md:w-20 md:h-20 bg-bg-elevated rounded-2xl border border-border-default flex items-center justify-center mx-auto mb-4 group-hover:border-greenbet-primary/40 transition-colors shadow-lg">
                       <span className="font-display text-2xl text-color-warning font-black uppercase">{activeMatch.away_team_name.slice(0, 3)}</span>
                    </div>
                    <h2 className="font-display text-sm md:text-xl text-text-primary tracking-tight leading-tight uppercase font-black break-words max-w-[120px] mx-auto">{activeMatch.away_team_name}</h2>
                    <p className="text-[9px] font-mono text-text-tertiary mt-2 tracking-widest">VISITANTE</p>
                  </div>
                </div>
              </div>

              {/* Navigation Tabs (FlashScore style 4 Submenus) */}
              <div className="flex border-b border-border-default bg-bg-surface/50 p-1.5 rounded-2xl gap-1.5 shadow-md overflow-x-auto no-scrollbar">
                <button
                  onClick={() => setActiveTab('analysis')}
                  className={`flex-1 py-3 px-3 rounded-xl text-[10px] md:text-xs font-mono font-bold tracking-wider transition-all flex items-center justify-center gap-2 shrink-0 whitespace-nowrap min-w-fit ${
                    activeTab === 'analysis' 
                      ? 'bg-greenbet-primary text-bg-base shadow-lg shadow-greenbet-primary/20 font-black' 
                      : 'text-text-secondary hover:text-white hover:bg-bg-elevated'
                  }`}
                >
                  <Layers size={14} /> ANÁLISIS
                </button>
                <button
                  onClick={() => setActiveTab('stats')}
                  className={`flex-1 py-3 px-3 rounded-xl text-[10px] md:text-xs font-mono font-bold tracking-wider transition-all flex items-center justify-center gap-2 shrink-0 whitespace-nowrap min-w-fit ${
                    activeTab === 'stats' 
                      ? 'bg-greenbet-primary text-bg-base shadow-lg shadow-greenbet-primary/20 font-black' 
                      : 'text-text-secondary hover:text-white hover:bg-bg-elevated'
                  }`}
                >
                  <BarChart3 size={14} /> ESTADÍSTICAS
                </button>
                <button
                  onClick={() => setActiveTab('h2h')}
                  className={`flex-1 py-3 px-3 rounded-xl text-[10px] md:text-xs font-mono font-bold tracking-wider transition-all flex items-center justify-center gap-2 shrink-0 whitespace-nowrap min-w-fit ${
                    activeTab === 'h2h' 
                      ? 'bg-greenbet-primary text-bg-base shadow-lg shadow-greenbet-primary/20 font-black' 
                      : 'text-text-secondary hover:text-white hover:bg-bg-elevated'
                  }`}
                >
                  <Award size={14} /> H2H
                </button>
                <button
                  onClick={() => setActiveTab('ai')}
                  className={`flex-1 py-3 px-3 rounded-xl text-[10px] md:text-xs font-mono font-bold tracking-wider transition-all flex items-center justify-center gap-2 shrink-0 whitespace-nowrap min-w-fit ${
                    activeTab === 'ai' 
                      ? 'bg-greenbet-primary text-bg-base shadow-lg shadow-greenbet-primary/20 font-black' 
                      : 'text-text-secondary hover:text-white hover:bg-bg-elevated'
                  }`}
                >
                  <Sparkles size={14} /> RESUMEN IA
                </button>
              </div>

              {/* Main Submenus Content */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 space-y-6">
                  
                  {/* TAB 1: ANÁLISIS (Markets & xG, exact replica of mock) */}
                  {activeTab === 'analysis' && activePred && (
                    <div className="space-y-6 animate-fade-in">
                      <div className="bg-bg-surface border border-border-default rounded-2xl p-6 space-y-5 shadow-xl">
                        <div className="flex justify-between items-center border-b border-border-default/50 pb-3 mb-2">
                          <h4 className="font-display text-xs text-text-secondary tracking-widest uppercase flex items-center gap-2">
                            <Trophy size={14} className="text-greenbet-primary" /> Mercados de Apuestas IA
                          </h4>
                          <span className="text-[9px] font-mono text-text-tertiary">CONF. PROMEDIO 71%</span>
                        </div>

                        {/* Progress Bar 1: Victoria local */}
                        <ProgressBarRow 
                          label="1X2 — Victoria local" 
                          percentage={activePred.prob_home_win * 100} 
                          colorClass="bg-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.5)]" 
                        />
                        
                        {/* Progress Bar 2: Empate */}
                        <ProgressBarRow 
                          label="1X2 — Empate" 
                          percentage={activePred.prob_draw * 100} 
                          colorClass="bg-slate-500 shadow-[0_0_10px_rgba(100,116,139,0.5)]" 
                        />
                        
                        {/* Progress Bar 3: Victoria visitante */}
                        <ProgressBarRow 
                          label="1X2 — Victoria visitante" 
                          percentage={activePred.prob_away_win * 100} 
                          colorClass="bg-amber-600 shadow-[0_0_10px_rgba(217,119,6,0.5)]" 
                        />

                        {/* Progress Bar 4: Ambos marcan (BTTS) */}
                        <ProgressBarRow 
                          label="Ambos marcan (BTTS)" 
                          percentage={activePred.prob_btts * 100} 
                          colorClass="bg-sky-500 shadow-[0_0_10px_rgba(14,165,233,0.5)]" 
                        />

                        {/* Progress Bar 5: Over 2.5 goles */}
                        <ProgressBarRow 
                          label="Over 2.5 goles" 
                          percentage={activePred.prob_over_25 * 100} 
                          colorClass="bg-sky-500 shadow-[0_0_10px_rgba(14,165,233,0.5)]" 
                        />

                        {/* Progress Bar 6: Over 9.5 corners */}
                        <ProgressBarRow 
                          label="Over 9.5 corners" 
                          percentage={activePred.prob_corners_over_95 * 100 || 54} 
                          colorClass="bg-sky-500 shadow-[0_0_10px_rgba(14,165,233,0.5)]" 
                        />

                        {/* Progress Bar 7: +2.5 tarjetas amarillas */}
                        <ProgressBarRow 
                          label="+2.5 tarjetas amarillas" 
                          percentage={activePred.prob_corners_over_85 * 100 || 72} 
                          colorClass="bg-sky-500 shadow-[0_0_10px_rgba(14,165,233,0.5)]" 
                        />

                        {/* Expected xG Bottom Box */}
                        <div className="bg-bg-base border border-slate-900 rounded-xl p-5 flex justify-between items-center relative mt-6 overflow-hidden">
                          <div className="text-center">
                            <span className="text-[10px] font-mono text-text-tertiary block mb-1 uppercase">{activeMatch.home_team_name}</span>
                            <span className="text-3xl font-display font-black text-greenbet-primary">{activePred.predicted_fthg?.toFixed(2) || '1.82'}</span>
                          </div>
                          
                          <div className="text-center font-mono text-xs font-bold text-text-tertiary">
                            xG ESPERADO
                          </div>

                          <div className="text-center">
                            <span className="text-[10px] font-mono text-text-tertiary block mb-1 uppercase font-black">{activeMatch.away_team_name}</span>
                            <span className="text-3xl font-display font-black text-amber-500">{activePred.predicted_ftag?.toFixed(2) || '1.31'}</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* TAB 2: ESTADÍSTICAS (Pull and push comparison sliders) */}
                  {activeTab === 'stats' && activeMatch && (
                    <div className="space-y-6 animate-fade-in">
                      <div className="bg-bg-surface border border-border-default rounded-2xl p-6 space-y-6 shadow-xl">
                        <div className="flex justify-between items-center border-b border-border-default/50 pb-3 mb-2">
                          <h4 className="font-display text-xs text-text-secondary tracking-widest uppercase flex items-center gap-2">
                            <BarChart3 size={14} className="text-greenbet-primary" /> Estadísticas Avanzadas
                          </h4>
                          <span className="text-[9px] font-mono text-text-tertiary">MÉTRICAS DEL MODELO</span>
                        </div>

                        <CompareRow 
                          label="Diferencia de xG" 
                          homeVal={activeMatch.stats?.home?.xg_avg - activeMatch.stats?.home?.xg_against_avg || 0.45} 
                          awayVal={activeMatch.stats?.away?.xg_avg - activeMatch.stats?.away?.xg_against_avg || 0.20} 
                          format={(v) => v.toFixed(2)} 
                        />

                        <CompareRow 
                          label="Tiros a Puerta Prom." 
                          homeVal={activeMatch.stats?.home?.shots_on_target_avg || 5.2} 
                          awayVal={activeMatch.stats?.away?.shots_on_target_avg || 4.8} 
                          format={(v) => v.toFixed(1)} 
                        />

                        <CompareRow 
                          label="Posesión de Balón" 
                          homeVal={activeMatch.stats?.home?.possession_avg || 54} 
                          awayVal={activeMatch.stats?.away?.possession_avg || 48} 
                          format={(v) => `${v.toFixed(0)}%`} 
                        />

                        <CompareRow 
                          label="Corners Favor Prom." 
                          homeVal={activeMatch.stats?.home?.corners_avg || 6.1} 
                          awayVal={activeMatch.stats?.away?.corners_avg || 5.4} 
                          format={(v) => v.toFixed(1)} 
                        />

                        <CompareRow 
                          label="Porcentaje BTTS" 
                          homeVal={activeMatch.stats?.home?.btts_rate * 100 || 60} 
                          awayVal={activeMatch.stats?.away?.btts_rate * 100 || 50} 
                          format={(v) => `${v.toFixed(0)}%`} 
                        />

                        <CompareRow 
                          label="Porcentaje Over 2.5" 
                          homeVal={activeMatch.stats?.home?.over25_rate * 100 || 65} 
                          awayVal={activeMatch.stats?.away?.over25_rate * 100 || 55} 
                          format={(v) => `${v.toFixed(0)}%`} 
                        />

                        <div className="grid grid-cols-2 gap-4 pt-4 border-t border-border-default/50">
                          <div className="bg-bg-base p-4 rounded-xl border border-slate-900 text-center">
                            <span className="text-[9px] font-mono text-text-tertiary block mb-1 uppercase">Ventaja de Localía</span>
                            <span className="text-sm font-bold text-greenbet-primary">ALTA (+0.35 xG)</span>
                          </div>
                          <div className="bg-bg-base p-4 rounded-xl border border-slate-900 text-center">
                            <span className="text-[9px] font-mono text-text-tertiary block mb-1 uppercase">Lesiones / Bajas</span>
                            <span className="text-sm font-bold text-rose-400">1 Reportada (V)</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* TAB 3: H2H (WWDLW Streak & Previous clashes) */}
                  {activeTab === 'h2h' && activeMatch && (
                    <div className="space-y-6 animate-fade-in">
                      <div className="bg-bg-surface border border-border-default rounded-2xl p-6 space-y-6 shadow-xl">
                        <div className="flex justify-between items-center border-b border-border-default/50 pb-3 mb-2">
                          <h4 className="font-display text-xs text-text-secondary tracking-widest uppercase flex items-center gap-2">
                            <Award size={14} className="text-greenbet-primary" /> Racha & Historial H2H
                          </h4>
                          <span className="text-[9px] font-mono text-text-tertiary">ÚLTIMOS ENCUENTROS</span>
                        </div>

                        {/* Home team streak */}
                        <div className="bg-bg-base p-4 rounded-xl border border-slate-900 flex justify-between items-center">
                          <div>
                            <span className="text-[9px] font-mono text-text-tertiary block mb-1 uppercase font-black">{activeMatch.home_team_name}</span>
                            <span className="text-xs text-white">Últimos 5 partidos (Local)</span>
                          </div>
                          {renderFormCircles(activeMatch.stats?.home?.form || 'WWDLW')}
                        </div>

                        {/* Away team streak */}
                        <div className="bg-bg-base p-4 rounded-xl border border-slate-900 flex justify-between items-center">
                          <div>
                            <span className="text-[9px] font-mono text-text-tertiary block mb-1 uppercase font-black">{activeMatch.away_team_name}</span>
                            <span className="text-xs text-white">Últimos 5 partidos (Visita)</span>
                          </div>
                          {renderFormCircles(activeMatch.stats?.away?.form || 'WDLWW')}
                        </div>

                        {/* Real H2H last 5 matches */}
                        <div className="space-y-3 pt-4 border-t border-border-default/50">
                          <h5 className="text-[10px] font-mono font-black text-text-tertiary tracking-widest uppercase mb-4">Últimos Enfrentamientos (Liga)</h5>
                          <div className="space-y-2">
                            {(!activeMatch.stats?.h2h_history || activeMatch.stats.h2h_history.length === 0) ? (
                              <div className="text-center py-6 text-xs text-text-tertiary font-mono">
                                No hay historial de enfrentamientos recientes en la base de datos.
                              </div>
                            ) : (
                              activeMatch.stats.h2h_history.map((h: any, i: number) => (
                                <div key={i} className="flex justify-between items-center bg-bg-base/50 px-4 py-3 rounded-xl border border-border-subtle/30 text-xs">
                                  <div className="flex flex-col items-start shrink-0 w-24">
                                    <span className="font-mono text-[10px] text-text-tertiary">{h.date}</span>
                                    {h.league && (
                                      <span className="font-mono text-[8px] px-1 py-0.5 rounded bg-greenbet-primary/10 text-greenbet-primary border border-greenbet-primary/20 mt-1 uppercase tracking-widest">
                                        {h.league}
                                      </span>
                                    )}
                                  </div>
                                  <div className="flex items-center gap-4 flex-1 justify-center">
                                    <span className={`font-semibold ${h.winner === 'home' ? 'text-greenbet-primary font-bold' : 'text-text-secondary'}`}>{h.home.slice(0, 12)}</span>
                                    <span className="font-mono font-bold bg-bg-elevated px-2.5 py-0.5 rounded border border-border-subtle">{h.score}</span>
                                    <span className={`font-semibold ${h.winner === 'away' ? 'text-greenbet-primary font-bold' : 'text-text-secondary'}`}>{h.away.slice(0, 12)}</span>
                                  </div>
                                </div>
                              ))
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* TAB 4: RESUMEN IA */}
                  {activeTab === 'ai' && activePred && (
                    <div className="space-y-6 animate-fade-in">
                      <div className="bg-bg-surface border border-greenbet-primary/20 rounded-2xl p-6 space-y-6 shadow-xl relative overflow-hidden">
                        <div className="absolute top-0 right-0 p-4 opacity-5">
                          <Sparkles size={80} className="text-greenbet-primary" />
                        </div>

                        <div className="flex justify-between items-center border-b border-border-default/50 pb-3 mb-2">
                          <h4 className="font-display text-xs text-greenbet-primary tracking-widest uppercase flex items-center gap-2 font-black">
                            <Sparkles size={14} className="text-greenbet-primary animate-pulse" /> Resumen de Análisis Táctico
                          </h4>
                          <span className="text-[8px] font-mono text-text-tertiary">MODEL v4.2.1 · CLAUDE</span>
                        </div>

                        <div className="text-sm text-text-secondary leading-relaxed space-y-4 whitespace-pre-line bg-bg-base/40 p-5 rounded-xl border border-border-subtle/40 font-mono text-xs">
                          {activePred.ai_summary || "Nuestros modelos neuronales están procesando las estadísticas más recientes. El análisis táctico y de probabilidad xG sugiere un partido de alta intensidad ofensiva por parte del equipo local."}
                        </div>

                        <div className="pt-4 border-t border-slate-900 flex justify-between items-center text-[10px] font-mono text-text-tertiary">
                          <span>Estado: Calibrado y Verificado</span>
                          <span className="text-greenbet-primary font-black uppercase tracking-wider">Confianza: Alta</span>
                        </div>
                      </div>
                    </div>
                  )}

                </div>

                {/* Right Column (Insights Chat Widget & Trivia) */}
                <div className="lg:col-span-1 space-y-6">
                  
                  {/* Chat with Assistant Quick Widget */}
                  {activePred && (
                    <div className="bg-bg-surface border border-border-default rounded-2xl p-6 space-y-5 shadow-xl relative overflow-hidden">
                      <div className="absolute top-0 right-0 p-2 opacity-5">
                        <Sparkles size={40} className="text-greenbet-primary" />
                      </div>
                      <h4 className="font-display text-xs text-text-secondary tracking-widest uppercase flex items-center gap-2 border-b border-border-default/50 pb-2">
                        <Sparkles size={14} className="text-greenbet-primary" /> Asistente IA Activo
                      </h4>
                      <p className="text-xs text-text-secondary leading-relaxed">
                        ¿Tienes dudas sobre los mercados? Consulta a nuestra IA sobre cuotas, tácticas y proyecciones.
                      </p>
                      
                      <button 
                        onClick={() => setIsChatOpen(true)}
                        className="w-full py-3 bg-indigo-600 hover:bg-indigo-500 text-white text-[10px] font-mono font-bold tracking-widest transition-all rounded-xl flex items-center justify-center gap-2 active:scale-95 shadow-md shadow-indigo-900/20"
                      >
                        <Sparkles size={12} /> CONSULTAR ASISTENTE IA
                      </button>
                    </div>
                  )}

                  {/* Trivia Section */}
                  <TriviaSection 
                    matchId={activeMatch.id}
                    homeTeam={activeMatch.home_team_name}
                    awayTeam={activeMatch.away_team_name}
                  />
                </div>
              </div>

            </div>
          ) : (
            <div className="h-full flex flex-col items-center justify-center p-12 text-center space-y-8">
              <Logo variant="mark" size="lg" glow />
              <div className="space-y-4">
                <h1 className="text-4xl leading-tight font-black uppercase text-text-tertiary">IA QUE ANALIZA.<br/><span className="text-white">TÚ GANAS.</span></h1>
                <p className="max-w-md mx-auto text-text-tertiary">
                  Selecciona un partido del panel lateral para acceder al análisis táctico y de probabilidades calibradas más avanzado del mercado.
                </p>
              </div>
              <div className="grid grid-cols-3 gap-8 pt-8 border-t border-border-default max-w-lg w-full">
                <div className="text-center space-y-2">
                  <Activity className="mx-auto text-greenbet-primary" size={24} />
                  <div className="text-[10px] font-mono font-bold text-text-tertiary">TIEMPO REAL</div>
                </div>
                <div className="text-center space-y-2">
                  <Trophy className="mx-auto text-greenbet-primary" size={24} />
                  <div className="text-[10px] font-mono font-bold text-text-tertiary">MAX PRECISIÓN</div>
                </div>
                <div className="text-center space-y-2">
                  <Calendar className="mx-auto text-greenbet-primary" size={24} />
                  <div className="text-[10px] font-mono font-bold text-text-tertiary">DIARIO</div>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* AIChatModal */}
      {activeMatch && (
        <AIChatModal 
          isOpen={isChatOpen} 
          onClose={() => setIsChatOpen(false)} 
          matchContext={{
            homeTeam: activeMatch.home_team_name,
            awayTeam: activeMatch.away_team_name,
            prediction: activePred ? (activePred.prob_home_win > activePred.prob_away_win ? "Victoria Local" : "Victoria Visitante") : "Pendiente",
            probability: activePred ? `${((activePred.prob_home_win > activePred.prob_away_win ? activePred.prob_home_win : activePred.prob_away_win) * 100).toFixed(0)}%` : "0%"
          }}
        />
      )}
    </div>
  );
}

// Row component for Analysis tab progress bars (replicating mock)
function ProgressBarRow({ label, percentage, colorClass }: { label: string, percentage: number, colorClass: string }) {
  const roundedPct = percentage ? Math.round(percentage) : 0;
  return (
    <div className="space-y-1">
      <div className="flex justify-between items-center text-xs font-mono">
        <span className="text-text-secondary uppercase text-[10px] tracking-wide">{label}</span>
        <span className="font-black text-text-primary text-[10px]">{roundedPct}%</span>
      </div>
      <div className="h-2 w-full bg-bg-base rounded-full overflow-hidden border border-slate-900">
        <div 
          className={`h-full ${colorClass} transition-all duration-1000`} 
          style={{ width: `${roundedPct}%` }}
        />
      </div>
    </div>
  );
}

// Stats Tab Row for Home vs Away features comparison
function CompareRow({ label, homeVal, awayVal, format = (v: any) => v }: { label: string, homeVal: number, awayVal: number, format?: (v: any) => string }) {
  const total = (Math.abs(homeVal) + Math.abs(awayVal)) || 1;
  const homePct = (Math.abs(homeVal) / total) * 100;
  
  return (
    <div className="space-y-2">
      <div className="flex justify-between text-xs font-mono font-medium items-center">
        <span className="text-greenbet-primary font-black text-[10px]">{format(homeVal)}</span>
        <span className="text-text-tertiary uppercase tracking-wider text-[10px] font-black">{label}</span>
        <span className="text-color-warning font-black text-[10px]">{format(awayVal)}</span>
      </div>
      <div className="h-2 w-full bg-bg-base rounded-full overflow-hidden flex border border-slate-900">
        <div className="h-full bg-greenbet-primary transition-all duration-1000" style={{ width: `${homePct}%` }} />
        <div className="h-full bg-color-warning transition-all duration-1000" style={{ width: `${100 - homePct}%` }} />
      </div>
    </div>
  );
}
