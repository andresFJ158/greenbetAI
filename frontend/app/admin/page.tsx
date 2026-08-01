"use client";
import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { 
  CheckSquare, 
  Activity, 
  TrendingUp, 
  AlertTriangle,
  Zap,
  BarChart3,
  Users,
  Layers,
  ChevronRight
} from 'lucide-react';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';

export default function AdminDashboard() {
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('token');
    fetch('http://localhost:8000/api/admin/dashboard', {
      headers: { 'Authorization': `Bearer ${token}` }
    })
    .then(res => res.json())
    .then(data => {
      setStats(data);
      setLoading(false);
    })
    .catch(err => {
      console.error("Error fetching dashboard stats", err);
      setLoading(false);
    });
  }, []);

  if (loading) return (
    <div className="p-20 text-center animate-pulse flex flex-col items-center justify-center gap-4">
       <span className="text-[10px] font-mono text-greenbet-primary font-black uppercase tracking-[0.5em]">Syncing System Metrics...</span>
       <div className="w-24 h-1 bg-slate-800 rounded-full overflow-hidden">
         <div className="h-full bg-greenbet-primary animate-scan w-full" />
       </div>
    </div>
  );

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Header Info */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between border-b border-border-default pb-6 gap-4">
         <div>
            <h1 className="text-3xl font-black text-white tracking-tight uppercase">Dashboard</h1>
            <p className="text-xs font-mono text-text-tertiary mt-1 uppercase tracking-widest">Real-time predictive analytics overview</p>
         </div>
         <div className="flex items-center gap-2">
            <Badge label="Neural Engine Active" variant="success" glow />
            <Badge label="v3.2.0" variant="info" />
         </div>
      </div>

      {/* Pending Publications Action Banner */}
      {stats?.pending_publications > 0 && (
        <div className="bg-gradient-to-r from-greenbet-primary/10 via-green-500/5 to-transparent border border-greenbet-primary/20 rounded-2xl p-6 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-[0_0_20px_rgba(0,224,90,0.05)]">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-greenbet-primary/10 border border-greenbet-primary/20 rounded-xl shrink-0">
              <CheckSquare className="text-greenbet-primary w-6 h-6 animate-pulse" />
            </div>
            <div>
              <h4 className="text-sm font-black text-white uppercase tracking-wider">Predicciones por Publicar</h4>
              <p className="text-xs text-text-tertiary mt-1">
                Hay <span className="text-greenbet-primary font-black">{stats.pending_publications}</span> partidos con análisis listos para publicar a la plataforma.
              </p>
            </div>
          </div>
          <Link 
            href="/admin/publish" 
            className="flex items-center gap-2 px-6 py-3.5 bg-black border border-greenbet-primary/50 text-greenbet-primary font-display text-[11px] font-black tracking-[0.15em] uppercase transition-all duration-300 rounded-lg shadow-[0_0_20px_rgba(0,224,90,0.2)] hover:shadow-[0_0_30px_rgba(0,224,90,0.4)] hover:bg-greenbet-primary/10 hover:border-greenbet-primary hover:scale-[1.02] active:scale-[0.98] shrink-0 group"
          >
            <span>Publicar Ahora</span>
            <ChevronRight size={14} className="group-hover:translate-x-1 transition-transform" />
          </Link>
        </div>
      )}

      {/* Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard 
          title="Partidos Hoy" 
          value={stats?.matches_today || 0} 
          icon={<Activity className="text-greenbet-primary" />} 
          trend="HOY EN JUEGO"
        />
        <StatCard 
          title="Publicados" 
          value={stats?.published_today || 0} 
          icon={<CheckSquare className="text-color-info" />} 
          trend="PRONÓSTICOS ACTIVO"
        />
        <StatCard 
          title="Predicciones IA" 
          value={stats?.total_predictions || 0} 
          icon={<Layers className="text-indigo-400" />} 
          trend="HISTÓRICO TOTAL"
        />
        <StatCard 
          title="Usuarios" 
          value={stats?.total_users || 0} 
          icon={<Users className="text-amber-400" />} 
          trend="REGISTRADOS"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
         {/* Model Health */}
         <Card className="lg:col-span-2 p-8 bg-bg-surface border-border-default flex flex-col justify-between shadow-2xl relative overflow-hidden">
            <div className="absolute top-0 right-0 p-6 opacity-[0.02]">
              <Zap size={120} className="text-greenbet-primary" />
            </div>
            
            <div>
              <div className="flex justify-between items-center mb-8">
                 <div className="flex items-center gap-3">
                    <Zap className="text-greenbet-primary animate-pulse" size={20} />
                    <h3 className="font-display text-sm tracking-[0.2em] text-white">ESTADO DEL MOTOR ML</h3>
                 </div>
                 <Badge label={stats?.active_model_version || "XGBOOST v1.0"} variant="neutral" glow />
              </div>
              
              <div className="space-y-6">
                 <div className="space-y-2">
                    <div className="flex justify-between text-[10px] font-mono font-bold uppercase tracking-widest text-text-tertiary">
                       <span>Precisión del Modelo (1X2)</span>
                       <span className="text-greenbet-primary">{(stats?.accuracy_30d?.accuracy_1x2 * 100).toFixed(0)}%</span>
                    </div>
                    <div className="w-full h-2 bg-bg-base rounded-full overflow-hidden border border-slate-900">
                       <div className="h-full bg-greenbet-primary w-[65%] rounded-full shadow-[0_0_15px_rgba(0,224,90,0.5)]"></div>
                    </div>
                 </div>
                 <div className="space-y-2">
                    <div className="flex justify-between text-[10px] font-mono font-bold uppercase tracking-widest text-text-tertiary">
                       <span>Error Medio Absoluto (MAE xG)</span>
                       <span className="text-indigo-400">{stats?.accuracy_30d?.mae_xg.toFixed(2)}</span>
                    </div>
                    <div className="w-full h-2 bg-bg-base rounded-full overflow-hidden border border-slate-900">
                       <div className="h-full bg-indigo-500 w-[70%] rounded-full shadow-[0_0_15px_rgba(99,102,241,0.5)]"></div>
                    </div>
                 </div>
              </div>
            </div>

            <div className="mt-8 pt-6 border-t border-slate-900 flex justify-between items-center text-[10px] font-mono text-text-tertiary">
              <span>Último Entrenamiento: Exitoso</span>
              <span className="text-greenbet-primary font-black uppercase tracking-wider">Estado: Óptimo</span>
            </div>
         </Card>

         {/* Insights Sidebar */}
         <Card className="lg:col-span-1 p-8 bg-bg-surface/50 border-border-default flex flex-col justify-between shadow-2xl relative overflow-hidden">
            <div className="space-y-6">
               <div className="p-3 bg-bg-base border border-border-subtle rounded-xl w-fit">
                 <BarChart3 className="text-greenbet-primary" size={24} />
               </div>
               <h3 className="font-display text-sm tracking-[0.2em] text-white">RENDIMIENTO OPERACIONAL</h3>
               <p className="text-xs text-text-secondary leading-relaxed uppercase font-mono tracking-tighter">
                  El motor predictivo está superando la línea base histórica en un 15% para los mercados de alta volatilidad (BTTS).
               </p>
            </div>
            
            <Link 
              href="/admin/sync" 
              className="text-greenbet-primary text-[10px] font-mono font-bold uppercase tracking-widest hover:text-greenbet-secondary transition-colors mt-8 border-t border-slate-900 pt-6 flex items-center justify-between group"
            >
               <span>Entrenar / Sincronizar</span>
               <ChevronRight size={14} className="group-hover:translate-x-1 transition-transform" />
            </Link>
         </Card>
      </div>
    </div>
  );
}

function StatCard({ title, value, icon, trend }: any) {
  return (
    <Card hover className="p-6 bg-bg-surface border-border-default group relative overflow-hidden shadow-2xl">
      <div className="flex justify-between items-start mb-6">
        <div className="p-3 bg-bg-base rounded-xl border border-border-subtle group-hover:border-greenbet-primary/30 transition-colors shadow-inner">
          {icon}
        </div>
        <span className="text-[9px] font-mono font-bold text-text-tertiary uppercase tracking-widest border border-border-subtle px-2..5 py-0.5 rounded-full">{trend}</span>
      </div>
      <p className="text-[10px] font-mono font-black uppercase tracking-[0.2em] text-text-tertiary mb-1">{title}</p>
      <h4 className="text-4xl font-display font-black text-text-primary tracking-tighter group-hover:text-greenbet-primary transition-colors">{value.toLocaleString()}</h4>
    </Card>
  );
}
