import React, { useState } from 'react';
import { BottomSheet } from '../../ui/BottomSheet.js';
import { PlayerAvatar } from '../../ui/PlayerAvatar.js';
import { CRICKET_FIELD_ZONES } from '../../matches/CricketWagonSelectorModal.js';
import { ArrowLeftRight, Eye, Target, Users } from 'lucide-react';
import { formatDismissalText } from '@sports-ghuru/shared';
import { CricketOfficialsPanel } from './CricketOfficialsPanel.js';

interface CricketScorerConsoleProps {
  match: any;
  busy: boolean;
  isFinalized: boolean;
  striker: string;
  nonStriker: string;
  bowler: string;
  setStriker: (name: string) => void;
  setNonStriker: (name: string) => void;
  setBowler: (name: string) => void;
  rosterPlayers: { t1Entries: any[]; t2Entries: any[] };
  regPlayers: any[];
  askWagonOnRun: boolean;
  setAskWagonOnRun: React.Dispatch<React.SetStateAction<boolean>>;
  shotZone: string;
  setShotZone: (z: string) => void;
  onTriggerRunWagon: (runs: number) => void;
  onTriggerCatchWicket: (data: { dismissedBatter: string; wicketType: string; fielder: string; nextBatter: string }) => void;
  onOpenSecondInnings: () => void;
  onInspectPlayer: (player: any, teamName?: string) => void;
  onSendEvent: (payload: any) => void;
}

export const CricketScorerConsole: React.FC<CricketScorerConsoleProps> = ({
  match,
  busy,
  isFinalized,
  striker,
  nonStriker,
  bowler,
  setStriker,
  setNonStriker,
  setBowler,
  rosterPlayers,
  regPlayers,
  askWagonOnRun,
  setAskWagonOnRun,
  shotZone,
  setShotZone,
  onTriggerRunWagon,
  onTriggerCatchWicket,
  onOpenSecondInnings,
  onInspectPlayer,
  onSendEvent,
}) => {
  const [assignTarget, setAssignTarget] = useState<'striker' | 'nonStriker' | 'bowler'>('striker');
  const [showSquadPicker, setShowSquadPicker] = useState(false);
  const [squadSearch, setSquadSearch] = useState('');
  const [extraMode, setExtraMode] = useState<null | 'WIDE' | 'NB' | 'BYE' | 'LB'>(null);

  // Mobile Bottom Sheet workflows (Zero window.prompt!)
  const [wicketSheetOpen, setWicketSheetOpen] = useState(false);
  const [dismissedEnd, setDismissedEnd] = useState<'striker' | 'nonStriker'>('striker');
  const [wicketType, setWicketType] = useState('Bowled');
  const [fielder, setFielder] = useState('');
  const [directHit, setDirectHit] = useState(false);
  const [wicketErr, setWicketErr] = useState('');
  const [nextBatter, setNextBatter] = useState('');

  const [retireSheet, setRetireSheet] = useState<null | 'RETIRE_HURT' | 'RETIRE_OUT' | 'RETURN_RETIRED_HURT' | 'CHANGE_BOWLER'>(null);
  const [sheetPlayerInput, setSheetPlayerInput] = useState('');

  const inningsList: any[] = Array.isArray(match?.state?.innings) ? match.state.innings : [];
  const currentInnings = inningsList[inningsList.length - 1];

  if (!currentInnings) {
    return (
      <div className="bg-brand-card border border-slate-800 rounded-2xl p-6 text-center space-y-3 text-xs">
        <div className="font-black text-white text-sm">Waiting for Toss &amp; Openers</div>
        <p className="text-slate-400">Complete the Coin Toss and select Opening Striker, Non-Striker, and Bowler to begin scoring.</p>
      </div>
    );
  }

  const battingTeamName = currentInnings.battingTeam || match.team1Name;
  const bowlingTeamName = currentInnings.bowlingTeam || match.team2Name;
  const battingSquad = battingTeamName === match.team1Name ? rosterPlayers.t1Entries : rosterPlayers.t2Entries;
  const bowlingSquad = bowlingTeamName === match.team1Name ? rosterPlayers.t1Entries : rosterPlayers.t2Entries;

  const strikerStat = currentInnings.battingCard?.find((b: any) => b.playerName === striker);
  const nonStrikerStat = currentInnings.battingCard?.find((b: any) => b.playerName === nonStriker);
  const bowlerStat = currentInnings.bowlingCard?.find((bw: any) => bw.playerName === bowler);

  const dismissedSet = new Set<string>(
    (currentInnings.battingCard || []).filter((b: any) => b.isOut).map((b: any) => b.playerName)
  );
  const retiredHurtList: string[] = (currentInnings.battingCard || [])
    .filter((b: any) => !b.isOut && b.dismissalText === 'retired hurt')
    .map((b: any) => b.playerName);
  const retiredHurtSet = new Set<string>(retiredHurtList);

  const ballsPerOver = Number(match?.ruleSnapshot?.ballsPerOver || 6);
  const legalBalls = Number(currentInnings.legalBalls || 0);
  const atStartOfNewOver = legalBalls > 0 && legalBalls % ballsPerOver === 0;
  const lastOverBowler = currentInnings.lastCompletedOverBowler;
  const needBowlerChange = atStartOfNewOver && lastOverBowler && bowler === lastOverBowler;

  const activeSquadEntries = assignTarget === 'bowler' ? bowlingSquad : battingSquad;
  const filteredEntries = squadSearch.trim()
    ? activeSquadEntries.filter(
        (p: any) =>
          String(p.playerName || '').toLowerCase().includes(squadSearch.trim().toLowerCase()) ||
          String(p.role || '').toLowerCase().includes(squadSearch.trim().toLowerCase())
      )
    : activeSquadEntries;

  const availableNextBatters = battingSquad.filter(
    (p: any) =>
      !dismissedSet.has(p.playerName) &&
      !retiredHurtSet.has(p.playerName) &&
      p.playerName !== striker &&
      p.playerName !== nonStriker
  );

  const eligibleReplacementBowlers = bowlingSquad.filter(
    (p: any) => !p.isWicketkeeper && p.playerName !== bowler
  );

  const targetOutBatter = dismissedEnd === 'nonStriker' ? nonStriker : striker;

  return (
    <div className="space-y-4">
      {/* Live Crease & Bowler Trio (Tap to switch picker end) */}
      {/* Compact 3-across strip on phones so the run keypad stays in view
          without scrolling between balls; full stats layout from sm+. */}
      <div className="grid grid-cols-3 gap-2 sm:gap-2.5">
        <button
          type="button"
          onClick={() => {
            setAssignTarget('striker');
            setShowSquadPicker(true);
          }}
          className={`touch-target text-left rounded-2xl border px-2.5 py-2 sm:px-4 sm:py-3 flex items-center justify-between gap-2 transition ${
            assignTarget === 'striker'
              ? 'bg-emerald-500/15 border-emerald-400 ring-1 ring-emerald-400/40'
              : 'bg-brand-card border-slate-800'
          }`}
        >
          <div className="min-w-0">
            <div className="text-xs font-black text-emerald-400 uppercase">Striker *</div>
            <div className="font-black text-sm text-white truncate">{striker}</div>
          </div>
          <div className="text-right tabular-nums shrink-0">
            <div className="text-base font-black text-white">
              {strikerStat?.runs ?? 0}
              <span className="text-xs text-slate-400">({strikerStat?.balls ?? 0})</span>
            </div>
            <div className="hidden sm:block text-xs text-cyan-300">SR {strikerStat?.strikeRate ?? '0.0'}</div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            setAssignTarget('nonStriker');
            setShowSquadPicker(true);
          }}
          className={`touch-target text-left rounded-2xl border px-2.5 py-2 sm:px-4 sm:py-3 flex items-center justify-between gap-2 transition ${
            assignTarget === 'nonStriker'
              ? 'bg-cyan-500/15 border-cyan-400 ring-1 ring-cyan-400/40'
              : 'bg-brand-card border-slate-800'
          }`}
        >
          <div className="min-w-0">
            <div className="text-xs font-black text-cyan-400 uppercase">Non-Striker</div>
            <div className="font-black text-sm text-white truncate">{nonStriker}</div>
          </div>
          <div className="text-right tabular-nums shrink-0">
            <div className="text-base font-black text-white">
              {nonStrikerStat?.runs ?? 0}
              <span className="text-xs text-slate-400">({nonStrikerStat?.balls ?? 0})</span>
            </div>
            <div className="hidden sm:block text-xs text-slate-400">SR {nonStrikerStat?.strikeRate ?? '0.0'}</div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            setAssignTarget('bowler');
            setShowSquadPicker(true);
          }}
          className={`touch-target text-left rounded-2xl border px-2.5 py-2 sm:px-4 sm:py-3 flex items-center justify-between gap-2 transition ${
            assignTarget === 'bowler'
              ? 'bg-amber-500/15 border-amber-400 ring-1 ring-amber-400/40'
              : 'bg-brand-card border-slate-800'
          }`}
        >
          <div className="min-w-0">
            <div className="text-xs font-black text-amber-400 uppercase">Bowler</div>
            <div className="font-black text-sm text-white truncate">{bowler}</div>
          </div>
          <div className="text-right tabular-nums shrink-0">
            <div className="text-base font-black text-amber-400">
              {bowlerStat?.wickets ?? 0}-{bowlerStat?.runsConceded ?? 0}
            </div>
            <div className="hidden sm:block text-xs text-slate-400">
              {bowlerStat?.overs ?? '0.0'} ov • Ec {bowlerStat?.economy ?? '0.00'}
            </div>
          </div>
        </button>
      </div>

      {/* Over Complete Auto Prompt */}
      {needBowlerChange && !currentInnings.isCompleted && (
        <div className="p-3.5 rounded-2xl bg-amber-500/15 border border-amber-400/50 text-xs space-y-2">
          <div className="font-black text-amber-300 flex flex-wrap items-center justify-between gap-2">
            <span>Over {Math.floor(legalBalls / ballsPerOver)} Complete! Pick Next Bowler ({bowlingTeamName})</span>
            <span className="text-xs text-amber-200">{lastOverBowler} cannot bowl consecutive overs</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {bowlingSquad
              .filter((p: any) => p.playerName !== lastOverBowler && !p.isWicketkeeper)
              .map((p: any) => (
                <button
                  key={p.playerName}
                  type="button"
                  onClick={() => {
                    setBowler(p.playerName);
                    onSendEvent({
                      eventType: 'SET_PLAYERS',
                      payload: { bowler: p.playerName },
                      commentary: `New over: ${p.playerName} comes into the attack.`,
                    });
                  }}
                  className="touch-target px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs"
                >
                  ⚾ {p.jerseyNumber ? `#${p.jerseyNumber} ` : ''}{p.playerName}
                </button>
              ))}
          </div>
        </div>
      )}

      {/* Primary One-Thumb Scoring Keypad: Priority Row (0 1 2 3 4 6 Wicket) */}
      <div className="bg-brand-card border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4">
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5 text-xs">
            <span className="font-black text-slate-400 uppercase tracking-wider">
              Scoring Controls {askWagonOnRun && !shotZone ? '· Wagon Map Active' : ''}
            </span>
            <button
              type="button"
              onClick={() => setAskWagonOnRun((v) => !v)}
              className={`min-h-[44px] px-3 py-1.5 rounded-full font-bold border text-xs ${
                askWagonOnRun ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300' : 'bg-slate-900 border-slate-700 text-slate-400'
              }`}
            >
              Ground Map: {askWagonOnRun ? 'ON' : 'OFF'}
            </button>
          </div>

          <div className="grid grid-cols-4 sm:grid-cols-7 gap-2">
            {[0, 1, 2, 3, 4, 6].map((runs) => (
              <button
                key={runs}
                type="button"
                disabled={busy || isFinalized || Boolean(currentInnings.isCompleted)}
                onClick={() => {
                  if (runs > 0 && askWagonOnRun && !shotZone) {
                    onTriggerRunWagon(runs);
                    return;
                  }
                  onSendEvent({
                    eventType: 'BALL',
                    actorName: striker,
                    secondaryActorName: bowler,
                    value: runs,
                    payload: { runsOffBat: runs, striker, bowler, shotZone: shotZone || undefined },
                    commentary: `${bowler} to ${striker}: ${
                      runs === 4 ? 'FOUR!' : runs === 6 ? 'SIX!' : runs === 0 ? 'Dot ball.' : `${runs} run(s).`
                    }${shotZone && runs > 0 ? ` (${shotZone})` : ''}`,
                  });
                }}
                className={`min-h-[56px] rounded-2xl font-black text-xl transition-transform active:scale-95 disabled:opacity-40 ${
                  runs === 4
                    ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/20'
                    : runs === 6
                    ? 'bg-emerald-500 text-slate-950 shadow-lg shadow-emerald-500/20'
                    : 'bg-slate-800 hover:bg-slate-700 text-white'
                }`}
              >
                {runs === 0 ? '0' : runs}
              </button>
            ))}

            <button
              type="button"
              disabled={busy || isFinalized || Boolean(currentInnings.isCompleted)}
              onClick={() => {
                setExtraMode(null);
                setFielder('');
                setNextBatter(availableNextBatters[0]?.playerName || '');
                setWicketSheetOpen(true);
              }}
              className="col-span-2 sm:col-span-1 min-h-[56px] bg-red-600 hover:bg-red-500 text-white rounded-2xl font-black text-sm disabled:opacity-40"
            >
              WICKET
            </button>
          </div>
        </div>

        {/* Frequency-Grouped Extras Row */}
        <div className="grid grid-cols-4 gap-2">
          {[
            { id: 'WIDE' as const, label: 'Wide', active: 'bg-amber-500 text-slate-950', base: 'bg-amber-500/15 text-amber-300 border-amber-500/40' },
            { id: 'NB' as const, label: 'No Ball', active: 'bg-amber-500 text-slate-950', base: 'bg-amber-500/15 text-amber-300 border-amber-500/40' },
            { id: 'BYE' as const, label: 'Bye', active: 'bg-blue-500 text-white', base: 'bg-slate-800 text-slate-200 border-slate-700' },
            { id: 'LB' as const, label: 'Leg Bye', active: 'bg-blue-500 text-white', base: 'bg-slate-800 text-slate-200 border-slate-700' },
          ].map((ex) => (
            <button
              key={ex.id}
              type="button"
              disabled={busy || isFinalized || Boolean(currentInnings.isCompleted)}
              onClick={() => setExtraMode(extraMode === ex.id ? null : ex.id)}
              className={`min-h-[46px] rounded-xl font-black text-xs border disabled:opacity-40 ${
                extraMode === ex.id ? ex.active : ex.base
              }`}
            >
              {ex.label}
            </button>
          ))}
        </div>

        {extraMode && (
          <div className="p-3 rounded-xl bg-slate-950 border border-amber-500/40 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-black text-amber-300 uppercase">Select {extraMode} Extra Runs:</span>
            <div className="flex flex-wrap gap-1.5">
              {(extraMode === 'WIDE' || extraMode === 'NB' ? [0, 1, 2, 3, 4, 6] : [1, 2, 3, 4]).map((xRun) => (
                <button
                  key={xRun}
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    if (extraMode === 'WIDE') {
                      onSendEvent({ eventType: 'BALL', actorName: striker, secondaryActorName: bowler, value: 1 + xRun, payload: { runsOffBat: 0, isWide: true, extraRuns: 1 + xRun, striker, bowler }, commentary: `${bowler} bowls Wide (+${1 + xRun}).` });
                    } else if (extraMode === 'NB') {
                      onSendEvent({ eventType: 'BALL', actorName: striker, secondaryActorName: bowler, value: 1 + xRun, payload: { runsOffBat: xRun, isNoBall: true, extraRuns: 1, striker, bowler, shotZone: shotZone || undefined }, commentary: `${bowler} NO BALL${xRun > 0 ? ` + ${xRun} off bat` : ''} (+${1 + xRun}).` });
                    } else if (extraMode === 'BYE') {
                      onSendEvent({ eventType: 'BALL', actorName: striker, secondaryActorName: bowler, value: xRun, payload: { runsOffBat: xRun, isBye: true, striker, bowler }, commentary: `${xRun} Bye(s) taken.` });
                    } else {
                      onSendEvent({ eventType: 'BALL', actorName: striker, secondaryActorName: bowler, value: xRun, payload: { runsOffBat: xRun, isLegBye: true, striker, bowler }, commentary: `${xRun} Leg Bye(s) taken.` });
                    }
                    setExtraMode(null);
                  }}
                  className="min-h-[44px] px-3.5 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black"
                >
                  {extraMode === 'WIDE' ? `Wd${xRun > 0 ? `+${xRun}` : ''}` : extraMode === 'NB' ? `Nb${xRun > 0 ? `+${xRun}` : ''}` : `${xRun} ${extraMode}`}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Quick Shot Zone Preset */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
          <Target className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
          {CRICKET_FIELD_ZONES.map((z) => (
            <button
              key={z.key}
              type="button"
              onClick={() => setShotZone(shotZone === z.key ? '' : z.key)}
              className={`min-h-[44px] px-3 py-1.5 rounded-xl text-xs font-bold border whitespace-nowrap shrink-0 ${
                shotZone === z.key ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200' : 'bg-slate-950 border-slate-800 text-slate-400'
              }`}
            >
              {z.label}
            </button>
          ))}
        </div>

        {/* Rule-Driven Action Bar (Zero window.prompt!) */}
        <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-800 text-xs">
          <button
            type="button"
            onClick={() => {
              const tmp = striker;
              setStriker(nonStriker);
              setNonStriker(tmp);
              onSendEvent({ eventType: 'SET_PLAYERS', payload: { striker: nonStriker, nonStriker: tmp }, commentary: `Strike rotated to ${nonStriker}` });
            }}
            className="min-h-[44px] px-3.5 py-2 bg-slate-800 hover:bg-slate-700 font-bold rounded-xl text-cyan-300 inline-flex items-center gap-1.5"
          >
            <ArrowLeftRight className="w-3.5 h-3.5" /> Swap Strike
          </button>

          {inningsList.length < 2 && (
            <button
              type="button"
              disabled={busy || isFinalized}
              onClick={onOpenSecondInnings}
              className="min-h-[44px] px-3.5 py-2 bg-blue-600/20 text-blue-300 border border-blue-500/40 font-bold rounded-xl disabled:opacity-40"
            >
              Start 2nd Innings
            </button>
          )}

          <button
            type="button"
            disabled={busy || isFinalized || Boolean(currentInnings.isCompleted)}
            onClick={() => {
              setSheetPlayerInput(availableNextBatters[0]?.playerName || '');
              setRetireSheet('RETIRE_HURT');
            }}
            className="min-h-[44px] px-3.5 py-2 bg-amber-500/15 text-amber-300 border border-amber-500/35 font-bold rounded-xl disabled:opacity-40"
          >
            Retire Hurt
          </button>

          <button
            type="button"
            disabled={busy || isFinalized || Boolean(currentInnings.isCompleted)}
            onClick={() => {
              setSheetPlayerInput(availableNextBatters[0]?.playerName || '');
              setRetireSheet('RETIRE_OUT');
            }}
            className="min-h-[44px] px-3.5 py-2 bg-rose-500/15 text-rose-300 border border-rose-500/35 font-bold rounded-xl disabled:opacity-40"
          >
            Retire Out
          </button>

          {retiredHurtList.length > 0 && (
            <button
              type="button"
              disabled={busy || isFinalized || Boolean(currentInnings.isCompleted)}
              onClick={() => {
                setSheetPlayerInput(retiredHurtList[0]);
                setRetireSheet('RETURN_RETIRED_HURT');
              }}
              className="min-h-[44px] px-3.5 py-2 bg-emerald-500/15 text-emerald-300 border border-emerald-500/35 font-bold rounded-xl disabled:opacity-40"
            >
              Return Retired Hurt
            </button>
          )}

          <button
            type="button"
            disabled={busy || isFinalized || Boolean(currentInnings.isCompleted)}
            onClick={() => {
              setSheetPlayerInput(eligibleReplacementBowlers[0]?.playerName || '');
              setRetireSheet('CHANGE_BOWLER');
            }}
            className="min-h-[44px] px-3.5 py-2 bg-slate-800 text-slate-300 border border-slate-700 font-bold rounded-xl disabled:opacity-40"
          >
            Change Bowler (Injury)
          </button>
        </div>
      </div>

      {/* Team-Separated Squad Picker (Collapsible to keep scoring buttons reachable) */}
      <div className="bg-brand-card border border-slate-800 rounded-2xl p-4 space-y-3 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setShowSquadPicker((v) => !v)}
            className="min-h-[40px] font-black text-slate-200 flex items-center gap-1.5"
          >
            <Users className={`w-4 h-4 ${assignTarget === 'bowler' ? 'text-amber-400' : 'text-emerald-400'}`} />
            {assignTarget === 'bowler'
              ? `${bowlingTeamName} Bowling XI`
              : `${battingTeamName} Batting XI → ${assignTarget === 'nonStriker' ? 'Non-Striker' : 'Striker'}`}
            <span className="text-emerald-400 ml-1">({showSquadPicker ? 'Hide' : 'Select player'})</span>
          </button>
          {showSquadPicker && (
            <input
              type="text"
              value={squadSearch}
              onChange={(e) => setSquadSearch(e.target.value)}
              placeholder="Filter player..."
              className="bg-slate-950 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-white w-44"
            />
          )}
        </div>

        {showSquadPicker && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-56 overflow-y-auto">
          {(filteredEntries.length > 0
            ? filteredEntries
            : regPlayers.map((rp) => ({
                playerName: rp.fullName,
                role: rp.playingPosition || 'Player',
                jerseyNumber: rp.jerseyNumber,
                photoUrl: rp.photoUrl,
                isVerified: rp.isVerified,
              }))
          ).map((entry: any, idx: number) => {
            const pName = entry.playerName;
            const isOut = dismissedSet.has(pName);
            const isRetiredHurt = retiredHurtSet.has(pName);
            const isAtOtherEnd =
              (assignTarget === 'striker' && pName === nonStriker) ||
              (assignTarget === 'nonStriker' && pName === striker);
            const isCurrentTarget =
              (assignTarget === 'striker' && pName === striker) ||
              (assignTarget === 'nonStriker' && pName === nonStriker) ||
              (assignTarget === 'bowler' && pName === bowler);
            const isConsecutiveBowler = assignTarget === 'bowler' && atStartOfNewOver && lastOverBowler === pName;
            const isWKAsBowler = assignTarget === 'bowler' && Boolean(entry.isWicketkeeper);
            const disabled =
              (assignTarget !== 'bowler' && (isOut || isAtOtherEnd)) || isConsecutiveBowler || isWKAsBowler;

            return (
              <div
                key={`${pName}-${idx}`}
                role="button"
                tabIndex={disabled ? -1 : 0}
                onClick={() => {
                  if (disabled) return;
                  if (assignTarget === 'striker') setStriker(pName);
                  else if (assignTarget === 'nonStriker') setNonStriker(pName);
                  else setBowler(pName);
                }}
                className={`min-h-[48px] p-2.5 rounded-xl border flex items-center justify-between gap-2 transition ${
                  isCurrentTarget
                    ? 'bg-emerald-500/20 border-emerald-400 text-white'
                    : disabled
                    ? 'bg-slate-950/50 border-slate-800/70 opacity-50 cursor-not-allowed'
                    : 'bg-slate-950 border-slate-800 hover:border-blue-500/50 cursor-pointer'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <PlayerAvatar name={pName} photoUrl={entry.photoUrl} jerseyNumber={entry.jerseyNumber} isVerified={entry.isVerified} size="xs" />
                  <div className="min-w-0">
                    <div className="font-bold text-white truncate">{pName}</div>
                    <div className="text-xs text-slate-400 truncate">
                      {isOut ? 'Dismissed' : isConsecutiveBowler ? 'Bowled Last Over' : isWKAsBowler ? 'Wicketkeeper' : isRetiredHurt ? 'Retired Hurt' : entry.role}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onInspectPlayer(entry, assignTarget === 'bowler' ? bowlingTeamName : battingTeamName);
                  }}
                  aria-label={`Inspect ${pName}`}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-cyan-300"
                >
                  <Eye className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })}
        </div>
        )}
      </div>

      {/* Wicket Bottom Sheet */}
      <BottomSheet
        isOpen={wicketSheetOpen}
        onClose={() => {
          setWicketErr('');
          setWicketSheetOpen(false);
        }}
        title={`Record Wicket (${targetOutBatter} Out)`}
        subtitle="Select dismissal details & eligible incoming batter"
        footer={
          <button
            type="button"
            disabled={busy || !nextBatter.trim()}
            onClick={() => {
              const needsFielder = wicketType === 'Caught' || wicketType === 'Run Out';
              const keeperName = bowlingSquad.find((f: any) => f.isWicketkeeper)?.playerName || '';
              const effectiveFielder =
                wicketType === 'Caught & Bowled'
                  ? bowler
                  : wicketType === 'Stumped'
                    ? fielder || keeperName
                    : fielder;

              if (needsFielder && !effectiveFielder.trim()) {
                setWicketErr('Choose the fielder first (Mudhal-la fielder-a choose pannunga).');
                return;
              }
              setWicketErr('');
              const chosenNext = nextBatter.trim() || availableNextBatters[0]?.playerName || 'New Batter';
              setWicketSheetOpen(false);
              if (wicketType === 'Caught' && askWagonOnRun && !shotZone) {
                onTriggerCatchWicket({ dismissedBatter: targetOutBatter, wicketType, fielder: effectiveFielder, nextBatter: chosenNext });
                return;
              }
              const dismissalText = formatDismissalText({
                wicketType,
                fielder: effectiveFielder,
                bowler,
                directHit: wicketType === 'Run Out' && directHit,
              });
              onSendEvent({
                eventType: 'BALL',
                actorName: striker,
                secondaryActorName: bowler,
                value: 0,
                payload: {
                  runsOffBat: 0,
                  isWicket: true,
                  wicketType,
                  fielder: effectiveFielder,
                  directHit: wicketType === 'Run Out' && directHit,
                  requireFielder: needsFielder,
                  dismissedBatter: targetOutBatter,
                  nextBatter: chosenNext,
                  striker,
                  bowler,
                  shotZone: shotZone || undefined,
                },
                commentary: `WICKET! ${targetOutBatter} ${dismissalText}!`,
              });
              setDismissedEnd('striker');
              setFielder('');
              setDirectHit(false);
            }}
            className="touch-target w-full rounded-xl bg-red-600 hover:bg-red-500 text-white font-black text-xs disabled:opacity-40"
          >
            {wicketType === 'Caught' && askWagonOnRun ? 'Pick Catch Ground Zone & Confirm' : 'Confirm Dismissal'}
          </button>
        }
      >
        <div className="space-y-3 text-xs">
          {wicketErr && (
            <div className="px-3 py-2 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-200 font-bold">
              {wicketErr}
            </div>
          )}

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setDismissedEnd('striker')}
              className={`touch-target rounded-xl font-bold border ${dismissedEnd === 'striker' ? 'bg-red-600 text-white border-red-400' : 'bg-slate-950 text-slate-300 border-slate-700'}`}
            >
              Striker: {striker}
            </button>
            <button
              type="button"
              onClick={() => setDismissedEnd('nonStriker')}
              className={`touch-target rounded-xl font-bold border ${dismissedEnd === 'nonStriker' ? 'bg-red-600 text-white border-red-400' : 'bg-slate-950 text-slate-300 border-slate-700'}`}
            >
              Non-Striker: {nonStriker}
            </button>
          </div>

          <div>
            <label className="block font-bold text-slate-300 mb-1.5">Dismissal Type</label>
            <div className="grid grid-cols-2 gap-2">
              {['Bowled', 'Caught', 'Caught & Bowled', 'LBW', 'Run Out', 'Stumped', 'Hit Wicket'].map((wt) => (
                <button
                  key={wt}
                  type="button"
                  onClick={() => {
                    setWicketType(wt);
                    setWicketErr('');
                    if (wt === 'Caught & Bowled') {
                      setFielder(bowler);
                    } else if (wt === 'Stumped') {
                      const wk = bowlingSquad.find((f: any) => f.isWicketkeeper)?.playerName || '';
                      setFielder(wk);
                    } else {
                      setFielder('');
                    }
                    if (wt !== 'Run Out') setDirectHit(false);
                  }}
                  className={`min-h-[44px] px-2.5 py-2 rounded-xl font-bold border text-xs transition-colors ${
                    wicketType === wt
                      ? 'bg-red-600 text-white border-red-400'
                      : 'bg-slate-950 text-slate-200 border-slate-700 hover:border-slate-500'
                  }`}
                >
                  {wt}
                </button>
              ))}
            </div>
          </div>

          {wicketType === 'Caught & Bowled' && (
            <div className="px-3 py-2.5 rounded-xl bg-emerald-950/40 border border-emerald-500/35 text-emerald-200 font-bold">
              Fielder: {bowler} (same as bowler)
            </div>
          )}

          {['Caught', 'Run Out', 'Stumped'].includes(wicketType) && (
            <div>
              <label className="block font-bold text-slate-300 mb-1">
                {wicketType === 'Stumped'
                  ? `Wicketkeeper (${bowlingTeamName})`
                  : `Fielder (${bowlingTeamName}) *`}
              </label>
              <select
                value={fielder}
                onChange={(e) => {
                  setFielder(e.target.value);
                  setWicketErr('');
                }}
                className="w-full min-h-[44px] bg-slate-950 border border-slate-700 rounded-xl px-3 text-white"
              >
                <option value="">-- Choose fielder --</option>
                {bowlingSquad.map((f: any) => (
                  <option key={f.playerName} value={f.playerName}>
                    {f.playerName} {f.isWicketkeeper ? '(WK)' : ''}
                  </option>
                ))}
              </select>
            </div>
          )}

          {wicketType === 'Run Out' && (
            <label className="flex items-center justify-between px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-700 cursor-pointer">
              <span className="font-bold text-slate-200">Direct hit</span>
              <input
                type="checkbox"
                checked={directHit}
                onChange={(e) => setDirectHit(e.target.checked)}
                className="w-4 h-4 accent-emerald-500"
              />
            </label>
          )}

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                setWicketSheetOpen(false);
                setSheetPlayerInput(availableNextBatters[0]?.playerName || '');
                setRetireSheet('RETIRE_HURT');
              }}
              className="flex-1 min-h-[40px] rounded-xl bg-slate-900 border border-slate-700 text-slate-200 font-bold"
            >
              Retired Hurt
            </button>
            <button
              type="button"
              onClick={() => {
                setWicketSheetOpen(false);
                setSheetPlayerInput(availableNextBatters[0]?.playerName || '');
                setRetireSheet('RETIRE_OUT');
              }}
              className="flex-1 min-h-[40px] rounded-xl bg-slate-900 border border-slate-700 text-amber-300 font-bold"
            >
              Retired Out
            </button>
          </div>

          <div>
            <label className="block font-bold text-emerald-300 mb-1">Incoming Batter ({battingTeamName})</label>
            <select value={nextBatter} onChange={(e) => setNextBatter(e.target.value)} className="w-full min-h-[44px] bg-slate-950 border border-slate-700 rounded-xl px-3 text-white font-bold">
              <option value="">-- Select eligible next batter --</option>
              {availableNextBatters.map((nb: any) => (
                <option key={nb.playerName} value={nb.playerName}>
                  {nb.playerName}
                </option>
              ))}
            </select>
          </div>
        </div>
      </BottomSheet>

      {/* Retire / Return / Bowler Replacement Bottom Sheet (Replaces window.prompt) */}
      <BottomSheet
        isOpen={retireSheet !== null}
        onClose={() => setRetireSheet(null)}
        title={
          retireSheet === 'RETIRE_HURT'
            ? `Retire Hurt (${striker})`
            : retireSheet === 'RETIRE_OUT'
            ? `Retire Out (${striker})`
            : retireSheet === 'RETURN_RETIRED_HURT'
            ? 'Resume Retired-Hurt Batter'
            : `Replace Injured Bowler (${bowler})`
        }
        footer={
          <button
            type="button"
            disabled={!sheetPlayerInput || busy}
            onClick={() => {
              if (!retireSheet) return;
              if (retireSheet === 'RETIRE_HURT') {
                onSendEvent({ eventType: 'RETIRE_HURT', actorName: striker, payload: { batter: striker, nextBatter: sheetPlayerInput }, commentary: `${striker} retired hurt; ${sheetPlayerInput} enters.` });
              } else if (retireSheet === 'RETIRE_OUT') {
                onSendEvent({ eventType: 'RETIRE_OUT', actorName: striker, payload: { batter: striker, nextBatter: sheetPlayerInput }, commentary: `${striker} retired out; ${sheetPlayerInput} enters.` });
              } else if (retireSheet === 'RETURN_RETIRED_HURT') {
                onSendEvent({ eventType: 'RETURN_RETIRED_HURT', actorName: sheetPlayerInput, payload: { batter: sheetPlayerInput }, commentary: `${sheetPlayerInput} returns from retired hurt.` });
              } else if (retireSheet === 'CHANGE_BOWLER') {
                onSendEvent({ eventType: 'CHANGE_BOWLER', secondaryActorName: sheetPlayerInput, payload: { bowler: sheetPlayerInput, reason: 'Incapacitated / Injury Replacement' }, commentary: `${sheetPlayerInput} replaces ${bowler} mid-over.` });
              }
              setRetireSheet(null);
            }}
            className="touch-target w-full rounded-xl bg-blue-600 text-white font-black text-xs disabled:opacity-40"
          >
            Confirm Update
          </button>
        }
      >
        <div className="space-y-3 text-xs">
          <label className="block font-bold text-slate-300">
            {retireSheet === 'RETURN_RETIRED_HURT'
              ? 'Select Retired-Hurt Batter Resuming'
              : retireSheet === 'CHANGE_BOWLER'
              ? `Select Eligible Replacement Bowler (${bowlingTeamName})`
              : `Select Incoming Replacement Batter (${battingTeamName})`}
          </label>
          <select value={sheetPlayerInput} onChange={(e) => setSheetPlayerInput(e.target.value)} className="w-full min-h-[44px] bg-slate-950 border border-slate-700 rounded-xl px-3 text-white font-bold">
            {(retireSheet === 'RETURN_RETIRED_HURT'
              ? retiredHurtList.map((n) => ({ playerName: n }))
              : retireSheet === 'CHANGE_BOWLER'
              ? eligibleReplacementBowlers
              : availableNextBatters
            ).map((opt: any) => (
              <option key={opt.playerName} value={opt.playerName}>
                {opt.playerName}
              </option>
            ))}
          </select>
        </div>
      </BottomSheet>

      <CricketOfficialsPanel
        match={match}
        busy={busy}
        isFinalized={isFinalized}
        onSendEvent={onSendEvent}
      />
    </div>
  );
};
