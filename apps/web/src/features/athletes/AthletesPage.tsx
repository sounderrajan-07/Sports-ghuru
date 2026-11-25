import React, { useState, useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../../lib/api.js';
import { usePreferences } from '../../context/PreferencesContext.js';
import { ShareBar } from '../../components/common/ShareBar.js';
import { VerificationPassModal } from '../../components/common/VerificationPassModal.js';
import {
  UserCheck,
  Trophy,
  Search,
  MapPin,
  ShieldCheck,
  Award,
  Share2,
  ChevronLeft,
  Activity,
  Lock,
  CheckCircle2,
  Calendar,
  QrCode,
  Bell,
  BellRing,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { SCORING_SPORTS } from '@sports-ghuru/shared';

export const AthletesPage: React.FC = () => {
  const [athletes, setAthletes] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [sport, setSport] = useState('ALL');
  const [gender, setGender] = useState('ALL');
  const [search, setSearch] = useState('');

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (sport !== 'ALL') params.set('sport', sport);
        if (gender !== 'ALL') params.set('gender', gender);
        if (search.trim()) params.set('search', search.trim());
        const res = await api.get(`/athletes?${params.toString()}`);
        if (res.data.success) setAthletes(res.data.data || []);
      } catch (err) {
        console.error('Failed to load athletes', err);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [sport, gender, search]);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 pb-20">
      <section className="bg-gradient-to-b from-slate-900 to-slate-950 border-b border-slate-800 py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <div className="inline-flex items-center gap-2 text-emerald-400 text-xs font-black uppercase tracking-widest mb-2">
              <UserCheck className="w-4 h-4" />
              <span>SPORTS GHURU ATHLETE PROFILES</span>
            </div>
            <h1 className="text-3xl sm:text-5xl font-black text-white tracking-tight">
              Verified Athletes & Performance Records
            </h1>
            <p className="mt-2 text-slate-400 text-sm sm:text-base max-w-2xl">
              Explore multi-sport athlete portfolios, verified match statistics, personal bests, and tournament histories.
            </p>
          </div>
          <Link
            to="/athlete-portal"
            className="px-5 py-3 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs rounded-xl shadow-lg shadow-emerald-500/20 whitespace-nowrap self-start md:self-auto"
          >
            My Athlete Dashboard →
          </Link>
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-8 grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-5 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search athletes by name, locality..."
              className="w-full bg-slate-900 border border-slate-800 rounded-xl pl-10 pr-4 py-2.5 text-xs text-white focus:outline-none focus:border-emerald-500"
            />
          </div>
          <div className="md:col-span-4">
            <select
              value={sport}
              onChange={(e) => setSport(e.target.value)}
              className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:border-emerald-500"
            >
              <option value="ALL">All Sports</option>
              {SCORING_SPORTS.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>
          <div className="md:col-span-3">
            <select
              value={gender}
              onChange={(e) => setGender(e.target.value)}
              className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:border-emerald-500"
            >
              <option value="ALL">All Categories</option>
              <option value="Male">Men / Boys</option>
              <option value="Female">Women / Girls</option>
            </select>
          </div>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-10">
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-64 bg-slate-900 animate-pulse rounded-2xl border border-slate-800" />
            ))}
          </div>
        ) : athletes.length === 0 ? (
          <div className="text-center py-16 bg-slate-900/50 border border-slate-800 rounded-2xl">
            <p className="text-slate-400 text-sm">No public athlete profiles matched your filters.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {athletes.map((a) => {
              const primary = a.sportProfiles?.[0];
              return (
                <Link
                  key={a.id}
                  to={`/athletes/${a.shareSlug}`}
                  className="group bg-slate-900 border border-slate-800 hover:border-emerald-500/50 rounded-3xl p-6 transition-all flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <img
                          src={a.photoUrl || 'https://images.unsplash.com/photo-1571019614242-c5c5dee9f50b?auto=format&fit=crop&w=200&q=80'}
                          alt={a.displayName}
                          onError={(e) => {
                            (e.currentTarget as HTMLImageElement).src = 'https://images.unsplash.com/photo-1546519638-68e109498ffc?auto=format&fit=crop&w=200&q=80';
                          }}
                          className="w-14 h-14 rounded-2xl object-cover border border-slate-700"
                        />
                        <div>
                          <h3 className="font-black text-base text-white group-hover:text-emerald-400 transition-colors">
                            {a.displayName}
                          </h3>
                          <p className="text-xs text-slate-400 flex items-center gap-1 mt-0.5">
                            <MapPin className="w-3 h-3" /> {a.locality ? `${a.locality}, ` : ''}{a.city}
                          </p>
                        </div>
                      </div>
                      {a.isVerified ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 text-[10px] font-black">
                          <ShieldCheck className="w-3 h-3" /> VERIFIED
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full bg-slate-800 text-slate-400 text-[10px] font-bold">
                          SELF-REPORTED
                        </span>
                      )}
                    </div>

                    <div className="mt-4 flex flex-wrap gap-1.5">
                      {a.sportProfiles?.map((sp: any) => (
                        <span key={sp.id} className="px-2.5 py-0.5 rounded-md bg-blue-500/15 text-blue-300 border border-blue-500/30 text-[10px] font-bold">
                          {sp.sport} • {sp.playingRole}
                        </span>
                      ))}
                    </div>

                    <p className="mt-3 text-xs text-slate-300 line-clamp-2 leading-relaxed">{a.bio}</p>
                  </div>

                  {primary?.stats && (
                    <div className="mt-5 pt-4 border-t border-slate-800 grid grid-cols-3 gap-2 text-center">
                      <div className="bg-slate-950 rounded-xl p-2">
                        <div className="text-[10px] text-slate-500 uppercase">Matches</div>
                        <div className="text-sm font-black text-white">{primary.stats.matches || 0}</div>
                      </div>
                      {primary.sport === 'Cricket' ? (
                        <>
                          <div className="bg-slate-950 rounded-xl p-2">
                            <div className="text-[10px] text-slate-500 uppercase">Runs</div>
                            <div className="text-sm font-black text-emerald-400">{primary.stats.runs || 0}</div>
                          </div>
                          <div className="bg-slate-950 rounded-xl p-2">
                            <div className="text-[10px] text-slate-500 uppercase">Wickets</div>
                            <div className="text-sm font-black text-amber-400">{primary.stats.wickets || 0}</div>
                          </div>
                        </>
                      ) : (
                        <>
                          <div className="bg-slate-950 rounded-xl p-2">
                            <div className="text-[10px] text-slate-500 uppercase">Wins / Pts</div>
                            <div className="text-sm font-black text-emerald-400">
                              {primary.stats.wins ?? primary.stats.goals ?? primary.stats.raidPoints ?? 0}
                            </div>
                          </div>
                          <div className="bg-slate-950 rounded-xl p-2">
                            <div className="text-[10px] text-slate-500 uppercase">Exp</div>
                            <div className="text-sm font-black text-blue-400">{primary.experienceYears}y</div>
                          </div>
                        </>
                      )}
                    </div>
                  )}
                </Link>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};

export const AthleteProfilePage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const { isFollowed, toggleFollow } = usePreferences();
  const [athlete, setAthlete] = useState<any | null>(null);
  const [selectedSportIdx, setSelectedSportIdx] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showQrPass, setShowQrPass] = useState(false);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      setError('');
      try {
        const res = await api.get(`/athletes/${slug}`);
        if (res.data.success) setAthlete(res.data.data);
      } catch (err: any) {
        setError(err.response?.data?.error?.message || 'Unable to load athlete profile');
      } finally {
        setLoading(false);
      }
    };
    if (slug) load();
  }, [slug]);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center text-slate-400 text-sm">
        Loading athlete profile...
      </div>
    );
  }

  if (error || !athlete) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center text-center px-4">
        <Lock className="w-12 h-12 text-amber-400 mb-3" />
        <h2 className="text-xl font-black text-white">{error || 'Profile Not Found'}</h2>
        <Link to="/athletes" className="mt-4 text-xs font-bold text-emerald-400 hover:underline">
          ← Back to Athletes Directory
        </Link>
      </div>
    );
  }

  const activeSport = athlete.sportProfiles?.[selectedSportIdx];
  const stats = activeSport?.stats || {};
  const trendData = Array.isArray(stats.monthlyTrend) ? stats.monthlyTrend : [];

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 pb-20">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-8">
        <Link to="/athletes" className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-400 hover:text-white mb-6">
          <ChevronLeft className="w-4 h-4" /> Back to Athletes
        </Link>

        {/* Profile Header Card */}
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-center gap-5">
            <img
              src={athlete.photoUrl || 'https://images.unsplash.com/photo-1571019614242-c5c5dee9f50b?auto=format&fit=crop&w=300&q=80'}
              alt={athlete.displayName}
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).src = 'https://images.unsplash.com/photo-1546519638-68e109498ffc?auto=format&fit=crop&w=300&q=80';
              }}
              className="w-20 h-20 sm:w-24 sm:h-24 rounded-3xl object-cover border-2 border-emerald-500/40"
            />
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <h1 className="text-2xl sm:text-3xl font-black text-white">{athlete.displayName}</h1>
                {athlete.isVerified ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 text-[10px] font-black">
                    <ShieldCheck className="w-3.5 h-3.5" /> VERIFIED RECORD
                  </span>
                ) : (
                  <span className="px-2.5 py-0.5 rounded-full bg-slate-800 text-slate-400 text-[10px] font-bold">
                    SELF-REPORTED
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-300">
                {athlete.ageCategory} • {athlete.gender} • {athlete.locality ? `${athlete.locality}, ` : ''}{athlete.city}
              </p>
              {athlete.coachName && (
                <p className="text-xs text-blue-400 font-semibold mt-1">Coach: {athlete.coachName}</p>
              )}
              <p className="text-xs text-slate-400 mt-2 max-w-2xl">{athlete.bio}</p>
              {athlete.badges?.length > 0 && (
                <div className="flex flex-wrap gap-1.5 mt-2.5">
                  {athlete.badges.map((b: string) => (
                    <span key={b} className="px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30 text-[10px] font-black inline-flex items-center gap-1">
                      <Award className="w-3 h-3" /> {b}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-col gap-2.5 self-start md:self-center">
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => toggleFollow({ id: athlete.id, type: 'athlete', label: athlete.displayName })}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border ${
                  isFollowed(athlete.id)
                    ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                    : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-white'
                }`}
              >
                {isFollowed(athlete.id) ? <BellRing className="w-3.5 h-3.5" /> : <Bell className="w-3.5 h-3.5" />}
                {isFollowed(athlete.id) ? 'Following' : 'Follow Athlete'}
              </button>
              <button
                onClick={() => setShowQrPass(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black"
              >
                <QrCode className="w-3.5 h-3.5" /> QR Athlete Pass
              </button>
            </div>
            <ShareBar
              title={`${athlete.displayName} — Sports Ghuru Athlete Profile`}
              text={`${athlete.ageCategory} • ${athlete.sportProfiles?.map((s: any) => s.sport).join(', ')}`}
            />
          </div>
        </div>

        <VerificationPassModal
          isOpen={showQrPass}
          onClose={() => setShowQrPass(false)}
          passType="ATHLETE"
          title={athlete.displayName}
          subtitle={`${athlete.ageCategory} • ${athlete.city}`}
          codeValue={`${window.location.origin}/athletes/${athlete.shareSlug}`}
          badgeText={athlete.isVerified ? 'OFFICIAL VERIFIED ATHLETE' : 'SPORTS GHURU ATHLETE PASS'}
        />

        {/* Sport Switcher */}
        {athlete.sportProfiles?.length > 0 && (
          <div className="mt-8">
            <div className="flex items-center gap-2 overflow-x-auto pb-2">
              {athlete.sportProfiles.map((sp: any, idx: number) => (
                <button
                  key={sp.id}
                  onClick={() => setSelectedSportIdx(idx)}
                  className={`px-4 py-2 rounded-xl text-xs font-black transition-all ${
                    selectedSportIdx === idx
                      ? 'bg-emerald-500 text-slate-950'
                      : 'bg-slate-900 text-slate-300 border border-slate-800 hover:text-white'
                  }`}
                >
                  {sp.sport} ({sp.playingRole})
                </button>
              ))}
            </div>

            {activeSport && (
              <div className="mt-4 grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Left: Specs & Achievements */}
                <div className="lg:col-span-4 space-y-6">
                  <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3 text-xs">
                    <h3 className="font-black text-white text-sm flex items-center gap-2">
                      <Activity className="w-4 h-4 text-emerald-400" /> Sport Specifications
                    </h3>
                    <div className="flex justify-between py-1.5 border-b border-slate-800">
                      <span className="text-slate-400">Role / Position</span>
                      <span className="font-bold text-white">{activeSport.playingRole}</span>
                    </div>
                    {activeSport.battingStyle && (
                      <div className="flex justify-between py-1.5 border-b border-slate-800">
                        <span className="text-slate-400">Batting Style</span>
                        <span className="font-bold text-white">{activeSport.battingStyle}</span>
                      </div>
                    )}
                    {activeSport.bowlingStyle && (
                      <div className="flex justify-between py-1.5 border-b border-slate-800">
                        <span className="text-slate-400">Bowling Style</span>
                        <span className="font-bold text-white">{activeSport.bowlingStyle}</span>
                      </div>
                    )}
                    {activeSport.preferredFoot && (
                      <div className="flex justify-between py-1.5 border-b border-slate-800">
                        <span className="text-slate-400">Preferred Foot</span>
                        <span className="font-bold text-white">{activeSport.preferredFoot}</span>
                      </div>
                    )}
                    {activeSport.playingHand && (
                      <div className="flex justify-between py-1.5 border-b border-slate-800">
                        <span className="text-slate-400">Playing Hand</span>
                        <span className="font-bold text-white">{activeSport.playingHand}</span>
                      </div>
                    )}
                    <div className="flex justify-between py-1.5">
                      <span className="text-slate-400">Experience</span>
                      <span className="font-bold text-emerald-400">{activeSport.experienceYears} Years</span>
                    </div>
                  </div>

                  <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
                    <h3 className="font-black text-white text-sm flex items-center gap-2 mb-3">
                      <Award className="w-4 h-4 text-amber-400" /> Milestones & Awards
                    </h3>
                    {activeSport.achievements?.length > 0 ? (
                      <ul className="space-y-2 text-xs text-slate-300">
                        {activeSport.achievements.map((ach: string, i: number) => (
                          <li key={i} className="flex items-start gap-2">
                            <Trophy className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                            <span>{ach}</span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-xs text-slate-500">No awards added yet.</p>
                    )}
                  </div>
                </div>

                {/* Right: Career Stats + Trend Chart */}
                <div className="lg:col-span-8 space-y-6">
                  <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6">
                    <h3 className="font-black text-white text-base mb-4">
                      {activeSport.sport} Career Statistics
                    </h3>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {Object.entries(stats)
                        .filter(([k]) => k !== 'monthlyTrend')
                        .map(([key, val]) => (
                          <div key={key} className="bg-slate-950 border border-slate-800 rounded-xl p-3">
                            <div className="text-[10px] text-slate-400 uppercase font-bold">
                              {key.replace(/([A-Z])/g, ' $1')}
                            </div>
                            <div className="text-xl font-black text-emerald-400 mt-1">{String(val)}</div>
                          </div>
                        ))}
                    </div>
                  </div>

                  {trendData.length > 0 && (
                    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6">
                      <h3 className="font-black text-white text-sm mb-4">Monthly Performance Trend</h3>
                      <div className="h-56 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={trendData}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                            <XAxis dataKey="month" stroke="#94a3b8" fontSize={12} />
                            <YAxis stroke="#94a3b8" fontSize={12} />
                            <Tooltip
                              contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', color: '#fff', fontSize: 12 }}
                            />
                            <Bar dataKey={Object.keys(trendData[0]).find((k) => k !== 'month') || 'runs'} fill="#10b981" radius={[6, 6, 0, 0]} />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Match History */}
        <div className="mt-8 bg-slate-900 border border-slate-800 rounded-2xl p-6">
          <h3 className="font-black text-white text-base flex items-center gap-2 mb-4">
            <Calendar className="w-4 h-4 text-blue-400" /> Recorded Match History
          </h3>
          {athlete.matchHistory?.length > 0 ? (
            <div className="space-y-3">
              {athlete.matchHistory.map((m: any) => (
                <Link
                  key={m.id}
                  to={`/matches/${m.id}`}
                  className="block bg-slate-950 border border-slate-800 hover:border-slate-700 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <div className="text-[10px] font-bold text-emerald-400 uppercase">{m.sport} • {m.format}</div>
                    <div className="font-bold text-sm text-white">{m.title}</div>
                    <div className="text-xs text-slate-400 mt-0.5">
                      {m.team1Name} ({m.team1ScoreDisplay}) vs {m.team2Name} ({m.team2ScoreDisplay})
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="text-xs font-black text-amber-400 block">{m.resultSummary || m.status}</span>
                    <span className="text-[11px] text-blue-400 font-semibold">View Scorecard →</span>
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-500">No scored matches linked to this athlete yet.</p>
          )}
        </div>
      </div>
    </div>
  );
};
