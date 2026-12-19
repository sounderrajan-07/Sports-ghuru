import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../lib/api.js';
import { ChevronLeft, ShieldCheck, AlertTriangle, GitCompare, Trophy } from 'lucide-react';
import {
  ResponsiveContainer,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
  Legend,
  Tooltip,
} from 'recharts';
import { SCORING_SPORTS } from '@sports-ghuru/shared';

export const PlayerComparisonPage: React.FC = () => {
  const [allAthletes, setAllAthletes] = useState<any[]>([]);
  const [player1Id, setPlayer1Id] = useState('');
  const [player2Id, setPlayer2Id] = useState('');
  const [sport, setSport] = useState('Cricket');
  const [comparison, setComparison] = useState<any | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    api.get('/athletes').then((res) => {
      if (res.data.success) {
        const list = res.data.data || [];
        setAllAthletes(list);
        const cricketers = list.filter((a: any) =>
          a.sportProfiles?.some((s: any) => s.sport === 'Cricket')
        );
        if (cricketers.length >= 2) {
          setPlayer1Id(cricketers[0].id);
          setPlayer2Id(cricketers[1].id);
        } else if (list.length >= 2) {
          setPlayer1Id(list[0].id);
          setPlayer2Id(list[1].id);
        }
      }
    });
  }, []);

  useEffect(() => {
    if (!player1Id || !player2Id || player1Id === player2Id) return;
    setLoading(true);
    api
      .get(`/athletes/compare?ids=${player1Id},${player2Id}&sport=${encodeURIComponent(sport)}`)
      .then((res) => {
        if (res.data.success) setComparison(res.data.data);
      })
      .catch(() => setComparison(null))
      .finally(() => setLoading(false));
  }, [player1Id, player2Id, sport]);

  const p1 = comparison?.athletes?.[0];
  const p2 = comparison?.athletes?.[1];

  const radarData =
    p1?.playerDna?.available && p2?.playerDna?.available
      ? p1.playerDna.dimensions.map((d: any, idx: number) => ({
          dimension: d.label,
          [p1.displayName]: d.score,
          [p2.displayName]: p2.playerDna.dimensions[idx]?.score ?? 0,
        }))
      : [];

  const allStatKeys = Array.from(
    new Set([
      ...Object.keys(p1?.stats || {}).filter((k) => k !== 'monthlyTrend'),
      ...Object.keys(p2?.stats || {}).filter((k) => k !== 'monthlyTrend'),
    ])
  );

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 pb-24">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link to="/athletes" className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-400 hover:text-white">
            <ChevronLeft className="w-4 h-4" /> Back to Athletes
          </Link>
          <span className="px-3 py-1 rounded-full bg-blue-500/15 text-blue-300 border border-blue-500/30 text-xs font-black uppercase">
            ATHLETE UNIVERSE • COMPARISON STUDIO
          </span>
        </div>

        <div>
          <h1 className="text-2xl sm:text-4xl font-black text-white flex items-center gap-2.5">
            <GitCompare className="w-7 h-7 text-emerald-400" />
            Player Comparison Studio
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            Compare Player DNA, raw career statistics, and achievements side-by-side within the same sport.
          </p>
        </div>

        {/* Selectors */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div>
            <label className="block font-bold text-emerald-400 mb-1">Player 1</label>
            <select
              value={player1Id}
              onChange={(e) => setPlayer1Id(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-white"
            >
              {allAthletes.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.displayName} ({a.sportProfiles?.map((s: any) => s.sport).join(', ')})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-bold text-amber-400 mb-1">Player 2</label>
            <select
              value={player2Id}
              onChange={(e) => setPlayer2Id(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-white"
            >
              {allAthletes.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.displayName} ({a.sportProfiles?.map((s: any) => s.sport).join(', ')})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-bold text-blue-400 mb-1">Comparison Sport</label>
            <select
              value={sport}
              onChange={(e) => setSport(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-white"
            >
              {SCORING_SPORTS.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>
        </div>

        {comparison?.warning && (
          <div className="bg-amber-950/40 border border-amber-500/40 rounded-2xl p-4 flex items-center gap-3 text-xs text-amber-200">
            <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0" />
            <span>{comparison.warning}</span>
          </div>
        )}

        {loading && <div className="text-center py-12 text-slate-400 text-sm">Computing Player DNA comparison...</div>}

        {!loading && p1 && p2 && (
          <div className="space-y-6">
            {/* Head-to-Head Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {[
                { p: p1, accent: 'border-emerald-500/40 text-emerald-400' },
                { p: p2, accent: 'border-amber-500/40 text-amber-400' },
              ].map(({ p, accent }) => (
                <Link
                  key={p.id}
                  to={`/athletes/${p.shareSlug}`}
                  className={`bg-slate-900 border ${accent} rounded-2xl p-5 flex items-center justify-between gap-4 hover:bg-slate-900/80`}
                >
                  <div className="flex items-center gap-3">
                    <img
                      src={p.photoUrl || 'https://images.unsplash.com/photo-1540747913346-19e32dc3e97e?auto=format&fit=crop&w=200&q=80'}
                      alt={p.displayName}
                      className="w-14 h-14 rounded-2xl object-cover border border-slate-700" loading="lazy" decoding="async" />
                    <div>
                      <div className="font-black text-base text-white flex items-center gap-1.5">
                        {p.displayName}
                        {p.isVerified && <ShieldCheck className="w-4 h-4 text-emerald-400" />}
                      </div>
                      <div className="text-xs text-slate-400">{p.sport} • {p.playingRole}</div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-xs font-black text-amber-300 flex items-center gap-1 justify-end">
                      <Trophy className="w-3.5 h-3.5" /> {p.achievementCount} Awards
                    </div>
                    <div className="text-xs text-slate-400">{p.city}</div>
                  </div>
                </Link>
              ))}
            </div>

            {/* RadarChart DNA Overlay */}
            {radarData.length > 0 && (
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6">
                <h2 className="font-black text-white text-base mb-1">Player DNA Overlay ({comparison.targetSport})</h2>
                <p className="text-xs text-slate-400 mb-4">
                  Normalized 0–99 role-aware dimensions computed from verified match outputs.
                </p>
                <div className="h-80 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <RadarChart data={radarData}>
                      <PolarGrid stroke="#1e293b" />
                      <PolarAngleAxis dataKey="dimension" stroke="#cbd5e1" fontSize={11} />
                      <PolarRadiusAxis domain={[0, 100]} stroke="#475569" fontSize={10} />
                      <Radar name={p1.displayName} dataKey={p1.displayName} stroke="#10b981" fill="#10b981" fillOpacity={0.35} />
                      <Radar name={p2.displayName} dataKey={p2.displayName} stroke="#f59e0b" fill="#f59e0b" fillOpacity={0.28} />
                      <Legend />
                      <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', color: '#fff', fontSize: 12 }} />
                    </RadarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}

            {/* Raw Statistical Table */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
              <div className="px-5 py-3.5 bg-slate-950 border-b border-slate-800">
                <h2 className="font-black text-white text-sm">Raw Statistical Comparison</h2>
              </div>
              <table className="w-full text-xs sm:text-sm text-left">
                <thead className="bg-slate-950/60 text-slate-400 uppercase text-xs border-b border-slate-800">
                  <tr>
                    <th className="px-4 py-3">Metric</th>
                    <th className="px-4 py-3 text-right text-emerald-400">{p1.displayName}</th>
                    <th className="px-4 py-3 text-right text-amber-400">{p2.displayName}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {allStatKeys.map((key) => (
                    <tr key={key}>
                      <td className="px-4 py-3 font-bold text-slate-300 capitalize">
                        {key.replace(/([A-Z])/g, ' $1')}
                      </td>
                      <td className="px-4 py-3 text-right font-black text-white tabular-nums">
                        {p1.stats?.[key] ?? '—'}
                      </td>
                      <td className="px-4 py-3 text-right font-black text-white tabular-nums">
                        {p2.stats?.[key] ?? '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
