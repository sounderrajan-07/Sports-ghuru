import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../lib/api.js';
import { Trophy, Award, ShieldCheck, Crown, MapPin, ChevronRight } from 'lucide-react';
import { SCORING_SPORTS } from '@sports-ghuru/shared';

export const LeaderboardsPage: React.FC = () => {
  const [sport, setSport] = useState('ALL');
  const [gender, setGender] = useState('ALL');
  const [playerOfTheWeek, setPlayerOfTheWeek] = useState<any | null>(null);
  const [leaders, setLeaders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (sport !== 'ALL') params.set('sport', sport);
        if (gender !== 'ALL') params.set('gender', gender);
        const res = await api.get(`/athletes/leaderboard?${params.toString()}`);
        if (res.data.success) {
          setPlayerOfTheWeek(res.data.data?.playerOfTheWeek || null);
          setLeaders(res.data.data?.leaders || []);
        }
      } catch (err) {
        console.error('Failed to load leaderboards', err);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [sport, gender]);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 pb-20">
      <section className="bg-gradient-to-b from-slate-900 to-slate-950 border-b border-slate-800 py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-2 text-amber-400 text-xs font-black uppercase tracking-widest mb-2">
                <Trophy className="w-4 h-4" />
                <span>SPORTS GHURU OFFICIAL LEADERBOARDS</span>
              </div>
              <h1 className="text-3xl sm:text-5xl font-black text-white tracking-tight">
                Chennai & Tamil Nadu Top Performers
              </h1>
              <p className="mt-2 text-slate-400 text-sm max-w-2xl">
                Rankings, milestone badges, and Player of the Week spotlight powered by verified match statistics.
              </p>
            </div>
            <Link
              to="/athletes"
              className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-xl text-xs font-bold text-white self-start"
            >
              Browse All Athletes →
            </Link>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-2">
            {['ALL', ...SCORING_SPORTS].map((sp) => (
              <button
                key={sp}
                onClick={() => setSport(sp)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold ${
                  sport === sp ? 'bg-emerald-500 text-slate-950' : 'bg-slate-900 text-slate-400 border border-slate-800'
                }`}
              >
                {sp === 'ALL' ? 'All Sports' : sp}
              </button>
            ))}
            <button
              onClick={() => setGender(gender === 'Female' ? 'ALL' : 'Female')}
              className={`px-3 py-1.5 rounded-xl text-xs font-black border ${
                gender === 'Female'
                  ? 'bg-pink-600 text-white border-pink-500'
                  : 'bg-pink-950/40 text-pink-300 border-pink-700/40'
              }`}
            >
              👧 Women & Girls Leaders
            </button>
          </div>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-8 space-y-8">
        {/* Player of the Week Spotlight */}
        {!loading && playerOfTheWeek && (
          <div className="bg-gradient-to-r from-amber-950/50 via-slate-900 to-emerald-950/40 border border-amber-500/40 rounded-3xl p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6 shadow-2xl">
            <div className="flex items-center gap-4">
              <div className="relative">
                <img
                  src={playerOfTheWeek.photoUrl || 'https://images.unsplash.com/photo-1531415074968-036ba1b575da?auto=format&fit=crop&w=200&q=80'}
                  alt={playerOfTheWeek.displayName}
                  className="w-20 h-20 rounded-2xl object-cover border-2 border-amber-400"
                />
                <span className="absolute -top-2 -right-2 bg-amber-400 text-slate-950 p-1.5 rounded-full shadow-lg">
                  <Crown className="w-4 h-4" />
                </span>
              </div>
              <div>
                <span className="text-[10px] font-black uppercase tracking-widest text-amber-400">
                  ⭐ PLAYER OF THE WEEK
                </span>
                <h2 className="text-2xl font-black text-white">{playerOfTheWeek.displayName}</h2>
                <p className="text-xs text-slate-300 flex items-center gap-1.5 mt-0.5">
                  <span>{playerOfTheWeek.primarySport}</span>
                  <span>•</span>
                  <MapPin className="w-3 h-3" /> {playerOfTheWeek.locality || playerOfTheWeek.city}
                </p>
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {(playerOfTheWeek.badges || []).map((b: string) => (
                    <span key={b} className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30 text-[10px] font-bold">
                      {b}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <Link
              to={`/athletes/${playerOfTheWeek.shareSlug}`}
              className="px-5 py-3 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs rounded-xl flex items-center gap-1.5 self-start md:self-center"
            >
              View Profile <ChevronRight className="w-4 h-4" />
            </Link>
          </div>
        )}

        {/* Leaderboard Table */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-950 border-b border-slate-800 text-slate-400 uppercase">
                <tr>
                  <th className="px-4 py-3">Rank</th>
                  <th className="px-4 py-3">Athlete</th>
                  <th className="px-4 py-3">Sport</th>
                  <th className="px-4 py-3">Badges</th>
                  <th className="px-4 py-3 text-right">Matches</th>
                  <th className="px-4 py-3 text-right">Key Highlight</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {leaders.map((a, idx) => {
                  const st = a.primaryStats || {};
                  const highlight =
                    st.runs !== undefined
                      ? `${st.runs} runs • ${st.wickets || 0} wkts`
                      : st.wins !== undefined
                      ? `${st.wins} wins (${st.winPercentage || 0}%)`
                      : st.goals !== undefined
                      ? `${st.goals} goals • ${st.assists || 0} assists`
                      : st.raidPoints !== undefined
                      ? `${st.raidPoints} raid pts`
                      : `Score ${a.scoreMetric}`;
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
                        <div className="text-[10px] text-slate-400">{a.locality || a.city}</div>
                      </td>
                      <td className="px-4 py-3.5 text-blue-300 font-bold">{a.primarySport}</td>
                      <td className="px-4 py-3.5">
                        <div className="flex flex-wrap gap-1">
                          {(a.badges || []).slice(0, 2).map((b: string) => (
                            <span key={b} className="px-2 py-0.5 rounded bg-slate-800 text-amber-300 text-[10px] font-bold inline-flex items-center gap-1">
                              <Award className="w-3 h-3" /> {b}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-right font-bold text-white">{st.matches || 0}</td>
                      <td className="px-4 py-3.5 text-right font-black text-emerald-400">{highlight}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
};
