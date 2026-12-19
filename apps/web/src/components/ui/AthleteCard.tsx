import React from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, MapPin, ShieldCheck } from 'lucide-react';
import { PlayerAvatar } from './PlayerAvatar.js';

interface AthleteCardProps {
  athlete: {
    id: string;
    displayName: string;
    shareSlug?: string;
    photoUrl?: string | null;
    jerseyNumber?: number | null;
    city?: string | null;
    playerRegion?: string | null;
    isVerified?: boolean;
    athleteCode?: string | null;
    sportProfiles?: Array<{ sport: string; playingRole?: string | null }>;
  };
}

export const AthleteCard: React.FC<AthleteCardProps> = ({ athlete }) => {
  const primary = athlete.sportProfiles?.[0];
  const href = athlete.shareSlug ? `/athletes/${athlete.shareSlug}` : '/athletes';

  return (
    <Link
      to={href}
      className="group bg-brand-card border border-slate-800 hover:border-emerald-500/50 rounded-2xl p-4 flex items-center justify-between gap-3 transition-all touch-target"
    >
      <div className="flex items-center gap-3 min-w-0">
        <PlayerAvatar
          name={athlete.displayName}
          photoUrl={athlete.photoUrl}
          jerseyNumber={athlete.jerseyNumber}
          isVerified={Boolean(athlete.isVerified)}
          size="md"
          tone="emerald"
        />
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <h3 className="text-sm font-black text-white group-hover:text-emerald-300 truncate transition-colors">
              {athlete.displayName}
            </h3>
            {athlete.isVerified && <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />}
          </div>
          <div className="text-xs text-slate-400 truncate mt-0.5">
            {primary ? `${primary.sport}${primary.playingRole ? ` • ${primary.playingRole}` : ''}` : 'Multi-Sport Athlete'}
          </div>
          {(athlete.playerRegion || athlete.city) && (
            <div className="text-xs text-slate-500 flex items-center gap-1 mt-0.5 truncate">
              <MapPin className="w-3 h-3 shrink-0" />
              <span>{athlete.playerRegion || athlete.city}</span>
            </div>
          )}
        </div>
      </div>
      <ChevronRight className="w-4 h-4 text-slate-500 group-hover:text-emerald-400 shrink-0" />
    </Link>
  );
};
