"use client";
import React, { useState, useEffect, useRef } from 'react';
import { Database, RefreshCw, Terminal, CheckCircle, FolderTree, Activity } from 'lucide-react';
import Link from 'next/link';

export default function DatabaseView() {
  const [logs, setLogs] = useState<{ time: string, msg: string }[]>([]);
  const [isSyncing, setIsSyncing] = useState(false);
  const [fixtures, setFixtures] = useState<any>({});
  const logsEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetchFixtures();
  }, []);

  useEffect(() => {
    logsEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [logs]);

  const fetchFixtures = async () => {
    const res = await fetch('/api/fixtures');
    const json = await res.json();
    if (json.success) setFixtures(json.data);
  };

  const startSync = () => {
    if (isSyncing) return;
    setIsSyncing(true);
    setLogs([{ time: new Date().toISOString(), msg: "Initializing Live Sync Streaming Connection to Sportmonks..." }]);
    
    const eventSource = new EventSource('/api/sync');
    
    eventSource.onmessage = (event) => {
      const data = JSON.parse(event.data);
      setLogs(prev => [...prev, data]);
      if (data.msg.includes("Fatal Error") || data.msg.includes("Sync Complete")) {
        eventSource.close();
        setIsSyncing(false);
        fetchFixtures(); // reload data table
      }
    };

    eventSource.onerror = () => {
      setLogs(prev => [...prev, { time: new Date().toISOString(), msg: "❌ Connection Lost from Execution Queue" }]);
      eventSource.close();
      setIsSyncing(false);
    };
  };

  return (
    <div className="flex h-screen bg-[#0f172a] text-slate-200 font-sans">
      <aside className="w-64 bg-[#1e293b] border-r border-slate-700 flex flex-col">
        <div className="p-6">
          <Link href="/">
             <h1 className="text-2xl font-bold text-emerald-400 tracking-wider flex items-center gap-2 cursor-pointer">
               <Activity className="w-6 h-6" /> GREENBET<span className="text-white">AI</span>
             </h1>
          </Link>
        </div>
        <nav className="flex-1 px-4 space-y-2">
          <Link href="/" className="flex items-center gap-3 px-4 py-3 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg font-medium transition-colors">
            Back to Match Dashboard
          </Link>
        </nav>
      </aside>

      <main className="flex-1 overflow-hidden bg-[#0a0f1d] p-6 flex flex-col xl:flex-row gap-6">
        
        {/* Left Side: DB Explorer */}
        <div className="flex-1 flex flex-col overflow-hidden shadow-2xl rounded-3xl border border-slate-700/50 bg-[#1e293b]/50 backdrop-blur-sm">
           <div className="p-6 border-b border-slate-700 flex justify-between items-center bg-slate-800/80">
             <div>
                <h2 className="text-2xl font-black text-white flex items-center gap-3">
                   <FolderTree className="text-indigo-400 w-7 h-7"/> Database Warehouse
                </h2>
                <p className="text-slate-400 text-sm mt-1">Explore all matches tracked inside the robust PostgreSQL model.</p>
             </div>
             <button 
                onClick={startSync} 
                disabled={isSyncing}
                className={`flex items-center gap-2 px-6 py-3 rounded-xl font-bold transition-all shadow-xl ${isSyncing ? 'bg-slate-700 text-slate-400 cursor-not-allowed' : 'bg-indigo-600 hover:bg-indigo-500 text-white border border-indigo-400/50 shadow-indigo-900/50 active:scale-95'}`}
             >
                <RefreshCw className={`w-5 h-5 ${isSyncing ? 'animate-spin' : ''}`} /> 
                {isSyncing ? 'Cloud Syncing...' : 'Fetch New Matches via API'}
             </button>
           </div>

           <div className="flex-1 overflow-y-auto p-6 scrollbar-thin scrollbar-thumb-slate-700">
             {Object.keys(fixtures).length === 0 && (
                 <div className="flex flex-col items-center justify-center p-12 text-slate-500 gap-4">
                     <RefreshCw className="w-12 h-12 animate-spin opacity-20" />
                     <p>Indexing PostgreSQL Warehouse...</p>
                 </div>
             )}
             
             {Object.keys(fixtures).map(league => (
               <div key={league} className="mb-10 last:mb-0">
                 <h3 className="text-xl font-black text-white mb-6 border-b border-slate-700 pb-3 flex items-center gap-3">
                     <div className="w-2 h-6 bg-indigo-500 rounded-full"></div> {league}
                 </h3>
                 
                 {Object.keys(fixtures[league]).sort().reverse().map(date => (
                    <div key={date} className="mb-8 ml-8">
                       <h4 className="text-xs font-black text-indigo-400 mb-4 bg-indigo-500/10 inline-block px-3 py-1.5 rounded-lg border border-indigo-500/20">{date}</h4>
                       <div className="space-y-3 ml-4">
                          {fixtures[league][date].map((match: any) => (
                             <div key={match.id} className="flex items-center gap-6 bg-slate-800/30 p-3.5 rounded-xl border border-slate-700/50 hover:bg-slate-800/80 transition-all hover:shadow-lg group">
                                <span className={`w-16 text-center text-[10px] px-2 py-1 rounded font-black uppercase tracking-wider shadow-inner ${match.status === 'FT' ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' : 'bg-amber-500/20 text-amber-500 border border-amber-500/30'}`}>
                                   {match.status}
                                </span>
                                
                                <div className="flex-1 flex justify-end items-center gap-4">
                                   <span className="font-semibold text-white truncate max-w-[200px]">{match.home_team}</span>
                                </div>
                                
                                <div className="bg-[#0b1120] px-4 py-1.5 rounded-lg border border-slate-600 font-mono text-white text-lg font-bold min-w-[70px] text-center shadow-inner">
                                   {match.home_goals ?? '-'}:{match.away_goals ?? '-'}
                                </div>
                                
                                <div className="flex-1 flex justify-start items-center gap-4">
                                   <span className="font-semibold text-white truncate max-w-[200px]">{match.away_team}</span>
                                </div>
                                
                                <span className="opacity-0 group-hover:opacity-100 transition-opacity text-xs text-slate-500 font-mono ml-auto">id:{match.id}</span>
                             </div>
                          ))}
                       </div>
                    </div>
                 ))}
               </div>
             ))}
           </div>
        </div>

        {/* Right Side: Log Terminal */}
        <div className="w-full xl:w-[480px] flex flex-col bg-[#020617] rounded-3xl border border-slate-700/80 shadow-[0_0_40px_rgba(0,0,0,0.5)] overflow-hidden shrink-0">
           <div className="bg-[#0f172a] px-5 py-4 flex items-center justify-between border-b border-slate-800">
              <div className="flex items-center gap-3">
                 <Terminal className="w-5 h-5 text-emerald-400"/>
                 <span className="font-mono text-[11px] font-black text-slate-300 uppercase tracking-widest leading-none mt-0.5">Live Sync Telemetry</span>
              </div>
              <div className="flex gap-2">
                 <div className="w-3 h-3 rounded-full bg-slate-700 hover:bg-red-500 transition-colors cursor-pointer"></div>
                 <div className="w-3 h-3 rounded-full bg-slate-700 hover:bg-amber-500 transition-colors cursor-pointer"></div>
                 <div className="w-3 h-3 rounded-full bg-slate-700 hover:bg-emerald-500 transition-colors cursor-pointer"></div>
              </div>
           </div>
           
           <div className="flex-1 p-5 font-mono text-xs overflow-y-auto space-y-3 relative">
              {logs.length === 0 ? (
                 <div className="absolute inset-0 flex flex-col items-center justify-center text-slate-700 h-full">
                    <Database className="w-16 h-16 mb-4 opacity-10" />
                    <p className="italic">Waiting for sync command...</p>
                 </div>
              ) : (
                 logs.map((log, idx) => (
                    <div key={idx} className="flex gap-4">
                       <span className="text-slate-600 shrink-0 select-none">[{new Date(log.time).toLocaleTimeString()}]</span>
                       <span className={`break-words ${log.msg.includes('✅') || log.msg.includes('🎉') ? 'text-emerald-400 font-semibold drop-shadow-[0_0_8px_rgba(52,211,153,0.3)]' : log.msg.includes('❌') || log.msg.includes('🧨') ? 'text-red-400 font-semibold' : log.msg.includes('⚠️') ? 'text-amber-400' : 'text-slate-300'}`}>
                          {log.msg}
                       </span>
                    </div>
                 ))
              )}
              {isSyncing && (
                  <div className="flex gap-4 animate-pulse">
                      <span className="text-slate-600 shrink-0">[{new Date().toLocaleTimeString()}]</span>
                      <span className="text-indigo-400">Processing stream █</span>
                  </div>
              )}
              <div ref={logsEndRef} />
           </div>
        </div>
      </main>
    </div>
  );
}
