import React from 'react';
import { EmptyState } from '../../ui/States.js';

interface KabaddiScorecardViewProps {
  match: any;
  activeEvents: any[];
}

export const KabaddiScorecardView: React.FC<KabaddiScorecardViewProps> = ({ match, activeEvents }) => {
  const state = match?.state || {};
  if (!state.team1 || !state.team2) {
    return (
      <EmptyState
        title="Kabaddi Mat Summary Pending"
        description="Raid points, tackle points, bonus points, and All-Outs appear once raids are recorded."
      />
    );
  }

  return (
    <div className="space-y-5">
      <div className="bg-brand-card border border-slate-800 rounded-2xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-black text-white text-base">Kabaddi Points Breakdown</h2>
          <span className="px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/35 text-amber-300 text-xs font-black">
            {state.half || '1st Half'}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center text-xs">
          {[
            { label: 'Raid Points', v1: state.team1.raid ?? 0, v2: state.team2.raid ?? 0 },
            { label: 'Tackle Points', v1: state.team1.tackle ?? 0, v2: state.team2.tackle ?? 0 },
            { label: 'Bonus Points', v1: state.team1.bonus ?? 0, v2: state.team2.bonus ?? 0 },
            { label: 'All-Outs', v1: state.team1.allOut ?? 0, v2: state.team2.allOut ?? 0 },
          ].map((row) => (
            <div key={row.label} className="bg-slate-950 border border-slate-800 rounded-xl p-3">
              <div className="text-xs text-slate-400 uppercase font-bold">{row.label}</div>
              <div className="text-lg font-black text-white mt-1 tabular-nums">
                <span className="text-emerald-400">{row.v1}</span> - <span className="text-amber-400">{row.v2}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Live Mat Status (On Mat vs Out) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {[
          { name: match.team1Name, d: state.team1, tone: 'text-emerald-400' },
          { name: match.team2Name, d: state.team2, tone: 'text-amber-400' },
        ].map((side) => (
          <div key={side.name} className="bg-brand-card border border-slate-800 rounded-2xl p-4 space-y-2.5 text-xs">
            <div className="flex items-center justify-between">
              <span className={`font-black text-sm ${side.tone}`}>{side.name}</span>
              <span className="font-bold text-slate-300">On Mat: {side.d.onMat ?? 7}/7</span>
            </div>
            <div className="flex gap-1.5">
              {Array.from({ length: 7 }).map((_, i) => (
                <span
                  key={i}
                  className={`h-2.5 flex-1 rounded-full ${
                    i < (side.d.onMat ?? 7) ? 'bg-emerald-500' : 'bg-slate-800 border border-slate-700'
                  }`}
                />
              ))}
            </div>
          </div>
        ))}
      </div>

      {activeEvents.length > 0 && (
        <div className="bg-brand-card border border-slate-800 rounded-2xl p-4 space-y-2 text-xs">
          <h3 className="font-black text-white">Recent Raid &amp; Tackle Ledger</h3>
          {activeEvents.slice(0, 8).map((ev: any) => (
            <div key={ev.id} className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 flex justify-between gap-2">
              <span>{ev.commentary}</span>
              <span className="text-emerald-300 font-black shrink-0">{ev.value ? `+${ev.value}` : ev.eventType}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
