"use client";
import React, { useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import Link from 'next/link';
import { 
  Users, 
  LayoutDashboard, 
  RefreshCw, 
  LogOut, 
  CheckSquare,
  Archive,
  ChevronRight,
  ShieldAlert
} from 'lucide-react';
import { Logo } from '../../components/brand/Logo';

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      router.push('/login');
      return;
    }

    try {
      const payload = JSON.parse(atob(token.split('.')[1]));
      if (payload.role !== 'admin') {
        router.push('/');
      } else {
        setIsAdmin(true);
      }
    } catch (e) {
      router.push('/login');
    } finally {
      setLoading(false);
    }
  }, [router]);

  const handleLogout = () => {
    localStorage.removeItem('token');
    router.push('/login');
  };

  if (loading) return (
    <div className="min-h-screen bg-bg-base flex flex-col items-center justify-center gap-4">
      <Logo variant="mark" size="lg" glow />
      <div className="text-[10px] font-mono text-greenbet-primary animate-pulse tracking-[0.3em]">CARGANDO SISTEMA ADMIN...</div>
    </div>
  );

  if (!isAdmin) return null;

  const navItems = [
    { name: 'Dashboard', href: '/admin', icon: LayoutDashboard },
    { name: 'Usuarios', href: '/admin/users', icon: Users },
    { name: 'Sincronización', href: '/admin/sync', icon: RefreshCw },
    { name: 'Publicar Partidos', href: '/admin/publish', icon: CheckSquare },
    { name: 'Historial', href: '/admin/history', icon: Archive },
  ];

  return (
    <div className="flex h-screen bg-bg-base text-text-primary overflow-hidden">
      {/* Sidebar Branded */}
      <aside className="w-72 bg-bg-surface border-r border-border-default flex flex-col shrink-0 z-20 relative">
        <div className="p-8 border-b border-border-default">
           <Logo variant="full" size="sm" glow />
        </div>

        <nav className="flex-1 px-4 py-8 space-y-2 overflow-y-auto custom-scrollbar">
          <p className="text-[9px] font-mono font-bold text-text-tertiary uppercase tracking-[0.3em] px-4 mb-4">Core Management</p>
          {navItems.map((item) => {
            const isActive = pathname === item.href;
            return (
              <Link
                key={item.name}
                href={item.href}
                className={`flex items-center justify-between px-5 py-3.5 rounded-xl font-display text-[11px] tracking-wider transition-all duration-300 group border ${
                  isActive 
                    ? 'bg-greenbet-primary/10 text-greenbet-primary font-black shadow-[0_0_15px_rgba(0,224,90,0.15)] border-greenbet-primary/30' 
                    : 'text-text-secondary hover:text-greenbet-primary hover:bg-bg-elevated border-transparent'
                }`}
              >
                <div className="flex items-center gap-4">
                  <item.icon className={`w-4 h-4 ${isActive ? 'text-greenbet-primary drop-shadow-[0_0_8px_rgba(0,224,90,0.5)]' : 'text-text-tertiary group-hover:text-greenbet-primary'}`} />
                  <span>{item.name.toUpperCase()}</span>
                </div>
                {isActive && <ChevronRight className="w-3 h-3 text-greenbet-primary" />}
              </Link>
            );
          })}
        </nav>

        <div className="p-6 mt-auto border-t border-border-default bg-bg-elevated/20">
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-4 px-5 py-3.5 text-[11px] font-display font-bold tracking-wider text-text-tertiary hover:text-color-danger hover:bg-color-danger/5 rounded-sm transition-all"
          >
            <LogOut className="w-4 h-4" />
            <span>CERRAR SESIÓN</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-auto relative custom-scrollbar">
        <header className="bg-bg-surface/80 backdrop-blur-xl border-b border-border-default p-5 px-10 flex justify-between items-center sticky top-0 z-10">
          <div className="flex items-center gap-3">
             <div className="w-2 h-2 rounded-full bg-greenbet-primary animate-glow-pulse" />
             <h2 className="text-[12px] font-display font-bold text-text-primary tracking-[0.2em] uppercase">Control Center</h2>
          </div>
          <div className="flex items-center gap-4">
             <div className="flex flex-col items-end leading-none gap-1">
               <span className="text-[10px] font-display font-bold text-text-primary tracking-wider">ROOT ADMIN</span>
               <span className="text-[9px] font-mono font-black text-greenbet-primary uppercase tracking-widest">Authenticated</span>
             </div>
             <div className="w-9 h-9 rounded-sm bg-greenbet-primary/10 border border-greenbet-primary/30 flex items-center justify-center text-greenbet-primary font-display font-bold shadow-sm shadow-greenbet-primary/10">
               A
             </div>
          </div>
        </header>

        <div className="p-10 max-w-7xl mx-auto min-h-[calc(100vh-70px)] bg-[radial-gradient(circle_at_50%_0%,rgba(0,224,90,0.02),transparent)]">
          {children}
        </div>

        {/* Floating Security Badge */}
        <div className="fixed bottom-6 right-6 flex items-center gap-3 bg-bg-elevated/80 border border-greenbet-primary/20 px-4 py-2 rounded-full backdrop-blur-md opacity-50 hover:opacity-100 transition-opacity">
           <ShieldAlert size={14} className="text-greenbet-primary" />
           <span className="text-[9px] font-mono font-bold text-text-tertiary uppercase tracking-widest">Secured Admin Tunnel</span>
        </div>
      </main>
    </div>
  );
}
