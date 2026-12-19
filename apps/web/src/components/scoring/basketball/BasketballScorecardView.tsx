import React from 'react';
import { EmptyState } from '../../ui/States.js';

interface BasketballScorecardViewProps {
  match: any;
  activeEvents: any[];
}

export const BasketballScorecardView: React.FC<BasketballScorecardViewProps> = ({ match, activeEvents }) => {
  const state = match?.state || {};
  const quarters = state.quarters || null;

  // Compute authentic player box score strictly from recorded events
  const playerMap = new Map<
    string,
    { name: string; team: string; pts: number; twoPt: number; threePt: number; ft: number; reb: number; ast: number; fouls: number }
  >();

  for (const ev of activeEvents) {
    const actor = ev.actorName;
    if (!actor || actor === match.team1Name || actor === match.team2Name) continue;
    const cur = playerMap.get(actor) || {
      name: actor,
      team: ev.teamName || '',
      pts: 0,
      twoPt: 0,
      threePt: 0,
      ft: 0,
      reb: 0,
      ast: 0,
      fouls: 0,
    };
    if (ev.eventType === 'TWO_POINTER') {
      cur.twoPt += 1;
      cur.pts += 2;
    } else if (ev.eventType === 'THREE_POINTER') {
      cur.threePt += 1;
      cur.pts += 3;
    } else if (ev.eventType === 'FREE_THROW') {
      cur.ft += 1;
      cur.pts += 1;
    } else if (ev.eventType === 'REBOUND') cur.reb += 1;
    else if (ev.eventType === 'ASSIST') cur.ast += 1;
    else if (ev.eventType === 'FOUL') cur.fouls += 1;
    playerMap.set(actor, cur);
  }
  const boxRows = Array.from(playerMap.values()).sort((a, b) => b.pts - a.pts);

  return (
    <div className="space-y-5">
      {quarters ? (
        <div className="bg-brand-card border border-slate-800 rounded-2xl overflow-hidden">
          <div className="px-5 py-3.5 bg-brand-navy border-b border-slate-800 flex items-center justify-between">
            <h2 className="font-black text-white text-base">Quarter Breakdown</h2>
            <span className="text-xs font-bold text-amber-300">Active: {state.currentQuarter || 'Q1'}</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs sm:text-sm text-left">
              <thead className="bg-slate-950/60 text-slate-400 text-xs uppercase border-b border-slate-800">
                <tr>
                  <th className="px-4 py-3 sticky left-0 bg-brand-navy z-10">Team</th>
                  {Object.keys(quarters).map((q) => (
                    <th key={q} className="px-4 py-3 text-center">
                      {q}
                    </th>
                  ))}
                  <th className="px-4 py-3 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                <tr>
                  <td className="px-4 py-3 font-bold text-white sticky left-0 bg-brand-card z-10">{match.team1Name}</td>
                  {Object.values(quarters).map((q: any, i) => (
                    <td key={i} className="px-4 py-3 text-center tabular-nums text-slate-200">
                      {q.team1}
                    </td>
                  ))}
                  <td className="px-4 py-3 text-right font-black text-emerald-400 tabular-nums">{state.team1Total ?? 0}</td>
                </tr>
                <tr>
                  <td className="px-4 py-3 font-bold text-white sticky left-0 bg-brand-card z-10">{match.team2Name}</td>
                  {Object.values(quarters).map((q: any, i) => (
                    <td key={i} className="px-4 py-3 text-center tabular-nums text-slate-200">
                      {q.team2}
                    </td>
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

      {boxRows.length > 0 && (
        <div className="bg-brand-card border border-slate-800 rounded-2xl overflow-hidden">
          <div className="px-5 py-3.5 bg-brand-navy border-b border-slate-800">
            <h3 className="font-black text-white text-sm sm:text-base">Player Box Score</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs sm:text-sm text-left">
              <thead className="bg-slate-950/60 text-slate-400 text-xs uppercase border-b border-slate-800">
                <tr>
                  <th className="px-4 py-3 sticky left-0 bg-brand-navy z-10">Player</th>
                  <th className="px-3 py-3 text-right">PTS</th>
                  <th className="hidden sm:table-cell px-3 py-3 text-right">2PT</th>
                  <th className="px-3 py-3 text-right">3PT</th>
                  <th className="hidden sm:table-cell px-3 py-3 text-right">FT</th>
                  <th className="hidden sm:table-cell px-3 py-3 text-right">REB</th>
                  <th className="px-3 py-3 text-right">AST</th>
                  <th className="px-4 py-3 text-right">PF</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {boxRows.map((p) => (
                  <tr key={p.name}>
                    <td className="px-4 py-3 font-bold text-white sticky left-0 bg-brand-card z-10 whitespace-nowrap">
                      {p.name} <span className="text-xs text-slate-400 font-normal">({p.team})</span>
                    </td>
                    <td className="px-3 py-3 text-right font-black text-emerald-400 tabular-nums">{p.pts}</td>
                    <td className="hidden sm:table-cell px-3 py-3 text-right text-slate-300 tabular-nums">{p.twoPt}</td>
                    <td className="px-3 py-3 text-right text-cyan-300 tabular-nums">{p.threePt}</td>
                    <td className="hidden sm:table-cell px-3 py-3 text-right text-slate-300 tabular-nums">{p.ft}</td>
                    <td className="hidden sm:table-cell px-3 py-3 text-right text-slate-300 tabular-nums">{p.reb}</td>
                    <td className="px-3 py-3 text-right text-slate-300 tabular-nums">{p.ast}</td>
                    <td className="px-4 py-3 text-right text-amber-400 font-bold tabular-nums">{p.fouls}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
