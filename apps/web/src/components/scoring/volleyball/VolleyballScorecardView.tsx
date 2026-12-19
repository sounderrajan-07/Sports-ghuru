import React from 'react';
import { EmptyState } from '../../ui/States.js';

interface VolleyballScorecardViewProps {
  match: any;
  activeEvents: any[];
}

export const VolleyballScorecardView: React.FC<VolleyballScorecardViewProps> = ({ match, activeEvents }) => {
  const state = match?.state || {};
  const sets: any[] = Array.isArray(state.sets) ? state.sets : [];

  const subsAndLibero = activeEvents.filter((e) => e.eventType === 'SUBSTITUTION' || e.eventType === 'LIBERO_REPLACE');

  return (
    <div className="space-y-5">
      {sets.length > 0 ? (
        <div className="bg-brand-card border border-slate-800 rounded-2xl overflow-hidden">
          <div className="px-5 py-3.5 bg-brand-navy border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-black text-white text-base">Set-by-Set Breakdown</h2>
            {state.servingTeam && (
              <span className="text-xs font-bold text-emerald-400">● Serving: {state.servingTeam}</span>
            )}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs sm:text-sm text-left">
              <thead className="bg-slate-950/60 text-slate-400 text-xs uppercase border-b border-slate-800">
                <tr>
                  <th className="px-4 py-3 sticky left-0 bg-brand-navy z-10">Team</th>
                  {sets.map((s: any) => (
                    <th key={s.setNumber} className="px-4 py-3 text-center">
                      Set {s.setNumber}
                    </th>
                  ))}
                  <th className="px-4 py-3 text-right">Sets Won</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                <tr>
                  <td className="px-4 py-3.5 font-bold text-white sticky left-0 bg-brand-card z-10">{match.team1Name}</td>
                  {sets.map((s: any) => (
                    <td
                      key={s.setNumber}
                      className={`px-4 py-3.5 text-center font-black tabular-nums ${
                        s.team1Points > s.team2Points ? 'text-emerald-400' : 'text-slate-300'
                      }`}
                    >
                      {s.team1Points}
                    </td>
                  ))}
                  <td className="px-4 py-3.5 text-right font-black text-emerald-400 tabular-nums">{state.team1SetsWon ?? 0}</td>
                </tr>
                <tr>
                  <td className="px-4 py-3.5 font-bold text-white sticky left-0 bg-brand-card z-10">{match.team2Name}</td>
                  {sets.map((s: any) => (
                    <td
                      key={s.setNumber}
                      className={`px-4 py-3.5 text-center font-black tabular-nums ${
                        s.team2Points > s.team1Points ? 'text-amber-400' : 'text-slate-300'
                      }`}
                    >
                      {s.team2Points}
                    </td>
                  ))}
                  <td className="px-4 py-3.5 text-right font-black text-amber-400 tabular-nums">{state.team2SetsWon ?? 0}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <EmptyState title="Volleyball Sets Not Started" description="Set scores and 6-zone rotations appear once play begins." />
      )}

      {/* 6-Zone Rotation Overview */}
      {(state.team1?.rotation?.length > 0 || state.team2?.rotation?.length > 0) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[
            { name: match.team1Name, rot: state.team1?.rotation || [] },
            { name: match.team2Name, rot: state.team2?.rotation || [] },
          ].map((side) => (
            <div key={side.name} className="bg-brand-card border border-slate-800 rounded-2xl p-4 space-y-3">
              <div className="font-black text-sm text-cyan-300">{side.name} Court Rotation (Z1–Z6)</div>
              <div className="grid grid-cols-3 gap-2">
                {side.rot.map((player: string, idx: number) => (
                  <div key={`${player}-${idx}`} className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 text-center">
                    <div className="text-xs font-black text-cyan-400">Zone {idx + 1}</div>
                    <div className="text-xs font-bold text-white truncate mt-0.5">{player}</div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {subsAndLibero.length > 0 && (
        <div className="bg-brand-card border border-slate-800 rounded-2xl p-4 space-y-2 text-xs">
          <h3 className="font-black text-white">Substitutions &amp; Libero Replacements</h3>
          {subsAndLibero.map((ev: any) => (
            <div key={ev.id} className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-300">
              <strong className="text-cyan-300 mr-2">{ev.eventType === 'LIBERO_REPLACE' ? 'LIBERO' : 'SUB'}</strong>
              {ev.commentary}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
