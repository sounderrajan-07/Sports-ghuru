import React, { useState } from 'react';
import { BottomSheet } from '../../ui/BottomSheet.js';
import { PlayerSelectionCard } from '../../ui/PlayerSelectionCard.js';
import { ArrowLeftRight, ShieldAlert, Timer } from 'lucide-react';

interface FootballScorerConsoleProps {
  match: any;
  busy: boolean;
  isFinalized: boolean;
  rosterPlayers: { t1Entries: any[]; t2Entries: any[] };
  onSendEvent: (payload: any) => void;
}

export const FootballScorerConsole: React.FC<FootballScorerConsoleProps> = ({
  match,
  busy,
  isFinalized,
  rosterPlayers,
  onSendEvent,
}) => {
  const [half, setHalf] = useState<'1H' | 'HT' | '2H' | 'ET'>('1H');
  const [minute, setMinute] = useState("45'");
  const [goalSheet, setGoalSheet] = useState<null | { team: string; type: 'GOAL' | 'OWN_GOAL' | 'PENALTY_GOAL' }>(null);
  const [selectedTeamSide, setSelectedTeamSide] = useState<'team1' | 'team2'>('team1');
  const [goalScorer, setGoalScorer] = useState('');
  const [assistPlayer, setAssistPlayer] = useState('');
  const [subSheetOpen, setSubSheetOpen] = useState(false);
  const [subOff, setSubOff] = useState('');
  const [subOn, setSubOn] = useState('');

  const state = match?.state || {};
  const sentOff: string[] = state.sentOffPlayers || [];
  const activeT1: string[] = state.team1?.activePlayers || rosterPlayers.t1Entries.filter((p) => p.lineupStatus !== 'SUBSTITUTE').map((p) => p.playerName);
  const activeT2: string[] = state.team2?.activePlayers || rosterPlayers.t2Entries.filter((p) => p.lineupStatus !== 'SUBSTITUTE').map((p) => p.playerName);

  const selectedTeamName = selectedTeamSide === 'team1' ? match.team1Name : match.team2Name;
  const sideEntries = selectedTeamSide === 'team1' ? rosterPlayers.t1Entries : rosterPlayers.t2Entries;
  const activeNames = selectedTeamSide === 'team1' ? activeT1 : activeT2;
  const benchPool = sideEntries.filter((p) => p.lineupStatus === 'SUBSTITUTE' && !sentOff.includes(p.playerName));

  const quickActor = goalScorer || selectedTeamName;

  return (
    <div className="space-y-4">
      {/* Clock & Match Phase */}
      <div className="bg-brand-card border border-slate-800 rounded-2xl p-4 space-y-3 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-black text-white">
            <Timer className="w-4 h-4 text-emerald-400" />
            <span>Phase: {state.period || '1st Half'}</span>
          </div>
          <div className="flex items-center gap-2">
            <select
              value={half}
              onChange={(e) => setHalf(e.target.value as any)}
              className="min-h-[40px] bg-slate-950 border border-slate-700 rounded-xl px-3 text-white font-bold"
            >
              <option value="1H">1st Half</option>
              <option value="HT">Half Time</option>
              <option value="2H">2nd Half</option>
              <option value="ET">Extra Time</option>
            </select>
            <input
              type="text"
              value={minute}
              onChange={(e) => setMinute(e.target.value)}
              placeholder="Min e.g. 67'"
              className="w-24 min-h-[40px] bg-slate-950 border border-slate-700 rounded-xl px-3 text-white font-bold text-center"
            />
          </div>
        </div>

        {/* Phase Whistle Buttons */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
          {[
            { type: 'HALF_TIME', label: 'Half Time', msg: 'Half-Time whistle blown.' },
            { type: 'SECOND_HALF', label: '2nd Half', msg: '2nd Half kicked off.' },
            { type: 'EXTRA_TIME_1', label: 'Extra Time 1', msg: 'Extra Time 1st Half started.' },
            { type: 'EXTRA_TIME_2', label: 'Extra Time 2', msg: 'Extra Time 2nd Half started.' },
            { type: 'PENALTY_SHOOTOUT', label: 'Penalties', msg: 'Penalty Shootout started.' },
            { type: 'FULL_TIME', label: 'Full Time', msg: 'Full-Time whistle blown.' },
          ].map((ph) => (
            <button
              key={ph.type}
              type="button"
              disabled={busy || isFinalized}
              onClick={() => onSendEvent({ eventType: ph.type, commentary: ph.msg })}
              className="min-h-[38px] px-3 py-1.5 bg-slate-950 hover:bg-blue-600/20 border border-slate-700 rounded-xl text-xs font-bold text-slate-200 whitespace-nowrap shrink-0 disabled:opacity-40"
            >
              {ph.label}
            </button>
          ))}
        </div>
      </div>

      {/* Team Switcher & Active Pitch Squad */}
      <div className="bg-brand-card border border-slate-800 rounded-2xl p-4 space-y-3 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex gap-2">
            {(['team1', 'team2'] as const).map((side) => {
              const nm = side === 'team1' ? match.team1Name : match.team2Name;
              const act = side === 'team1' ? activeT1 : activeT2;
              return (
                <button
                  key={side}
                  type="button"
                  onClick={() => {
                    setSelectedTeamSide(side);
                    setGoalScorer('');
                  }}
                  className={`touch-target px-4 py-2 rounded-xl font-black border ${
                    selectedTeamSide === side
                      ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                      : 'bg-slate-950 text-slate-300 border-slate-800'
                  }`}
                >
                  {nm} ({act.length} on pitch)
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
            <ArrowLeftRight className="w-4 h-4" /> Substitution
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-56 overflow-y-auto">
          {sideEntries.map((p, idx) => {
            const isOut = sentOff.includes(p.playerName);
            const onPitch = activeNames.includes(p.playerName) || p.lineupStatus !== 'SUBSTITUTE';
            return (
              <PlayerSelectionCard
                key={`${p.playerName}-${idx}`}
                name={p.playerName}
                role={p.role}
                photoUrl={p.photoUrl}
                jerseyNumber={p.jerseyNumber}
                isVerified={p.isVerified}
                isCaptain={p.isCaptain}
                isGoalkeeper={String(p.role || '').toLowerCase().includes('goal')}
                selected={goalScorer === p.playerName}
                disabled={isOut}
                disabledReason={isOut ? 'Sent Off (Red Card)' : onPitch ? p.role : 'Substitute'}
                onSelect={() => setGoalScorer(goalScorer === p.playerName ? '' : p.playerName)}
              />
            );
          })}
        </div>
      </div>

      {/* Large 44px+ Touch Scoring Pad */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <button
          type="button"
          disabled={busy || isFinalized}
          onClick={() => {
            setAssistPlayer('');
            setGoalSheet({ team: selectedTeamName, type: 'GOAL' });
          }}
          className="touch-target py-3.5 px-3 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-sm disabled:opacity-40"
        >
          ⚽ GOAL
        </button>
        <button
          type="button"
          disabled={busy || isFinalized}
          onClick={() => {
            setAssistPlayer('');
            setGoalSheet({ team: selectedTeamName, type: 'PENALTY_GOAL' });
          }}
          className="touch-target py-3.5 px-3 rounded-2xl bg-blue-600 hover:bg-blue-500 text-white font-black text-sm disabled:opacity-40"
        >
          🥅 Penalty Goal
        </button>
        <button
          type="button"
          disabled={busy || isFinalized}
          onClick={() =>
            onSendEvent({
              eventType: 'OWN_GOAL',
              teamName: selectedTeamName,
              actorName: quickActor,
              value: 1,
              payload: { minute, half },
              commentary: `[${half} ${minute}] OWN GOAL involving ${quickActor} (${selectedTeamName})`,
            })
          }
          className="touch-target py-3.5 px-3 rounded-2xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-black text-xs disabled:opacity-40"
        >
          Own Goal
        </button>
        <button
          type="button"
          disabled={busy || isFinalized}
          onClick={() =>
            onSendEvent({
              eventType: 'SHOT_ON_TARGET',
              teamName: selectedTeamName,
              actorName: quickActor,
              value: 0,
              payload: { minute, half },
              commentary: `[${half} ${minute}] Shot on target by ${quickActor}`,
            })
          }
          className="touch-target py-3.5 px-3 rounded-2xl bg-slate-800 hover:bg-slate-700 text-cyan-300 font-black text-xs disabled:opacity-40"
        >
          🎯 Shot On Target
        </button>
        <button
          type="button"
          disabled={busy || isFinalized}
          onClick={() =>
            onSendEvent({
              eventType: 'YELLOW_CARD',
              teamName: selectedTeamName,
              actorName: quickActor,
              value: 0,
              payload: { minute, half },
              commentary: `[${half} ${minute}] Yellow Card (${quickActor})`,
            })
          }
          className="touch-target py-3.5 px-3 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs disabled:opacity-40"
        >
          🟨 Yellow Card
        </button>
        <button
          type="button"
          disabled={busy || isFinalized}
          onClick={() =>
            onSendEvent({
              eventType: 'SECOND_YELLOW',
              teamName: selectedTeamName,
              actorName: quickActor,
              value: 0,
              payload: { minute, half },
              commentary: `[${half} ${minute}] Second Yellow / Red Card (${quickActor})`,
            })
          }
          className="touch-target py-3.5 px-3 rounded-2xl bg-orange-500 hover:bg-orange-400 text-slate-950 font-black text-xs disabled:opacity-40"
        >
          🟨🟥 2nd Yellow
        </button>
        <button
          type="button"
          disabled={busy || isFinalized}
          onClick={() =>
            onSendEvent({
              eventType: 'RED_CARD',
              teamName: selectedTeamName,
              actorName: quickActor,
              value: 0,
              payload: { minute, half },
              commentary: `[${half} ${minute}] RED CARD (${quickActor})`,
            })
          }
          className="touch-target py-3.5 px-3 rounded-2xl bg-red-600 hover:bg-red-500 text-white font-black text-xs disabled:opacity-40"
        >
          🟥 Red Card
        </button>
        <button
          type="button"
          disabled={busy || isFinalized}
          onClick={() =>
            onSendEvent({
              eventType: 'INJURY_STOPPAGE',
              teamName: selectedTeamName,
              actorName: quickActor,
              value: 0,
              payload: { minute, half },
              commentary: `[${half} ${minute}] Injury stoppage involving ${quickActor}`,
            })
          }
          className="touch-target py-3.5 px-3 rounded-2xl bg-slate-800 text-rose-300 font-bold text-xs inline-flex items-center justify-center gap-1 disabled:opacity-40"
        >
          <ShieldAlert className="w-4 h-4" /> Injury
        </button>
      </div>

      {/* Goal Attribution Bottom Sheet */}
      <BottomSheet
        isOpen={goalSheet !== null}
        onClose={() => setGoalSheet(null)}
        title={`Confirm ${goalSheet?.type === 'PENALTY_GOAL' ? 'Penalty Goal' : 'Goal'} (${goalSheet?.team})`}
        subtitle="Attribute goalscorer and optional assist before committing to ledger"
        footer={
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              if (!goalSheet) return;
              onSendEvent({
                eventType: goalSheet.type === 'PENALTY_GOAL' ? 'PENALTY_GOAL' : 'GOAL',
                teamName: goalSheet.team,
                actorName: goalScorer || goalSheet.team,
                secondaryActorName: assistPlayer || null,
                value: 1,
                payload: { minute, half, assist: assistPlayer || undefined },
                commentary: `[${half} ${minute}] GOAL for ${goalSheet.team} by ${goalScorer || goalSheet.team}${assistPlayer ? ` (ast: ${assistPlayer})` : ''}!`,
              });
              setGoalSheet(null);
            }}
            className="touch-target w-full rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs"
          >
            Confirm Goal (+1)
          </button>
        }
      >
        <div className="space-y-3 text-xs">
          <div>
            <label className="block font-bold text-slate-300 mb-1">Goalscorer ({selectedTeamName})</label>
            <select
              value={goalScorer}
              onChange={(e) => setGoalScorer(e.target.value)}
              className="w-full min-h-[44px] bg-slate-950 border border-slate-700 rounded-xl px-3 text-white font-bold"
            >
              <option value="">-- Team Goal / Select Scorer --</option>
              {sideEntries
                .filter((p) => !sentOff.includes(p.playerName))
                .map((p) => (
                  <option key={p.playerName} value={p.playerName}>
                    {p.playerName} ({p.role})
                  </option>
                ))}
            </select>
          </div>
          {goalSheet?.type !== 'PENALTY_GOAL' && (
            <div>
              <label className="block font-bold text-slate-300 mb-1">Assist (Optional)</label>
              <select
                value={assistPlayer}
                onChange={(e) => setAssistPlayer(e.target.value)}
                className="w-full min-h-[44px] bg-slate-950 border border-slate-700 rounded-xl px-3 text-white"
              >
                <option value="">None / Unassisted</option>
                {sideEntries
                  .filter((p) => p.playerName !== goalScorer && !sentOff.includes(p.playerName))
                  .map((p) => (
                    <option key={p.playerName} value={p.playerName}>
                      {p.playerName}
                    </option>
                  ))}
              </select>
            </div>
          )}
        </div>
      </BottomSheet>

      {/* Substitution Bottom Sheet */}
      <BottomSheet
        isOpen={subSheetOpen}
        onClose={() => setSubSheetOpen(false)}
        title={`Football Substitution (${selectedTeamName})`}
        subtitle="Sent-off players are automatically excluded from re-entry"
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
                payload: { playerOff: subOff, playerOn: subOn, minute, half },
                commentary: `[${half} ${minute}] ${selectedTeamName} sub: ${subOn} replaces ${subOff}.`,
              });
              setSubOff('');
              setSubOn('');
              setSubSheetOpen(false);
            }}
            className="touch-target w-full rounded-xl bg-blue-600 text-white font-black text-xs disabled:opacity-40"
          >
            Confirm Substitution
          </button>
        }
      >
        <div className="space-y-3 text-xs">
          <div>
            <label className="block font-bold text-slate-300 mb-1">Player Leaving (OFF)</label>
            <select
              value={subOff}
              onChange={(e) => setSubOff(e.target.value)}
              className="w-full min-h-[44px] bg-slate-950 border border-slate-700 rounded-xl px-3 text-white"
            >
              <option value="">-- Select outgoing player --</option>
              {activeNames.map((nm) => (
                <option key={nm} value={nm}>
                  {nm}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-bold text-slate-300 mb-1">Eligible Substitute (ON)</label>
            <select
              value={subOn}
              onChange={(e) => setSubOn(e.target.value)}
              className="w-full min-h-[44px] bg-slate-950 border border-slate-700 rounded-xl px-3 text-white"
            >
              <option value="">-- Select eligible substitute --</option>
              {benchPool.map((p) => (
                <option key={p.playerName} value={p.playerName}>
                  {p.playerName} ({p.role})
                </option>
              ))}
            </select>
          </div>
        </div>
      </BottomSheet>
    </div>
  );
};
