import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../lib/api.js';
import { PlayerAvatar } from '../ui/PlayerAvatar.js';
import { Award, ExternalLink, MapPin, ShieldCheck, Sparkles, Trophy, X } from 'lucide-react';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  player: any | null;
  sport: string;
  teamName?: string;
  matchStats?: {
    batting?: any;
    bowling?: any;
  };
}

export const PlayerQuickProfileModal: React.FC<Props> = ({
  isOpen,
  onClose,
  player,
  sport,
  teamName,
  matchStats,
}) => {
  const [fullAthlete, setFullAthlete] = useState<any | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!isOpen || !player) {
      setFullAthlete(null);
      return;
    }
    const slug = player.shareSlug || (player.usernameOrPhone && !/^\d{8,}$/.test(player.usernameOrPhone) ? player.usernameOrPhone : null);
    if (!slug) {
      setFullAthlete(null);
      return;
    }
    let active = true;
    setLoading(true);
    api
      .get(`/athletes/${slug}`)
      .then((res) => {
        if (active && res.data.success) setFullAthlete(res.data.data);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [isOpen, player?.playerName, player?.shareSlug]);

  if (!isOpen || !player) return null;

  const pSlug =
    fullAthlete?.shareSlug ||
    player.shareSlug ||
    (player.usernameOrPhone && !/^\d{8,}$/.test(player.usernameOrPhone) ? player.usernameOrPhone : null);
  const photo = fullAthlete?.photoUrl || player.photoUrl;
  const sp = fullAthlete?.sportProfiles?.find((s: any) => s.sport === sport) || fullAthlete?.sportProfiles?.[0];
  const dna = sp?.playerDna?.dimensions || [];
  const bat = matchStats?.batting;
  const bowl = matchStats?.bowling;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="animate-modal-spring bg-slate-900 border border-slate-700 rounded-3xl w-full max-w-md shadow-2xl overflow-hidden text-xs">
        {/* Stadium Hero Banner */}
        <div className="relative bg-gradient-to-br from-emerald-950 via-slate-900 to-blue-950 px-5 pt-5 pb-4 border-b border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="absolute top-3.5 right-3.5 p-1.5 rounded-xl bg-slate-950/70 text-slate-300 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="flex items-center gap-4">
            <PlayerAvatar
              name={player.playerName}
              photoUrl={photo}
              jerseyNumber={fullAthlete?.jerseyNumber ?? player.jerseyNumber}
              isVerified={Boolean(fullAthlete?.isVerified || player.isVerified)}
              size="xl"
              tone="emerald"
            />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5 mb-1">
                {teamName && (
                  <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 font-black text-xs">
                    {teamName}
                  </span>
                )}
                {(player.isCaptain || player.isWicketkeeper) && (
                  <span className="px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 font-black text-xs">
                    {player.isCaptain ? 'CAPTAIN' : 'WICKETKEEPER'}
                  </span>
                )}
              </div>
              <h3 className="text-lg font-black text-white truncate">{player.playerName}</h3>
              <p className="text-slate-300 font-semibold mt-0.5">
                {player.playingRole || sp?.playingPosition || player.role || `${sport} Athlete`}
              </p>
              <div className="flex flex-wrap items-center gap-3 mt-1.5 text-xs text-slate-400">
                {(fullAthlete?.athleteCode || player.athleteCode) && (
                  <span className="font-mono text-cyan-300 font-bold">
                    {fullAthlete?.athleteCode || player.athleteCode}
                  </span>
                )}
                {(fullAthlete?.city || player.city || player.playerRegion) && (
                  <span className="inline-flex items-center gap-0.5">
                    <MapPin className="w-3 h-3 text-emerald-400" />
                    {fullAthlete?.playerRegion || player.playerRegion || fullAthlete?.city || player.city}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4">
          {/* Style Tags */}
          {(player.battingStyle || player.bowlingStyle || sp?.battingStyle || sp?.bowlingStyle) && (
            <div className="flex flex-wrap gap-2">
              {(sp?.battingStyle || player.battingStyle) && (
                <span className="px-2.5 py-1 rounded-xl bg-slate-950 border border-slate-800 text-slate-300 font-bold">
                  🏏 {sp?.battingStyle || player.battingStyle}
                </span>
              )}
              {(sp?.bowlingStyle || player.bowlingStyle) && (
                <span className="px-2.5 py-1 rounded-xl bg-slate-950 border border-slate-800 text-slate-300 font-bold">
                  ⚾ {sp?.bowlingStyle || player.bowlingStyle}
                </span>
              )}
            </div>
          )}

          {/* Live Match Stats (If Playing Now) */}
          {(bat || bowl) && (
            <div className="bg-slate-950 border border-emerald-500/30 rounded-2xl p-3.5 space-y-2">
              <div className="text-xs font-black uppercase text-emerald-400 flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5" /> This Match Performance
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                {bat && (
                  <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800">
                    <div className="text-xs text-slate-400">Batting</div>
                    <div className="font-black text-white text-sm mt-0.5">
                      {bat.runs} ({bat.balls}) <span className="text-xs text-cyan-300 font-bold">SR {bat.strikeRate}</span>
                    </div>
                    <div className="text-xs text-slate-400 mt-0.5">
                      4s: {bat.fours || 0} • 6s: {bat.sixes || 0}
                    </div>
                  </div>
                )}
                {bowl && (
                  <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800">
                    <div className="text-xs text-slate-400">Bowling</div>
                    <div className="font-black text-amber-300 text-sm mt-0.5">
                      {bowl.wickets}-{bowl.runsConceded} <span className="text-xs text-slate-400 font-bold">({bowl.overs} ov)</span>
                    </div>
                    <div className="text-xs text-slate-400 mt-0.5">
                      Econ: {bowl.economy} • Maidens: {bowl.maidens || 0}
                    </div>
                  </div>
                )}
              </div>
              {bat?.shotZones && Object.keys(bat.shotZones).length > 0 && (
                <div className="pt-1 flex flex-wrap gap-1.5">
                  {Object.entries(bat.shotZones).map(([zName, zRuns]: [string, any]) => (
                    <span key={zName} className="px-2 py-0.5 rounded-lg bg-slate-900 border border-emerald-500/30 text-xs font-bold text-emerald-300">
                      🎯 {zName}: {zRuns}r
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Career Summary / DNA Snapshot */}
          {loading ? (
            <div className="p-4 text-center text-slate-400 bg-slate-950 rounded-2xl border border-slate-800">
              Loading full Athlete Universe DNA...
            </div>
          ) : fullAthlete ? (() => {
            const spStats = sp?.stats && typeof sp.stats === 'object' ? sp.stats : {};
            const statPairs = Object.entries(spStats)
              .filter(([, v]) => v !== null && v !== undefined && v !== '' && typeof v !== 'object')
              .slice(0, 6);
            const recentMatches: any[] = Array.isArray(fullAthlete.matchHistory) ? fullAthlete.matchHistory.slice(0, 3) : [];
            const achievements: any[] = Array.isArray(fullAthlete.achievements) ? fullAthlete.achievements : [];

            return (
              <div className="bg-slate-950 border border-slate-800 rounded-2xl p-3.5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black uppercase text-blue-400 flex items-center gap-1">
                    <Trophy className="w-3.5 h-3.5" /> Career Snapshot ({sp?.sport || sport})
                  </span>
                  <span className="text-xs text-emerald-300 font-bold">
                    {fullAthlete.completeness ? `${fullAthlete.completeness.score || 80}% Profile Complete` : `${recentMatches.length} Logged Match(es)`}
                  </span>
                </div>

                {statPairs.length > 0 && (
                  <div className="grid grid-cols-3 gap-2">
                    {statPairs.map(([k, v]) => (
                      <div key={k} className="p-2 rounded-xl bg-slate-900 border border-slate-800 text-center">
                        <div className="text-xs uppercase text-slate-400 truncate">
                          {k.replace(/([A-Z])/g, ' $1').trim()}
                        </div>
                        <div className="font-black text-white text-sm mt-0.5 tabular-nums">{String(v)}</div>
                      </div>
                    ))}
                  </div>
                )}

                {dna.length > 0 && (
                  <div className="space-y-1.5">
                    {dna.slice(0, 4).map((d: any) => (
                      <div key={d.label} className="space-y-0.5">
                        <div className="flex justify-between text-xs">
                          <span className="text-slate-300 font-semibold">{d.label}</span>
                          <span className="text-emerald-300 font-black">{d.score}/100</span>
                        </div>
                        <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                          <div style={{ width: `${d.score}%` }} className="h-full bg-gradient-to-r from-emerald-500 to-cyan-400 rounded-full" />
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {recentMatches.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-xs font-black uppercase text-slate-400">Recent Match History</div>
                    {recentMatches.map((m: any) => (
                      <div key={m.id} className="px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-between gap-2 text-xs">
                        <span className="text-slate-200 font-semibold truncate">{m.title}</span>
                        <span className="text-emerald-400 font-black shrink-0">{m.pointsOrRuns} pts/runs</span>
                      </div>
                    ))}
                  </div>
                )}

                {achievements.length > 0 && (
                  <div className="pt-1 flex flex-wrap gap-1.5">
                    {achievements.slice(0, 3).map((ach: any) => (
                      <span key={ach.id} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-300 text-xs font-bold">
                        <Award className="w-3 h-3" /> {ach.title}
                      </span>
                    ))}
                  </div>
                )}

                {statPairs.length === 0 && dna.length === 0 && recentMatches.length === 0 && achievements.length === 0 && (
                  <div className="text-xs text-slate-400">
                    Active {sp?.sport || sport} Athlete • Career stats populate automatically from verified match scorecards.
                  </div>
                )}
              </div>
            );
          })() : (
            <div className="bg-slate-950 border border-slate-800 rounded-2xl p-3.5 text-slate-400 flex items-center justify-between">
              <span>Match squad member • Ready on Sports Ghuru</span>
              {(player.matchesPlayed > 0 || player.isVerified) && (
                <span className="inline-flex items-center gap-1 text-emerald-400 font-bold">
                  <ShieldCheck className="w-3.5 h-3.5" /> Verified
                </span>
              )}
            </div>
          )}

          {/* Footer CTA */}
          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold"
            >
              Close
            </button>
            {pSlug && (
              <Link
                to={`/athletes/${pSlug}`}
                onClick={onClose}
                className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black inline-flex items-center gap-1.5"
              >
                Full Athlete Profile <ExternalLink className="w-3.5 h-3.5" />
              </Link>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
