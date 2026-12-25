import React, { useMemo, useState } from 'react';
import { Award, Printer, ShieldAlert, X } from 'lucide-react';
import { EmptyState } from '../../ui/States.js';
import { generateBilingualEventCommentary } from '@sports-ghuru/shared';

interface TableTennisScorecardViewProps {
  match: any;
}

export const TableTennisScorecardView: React.FC<TableTennisScorecardViewProps> = ({ match }) => {
  const [lang, setLang] = useState<'en' | 'ta'>('en');
  const [showPoster, setShowPoster] = useState(false);

  const state = match?.state || {};
  const games: any[] = Array.isArray(state.games) ? state.games : [];
  const milestones: any[] = Array.isArray(state.milestones) ? state.milestones : [];
  const cards: any[] = Array.isArray(state.cards) ? state.cards : [];
  const events: any[] = Array.isArray(match?.events) ? [...match.events].filter((e) => !e.isReverted).slice(-12).reverse() : [];

  const playerRows = useMemo<Array<Record<string, any>>>(() => {
    const raw = match?.playerStats || state.playerStats || {};
    return Object.entries(raw).map(([name, s]: [string, any]) => ({ name, ...(s || {}) }));
  }, [match?.playerStats, state.playerStats]);

  if (games.length === 0) {
    return (
      <EmptyState
        title="Table Tennis Match Not Started"
        description="Game scores, service order, expedite status, and stats populate once play begins."
      />
    );
  }

  return (
    <div className="space-y-5">
      <div className="bg-brand-card border border-slate-800 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          {state.currentServer && (
            <span className="font-bold text-emerald-300">● Serve: {state.currentServer}</span>
          )}
          {state.expediteActive && (
            <span className="px-2.5 py-1 rounded-lg bg-amber-500 text-slate-950 font-black uppercase">Expedite</span>
          )}
          {state.timeoutsLeft && (
            <span className="px-2 py-1 rounded-lg bg-slate-950 border border-slate-700 text-cyan-300 font-bold">
              TO Left: {state.timeoutsLeft.team1}-{state.timeoutsLeft.team2}
            </span>
          )}
          {state.matchPointTeam && (
            <span className="px-2.5 py-1 rounded-lg bg-rose-600 text-white font-black uppercase">Match Pt: {state.matchPointTeam}</span>
          )}
        </div>
        <button
          type="button"
          onClick={() => setShowPoster(true)}
          className="min-h-[34px] px-3 rounded-xl bg-cyan-500/15 border border-cyan-500/40 text-cyan-300 font-black inline-flex items-center gap-1"
        >
          <Printer className="w-3.5 h-3.5" /> Poster / Sheet
        </button>
      </div>

      {/* Game-by-Game Scoreboard */}
      <div className="bg-brand-card border border-slate-800 rounded-2xl overflow-hidden">
        <div className="px-5 py-3.5 bg-brand-navy border-b border-slate-800 flex items-center justify-between">
          <h2 className="font-black text-white text-base">
            ITTF Game-by-Game Scoreboard ({state.presetKey || 'ITTF_BO5'})
          </h2>
          <span className="text-[11px] font-bold text-slate-400">Lets: {state.letsCount ?? 0}</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs sm:text-sm text-left">
            <thead className="bg-slate-950/60 text-slate-400 text-xs uppercase border-b border-slate-800">
              <tr>
                <th className="px-4 py-3 sticky left-0 bg-brand-navy z-10">Player / Pair</th>
                {games.map((g: any) => (
                  <th key={g.gameNumber} className="px-4 py-3 text-center">G{g.gameNumber}</th>
                ))}
                <th className="px-4 py-3 text-center">Total Pts</th>
                <th className="px-4 py-3 text-right">Games</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              <tr>
                <td className="px-4 py-3.5 font-bold text-white sticky left-0 bg-brand-card z-10">{match.team1Name}</td>
                {games.map((g: any) => (
                  <td key={g.gameNumber} className={`px-4 py-3.5 text-center font-black tabular-nums ${g.team1Points > g.team2Points ? 'text-emerald-400' : 'text-slate-300'}`}>
                    {g.team1Points}
                  </td>
                ))}
                <td className="px-4 py-3.5 text-center font-bold text-slate-300 tabular-nums">{state.totalPointsWon?.team1 ?? 0}</td>
                <td className="px-4 py-3.5 text-right font-black text-emerald-400 tabular-nums">{state.team1GamesWon ?? 0}</td>
              </tr>
              <tr>
                <td className="px-4 py-3.5 font-bold text-white sticky left-0 bg-brand-card z-10">{match.team2Name}</td>
                {games.map((g: any) => (
                  <td key={g.gameNumber} className={`px-4 py-3.5 text-center font-black tabular-nums ${g.team2Points > g.team1Points ? 'text-amber-400' : 'text-slate-300'}`}>
                    {g.team2Points}
                  </td>
                ))}
                <td className="px-4 py-3.5 text-center font-bold text-slate-300 tabular-nums">{state.totalPointsWon?.team2 ?? 0}</td>
                <td className="px-4 py-3.5 text-right font-black text-amber-400 tabular-nums">{state.team2GamesWon ?? 0}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Milestones & Cards */}
      {(milestones.length > 0 || cards.length > 0) && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div className="bg-brand-card border border-slate-800 rounded-2xl p-4 space-y-2">
            <div className="font-black text-white uppercase flex items-center gap-1.5">
              <Award className="w-4 h-4 text-amber-400" /> Milestones
            </div>
            {milestones.map((m, i) => (
              <div key={i} className="px-3 py-1.5 rounded-xl bg-amber-500/15 border border-amber-500/35 text-amber-200 font-bold">
                {m.label}: <strong className="text-white">{m.teamName}</strong> ({m.detail})
              </div>
            ))}
          </div>
          {cards.length > 0 && (
            <div className="bg-brand-card border border-slate-800 rounded-2xl p-4 space-y-2">
              <div className="font-black text-rose-300 uppercase flex items-center gap-1.5">
                <ShieldAlert className="w-4 h-4" /> Cards &amp; Conduct
              </div>
              {cards.map((c, i) => (
                <div key={i} className="text-slate-300">
                  <strong>{c.card}</strong> • {c.playerName} (G{c.gameNumber}): {c.reason}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tagged-Only Player Stats */}
      {playerRows.length > 0 && (
        <div className="bg-brand-card border border-slate-800 rounded-2xl overflow-hidden">
          <div className="px-5 py-3 bg-brand-navy border-b border-slate-800 font-black text-white text-sm">
            Player Stats (Tagged Events Only)
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-950/60 text-slate-400 uppercase border-b border-slate-800">
                <tr>
                  <th className="px-4 py-2.5">Player</th>
                  <th className="px-3 py-2.5 text-center">Pts</th>
                  <th className="px-3 py-2.5 text-center">Aces</th>
                  <th className="px-3 py-2.5 text-center">FH</th>
                  <th className="px-3 py-2.5 text-center">BH</th>
                  <th className="px-3 py-2.5 text-center">Edge</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {playerRows.map((p) => (
                  <tr key={p.name}>
                    <td className="px-4 py-2.5 font-bold text-white">{p.name}</td>
                    <td className="px-3 py-2.5 text-center font-black text-emerald-400 tabular-nums">{p.pointsWon ?? 0}</td>
                    <td className="px-3 py-2.5 text-center tabular-nums">{p.aces ?? 0}</td>
                    <td className="px-3 py-2.5 text-center tabular-nums">{p.forehandWinners ?? 0}</td>
                    <td className="px-3 py-2.5 text-center tabular-nums">{p.backhandWinners ?? 0}</td>
                    <td className="px-3 py-2.5 text-center tabular-nums">{p.edgeBalls ?? 0}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Bilingual EN / தமிழ் Log */}
      {events.length > 0 && (
        <div className="bg-brand-card border border-slate-800 rounded-2xl p-4 space-y-3 text-xs">
          <div className="flex items-center justify-between">
            <h3 className="font-black text-white uppercase">Recent Point Log</h3>
            <div className="flex gap-1">
              <button type="button" onClick={() => setLang('en')} className={`px-2.5 py-1 rounded-lg font-bold ${lang === 'en' ? 'bg-emerald-500 text-slate-950' : 'bg-slate-950 text-slate-300 border border-slate-800'}`}>EN</button>
              <button type="button" onClick={() => setLang('ta')} className={`px-2.5 py-1 rounded-lg font-bold ${lang === 'ta' ? 'bg-emerald-500 text-slate-950' : 'bg-slate-950 text-slate-300 border border-slate-800'}`}>தமிழ்</button>
            </div>
          </div>
          <div className="space-y-1.5">
            {events.map((ev: any, idx: number) => {
              let parsedPayload: Record<string, any> = {};
              try { parsedPayload = typeof ev.payloadJson === 'string' ? JSON.parse(ev.payloadJson) : (ev.payload || {}); } catch { parsedPayload = {}; }
              const formatted = generateBilingualEventCommentary({
                sport: 'Table Tennis',
                eventType: ev.eventType,
                sequenceNo: ev.sequenceNo,
                actorName: ev.actorName,
                teamName: ev.teamName,
                value: ev.value,
                payload: parsedPayload,
                customCommentary: ev.commentary,
              });
              return (
                <div key={ev.id || idx} className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 text-slate-200">
                  {lang === 'ta' ? formatted.commentaryTa : formatted.commentaryEn}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Printable Scorecard & Poster Modal */}
      {showPoster && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="bg-slate-950 border border-slate-700 rounded-3xl max-w-lg w-full p-6 space-y-4 text-sm text-white relative">
            <button type="button" onClick={() => setShowPoster(false)} aria-label="Close poster" className="absolute top-4 right-4 p-2 rounded-full bg-slate-800 text-slate-300">
              <X className="w-4 h-4" />
            </button>
            <div className="text-center space-y-1">
              <div className="text-[10px] font-black tracking-widest uppercase text-cyan-400">
                Sports Ghuru • Official Table Tennis Scorecard
              </div>
              <h3 className="text-xl font-black">{match.team1Name} vs {match.team2Name}</h3>
              <div className="text-xs text-slate-400">
                {state.category || 'MS'} • {state.presetKey || 'ITTF_BO5'} • {games.map((g) => `${g.team1Points}-${g.team2Points}`).join(', ')}
              </div>
            </div>
            {match.resultSummary && (
              <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-center font-black">
                {match.resultSummary}
              </div>
            )}
            <div className="text-[11px] text-slate-400 text-center border-t border-slate-800 pt-2">
              Expedite: {state.expediteActive ? 'YES' : 'NO'} • Cards: {cards.length} • Lets: {state.letsCount ?? 0}
            </div>
            <button type="button" onClick={() => window.print()} className="w-full min-h-[42px] rounded-xl bg-cyan-500 text-slate-950 font-black inline-flex items-center justify-center gap-2">
              <Printer className="w-4 h-4" /> Print / Save PDF
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
