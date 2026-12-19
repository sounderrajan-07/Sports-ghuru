import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../lib/api.js';
import { Trophy, Crown, Medal, ShieldCheck, Info, ChevronRight, Users } from 'lucide-react';
import { SCORING_SPORTS } from '@sports-ghuru/shared';
import { EmptyState } from '../../components/ui/States.js';
import { TrustBadge } from '../../components/common/TrustBadge.js';

const ALL = 'ALL';
const RANK_COLORS = ['text-amber-400', 'text-slate-300', 'text-amber-600'];

const fmtMetric = (v: any) => {
  if (v === undefined || v === null) return '—';
  const n = Number(v);
  if (!Number.isFinite(n)) return String(v);
  return Number.isInteger(n) ? String(n) : n.toFixed(2);
};

export const DetailedLeaderboardsPage: React.FC = () => {
  const [sport, setSport] = useState('Cricket');
  const [category, setCategory] = useState('');
  const [format, setFormat] = useState(ALL);
  const [ballType, setBallType] = useState(ALL);
  const [region, setRegion] = useState(ALL);
  const [locality, setLocality] = useState(ALL);
  const [season, setSeason] = useState(ALL);

  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams({ sport, limit: '50' });
        if (category) params.set('category', category);
        if (format !== ALL) params.set('format', format);
        if (ballType !== ALL) params.set('ballType', ballType);
        if (region !== ALL) params.set('region', region);
        if (locality !== ALL) params.set('locality', locality);
        if (season !== ALL) params.set('season', season);
        const res = await api.get(`/athletes/detailed-leaderboard?${params.toString()}`);
        if (res.data.success) {
          setData(res.data.data);
          // Sync to the category the API actually used (first category for a new sport).
          if (res.data.data?.category && res.data.data.category !== category) {
            setCategory(res.data.data.category);
          }
        }
      } catch (err) {
        console.error('Failed to load detailed leaderboard', err);
      } finally {
        setLoading(false);
      }
    };
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sport, category, format, ballType, region, locality, season]);

  const changeSport = (sp: string) => {
    setSport(sp);
    setCategory('');
    setFormat(ALL);
    setBallType(ALL);
    setRegion(ALL);
    setLocality(ALL);
    setSeason(ALL);
  };

  const categories: any[] = data?.categories || [];
  const leaders: any[] = data?.leaders || [];
  const columns: any[] = data?.columns || [];
  const facets = data?.filters || { formats: [], ballTypes: [], athleteRegions: [], athleteLocalities: [], seasons: [] };
  const activeCategory = categories.find((c: any) => c.id === data?.category);
  const primaryLabel = columns.find((c: any) => c.key === data?.primaryMetric)?.label || data?.primaryMetric || 'Points';

  const selectClass =
    'min-h-[44px] bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white font-semibold w-full';

  return (
    <div className="min-h-screen bg-brand-midnight text-slate-100 pb-24">
      <section className="bg-gradient-to-b from-slate-900 to-brand-midnight border-b border-slate-800 py-8 sm:py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-2 text-amber-400 text-xs font-black uppercase tracking-widest mb-2">
                <Trophy className="w-4 h-4" aria-hidden="true" />
                <span>SPORT-WISE DETAILED LEADERBOARDS</span>
              </div>
              <h1 className="text-2xl sm:text-4xl lg:text-5xl font-black text-white tracking-tight">
                Athlete Leaderboards, By Sport &amp; Format
              </h1>
              <p className="mt-2 text-slate-400 text-sm max-w-2xl">
                Batting, bowling, fielding and milestones for cricket — raid points, Super 10s and High 5s for kabaddi — and the
                equivalent deep stats for every sport, sliced by format, ball type, region and season from verified match data.
              </p>
            </div>
            <div className="flex flex-wrap gap-2 self-start">
              <Link
                to="/team-leaderboard"
                className="touch-target min-h-[42px] px-4 py-2.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-xl text-xs font-bold text-white inline-flex items-center gap-1.5"
              >
                <Users className="w-3.5 h-3.5" aria-hidden="true" /> Team Leaderboard <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
              <Link
                to="/leaderboards"
                className="touch-target min-h-[42px] px-4 py-2.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-xl text-xs font-bold text-white inline-flex items-center gap-1.5"
              >
                Overall Athletes <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>

          {/* Sport selector */}
          <div className="mt-6 flex items-center gap-2 overflow-x-auto no-scrollbar pb-1" role="tablist" aria-label="Choose sport">
            {SCORING_SPORTS.map((sp) => (
              <button
                key={sp}
                role="tab"
                aria-selected={sport === sp}
                onClick={() => changeSport(sp)}
                className={`touch-target min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 ${
                  sport === sp ? 'bg-emerald-500 text-slate-950' : 'bg-slate-900 text-slate-400 border border-slate-800'
                }`}
              >
                {sp}
              </button>
            ))}
          </div>

          {/* Category selector (from API for the selected sport) */}
          {categories.length > 0 && (
            <div className="mt-3 flex items-center gap-2 overflow-x-auto no-scrollbar pb-1" role="tablist" aria-label="Choose leaderboard category">
              {categories.map((c: any) => (
                <button
                  key={c.id}
                  role="tab"
                  aria-selected={(data?.category || category) === c.id}
                  onClick={() => setCategory(c.id)}
                  className={`touch-target min-h-[40px] px-3.5 py-1.5 rounded-full text-xs font-black whitespace-nowrap shrink-0 border ${
                    (data?.category || category) === c.id
                      ? 'bg-amber-400 text-slate-950 border-amber-300'
                      : 'bg-slate-900 text-amber-200/80 border-slate-700 hover:text-white'
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>
          )}

          {/* Format / ball type / region / locality / season filters */}
          <div className="mt-4 grid grid-cols-2 lg:grid-cols-5 gap-2.5">
            <div>
              <label htmlFor="dl-format" className="block text-xs font-bold text-slate-400 mb-1">Match Format</label>
              <select id="dl-format" value={format} onChange={(e) => setFormat(e.target.value)} className={selectClass}>
                <option value={ALL}>All Formats</option>
                {(facets.formats || []).map((f: string) => (
                  <option key={f} value={f}>{f}</option>
                ))}
              </select>
            </div>
            {sport === 'Cricket' && (
              <div>
                <label htmlFor="dl-ball" className="block text-xs font-bold text-slate-400 mb-1">Ball Type</label>
                <select id="dl-ball" value={ballType} onChange={(e) => setBallType(e.target.value)} className={selectClass}>
                  <option value={ALL}>All Ball Types</option>
                  {(facets.ballTypes || []).map((b: string) => (
                    <option key={b} value={b}>{b}</option>
                  ))}
                </select>
              </div>
            )}
            <div>
              <label htmlFor="dl-region" className="block text-xs font-bold text-slate-400 mb-1">Athlete Region</label>
              <select id="dl-region" value={region} onChange={(e) => setRegion(e.target.value)} className={selectClass}>
                <option value={ALL}>All Regions</option>
                {(facets.athleteRegions || []).map((r: string) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="dl-locality" className="block text-xs font-bold text-slate-400 mb-1">Locality</label>
              <select id="dl-locality" value={locality} onChange={(e) => setLocality(e.target.value)} className={selectClass}>
                <option value={ALL}>All Localities</option>
                {(facets.athleteLocalities || []).map((l: string) => (
                  <option key={l} value={l}>{l}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="dl-season" className="block text-xs font-bold text-slate-400 mb-1">Season</label>
              <select id="dl-season" value={season} onChange={(e) => setSeason(e.target.value)} className={selectClass}>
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
        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 text-slate-300">
            <Info className="w-4 h-4 text-cyan-400 shrink-0" aria-hidden="true" />
            <span>
              <strong className="text-white">{sport} — {activeCategory?.label || data?.category}:</strong> ranked by {primaryLabel}
              {format !== ALL ? ` · format ${format}` : ''}
              {ballType !== ALL ? ` · ${ballType}` : ''}
              {region !== ALL ? ` · ${region}` : ''}
              {locality !== ALL ? ` · ${locality}` : ''}
              {season !== ALL ? ` · ${season} season` : ''} · from completed/verified matches only.
              {locality !== ALL && (
                <span className="block mt-0.5 font-black text-emerald-300">
                  Best {sport} {primaryLabel.toLowerCase()} in {locality}
                </span>
              )}
            </span>
          </div>
          <span className="text-xs font-bold text-slate-400">{data?.totalRanked ?? leaders.length} athletes ranked</span>
        </div>

        {loading ? (
          <div className="h-48 bg-slate-900 animate-pulse rounded-2xl border border-slate-800" aria-busy="true" />
        ) : leaders.length === 0 ? (
          <EmptyState
            title="No Ranked Athletes For This Slice Yet"
            description="Try another format, ball type, region or season — or complete and verify matches in this sport so athlete stats get synced into the leaderboard."
          />
        ) : (
          <>
            {/* Podium */}
            {leaders.length >= 2 && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {leaders.slice(0, 3).map((t: any, idx: number) => (
                  <div
                    key={t.athleteId}
                    className={`rounded-3xl p-5 border text-center space-y-1.5 ${
                      idx === 0
                        ? 'bg-gradient-to-b from-amber-950/60 to-slate-900 border-amber-500/50 shadow-xl shadow-amber-500/10'
                        : 'bg-slate-900 border-slate-800'
                    }`}
                  >
                    <div className="flex justify-center">
                      {idx === 0 ? <Crown className="w-8 h-8 text-amber-400" aria-hidden="true" /> : <Medal className={`w-7 h-7 ${RANK_COLORS[idx]}`} aria-hidden="true" />}
                    </div>
                    <div className={`text-xs font-black uppercase tracking-widest ${idx === 0 ? 'text-amber-300' : 'text-slate-400'}`}>
                      #{t.rank} · {primaryLabel}
                    </div>
                    <h2 className="font-black text-white text-base sm:text-lg truncate">
                      <Link to={`/athletes/${t.shareSlug}`} className="hover:text-emerald-300">{t.displayName}</Link>
                    </h2>
                    <div className="text-xs text-slate-400">{t.region || t.city}</div>
                    <div className="text-emerald-400 font-black text-2xl tabular-nums">{fmtMetric(t.primaryValue)}</div>
                    <div className="text-xs text-slate-400">{t.matches} matches · {t.wins} wins</div>
                  </div>
                ))}
              </div>
            )}

            {/* Mobile cards */}
            <div className="grid grid-cols-1 gap-3 md:hidden">
              {leaders.map((t: any) => (
                <Link
                  key={t.athleteId}
                  to={`/athletes/${t.shareSlug}`}
                  className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex items-start justify-between gap-3"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <span className={`text-lg font-black w-8 text-center shrink-0 ${t.rank <= 3 ? RANK_COLORS[t.rank - 1] : 'text-slate-300'}`}>#{t.rank}</span>
                    <div className="min-w-0">
                      <div className="font-bold text-white text-sm flex items-center gap-1.5 truncate">
                        <span className="truncate">{t.displayName}</span>
                        {t.isVerified && <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" aria-label="Verified athlete" />}
                        <TrustBadge trust={t.trust} compact />
                      </div>
                      <div className="text-xs text-slate-400 truncate">
                        {t.region || t.city} • {t.matches} matches · {t.wins} wins
                      </div>
                      <div className="flex flex-wrap gap-x-3 gap-y-0.5 mt-1.5 text-xs text-slate-400">
                        {columns.slice(0, 4).map((c: any) => (
                          <span key={c.key}>
                            <span className="text-slate-500">{c.label}:</span>{' '}
                            <strong className="text-slate-200 tabular-nums">{fmtMetric(t.metrics?.[c.key])}</strong>
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-base font-black text-emerald-400 tabular-nums">{fmtMetric(t.primaryValue)}</div>
                    <div className="text-xs text-slate-500 max-w-[72px]">{primaryLabel}</div>
                  </div>
                </Link>
              ))}
            </div>

            {/* Desktop table */}
            <div className="hidden md:block bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-950 border-b border-slate-800 text-slate-400 uppercase text-xs">
                    <tr>
                      <th className="px-4 py-3">Rank</th>
                      <th className="px-4 py-3 sticky left-0 bg-slate-950 z-10">Athlete</th>
                      <th className="px-4 py-3 text-right">Matches</th>
                      <th className="px-4 py-3 text-right">Wins</th>
                      {columns.map((c: any) => (
                        <th key={c.key} className={`px-4 py-3 text-right ${c.key === data?.primaryMetric ? 'text-amber-300' : ''}`}>{c.label}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800">
                    {leaders.map((t: any) => (
                      <tr key={t.athleteId} className="hover:bg-slate-950/60">
                        <td className={`px-4 py-3.5 font-black text-base ${t.rank <= 3 ? RANK_COLORS[t.rank - 1] : 'text-slate-300'}`}>#{t.rank}</td>
                        <td className="px-4 py-3.5 sticky left-0 bg-slate-900 z-10">
                          <Link to={`/athletes/${t.shareSlug}`} className="flex items-center gap-2.5 min-w-0 group">
                            {t.photoUrl ? (
                              <img src={t.photoUrl} alt="" loading="lazy" decoding="async" className="w-9 h-9 rounded-xl object-cover border border-slate-700 shrink-0" />
                            ) : (
                              <span className="w-9 h-9 rounded-xl bg-slate-800 border border-slate-700 flex items-center justify-center font-black text-xs text-slate-200 shrink-0" aria-hidden="true">
                                {t.displayName.slice(0, 2).toUpperCase()}
                              </span>
                            )}
                            <span className="min-w-0">
                              <span className="font-bold text-white group-hover:text-emerald-300 flex items-center gap-1.5 truncate">
                                {t.displayName}
                                {t.isVerified && <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" aria-label="Verified athlete" />}
                                <TrustBadge trust={t.trust} compact />
                              </span>
                              <span className="block text-xs text-slate-400 truncate">{t.region || t.city}{t.playingRole ? ` • ${t.playingRole}` : ''}</span>
                            </span>
                          </Link>
                        </td>
                        <td className="px-4 py-3.5 text-right tabular-nums">{t.matches}</td>
                        <td className="px-4 py-3.5 text-right tabular-nums">{t.wins}</td>
                        {columns.map((c: any) => (
                          <td
                            key={c.key}
                            className={`px-4 py-3.5 text-right tabular-nums ${c.key === data?.primaryMetric ? 'font-black text-amber-300' : 'text-slate-200'}`}
                          >
                            {fmtMetric(t.metrics?.[c.key])}
                          </td>
                        ))}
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
