import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  Award,
  BarChart3,
  Building2,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Dumbbell,
  FileCheck2,
  Image as ImageIcon,
  Layers,
  MapPin,
  Medal,
  QrCode,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trophy,
  UserCheck,
  Users,
  Video,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
} from 'recharts';
import { EmptyState } from '../ui/States.js';

export type AthleteSectionId =
  | 'overview'
  | 'sports'
  | 'statistics'
  | 'matches'
  | 'tournaments'
  | 'achievements'
  | 'trends'
  | 'training'
  | 'coaches'
  | 'academy'
  | 'media'
  | 'certificates';

export const ATHLETE_UNIVERSE_SECTIONS: Array<{
  id: AthleteSectionId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'overview', label: 'Overview', icon: Sparkles },
  { id: 'sports', label: 'Sports', icon: Layers },
  { id: 'statistics', label: 'Career Statistics', icon: BarChart3 },
  { id: 'matches', label: 'Match History', icon: Calendar },
  { id: 'tournaments', label: 'Tournament History', icon: Trophy },
  { id: 'achievements', label: 'Achievements', icon: Award },
  { id: 'trends', label: 'Performance Trends', icon: Activity },
  { id: 'training', label: 'Training', icon: Dumbbell },
  { id: 'coaches', label: 'Coach Relationships', icon: UserCheck },
  { id: 'academy', label: 'Academy', icon: Building2 },
  { id: 'media', label: 'Videos & Highlights', icon: ImageIcon },
  { id: 'certificates', label: 'Certificates', icon: FileCheck2 },
];

const TIER_STYLES: Record<string, string> = {
  LEGENDARY: 'bg-purple-500/20 text-purple-300 border-purple-500/40',
  ELITE: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
  GOLD: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
  SILVER: 'bg-slate-400/20 text-slate-200 border-slate-400/40',
  BRONZE: 'bg-orange-600/20 text-orange-300 border-orange-500/40',
};

export const StatsProvenanceBadge: React.FC<{
  statsVerified?: boolean;
  recordedMatchCount?: number;
  verifiedMatchCount?: number;
}> = ({ statsVerified, recordedMatchCount = 0, verifiedMatchCount = 0 }) => {
  if (statsVerified || verifiedMatchCount > 0) {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/40 text-xs font-black uppercase">
        <ShieldCheck className="w-3 h-3" />
        Verified Official Records{verifiedMatchCount > 0 ? ` (${verifiedMatchCount})` : ''}
      </span>
    );
  }
  if (recordedMatchCount > 0) {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-blue-500/15 text-blue-300 border border-blue-500/40 text-xs font-black uppercase">
        <CheckCircle2 className="w-3 h-3" />
        Live Scorer Recorded ({recordedMatchCount})
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/40 text-xs font-black uppercase">
      <ShieldAlert className="w-3 h-3" />
      Self-Reported Only
    </span>
  );
};

interface AthleteUniverseSectionViewProps {
  athlete: any;
  activeTab: AthleteSectionId;
  activeSport: any;
  onSelectSportIdx?: (idx: number) => void;
  onOpenQrPass?: () => void;
}

export const AthleteUniverseSectionView: React.FC<AthleteUniverseSectionViewProps> = ({
  athlete,
  activeTab,
  activeSport,
  onSelectSportIdx,
  onOpenQrPass,
}) => {
  const [mediaFilter, setMediaFilter] = useState<'ALL' | 'HIGHLIGHT' | 'VIDEO' | 'PHOTO'>('ALL');

  const stats = activeSport?.stats || {};
  const trendData = Array.isArray(stats.monthlyTrend) ? stats.monthlyTrend : [];
  const dna = activeSport?.playerDna;
  const formEngine = activeSport?.formEngine;
  const provenance = athlete.statsProvenance || {
    verifiedMatchCount: (athlete.matchHistory || []).filter((m: any) => m.isVerified).length,
    recordedMatchCount: (athlete.matchHistory || []).length,
    totalEventsLogged: (athlete.matchHistory || []).reduce((s: number, m: any) => s + (m.eventsRecorded || 0), 0),
    verifiedStatsProfile: Boolean(athlete.statsVerified),
  };

  const teams: any[] = athlete.teams || [];
  const teamHistory: any[] = athlete.teamHistory || [];
  const courses: any[] = athlete.courses || [];
  const coachRelationships: any[] = athlete.coachRelationships || [];
  const trainingRecords: any[] = athlete.trainingRecords || [];
  const assessments: any[] = athlete.assessments || [];
  const academies: any[] = athlete.academies || [];
  const tournaments: any[] = athlete.tournaments || [];
  const matchHistory: any[] = athlete.matchHistory || [];
  const mediaMoments: any[] = athlete.mediaMoments || [];
  const achievements: any[] = athlete.achievements || [];

  const isMetricVerified = Boolean(athlete.statsVerified || activeSport?.isVerified);

  if (activeTab === 'overview') {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-black text-white text-base">
                Headline Statistics ({activeSport?.sport || 'Primary Sport'})
              </h3>
              <StatsProvenanceBadge
                statsVerified={isMetricVerified}
                recordedMatchCount={provenance.recordedMatchCount}
                verifiedMatchCount={provenance.verifiedMatchCount}
              />
            </div>

            {Object.entries(stats).filter(([k]) => k !== 'monthlyTrend').length > 0 ? (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {Object.entries(stats)
                  .filter(([k]) => k !== 'monthlyTrend')
                  .slice(0, 8)
                  .map(([key, val]) => (
                    <div key={key} className="bg-slate-950 border border-slate-800 rounded-xl p-3">
                      <div className="text-xs text-slate-400 uppercase font-bold truncate">
                        {key.replace(/([A-Z])/g, ' $1')}
                      </div>
                      <div className="text-xl font-black text-emerald-400 mt-1 tabular-nums">{String(val)}</div>
                    </div>
                  ))}
              </div>
            ) : (
              <p className="text-xs text-slate-400">
                No match statistics recorded for this sport yet. Official stats populate once verified matches are completed.
              </p>
            )}

            <div className="grid grid-cols-3 gap-2.5 pt-2 border-t border-slate-800 text-xs">
              <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-3">
                <div className="text-xs text-slate-500 uppercase font-bold">Verified Matches</div>
                <div className="text-base font-black text-emerald-400 tabular-nums">{provenance.verifiedMatchCount}</div>
              </div>
              <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-3">
                <div className="text-xs text-slate-500 uppercase font-bold">Recorded Matches</div>
                <div className="text-base font-black text-blue-400 tabular-nums">{provenance.recordedMatchCount}</div>
              </div>
              <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-3">
                <div className="text-xs text-slate-500 uppercase font-bold">Teams Linked</div>
                <div className="text-base font-black text-amber-400 tabular-nums">{teams.length}</div>
              </div>
            </div>
          </div>

          {teams.length > 0 && (
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 sm:p-6 space-y-3">
              <h3 className="font-black text-white text-sm flex items-center gap-2">
                <Users className="w-4 h-4 text-cyan-400" /> Registered Teams &amp; Squads
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {teams.map((tm) => (
                  <Link
                    key={tm.id}
                    to={`/teams/${tm.id}`}
                    className="bg-slate-950 border border-slate-800 hover:border-cyan-500/40 rounded-xl p-3 flex items-center justify-between gap-2 transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="font-black text-white text-xs truncate">
                        {tm.name} <span className="text-cyan-400">({tm.shortCode})</span>
                      </div>
                      <div className="text-xs text-slate-400 truncate">
                        {tm.sport} • {tm.playerRole}{tm.jerseyNumber ? ` • #${tm.jerseyNumber}` : ''}
                      </div>
                    </div>
                    <span className="text-xs font-black text-emerald-400 shrink-0">Clubhouse →</span>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {teamHistory.length > 0 && (
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 sm:p-6 space-y-3">
              <h3 className="font-black text-white text-sm flex items-center gap-2">
                <Clock className="w-4 h-4 text-amber-400" /> Team Membership &amp; Captaincy History ({teamHistory.length})
              </h3>
              <div className="space-y-2">
                {teamHistory.map((th) => (
                  <Link
                    key={th.id}
                    to={`/teams/${th.teamId}`}
                    className="bg-slate-950 border border-slate-800 hover:border-amber-500/40 rounded-xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <div className="font-black text-white flex items-center gap-1.5 flex-wrap">
                        <span>{th.teamName}</span>
                        <span className="text-xs text-cyan-400">({th.shortCode})</span>
                        {th.isCaptain && (
                          <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 text-xs font-black">CAPTAIN</span>
                        )}
                        {th.isViceCaptain && (
                          <span className="px-1.5 py-0.5 rounded bg-cyan-500/20 text-cyan-300 text-xs font-black">VC</span>
                        )}
                      </div>
                      <div className="text-xs text-slate-400 mt-0.5">
                        {th.sport} • {th.playerRole} • Joined {th.joinedAt ? new Date(th.joinedAt).toLocaleDateString() : 'Active'}
                        {th.leftAt ? ` → Departed ${new Date(th.leftAt).toLocaleDateString()}` : ''}
                      </div>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full text-xs font-black ${
                        th.isActive
                          ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                          : 'bg-slate-800 text-slate-400'
                      }`}
                    >
                      {th.isActive ? 'ACTIVE SQUAD' : 'FORMER TEAM'}
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          )}

          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 sm:p-6">
            <h3 className="font-black text-white text-base mb-2">Story &amp; Bio</h3>
            <p className="text-sm text-slate-300 leading-relaxed">{athlete.bio || 'Sports Ghuru Athlete Universe profile.'}</p>
          </div>
        </div>

        <div className="lg:col-span-5 bg-slate-900 border border-slate-800 rounded-2xl p-5 sm:p-6">
          <div className="flex items-center justify-between mb-2">
            <h3 className="font-black text-white text-base">Player DNA Signature</h3>
            {dna?.available && (
              <span className="text-xs font-bold px-2 py-0.5 rounded bg-blue-500/20 text-blue-300">
                {dna.confidence} CONFIDENCE
              </span>
            )}
          </div>
          {dna?.available ? (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart data={dna.dimensions}>
                  <PolarGrid stroke="#1e293b" />
                  <PolarAngleAxis dataKey="label" stroke="#cbd5e1" fontSize={10} />
                  <PolarRadiusAxis domain={[0, 100]} stroke="#475569" fontSize={9} />
                  <Radar dataKey="score" stroke="#10b981" fill="#10b981" fillOpacity={0.35} />
                </RadarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="py-12 text-center text-xs text-slate-400 bg-slate-950 rounded-xl border border-slate-800">
              {dna?.reason || 'Not enough verified match data yet to render DNA radar.'}
            </div>
          )}
        </div>
      </div>
    );
  }

  if (activeTab === 'sports') {
    const sportProfiles: any[] = athlete.sportProfiles || [];
    const interestedSports: string[] = athlete.interestedSports || [];
    return (
      <div className="space-y-5">
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-black text-white text-base">Sport Profiles &amp; Playing Specialisations</h2>
              <p className="text-xs text-slate-400">Tap a sport card to inspect its career statistics and DNA radar.</p>
            </div>
          </div>

          {sportProfiles.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {sportProfiles.map((sp, idx) => (
                <button
                  key={sp.id}
                  type="button"
                  onClick={() => onSelectSportIdx?.(idx)}
                  className={`text-left bg-slate-950 border rounded-2xl p-4 space-y-2 transition-colors ${
                    activeSport?.id === sp.id ? 'border-emerald-500/70 ring-1 ring-emerald-500/30' : 'border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-black text-white text-sm">{sp.sport}</span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-xs font-black border ${
                        sp.isVerified
                          ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                          : 'bg-amber-500/15 text-amber-300 border-amber-500/40'
                      }`}
                    >
                      {sp.isVerified ? 'VERIFIED' : 'SELF-REPORTED'}
                    </span>
                  </div>
                  <div className="text-xs text-emerald-400 font-bold">{sp.playingRole}</div>
                  <div className="flex flex-wrap gap-2 text-xs text-slate-400">
                    <span>Experience: {sp.experienceYears || 1} yr(s)</span>
                    {sp.battingStyle && <span>• Bat: {sp.battingStyle}</span>}
                    {sp.bowlingStyle && <span>• Bowl: {sp.bowlingStyle}</span>}
                    {sp.preferredFoot && <span>• Foot: {sp.preferredFoot}</span>}
                    {sp.playingHand && <span>• Hand: {sp.playingHand}</span>}
                  </div>
                </button>
              ))}
            </div>
          ) : (
            <EmptyState title="No Sport Profiles Added" description="Sports roles will appear once configured." />
          )}
        </div>

        {interestedSports.length > 0 && (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 sm:p-6">
            <h3 className="font-black text-white text-sm mb-3">Interested Multi-Sport Disciplines</h3>
            <div className="flex flex-wrap gap-2">
              {interestedSports.map((s) => (
                <span key={s} className="px-3 py-1 rounded-full bg-slate-950 border border-slate-700 text-xs font-bold text-cyan-300">
                  {s}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  if (activeTab === 'statistics') {
    const statRows = Object.entries(stats).filter(([k]) => k !== 'monthlyTrend');
    const verifiedLedgerEvents = matchHistory.filter((m) => m.isVerified).reduce((s, m) => s + (m.eventsRecorded || 0), 0);

    return (
      <div className="space-y-5">
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-black text-white text-base">{activeSport?.sport || 'Primary'} Career Statistics</h2>
              <p className="text-xs text-slate-400">
                Provenance tracking distinguishes official match records from live-logged and self-reported stats.
              </p>
            </div>
            <StatsProvenanceBadge
              statsVerified={isMetricVerified}
              recordedMatchCount={provenance.recordedMatchCount}
              verifiedMatchCount={provenance.verifiedMatchCount}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div className="bg-emerald-950/30 border border-emerald-500/30 rounded-xl p-3">
              <div className="font-black text-emerald-300 uppercase text-xs">Verified Match Ledger</div>
              <div className="text-lg font-black text-white mt-0.5">{provenance.verifiedMatchCount} matches</div>
              <div className="text-xs text-slate-400">{verifiedLedgerEvents} official verified events</div>
            </div>
            <div className="bg-blue-950/30 border border-blue-500/30 rounded-xl p-3">
              <div className="font-black text-blue-300 uppercase text-xs">All Live-Scored Records</div>
              <div className="text-lg font-black text-white mt-0.5">{provenance.recordedMatchCount} matches</div>
              <div className="text-xs text-slate-400">{provenance.totalEventsLogged} scorer-logged events</div>
            </div>
            <div className="bg-slate-950 border border-slate-800 rounded-xl p-3">
              <div className="font-black text-slate-400 uppercase text-xs">Profile Claim Status</div>
              <div className="text-lg font-black text-amber-300 mt-0.5">
                {isMetricVerified ? 'Verified Career' : 'Self-Reported'}
              </div>
              <div className="text-xs text-slate-400">Never fabricates unrecorded metrics</div>
            </div>
          </div>

          {statRows.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-xs sm:text-sm text-left">
                <thead className="bg-slate-950 text-slate-400 uppercase text-xs border-b border-slate-800">
                  <tr>
                    <th className="px-4 py-3">Metric</th>
                    <th className="px-4 py-3 text-right">Value</th>
                    <th className="px-4 py-3 text-right">Provenance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {statRows.map(([k, v]) => (
                    <tr key={k}>
                      <td className="px-4 py-3 font-bold text-slate-200 capitalize">{k.replace(/([A-Z])/g, ' $1')}</td>
                      <td className="px-4 py-3 text-right font-black text-emerald-400 tabular-nums">{String(v)}</td>
                      <td className="px-4 py-3 text-right">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-full text-xs font-black border ${
                            isMetricVerified
                              ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                              : 'bg-amber-500/15 text-amber-300 border-amber-500/35'
                          }`}
                        >
                          {isMetricVerified ? 'Verified Record' : 'Self-Reported'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState
              title="No Career Statistics Recorded"
              description="Statistics appear once scored matches or sport profile metrics are recorded."
            />
          )}
        </div>
      </div>
    );
  }

  if (activeTab === 'matches') {
    return (
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 sm:p-6 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-black text-white text-base">Linked Match History</h2>
          <span className="text-xs text-slate-400">
            {provenance.verifiedMatchCount} Verified • {matchHistory.length} Total Recorded
          </span>
        </div>
        {matchHistory.length > 0 ? (
          matchHistory.map((m) => (
            <Link
              key={m.id}
              to={`/matches/${m.id}`}
              className="block bg-slate-950 border border-slate-800 hover:border-slate-700 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors"
            >
              <div>
                <div className="flex flex-wrap items-center gap-2 mb-1">
                  <span className="text-xs font-bold text-emerald-400 uppercase">{m.sport} • {m.format}</span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-xs font-black border ${
                      m.isVerified
                        ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                        : 'bg-blue-500/15 text-blue-300 border-blue-500/35'
                    }`}
                  >
                    {m.isVerified ? 'VERIFIED OFFICIAL' : 'LIVE RECORDED'}
                  </span>
                </div>
                <div className="font-bold text-sm text-white">{m.title}</div>
                <div className="text-xs text-slate-400 mt-0.5">
                  {m.team1Name} ({m.team1ScoreDisplay}) vs {m.team2Name} ({m.team2ScoreDisplay})
                </div>
                <div className="text-xs text-slate-500 mt-0.5">
                  Events Logged: {m.eventsRecorded} {m.pointsOrRuns > 0 ? `• Scored Value: ${m.pointsOrRuns}` : ''}
                </div>
              </div>
              <div className="sm:text-right">
                <span className="text-xs font-black text-amber-400 block">{m.resultSummary || m.status}</span>
                <span className="text-xs text-blue-400 font-semibold">View Scorecard →</span>
              </div>
            </Link>
          ))
        ) : (
          <EmptyState title="No Match History Yet" description="Live matches where this athlete appears in the lineup or match events will display here." />
        )}
      </div>
    );
  }

  if (activeTab === 'tournaments') {
    const matchTournaments = Array.from(
      new Set(matchHistory.map((m) => m.tournamentName).filter(Boolean) as string[])
    ).filter((tn) => !tournaments.some((t) => t.title === tn));

    return (
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 sm:p-6 space-y-4">
        <h2 className="font-black text-white text-base">Tournament History &amp; Competitions</h2>
        {tournaments.length > 0 || matchTournaments.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {tournaments.map((t) => (
              <Link
                key={t.id}
                to={`/tournaments/${t.slug}`}
                className="bg-slate-950 border border-slate-800 hover:border-amber-500/40 rounded-2xl p-4 space-y-2 transition-colors"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 text-xs font-black uppercase">
                    {t.sport} • {t.status}
                  </span>
                  <span className="text-xs text-emerald-400 font-bold">{t.registrationStatus}</span>
                </div>
                <div className="font-black text-sm text-white">{t.title}</div>
                <div className="text-xs text-slate-400">
                  Entry: {t.entryName} ({t.category}) • {t.city}
                </div>
                <div className="text-xs text-slate-500">
                  {t.startDate} → {t.endDate}
                </div>
              </Link>
            ))}
            {matchTournaments.map((tn) => (
              <div key={tn} className="bg-slate-950 border border-slate-800 rounded-2xl p-4 space-y-1">
                <span className="text-xs font-black text-blue-300 uppercase">MATCH LINKED COMPETITION</span>
                <div className="font-black text-sm text-white">{tn}</div>
              </div>
            ))}
          </div>
        ) : (
          <EmptyState title="No Tournaments Recorded" description="Official tournament registrations and tournament matches will appear here." />
        )}
      </div>
    );
  }

  if (activeTab === 'achievements') {
    return (
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 sm:p-6 space-y-4">
        <h2 className="font-black text-white text-base">Achievement Vault &amp; Tiered Badges</h2>
        {achievements.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {achievements.map((ach) => (
              <div key={ach.id} className="bg-slate-950 border border-slate-800 rounded-2xl p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className={`px-2.5 py-0.5 rounded-full text-xs font-black border ${TIER_STYLES[ach.tier] || TIER_STYLES.GOLD}`}>
                    {ach.tier} TIER
                  </span>
                  <span className="text-xs text-slate-400 font-bold">{ach.category} • {ach.date}</span>
                </div>
                <h3 className="font-black text-sm text-white flex items-center gap-1.5">
                  <Trophy className="w-4 h-4 text-amber-400 shrink-0" /> {ach.title}
                </h3>
                <p className="text-xs text-emerald-400 font-semibold">{ach.event}</p>
                {ach.description && <p className="text-xs text-slate-400">{ach.description}</p>}
                <div className="text-xs text-slate-500 pt-1">
                  Source: {ach.sourceLabel} • Status: <strong className={ach.verificationStatus === 'VERIFIED' ? 'text-emerald-400' : 'text-amber-300'}>{ach.verificationStatus}</strong>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <EmptyState title="No Achievements Recorded" description="Competition awards and milestone honours will populate this vault." />
        )}
      </div>
    );
  }

  if (activeTab === 'trends') {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-6 bg-slate-900 border border-slate-800 rounded-2xl p-5 sm:p-6">
            <h2 className="font-black text-white text-base mb-1">Player DNA — Role-Aware Dimensions</h2>
            <p className="text-xs text-slate-400 mb-4">{dna?.calculationMethod || 'Computed from verified match events & sport metrics.'}</p>
            {dna?.available ? (
              <div className="space-y-2.5">
                {dna.dimensions.map((d: any) => (
                  <div key={d.key} className="bg-slate-950 border border-slate-800 rounded-xl p-3">
                    <div className="flex justify-between text-xs font-bold mb-1">
                      <span className="text-white">{d.label}</span>
                      <span className="text-emerald-400 tabular-nums">{d.score}/100 ({d.rawValue})</span>
                    </div>
                    <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
                      <div className="h-full bg-gradient-to-r from-blue-500 to-emerald-400" style={{ width: `${d.score}%` }} />
                    </div>
                    <p className="text-xs text-slate-400 mt-1">{d.explanation}</p>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-8 text-center text-xs text-slate-400 bg-slate-950 rounded-xl">
                {dna?.reason || 'Record scored matches to unlock Player DNA analysis.'}
              </div>
            )}
          </div>

          <div className="lg:col-span-6 space-y-6">
            {teamHistory.length > 0 && (
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 sm:p-6 space-y-3">
              <h3 className="font-black text-white text-sm flex items-center gap-2">
                <Clock className="w-4 h-4 text-amber-400" /> Team Membership &amp; Captaincy History ({teamHistory.length})
              </h3>
              <div className="space-y-2">
                {teamHistory.map((th) => (
                  <Link
                    key={th.id}
                    to={`/teams/${th.teamId}`}
                    className="bg-slate-950 border border-slate-800 hover:border-amber-500/40 rounded-xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <div className="font-black text-white flex items-center gap-1.5 flex-wrap">
                        <span>{th.teamName}</span>
                        <span className="text-xs text-cyan-400">({th.shortCode})</span>
                        {th.isCaptain && (
                          <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 text-xs font-black">CAPTAIN</span>
                        )}
                        {th.isViceCaptain && (
                          <span className="px-1.5 py-0.5 rounded bg-cyan-500/20 text-cyan-300 text-xs font-black">VC</span>
                        )}
                      </div>
                      <div className="text-xs text-slate-400 mt-0.5">
                        {th.sport} • {th.playerRole} • Joined {th.joinedAt ? new Date(th.joinedAt).toLocaleDateString() : 'Active'}
                        {th.leftAt ? ` → Departed ${new Date(th.leftAt).toLocaleDateString()}` : ''}
                      </div>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full text-xs font-black ${
                        th.isActive
                          ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                          : 'bg-slate-800 text-slate-400'
                      }`}
                    >
                      {th.isActive ? 'ACTIVE SQUAD' : 'FORMER TEAM'}
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          )}

          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 sm:p-6">
              <h2 className="font-black text-white text-base mb-3">Form &amp; Momentum Engine</h2>
              {formEngine?.available ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {formEngine.signals.map((sig: any) => (
                    <div key={sig.signal} className="bg-slate-950 border border-slate-800 rounded-xl p-3.5">
                      <div className="text-xs font-black uppercase text-blue-400">{sig.signal}</div>
                      <div className="text-sm font-black text-white mt-0.5">{sig.value}</div>
                      <div className="text-xs text-slate-400 mt-1">{sig.detail}</div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-400">Not enough match samples for form analysis yet.</p>
              )}
            </div>

            {trendData.length > 0 && (
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 sm:p-6">
                <h3 className="font-black text-white text-sm mb-3">Monthly Performance Trend</h3>
                <div className="h-52 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={trendData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                      <XAxis dataKey="month" stroke="#94a3b8" fontSize={11} />
                      <YAxis stroke="#94a3b8" fontSize={11} />
                      <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', color: '#fff', fontSize: 12 }} />
                      <Bar dataKey={Object.keys(trendData[0]).find((k) => k !== 'month') || 'runs'} fill="#10b981" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (activeTab === 'training') {
    return (
      <div className="space-y-5">
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-black text-white text-base flex items-center gap-2">
              <Dumbbell className="w-4 h-4 text-cyan-400" /> Enrolled Training Courses ({courses.length})
            </h2>
            <Link to="/courses" className="text-xs font-black text-emerald-400 hover:underline">
              Browse All Courses →
            </Link>
          </div>
          {courses.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {courses.map((ce) => (
                <Link
                  key={ce.id}
                  to={`/courses/${ce.courseId}`}
                  className="bg-slate-950 border border-slate-800 hover:border-cyan-500/40 rounded-2xl p-4 space-y-2 block"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2 py-0.5 rounded bg-cyan-500/15 text-cyan-300 text-xs font-black uppercase">
                      {ce.sport} • {ce.level}
                    </span>
                    <span
                      className={`text-xs font-black px-2 py-0.5 rounded ${
                        ce.status === 'COMPLETED'
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : 'bg-amber-500/20 text-amber-300'
                      }`}
                    >
                      {ce.status}
                    </span>
                  </div>
                  <div className="font-black text-sm text-white">{ce.title}</div>
                  <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
                    <div className="h-full bg-emerald-400 rounded-full" style={{ width: `${ce.progressPct || 0}%` }} />
                  </div>
                  <div className="text-xs text-slate-400 flex flex-wrap items-center justify-between gap-2">
                    <span>Progress: {ce.progressPct || 0}% • Attendance: {ce.attendanceCount || 0}/{ce.sessionsCount}</span>
                    <span className={ce.paymentStatus === 'PAID' ? 'text-emerald-400 font-bold' : 'text-amber-300 font-bold'}>
                      {ce.paymentStatus || 'PENDING'}
                    </span>
                  </div>
                  {ce.certificateCode && (
                    <div className="text-xs text-emerald-300 font-black">
                      Certificate: {ce.certificateCode}
                    </div>
                  )}
                </Link>
              ))}
            </div>
          ) : (
            <EmptyState
              title="No Training Courses Enrolled"
              description="Enrol in academy or coach-led courses from the Training Course Marketplace."
            />
          )}
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 sm:p-6 space-y-4">
          <h2 className="font-black text-white text-base flex items-center gap-2">
            <Dumbbell className="w-4 h-4 text-emerald-400" /> Assigned Training Plans &amp; Assessments
          </h2>
          {trainingRecords.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {trainingRecords.map((tr) => (
                <div key={tr.id} className="bg-slate-950 border border-slate-800 rounded-2xl p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 text-xs font-black uppercase">
                      {tr.sport} • {tr.level}
                    </span>
                    <span className="text-xs font-black text-amber-300">{tr.status}</span>
                  </div>
                  <div className="font-black text-sm text-white">{tr.title}</div>
                  {tr.objective && <p className="text-xs text-slate-400">{tr.objective}</p>}
                  <div className="text-xs text-slate-500">
                    Duration: {tr.durationWeeks} wk(s){tr.coachName ? ` • Coach: ${tr.coachName}` : ''}
                    {tr.dueDate ? ` • Due: ${tr.dueDate}` : ''}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState
              title="No Assigned Training Plans"
              description="Training plans and conditioning modules assigned by a verified coach or academy will appear here."
            />
          )}
        </div>

        {assessments.length > 0 && (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 sm:p-6 space-y-3">
            <h3 className="font-black text-white text-sm flex items-center gap-2">
              <ClipboardCheck className="w-4 h-4 text-blue-400" /> Coach Skill Assessments
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {assessments.map((as) => (
                <div key={as.id} className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-black text-blue-300 uppercase">{as.sport}</span>
                    <span className="text-slate-500">{as.assessedAt}</span>
                  </div>
                  <div className="font-black text-xs text-white">{as.assessmentTitle}</div>
                  {as.coachName && <div className="text-xs text-slate-400">Assessor: {as.coachName}</div>}
                  {Array.isArray(as.metrics) && as.metrics.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {as.metrics.slice(0, 4).map((m: any, i: number) => (
                        <span key={i} className="px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-xs text-slate-200">
                          {m.label || m.metric}: <strong>{m.score ?? m.value}</strong>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  if (activeTab === 'coaches') {
    return (
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 sm:p-6 space-y-4">
        <h2 className="font-black text-white text-base flex items-center gap-2">
          <UserCheck className="w-4 h-4 text-emerald-400" /> Coach Relationships &amp; Mentors
        </h2>
        {coachRelationships.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {coachRelationships.map((cr) => (
              <div key={cr.id} className="bg-slate-950 border border-slate-800 rounded-2xl p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-black text-sm text-white flex items-center gap-1.5">
                    {cr.coachName}
                    {cr.isVerified && <ShieldCheck className="w-4 h-4 text-emerald-400" />}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-blue-500/15 text-blue-300 text-xs font-black">
                    {cr.status}
                  </span>
                </div>
                <div className="text-xs text-emerald-400 font-bold">
                  {cr.sport} • {cr.specialisation}
                </div>
                <div className="text-xs text-slate-400 flex items-center gap-1">
                  <MapPin className="w-3 h-3" /> {cr.city} • Rating {cr.rating}
                </div>
                {cr.goalsSummary && <p className="text-xs text-slate-300 pt-1">Focus: {cr.goalsSummary}</p>}
              </div>
            ))}
          </div>
        ) : athlete.coachName ? (
          <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4">
            <div className="text-xs font-black text-slate-500 uppercase">Primary Declared Coach</div>
            <div className="text-sm font-black text-white mt-1">{athlete.coachName}</div>
          </div>
        ) : (
          <EmptyState
            title="No Coach Relationships Linked"
            description="Accepted coaching invitations and mentorship links appear here."
          />
        )}
      </div>
    );
  }

  if (activeTab === 'academy') {
    return (
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 sm:p-6 space-y-4">
        <h2 className="font-black text-white text-base flex items-center gap-2">
          <Building2 className="w-4 h-4 text-cyan-400" /> Affiliated Academies
        </h2>
        {academies.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {academies.map((ac) => (
              <div key={ac.id} className="bg-slate-950 border border-slate-800 rounded-2xl p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-black text-sm text-white">{ac.name}</span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-xs font-black border ${
                      ac.verificationStatus === 'APPROVED'
                        ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                        : 'bg-slate-800 text-slate-400 border-slate-700'
                    }`}
                  >
                    {ac.verificationStatus === 'APPROVED' ? 'VERIFIED ACADEMY' : ac.verificationStatus}
                  </span>
                </div>
                {ac.tagline && <p className="text-xs text-slate-400">{ac.tagline}</p>}
                <div className="text-xs text-slate-300 flex flex-wrap gap-2">
                  <span>{ac.city}</span>
                  {ac.studentSport && <span>• Program: {ac.studentSport}</span>}
                  {ac.skillLevel && <span>• Level: {ac.skillLevel}</span>}
                  {ac.admissionDate && <span>• Joined: {ac.admissionDate}</span>}
                </div>
                {ac.slug && (
                  <Link to={`/academies/${ac.slug}`} className="inline-block text-xs font-black text-emerald-400 hover:underline pt-1">
                    Visit Academy Profile →
                  </Link>
                )}
              </div>
            ))}
          </div>
        ) : (
          <EmptyState
            title="No Academy Affiliation Linked"
            description="Confirmed academy enrolments and primary training academies appear here."
          />
        )}
      </div>
    );
  }

  if (activeTab === 'media') {
    const filteredMedia =
      mediaFilter === 'ALL'
        ? mediaMoments
        : mediaMoments.filter((m) => String(m.momentType || '').toUpperCase().includes(mediaFilter));
    return (
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-black text-white text-base flex items-center gap-2">
            <Video className="w-4 h-4 text-emerald-400" /> Videos, Highlights &amp; Moment Collection
          </h2>
          <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
            {(['ALL', 'HIGHLIGHT', 'VIDEO', 'PHOTO'] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setMediaFilter(f)}
                className={`px-3 py-1 rounded-lg text-xs font-black border ${
                  mediaFilter === f
                    ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                    : 'bg-slate-950 text-slate-400 border-slate-800'
                }`}
              >
                {f}
              </button>
            ))}
          </div>
        </div>
        {filteredMedia.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredMedia.map((m) => (
              <div key={m.id} className="bg-slate-950 border border-slate-800 rounded-2xl overflow-hidden">
                <img
                  src={m.url}
                  loading="lazy"
                  decoding="async"
                  alt={m.title}
                  onError={(e) => {
                    (e.currentTarget as HTMLImageElement).src =
                      'https://images.unsplash.com/photo-1540747913346-19e32dc3e97e?auto=format&fit=crop&w=600&q=80';
                  }}
                  className="w-full h-44 object-cover"
                />
                <div className="p-4">
                  <span className="text-xs font-black uppercase px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-400">
                    {m.momentType}
                  </span>
                  <h3 className="font-bold text-sm text-white mt-2">{m.title}</h3>
                  {m.competitionTag && <p className="text-xs text-slate-400 mt-0.5">{m.competitionTag}</p>}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <EmptyState title="No Highlights Yet" description="Approved videos, action clips, and match highlights appear here." />
        )}
      </div>
    );
  }

  // activeTab === 'certificates'
  const verifiedAwards = achievements.filter((a) => a.verificationStatus === 'VERIFIED');
  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 sm:p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-black text-white text-base flex items-center gap-2">
            <Medal className="w-4 h-4 text-amber-400" /> Official Certificates &amp; Identity Credentials
          </h2>
          <p className="text-xs text-slate-400">
            Digital athlete pass, verified competition awards, and official academy credentials.
          </p>
        </div>
        {onOpenQrPass && (
          <button
            type="button"
            onClick={onOpenQrPass}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs inline-flex items-center gap-1.5"
          >
            <QrCode className="w-4 h-4" /> Open QR Athlete Card
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
        <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4 space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-black text-white">Sports Ghuru Identity Card</span>
            <span
              className={`px-2 py-0.5 rounded-full text-xs font-black border ${
                athlete.identityVerified
                  ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                  : 'bg-slate-800 text-slate-400 border-slate-700'
              }`}
            >
              {athlete.identityVerified ? 'IDENTITY VERIFIED' : 'STANDARD PASS'}
            </span>
          </div>
          <div className="text-slate-400">
            Athlete ID: <strong className="text-white">{athlete.athleteCode || athlete.id}</strong>
          </div>
          <div className="text-slate-400">
            Verified Matches Completed: <strong className="text-emerald-400">{provenance.verifiedMatchCount}</strong>
          </div>
        </div>

        {academies.filter((ac) => ac.admissionDate).map((ac) => (
          <div key={`cert-${ac.id}`} className="bg-slate-950 border border-emerald-500/30 rounded-2xl p-4 space-y-1.5">
            <div className="text-xs font-black text-emerald-400 uppercase">Academy Enrolment Credential</div>
            <div className="font-black text-sm text-white">{ac.name}</div>
            <div className="text-slate-400">
              {ac.studentSport || 'Sports Program'} • Admitted {ac.admissionDate}
            </div>
          </div>
        ))}

        {verifiedAwards.map((aw) => (
          <div key={`cert-aw-${aw.id}`} className="bg-slate-950 border border-amber-500/30 rounded-2xl p-4 space-y-1.5">
            <div className="text-xs font-black text-amber-300 uppercase">Verified Award Certificate</div>
            <div className="font-black text-sm text-white">{aw.title}</div>
            <div className="text-slate-400">{aw.event} • {aw.date}</div>
          </div>
        ))}

        {courses.filter((ce) => ce.certificateCode).map((ce) => (
          <div key={`cert-ce-${ce.id}`} className="bg-slate-950 border border-cyan-500/30 rounded-2xl p-4 space-y-1.5">
            <div className="text-xs font-black text-cyan-300 uppercase">Verified Course Completion Certificate</div>
            <div className="font-black text-sm text-white">{ce.title}</div>
            <div className="text-slate-300">
              {ce.sport} • Code: <strong className="text-emerald-300">{ce.certificateCode}</strong>
            </div>
            {ce.completedAt && (
              <div className="text-xs text-slate-400">
                Completed {new Date(ce.completedAt).toLocaleDateString()}
              </div>
            )}
          </div>
        ))}
      </div>

      {verifiedAwards.length === 0 && academies.filter((ac) => ac.admissionDate).length === 0 && (
        <p className="text-xs text-slate-400 flex items-center gap-1.5">
          <Clock className="w-3.5 h-3.5 text-slate-500" /> Complete verified tournaments or official academy enrolments to earn verified certificates.
        </p>
      )}
    </div>
  );
};
