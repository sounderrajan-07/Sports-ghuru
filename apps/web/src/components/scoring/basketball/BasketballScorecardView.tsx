import React, { useMemo, useState } from 'react';
import { Award, Flame, Share2, Sparkles, Target, Trophy, X } from 'lucide-react';
import { EmptyState } from '../../ui/States.js';
import { ServerClockBanner } from '../shared/ServerClockBanner.js';

interface BasketballScorecardViewProps {
  match: any;
  activeEvents: any[];
}

function TeamBadge({ name, logoUrl, accent }: { name: string; logoUrl?: string | null; accent: string }) {
  const initials = String(name || 'BB')
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('');
  if (logoUrl) {
    return <img src={logoUrl} alt={name} className="w-10 h-10 rounded-xl object-cover border border-slate-700 bg-slate-900 shrink-0" />;
  }
  return <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-black text-xs border shrink-0 ${accent}`}>{initials || 'BB'}</div>;
}

export const BasketballScorecardView: React.FC<BasketballScorecardViewProps> = ({ match, activeEvents }) => {
  const [commLang, setCommLang] = useState<'en' | 'ta'>('en');
  const [posterOpen, setPosterOpen] = useState(false);

  const state = match?.state || {};
  const quarters = state.quarters || null;
  const milestones: any[] = Array.isArray(state.milestones) ? state.milestones : [];
  const shotChart: any[] = Array.isArray(state.shotChart) ? state.shotChart : [];

  // BUG FIX: Read computed playerStats directly (captures ALL foul types, misses, %, eFG%, TS%, PIR!)
  const boxRows = useMemo<Array<Record<string, any>>>(() => {
    const raw = (match?.playerStats || {}) as Record<string, Record<string, any>>;
    return Object.entries(raw)
      .map(([name, s]) => ({ name, ...s }) as Record<string, any>)
      .sort((a, b) => Number(b.pts || 0) - Number(a.pts || 0));
  }, [match?.playerStats]);

  return (
    <div className="space-y-5">
      {match?.id && <ServerClockBanner matchId={match.id} sport="Basketball" readOnly />}

      {quarters ? (
        <div className="bg-brand-card border border-slate-800 rounded-2xl overflow-hidden">
          <div className="px-4 sm:px-5 py-3.5 bg-brand-navy border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-black text-white text-base">Quarter Breakdown</h2>
              <p className="text-[11px] text-amber-300 font-bold">
                Active: {state.currentQuarter || 'Q1'}
                {state.is3x3 ? ' • FIBA 3x3 (First to 21)' : ''}
                {state.possessionArrow ? ` • Arrow: ${state.possessionArrow}` : ''}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setPosterOpen(true)}
              className="min-h-[36px] px-3 rounded-xl bg-amber-500 text-slate-950 font-black text-xs inline-flex items-center gap-1.5"
            >
              <Share2 className="w-3.5 h-3.5" /> Match Poster
            </button>
          </div>

          <div className="grid grid-cols-3 items-center gap-2 p-3 bg-slate-950 border-b border-slate-800">
            <div className="flex items-center gap-2 min-w-0">
              <TeamBadge name={match.team1Name} logoUrl={match.team1LogoUrl} accent="bg-emerald-500/20 border-emerald-500/40 text-emerald-300" />
              <div className="min-w-0">
                <div className="text-xs font-black text-white truncate">{match.team1Name}</div>
                <div className="text-[10px] text-slate-400">
                  TF: {state.team1?.teamFouls ?? 0} {state.team1?.inBonus ? '• BONUS' : ''}
                </div>
              </div>
            </div>
            <div className="text-center text-2xl sm:text-3xl font-black tabular-nums text-white">
              <span className="text-emerald-400">{state.team1Total ?? 0}</span>
              <span className="text-slate-600 mx-1.5">-</span>
              <span className="text-amber-400">{state.team2Total ?? 0}</span>
            </div>
            <div className="flex items-center justify-end gap-2 min-w-0 text-right">
              <div className="min-w-0">
                <div className="text-xs font-black text-white truncate">{match.team2Name}</div>
                <div className="text-[10px] text-slate-400">
                  TF: {state.team2?.teamFouls ?? 0} {state.team2?.inBonus ? '• BONUS' : ''}
                </div>
              </div>
              <TeamBadge name={match.team2Name} logoUrl={match.team2LogoUrl} accent="bg-amber-500/20 border-amber-500/40 text-amber-300" />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs sm:text-sm text-left">
              <thead className="bg-slate-950/60 text-slate-400 text-xs uppercase border-b border-slate-800">
                <tr>
                  <th className="px-4 py-3 sticky left-0 bg-brand-navy z-10">Team</th>
                  {Object.keys(quarters).map((q) => (
                    <th key={q} className="px-4 py-3 text-center">{q}</th>
                  ))}
                  <th className="px-4 py-3 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                <tr>
                  <td className="px-4 py-3 font-bold text-white sticky left-0 bg-brand-card z-10">{match.team1Name}</td>
                  {Object.values(quarters).map((q: any, i) => (
                    <td key={i} className="px-4 py-3 text-center tabular-nums text-slate-200">{q.team1}</td>
                  ))}
                  <td className="px-4 py-3 text-right font-black text-emerald-400 tabular-nums">{state.team1Total ?? 0}</td>
                </tr>
                <tr>
                  <td className="px-4 py-3 font-bold text-white sticky left-0 bg-brand-card z-10">{match.team2Name}</td>
                  {Object.values(quarters).map((q: any, i) => (
                    <td key={i} className="px-4 py-3 text-center tabular-nums text-slate-200">{q.team2}</td>
                  ))}
                  <td className="px-4 py-3 text-right font-black text-amber-400 tabular-nums">{state.team2Total ?? 0}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <EmptyState
          title="Basketball Game Not Started"
          description="Quarter scores and box score stats populate as scoring events are logged."
        />
      )}

      {/* Milestones */}
      {milestones.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {milestones.map((m, i) => (
            <div key={i} className="px-3 py-1.5 rounded-xl bg-amber-500/15 border border-amber-400/50 text-amber-200 text-xs font-black inline-flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              {m.type.replace(/_/g, ' ')}: {m.playerName} {m.value ? `(${m.value})` : ''}
            </div>
          ))}
        </div>
      )}

      {/* Spotlights */}
      {(state.topScorer || state.topRebounder || state.mvpPlayer) && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          {state.topScorer && (
            <div className="bg-brand-card border border-emerald-500/30 rounded-2xl p-3.5 space-y-1">
              <div className="text-[10px] font-black uppercase text-emerald-400 inline-flex items-center gap-1"><Flame className="w-3.5 h-3.5" /> Top Scorer</div>
              <div className="font-black text-white text-sm truncate">{state.topScorer.playerName}</div>
              <div className="text-slate-300">{state.topScorer.pts} PTS</div>
            </div>
          )}
          {state.topRebounder && (
            <div className="bg-brand-card border border-cyan-500/30 rounded-2xl p-3.5 space-y-1">
              <div className="text-[10px] font-black uppercase text-cyan-400 inline-flex items-center gap-1"><Target className="w-3.5 h-3.5" /> Top Rebounder</div>
              <div className="font-black text-white text-sm truncate">{state.topRebounder.playerName}</div>
              <div className="text-slate-300">{state.topRebounder.reb} REB</div>
            </div>
          )}
          {state.mvpPlayer && (
            <div className="bg-brand-card border border-amber-500/30 rounded-2xl p-3.5 space-y-1">
              <div className="text-[10px] font-black uppercase text-amber-400 inline-flex items-center gap-1"><Trophy className="w-3.5 h-3.5" /> Efficiency (PIR) MVP</div>
              <div className="font-black text-white text-sm truncate">{state.mvpPlayer.playerName}</div>
              <div className="text-slate-300">PIR: <strong className="text-amber-300">{state.mvpPlayer.pir}</strong></div>
            </div>
          )}
        </div>
      )}

      {/* Shot Chart Heatmap (only when coordinates recorded!) */}
      {shotChart.length > 0 && (
        <div className="bg-brand-card border border-slate-800 rounded-2xl p-4 space-y-2 text-xs">
          <div className="font-black text-white">Shot Chart ({shotChart.length} tracked shots)</div>
          <svg viewBox="0 0 100 60" className="w-full max-w-md h-44 rounded-lg bg-slate-950 border border-slate-800 mx-auto">
            <rect x="2" y="2" width="96" height="56" fill="none" stroke="#475569" strokeWidth="0.7" />
            <rect x="34" y="2" width="32" height="26" fill="none" stroke="#475569" strokeWidth="0.7" />
            <path d="M 10 2 Q 50 58 90 2" fill="none" stroke="#475569" strokeWidth="0.8" />
            {shotChart.map((sc, idx) => (
              <circle key={idx} cx={sc.x} cy={sc.y} r="2.2" fill={sc.made ? '#10b981' : '#f43f5e'} fillOpacity="0.85" />
            ))}
          </svg>
          <div className="text-center text-[10px] text-slate-400">Green = Made • Red = Missed</div>
        </div>
      )}

      {/* Full Box Score Table */}
      {boxRows.length > 0 && (
        <div className="bg-brand-card border border-slate-800 rounded-2xl overflow-hidden">
          <div className="px-4 py-3 bg-brand-navy border-b border-slate-800 flex items-center gap-1.5">
            <Award className="w-4 h-4 text-amber-400" />
            <h3 className="font-black text-white text-sm">Player Box Score</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-[11px] text-left">
              <thead className="bg-slate-950/60 text-slate-400 uppercase border-b border-slate-800">
                <tr>
                  <th className="px-3 py-2.5 sticky left-0 bg-brand-navy z-10">Player</th>
                  <th className="px-2 py-2.5 text-right">PTS</th>
                  <th className="px-2 py-2.5 text-right">REB</th>
                  <th className="px-2 py-2.5 text-right">AST</th>
                  <th className="px-2 py-2.5 text-right">STL/BLK</th>
                  <th className="px-2 py-2.5 text-right">TO</th>
                  <th className="px-2 py-2.5 text-right">FG%</th>
                  <th className="px-2 py-2.5 text-right">3P%</th>
                  <th className="px-2 py-2.5 text-right">FT%</th>
                  <th className="px-2 py-2.5 text-right">eFG%</th>
                  <th className="px-2 py-2.5 text-right">PIR</th>
                  <th className="px-3 py-2.5 text-right">PF</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {boxRows.map((p) => (
                  <tr key={p.name}>
                    <td className="px-3 py-2.5 font-bold text-white sticky left-0 bg-brand-card z-10 whitespace-nowrap">
                      {p.name}
                      {p.tripleDouble && <span className="ml-1 px-1 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[9px] font-black">TD</span>}
                      {!p.tripleDouble && p.doubleDouble && <span className="ml-1 px-1 py-0.5 rounded bg-cyan-500/20 text-cyan-300 text-[9px] font-black">DD</span>}
                    </td>
                    <td className="px-2 py-2.5 text-right font-black text-emerald-400 tabular-nums">{p.pts ?? 0}</td>
                    <td className="px-2 py-2.5 text-right text-slate-200 tabular-nums">{p.reb ?? 0}</td>
                    <td className="px-2 py-2.5 text-right text-cyan-300 tabular-nums">{p.ast ?? 0}</td>
                    <td className="px-2 py-2.5 text-right text-slate-300 tabular-nums">{p.stl ?? 0}/{p.blk ?? 0}</td>
                    <td className="px-2 py-2.5 text-right text-rose-300 tabular-nums">{p.tov ?? 0}</td>
                    <td className="px-2 py-2.5 text-right tabular-nums">{p.fgPct ?? 0}%</td>
                    <td className="px-2 py-2.5 text-right tabular-nums">{p.fg3Pct ?? 0}%</td>
                    <td className="px-2 py-2.5 text-right tabular-nums">{p.ftPct ?? 0}%</td>
                    <td className="px-2 py-2.5 text-right tabular-nums">{p.efgPct ?? 0}%</td>
                    <td className="px-2 py-2.5 text-right font-black text-amber-300 tabular-nums">{p.pir ?? 0}</td>
                    <td className="px-3 py-2.5 text-right text-amber-400 font-bold tabular-nums">{p.pf ?? 0}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Recent Event Log with EN / Tamil Toggle */}
      {activeEvents.length > 0 && (
        <div className="bg-brand-card border border-slate-800 rounded-2xl p-4 space-y-2 text-xs">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-black text-white">Play-by-Play Log</h3>
            <div className="flex gap-1">
              {(['en', 'ta'] as const).map((l) => (
                <button key={l} type="button" onClick={() => setCommLang(l)} className={`px-2.5 py-1 rounded-lg font-bold text-[11px] ${commLang === l ? 'bg-emerald-500 text-slate-950' : 'bg-slate-800 text-slate-300'}`}>
                  {l === 'ta' ? 'தமிழ்' : 'EN'}
                </button>
              ))}
            </div>
          </div>
          {activeEvents.slice(0, 12).map((ev: any) => (
            <div key={ev.id} className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 flex justify-between gap-2 text-slate-200">
              <span>{commLang === 'ta' && ev.commentaryTa ? ev.commentaryTa : ev.commentary}</span>
              <span className="text-emerald-300 font-black shrink-0">{ev.value ? `+${ev.value}` : ev.eventType.replace(/_/g, ' ')}</span>
            </div>
          ))}
        </div>
      )}

      {/* Shareable Basketball Poster Modal */}
      {posterOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-gradient-to-br from-slate-950 via-slate-900 to-amber-950 border border-amber-500/40 rounded-3xl p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-black uppercase tracking-widest text-amber-300">Sports Ghuru • Official Basketball Card</span>
              <button type="button" onClick={() => setPosterOpen(false)} aria-label="Close poster" className="p-1.5 rounded-lg bg-slate-800 text-slate-300">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex items-center justify-between gap-3 bg-slate-950/70 border border-slate-800 rounded-2xl p-4">
              <div className="flex flex-col items-center gap-1.5 flex-1 min-w-0">
                <TeamBadge name={match.team1Name} logoUrl={match.team1LogoUrl} accent="bg-emerald-500/20 border-emerald-500/40 text-emerald-300" />
                <span className="text-[11px] font-black text-white truncate max-w-full">{match.team1Name}</span>
                <span className="text-3xl font-black text-emerald-400 tabular-nums">{state.team1Total ?? 0}</span>
              </div>
              <span className="text-xs font-black text-slate-500">VS</span>
              <div className="flex flex-col items-center gap-1.5 flex-1 min-w-0">
                <TeamBadge name={match.team2Name} logoUrl={match.team2LogoUrl} accent="bg-amber-500/20 border-amber-500/40 text-amber-300" />
                <span className="text-[11px] font-black text-white truncate max-w-full">{match.team2Name}</span>
                <span className="text-3xl font-black text-amber-400 tabular-nums">{state.team2Total ?? 0}</span>
              </div>
            </div>
            {milestones.length > 0 && (
              <div className="p-3 rounded-2xl bg-slate-950/60 border border-slate-800 text-[11px] text-amber-300 font-black space-y-1">
                {milestones.slice(0, 3).map((m, idx) => (
                  <div key={idx}>★ {m.type.replace(/_/g, ' ')}: {m.playerName}</div>
                ))}
              </div>
            )}
            <button type="button" onClick={() => window.print()} className="w-full min-h-[42px] rounded-xl bg-amber-500 text-slate-950 font-black text-xs">
              Print / Save Poster Card
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
