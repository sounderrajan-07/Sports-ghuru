import React from 'react';
import { EmptyState } from '../../ui/States.js';

interface FootballScorecardViewProps {
  match: any;
  activeEvents: any[];
}

export const FootballScorecardView: React.FC<FootballScorecardViewProps> = ({ match, activeEvents }) => {
  const state = match?.state || {};
  const timeline: any[] = Array.isArray(state.timeline) ? state.timeline : [];

  const cardsAndSubs = activeEvents.filter((e) =>
    ['YELLOW_CARD', 'SECOND_YELLOW', 'RED_CARD', 'SUBSTITUTION', 'OWN_GOAL', 'PENALTY_GOAL'].includes(e.eventType)
  );

  return (
    <div className="space-y-5">
      {/* Match Phase & Totals Banner */}
      <div className="bg-brand-card border border-slate-800 rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-black text-white text-base">Match Summary &amp; Goalscorers</h2>
          <span className="px-3 py-1 rounded-full bg-blue-500/15 border border-blue-500/35 text-blue-300 text-xs font-black">
            Phase: {state.period || match.status}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[match.team1Name, match.team2Name].map((team) => {
            const teamGoals = timeline.filter((t: any) => t.team === team);
            const shots = activeEvents.filter((e) => e.teamName === team && e.eventType === 'SHOT_ON_TARGET').length;
            const yellows = activeEvents.filter((e) => e.teamName === team && e.eventType === 'YELLOW_CARD').length;
            const reds = activeEvents.filter(
              (e) => e.teamName === team && (e.eventType === 'RED_CARD' || e.eventType === 'SECOND_YELLOW')
            ).length;

            return (
              <div key={team} className="bg-slate-950 border border-slate-800 rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="font-black text-sm text-emerald-400">{team}</div>
                  <div className="flex items-center gap-2 text-xs text-slate-400">
                    <span>Shots: <strong className="text-white">{shots}</strong></span>
                    <span>🟨 {yellows}</span>
                    <span>🟥 {reds}</span>
                  </div>
                </div>

                {teamGoals.length === 0 ? (
                  <p className="text-xs text-slate-500">No goals recorded yet.</p>
                ) : (
                  <div className="space-y-1.5">
                    {teamGoals.map((ev: any, idx: number) => (
                      <div key={idx} className="text-xs text-white flex items-center justify-between py-1 border-b border-slate-900 last:border-0">
                        <span>
                          ⚽ <strong>{ev.player || team}</strong>
                          {ev.assist ? ` (ast: ${ev.assist})` : ''}
                        </span>
                        <span className="font-black text-amber-400 tabular-nums">{ev.minute || ''}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Discipline & Substitutions */}
      <div className="bg-brand-card border border-slate-800 rounded-2xl p-5 space-y-3">
        <h3 className="font-black text-white text-sm">Discipline &amp; Substitutions Log</h3>
        {cardsAndSubs.length === 0 ? (
          <EmptyState
            title="No Cards or Substitutions"
            description="Yellow cards, red cards, and tactical substitutions appear here once recorded."
          />
        ) : (
          <div className="space-y-2">
            {cardsAndSubs.map((ev: any) => (
              <div key={ev.id} className="px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="px-2 py-0.5 rounded bg-slate-800 text-amber-300 font-black text-xs shrink-0">
                    {ev.eventType.replace(/_/g, ' ')}
                  </span>
                  <span className="text-slate-200 truncate">{ev.commentary}</span>
                </div>
                <span className="text-xs font-bold text-slate-400 shrink-0">{ev.teamName}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
