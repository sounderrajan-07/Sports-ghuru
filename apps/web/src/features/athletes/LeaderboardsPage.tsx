import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../lib/api.js';
import { Trophy, Award, ShieldCheck, Crown, MapPin, ChevronRight, Info, ShieldAlert } from 'lucide-react';
import { SCORING_SPORTS } from '@sports-ghuru/shared';
import { EmptyState } from '../../components/ui/States.js';

export const LeaderboardsPage: React.FC = () => {
  const [sport, setSport] = useState('ALL');
  const [gender, setGender] = useState('ALL');
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [playerOfTheWeek, setPlayerOfTheWeek] = useState<any | null>(null);
  const [leaders, setLeaders] = useState<any[]>([]);
  const [methodology, setMethodology] = useState<{ formula: string; verifiedCount: number; totalRanked: number } | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (sport !== 'ALL') params.set('sport', sport);
        if (gender !== 'ALL') params.set('gender', gender);
        if (verifiedOnly) params.set('verifiedOnly', 'true');
        const res = await api.get(`/athletes/leaderboard?${params.toString()}`);
        if (res.data.success) {
          setPlayerOfTheWeek(res.data.data?.playerOfTheWeek || null);
          setLeaders(res.data.data?.leaders || []);
          setMethodology(res.data.data?.methodology || null);
        }
      } catch (err) {
        console.error('Failed to load leaderboards', err);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [sport, gender, verifiedOnly]);

  const formatHighlight = (a: any) => {
    const st = a.primaryStats || {};
    if (st.runs !== undefined) return `${st.runs} runs • ${st.wickets || 0} wkts`;
    if (st.wins !== undefined) return `${st.wins} wins (${st.winPercentage || 0}%)`;
    if (st.goals !== undefined) return `${st.goals} goals • ${st.assists || 0} assists`;
    if (st.raidPoints !== undefined) return `${st.raidPoints} raid pts`;
    return `Index ${a.scoreMetric}`;
  };

  return (
    <div className="min-h-screen bg-brand-midnight text-slate-100 pb-24">
      <section className="bg-gradient-to-b from-slate-900 to-[#060B19] border-b border-slate-800 py-8 sm:py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-2 text-amber-400 text-xs font-black uppercase tracking-widest mb-2">
                <Trophy className="w-4 h-4" />
                <span>SPORTS GHURU OFFICIAL LEADERBOARDS</span>
              </div>
              <h1 className="text-2xl sm:text-4xl lg:text-5xl font-black text-white tracking-tight">
                Chennai &amp; Tamil Nadu Top Performers
              </h1>
              <p className="mt-2 text-slate-400 text-sm max-w-2xl">
                Transparent athlete rankings, milestone badges, and provenance indicators across all seven sports.
              </p>
            </div>
            <div className="flex flex-wrap gap-2 self-start">
              <Link
                to="/detailed-leaderboards"
                className="touch-target min-h-[42px] px-4 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 rounded-xl text-xs font-black inline-flex items-center"
              >
                Detailed Sport Leaderboards
              </Link>
              <Link
                to="/team-leaderboard"
                className="touch-target min-h-[42px] px-4 py-2.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-xl text-xs font-bold text-white inline-flex items-center"
              >
                Team Leaderboard
              </Link>
              <Link
                to="/athletes"
                className="touch-target min-h-[42px] px-4 py-2.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-xl text-xs font-bold text-white inline-flex items-center"
              >
                Browse All Athletes →
              </Link>
            </div>
          </div>

          <div className="mt-6 flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
            {['ALL', ...SCORING_SPORTS].map((sp) => (
              <button
                key={sp}
                onClick={() => setSport(sp)}
                className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 ${
                  sport === sp ? 'bg-emerald-500 text-slate-950' : 'bg-slate-900 text-slate-400 border border-slate-800'
                }`}
              >
                {sp === 'ALL' ? 'All Sports' : sp}
              </button>
            ))}
            <button
              onClick={() => setVerifiedOnly((v) => !v)}
              className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-black border whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 ${
                verifiedOnly
                  ? 'bg-blue-600 text-white border-blue-500'
                  : 'bg-slate-900 text-blue-300 border-slate-700'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" /> Verified Only
            </button>
            <button
              onClick={() => setGender(gender === 'Female' ? 'ALL' : 'Female')}
              className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-black border whitespace-nowrap shrink-0 ${
                gender === 'Female'
                  ? 'bg-pink-600 text-white border-pink-500'
                  : 'bg-pink-950/40 text-pink-300 border-pink-700/40'
              }`}
            >
              Women &amp; Girls Leaders
            </button>
          </div>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-6 space-y-6">
        {/* Transparent Ranking Methodology Strip */}
        {methodology && (
          <div className="bg-slate-900/90 border border-slate-800 rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 text-slate-300">
              <Info className="w-4 h-4 text-cyan-400 shrink-0" />
              <span>
                <strong className="text-white">Ranking Index:</strong> {methodology.formula}
              </span>
            </div>
            <div className="text-xs font-bold text-slate-400">
              <span className="text-emerald-400">{methodology.verifiedCount} Verified</span> / {methodology.totalRanked} Ranked Athletes
            </div>
          </div>
        )}

        {/* Player of the Week Spotlight */}
        {!loading && playerOfTheWeek && (
          <div className="bg-gradient-to-r from-amber-950/50 via-slate-900 to-emerald-950/40 border border-amber-500/40 rounded-3xl p-5 sm:p-7 flex flex-col md:flex-row md:items-center justify-between gap-6 shadow-2xl">
            <div className="flex items-center gap-4">
              <div className="relative shrink-0">
                <img
                  src={playerOfTheWeek.photoUrl || 'https://images.unsplash.com/photo-1531415074968-036ba1b575da?auto=format&fit=crop&w=200&q=80'}
                  alt={playerOfTheWeek.displayName}
                  className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl object-cover border-2 border-amber-400" loading="lazy" decoding="async" />
                <span className="absolute -top-2 -right-2 bg-amber-400 text-slate-950 p-1.5 rounded-full shadow-lg">
                  <Crown className="w-4 h-4" />
                </span>
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-black uppercase tracking-widest text-amber-400">
                    PLAYER OF THE WEEK
                  </span>
                  {playerOfTheWeek.isVerified ? (
                    <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/40 text-xs font-black">
                      VERIFIED
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/40 text-xs font-black">
                      SELF-REPORTED
                    </span>
                  )}
                </div>
                <h2 className="text-xl sm:text-2xl font-black text-white mt-0.5">{playerOfTheWeek.displayName}</h2>
                <p className="text-xs text-slate-300 flex items-center gap-1.5 mt-0.5">
                  <span>{playerOfTheWeek.primarySport}</span>
                  <span>•</span>
                  <MapPin className="w-3 h-3" /> {playerOfTheWeek.locality || playerOfTheWeek.city}
                </p>
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {(playerOfTheWeek.badges || []).map((b: string) => (
                    <span key={b} className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30 text-xs font-bold">
                      {b}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <Link
              to={`/athletes/${playerOfTheWeek.shareSlug}`}
              className="min-h-[42px] px-5 py-3 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs rounded-xl flex items-center gap-1.5 self-start md:self-center"
            >
              View Profile <ChevronRight className="w-4 h-4" />
            </Link>
          </div>
        )}

        {loading ? (
          <div className="h-48 bg-slate-900 animate-pulse rounded-2xl border border-slate-800" />
        ) : leaders.length === 0 ? (
          <EmptyState
            title="No Athletes Ranked for Selected Filter"
            description="Try removing the Verified Only or Sport filter to see additional ranked competitors."
          />
        ) : (
          <>
            {/* Mobile Compact Cards */}
            <div className="grid grid-cols-1 gap-3 md:hidden">
              {leaders.map((a, idx) => (
                <Link
                  key={a.id}
                  to={`/athletes/${a.shareSlug}`}
                  className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="text-lg font-black w-8 text-center shrink-0">
                      {idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `#${idx + 1}`}
                    </span>
                    <div className="min-w-0">
                      <div className="font-bold text-white text-sm flex items-center gap-1.5 truncate">
                        <span className="truncate">{a.displayName}</span>
                        {a.isVerified ? (
                          <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        ) : (
                          <ShieldAlert className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                        )}
                      </div>
                      <div className="text-xs text-slate-400 truncate">
                        {a.primarySport} • {a.locality || a.city}
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-xs font-black text-emerald-400">{formatHighlight(a)}</div>
                    <div className="text-xs text-slate-500">Index {a.scoreMetric}</div>
                  </div>
                </Link>
              ))}
            </div>

            {/* Desktop Leaderboard Table */}
            <div className="hidden md:block bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-950 border-b border-slate-800 text-slate-400 uppercase">
                    <tr>
                      <th className="px-4 py-3">Rank</th>
                      <th className="px-4 py-3">Athlete</th>
                      <th className="px-4 py-3">Sport</th>
                      <th className="px-4 py-3">Data Status</th>
                      <th className="px-4 py-3">Badges</th>
                      <th className="px-4 py-3 text-right">Matches</th>
                      <th className="px-4 py-3 text-right">Key Highlight</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800">
                    {leaders.map((a, idx) => {
                      const st = a.primaryStats || {};
                      return (
                        <tr key={a.id} className="hover:bg-slate-950/60">
                          <td className="px-4 py-3.5 font-black text-base">
                            {idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `#${idx + 1}`}
                          </td>
                          <td className="px-4 py-3.5">
                            <Link to={`/athletes/${a.shareSlug}`} className="font-bold text-white hover:text-emerald-400 flex items-center gap-1.5">
                              {a.displayName}
                              {a.isVerified && <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />}
                            </Link>
                            <div className="text-xs text-slate-400">{a.locality || a.city}</div>
                          </td>
                          <td className="px-4 py-3.5 text-blue-300 font-bold">{a.primarySport}</td>
                          <td className="px-4 py-3.5">
                            <span
                              className={`px-2 py-0.5 rounded-full text-xs font-black border ${
                                a.isVerified
                                  ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                                  : 'bg-amber-500/15 text-amber-300 border-amber-500/35'
                              }`}
                            >
                              {a.isVerified ? 'VERIFIED' : 'SELF-REPORTED'}
                            </span>
                          </td>
                          <td className="px-4 py-3.5">
                            <div className="flex flex-wrap gap-1">
                              {(a.badges || []).slice(0, 2).map((b: string) => (
                                <span key={b} className="px-2 py-0.5 rounded bg-slate-800 text-amber-300 text-xs font-bold inline-flex items-center gap-1">
                                  <Award className="w-3 h-3" /> {b}
                                </span>
                              ))}
                            </div>
                          </td>
                          <td className="px-4 py-3.5 text-right font-bold text-white">{st.matches || 0}</td>
                          <td className="px-4 py-3.5 text-right font-black text-emerald-400">{formatHighlight(a)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </section>
    </div>
  );
};
