import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../lib/api.js';
import { Trophy, Medal, Crown, ShieldCheck, Info, ChevronRight } from 'lucide-react';
import { SCORING_SPORTS } from '@sports-ghuru/shared';
import { EmptyState } from '../../components/ui/States.js';

const RANK_COLORS = ['text-amber-400', 'text-slate-300', 'text-amber-600'];

const ALL = 'ALL';

export const TeamLeaderboardPage: React.FC = () => {
  const [sport, setSport] = useState('ALL');
  const [format, setFormat] = useState(ALL);
  const [ballType, setBallType] = useState(ALL);
  const [region, setRegion] = useState(ALL);
  const [season, setSeason] = useState(ALL);
  const [facets, setFacets] = useState<any>({ formats: [], ballTypes: [], regions: [], seasons: [] });
  const [leaders, setLeaders] = useState<any[]>([]);
  const [pointsSystem, setPointsSystem] = useState({ win: 3, draw: 1, loss: 0 });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (sport !== 'ALL') params.set('sport', sport);
        if (format !== ALL) params.set('format', format);
        if (ballType !== ALL) params.set('ballType', ballType);
        if (region !== ALL) params.set('region', region);
        if (season !== ALL) params.set('season', season);
        const res = await api.get(`/matches/teams/leaderboard?${params.toString()}`);
        if (res.data.success) {
          setLeaders(res.data.data?.leaders || []);
          if (res.data.data?.pointsSystem) setPointsSystem(res.data.data.pointsSystem);
          if (res.data.data?.facets) setFacets(res.data.data.facets);
        }
      } catch (err) {
        console.error('Failed to load team leaderboard', err);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [sport, format, ballType, region, season]);

  const changeSport = (sp: string) => {
    setSport(sp);
    setFormat(ALL);
    setBallType(ALL);
    setRegion(ALL);
    setSeason(ALL);
  };

  const selectClass =
    'min-h-[44px] bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white font-semibold w-full';

  const formBadges = (form: string[]) =>
    form.map((r, i) => (
      <span
        key={i}
        title={r === 'W' ? 'Won' : r === 'D' ? 'Drawn' : 'Lost'}
        className={`inline-flex w-5 h-5 rounded-full items-center justify-center text-xs font-black ${
          r === 'W' ? 'bg-emerald-500 text-slate-950' : r === 'D' ? 'bg-slate-500 text-white' : 'bg-rose-500/80 text-white'
        }`}
      >
        {r}
      </span>
    ));

  return (
    <div className="min-h-screen bg-brand-midnight text-slate-100 pb-24">
      <section className="bg-gradient-to-b from-slate-900 to-brand-midnight border-b border-slate-800 py-8 sm:py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-2 text-amber-400 text-xs font-black uppercase tracking-widest mb-2">
                <Trophy className="w-4 h-4" aria-hidden="true" />
                <span>SPORTS GHURU TEAM LEADERBOARD</span>
              </div>
              <h1 className="text-2xl sm:text-4xl lg:text-5xl font-black text-white tracking-tight">
                Top Teams Across Sports
              </h1>
              <p className="mt-2 text-slate-400 text-sm max-w-2xl">
                Club and community team rankings from completed, verified matches — updated automatically as results are confirmed.
              </p>
            </div>
            <div className="flex flex-wrap gap-2 self-start">
              <Link
                to="/detailed-leaderboards"
                className="touch-target min-h-[42px] px-4 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 rounded-xl text-xs font-black inline-flex items-center gap-1.5"
              >
                Detailed Athlete Stats <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
              <Link
                to="/leaderboards"
                className="touch-target min-h-[42px] px-4 py-2.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-xl text-xs font-bold text-white inline-flex items-center gap-1.5"
              >
                Athlete Leaderboard <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>

          <div className="mt-6 flex items-center gap-2 overflow-x-auto no-scrollbar pb-1" role="tablist" aria-label="Filter teams by sport">
            {['ALL', ...SCORING_SPORTS].map((sp) => (
              <button
                key={sp}
                role="tab"
                aria-selected={sport === sp}
                onClick={() => changeSport(sp)}
                className={`touch-target min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 ${
                  sport === sp ? 'bg-emerald-500 text-slate-950' : 'bg-slate-900 text-slate-400 border border-slate-800'
                }`}
              >
                {sp === 'ALL' ? 'All Sports' : sp}
              </button>
            ))}
          </div>

          <div className="mt-4 grid grid-cols-2 lg:grid-cols-4 gap-2.5">
            <div>
              <label htmlFor="tl-format" className="block text-xs font-bold text-slate-400 mb-1">Match Format</label>
              <select id="tl-format" value={format} onChange={(e) => setFormat(e.target.value)} className={selectClass}>
                <option value={ALL}>All Formats</option>
                {(facets.formats || []).map((f: string) => (
                  <option key={f} value={f}>{f}</option>
                ))}
              </select>
            </div>
            {sport === 'Cricket' && (
              <div>
                <label htmlFor="tl-ball" className="block text-xs font-bold text-slate-400 mb-1">Ball Type</label>
                <select id="tl-ball" value={ballType} onChange={(e) => setBallType(e.target.value)} className={selectClass}>
                  <option value={ALL}>All Ball Types</option>
                  {(facets.ballTypes || []).map((b: string) => (
                    <option key={b} value={b}>{b}</option>
                  ))}
                </select>
              </div>
            )}
            <div>
              <label htmlFor="tl-region" className="block text-xs font-bold text-slate-400 mb-1">Region (Match City / Venue)</label>
              <select id="tl-region" value={region} onChange={(e) => setRegion(e.target.value)} className={selectClass}>
                <option value={ALL}>All Regions</option>
                {(facets.regions || []).map((r: string) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="tl-season" className="block text-xs font-bold text-slate-400 mb-1">Season</label>
              <select id="tl-season" value={season} onChange={(e) => setSeason(e.target.value)} className={selectClass}>
                <option value={ALL}>All Seasons</option>
                {(facets.seasons || []).map((s: string) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-6 space-y-6">
        {/* Transparent points system */}
        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 text-slate-300">
            <Info className="w-4 h-4 text-cyan-400 shrink-0" aria-hidden="true" />
            <span>
              <strong className="text-white">Points system:</strong> Win = {pointsSystem.win} pts · Draw = {pointsSystem.draw} pt · Loss ={' '}
              {pointsSystem.loss} pts. Ties broken by wins, then score difference.
            </span>
          </div>
          <span className="text-xs font-bold text-slate-400">{leaders.length} ranked teams · completed &amp; verified matches only</span>
        </div>

        {loading ? (
          <div className="h-48 bg-slate-900 animate-pulse rounded-2xl border border-slate-800" aria-busy="true" />
        ) : leaders.length === 0 ? (
          <EmptyState
            title="No Completed Team Matches Yet"
            description="Team rankings appear here once matches are completed and verified. Score a match in the Match Center to get the first teams on the board."
          />
        ) : (
          <>
            {/* Podium — top 3 */}
            {leaders.length >= 2 && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {leaders.slice(0, 3).map((t, idx) => (
                  <div
                    key={`${t.teamId || t.name}-${t.sport}`}
                    className={`rounded-3xl p-5 border text-center space-y-1.5 ${
                      idx === 0
                        ? 'bg-gradient-to-b from-amber-950/60 to-slate-900 border-amber-500/50 shadow-xl shadow-amber-500/10'
                        : 'bg-slate-900 border-slate-800'
                    }`}
                  >
                    <div className="flex justify-center">
                      {idx === 0 ? (
                        <Crown className="w-8 h-8 text-amber-400" aria-hidden="true" />
                      ) : (
                        <Medal className={`w-7 h-7 ${RANK_COLORS[idx]}`} aria-hidden="true" />
                      )}
                    </div>
                    <div className={`text-xs font-black uppercase tracking-widest ${idx === 0 ? 'text-amber-300' : 'text-slate-400'}`}>
                      #{t.rank} · {t.sport}
                    </div>
                    <h2 className="font-black text-white text-base sm:text-lg truncate">{t.name}</h2>
                    <div className="text-xs text-slate-400">
                      <span className="text-emerald-400 font-black text-sm">{t.points} pts</span> · {t.won}W {t.drawn}D {t.lost}L
                    </div>
                    <div className="flex justify-center gap-1 pt-1">{formBadges(t.form || [])}</div>
                  </div>
                ))}
              </div>
            )}

            {/* Mobile cards */}
            <div className="grid grid-cols-1 gap-3 md:hidden">
              {leaders.map((t) => (
                <div key={`${t.teamId || t.name}-${t.sport}`} className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className={`text-lg font-black w-8 text-center shrink-0 ${t.rank <= 3 ? RANK_COLORS[t.rank - 1] : 'text-slate-300'}`}>
                      #{t.rank}
                    </span>
                    <div className="min-w-0">
                      <div className="font-bold text-white text-sm truncate">{t.name}</div>
                      <div className="text-xs text-slate-400 truncate">
                        {t.sport} • {t.played} played · {t.won}W {t.drawn}D {t.lost}L
                      </div>
                      <div className="flex gap-1 mt-1">{formBadges(t.form || [])}</div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-base font-black text-emerald-400">{t.points}</div>
                    <div className="text-xs text-slate-500">pts</div>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop table */}
            <div className="hidden md:block bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-950 border-b border-slate-800 text-slate-400 uppercase text-xs">
                    <tr>
                      <th className="px-4 py-3">Rank</th>
                      <th className="px-4 py-3">Team</th>
                      <th className="px-4 py-3">Sport</th>
                      <th className="px-4 py-3 text-right">Played</th>
                      <th className="px-4 py-3 text-right">Won</th>
                      <th className="px-4 py-3 text-right">Drawn</th>
                      <th className="px-4 py-3 text-right">Lost</th>
                      <th className="px-4 py-3 text-right">Score +/-</th>
                      <th className="px-4 py-3 text-center">Form</th>
                      <th className="px-4 py-3 text-right">Points</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800">
                    {leaders.map((t) => (
                      <tr key={`${t.teamId || t.name}-${t.sport}`} className="hover:bg-slate-950/60">
                        <td className={`px-4 py-3.5 font-black text-base ${t.rank <= 3 ? RANK_COLORS[t.rank - 1] : 'text-slate-300'}`}>#{t.rank}</td>
                        <td className="px-4 py-3.5">
                          <span className="font-bold text-white flex items-center gap-1.5">
                            {t.name}
                            {t.rank === 1 && <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" aria-label="Leading team" />}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-blue-300 font-bold">{t.sport}</td>
                        <td className="px-4 py-3.5 text-right tabular-nums">{t.played}</td>
                        <td className="px-4 py-3.5 text-right tabular-nums text-emerald-300 font-bold">{t.won}</td>
                        <td className="px-4 py-3.5 text-right tabular-nums">{t.drawn}</td>
                        <td className="px-4 py-3.5 text-right tabular-nums text-rose-300">{t.lost}</td>
                        <td className="px-4 py-3.5 text-right tabular-nums text-slate-300">
                          {t.scoreFor} / {t.scoreAgainst} ({t.diff >= 0 ? '+' : ''}
                          {t.diff})
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex justify-center gap-1">{formBadges(t.form || [])}</div>
                        </td>
                        <td className="px-4 py-3.5 text-right font-black text-emerald-400 tabular-nums">{t.points}</td>
                      </tr>
                    ))}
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
