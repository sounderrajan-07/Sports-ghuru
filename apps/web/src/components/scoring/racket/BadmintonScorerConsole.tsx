import React, { useState } from 'react';

interface BadmintonScorerConsoleProps {
  match: any;
  busy: boolean;
  isFinalized: boolean;
  rosterPlayers: { t1Entries: any[]; t2Entries: any[] };
  onSendEvent: (payload: any) => void;
}

export const BadmintonScorerConsole: React.FC<BadmintonScorerConsoleProps> = ({
  match,
  busy,
  isFinalized,
  rosterPlayers,
  onSendEvent,
}) => {
  const [actor, setActor] = useState('');
  const state = match?.state || {};
  const sets: any[] = Array.isArray(state.sets) ? state.sets : [];
  const activeSet = sets[sets.length - 1] || { setNumber: 1, team1Points: 0, team2Points: 0 };

  const players = [...rosterPlayers.t1Entries, ...rosterPlayers.t2Entries];

  return (
    <div className="space-y-4">
      {/* Live BWF Service Court Visual */}
      <div className="bg-brand-card border border-slate-800 rounded-2xl p-4 space-y-3 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-2.5 py-1 rounded-lg bg-purple-500/15 border border-purple-500/35 text-purple-300 font-black">
              Game {activeSet.setNumber} • {activeSet.team1Points}-{activeSet.team2Points}
            </span>
            {state.serviceCourt && (
              <span className="px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-700 text-emerald-300 font-bold">
                Court: {state.serviceCourt}
              </span>
            )}
          </div>
          <button
            type="button"
            disabled={busy || isFinalized}
            onClick={() => onSendEvent({ eventType: 'NEXT_SET', commentary: 'Started next Badminton game.' })}
            className="min-h-[38px] px-3 py-1.5 rounded-xl bg-blue-600/20 border border-blue-500/40 text-blue-300 font-black disabled:opacity-40"
          >
            Start Next Game
          </button>
        </div>

        {(state.currentServer || state.currentReceiver) && (
          <div className="grid grid-cols-2 gap-2.5 p-3 rounded-xl bg-slate-950 border border-slate-800">
            <div>
              <div className="text-xs font-bold uppercase text-amber-300">● Server</div>
              <div className="font-black text-white text-sm truncate">{state.currentServer}</div>
            </div>
            <div>
              <div className="text-xs font-bold uppercase text-cyan-300">Receiver</div>
              <div className="font-black text-white text-sm truncate">{state.currentReceiver}</div>
            </div>
          </div>
        )}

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

      {/* Rally & Fault Controls */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {[match.team1Name, match.team2Name].map((side) => (
          <div key={side} className="bg-brand-card border border-slate-800 rounded-2xl p-4 space-y-2.5">
            <div className="font-black text-sm text-white truncate">{side}</div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={busy || isFinalized}
                onClick={() => onSendEvent({ eventType: 'POINT', teamName: side, actorName: actor || side, value: 1, commentary: `Point for ${side}${actor ? ` (${actor})` : ''}` })}
                className="touch-target py-3.5 bg-emerald-500 text-slate-950 font-black rounded-xl text-xs disabled:opacity-40"
              >
                +1 RALLY POINT
              </button>
              <button
                type="button"
                disabled={busy || isFinalized}
                onClick={() => onSendEvent({ eventType: 'ACE', teamName: side, actorName: actor || side, value: 1, commentary: `ACE / SMASH WINNER by ${actor || side}!` })}
                className="touch-target py-3.5 bg-blue-600 text-white font-black rounded-xl text-xs disabled:opacity-40"
              >
                ⚡ Ace / Smash
              </button>
              <button
                type="button"
                disabled={busy || isFinalized}
                onClick={() => onSendEvent({ eventType: 'FAULT', teamName: side, actorName: actor || side, value: 0, commentary: `Service/Court Fault against ${actor || side}` })}
                className="col-span-2 touch-target py-2.5 bg-rose-500/20 border border-rose-500/40 text-rose-300 font-bold rounded-xl text-xs disabled:opacity-40"
              >
                Fault (Awards point to opponent)
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
