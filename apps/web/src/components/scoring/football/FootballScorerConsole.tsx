import React, { useState } from 'react';
import { BottomSheet } from '../../ui/BottomSheet.js';
import { PlayerSelectionCard } from '../../ui/PlayerSelectionCard.js';
import { ServerClockBanner } from '../shared/ServerClockBanner.js';
import { FootballOfficialsPanel } from './FootballOfficialsPanel.js';
import { ArrowLeftRight, HelpCircle, LifeBuoy, ShieldAlert, Timer } from 'lucide-react';
import { api } from '../../../lib/api.js';

const IFAB_CARD_REASONS = [
  'FOUL',
  'HANDBALL',
  'DISSENT',
  'TIME_WASTING',
  'TACTICAL_FOUL',
  'UNSPORTING_BEHAVIOUR',
  'DOGSO',
  'SERIOUS_FOUL_PLAY',
  'VIOLENT_CONDUCT',
  'SIMULATION',
  'OTHER',
] as const;

const GOAL_TYPES = [
  { id: 'OPEN_PLAY', label: 'Open Play' },
  { id: 'HEADER', label: 'Header' },
  { id: 'FREE_KICK', label: 'Free Kick' },
  { id: 'TAP_IN', label: 'Tap-In' },
] as const;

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
  const [goalType, setGoalType] = useState<'OPEN_PLAY' | 'HEADER' | 'FREE_KICK' | 'TAP_IN'>('OPEN_PLAY');
  const [assistPlayer, setAssistPlayer] = useState('');
  const [cardSheet, setCardSheet] = useState<null | { type: 'YELLOW_CARD' | 'SECOND_YELLOW' | 'RED_CARD' }>(null);
  const [cardReason, setCardReason] = useState<string>('FOUL');
  const [cardIsOfficial, setCardIsOfficial] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [helpLang, setHelpLang] = useState<'en' | 'ta'>('en');
  const [issueOpen, setIssueOpen] = useState(false);
  const [issueText, setIssueText] = useState('');
  const [issueStatus, setIssueStatus] = useState('');
  const [disallowedReason, setDisallowedReason] = useState('');
  const [disallowedOpen, setDisallowedOpen] = useState(false);
  const [subSheetOpen, setSubSheetOpen] = useState(false);
  const [subOff, setSubOff] = useState('');
  const [subOn, setSubOn] = useState('');
  const [subWindowId, setSubWindowId] = useState('W1');
  const [subConcussion, setSubConcussion] = useState(false);

  const state = match?.state || {};
  const rules = match?.ruleSnapshot || {};
  const sentOff: string[] = state.sentOffPlayers || [];
  const activeT1: string[] = state.team1?.activePlayers || rosterPlayers.t1Entries.filter((p) => p.lineupStatus !== 'SUBSTITUTE').map((p) => p.playerName);
  const activeT2: string[] = state.team2?.activePlayers || rosterPlayers.t2Entries.filter((p) => p.lineupStatus !== 'SUBSTITUTE').map((p) => p.playerName);

  const selectedTeamName = selectedTeamSide === 'team1' ? match.team1Name : match.team2Name;
  const selectedTeamState = selectedTeamSide === 'team1' ? state.team1 || {} : state.team2 || {};
  const sideEntries = selectedTeamSide === 'team1' ? rosterPlayers.t1Entries : rosterPlayers.t2Entries;
  const activeNames = selectedTeamSide === 'team1' ? activeT1 : activeT2;
  const concussionReplaced: string[] = selectedTeamState.concussionReplacedPlayers || [];
  const substitutedOff: string[] = selectedTeamState.substitutedOff || [];
  const allowReturnSubs = Boolean(rules.allowReturnSubs);
  const subsUsed = Number(selectedTeamState.subsUsed ?? 0);
  const effectiveMaxSubs = Number(selectedTeamState.effectiveMaxSubs ?? rules.maxSubstitutions ?? 5);
  const subWindowsUsed = Number(selectedTeamState.subWindowsUsed ?? 0);
  const effectiveMaxWindows = Number(selectedTeamState.effectiveMaxWindows ?? rules.maxSubWindows ?? 3);
  const concussionSubsUsed = Number(selectedTeamState.concussionSubsUsed ?? 0);
  const concussionProtocolEnabled = rules.concussionProtocol !== false;
  const benchPool = sideEntries.filter((p) => {
    if (sentOff.includes(p.playerName) || concussionReplaced.includes(p.playerName)) return false;
    if (activeNames.includes(p.playerName)) return false;
    if (p.lineupStatus === 'SUBSTITUTE') return true;
    return allowReturnSubs && substitutedOff.includes(p.playerName);
  });

  const quickActor = goalScorer || selectedTeamName;

  return (
    <div className="space-y-4">
      {match?.id && (
        <ServerClockBanner
          matchId={match.id}
          sport="Football"
          onMinuteStamp={(m) => setMinute(m)}
        />
      )}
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
              onClick={() => {
                onSendEvent({ eventType: ph.type, commentary: ph.msg });
                if (match?.id) {
                  const halfMin = Number(match?.ruleSnapshot?.halfMinutes ?? 45);
                  if (ph.type === 'HALF_TIME') {
                    void api.post(`/matches/${match.id}/clocks`, { action: 'START_HALFTIME_CLOCK' }).catch(() => {});
                  } else if (ph.type === 'SECOND_HALF') {
                    void api.post(`/matches/${match.id}/clocks`, { action: 'STOP_HALFTIME_CLOCK' }).catch(() => {});
                    void api.post(`/matches/${match.id}/clocks`, { action: 'SET_FOOTBALL_PERIOD', periodStartMinute: halfMin, regulationEndMinute: halfMin * 2 }).catch(() => {});
                  } else if (ph.type === 'EXTRA_TIME_1') {
                    void api.post(`/matches/${match.id}/clocks`, { action: 'SET_FOOTBALL_PERIOD', periodStartMinute: halfMin * 2, regulationEndMinute: halfMin * 2 + 15 }).catch(() => {});
                  } else if (ph.type === 'EXTRA_TIME_2') {
                    void api.post(`/matches/${match.id}/clocks`, { action: 'SET_FOOTBALL_PERIOD', periodStartMinute: halfMin * 2 + 15, regulationEndMinute: halfMin * 2 + 30 }).catch(() => {});
                  }
                }
              }}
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
            <ArrowLeftRight className="w-4 h-4" /> Sub ({subsUsed}/{effectiveMaxSubs} • W{subWindowsUsed}/{effectiveMaxWindows})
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
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800">
          <div className="text-[11px] text-slate-400">
            Pitch: <strong className="text-emerald-300">{activeNames.length} on</strong> • Bench:{' '}
            <strong className="text-blue-300">{benchPool.length}</strong> • Sent Off:{' '}
            <strong className="text-rose-300">{sentOff.length}</strong>
          </div>
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => setHelpOpen((v) => !v)}
              className="min-h-[34px] px-2.5 rounded-lg bg-slate-950 border border-slate-700 text-cyan-300 font-bold inline-flex items-center gap-1"
            >
              <HelpCircle className="w-3.5 h-3.5" /> IFAB Rules ?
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
              <span className="font-black text-cyan-300">IFAB Quick Rules</span>
              <div className="flex gap-1">
                {(['en', 'ta'] as const).map((l) => (
                  <button
                    key={l}
                    type="button"
                    onClick={() => setHelpLang(l)}
                    className={`px-2 py-0.5 rounded font-bold ${
                      helpLang === l ? 'bg-cyan-400 text-slate-950' : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    {l === 'ta' ? 'தமிழ்' : 'EN'}
                  </button>
                ))}
              </div>
            </div>
            {helpLang === 'en' ? (
              <ul className="list-disc pl-4 text-slate-300 space-y-0.5">
                <li><strong>Clock:</strong> Counts UP per half; stoppage added as <code>45+3&apos;</code> / <code>90+5&apos;</code>.</li>
                <li><strong>Subs (Pro):</strong> Max 5 in 3 in-play windows; Half-Time subs are free. No return subs.</li>
                <li><strong>Cards:</strong> 2nd Yellow = Red (no replacement). Below 7 players → Abandon / Forfeit.</li>
                <li><strong>Shoot-out:</strong> ABAB order, on-pitch players only; goals excluded from player stats.</li>
              </ul>
            ) : (
              <ul className="list-disc pl-4 text-slate-300 space-y-0.5">
                <li><strong>கடிகாரம்:</strong> ஒவ்வொரு பாதியிலும் மேல்நோக்கி ஓடும்; கூடுதல் நேரம் <code>45+3&apos;</code> / <code>90+5&apos;</code>.</li>
                <li><strong>வீரர் மாற்றம் (Pro):</strong> 3 வாய்ப்புகளில் அதிகபட்சம் 5 மாற்றம்; இடைவேளையில் இலவசம்.</li>
                <li><strong>அட்டைகள்:</strong> 2-வது மஞ்சள் = சிவப்பு (மாற்று வீரர் இல்லை). 7-க்கு குறைந்தால் போட்டி நிறுத்தம்.</li>
                <li><strong>பெனால்டி ஷூட்அவுட்:</strong> ABAB வரிசை; ஷூட்அவுட் கோல்கள் வீரர் கணக்கில் சேராது.</li>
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
              placeholder="Describe scoring/clock issue (live match state attaches automatically)..."
              className="w-full p-2 rounded-lg bg-slate-900 border border-slate-800 text-xs text-white"
            />
            <button
              type="button"
              onClick={async () => {
                try {
                  await api.post(`/matches/${match.id}/support-issue`, {
                    summary: issueText || 'Football console issue',
                    category: 'FOOTBALL_CONSOLE',
                  });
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
          onClick={() => {
            setCardReason('FOUL');
            setCardIsOfficial(false);
            setCardSheet({ type: 'YELLOW_CARD' });
          }}
          className="touch-target py-3.5 px-3 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs disabled:opacity-40"
        >
          🟨 Yellow Card
        </button>
        <button
          type="button"
          disabled={busy || isFinalized}
          onClick={() => {
            setCardReason('SECOND_YELLOW');
            setCardIsOfficial(false);
            setCardSheet({ type: 'SECOND_YELLOW' });
          }}
          className="touch-target py-3.5 px-3 rounded-2xl bg-orange-500 hover:bg-orange-400 text-slate-950 font-black text-xs disabled:opacity-40"
        >
          🟨🟥 2nd Yellow
        </button>
        <button
          type="button"
          disabled={busy || isFinalized}
          onClick={() => {
            setCardReason('SERIOUS_FOUL_PLAY');
            setCardIsOfficial(false);
            setCardSheet({ type: 'RED_CARD' });
          }}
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

      {/* Quick Secondary Match Events */}
      <div className="bg-brand-card border border-slate-800 rounded-2xl p-3 space-y-2 text-xs">
        <div className="text-[10px] font-black uppercase text-slate-400">
          Match Events ({selectedTeamName} • {quickActor})
        </div>
        <div className="flex flex-wrap gap-1.5">
          {[
            { eventType: 'SHOT', label: 'Shot Off' },
            { eventType: 'SAVE', label: 'GK Save' },
            { eventType: 'CORNER', label: 'Corner' },
            { eventType: 'FREE_KICK', label: 'Free Kick' },
            { eventType: 'OFFSIDE', label: 'Offside' },
            { eventType: 'FOUL', label: 'Foul' },
            { eventType: 'TACKLE', label: 'Tackle' },
            { eventType: 'INTERCEPTION', label: 'Intercept' },
            { eventType: 'CLEARANCE', label: 'Clearance' },
            { eventType: 'PENALTY_MISSED', label: 'Pen Missed' },
            { eventType: 'PENALTY_SAVED', label: 'Pen Saved' },
          ].map((item) => (
            <button
              key={item.eventType}
              type="button"
              disabled={busy || isFinalized}
              onClick={() =>
                onSendEvent({
                  eventType: item.eventType,
                  teamName: selectedTeamName,
                  actorName: quickActor,
                  value: 0,
                  payload: { minute, half },
                  commentary: `[${half} ${minute}] ${item.label} — ${quickActor} (${selectedTeamName})`,
                })
              }
              className="min-h-[36px] px-2.5 rounded-xl bg-slate-950 hover:bg-slate-800 border border-slate-800 text-slate-200 font-bold text-[11px] disabled:opacity-40"
            >
              {item.label}
            </button>
          ))}
          <button
            type="button"
            disabled={busy || isFinalized}
            onClick={() => setDisallowedOpen((v) => !v)}
            className="min-h-[36px] px-2.5 rounded-xl bg-rose-950/40 border border-rose-500/40 text-rose-300 font-bold text-[11px] disabled:opacity-40"
          >
            Goal Disallowed
          </button>
        </div>

        {disallowedOpen && (
          <div className="flex gap-2 pt-1">
            <input
              type="text"
              value={disallowedReason}
              onChange={(e) => setDisallowedReason(e.target.value)}
              placeholder="Reason (e.g., Offside, Handball, Foul in build-up)..."
              className="flex-1 min-h-[36px] bg-slate-950 border border-slate-700 rounded-xl px-3 text-white text-xs"
            />
            <button
              type="button"
              onClick={() => {
                onSendEvent({
                  eventType: 'GOAL_DISALLOWED',
                  teamName: selectedTeamName,
                  actorName: quickActor,
                  payload: { minute, half, reason: disallowedReason.trim() || 'Disallowed by referee' },
                  commentary: `[${half} ${minute}] Goal DISALLOWED (${selectedTeamName}): ${disallowedReason.trim() || 'Referee decision'}`,
                });
                setDisallowedReason('');
                setDisallowedOpen(false);
              }}
              className="px-3 rounded-xl bg-rose-500 text-white font-black text-xs"
            >
              Log
            </button>
          </div>
        )}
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
                payload: {
                  minute,
                  half,
                  goalType: goalSheet.type === 'PENALTY_GOAL' ? 'PENALTY' : goalType,
                  assist: goalSheet.type === 'PENALTY_GOAL' ? undefined : assistPlayer || undefined,
                },
                commentary: `[${half} ${minute}] GOAL${goalSheet.type === 'PENALTY_GOAL' ? ' (Pen)' : ` (${goalType.replace(/_/g, ' ')})`} for ${goalSheet.team} by ${goalScorer || goalSheet.team}${assistPlayer && goalSheet.type !== 'PENALTY_GOAL' ? ` (ast: ${assistPlayer})` : ''}!`,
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
            <>
              <div>
                <label className="block font-bold text-slate-300 mb-1">Goal Type</label>
                <div className="grid grid-cols-4 gap-1.5">
                  {GOAL_TYPES.map((gt) => (
                    <button
                      key={gt.id}
                      type="button"
                      onClick={() => setGoalType(gt.id)}
                      className={`min-h-[36px] rounded-xl font-bold border text-[11px] ${
                        goalType === gt.id
                          ? 'bg-emerald-500 text-slate-950 border-emerald-400 font-black'
                          : 'bg-slate-950 text-slate-300 border-slate-800'
                      }`}
                    >
                      {gt.label}
                    </button>
                  ))}
                </div>
              </div>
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
            </>
          )}
        </div>
      </BottomSheet>

      {/* IFAB Card Reason Bottom Sheet */}
      <BottomSheet
        isOpen={cardSheet !== null}
        onClose={() => setCardSheet(null)}
        title={`Issue ${cardSheet?.type?.replace(/_/g, ' ')} (${selectedTeamName})`}
        subtitle="Record IFAB offence reason code and whether issued to coach/official"
        footer={
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              if (!cardSheet) return;
              onSendEvent({
                eventType: cardSheet.type,
                teamName: selectedTeamName,
                actorName: cardIsOfficial ? `${selectedTeamName} Staff` : quickActor,
                value: 0,
                payload: { minute, half, reason: cardReason, isOfficial: cardIsOfficial },
                commentary: `[${half} ${minute}] ${cardSheet.type.replace(/_/g, ' ')} (${cardReason}) — ${cardIsOfficial ? `${selectedTeamName} Staff` : quickActor}`,
              });
              setCardSheet(null);
            }}
            className="touch-target w-full rounded-xl bg-amber-500 text-slate-950 font-black text-xs"
          >
            Confirm Card
          </button>
        }
      >
        <div className="space-y-3 text-xs">
          <div>
            <label className="block font-bold text-slate-300 mb-1">IFAB Reason Code</label>
            <select
              value={cardReason}
              onChange={(e) => setCardReason(e.target.value)}
              className="w-full min-h-[44px] bg-slate-950 border border-slate-700 rounded-xl px-3 text-white font-bold"
            >
              {IFAB_CARD_REASONS.map((r) => (
                <option key={r} value={r}>
                  {r.replace(/_/g, ' ')}
                </option>
              ))}
            </select>
          </div>
          <label className="flex items-center gap-2 text-slate-200 font-bold">
            <input
              type="checkbox"
              checked={cardIsOfficial}
              onChange={(e) => setCardIsOfficial(e.target.checked)}
            />
            Issued to Coach / Team Official (does not reduce on-pitch players)
          </label>
        </div>
      </BottomSheet>

      {/* Phase 4: Penalty Shoot-out, VAR-Lite, Sin-Bin & Abandon/Forfeit */}
      <FootballOfficialsPanel
        match={match}
        busy={busy}
        isFinalized={isFinalized}
        minute={minute}
        half={half}
        rosterPlayers={rosterPlayers}
        onSendEvent={onSendEvent}
      />

      {/* Substitution Bottom Sheet */}
      <BottomSheet
        isOpen={subSheetOpen}
        onClose={() => setSubSheetOpen(false)}
        title={`Football Substitution (${selectedTeamName})`}
        subtitle={`Subs ${subsUsed}/${effectiveMaxSubs} • Windows ${subWindowsUsed}/${effectiveMaxWindows}${state.period === 'Half Time' ? ' • Half-Time (Free Window)' : ''}`}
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
                payload: {
                  playerOff: subOff,
                  playerOn: subOn,
                  minute,
                  half,
                  ...(subConcussion
                    ? { isConcussion: true }
                    : state.period === 'Half Time'
                    ? { isFreeWindow: true }
                    : { windowId: subWindowId }),
                },
                commentary: `[${half} ${minute}] ${selectedTeamName} ${subConcussion ? 'CONCUSSION sub' : 'sub'}: ${subOn} replaces ${subOff}.`,
              });
              setSubOff('');
              setSubOn('');
              setSubConcussion(false);
              setSubSheetOpen(false);
            }}
            className="touch-target w-full rounded-xl bg-blue-600 text-white font-black text-xs disabled:opacity-40"
          >
            Confirm Substitution
          </button>
        }
      >
        <div className="space-y-3 text-xs">
          {state.period !== 'Half Time' && !subConcussion && (
            <div>
              <label className="block font-bold text-slate-300 mb-1">Substitution Window (share same ID for double/triple sub)</label>
              <div className="grid grid-cols-5 gap-1.5">
                {['W1', 'W2', 'W3', 'W4', 'W5'].map((w) => (
                  <button
                    key={w}
                    type="button"
                    onClick={() => setSubWindowId(w)}
                    className={`min-h-[36px] rounded-lg font-black border ${
                      subWindowId === w ? 'bg-blue-600 text-white border-blue-400' : 'bg-slate-950 text-slate-300 border-slate-800'
                    }`}
                  >
                    {w}
                  </button>
                ))}
              </div>
            </div>
          )}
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
                  {p.playerName} ({p.role}){substitutedOff.includes(p.playerName) ? ' • Return' : ''}
                </option>
              ))}
            </select>
          </div>
          {concussionProtocolEnabled && (
            <label className="flex items-start gap-2 p-2.5 rounded-xl bg-amber-950/30 border border-amber-500/40 text-amber-200 font-bold">
              <input
                type="checkbox"
                className="mt-0.5"
                disabled={concussionSubsUsed >= 1}
                checked={subConcussion}
                onChange={(e) => setSubConcussion(e.target.checked)}
              />
              <span>
                Concussion Substitute ({concussionSubsUsed}/1 used) — permanent, does not consume window/sub; opponent gets +1 sub &amp; +1 window.
              </span>
            </label>
          )}
        </div>
      </BottomSheet>
    </div>
  );
};
