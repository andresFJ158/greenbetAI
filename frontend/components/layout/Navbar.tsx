import React from 'react';
import { Logo } from '../brand/Logo';
import Link from 'next/link';

export const Navbar: React.FC = () => {
  const leagues = [
    { code: 'PL', name: 'PREMIER LEAGUE' },
    { code: 'PD', name: 'LA LIGA' },
    { code: 'BL1', name: 'BUNDESLIGA' },
    { code: 'SA', name: 'SERIE A' },
    { code: 'FL1', name: 'LIGUE 1' },
  ];

  return (
    <nav className="fixed top-0 left-0 right-0 h-14 bg-bg-base/80 border-b border-border-default backdrop-blur-md z-50">
      <div className="max-w-[1600px] mx-auto px-6 h-full flex items-center justify-between gap-8">
        {/* Logo */}
        <Link href="/" className="hover:opacity-90 transition-opacity">
          <Logo variant="full" size="sm" glow />
        </Link>

        {/* Liga tabs */}
        <div className="hidden md:flex gap-1.5 flex-1 justify-center overflow-x-auto no-scrollbar">
          {leagues.map((league) => (
            <button
              key={league.code}
              className={`
                px-4 py-1.5 rounded-sm text-[10px] font-mono font-700 transition-all duration-200 whitespace-nowrap
                border border-border-subtle text-text-tertiary hover:text-greenbet-primary hover:border-greenbet-primary/40
              `}
            >
              {league.code}
            </button>
          ))}
        </div>

        {/* Right side */}
        <div className="flex items-center gap-6">
          <div className="hidden sm:flex items-center gap-2 text-[10px] font-mono text-greenbet-primary font-700 tracking-wider">
            <div className="w-1.5 h-1.5 rounded-full bg-greenbet-primary animate-glow-pulse" />
            LIVE
          </div>

          <Link href="/login" className="flex items-center gap-2 px-3 py-1.5 rounded-sm bg-bg-elevated border border-border-default text-text-secondary hover:text-greenbet-primary hover:border-greenbet-primary transition-all duration-200">
            <span className="text-xs font-mono font-bold">ACCESO</span>
            <div className="w-5 h-5 rounded-full bg-greenbet-primary/10 flex items-center justify-center text-[10px]">
              👤
            </div>
          </Link>
        </div>
      </div>
    </nav>
  );
};
