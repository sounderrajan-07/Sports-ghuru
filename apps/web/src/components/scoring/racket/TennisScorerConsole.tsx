import React, { useState } from 'react';

interface TennisScorerConsoleProps {
  match: any;
  busy: boolean;
  isFinalized: boolean;
  rosterPlayers: { t1Entries: any[]; t2Entries: any[] };
  onSendEvent: (payload: any) => void;
}

export const TennisScorerConsole: React.FC<TennisScorerConsoleProps> = ({
  match,
  busy,
  isFinalized,
  rosterPlayers,
  onSendEvent,
}) => {
  const [actor, setActor] = useState('');
  const state = match?.state || {};
  const players = [...rosterPlayers.t1Entries, ...rosterPlayers.t2Entries];

  return (
    <div className="space-y-4">
      {/* Live Tennis Game Point & Server Banner */}
      <div className="bg-brand-card border border-slate-800 rounded-2xl p-4 space-y-3 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-3 py-1 rounded-xl bg-lime-500/15 border border-lime-500/35 text-lime-300 font-black text-sm tabular-nums">
              Game: {state.pointDisplay1 ?? '0'} – {state.pointDisplay2 ?? '0'}
            </span>
            {state.isInTiebreak && (
              <span className="px-2.5 py-1 rounded-xl bg-amber-500/20 text-amber-300 font-black">
                Tiebreak: {state.tbPoints1 ?? 0}–{state.tbPoints2 ?? 0}
              </span>
            )}
            {state.currentServer && (
              <span className="text-cyan-300 font-bold">● Serve: {state.currentServer}</span>
            )}
          </div>
          <button
            type="button"
            disabled={busy || isFinalized}
            onClick={() => onSendEvent({ eventType: 'NEXT_SET', commentary: 'Set/transition verified.' })}
            className="min-h-[38px] px-3 py-1.5 rounded-xl bg-blue-600/20 border border-blue-500/40 text-blue-300 font-black disabled:opacity-40"
          >
            Next Set
          </button>
        </div>

        {players.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {players.map((p, idx) => (
              <button
                key={`${p.playerName}-${idx}`}
                type="button"
                onClick={() => setActor(actor === p.playerName ? '' : p.playerName)}
                className={`min-h-[36px] px-3 py-1 rounded-xl font-bold border ${
                  actor === p.playerName
                    ? 'bg-emerald-500 text-slate-950 border-emerald-400 font-black'
                    : 'bg-slate-950 text-slate-300 border-slate-800'
                }`}
              >
                {p.playerName}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Per-Player Touch Controls */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {[
          { side: match.team1Name, pt: state.pointDisplay1 ?? '0' },
          { side: match.team2Name, pt: state.pointDisplay2 ?? '0' },
        ].map(({ side, pt }) => (
          <div key={side} className="bg-brand-card border border-slate-800 rounded-2xl p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="font-black text-sm text-white truncate">{side}</span>
              <span className="px-2.5 py-0.5 rounded-lg bg-slate-950 border border-slate-700 text-emerald-300 font-black tabular-nums">
                {pt}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={busy || isFinalized}
                onClick={() => onSendEvent({ eventType: 'POINT', teamName: side, actorName: actor || side, value: 1, commentary: `Point won by ${side}${actor ? ` (${actor})` : ''}` })}
                className="touch-target py-3.5 bg-emerald-500 text-slate-950 font-black rounded-xl text-xs disabled:opacity-40"
              >
                +1 POINT
              </button>
              <button
                type="button"
                disabled={busy || isFinalized}
                onClick={() => onSendEvent({ eventType: 'ACE', teamName: side, actorName: actor || side, value: 1, commentary: `ACE by ${actor || side}!` })}
                className="touch-target py-3.5 bg-blue-600 text-white font-black rounded-xl text-xs disabled:opacity-40"
              >
                ⚡ ACE
              </button>
              <button
                type="button"
                disabled={busy || isFinalized}
                onClick={() => onSendEvent({ eventType: 'WINNER', teamName: side, actorName: actor || side, value: 1, commentary: `Clean Winner by ${actor || side}!` })}
                className="touch-target py-2.5 bg-slate-800 text-cyan-300 font-bold rounded-xl text-xs disabled:opacity-40"
              >
                Winner
              </button>
              <button
                type="button"
                disabled={busy || isFinalized}
                onClick={() => onSendEvent({ eventType: 'UNFORCED_ERROR', teamName: side, actorName: actor || side, value: 0, commentary: `Unforced Error against ${actor || side}` })}
                className="touch-target py-2.5 bg-slate-800 text-slate-300 font-bold rounded-xl text-xs disabled:opacity-40"
              >
                Unforced Err
              </button>
              <button
                type="button"
                disabled={busy || isFinalized}
                onClick={() => onSendEvent({ eventType: 'FIRST_SERVE_FAULT', teamName: side, actorName: actor || side, value: 0, commentary: `1st Serve Fault (${actor || side})` })}
                className="touch-target py-2.5 bg-amber-500/20 border border-amber-500/40 text-amber-300 font-bold rounded-xl text-xs disabled:opacity-40"
              >
                1st Fault
              </button>
              <button
                type="button"
                disabled={busy || isFinalized}
                onClick={() => onSendEvent({ eventType: 'DOUBLE_FAULT', teamName: side, actorName: actor || side, value: 1, commentary: `Double Fault against ${actor || side}` })}
                className="touch-target py-2.5 bg-rose-500/20 border border-rose-500/40 text-rose-300 font-bold rounded-xl text-xs disabled:opacity-40"
              >
                Double Fault
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
