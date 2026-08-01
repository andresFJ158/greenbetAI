"use client";
import React, { useState, useEffect } from 'react';
import { Lock, Check, Plus, Minus, Trophy, Sparkles, AlertCircle } from 'lucide-react';
import { useRouter } from 'next/navigation';

interface TriviaSectionProps {
  matchId: number;
  homeTeam: string;
  awayTeam: string;
}

export const TriviaSection: React.FC<TriviaSectionProps> = ({ matchId, homeTeam, awayTeam }) => {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [loading, setLoading] = useState(true);
  const [myPrediction, setMyPrediction] = useState<{ home_goals: number; away_goals: number } | null>(null);
  const [homeGoals, setHomeGoals] = useState(0);
  const [awayGoals, setAwayGoals] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const router = useRouter();

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      setIsAuthenticated(false);
      setLoading(false);
      return;
    }

    setIsAuthenticated(true);
    fetchPrediction(token);
  }, [matchId]);

  const fetchPrediction = async (token: string) => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`http://localhost:8000/api/trivia/matches/${matchId}/my-prediction`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setMyPrediction(data);
      } else {
        setMyPrediction(null);
      }
    } catch (err) {
      console.error("Error fetching my prediction:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleIncrement = (type: 'home' | 'away') => {
    if (type === 'home') {
      if (homeGoals < 5) setHomeGoals(prev => prev + 1);
    } else {
      if (awayGoals < 5) setAwayGoals(prev => prev + 1);
    }
  };

  const handleDecrement = (type: 'home' | 'away') => {
    if (type === 'home') {
      if (homeGoals > 0) setHomeGoals(prev => prev - 1);
    } else {
      if (awayGoals > 0) setAwayGoals(prev => prev - 1);
    }
  };

  const handleSubmit = async () => {
    const token = localStorage.getItem('token');
    if (!token) {
      router.push('/login');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      const res = await fetch(`http://localhost:8000/api/trivia/matches/${matchId}/predict`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          home_goals: homeGoals,
          away_goals: awayGoals
        })
      });

      if (res.ok) {
        const data = await res.json();
        setMyPrediction(data);
      } else {
        const data = await res.json();
        const errorMsg = typeof data.detail === 'string' ? data.detail : (Array.isArray(data.detail) ? data.detail[0]?.msg : JSON.stringify(data.detail));
        setError(errorMsg || 'Error al enviar tu predicción.');
      }
    } catch (err) {
      setError('Error de conexión con el servidor.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-bg-surface border border-border-default rounded-sm p-6 text-center animate-pulse">
        <span className="text-[10px] font-mono text-greenbet-primary font-bold tracking-widest uppercase">
          Procesando Trivia...
        </span>
      </div>
    );
  }

  // State: Already predicted
  if (isAuthenticated && myPrediction) {
    return (
      <div className="bg-bg-surface border border-greenbet-primary/20 rounded-sm p-6 relative overflow-hidden animate-slide-up">
        {/* Glow corner */}
        <div className="absolute -top-10 -right-10 w-24 h-24 bg-greenbet-primary/5 blur-2xl rounded-full" />
        
        <div className="flex items-center gap-3 mb-4">
          <Trophy className="text-greenbet-primary shrink-0" size={16} />
          <h3 className="font-display text-[12px] tracking-[0.2em] uppercase text-greenbet-primary">
            TRIVIA COMPLETADA
          </h3>
        </div>

        <div className="bg-bg-elevated/40 border border-border-subtle p-5 rounded-sm flex flex-col items-center justify-center gap-3">
          <div className="w-10 h-10 rounded-full bg-greenbet-primary/10 flex items-center justify-center text-greenbet-primary shadow-sm border border-greenbet-primary/20">
            <Check size={16} />
          </div>
          <div className="text-center">
            <p className="text-[10px] font-mono text-text-tertiary uppercase tracking-widest mb-1">Tu Pronóstico</p>
            <div className="flex items-center justify-center gap-4">
              <span className="text-sm font-bold text-text-primary uppercase tracking-tight max-w-[120px] truncate text-right">
                {homeTeam}
              </span>
              <span className="font-display text-2xl text-greenbet-primary tracking-tighter">
                {myPrediction.home_goals} - {myPrediction.away_goals}
              </span>
              <span className="text-sm font-bold text-text-primary uppercase tracking-tight max-w-[120px] truncate text-left">
                {awayTeam}
              </span>
            </div>
          </div>
        </div>

        <div className="mt-4 pt-3 border-t border-border-subtle text-center">
          <span className="text-[9px] font-mono text-text-tertiary uppercase tracking-widest">
            ¡Tu predicción se ha guardado! Los resultados se actualizarán al finalizar.
          </span>
        </div>
      </div>
    );
  }

  // State: Unauthenticated (Lock screen)
  if (!isAuthenticated) {
    return (
      <div className="bg-bg-surface border border-border-default rounded-sm p-6 relative overflow-hidden animate-fade-in">
        {/* Blur overlay grid */}
        <div className="absolute inset-0 bg-bg-base/40 backdrop-blur-[2px] z-10 flex flex-col items-center justify-center p-6 text-center">
          <div className="w-12 h-12 bg-bg-elevated border border-border-strong rounded-full flex items-center justify-center text-greenbet-primary mb-4 shadow-[0_0_15px_rgba(0,224,90,0.15)]">
            <Lock size={18} />
          </div>
          <h4 className="font-display text-[12px] tracking-[0.2em] text-greenbet-primary uppercase mb-2">
            Trivia de Comunidad
          </h4>
          <p className="text-[10px] font-mono text-text-secondary uppercase tracking-tight max-w-[240px] mb-4">
            Inicia sesión para enviar tu marcador exacto y competir con la comunidad.
          </p>
          <button
            onClick={() => router.push('/login')}
            className="px-6 py-2 bg-greenbet-primary text-black font-display text-[10px] font-bold tracking-widest rounded-sm glow-primary hover:bg-greenbet-secondary transition-all"
          >
            INICIAR SESIÓN
          </button>
        </div>

        {/* Dummy content beneath blur */}
        <div className="opacity-20 pointer-events-none select-none space-y-4">
          <div className="flex justify-between items-center">
            <h3 className="font-display text-[12px] tracking-[0.2em]">PRONÓSTICO DE LA COMUNIDAD</h3>
          </div>
          <div className="flex justify-center gap-6">
            <div className="flex flex-col items-center">
              <div className="w-10 h-10 border border-border-default flex items-center justify-center">0</div>
            </div>
            <div className="flex flex-col items-center">
              <div className="w-10 h-10 border border-border-default flex items-center justify-center">0</div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // State: Logged in and ready to predict
  return (
    <div className="bg-bg-surface border border-border-default rounded-sm p-6 relative overflow-hidden animate-slide-up">
      {/* Light glow */}
      <div className="absolute top-0 left-0 w-24 h-24 bg-greenbet-primary/[0.02] blur-xl rounded-full" />
      
      <div className="flex items-center gap-3 mb-6">
        <Sparkles className="text-greenbet-primary shrink-0" size={16} />
        <h3 className="font-display text-[12px] tracking-[0.2em] uppercase text-greenbet-primary">
          TRIVIA DE LA COMUNIDAD
        </h3>
      </div>

      <p className="text-[10px] font-mono text-text-secondary uppercase tracking-wider mb-6 leading-relaxed">
        Envía tu predicción exacta para el partido. Solo puedes registrar **un marcador** por enfrentamiento (rango 0-5 goles).
      </p>

      {error && (
        <div className="bg-color-danger/10 border border-color-danger/20 text-color-danger p-3 rounded-sm flex items-center gap-2 text-[10px] font-bold uppercase font-mono mb-4 tracking-tighter">
          <AlertCircle className="w-4 h-4 shrink-0" />
          {error}
        </div>
      )}

      {/* Goal Selector Grid */}
      <div className="max-w-[280px] mx-auto grid grid-cols-[1fr_auto_1fr] gap-2 items-center bg-bg-elevated/30 border border-border-subtle/50 py-3 px-4 rounded-xl mb-5 shadow-sm">
        {/* Home Selector */}
        <div className="flex flex-col items-center gap-1.5">
          <span className="text-[9px] font-mono text-text-tertiary uppercase tracking-wider max-w-[90px] truncate text-center font-bold leading-tight">
            {homeTeam}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => handleDecrement('home')}
              disabled={homeGoals === 0}
              className="w-6.5 h-6.5 rounded-md bg-bg-muted border border-border-default flex items-center justify-center text-text-secondary hover:text-greenbet-primary hover:border-greenbet-primary active:scale-90 disabled:opacity-25 disabled:hover:text-text-secondary disabled:hover:border-border-default transition-all duration-150"
            >
              <Minus size={10} className="stroke-[2.5]" />
            </button>
            <span className="font-display text-lg font-black w-5 text-center text-white select-none">
              {homeGoals}
            </span>
            <button
              onClick={() => handleIncrement('home')}
              disabled={homeGoals === 5}
              className="w-6.5 h-6.5 rounded-md bg-bg-muted border border-border-default flex items-center justify-center text-text-secondary hover:text-greenbet-primary hover:border-greenbet-primary active:scale-90 disabled:opacity-25 disabled:hover:text-text-secondary disabled:hover:border-border-default transition-all duration-150"
            >
              <Plus size={10} className="stroke-[2.5]" />
            </button>
          </div>
        </div>

        {/* Simple Separator */}
        <div className="text-[10px] text-text-tertiary font-bold select-none opacity-45 px-1">-</div>

        {/* Away Selector */}
        <div className="flex flex-col items-center gap-1.5">
          <span className="text-[9px] font-mono text-text-tertiary uppercase tracking-wider max-w-[90px] truncate text-center font-bold leading-tight">
            {awayTeam}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => handleDecrement('away')}
              disabled={awayGoals === 0}
              className="w-6.5 h-6.5 rounded-md bg-bg-muted border border-border-default flex items-center justify-center text-text-secondary hover:text-greenbet-primary hover:border-greenbet-primary active:scale-90 disabled:opacity-25 disabled:hover:text-text-secondary disabled:hover:border-border-default transition-all duration-150"
            >
              <Minus size={10} className="stroke-[2.5]" />
            </button>
            <span className="font-display text-lg font-black w-5 text-center text-white select-none">
              {awayGoals}
            </span>
            <button
              onClick={() => handleIncrement('away')}
              disabled={awayGoals === 5}
              className="w-6.5 h-6.5 rounded-md bg-bg-muted border border-border-default flex items-center justify-center text-text-secondary hover:text-greenbet-primary hover:border-greenbet-primary active:scale-90 disabled:opacity-25 disabled:hover:text-text-secondary disabled:hover:border-border-default transition-all duration-150"
            >
              <Plus size={10} className="stroke-[2.5]" />
            </button>
          </div>
        </div>
      </div>

      <button
        onClick={handleSubmit}
        disabled={submitting}
        className="w-full py-3.5 bg-black border border-greenbet-primary/50 text-greenbet-primary font-display text-[11px] font-black tracking-[0.15em] uppercase transition-all duration-300 rounded-lg flex items-center justify-center gap-2 shadow-[0_0_20px_rgba(0,224,90,0.2)] hover:shadow-[0_0_30px_rgba(0,224,90,0.4)] hover:bg-greenbet-primary/10 hover:border-greenbet-primary hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50 disabled:hover:scale-100 disabled:cursor-not-allowed group"
      >
        {submitting ? (
          <span className="flex items-center gap-2">
            <div className="w-4 h-4 border-2 border-black border-t-transparent rounded-full animate-spin" />
            ENVIANDO...
          </span>
        ) : (
          <>
            <Trophy size={14} className="group-hover:scale-125 transition-transform duration-300" />
            ENVIAR PRONÓSTICO EXACTO
          </>
        )}
      </button>
    </div>
  );
};
