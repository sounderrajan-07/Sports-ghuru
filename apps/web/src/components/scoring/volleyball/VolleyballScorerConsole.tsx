import React, { useState } from 'react';
import { BottomSheet } from '../../ui/BottomSheet.js';
import { ArrowLeftRight, Shield } from 'lucide-react';

interface VolleyballScorerConsoleProps {
  match: any;
  busy: boolean;
  isFinalized: boolean;
  rosterPlayers: { t1Entries: any[]; t2Entries: any[] };
  onSendEvent: (payload: any) => void;
}

export const VolleyballScorerConsole: React.FC<VolleyballScorerConsoleProps> = ({
  match,
  busy,
  isFinalized,
  rosterPlayers,
  onSendEvent,
}) => {
  const [selectedSide, setSelectedSide] = useState<'team1' | 'team2'>('team1');
  const [actor, setActor] = useState('');
  const [subSheetOpen, setSubSheetOpen] = useState(false);
  const [isLibero, setIsLibero] = useState(false);
  const [subOff, setSubOff] = useState('');
  const [subOn, setSubOn] = useState('');

  const state = match?.state || {};
  const sets: any[] = Array.isArray(state.sets) ? state.sets : [];
  const activeSet = sets[sets.length - 1] || { setNumber: 1, team1Points: 0, team2Points: 0 };

  const selectedTeamName = selectedSide === 'team1' ? match.team1Name : match.team2Name;
  const sideEntries = selectedSide === 'team1' ? rosterPlayers.t1Entries : rosterPlayers.t2Entries;
  const rotation: string[] =
    (selectedSide === 'team1' ? state.team1?.rotation : state.team2?.rotation) ||
    sideEntries.filter((p) => p.lineupStatus !== 'SUBSTITUTE').slice(0, 6).map((p) => p.playerName);
  const bench = sideEntries.filter((p) => (isLibero ? p.isLibero : p.lineupStatus === 'SUBSTITUTE'));

  return (
    <div className="space-y-4">
      {/* Set & Serving Header */}
      <div className="bg-brand-card border border-slate-800 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2">
          <span className="px-2.5 py-1 rounded-lg bg-cyan-500/15 border border-cyan-500/35 text-cyan-300 font-black">
            Set {activeSet.setNumber} • {activeSet.team1Points} - {activeSet.team2Points}
          </span>
          {state.servingTeam && (
            <span className="text-emerald-400 font-bold">● Serving: {state.servingTeam}</span>
          )}
        </div>
        <button
          type="button"
          disabled={busy || isFinalized}
          onClick={() => onSendEvent({ eventType: 'NEXT_SET', commentary: 'Started next Volleyball set.' })}
          className="min-h-[38px] px-3 py-1.5 rounded-xl bg-blue-600/20 border border-blue-500/40 text-blue-300 font-black disabled:opacity-40"
        >
          Start Next Set
        </button>
      </div>

      {/* Z1-Z6 Rotation Visualizer */}
      <div className="bg-brand-card border border-slate-800 rounded-2xl p-4 space-y-3 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex gap-2">
            {(['team1', 'team2'] as const).map((side) => {
              const nm = side === 'team1' ? match.team1Name : match.team2Name;
              return (
                <button
                  key={side}
                  type="button"
                  onClick={() => {
                    setSelectedSide(side);
                    setActor('');
                  }}
                  className={`touch-target px-4 py-2 rounded-xl font-black border ${
                    selectedSide === side
                      ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                      : 'bg-slate-950 text-slate-300 border-slate-800'
                  }`}
                >
                  {nm}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            disabled={busy || isFinalized}
            onClick={() => setSubSheetOpen(true)}
            className="touch-target px-3.5 py-2 rounded-xl bg-cyan-500/15 border border-cyan-500/40 text-cyan-300 font-black inline-flex items-center gap-1.5 disabled:opacity-40"
          >
            <ArrowLeftRight className="w-4 h-4" /> Sub / Libero
          </button>
        </div>

        <div className="rounded-xl border border-cyan-500/30 bg-cyan-950/20 p-3 space-y-2">
          <div className="text-xs font-black text-cyan-300 uppercase">Court Rotation Zones (Z1–Z6) — Tap Player</div>
          <div className="grid grid-cols-3 gap-2">
            {rotation.slice(0, 6).map((nm, idx) => (
              <button
                key={`${nm}-${idx}`}
                type="button"
                onClick={() => setActor(actor === nm ? '' : nm)}
                className={`min-h-[50px] p-2 rounded-xl border text-center transition-all ${
                  actor === nm
                    ? 'bg-emerald-500 text-slate-950 border-emerald-300 font-black'
                    : 'bg-slate-950 text-white border-slate-800 hover:border-cyan-500/50'
                }`}
              >
                <div className="text-xs opacity-75">Z{idx + 1}</div>
                <div className="text-xs font-bold truncate">{nm}</div>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Point & Rally Controls (Per Side, 44px+) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {[match.team1Name, match.team2Name].map((team) => (
          <div key={team} className="bg-brand-card border border-slate-800 rounded-2xl p-4 space-y-2.5">
            <div className="font-black text-sm text-white truncate">{team}</div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={busy || isFinalized}
                onClick={() => onSendEvent({ eventType: 'POINT', teamName: team, actorName: actor || team, value: 1, commentary: `Point for ${team}${actor ? ` (${actor})` : ''}!` })}
                className="touch-target py-3 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black rounded-xl text-xs disabled:opacity-40"
              >
                +1 RALLY POINT
              </button>
              <button
                type="button"
                disabled={busy || isFinalized}
                onClick={() => onSendEvent({ eventType: 'POINT', teamName: team, actorName: actor || team, value: 1, payload: { isAce: true }, commentary: `SERVICE ACE by ${actor || team}!` })}
                className="touch-target py-3 bg-blue-600 hover:bg-blue-500 text-white font-black rounded-xl text-xs disabled:opacity-40"
              >
                ⚡ Service Ace
              </button>
              <button
                type="button"
                disabled={busy || isFinalized}
                onClick={() => onSendEvent({ eventType: 'POINT', teamName: team, actorName: actor || team, value: 1, payload: { isAttack: true }, commentary: `Attack Point by ${actor || team}!` })}
                className="touch-target py-2.5 bg-slate-800 text-cyan-300 font-bold rounded-xl text-xs disabled:opacity-40"
              >
                Attack Point
              </button>
              <button
                type="button"
                disabled={busy || isFinalized}
                onClick={() => onSendEvent({ eventType: 'POINT', teamName: team, actorName: actor || team, value: 1, payload: { isBlock: true }, commentary: `Block Point by ${actor || team}!` })}
                className="touch-target py-2.5 bg-slate-800 text-amber-300 font-bold rounded-xl text-xs disabled:opacity-40"
              >
                Block Point
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Substitution & Libero Bottom Sheet */}
      <BottomSheet
        isOpen={subSheetOpen}
        onClose={() => setSubSheetOpen(false)}
        title={`Volleyball Change (${selectedTeamName})`}
        subtitle="Use Libero swap for back-row specialist without burning regular subs"
        footer={
          <button
            type="button"
            disabled={!subOff || !subOn || busy}
            onClick={() => {
              const evType = isLibero ? 'LIBERO_REPLACE' : 'SUBSTITUTION';
              onSendEvent({
                eventType: evType,
                teamName: selectedTeamName,
                actorName: subOff,
                secondaryActorName: subOn,
                payload: { playerOff: subOff, playerOn: subOn },
                commentary: `${selectedTeamName} ${isLibero ? 'Libero replacement' : 'substitution'}: ${subOn} replaces ${subOff}.`,
              });
              setSubOff('');
              setSubOn('');
              setSubSheetOpen(false);
            }}
            className="touch-target w-full rounded-xl bg-emerald-500 text-slate-950 font-black text-xs disabled:opacity-40"
          >
            Apply {isLibero ? 'Libero Replacement' : 'Substitution'}
          </button>
        }
      >
        <div className="space-y-3 text-xs">
          <label className="touch-target flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 cursor-pointer">
            <span className="font-bold text-amber-300 inline-flex items-center gap-2">
              <Shield className="w-4 h-4" /> Libero Back-Row Replacement
            </span>
            <input type="checkbox" checked={isLibero} onChange={(e) => setIsLibero(e.target.checked)} className="w-4 h-4 accent-amber-400" />
          </label>
          <div>
            <label className="block font-bold text-slate-300 mb-1">Outgoing Player (OFF)</label>
            <select value={subOff} onChange={(e) => setSubOff(e.target.value)} className="w-full min-h-[44px] bg-slate-950 border border-slate-700 rounded-xl px-3 text-white">
              <option value="">-- Select player leaving court --</option>
              {rotation.map((nm) => <option key={nm} value={nm}>{nm}</option>)}
            </select>
          </div>
          <div>
            <label className="block font-bold text-slate-300 mb-1">{isLibero ? 'Libero Entering (ON)' : 'Substitute Entering (ON)'}</label>
            <select value={subOn} onChange={(e) => setSubOn(e.target.value)} className="w-full min-h-[44px] bg-slate-950 border border-slate-700 rounded-xl px-3 text-white">
              <option value="">-- Select replacement --</option>
              {bench.map((p) => <option key={p.playerName} value={p.playerName}>{p.playerName}</option>)}
            </select>
          </div>
        </div>
      </BottomSheet>
    </div>
  );
};
