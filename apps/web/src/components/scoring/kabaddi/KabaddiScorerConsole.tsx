import React, { useEffect, useState } from 'react';
import { BottomSheet } from '../../ui/BottomSheet.js';
import { ServerClockBanner } from '../shared/ServerClockBanner.js';
import { KabaddiOfficialsPanel } from './KabaddiOfficialsPanel.js';
import { ArrowLeftRight, HelpCircle, LifeBuoy, Play, RotateCcw, Square, Timer } from 'lucide-react';
import { api } from '../../../lib/api.js';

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
  const [injuryException, setInjuryException] = useState(false);
  const [officialApproval, setOfficialApproval] = useState(false);
  const [touchedDefenders, setTouchedDefenders] = useState<string[]>([]);
  const [bonusTaken, setBonusTaken] = useState(false);
  const [raidActive, setRaidActive] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [helpLang, setHelpLang] = useState<'en' | 'ta'>('en');
  const [issueOpen, setIssueOpen] = useState(false);
  const [issueText, setIssueText] = useState('');
  const [issueStatus, setIssueStatus] = useState('');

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
  const outNames: string[] =
    (selectedSide === 'team1' ? state.team1?.outPlayers || state.team1?.outQueue : state.team2?.outPlayers || state.team2?.outQueue) || [];
  const oppEntries = selectedSide === 'team1' ? rosterPlayers.t2Entries : rosterPlayers.t1Entries;
  const oppActiveNames: string[] =
    (selectedSide === 'team1' ? state.team2?.activePlayers : state.team1?.activePlayers) ||
    oppEntries.filter((p) => p.lineupStatus !== 'SUBSTITUTE').map((p) => p.playerName);
  const oppOnMatCount = selectedSide === 'team1' ? state.team2?.onMat ?? 7 : state.team1?.onMat ?? 7;
  const canRaidBonus = oppOnMatCount >= 6;
  const sideState = selectedSide === 'team1' ? state.team1 || {} : state.team2 || {};
  const maxSubs = Number(match?.ruleSnapshot?.maxSubstitutions ?? sideState.maxSubstitutions ?? 5);
  const subsUsed = Number(sideState.subsUsed ?? 0);
  const subsLimitReached = subsUsed >= maxSubs;
  const suspendedNames: string[] = sideState.suspendedPlayers || [];
  const disqualifiedNames: string[] = sideState.disqualifiedPlayers || [];
  const benchNames: string[] =
    sideState.benchPlayers ||
    sideEntries.filter((p) => p.lineupStatus === 'SUBSTITUTE').map((p) => p.playerName);
  const benchPool = benchNames.filter((nm) => !suspendedNames.includes(nm) && !disqualifiedNames.includes(nm));

  const toggleDefender = (nm: string) => {
    setTouchedDefenders((prev) => (prev.includes(nm) ? prev.filter((x) => x !== nm) : [...prev, nm]));
  };

  const resolveRaid = (outcome: 'SAFE' | 'TACKLED' | 'EMPTY') => {
    setTimerRunning(false);
    setRaidClock(raidDuration);
    setRaidActive(false);
    if (match?.id) {
      void api.post(`/matches/${match.id}/clocks`, { action: 'STOP_RAID_CLOCK' }).catch(() => {});
    }
    const raiderName = actor || selectedTeamName;
    if (outcome === 'EMPTY') {
      onSendEvent({
        eventType: 'RAID_EMPTY',
        teamName: selectedTeamName,
        actorName: raiderName,
        value: 0,
        commentary: `Empty raid by ${raiderName}.`,
      });
    } else {
      onSendEvent({
        eventType: 'RAID_RESULT',
        teamName: selectedTeamName,
        actorName: raiderName,
        value: touchedDefenders.length + (bonusTaken && canRaidBonus ? 1 : 0),
        payload: {
          touchPoints: touchedDefenders.length,
          touchedDefenders,
          bonusTaken: Boolean(bonusTaken && canRaidBonus),
          raiderOut: outcome === 'TACKLED',
        },
        commentary:
          outcome === 'TACKLED'
            ? `Raid tackled! ${raiderName} OUT${bonusTaken && canRaidBonus ? ' (bonus counted)' : ''}.`
            : `Raid safe by ${raiderName}: ${touchedDefenders.length} touch${bonusTaken && canRaidBonus ? ' + bonus' : ''}.`,
      });
    }
    setTouchedDefenders([]);
    setBonusTaken(false);
  };

  return (
    <div className="space-y-4">
      {match?.id && (
        <ServerClockBanner
          matchId={match.id}
          sport="Kabaddi"
          badges={{
            doOrDie: Boolean(state.team1?.doOrDieActive || state.team2?.doOrDieActive),
            bonusActive: Boolean(selectedSide === 'team1' ? state.team1?.bonusActive : state.team2?.bonusActive),
            superTackleActive: Boolean(selectedSide === 'team1' ? state.team2?.superTackleActive : state.team1?.superTackleActive),
          }}
        />
      )}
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
            <ArrowLeftRight className="w-4 h-4" /> Sub ({subsUsed}/{maxSubs})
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

        {/* Phase 3: One-Thumb Raid State Machine + ? Rule Help + Support Issue */}
        <div className="pt-3 border-t border-slate-800 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-black uppercase text-amber-300">
              Raid Flow: {selectedTeamName} ({actor || 'Tap Raider'})
            </span>
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => setHelpOpen((v) => !v)}
                className="min-h-[34px] px-2.5 rounded-lg bg-slate-950 border border-slate-700 text-cyan-300 font-bold inline-flex items-center gap-1"
              >
                <HelpCircle className="w-3.5 h-3.5" /> Rules ?
              </button>
              <button
                type="button"
                onClick={() => setIssueOpen((v) => !v)}
                className="min-h-[34px] px-2.5 rounded-lg bg-slate-950 border border-slate-700 text-rose-300 font-bold inline-flex items-center gap-1"
              >
                <LifeBuoy className="w-3.5 h-3.5" /> Report Issue
              </button>
            </div>
          </div>

          {helpOpen && (
            <div className="p-3 rounded-xl bg-slate-950 border border-cyan-500/30 space-y-1.5 text-[11px]">
              <div className="flex justify-between items-center">
                <span className="font-black text-cyan-300">PKL Quick Rules</span>
                <div className="flex gap-1">
                  {(['en', 'ta'] as const).map((l) => (
                    <button key={l} type="button" onClick={() => setHelpLang(l)} className={`px-2 py-0.5 rounded font-bold ${helpLang === l ? 'bg-cyan-400 text-slate-950' : 'bg-slate-800 text-slate-300'}`}>
                      {l === 'ta' ? 'தமிழ்' : 'EN'}
                    </button>
                  ))}
                </div>
              </div>
              {helpLang === 'en' ? (
                <ul className="list-disc pl-4 text-slate-300 space-y-0.5">
                  <li><strong>Bonus:</strong> Active only with 6–7 defenders. Counts even if tackled; does NOT revive a teammate.</li>
                  <li><strong>Super Tackle:</strong> 3 or fewer defenders = 2 points + 1 revival.</li>
                  <li><strong>Do-or-Die:</strong> 2 empty raids → 3rd must score or raider is out.</li>
                  <li><strong>All-Out:</strong> +2 points, team resets full 7 (no separate revival).</li>
                </ul>
              ) : (
                <ul className="list-disc pl-4 text-slate-300 space-y-0.5">
                  <li><strong>Bonus:</strong> 6–7 டிஃபென்டர்கள் இருந்தால் மட்டுமே; Revival இல்லை.</li>
                  <li><strong>Super Tackle:</strong> 3 அல்லது குறைவான டிஃபென்டர்கள் = 2 புள்ளிகள் + 1 Revival.</li>
                  <li><strong>Do-or-Die:</strong> 2 Empty raid-க்குப் பின் 3-வது raid-ல் புள்ளி அவசியம்.</li>
                  <li><strong>All-Out:</strong> +2 புள்ளிகள், அணி முழுவதும் 7 பேர் திரும்ப வருவார்கள்.</li>
                </ul>
              )}
            </div>
          )}

          {issueOpen && (
            <div className="p-3 rounded-xl bg-slate-950 border border-rose-500/30 space-y-2">
              <textarea
                rows={2}
                value={issueText}
                onChange={(e) => setIssueText(e.target.value)}
                placeholder="Describe the scoring/clock issue (match state attaches automatically)..."
                className="w-full p-2 rounded-lg bg-slate-900 border border-slate-800 text-xs text-white"
              />
              <button
                type="button"
                onClick={async () => {
                  try {
                    await api.post(`/matches/${match.id}/support-issue`, { summary: issueText || 'Console issue', category: 'KABADDI_CONSOLE' });
                    setIssueStatus('Issue reported with live match state attached.');
                    setIssueText('');
                  } catch {
                    setIssueStatus('Could not submit issue while offline.');
                  }
                }}
                className="px-3 py-1.5 rounded-lg bg-rose-500 text-white font-black text-[11px]"
              >
                Send to Support Queue
              </button>
              {issueStatus && <p className="text-[11px] text-emerald-300 font-bold">{issueStatus}</p>}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              disabled={busy || isFinalized}
              onClick={() => {
                setRaidActive(true);
                setTimerRunning(true);
                setRaidClock(raidDuration);
                if (match?.id) void api.post(`/matches/${match.id}/clocks`, { action: 'START_RAID_CLOCK' }).catch(() => {});
              }}
              className={`min-h-[40px] px-3 rounded-xl font-black ${raidActive ? 'bg-amber-400 text-slate-950' : 'bg-emerald-500 text-slate-950'}`}
            >
              {raidActive ? 'Raid Live...' : '1. Start Raid'}
            </button>
            <button
              type="button"
              disabled={busy || isFinalized || !canRaidBonus}
              onClick={() => setBonusTaken((b) => !b)}
              className={`min-h-[40px] px-3 rounded-xl font-bold border ${
                bonusTaken ? 'bg-amber-400 text-slate-950 border-amber-300' : canRaidBonus ? 'bg-slate-950 text-emerald-300 border-emerald-500/40' : 'bg-slate-900 text-slate-500 border-slate-800 cursor-not-allowed'
              }`}
            >
              {bonusTaken ? '✓ Bonus Taken' : 'Bonus Point'}
            </button>
          </div>

          {oppActiveNames.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {oppActiveNames.map((dn) => (
                <button
                  key={dn}
                  type="button"
                  onClick={() => toggleDefender(dn)}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border ${
                    touchedDefenders.includes(dn) ? 'bg-rose-500 text-white border-rose-400' : 'bg-slate-950 text-slate-300 border-slate-800'
                  }`}
                >
                  {touchedDefenders.includes(dn) ? `✓ ${dn}` : `Touch: ${dn}`}
                </button>
              ))}
            </div>
          )}

          <div className="grid grid-cols-3 gap-2">
            <button type="button" disabled={busy || isFinalized} onClick={() => resolveRaid('SAFE')} className="min-h-[44px] rounded-xl bg-emerald-600 text-white font-black text-xs">
              Raid Safe ({touchedDefenders.length + (bonusTaken && canRaidBonus ? 1 : 0)})
            </button>
            <button type="button" disabled={busy || isFinalized} onClick={() => resolveRaid('TACKLED')} className="min-h-[44px] rounded-xl bg-rose-600 text-white font-black text-xs">
              Tackled Out
            </button>
            <button type="button" disabled={busy || isFinalized} onClick={() => resolveRaid('EMPTY')} className="min-h-[44px] rounded-xl bg-slate-800 text-slate-200 font-bold text-xs">
              Empty Raid
            </button>
          </div>
        </div>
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

      {/* Phase 4: Time-outs, Cards, Review & PKL12 Tie-Breaker */}
      <KabaddiOfficialsPanel
        match={match}
        busy={busy}
        isFinalized={isFinalized}
        rosterPlayers={rosterPlayers}
        onSendEvent={onSendEvent}
      />

      <BottomSheet
        isOpen={subSheetOpen}
        onClose={() => setSubSheetOpen(false)}
        title={`Kabaddi Substitution (${selectedTeamName}) • ${subsUsed}/${maxSubs}`}
        footer={
          <button
            type="button"
            disabled={
              !subOff ||
              !subOn ||
              busy ||
              (subsLimitReached && !(injuryException && officialApproval))
            }
            onClick={() => {
              onSendEvent({
                eventType: 'SUBSTITUTION',
                teamName: selectedTeamName,
                actorName: subOff,
                secondaryActorName: subOn,
                payload: {
                  playerOff: subOff,
                  playerOn: subOn,
                  duringRaid: raidActive,
                  ...(injuryException ? { injuryException: true, officialApproval } : {}),
                },
                commentary: `${selectedTeamName} Kabaddi sub: ${subOn} replaces ${subOff}${injuryException && officialApproval ? ' (injury exception approved)' : ''}.`,
              });
              setSubOff('');
              setSubOn('');
              setInjuryException(false);
              setOfficialApproval(false);
              setSubSheetOpen(false);
              if (match?.id) {
                void api.post(`/matches/${match.id}/clocks`, { action: 'STOP_SUB_WINDOW' }).catch(() => {});
              }
            }}
            className="touch-target w-full rounded-xl bg-emerald-500 text-slate-950 font-black text-xs disabled:opacity-40"
          >
            Confirm Substitution
          </button>
        }
      >
        <div className="space-y-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-950 border border-slate-800">
            <span className="text-[11px] text-slate-300">
              Subs used: <strong className={subsLimitReached ? 'text-rose-400' : 'text-emerald-400'}>{subsUsed}/{maxSubs}</strong> • Stoppage only. Re-sub consumes another sub.
            </span>
            <button
              type="button"
              onClick={() => {
                if (match?.id) {
                  void api.post(`/matches/${match.id}/clocks`, { action: 'START_SUB_WINDOW' }).catch(() => {});
                }
              }}
              className="px-2.5 py-1 rounded-lg bg-blue-600/20 border border-blue-500/40 text-blue-300 font-bold text-[11px]"
            >
              Start 10s Window
            </button>
          </div>
          {raidActive && (
            <p className="text-[11px] text-rose-300 font-bold">
              Active raid in progress — complete the raid before confirming a substitution.
            </p>
          )}
          <div>
            <label className="block font-bold text-slate-300 mb-1">Active Player Leaving (OFF)</label>
            <select value={subOff} onChange={(e) => setSubOff(e.target.value)} className="w-full min-h-[44px] bg-slate-950 border border-slate-700 rounded-xl px-3 text-white">
              <option value="">-- Select outgoing active player --</option>
              {activeNames.map((nm) => (
                <option key={nm} value={nm} disabled={suspendedNames.includes(nm) || disqualifiedNames.includes(nm)}>
                  {nm}{suspendedNames.includes(nm) ? ' (Suspended)' : disqualifiedNames.includes(nm) ? ' (DQ)' : ''}
                </option>
              ))}
              {outNames.map((nm) => (
                <option key={`out-${nm}`} value={nm} disabled>
                  {nm} (OUT — revive first)
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-bold text-slate-300 mb-1">Reserve Player Entering (ON)</label>
            <select value={subOn} onChange={(e) => setSubOn(e.target.value)} className="w-full min-h-[44px] bg-slate-950 border border-slate-700 rounded-xl px-3 text-white">
              <option value="">-- Select eligible bench player --</option>
              {benchPool.map((nm) => <option key={nm} value={nm}>{nm}</option>)}
            </select>
          </div>
          {subsLimitReached && (
            <div className="p-3 rounded-xl bg-amber-950/30 border border-amber-500/40 space-y-2">
              <p className="text-[11px] text-amber-200 font-bold">
                All {maxSubs} substitutions used. Only an officially approved injury exception is allowed.
              </p>
              <label className="flex items-center gap-2 text-slate-200 font-bold">
                <input type="checkbox" checked={injuryException} onChange={(e) => setInjuryException(e.target.checked)} />
                Injury exception
              </label>
              <label className="flex items-center gap-2 text-slate-200 font-bold">
                <input type="checkbox" checked={officialApproval} onChange={(e) => setOfficialApproval(e.target.checked)} />
                Official / referee approval granted
              </label>
            </div>
          )}
        </div>
      </BottomSheet>
    </div>
  );
};
