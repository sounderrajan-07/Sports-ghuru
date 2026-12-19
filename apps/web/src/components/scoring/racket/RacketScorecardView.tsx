import React from 'react';
import { EmptyState } from '../../ui/States.js';

interface RacketScorecardViewProps {
  match: any;
}

export const RacketScorecardView: React.FC<RacketScorecardViewProps> = ({ match }) => {
  const state = match?.state || {};
  const sets: any[] = Array.isArray(state.sets) ? state.sets : [];
  const isTennis = match.sport === 'Tennis';

  if (sets.length === 0) {
    return (
      <EmptyState
        title={`${match.sport} Match Not Started`}
        description="Game and set scores, service indicators, and match stats populate once play begins."
      />
    );
  }

  return (
    <div className="space-y-5">
      {/* Tennis Live Game Point & Server Banner OR Badminton Court Banner */}
      <div className="bg-brand-card border border-slate-800 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
        {isTennis ? (
          <>
            <div className="flex items-center gap-3">
              <span className="px-2.5 py-1 rounded-lg bg-lime-500/15 border border-lime-500/35 text-lime-300 font-black">
                Game: {state.pointDisplay1 ?? '0'} - {state.pointDisplay2 ?? '0'}
              </span>
              {state.isInTiebreak && (
                <span className="px-2.5 py-1 rounded-lg bg-amber-500/20 text-amber-300 font-black">
                  Tiebreak: {state.tbPoints1 ?? 0} - {state.tbPoints2 ?? 0}
                </span>
              )}
            </div>
            {state.currentServer && (
              <span className="font-bold text-cyan-300">● Serving: {state.currentServer}</span>
            )}
          </>
        ) : (
          <>
            <div className="flex items-center gap-3">
              {state.serviceCourt && (
                <span className="px-2.5 py-1 rounded-lg bg-purple-500/15 border border-purple-500/35 text-purple-300 font-black">
                  Service Court: {state.serviceCourt}
                </span>
              )}
              {state.currentReceiver && (
                <span className="text-slate-300">Receiver: {state.currentReceiver}</span>
              )}
            </div>
            {state.currentServer && (
              <span className="font-bold text-emerald-300">● Serving: {state.currentServer}</span>
            )}
          </>
        )}
      </div>

      {/* Sets Table */}
      <div className="bg-brand-card border border-slate-800 rounded-2xl overflow-hidden">
        <div className="px-5 py-3.5 bg-brand-navy border-b border-slate-800">
          <h2 className="font-black text-white text-base">
            {isTennis ? 'ITF Set & Game Scoreboard' : 'BWF Game-by-Game Scoreboard'}
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs sm:text-sm text-left">
            <thead className="bg-slate-950/60 text-slate-400 text-xs uppercase border-b border-slate-800">
              <tr>
                <th className="px-4 py-3 sticky left-0 bg-brand-navy z-10">Player / Pair</th>
                {sets.map((s: any) => (
                  <th key={s.setNumber} className="px-4 py-3 text-center">
                    {isTennis ? `Set ${s.setNumber}` : `Game ${s.setNumber}`}
                  </th>
                ))}
                {isTennis && <th className="px-4 py-3 text-center">Pts</th>}
                <th className="px-4 py-3 text-right">{isTennis ? 'Sets' : 'Games'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              <tr>
                <td className="px-4 py-3.5 font-bold text-white sticky left-0 bg-brand-card z-10">{match.team1Name}</td>
                {sets.map((s: any) => {
                  const v1 = isTennis ? s.team1Games : s.team1Points;
                  const v2 = isTennis ? s.team2Games : s.team2Points;
                  return (
                    <td
                      key={s.setNumber}
                      className={`px-4 py-3.5 text-center font-black tabular-nums ${v1 > v2 ? 'text-emerald-400' : 'text-slate-300'}`}
                    >
                      {v1}
                      {s.tiebreak ? <sup className="text-xs text-amber-300 ml-0.5">{s.tiebreak.t1}</sup> : null}
                    </td>
                  );
                })}
                {isTennis && <td className="px-4 py-3.5 text-center font-black text-cyan-300 tabular-nums">{state.pointDisplay1 ?? '0'}</td>}
                <td className="px-4 py-3.5 text-right font-black text-emerald-400 tabular-nums">{state.team1SetsWon ?? 0}</td>
              </tr>
              <tr>
                <td className="px-4 py-3.5 font-bold text-white sticky left-0 bg-brand-card z-10">{match.team2Name}</td>
                {sets.map((s: any) => {
                  const v1 = isTennis ? s.team1Games : s.team1Points;
                  const v2 = isTennis ? s.team2Games : s.team2Points;
                  return (
                    <td
                      key={s.setNumber}
                      className={`px-4 py-3.5 text-center font-black tabular-nums ${v2 > v1 ? 'text-amber-400' : 'text-slate-300'}`}
                    >
                      {v2}
                      {s.tiebreak ? <sup className="text-xs text-amber-300 ml-0.5">{s.tiebreak.t2}</sup> : null}
                    </td>
                  );
                })}
                {isTennis && <td className="px-4 py-3.5 text-center font-black text-amber-300 tabular-nums">{state.pointDisplay2 ?? '0'}</td>}
                <td className="px-4 py-3.5 text-right font-black text-amber-400 tabular-nums">{state.team2SetsWon ?? 0}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
