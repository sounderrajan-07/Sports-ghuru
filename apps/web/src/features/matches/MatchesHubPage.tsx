import React, { useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../../lib/api.js';
import { useAuth } from '../../context/AuthContext.js';
import {
  Radio,
  Plus,
  Users,
  Trophy,
  MapPin,
  Calendar,
  Play,
  ShieldCheck,
  ChevronRight,
} from 'lucide-react';
import { SCORING_SPORTS } from '@sports-ghuru/shared';
import { CreateTeamStudioModal } from '../../components/matches/CreateTeamStudioModal.js';
import { CreateMatchStudioModal } from '../../components/matches/CreateMatchStudioModal.js';
import { getProfileTheme } from '../../components/athletes/AthleteTradingCard.js';
import { canScoreMatch } from '../../lib/matchAccess.js';

export const MatchesHubPage: React.FC = () => {
  const { user, isAuthenticated } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const [matches, setMatches] = useState<any[]>([]);
  const [teams, setTeams] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedSport, setSelectedSport] = useState('ALL');
  const [selectedStatus, setSelectedStatus] = useState('ALL');
  const [activeTab, setActiveTab] = useState<'matches' | 'teams'>(() =>
    searchParams.get('tab') === 'teams' ? 'teams' : 'matches'
  );

  const [showCreateMatch, setShowCreateMatch] = useState(false);
  const [showCreateTeam, setShowCreateTeam] = useState(false);
  const [createTeamSport, setCreateTeamSport] = useState<string | undefined>(undefined);

  useEffect(() => {
    const tab = searchParams.get('tab');
    const create = searchParams.get('create');
    if (tab === 'teams') setActiveTab('teams');
    else if (tab === 'matches') setActiveTab('matches');
    if (create === 'match' && isAuthenticated) {
      setShowCreateMatch(true);
      searchParams.delete('create');
      setSearchParams(searchParams, { replace: true });
    } else if (create === 'team' && isAuthenticated) {
      setCreateTeamSport(searchParams.get('sport') || undefined);
      setShowCreateTeam(true);
      setActiveTab('teams');
      searchParams.delete('create');
      setSearchParams(searchParams, { replace: true });
    }
  }, [searchParams, isAuthenticated]);

  const loadData = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (selectedSport !== 'ALL') params.set('sport', selectedSport);
      if (selectedStatus !== 'ALL') params.set('status', selectedStatus);
      const [mRes, tRes] = await Promise.all([
        api.get(`/matches?${params.toString()}`),
        api.get(`/matches/teams${selectedSport !== 'ALL' ? `?sport=${selectedSport}` : ''}`),
      ]);
      if (mRes.data.success) setMatches(mRes.data.data || []);
      if (tRes.data.success) setTeams(tRes.data.data || []);
    } catch (err) {
      console.error('Failed to load matches/teams', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [selectedSport, selectedStatus]);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 pb-20">
      <section className="bg-gradient-to-b from-slate-900 to-slate-950 border-b border-slate-800 py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <div className="inline-flex items-center gap-2 text-emerald-400 text-xs font-black uppercase tracking-widest mb-2">
              <Radio className="w-4 h-4 text-red-500" />
              <span>MULTI-SPORT MATCH SCORING ENGINE</span>
            </div>
            <h1 className="text-3xl sm:text-5xl font-black text-white tracking-tight">
              Match Center, Teams & Live Scoring
            </h1>
            <p className="mt-2 text-slate-400 text-sm sm:text-base max-w-2xl">
              Create teams, schedule Cricket, Football, Badminton, Basketball, Volleyball, Tennis & Kabaddi matches, and score live ball-by-ball or event-by-event.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            {isAuthenticated ? (
              <>
                <button
                  onClick={() => { setCreateTeamSport(selectedSport !== 'ALL' ? selectedSport : undefined); setShowCreateTeam(true); }}
                  className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs rounded-xl border border-slate-700 flex items-center gap-1.5"
                >
                  <Users className="w-4 h-4 text-blue-400" /> Create Team
                </button>
                <button
                  onClick={() => setShowCreateMatch(true)}
                  className="px-5 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs rounded-xl shadow-lg shadow-emerald-500/20 flex items-center gap-1.5"
                >
                  <Plus className="w-4 h-4" /> Create & Score Match
                </button>
              </>
            ) : (
              <Link
                to="/login"
                className="px-5 py-2.5 bg-emerald-500 text-slate-950 font-black text-xs rounded-xl"
              >
                Log In to Create / Score Matches
              </Link>
            )}
          </div>
        </div>

        {/* Tabs + Sport Filters */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setActiveTab('matches')}
              className={`px-4 py-2 rounded-xl text-xs font-black ${activeTab === 'matches' ? 'bg-blue-600 text-white' : 'bg-slate-900 text-slate-400 border border-slate-800'}`}
            >
              Matches ({matches.length})
            </button>
            <button
              onClick={() => setActiveTab('teams')}
              className={`px-4 py-2 rounded-xl text-xs font-black ${activeTab === 'teams' ? 'bg-blue-600 text-white' : 'bg-slate-900 text-slate-400 border border-slate-800'}`}
            >
              Teams ({teams.length})
            </button>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {['ALL', ...SCORING_SPORTS].map((sp) => (
              <button
                key={sp}
                onClick={() => setSelectedSport(sp)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap ${
                  selectedSport === sp
                    ? 'bg-emerald-500 text-slate-950'
                    : 'bg-slate-900 text-slate-400 border border-slate-800 hover:text-white'
                }`}
              >
                {sp === 'ALL' ? 'All Sports' : sp}
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-8">
        {activeTab === 'matches' && (
          <>
            <div className="flex items-center gap-2 mb-6 overflow-x-auto no-scrollbar">
              {['ALL', 'LIVE', 'SCHEDULED', 'DRAFT', 'PAUSED', 'COMPLETED'].map((st) => (
                <button
                  key={st}
                  onClick={() => setSelectedStatus(st)}
                  className={`px-3 py-1 rounded-full text-xs font-bold ${
                    selectedStatus === st
                      ? 'bg-slate-100 text-slate-950'
                      : 'bg-slate-900 text-slate-400 border border-slate-800'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>

            {loading ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {[1, 2].map((i) => (
                  <div key={i} className="h-56 bg-slate-900 animate-pulse rounded-2xl border border-slate-800" />
                ))}
              </div>
            ) : matches.length === 0 ? (
              <div className="text-center py-16 bg-slate-900/50 border border-slate-800 rounded-2xl text-slate-400 text-sm">
                No matches found for this filter.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {matches.map((m) => (
                  <div
                    key={m.id}
                    className={`bg-slate-900 border rounded-3xl p-6 flex flex-col justify-between ${
                      m.status === 'LIVE' ? 'border-red-500/50' : 'border-slate-800'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-3">
                        <div className="flex items-center gap-2">
                          <span className="px-2 py-0.5 rounded bg-slate-800 text-emerald-400 text-xs font-black uppercase">
                            {m.sport} • {m.format}
                          </span>
                          {m.isVerified && (
                            <span className="inline-flex items-center gap-1 text-xs font-bold text-blue-400">
                              <ShieldCheck className="w-3.5 h-3.5" /> Verified
                            </span>
                          )}
                        </div>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-xs font-black uppercase ${
                            m.status === 'LIVE'
                              ? 'bg-red-600 text-white animate-pulse'
                              : m.status === 'COMPLETED'
                              ? 'bg-emerald-500/20 text-emerald-400'
                              : 'bg-slate-800 text-amber-400'
                          }`}
                        >
                          {m.status}
                        </span>
                      </div>

                      <h3 className="font-black text-base text-white">{m.title}</h3>
                      <p className="text-xs text-slate-400 mt-1 flex items-center gap-2">
                        <MapPin className="w-3.5 h-3.5" /> {m.venue}, {m.city}
                      </p>

                      <div className="mt-4 space-y-2 bg-slate-950 rounded-2xl p-4 border border-slate-800">
                        <div className="flex items-center justify-between text-sm font-bold">
                          <span className="text-white">{m.team1Name}</span>
                          <span className="text-emerald-400 font-black">{m.team1ScoreDisplay}</span>
                        </div>
                        <div className="flex items-center justify-between text-sm font-bold">
                          <span className="text-slate-300">{m.team2Name}</span>
                          <span className="text-amber-400 font-black">{m.team2ScoreDisplay}</span>
                        </div>
                        {m.resultSummary && (
                          <div className="pt-2 border-t border-slate-800 text-xs text-blue-400 font-semibold">
                            {m.resultSummary}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="mt-5 grid grid-cols-2 gap-3">
                      <Link
                        to={`/matches/${m.id}`}
                        className="py-2.5 text-center bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs rounded-xl flex items-center justify-center gap-1"
                      >
                        Full Scorecard <ChevronRight className="w-3.5 h-3.5" />
                      </Link>
                      {canScoreMatch(m, user) ? (
                        <Link
                          to={`/matches/${m.id}/score`}
                          className="py-2.5 text-center bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs rounded-xl flex items-center justify-center gap-1"
                        >
                          <Play className="w-3.5 h-3.5" /> Live Scorer
                        </Link>
                      ) : (
                        <span
                          className="py-2.5 text-center bg-slate-900 border border-slate-800 text-slate-400 font-bold text-xs rounded-xl flex items-center justify-center gap-1"
                          title="Only the match creator or an assigned scorer can score this match"
                        >
                          <ShieldCheck className="w-3.5 h-3.5" /> Spectator
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {activeTab === 'teams' && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {teams.map((t) => {
              const theme = getProfileTheme(t.themeColor);
              const detailsObj = t.sportDetails && typeof t.sportDetails === 'object' ? (t.sportDetails as Record<string, any>) : {};
              const tacticalBadges: string[] = Array.isArray(detailsObj.summaryChips)
                ? detailsObj.summaryChips.filter(Boolean).slice(0, 4)
                : Object.entries(detailsObj)
                    .filter(([, v]) => typeof v === 'string' || typeof v === 'number')
                    .map(([, v]) => String(v))
                    .slice(0, 3);
                  return (
                <Link
                  key={t.id}
                  to={`/teams/${t.id}`}
                  style={{
                    background: theme.cardCss,
                    borderColor: `${theme.borderHex}80`,
                  }}
                  className="block relative overflow-hidden rounded-2xl border p-5 transition-all hover:scale-[1.01] hover:border-blue-400"
                >
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-12 h-12 rounded-xl bg-slate-950/70 border border-white/10 overflow-hidden flex items-center justify-center shrink-0">
                        {t.logoUrl ? (
                          <img src={t.logoUrl} alt={t.name} className="w-full h-full object-cover" loading="lazy" decoding="async" />
                        ) : (
                          <span className="text-sm font-black text-white">{t.shortCode || t.name?.slice(0, 3).toUpperCase()}</span>
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className={`px-2 py-0.5 rounded text-xs font-black uppercase ${theme.pill}`}>{t.sport}</span>
                          <span className="text-xs font-black text-slate-300 tracking-wider">{t.shortCode}</span>
                        </div>
                        <h3 className="font-black text-lg text-white truncate mt-0.5">{t.name}</h3>
                      </div>
                    </div>
                  </div>

                  {t.motto && (
                    <p className="text-xs italic text-slate-300/90 mb-2 line-clamp-1">&ldquo;{t.motto}&rdquo;</p>
                  )}

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-300">
                    {t.captainName && <span className="text-blue-300 font-bold">C: {t.captainName}</span>}
                    <span>{t.homeGround ? `${t.homeGround}, ` : ''}{t.city}</span>
                    <span>• {t.roster?.length || 0} Players</span>
                  </div>

                  {tacticalBadges.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {tacticalBadges.map((badgeText, bIdx) => (
                        <span
                          key={bIdx}
                          className="text-xs px-2 py-0.5 rounded-md bg-slate-950/70 text-slate-200 border border-white/10"
                        >
                          {badgeText}
                        </span>
                      ))}
                    </div>
                  )}

                  {t.roster?.length > 0 && (
                    <div className="mt-3 pt-3 border-t border-white/10 flex flex-wrap gap-1.5">
                      {t.roster.slice(0, 6).map((r: any, idx: number) => (
                        <span key={idx} className="text-xs px-2 py-0.5 rounded bg-slate-950/80 text-slate-300 border border-slate-800">
                          {r.jerseyNumber ? `#${r.jerseyNumber} ` : ''}{r.playerName}
                        </span>
                      ))}
                      {t.roster.length > 6 && (
                        <span className="text-xs px-2 py-0.5 rounded bg-slate-950/80 text-slate-400 border border-slate-800">
                          +{t.roster.length - 6} more
                        </span>
                      )}
                    </div>
                  )}
                  <div className="mt-3 pt-2.5 border-t border-white/10 text-xs font-black text-cyan-300 flex items-center justify-between">
                    <span>Open Team Clubhouse &amp; Roster</span>
                    <ChevronRight className="w-4 h-4" />
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>

      {/* Host & Schedule Match Studio Modal */}
      <CreateMatchStudioModal
        isOpen={showCreateMatch}
        onClose={() => setShowCreateMatch(false)}
        onCreated={loadData}
        onOpenCreateTeam={(sport) => { setCreateTeamSport(sport); setShowCreateTeam(true); }}
        teams={teams}
      />

      {/* Create Team Franchise Studio Modal */}
      <CreateTeamStudioModal
        isOpen={showCreateTeam}
        initialSport={createTeamSport}
        onClose={() => setShowCreateTeam(false)}
        onCreated={loadData}
      />
    </div>
  );
};
