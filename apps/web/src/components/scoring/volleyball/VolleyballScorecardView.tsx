import React, { useMemo, useState } from 'react';
import { Award, Share2, Sparkles, X } from 'lucide-react';
import { EmptyState } from '../../ui/States.js';
import { ServerClockBanner } from '../shared/ServerClockBanner.js';

interface VolleyballScorecardViewProps {
  match: any;
  activeEvents: any[];
}

function TeamBadge({ name, logoUrl, accent }: { name: string; logoUrl?: string | null; accent: string }) {
  const initials = String(name || 'VB')
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('');
  if (logoUrl) {
    return <img src={logoUrl} alt={name} className="w-10 h-10 rounded-xl object-cover border border-slate-700 bg-slate-900 shrink-0" />;
  }
  return <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-black text-xs border shrink-0 ${accent}`}>{initials || 'VB'}</div>;
}

export const VolleyballScorecardView: React.FC<VolleyballScorecardViewProps> = ({ match, activeEvents }) => {
  const [commLang, setCommLang] = useState<'en' | 'ta'>('en');
  const [posterOpen, setPosterOpen] = useState(false);

  const state = match?.state || {};
  const sets: any[] = Array.isArray(state.sets) ? state.sets : [];
  const milestones: any[] = Array.isArray(state.milestones) ? state.milestones : [];

  const playerRows = useMemo<Array<Record<string, any>>>(() => {
    const raw = (match?.playerStats || {}) as Record<string, Record<string, any>>;
    return Object.entries(raw)
      .map(([name, s]) => ({ name, ...s }) as Record<string, any>)
      .sort((a, b) => Number(b.points || 0) - Number(a.points || 0));
  }, [match?.playerStats]);

  const subsAndLibero = activeEvents.filter((e) =>
    ['SUBSTITUTION', 'LIBERO_REPLACE', 'SANCTION', 'CHALLENGE', 'TIMEOUT'].includes(e.eventType)
  );

  return (
    <div className="space-y-5">
      {match?.id && <ServerClockBanner matchId={match.id} sport="Volleyball" readOnly />}

      {sets.length > 0 ? (
        <div className="bg-brand-card border border-slate-800 rounded-2xl overflow-hidden">
          <div className="px-4 sm:px-5 py-3.5 bg-brand-navy border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-black text-white text-base">Set-by-Set Breakdown</h2>
              <p className="text-[11px] text-emerald-400 font-bold">
                {state.isBeach ? 'FIVB Beach 2v2' : `Best of ${state.bestOfSets || 5}`}
                {state.servingTeam ? ` • Serving: ${state.servingTeam}` : ''}
                {state.matchPointTeam ? ` • MATCH PT: ${state.matchPointTeam}` : state.setPointTeam ? ` • SET PT: ${state.setPointTeam}` : ''}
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
              <span className="text-xs font-black text-white truncate">{match.team1Name}</span>
            </div>
            <div className="text-center text-2xl font-black tabular-nums text-white">
              <span className="text-emerald-400">{state.team1SetsWon ?? 0}</span>
              <span className="text-slate-600 mx-1.5">-</span>
              <span className="text-amber-400">{state.team2SetsWon ?? 0}</span>
            </div>
            <div className="flex items-center justify-end gap-2 min-w-0 text-right">
              <span className="text-xs font-black text-white truncate">{match.team2Name}</span>
              <TeamBadge name={match.team2Name} logoUrl={match.team2LogoUrl} accent="bg-amber-500/20 border-amber-500/40 text-amber-300" />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs sm:text-sm text-left">
              <thead className="bg-slate-950/60 text-slate-400 text-xs uppercase border-b border-slate-800">
                <tr>
                  <th className="px-4 py-3 sticky left-0 bg-brand-navy z-10">Team</th>
                  {sets.map((s: any) => (
                    <th key={s.setNumber} className="px-4 py-3 text-center">Set {s.setNumber}</th>
                  ))}
                  <th className="px-4 py-3 text-right">Sets Won</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                <tr>
                  <td className="px-4 py-3 font-bold text-white sticky left-0 bg-brand-card z-10">{match.team1Name}</td>
                  {sets.map((s: any) => (
                    <td key={s.setNumber} className={`px-4 py-3 text-center font-black tabular-nums ${s.team1Points > s.team2Points ? 'text-emerald-400' : 'text-slate-300'}`}>
                      {s.team1Points}
                    </td>
                  ))}
                  <td className="px-4 py-3 text-right font-black text-emerald-400 tabular-nums">{state.team1SetsWon ?? 0}</td>
                </tr>
                <tr>
                  <td className="px-4 py-3 font-bold text-white sticky left-0 bg-brand-card z-10">{match.team2Name}</td>
                  {sets.map((s: any) => (
                    <td key={s.setNumber} className={`px-4 py-3 text-center font-black tabular-nums ${s.team2Points > s.team1Points ? 'text-amber-400' : 'text-slate-300'}`}>
                      {s.team2Points}
                    </td>
                  ))}
                  <td className="px-4 py-3 text-right font-black text-amber-400 tabular-nums">{state.team2SetsWon ?? 0}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <EmptyState title="Volleyball Sets Not Started" description="Set scores and 6-zone rotations appear once play begins." />
      )}

      {/* Milestones */}
      {milestones.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {milestones.map((m, i) => (
            <div key={i} className="px-3 py-1.5 rounded-xl bg-amber-500/15 border border-amber-400/50 text-amber-200 text-xs font-black inline-flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              {m.type.replace(/_/g, ' ')}: {m.playerName} ({m.value})
            </div>
          ))}
        </div>
      )}

      {/* Player Stats Table */}
      {playerRows.length > 0 && (
        <div className="bg-brand-card border border-slate-800 rounded-2xl overflow-hidden">
          <div className="px-4 py-3 bg-brand-navy border-b border-slate-800 flex items-center gap-1.5">
            <Award className="w-4 h-4 text-amber-400" />
            <h3 className="font-black text-white text-sm">Player Statistics</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] text-[11px] text-left">
              <thead className="bg-slate-950/60 text-slate-400 uppercase border-b border-slate-800">
                <tr>
                  <th className="px-3 py-2.5 sticky left-0 bg-brand-navy z-10">Player</th>
                  <th className="px-2 py-2.5 text-right">PTS</th>
                  <th className="px-2 py-2.5 text-right">Kills</th>
                  <th className="px-2 py-2.5 text-right">Err</th>
                  <th className="px-2 py-2.5 text-right">Hit%</th>
                  <th className="px-2 py-2.5 text-right">Ace</th>
                  <th className="px-2 py-2.5 text-right">Blk</th>
                  <th className="px-2 py-2.5 text-right">Dig</th>
                  <th className="px-2 py-2.5 text-right">Ast</th>
                  <th className="px-3 py-2.5 text-right">MVP</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {playerRows.map((p) => (
                  <tr key={p.name}>
                    <td className="px-3 py-2.5 font-bold text-white sticky left-0 bg-brand-card z-10 whitespace-nowrap">{p.name}</td>
                    <td className="px-2 py-2.5 text-right font-black text-emerald-400 tabular-nums">{p.points ?? 0}</td>
                    <td className="px-2 py-2.5 text-right tabular-nums text-slate-200">{p.kills ?? 0}</td>
                    <td className="px-2 py-2.5 text-right tabular-nums text-rose-300">{p.attackErrors ?? 0}</td>
                    <td className="px-2 py-2.5 text-right tabular-nums">{p.hittingPct ?? 0}%</td>
                    <td className="px-2 py-2.5 text-right tabular-nums text-blue-300">{p.aces ?? 0}</td>
                    <td className="px-2 py-2.5 text-right tabular-nums text-cyan-300">{p.blocks ?? 0}</td>
                    <td className="px-2 py-2.5 text-right tabular-nums text-slate-300">{p.digs ?? 0}</td>
                    <td className="px-2 py-2.5 text-right tabular-nums text-slate-300">{p.assists ?? 0}</td>
                    <td className="px-3 py-2.5 text-right font-black text-amber-300 tabular-nums">{p.mvpScore ?? 0}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Rotation Overview */}
      {(state.team1?.rotation?.length > 0 || state.team2?.rotation?.length > 0) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[
            { name: match.team1Name, rot: state.team1?.rotation || [] },
            { name: match.team2Name, rot: state.team2?.rotation || [] },
          ].map((side) => (
            <div key={side.name} className="bg-brand-card border border-slate-800 rounded-2xl p-4 space-y-3">
              <div className="font-black text-sm text-cyan-300">{side.name} {state.isBeach ? 'Pair' : 'Rotation (Z1–Z6)'}</div>
              <div className={`grid gap-2 ${state.isBeach ? 'grid-cols-2' : 'grid-cols-3'}`}>
                {side.rot.map((player: string, idx: number) => (
                  <div key={`${player}-${idx}`} className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 text-center">
                    <div className="text-[10px] font-black text-cyan-400">Zone {idx + 1}</div>
                    <div className="text-xs font-bold text-white truncate mt-0.5">{player}</div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Officials / Subs Log with EN / Tamil Toggle */}
      {subsAndLibero.length > 0 && (
        <div className="bg-brand-card border border-slate-800 rounded-2xl p-4 space-y-2 text-xs">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-black text-white">Subs, Libero, Sanctions &amp; Challenges</h3>
            <div className="flex gap-1">
              {(['en', 'ta'] as const).map((l) => (
                <button key={l} type="button" onClick={() => setCommLang(l)} className={`px-2.5 py-1 rounded-lg font-bold text-[11px] ${commLang === l ? 'bg-emerald-500 text-slate-950' : 'bg-slate-800 text-slate-300'}`}>
                  {l === 'ta' ? 'தமிழ்' : 'EN'}
                </button>
              ))}
            </div>
          </div>
          {subsAndLibero.map((ev: any) => (
            <div key={ev.id} className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-300">
              <strong className="text-cyan-300 mr-2">{ev.eventType.replace(/_/g, ' ')}</strong>
              {commLang === 'ta' && ev.commentaryTa ? ev.commentaryTa : ev.commentary}
            </div>
          ))}
        </div>
      )}

      {/* Shareable Volleyball Poster Modal */}
      {posterOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-gradient-to-br from-slate-950 via-slate-900 to-cyan-950 border border-cyan-500/40 rounded-3xl p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-black uppercase tracking-widest text-cyan-300">Sports Ghuru • Official Volleyball Card</span>
              <button type="button" onClick={() => setPosterOpen(false)} aria-label="Close poster" className="p-1.5 rounded-lg bg-slate-800 text-slate-300">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex items-center justify-between gap-3 bg-slate-950/70 border border-slate-800 rounded-2xl p-4">
              <div className="flex flex-col items-center gap-1.5 flex-1 min-w-0">
                <TeamBadge name={match.team1Name} logoUrl={match.team1LogoUrl} accent="bg-emerald-500/20 border-emerald-500/40 text-emerald-300" />
                <span className="text-[11px] font-black text-white truncate max-w-full">{match.team1Name}</span>
                <span className="text-3xl font-black text-emerald-400 tabular-nums">{state.team1SetsWon ?? 0}</span>
              </div>
              <span className="text-xs font-black text-slate-500">SETS</span>
              <div className="flex flex-col items-center gap-1.5 flex-1 min-w-0">
                <TeamBadge name={match.team2Name} logoUrl={match.team2LogoUrl} accent="bg-amber-500/20 border-amber-500/40 text-amber-300" />
                <span className="text-[11px] font-black text-white truncate max-w-full">{match.team2Name}</span>
                <span className="text-3xl font-black text-amber-400 tabular-nums">{state.team2SetsWon ?? 0}</span>
              </div>
            </div>
            <div className="flex flex-wrap justify-center gap-1.5">
              {sets.map((s) => (
                <span key={s.setNumber} className="px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-800 text-[11px] font-bold text-slate-200 tabular-nums">
                  S{s.setNumber}: {s.team1Points}-{s.team2Points}
                </span>
              ))}
            </div>
            <button type="button" onClick={() => window.print()} className="w-full min-h-[42px] rounded-xl bg-cyan-500 text-slate-950 font-black text-xs">
              Print / Save Poster Card
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
