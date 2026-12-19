import React, { useEffect, useState } from 'react';
import { BottomSheet } from '../../ui/BottomSheet.js';
import { ArrowLeftRight, Play, RotateCcw, Square, Timer } from 'lucide-react';

interface KabaddiScorerConsoleProps {
  match: any;
  busy: boolean;
  isFinalized: boolean;
  rosterPlayers: { t1Entries: any[]; t2Entries: any[] };
  onSendEvent: (payload: any) => void;
}

export const KabaddiScorerConsole: React.FC<KabaddiScorerConsoleProps> = ({
  match,
  busy,
  isFinalized,
  rosterPlayers,
  onSendEvent,
}) => {
  const raidDuration = Number(match?.ruleSnapshot?.raidSeconds || 30);
  const [raidClock, setRaidClock] = useState(raidDuration);
  const [timerRunning, setTimerRunning] = useState(false);
  const [selectedSide, setSelectedSide] = useState<'team1' | 'team2'>('team1');
  const [actor, setActor] = useState('');
  const [subSheetOpen, setSubSheetOpen] = useState(false);
  const [subOff, setSubOff] = useState('');
  const [subOn, setSubOn] = useState('');

  useEffect(() => {
    if (!timerRunning) return;
    if (raidClock <= 0) {
      setTimerRunning(false);
      return;
    }
    const t = setInterval(() => setRaidClock((c) => Math.max(0, c - 1)), 1000);
    return () => clearInterval(t);
  }, [timerRunning, raidClock]);

  const state = match?.state || {};
  const selectedTeamName = selectedSide === 'team1' ? match.team1Name : match.team2Name;
  const sideEntries = selectedSide === 'team1' ? rosterPlayers.t1Entries : rosterPlayers.t2Entries;
  const activeNames: string[] =
    (selectedSide === 'team1' ? state.team1?.activePlayers : state.team2?.activePlayers) ||
    sideEntries.filter((p) => p.lineupStatus !== 'SUBSTITUTE').map((p) => p.playerName);
  const outNames: string[] = (selectedSide === 'team1' ? state.team1?.outPlayers : state.team2?.outPlayers) || [];
  const benchPool = sideEntries.filter((p) => p.lineupStatus === 'SUBSTITUTE');

  return (
    <div className="space-y-4">
      {/* 30s Live Raid Timer & Half Phases */}
      <div className="bg-brand-card border border-slate-800 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-3">
          <div className={`px-3 py-1.5 rounded-xl border font-black tabular-nums inline-flex items-center gap-1.5 ${
            raidClock <= 5 ? 'bg-red-500/20 border-red-500 text-red-300 animate-pulse' : 'bg-amber-500/15 border-amber-500/35 text-amber-300'
          }`}>
            <Timer className="w-4 h-4" /> Raid: {raidClock}s
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setTimerRunning((v) => !v)}
              className="min-h-[44px] px-3.5 rounded-xl bg-emerald-500 text-slate-950 font-black inline-flex items-center gap-1"
            >
              {timerRunning ? <><Square className="w-3 h-3" /> Stop</> : <><Play className="w-3 h-3" /> Raid Clock</>}
            </button>
            <button
              type="button"
              onClick={() => {
                setTimerRunning(false);
                setRaidClock(raidDuration);
              }}
              aria-label="Reset Raid Timer"
              className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl bg-slate-800 text-slate-300"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-slate-400 font-bold mr-1">Half: <strong className="text-white">{state.half || '1st Half'}</strong></span>
          {[
            { type: 'HALF_TIME', label: 'Half Time', msg: 'Half-Time in Kabaddi.' },
            { type: 'SECOND_HALF', label: '2nd Half', msg: '2nd Half resumed.' },
            { type: 'FULL_TIME', label: 'Full Time', msg: 'Final whistle blown.' },
          ].map((ph) => (
            <button
              key={ph.type}
              type="button"
              disabled={busy || isFinalized}
              onClick={() => onSendEvent({ eventType: ph.type, commentary: ph.msg })}
              className="min-h-[44px] px-3.5 py-2 bg-slate-950 border border-slate-700 text-slate-200 rounded-xl font-bold disabled:opacity-40"
            >
              {ph.label}
            </button>
          ))}
        </div>
      </div>

      {/* Interactive 7-Slot Live Mat Status + Raider Selection */}
      <div className="bg-brand-card border border-slate-800 rounded-2xl p-4 space-y-3 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex gap-2">
            {(['team1', 'team2'] as const).map((side) => {
              const nm = side === 'team1' ? match.team1Name : match.team2Name;
              const onMat = side === 'team1' ? state.team1?.onMat ?? 7 : state.team2?.onMat ?? 7;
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
                  {nm} ({onMat}/7 On Mat)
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

        {/* Active On-Mat Chips */}
        <div>
          <div className="text-xs font-black text-emerald-400 uppercase mb-1.5">
            Active On Mat ({activeNames.length}) — Tap Raider / Defender
          </div>
          <div className="flex flex-wrap gap-1.5">
            {activeNames.map((nm) => (
              <button
                key={nm}
                type="button"
                onClick={() => setActor(actor === nm ? '' : nm)}
                className={`min-h-[44px] px-3.5 py-2 rounded-xl font-bold border transition-colors ${
                  actor === nm
                    ? 'bg-amber-400 text-slate-950 border-amber-300 font-black'
                    : 'bg-slate-950 text-slate-200 border-slate-800 hover:border-emerald-500/40'
                }`}
              >
                {nm}
              </button>
            ))}
          </div>
        </div>

        {outNames.length > 0 && (
          <div>
            <div className="text-xs font-black text-rose-400 uppercase mb-1">Out Bench FIFO Revival Queue ({outNames.length})</div>
            <div className="flex flex-wrap gap-1.5">
              {outNames.map((nm, idx) => (
                <span key={`${nm}-${idx}`} className="px-2.5 py-1 rounded-lg bg-rose-950/30 border border-rose-500/30 text-rose-300 text-xs">
                  #{idx + 1} {nm}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Per-Team Rule-Locked Scoring Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {[
          { team: match.team1Name, defOnMat: state.team1?.onMat ?? 7, oppOnMat: state.team2?.onMat ?? 7 },
          { team: match.team2Name, defOnMat: state.team2?.onMat ?? 7, oppOnMat: state.team1?.onMat ?? 7 },
        ].map(({ team, defOnMat, oppOnMat }) => {
          const canSuperTackle = defOnMat >= 1 && defOnMat <= 3;
          const canBonus = oppOnMat >= 6;
          const canAllOut = oppOnMat === 0;
          const actName = actor || team;

          return (
            <div key={team} className="bg-brand-card border border-slate-800 rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-black text-sm text-white truncate">{team}</span>
                <span className="text-xs font-bold text-emerald-300">{defOnMat}/7 Active</span>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={busy || isFinalized}
                  onClick={() => {
                    setTimerRunning(false);
                    setRaidClock(raidDuration);
                    onSendEvent({ eventType: 'RAID_POINT', teamName: team, actorName: actName, value: 1, commentary: `Raid Point (+1) by ${actName}!` });
                  }}
                  className="min-h-[56px] bg-emerald-500 text-slate-950 font-black rounded-xl text-sm disabled:opacity-40"
                >
                  Raid +1
                </button>
                <button
                  type="button"
                  disabled={busy || isFinalized}
                  onClick={() => {
                    setTimerRunning(false);
                    setRaidClock(raidDuration);
                    onSendEvent({ eventType: 'TACKLE_POINT', teamName: team, actorName: actName, value: 1, commentary: `Tackle Point (+1) by ${actName}!` });
                  }}
                  className="min-h-[56px] bg-blue-600 text-white font-black rounded-xl text-sm disabled:opacity-40"
                >
                  Tackle +1
                </button>
                <button
                  type="button"
                  disabled={busy || isFinalized}
                  onClick={() => {
                    setTimerRunning(false);
                    setRaidClock(raidDuration);
                    onSendEvent({ eventType: 'SUPER_RAID', teamName: team, actorName: actName, value: 3, commentary: `SUPER RAID (+3) by ${actName}!` });
                  }}
                  className="min-h-[48px] bg-amber-500 text-slate-950 font-black rounded-xl text-xs disabled:opacity-40"
                >
                  Super Raid +3
                </button>
                <button
                  type="button"
                  disabled={busy || isFinalized || !canSuperTackle}
                  title={canSuperTackle ? 'Super Tackle Active (<=3 defenders)' : `Requires 1–3 defenders on mat (currently ${defOnMat})`}
                  onClick={() => onSendEvent({ eventType: 'SUPER_TACKLE', teamName: team, actorName: actName, value: 2, commentary: `SUPER TACKLE (+2) by ${actName}!` })}
                  className={`min-h-[48px] font-black rounded-xl text-xs ${
                    canSuperTackle ? 'bg-cyan-400 text-slate-950' : 'bg-slate-800 text-slate-500 opacity-45 cursor-not-allowed'
                  }`}
                >
                  Super Tackle +2
                </button>
                <button
                  type="button"
                  disabled={busy || isFinalized || !canBonus}
                  title={canBonus ? 'Bonus active (>=6 defenders)' : `Bonus requires >=6 opponents (currently ${oppOnMat})`}
                  onClick={() => onSendEvent({ eventType: 'BONUS_POINT', teamName: team, actorName: actName, value: 1, commentary: `Bonus Point (+1) for ${team}!` })}
                  className={`min-h-[44px] font-bold rounded-xl text-xs ${
                    canBonus ? 'bg-slate-800 text-white border border-slate-700' : 'bg-slate-800 text-slate-500 opacity-45 cursor-not-allowed'
                  }`}
                >
                  Bonus +1
                </button>
                <button
                  type="button"
                  disabled={busy || isFinalized || !canAllOut}
                  title={canAllOut ? 'All Out Ready (0 opponents on mat)' : `Opponent still has ${oppOnMat} on mat`}
                  onClick={() => onSendEvent({ eventType: 'ALL_OUT', teamName: team, actorName: actName, value: 2, commentary: `ALL OUT (+2) scored by ${team}!` })}
                  className={`min-h-[44px] font-black rounded-xl text-xs ${
                    canAllOut ? 'bg-red-600 text-white' : 'bg-slate-800 text-slate-500 opacity-45 cursor-not-allowed'
                  }`}
                >
                  All Out +2
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <BottomSheet
        isOpen={subSheetOpen}
        onClose={() => setSubSheetOpen(false)}
        title={`Kabaddi Substitution (${selectedTeamName})`}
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
                commentary: `${selectedTeamName} Kabaddi sub: ${subOn} replaces ${subOff}.`,
              });
              setSubOff('');
              setSubOn('');
              setSubSheetOpen(false);
            }}
            className="touch-target w-full rounded-xl bg-emerald-500 text-slate-950 font-black text-xs disabled:opacity-40"
          >
            Confirm Substitution
          </button>
        }
      >
        <div className="space-y-3 text-xs">
          <div>
            <label className="block font-bold text-slate-300 mb-1">Active Player Leaving (OFF)</label>
            <select value={subOff} onChange={(e) => setSubOff(e.target.value)} className="w-full min-h-[44px] bg-slate-950 border border-slate-700 rounded-xl px-3 text-white">
              <option value="">-- Select outgoing player --</option>
              {activeNames.map((nm) => <option key={nm} value={nm}>{nm}</option>)}
            </select>
          </div>
          <div>
            <label className="block font-bold text-slate-300 mb-1">Reserve Player Entering (ON)</label>
            <select value={subOn} onChange={(e) => setSubOn(e.target.value)} className="w-full min-h-[44px] bg-slate-950 border border-slate-700 rounded-xl px-3 text-white">
              <option value="">-- Select bench player --</option>
              {benchPool.map((p) => <option key={p.playerName} value={p.playerName}>{p.playerName}</option>)}
            </select>
          </div>
        </div>
      </BottomSheet>
    </div>
  );
};
