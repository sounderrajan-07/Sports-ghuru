import React from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, Crown, MapPin, Users } from 'lucide-react';

interface TeamCardProps {
  team: {
    id: string;
    name: string;
    shortCode?: string;
    sport: string;
    city?: string;
    logoUrl?: string | null;
    motto?: string | null;
    captainName?: string | null;
    rosterCount?: number;
    roster?: any[];
  };
}

export const TeamCard: React.FC<TeamCardProps> = ({ team }) => {
  const playerCount = team.rosterCount ?? (Array.isArray(team.roster) ? team.roster.length : 0);

  return (
    <Link
      to={`/teams/${team.id}`}
      className="group bg-brand-card border border-slate-800 hover:border-blue-500/60 rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-3 transition-all"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          {team.logoUrl ? (
            <img
              src={team.logoUrl}
              alt={team.name}
              className="w-12 h-12 rounded-xl object-cover border border-slate-700 shrink-0" loading="lazy" decoding="async" />
          ) : (
            <div className="w-12 h-12 rounded-xl bg-blue-600/20 border border-blue-500/40 flex items-center justify-center text-sm font-black text-blue-300 shrink-0">
              {(team.shortCode || team.name.slice(0, 3)).toUpperCase()}
            </div>
          )}
          <div className="min-w-0">
            <h3 className="text-sm sm:text-base font-black text-white group-hover:text-blue-300 transition-colors truncate">
              {team.name}
            </h3>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400 mt-0.5">
              <span className="px-2 py-0.5 rounded-md bg-slate-800 text-slate-200 font-bold text-xs">
                {team.sport}
              </span>
              {team.city && (
                <span className="flex items-center gap-1">
                  <MapPin className="w-3 h-3" /> {team.city}
                </span>
              )}
            </div>
          </div>
        </div>
        <ChevronRight className="w-4 h-4 text-slate-500 group-hover:text-blue-400 shrink-0 mt-1" />
      </div>

      {team.motto && <p className="text-xs text-slate-400 italic line-clamp-1">"{team.motto}"</p>}

      <div className="pt-2.5 border-t border-slate-800/80 flex items-center justify-between text-xs text-slate-300">
        <span className="flex items-center gap-1.5 font-semibold">
          <Users className="w-3.5 h-3.5 text-emerald-400" />
          {playerCount} Players
        </span>
        {team.captainName && (
          <span className="flex items-center gap-1 text-amber-300 font-bold truncate max-w-[160px]">
            <Crown className="w-3.5 h-3.5 shrink-0" /> {team.captainName}
          </span>
        )}
      </div>
    </Link>
  );
};
