import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Home, Radio, Trophy, UserCheck, Search } from 'lucide-react';

export const MobileBottomNav: React.FC = () => {
  const location = useLocation();
  const path = location.pathname;

  const items = [
    { label: 'Home', to: '/', icon: Home, active: path === '/' },
    { label: 'Scores', to: '/scores', icon: Radio, active: path.startsWith('/scores') },
    { label: 'Scoring', to: '/matches', icon: Trophy, active: path.startsWith('/matches') },
    { label: 'Athletes', to: '/athletes', icon: UserCheck, active: path.startsWith('/athletes') || path.startsWith('/athlete-portal') },
    { label: 'Academies', to: '/academies', icon: Search, active: path.startsWith('/academies') },
  ];

  return (
    <nav
      aria-label="Mobile Navigation"
      className="md:hidden fixed bottom-0 inset-x-0 z-50 bg-slate-950/95 backdrop-blur-lg border-t border-slate-800 px-2 py-1.5 flex items-center justify-around shadow-[0_-8px_24px_rgba(0,0,0,0.6)]"
    >
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <Link
            key={item.to}
            to={item.to}
            className={`flex flex-col items-center justify-center gap-0.5 px-3 py-1.5 rounded-xl transition-colors touch-manipulation min-w-[58px] ${
              item.active
                ? 'text-emerald-400 bg-emerald-500/10'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Icon className={`w-5 h-5 ${item.active ? 'stroke-[2.5]' : 'stroke-2'}`} />
            <span className="text-[10px] font-bold tracking-tight">{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
};
