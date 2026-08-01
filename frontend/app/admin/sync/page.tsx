"use client";
import React, { useState, useEffect, useRef } from 'react';
import { 
  RefreshCw, 
  Terminal, 
  CheckCircle, 
  Database, 
  Play, 
  Activity, 
  Upload, 
  Cpu, 
  BarChart3, 
  History,
  AlertCircle,
  FileJson,
  Loader2,
  Globe
} from 'lucide-react';

interface DatasetSummary {
  summary: {
    total_matches: number;
    matches_with_stats: number;
    total_leagues: number;
    total_seasons: number;
    total_sources: number;
    oldest_match: string;
    newest_match: string;
  };
  leagues: any[];
  sources: any[];
}

interface TrainingStatus {
  status: 'idle' | 'running' | 'done' | 'error';
  started_at: string | null;
  finished_at: string | null;
  matches_used: number;
  model_version: string | null;
  metrics: {
    accuracy_1x2: number;
    log_loss: number;
    train_samples: number;
    test_samples: number;
    feature_importances: Record<string, number>;
  } | null;
  error: string | null;
}

export default function AdminSync() {
  const [isSyncing, setIsSyncing] = useState(false);
  const [isTraining, setIsTraining] = useState(false);
  const [datasetSummary, setDatasetSummary] = useState<DatasetSummary | null>(null);
  const [trainingStatus, setTrainingStatus] = useState<TrainingStatus | null>(null);
  const [logs, setLogs] = useState<{ time: string, msg: string, type?: 'info' | 'success' | 'error' | 'warn' }[]>([]);
  const [csvFile, setCsvFile] = useState<File | null>(null);
  const [leagueCode, setLeagueCode] = useState('PL');
  
  const logsEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetchDatasetSummary();
    fetchTrainingStatus();
    const interval = setInterval(fetchTrainingStatus, 5000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    logsEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [logs]);

  const addLog = (msg: string, type: 'info' | 'success' | 'error' | 'warn' = 'info') => {
    setLogs(prev => [...prev, { time: new Date().toISOString(), msg, type }]);
  };

  const fetchDatasetSummary = async () => {
    try {
      const res = await fetch('http://localhost:8000/api/dataset/summary');
      if (res.ok) {
        const data = await res.json();
        setDatasetSummary(data);
      }
    } catch (err) {
      console.error("Error fetching dataset summary", err);
    }
  };

  const fetchTrainingStatus = async () => {
    try {
      const res = await fetch('http://localhost:8000/api/admin/train/status', {
        headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
      });
      if (res.ok) {
        const data = await res.json();
        setTrainingStatus(data);
        setIsTraining(data.status === 'running');
      }
    } catch (err) {
      console.error("Error fetching training status", err);
    }
  };

  const handleSync = async (type: 'matches' | 'predictions' | 'dataset-api') => {
    const token = localStorage.getItem('token');
    let endpoint = '';
    if (type === 'matches') endpoint = '/api/admin/sync/matches';
    else if (type === 'predictions') endpoint = '/api/admin/sync/predictions';
    else endpoint = '/api/admin/sync/dataset-api';
    
    setIsSyncing(true);
    addLog(`Iniciando sincronización manual de ${type}...`, 'info');

    try {
      const res = await fetch(`http://localhost:8000${endpoint}`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` }
      });

      if (res.ok) {
        addLog(`✅ Comando de sincronización de ${type} enviado exitosamente.`, 'success');
        setTimeout(fetchDatasetSummary, 2000);
      } else {
        addLog(`❌ Error en el servidor al intentar sincronizar ${type}.`, 'error');
      }
    } catch (err) {
      addLog("❌ Error de conexión con el backend.", 'error');
    } finally {
      setIsSyncing(false);
    }
  };

  const handleCsvUpload = async () => {
    if (!csvFile) return;
    const token = localStorage.getItem('token');
    
    setIsSyncing(true);
    addLog(`Subiendo CSV para liga ${leagueCode}...`, 'info');

    const formData = new FormData();
    formData.append('file', csvFile);
    formData.append('league_code', leagueCode);

    try {
      const res = await fetch(`http://localhost:8000/api/admin/sync/csv?league_code=${leagueCode}`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` },
        body: formData
      });

      if (res.ok) {
        const data = await res.json();
        addLog(`✅ CSV procesado: ${data.inserted} partidos insertados.`, 'success');
        setCsvFile(null);
        fetchDatasetSummary();
      } else {
        addLog("❌ Error al procesar el archivo CSV.", 'error');
      }
    } catch (err) {
      addLog("❌ Error de red durante la subida del CSV.", 'error');
    } finally {
      setIsSyncing(false);
    }
  };

  const handleTrain = async () => {
    const token = localStorage.getItem('token');
    setIsTraining(true);
    addLog("Enviando solicitud de entrenamiento XGBoost...", 'info');

    try {
      const res = await fetch('http://localhost:8000/api/admin/train', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` }
      });

      if (res.ok) {
        const data = await res.json();
        addLog(`🚀 Entrenamiento iniciado (Versión: ${data.version}). ${data.matches_queued} partidos en cola.`, 'success');
        fetchTrainingStatus();
      } else {
        const errData = await res.json();
        addLog(`❌ Error: ${errData.detail}`, 'error');
        setIsTraining(false);
      }
    } catch (err) {
      addLog("❌ Error al contactar con el motor de ML.", 'error');
      setIsTraining(false);
    }
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      <div className="flex justify-between items-end">
        <div>
          <h1 className="text-4xl font-black text-white flex items-center gap-4">
            <Database className="w-10 h-10 text-greenbet-primary" /> Dataset & Training
          </h1>
          <p className="text-slate-400 mt-2 font-medium">Gestiona la ingesta de datos y el reentrenamiento del modelo XGBoost.</p>
        </div>
        
        {datasetSummary && (
          <div className="flex gap-4">
            <div className="bg-bg-surface border border-border-subtle p-4 px-6 rounded-2xl flex flex-col items-center">
              <span className="text-[10px] font-mono text-text-tertiary uppercase tracking-widest">Partidos Totales</span>
              <span className="text-2xl font-black text-greenbet-primary">{datasetSummary.summary.total_matches.toLocaleString()}</span>
            </div>
            <div className="bg-bg-surface border border-border-subtle p-4 px-6 rounded-2xl flex flex-col items-center">
              <span className="text-[10px] font-mono text-text-tertiary uppercase tracking-widest">Con Estadísticas</span>
              <span className="text-2xl font-black text-white">{datasetSummary.summary.matches_with_stats.toLocaleString()}</span>
            </div>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Dataset Controls (Sync & Ingest) */}
        <div className="lg:col-span-4 space-y-6">
          <section className="bg-bg-surface rounded-3xl border border-border-default p-8 shadow-2xl space-y-6">
            <h3 className="text-lg font-black text-white flex items-center gap-3">
              <RefreshCw className={`w-5 h-5 text-greenbet-primary ${isSyncing ? 'animate-spin' : ''}`} /> Sincronización
            </h3>
            
            <div className="space-y-4">
              <div className="p-5 bg-bg-base/50 rounded-2xl border border-border-subtle space-y-3">
                <h4 className="text-sm font-bold text-white">API Sync (Sportmonks)</h4>
                <div className="grid grid-cols-2 gap-3">
                  <button 
                    onClick={() => handleSync('matches')}
                    disabled={isSyncing}
                    className="flex items-center justify-center gap-2 bg-bg-elevated hover:bg-bg-muted text-[10px] text-white font-bold py-2.5 rounded-lg border border-border-subtle transition-all active:scale-95"
                  >
                    PARTIDOS
                  </button>
                  <button 
                    onClick={() => handleSync('predictions')}
                    disabled={isSyncing}
                    className="flex items-center justify-center gap-2 bg-bg-elevated hover:bg-bg-muted text-[10px] text-white font-bold py-2.5 rounded-lg border border-border-subtle transition-all active:scale-95"
                  >
                    PREDICCIONES
                  </button>
                </div>
              </div>

              <div className="p-5 bg-green-500/5 rounded-2xl border border-green-500/10 space-y-4">
                <div className="flex items-center gap-2">
                  <Globe className="w-4 h-4 text-green-500" />
                  <h4 className="text-sm font-bold text-white">Dataset API Sync</h4>
                </div>
                <p className="text-[10px] text-slate-400 leading-relaxed">
                  Trae los últimos partidos (finalizados y próximos) desde la API de Ingesta centralizada.
                </p>
                <button 
                  onClick={() => handleSync('dataset-api')}
                  disabled={isSyncing}
                  className="w-full bg-green-500 text-black text-[10px] font-black py-3 rounded-xl shadow-lg shadow-green-500/20 active:scale-95 transition-all flex items-center justify-center gap-2"
                >
                  {isSyncing ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
                  SINCRONIZAR AHORA
                </button>
              </div>
            </div>
          </section>

          {/* Training Control */}
          <section className="bg-bg-surface rounded-3xl border border-border-default p-8 shadow-2xl space-y-6">
            <h3 className="text-lg font-black text-white flex items-center gap-3">
              <Cpu className="w-5 h-5 text-indigo-400" /> ML Engine
            </h3>
            
            <div className="space-y-4">
              <div className="flex flex-col items-center justify-center p-6 bg-bg-base/50 rounded-2xl border border-border-subtle text-center space-y-4">
                <div className="relative">
                  <div className={`p-4 rounded-full bg-indigo-500/10 ${isTraining ? 'animate-pulse' : ''}`}>
                    <Activity className={`w-8 h-8 ${isTraining ? 'text-indigo-400' : 'text-text-tertiary'}`} />
                  </div>
                  {isTraining && (
                    <div className="absolute -top-1 -right-1">
                      <Loader2 className="w-5 h-5 text-indigo-400 animate-spin" />
                    </div>
                  )}
                </div>
                
                <div>
                  <h4 className="text-sm font-bold text-white uppercase tracking-wider">
                    {isTraining ? 'Training Active' : 'Model Training'}
                  </h4>
                  <p className="text-[10px] text-text-tertiary mt-1">
                    {isTraining ? 'Optimizing weights for XGBoost model...' : 'Last train: ' + (trainingStatus?.finished_at ? new Date(trainingStatus.finished_at).toLocaleDateString() : 'Never')}
                  </p>
                </div>

                <button 
                  onClick={handleTrain}
                  disabled={isTraining || isSyncing}
                  className="w-full bg-indigo-600 hover:bg-indigo-500 disabled:bg-bg-muted text-white text-[10px] font-black py-3 rounded-xl transition-all active:scale-95 shadow-lg shadow-indigo-900/20"
                >
                  {isTraining ? 'TRAINING IN PROGRESS...' : 'START FULL RETRAINING'}
                </button>
              </div>

              {trainingStatus?.metrics && (
                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-bg-base p-3 rounded-xl border border-border-subtle flex flex-col items-center">
                    <span className="text-[9px] font-mono text-text-tertiary">Accuracy</span>
                    <span className="text-lg font-black text-emerald-400">{(trainingStatus.metrics.accuracy_1x2 * 100).toFixed(1)}%</span>
                  </div>
                  <div className="bg-bg-base p-3 rounded-xl border border-border-subtle flex flex-col items-center">
                    <span className="text-[9px] font-mono text-text-tertiary">Log Loss</span>
                    <span className="text-lg font-black text-indigo-400">{trainingStatus.metrics.log_loss.toFixed(3)}</span>
                  </div>
                </div>
              )}
            </div>
          </section>
        </div>

        {/* Telemetry Console & Realtime Monitor */}
        <div className="lg:col-span-8 flex flex-col gap-6">
          <div className="bg-bg-surface rounded-3xl border border-border-default overflow-hidden flex flex-col h-[600px] shadow-2xl">
            <div className="bg-bg-elevated/50 px-8 py-5 flex items-center justify-between border-b border-border-default">
              <div className="flex items-center gap-3">
                <Terminal className="w-5 h-5 text-greenbet-primary" />
                <span className="font-display text-[10px] font-bold text-text-primary uppercase tracking-[0.2em]">System Telemetry</span>
              </div>
              <button 
                onClick={() => setLogs([])}
                className="text-[9px] font-bold text-text-tertiary hover:text-white uppercase tracking-widest transition-colors"
              >
                Clear Buffer
              </button>
            </div>
            
            <div className="flex-1 p-8 font-mono text-xs overflow-y-auto space-y-4 custom-scrollbar bg-[#05070a]">
              {logs.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-text-tertiary/20">
                  <Terminal size={48} className="mb-4 opacity-10" />
                  <p className="italic uppercase tracking-[0.3em]">Standby / Awaiting commands</p>
                </div>
              ) : (
                logs.map((log, idx) => (
                  <div key={idx} className="flex gap-6 border-l-2 border-transparent hover:border-greenbet-primary/30 pl-2 transition-all">
                    <span className="text-text-tertiary shrink-0 opacity-40">[{new Date(log.time).toLocaleTimeString()}]</span>
                    <span className={`break-words ${
                      log.type === 'success' ? 'text-greenbet-primary font-bold' : 
                      log.type === 'error' ? 'text-color-danger font-bold' : 
                      log.type === 'warn' ? 'text-amber-400' : 'text-text-secondary'
                    }`}>
                      {log.msg}
                    </span>
                  </div>
                ))
              )}
              {isSyncing && (
                <div className="flex gap-6 animate-pulse pl-2 border-l-2 border-greenbet-primary">
                  <span className="text-text-tertiary shrink-0">[{new Date().toLocaleTimeString()}]</span>
                  <span className="text-greenbet-primary font-bold tracking-widest">NETWORK OP IN PROGRESS...</span>
                </div>
              )}
              <div ref={logsEndRef} />
            </div>
          </div>

          {/* Model Health / Metrics Detail */}
          {trainingStatus?.metrics && (
            <div className="bg-bg-surface rounded-3xl border border-border-default p-8 shadow-2xl">
              <h3 className="text-sm font-black text-white flex items-center gap-3 mb-6 uppercase tracking-widest">
                <BarChart3 className="w-4 h-4 text-indigo-400" /> Feature Importance (Top Weights)
              </h3>
              <div className="space-y-4">
                {Object.entries(trainingStatus.metrics.feature_importances || {})
                  .sort(([, a], [, b]) => b - a)
                  .slice(0, 5)
                  .map(([name, weight]) => (
                    <div key={name} className="space-y-2">
                      <div className="flex justify-between text-[10px] font-mono">
                        <span className="text-text-secondary uppercase">{name.replace(/_/g, ' ')}</span>
                        <span className="text-greenbet-primary font-bold">{(weight * 100).toFixed(1)}%</span>
                      </div>
                      <div className="h-1.5 w-full bg-bg-base rounded-full overflow-hidden border border-border-subtle">
                        <div 
                          className="h-full bg-indigo-500 shadow-[0_0_8px_rgba(99,102,241,0.5)] transition-all duration-1000" 
                          style={{ width: `${weight * 100}%` }}
                        />
                      </div>
                    </div>
                  ))
                }
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
