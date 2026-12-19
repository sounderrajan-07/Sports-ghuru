import React, { useState } from 'react';
import { BottomSheet } from '../../ui/BottomSheet.js';
import { PlayerSelectionCard } from '../../ui/PlayerSelectionCard.js';
import { ArrowLeftRight, Clock } from 'lucide-react';

interface BasketballScorerConsoleProps {
  match: any;
  busy: boolean;
  isFinalized: boolean;
  rosterPlayers: { t1Entries: any[]; t2Entries: any[] };
  onSendEvent: (payload: any) => void;
}

export const BasketballScorerConsole: React.FC<BasketballScorerConsoleProps> = ({
  match,
  busy,
  isFinalized,
  rosterPlayers,
  onSendEvent,
}) => {
  const [selectedSide, setSelectedSide] = useState<'team1' | 'team2'>('team1');
  const [selectedPlayer, setSelectedPlayer] = useState('');
  const [subSheetOpen, setSubSheetOpen] = useState(false);
  const [subOff, setSubOff] = useState('');
  const [subOn, setSubOn] = useState('');

  const state = match?.state || {};
  const dqPlayers: string[] = state.disqualifiedPlayers || [];
  const foulCounts: Record<string, number> = state.playerFouls || {};
  const foulLimit = Number(match?.ruleSnapshot?.personalFoulLimit || 5);

  const selectedTeamName = selectedSide === 'team1' ? match.team1Name : match.team2Name;
  const sideEntries = selectedSide === 'team1' ? rosterPlayers.t1Entries : rosterPlayers.t2Entries;
  const sideState = selectedSide === 'team1' ? state.team1 : state.team2;
  const onCourt: string[] = sideState?.onCourt || sideEntries.filter((p) => p.lineupStatus !== 'SUBSTITUTE').map((p) => p.playerName);
  const bench = sideEntries.filter((p) => !onCourt.includes(p.playerName) && !dqPlayers.includes(p.playerName));

  const actor = selectedPlayer || selectedTeamName;

  return (
    <div className="space-y-4">
      {/* Period & Shot Clock Banner */}
      <div className="bg-brand-card border border-slate-800 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2 font-black text-white">
          <Clock className="w-4 h-4 text-amber-400" />
          <span>Period: {state.currentQuarter || 'Q1'}</span>
          <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 font-bold">
            Shot Clock: {match?.ruleSnapshot?.shotClockSeconds || 24}s
          </span>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {[
            { type: 'HALF_TIME', label: 'Half Time', msg: 'Half-time called.' },
            { type: 'NEXT_QUARTER', label: 'Next Quarter', msg: 'Advanced to next quarter.' },
            { type: 'OVERTIME', label: 'Overtime (OT)', msg: 'Overtime period started.' },
          ].map((btn) => (
            <button
              key={btn.type}
              type="button"
              disabled={busy || isFinalized}
              onClick={() => onSendEvent({ eventType: btn.type, commentary: btn.msg })}
              className="min-h-[38px] px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-700 text-slate-200 font-bold disabled:opacity-40"
            >
              {btn.label}
            </button>
          ))}
        </div>
      </div>

      {/* Team Switcher & On-Court Roster */}
      <div className="bg-brand-card border border-slate-800 rounded-2xl p-4 space-y-3 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex gap-2">
            {(['team1', 'team2'] as const).map((side) => {
              const nm = side === 'team1' ? match.team1Name : match.team2Name;
              const tf = side === 'team1' ? state.team1?.teamFouls ?? 0 : state.team2?.teamFouls ?? 0;
              return (
                <button
                  key={side}
                  type="button"
                  onClick={() => {
                    setSelectedSide(side);
                    setSelectedPlayer('');
                  }}
                  className={`touch-target px-4 py-2 rounded-xl font-black border ${
                    selectedSide === side
                      ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                      : 'bg-slate-950 text-slate-300 border-slate-800'
                  }`}
                >
                  {nm} (TF: {tf})
                </button>
              );
            })}
          </div>
          <button
            type="button"
            disabled={busy || isFinalized}
            onClick={() => setSubSheetOpen(true)}
            className="touch-target px-3.5 py-2 rounded-xl bg-blue-600/20 border border-blue-500/40 text-blue-300 font-black inline-flex items-center gap-1.5 disabled:opacity-40"
          >
            <ArrowLeftRight className="w-4 h-4" /> Sub Player
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
          {sideEntries.map((p, idx) => {
            const fouls = foulCounts[p.playerName] || 0;
            const isDq = dqPlayers.includes(p.playerName) || fouls >= foulLimit;
            return (
              <PlayerSelectionCard
                key={`${p.playerName}-${idx}`}
                name={p.playerName}
                role={`${p.role} • PF: ${fouls}/${foulLimit}`}
                photoUrl={p.photoUrl}
                jerseyNumber={p.jerseyNumber}
                isVerified={p.isVerified}
                isCaptain={p.isCaptain}
                selected={selectedPlayer === p.playerName}
                disabled={isDq}
                disabledReason={isDq ? `Fouled Out (${fouls}/${foulLimit})` : undefined}
                onSelect={() => setSelectedPlayer(selectedPlayer === p.playerName ? '' : p.playerName)}
              />
            );
          })}
        </div>
      </div>

      {/* Large Touch Scoring Keypad */}
      <div className="grid grid-cols-3 gap-2.5">
        <button
          type="button"
          disabled={busy || isFinalized}
          onClick={() => onSendEvent({ eventType: 'TWO_POINTER', teamName: selectedTeamName, actorName: actor, value: 2, commentary: `2-Pointer for ${selectedTeamName} by ${actor}!` })}
          className="touch-target py-4 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-base disabled:opacity-40"
        >
          +2 PT
        </button>
        <button
          type="button"
          disabled={busy || isFinalized}
          onClick={() => onSendEvent({ eventType: 'THREE_POINTER', teamName: selectedTeamName, actorName: actor, value: 3, commentary: `3-POINTER SPLASH by ${actor}!` })}
          className="touch-target py-4 rounded-2xl bg-blue-600 hover:bg-blue-500 text-white font-black text-base disabled:opacity-40"
        >
          +3 PT
        </button>
        <button
          type="button"
          disabled={busy || isFinalized}
          onClick={() => onSendEvent({ eventType: 'FREE_THROW', teamName: selectedTeamName, actorName: actor, value: 1, commentary: `Free Throw (+1) made by ${actor}!` })}
          className="touch-target py-4 rounded-2xl bg-slate-800 hover:bg-slate-700 text-white font-black text-base disabled:opacity-40"
        >
          +1 FT
        </button>
      </div>

      <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
        {[
          { type: 'REBOUND', label: 'Rebound', cls: 'bg-slate-800 text-slate-200' },
          { type: 'ASSIST', label: 'Assist', cls: 'bg-slate-800 text-cyan-300' },
          { type: 'STEAL', label: 'Steal', cls: 'bg-slate-800 text-emerald-300' },
          { type: 'BLOCK', label: 'Block', cls: 'bg-slate-800 text-blue-300' },
          { type: 'TURNOVER', label: 'Turnover', cls: 'bg-slate-800 text-rose-300' },
          { type: 'FOUL', label: 'Foul', cls: 'bg-amber-500/20 border border-amber-500/40 text-amber-300 font-black' },
        ].map((btn) => (
          <button
            key={btn.type}
            type="button"
            disabled={busy || isFinalized}
            onClick={() =>
              onSendEvent({
                eventType: btn.type,
                teamName: selectedTeamName,
                actorName: actor,
                value: 0,
                commentary: `${btn.label} recorded for ${actor} (${selectedTeamName}).`,
              })
            }
            className={`touch-target py-2.5 rounded-xl font-bold text-xs disabled:opacity-40 ${btn.cls}`}
          >
            {btn.label}
          </button>
        ))}
      </div>

      <BottomSheet
        isOpen={subSheetOpen}
        onClose={() => setSubSheetOpen(false)}
        title={`Basketball Substitution (${selectedTeamName})`}
        subtitle="Disqualified players are blocked automatically"
        footer={
          <button
            type="button"
            disabled={!subOff || !subOn || busy}
            onClick={() => {
              onSendEvent({
                eventType: 'SUBSTITUTION',
                teamName: selectedTeamName,
                actorName: subOff,
                secondaryActorName: subOn,
                payload: { playerOff: subOff, playerOn: subOn },
                commentary: `${selectedTeamName} substitution: ${subOn} replaces ${subOff}.`,
              });
              setSubOff('');
              setSubOn('');
              setSubSheetOpen(false);
            }}
            className="touch-target w-full rounded-xl bg-blue-600 text-white font-black text-xs disabled:opacity-40"
          >
            Confirm Court Substitution
          </button>
        }
      >
        <div className="space-y-3 text-xs">
          <div>
            <label className="block font-bold text-slate-300 mb-1">Outgoing Player (OFF)</label>
            <select value={subOff} onChange={(e) => setSubOff(e.target.value)} className="w-full min-h-[44px] bg-slate-950 border border-slate-700 rounded-xl px-3 text-white">
              <option value="">-- Select on-court player --</option>
              {onCourt.map((nm) => <option key={nm} value={nm}>{nm}</option>)}
            </select>
          </div>
          <div>
            <label className="block font-bold text-slate-300 mb-1">Bench Player (ON)</label>
            <select value={subOn} onChange={(e) => setSubOn(e.target.value)} className="w-full min-h-[44px] bg-slate-950 border border-slate-700 rounded-xl px-3 text-white">
              <option value="">-- Select eligible bench player --</option>
              {bench.map((p) => <option key={p.playerName} value={p.playerName}>{p.playerName}</option>)}
            </select>
          </div>
        </div>
      </BottomSheet>
    </div>
  );
};
